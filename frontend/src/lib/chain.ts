import { Account, Address, Contract, rpc, scValToNative, SorobanDataBuilder, Transaction, TransactionBuilder, xdr } from '@stellar/stellar-sdk';
import { Buffer } from 'buffer';
import { Client, type WaveSession, type PlayerStats, type LeaderboardEntry } from '@/bindings/src';
import { CONTRACT_ID, RPC_URL, NETWORK } from './config';

export const server = new rpc.Server(RPC_URL);
export const client = new Client({contractId:CONTRACT_ID, rpcUrl:RPC_URL, networkPassphrase:NETWORK});
export type Action = 'paddle_in' | 'perform_trick' | 'exit_wave';
export type Stage = 'idle' | 'preparing' | 'signing' | 'submitting' | 'confirming';
export type GameSnapshot = { ledger:number; wave?:WaveSession; stats?:PlayerStats; board:LeaderboardEntry[] };
export type ChainEvent = { id:string; name:string; player:string; points:number; ledger:number; hash:string; perfect:boolean };
export const pendingKey = (player: string) => `ola:pending:${CONTRACT_ID}:${player}`;

export function friendlyError(error: unknown): string {
  const message = error instanceof Error ? error.message : typeof error === 'object' && error && 'message' in error ? String(error.message) : String(error);
  if (/Error\(Contract, #1\)|WaveAlreadyActive/.test(message)) return 'Ya tenés una ola activa. Continuá o guardá tus puntos.';
  if (/Error\(Contract, #2\)|NoActiveWave/.test(message)) return 'La ola ya rompió. Remá para empezar otra.';
  if (/Error\(Contract, #3\)|NothingToSave/.test(message)) return 'Completá una maniobra antes de salir de la ola.';
  if (/reject|denied|cancel|declined/i.test(message)) return 'Firma cancelada. Tu jugada no se envió.';
  if (/account.*not found|404|not funded/i.test(message)) return 'Tu cuenta necesita XLM de prueba. Usá Friendbot.';
  if (/fetch|network request|timeout/i.test(message)) return 'No pudimos consultar la red. Vamos a reconectar.';
  return message.slice(0, 200);
}

export async function readSnapshot(player?:string): Promise<GameSnapshot> {
  const [ledger, board, wave, stats] = await Promise.all([
    server.getLatestLedger(), client.get_leaderboard(),
    player ? client.get_active_wave({player}) : undefined,
    player ? client.get_player_stats({player}) : undefined,
  ]);
  return {ledger:ledger.sequence, board:board.result, wave:wave?.result ?? undefined, stats:stats?.result};
}

export function decodeEvent(event: rpc.Api.EventResponse): ChainEvent {
  const value = scValToNative(event.value) as Record<string, unknown>;
  return {id:event.id, name:String(scValToNative(event.topic[0])), player:String(scValToNative(event.topic[1])), points:Number(value.points ?? value.lost_points ?? 0), ledger:event.ledger, hash:event.txHash, perfect:!!value.perfect};
}
export function mergeEvents(previous:ChainEvent[], incoming:ChainEvent[]) {
  return [...new Map([...previous, ...incoming].map(event => [event.id,event])).values()].sort((a,b) => b.ledger-a.ledger || b.id.localeCompare(a.id)).slice(0,5);
}
export async function readEvents(ledger:number, cursor?:string) {
  const filters: rpc.Api.EventFilter[] = [{type:'contract', contractIds:[CONTRACT_ID]}];
  const response = await server.getEvents(cursor ? {cursor, filters, limit:100} : {startLedger:Math.max(1, ledger-200), filters, limit:100});
  return {events:response.events.filter(e => e.inSuccessfulContractCall !== false).map(decodeEvent), cursor:response.cursor};
}

export function reserveTrickResources(data: SorobanDataBuilder) {
  // The three game data keys are read before randomness at level five.
  // Promote data dependencies to writable for either outcome; code stays RO.
  const readOnly = data.getReadOnly();
  const write = data.getReadWrite();
  const keys = new Map(write.map(key => [key.toXdr('base64'), key]));
  for (const key of readOnly) if (key.type === 'contractData') keys.set(key.toXdr('base64'), key);
  const resources = data.build().resources;
  return data.setFootprint(readOnly.filter(key => !keys.has(key.toXdr('base64'))), [...keys.values()])
    .setResources(Math.max(resources.instructions, 10_000_000), Math.max(resources.diskReadBytes, 64_000), Math.max(resources.writeBytes, 8_000))
    .setResourceFee(BigInt(data.build().resourceFee) + 1_000_000n);
}

export type PendingTx = { hash:string; method:Action; expiresAt:number; submittedAt:number };
export async function prepareAction(player:string, method:Action, aggressive=false) {
  let account:Account;
  try { account = await server.getAccount(player); } catch { throw new Error('Tu cuenta necesita XLM de prueba. Usá Friendbot.'); }
  const args = client.spec.funcArgsToScVals(method, method === 'perform_trick' ? {player, aggressive} : {player});
  const transaction = new TransactionBuilder(account, {fee:'100', networkPassphrase:NETWORK})
    .addOperation(new Contract(CONTRACT_ID).call(method, ...args)).setTimeout(90).build();
  const simulation = await server.simulateTransaction(transaction);
  if (rpc.Api.isSimulationError(simulation)) throw new Error(simulation.error);
  if (rpc.Api.isSimulationRestore(simulation)) throw new Error('El contrato requiere restauración. Ejecutá scripts/maintain.ps1 -Action restore.');
  const assembled = rpc.assembleTransaction(transaction, simulation).build();
  if (method !== 'perform_trick') return assembled;
  const data = reserveTrickResources(new SorobanDataBuilder(simulation.transactionData.build()));
  return TransactionBuilder.cloneFrom(assembled, {fee:(BigInt(assembled.fee) + 1_000_000n).toString(), networkPassphrase:NETWORK})
    .setSorobanData(data.build()).build();
}

export async function submitSigned(signedXdr:string, prepared:Transaction, method:Action): Promise<PendingTx> {
  const signed = TransactionBuilder.fromXDR(signedXdr, NETWORK);
  if (!(signed instanceof Transaction) || Buffer.from(signed.hash()).toString('hex') !== Buffer.from(prepared.hash()).toString('hex')) throw new Error('La wallet devolvió una transacción diferente.');
  const pending = {hash:Buffer.from(signed.hash()).toString('hex'), method, expiresAt:Number(signed.timeBounds?.maxTime ?? 0), submittedAt:Date.now()};
  // Persist BEFORE sending: a dropped response must not allow a duplicate move.
  localStorage.setItem(pendingKey(prepared.source), JSON.stringify(pending));
  const sent = await server.sendTransaction(signed);
  if (sent.status === 'ERROR' || sent.status === 'TRY_AGAIN_LATER') {
    localStorage.removeItem(pendingKey(prepared.source));
    throw new Error(`La red no aceptó la transacción: ${sent.status}. Volvé a intentarlo.`);
  }
  return pending;
}
export async function reconcile(pending:PendingTx) {
  const response = await server.getTransaction(pending.hash);
  if (response.status === 'SUCCESS') return {done:true as const, result:client.spec.funcResToNative(pending.method, response.returnValue!)};
  if (response.status === 'FAILED') throw new Error('La transacción falló en la red. No se guardó esta jugada.');
  if (response.latestLedgerCloseTime > pending.expiresAt + 30) throw new Error('La transacción venció sin confirmación. Ya podés volver a intentarlo.');
  return {done:false as const};
}

// Storage keys are exported for the real Testnet smoke test and TTL inspection.
export function waveKey(player:string) {
  return xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({contract:new Address(CONTRACT_ID).toScAddress(), key:xdr.ScVal.scvVec([xdr.ScVal.scvSymbol('ActiveWave'), new Address(player).toScVal()]), durability:xdr.ContractDataDurability.temporary}));
}
