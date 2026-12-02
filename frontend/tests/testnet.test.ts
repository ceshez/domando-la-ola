import { it,expect,vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { Keypair } from '@stellar/stellar-sdk';
import { prepareAction,readSnapshot,reconcile,submitSigned, type Action } from '../src/lib/chain';

it.skipIf(process.env.RUN_TESTNET !== '1')('plays a real signed Testnet wave and checks persisted results',async()=> {
  // Secret is captured in memory only, never printed or saved in artifacts.
  const secret=execFileSync('stellar',['keys','secret','domando-la-ola-deployer','--config-dir',path.resolve('../.stellar')],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
  const key=Keypair.fromSecret(secret);
  const player=key.publicKey();
  const store=new Map<string,string>();
  vi.stubGlobal('localStorage',{setItem:(k:string,v:string)=>store.set(k,v),getItem:(k:string)=>store.get(k),removeItem:(k:string)=>store.delete(k)});
  async function send(method:Action) {
    const tx=await prepareAction(player,method,false); tx.sign(key);
    const pending=await submitSigned(tx.toXDR(),tx,method);
    for(let i=0;i<80;i++) {
      await new Promise(resolve=>setTimeout(resolve,1000));
      const confirmed=await reconcile(pending);
      if(confirmed.done) { console.log(`${method}: confirmed ${pending.hash}`); return; }
    }
    throw new Error('Confirmation timed out');
  }
  let state=await readSnapshot(player);
  if(!state.wave) await send('paddle_in');
  state=await readSnapshot(player); expect(state.wave).toBeDefined();
  await send('perform_trick'); state=await readSnapshot(player);
  if(state.wave?.points) { await send('exit_wave'); state=await readSnapshot(player); expect(state.stats!.saved_waves).toBeGreaterThan(0n); }
  expect(state.wave).toBeUndefined();
  vi.unstubAllGlobals();
});
