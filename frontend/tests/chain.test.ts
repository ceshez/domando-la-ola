import { describe,it,expect,vi,afterEach } from 'vitest';
import { Account, Address, Keypair, SorobanDataBuilder, TransactionBuilder, xdr } from '@stellar/stellar-sdk';
import { friendlyError,mergeEvents,reserveTrickResources,reconcile,server,submitSigned,pendingKey, type ChainEvent } from '../src/lib/chain';
import { NETWORK } from '../src/lib/config';
afterEach(()=>vi.restoreAllMocks());
describe('confirmed chain state',()=> {
  it('deduplicates cursor pages and bounds visible events',()=> {
    const events=Array.from({length:8},(_,i)=>({id:String(i),ledger:i,name:'wave_started'} as ChainEvent));
    expect(mergeEvents(events.slice(0,4),events).map(e=>e.id)).toEqual(['7','6','5','4','3']);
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
