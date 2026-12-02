import { describe,it,expect,vi,afterEach } from 'vitest';
import { Account, Address, Keypair, SorobanDataBuilder, TransactionBuilder, xdr } from '@stellar/stellar-sdk';
import { friendlyError,mergeEvents,mergeHistory,reconstructRuns,reserveTrickResources,reconcile,server,submitSigned,pendingKey, type ChainEvent } from '../src/lib/chain';
import { NETWORK } from '../src/lib/config';
afterEach(()=>vi.restoreAllMocks());
describe('confirmed chain state',()=> {
  it('deduplicates cursor pages and bounds visible events',()=> {
    const events=Array.from({length:8},(_,i)=>({id:String(i),ledger:i,name:'wave_started'} as ChainEvent));
    expect(mergeEvents(events.slice(0,4),events).map(e=>e.id)).toEqual(['7','6','5','4','3']);
  });
  it('keeps a longer local event history and reconstructs runs from contract events',()=> {
    const event=(id:string,name:string,ledger:number,points=0,perfect=false):ChainEvent=>({id,name,ledger,points,perfect,hash:`tx-${id}`,player:'GPLAYER'});
    const events=[
      event('1','wave_started',1),event('2','trick_landed',2,100),event('3','wave_exited',3,100),
      event('4','wave_started',4),event('5','trick_landed',5,200),event('6','wipeout',6,200),
      event('7','wave_started',7),event('8','trick_landed',8,200),event('9','wave_exited',9,200,true),
      ...Array.from({length:8},(_,i)=>event(`old-${i}`,'wave_started',10+i)),
    ];
    expect(mergeHistory([],events)).toHaveLength(17);
    expect(reconstructRuns(events.slice(0,9)).map(run=>[run.status,run.points])).toEqual([['perfect',200],['wipeout',200],['saved',100]]);
    expect(reconstructRuns(events).at(-1)?.status).toBe('saved');
  });
  it('translates contract errors and signature cancellation',()=> {
    expect(friendlyError(new Error('Error(Contract, #2)'))).toContain('rompió');
    expect(friendlyError({message:'User rejected'})).toContain('cancelada');
  });
  it('reserves writable dependencies even when simulation predicts wipeout',()=> {
    const addr=new Address(Keypair.random().publicKey()).toScAddress();
    const key=xdr.LedgerKey.contractData(new xdr.LedgerKeyContractData({contract:addr,key:xdr.ScVal.scvSymbol('profile'),durability:xdr.ContractDataDurability.persistent}));
    const initial=new SorobanDataBuilder().setFootprint([key],[]).setResources(150000,0,0).setResourceFee(120);
    const next=reserveTrickResources(initial).build();
    expect(next.resources.footprint.readOnly).toHaveLength(0);
    expect(next.resources.footprint.readWrite).toHaveLength(1);
    expect(next.resources.writeBytes).toBeGreaterThanOrEqual(8000);
    expect(next.resourceFee).toBe(1000120n);
  });
  it('retains unknown pending transactions until the ledger confirms expiry',async()=> {
    vi.spyOn(server,'getTransaction').mockResolvedValue({status:'NOT_FOUND',latestLedgerCloseTime:100} as never);
    expect(await reconcile({hash:'abc',method:'paddle_in',expiresAt:120,submittedAt:0})).toEqual({done:false});
    vi.spyOn(server,'getTransaction').mockResolvedValue({status:'NOT_FOUND',latestLedgerCloseTime:151} as never);
    await expect(reconcile({hash:'abc',method:'paddle_in',expiresAt:120,submittedAt:0})).rejects.toThrow('venció');
  });
  it('persists the hash before submission so lost responses cannot duplicate moves',async()=> {
    const storage=new Map<string,string>();
    vi.stubGlobal('localStorage',{setItem:(k:string,v:string)=>storage.set(k,v),getItem:(k:string)=>storage.get(k),removeItem:(k:string)=>storage.delete(k)});
    const pair=Keypair.random();
    const tx=new TransactionBuilder(new Account(pair.publicKey(),'1'),{fee:'100',networkPassphrase:NETWORK}).setTimeout(90).build();
    tx.sign(pair);
    vi.spyOn(server,'sendTransaction').mockRejectedValue(new Error('fetch failed'));
    await expect(submitSigned(tx.toXDR(),tx,'paddle_in')).rejects.toThrow();
    expect(storage.get(pendingKey(pair.publicKey()))).toContain('paddle_in');
    vi.unstubAllGlobals();
  });
});
