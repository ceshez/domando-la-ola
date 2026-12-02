'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { TrickResult } from '@/bindings/src';
import { type Action, type ChainEvent, type GameSnapshot, type PendingTx, type Stage, friendlyError, mergeEvents, pendingKey, prepareAction, readEvents, readSnapshot, reconcile, submitSigned } from '@/lib/chain';
import { connectWallet, disconnectWallet, fundAccount, signWithWallet, walletKit } from '@/lib/wallet';
import { NETWORK } from '@/lib/config';
import type { SurfPose } from '@/components/scene';

const stages: Record<Stage,string> = { idle:'', preparing:'Preparando tu jugada…', signing:'Confirmá la firma en tu wallet…', submitting:'Enviando a Stellar…', confirming:'Esperando confirmación de la ola…' };
export function useGame() {
  const [address,setAddress] = useState<string>();
  const [snapshot,setSnapshot] = useState<GameSnapshot>({ledger:0,board:[]});
  const [events,setEvents] = useState<ChainEvent[]>([]);
  const [stage,setStage] = useState<Stage>('idle');
  const [message,setMessage] = useState('Tu próxima gran ola empieza acá.');
  const [error,setError] = useState('');
  const [online,setOnline] = useState(false);
  const [connecting,setConnecting] = useState(false);
  const [funding,setFunding] = useState(false);
  const [pose,setPose] = useState<SurfPose>('carve');
  const [outcome,setOutcome] = useState<{kind:'landed'|'wipeout'|'saved';id:number}>();
  const [hash,setHash] = useState('');
  const [refresh,setRefresh] = useState(0);
  const locked = useRef(false);
  const currentAddress = useRef(address);
  useEffect(() => { currentAddress.current = address; }, [address]);
  const requestedPose = useRef<SurfPose>('carve');

  useEffect(() => {
    let disposed = false;
    let unsubscribe: (() => void) | undefined;
    walletKit().then(async kit => {
      const {KitEventType} = await import('@creit.tech/stellar-wallets-kit/types');
      if (disposed) return;
      unsubscribe = kit.on(KitEventType.STATE_UPDATED, ({payload}) => {
        if (payload.networkPassphrase !== NETWORK) { setError('Cambiá tu wallet a Stellar Testnet.'); setAddress(undefined); }
        else setAddress(payload.address);
      });
    }).catch(() => { /* Wallet remains available through the explicit connect action. */ });
    return () => { disposed = true; unsubscribe?.(); };
  }, []);

  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    let cursor: string | undefined;
    let failures = 0;
    const isCurrent = () => !disposed && currentAddress.current === address;
    async function tick() {
      try {
        const saved = address ? localStorage.getItem(pendingKey(address)) : null;
        if (address && saved) {
          const pending = JSON.parse(saved) as PendingTx;
          if (isCurrent()) { locked.current = true; setStage('confirming'); setHash(pending.hash); }
          try {
            const confirmed = await reconcile(pending);
            if (!isCurrent()) return;
            if (confirmed.done) {
              localStorage.removeItem(pendingKey(address));
              locked.current = false; setStage('idle'); setError('');
              const wrapped = confirmed.result as {unwrap?:()=>unknown};
              const result = typeof wrapped?.unwrap === 'function' ? wrapped.unwrap() : wrapped;
              if (pending.method === 'perform_trick') {
                const trick = result as TrickResult;
                if (trick.tag === 'Wipeout') { setPose('wipeout'); setMessage(`¡Al agua! Se fueron ${trick.values[0]} puntos. La próxima es tuya.`); setOutcome({kind:'wipeout',id:Date.now()}); }
                else if (trick.tag === 'Perfect') { setPose('celebrate'); setMessage(`¡Ola perfecta! ${trick.values[0]} puntos guardados.`); setOutcome({kind:'saved',id:Date.now()}); }
                else { setPose(requestedPose.current); setMessage('¡Bien surfeada! ¿Otra maniobra o guardás tus puntos?'); setOutcome({kind:'landed',id:Date.now()}); }
              } else if (pending.method === 'exit_wave') { setPose('celebrate'); setMessage(`¡A la orilla! ${String(result)} puntos guardados.`); setOutcome({kind:'saved',id:Date.now()}); }
              else { setPose('paddle'); setMessage('Estás en la ola. Elegí tu primera maniobra.'); }
            }
          } catch (err) {
            if (!isCurrent()) return;
            const detail = friendlyError(err);
            if (/transacción falló|venció sin confirmación/.test(detail)) {
              localStorage.removeItem(pendingKey(address)); locked.current = false; setStage('idle');
            }
            throw err;
          }
        } else if (isCurrent() && stage === 'confirming') { locked.current = false; setStage('idle'); }
        const next = await readSnapshot(address);
        if (!isCurrent()) return;
        setSnapshot(next); setOnline(true);
        // Event failures must not hide a successfully read gameplay snapshot.
        try {
          const incoming = await readEvents(next.ledger,cursor);
          if (!isCurrent()) return;
          cursor = incoming.cursor;
          setEvents(old => mergeEvents(old,incoming.events));
        } catch { cursor = undefined; }
        failures = 0;
      } catch (err) {
        if (!isCurrent()) return;
        setOnline(false); setError(friendlyError(err)); failures++;
      } finally {
        if (!disposed) timer = setTimeout(tick,Math.min(30_000,5000 * 2 ** failures));
      }
    }
    void tick();
    return () => { disposed = true; clearTimeout(timer); };
    // A pending transaction is persisted; the polling loop owns reconciliation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address,refresh]);

  const connect = useCallback(async () => {
    setConnecting(true); setError('');
    try { const wallet = await connectWallet(); setAddress(wallet.address); setSnapshot({ledger:0,board:[]}); setPose('carve'); }
    catch (err) { setError(friendlyError(err)); }
    finally { setConnecting(false); }
  }, []);
  const disconnect = useCallback(async () => {
    if (locked.current) return;
    await disconnectWallet(); setAddress(undefined); setSnapshot({ledger:0,board:[]}); setHash('');
  }, []);
  const fund = useCallback(async () => {
    if (!address) return;
    setFunding(true); setError('');
    try { await fundAccount(address); setMessage('Cuenta fondeada en Testnet. ¡A surfear!'); setRefresh(n=>n+1); }
    catch (err) { setError(friendlyError(err)); }
    finally { setFunding(false); }
  }, [address]);
  const act = useCallback(async (method:Action, aggressive=false) => {
    if (!address || locked.current) return;
    locked.current = true; setError(''); setStage('preparing');
    requestedPose.current = aggressive ? 'aerial' : 'carve';
    try {
      if (localStorage.getItem(pendingKey(address))) { setStage('confirming'); setRefresh(n=>n+1); return; }
      const prepared = await prepareAction(address,method,aggressive);
      if (currentAddress.current !== address) throw new Error('La cuenta cambió. Reconectá tu wallet.');
      setStage('signing');
      const signed = await signWithWallet(prepared.toXDR(),address);
      if (currentAddress.current !== address) throw new Error('La cuenta cambió. La jugada no se envió.');
      setStage('submitting');
      const pending = await submitSigned(signed.signedTxXdr,prepared,method);
      setHash(pending.hash); setStage('confirming'); setRefresh(n=>n+1);
    } catch (err) {
      setError(friendlyError(err));
      if (localStorage.getItem(pendingKey(address))) { setStage('confirming'); setRefresh(n=>n+1); }
      else { locked.current = false; setStage('idle'); }
    }
  }, [address]);
  const wave = snapshot.wave && snapshot.ledger < snapshot.wave.expires_at_ledger ? snapshot.wave : undefined;
  return {address,snapshot,wave,events,stage,message:stages[stage] || message,error,online,connecting,funding,pose,outcome,hash,connect,disconnect,fund,act,refresh:()=>setRefresh(n=>n+1)};
}
