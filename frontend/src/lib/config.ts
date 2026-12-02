import { Networks } from '@stellar/stellar-sdk';
export const CONTRACT_ID = process.env.NEXT_PUBLIC_CONTRACT_ID || 'CA3J66JTH7EBLJ7DQRCGZOBMWMBLQH2MTLGPZPC4NZWRXRHBYK2MPBQD';
export const RPC_URL = process.env.NEXT_PUBLIC_STELLAR_RPC_URL || 'https://soroban-testnet.stellar.org';
export const NETWORK = Networks.TESTNET;
export const EXPLORER = 'https://stellar.expert/explorer/testnet';
export const shortAddress = (address: string) => `${address.slice(0,4)}…${address.slice(-4)}`;
const safeChances = [90, 80, 70, 60, 50];
const tubeChances = [70, 60, 45, 35, 25];
export const chance = (level: number, aggressive: boolean) => (aggressive ? tubeChances : safeChances)[Math.max(0, Math.min(4, level - 1))];
