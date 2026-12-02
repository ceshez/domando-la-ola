import { Networks } from '@stellar/stellar-sdk';
export const CONTRACT_ID = process.env.NEXT_PUBLIC_CONTRACT_ID || 'CAUUJK7MRZBEEHBDSPT3QHOI6N3HB4VT2UJVQF7N2J7S2EROHYVI2VNW';
export const RPC_URL = process.env.NEXT_PUBLIC_STELLAR_RPC_URL || 'https://soroban-testnet.stellar.org';
export const NETWORK = Networks.TESTNET;
export const EXPLORER = 'https://stellar.expert/explorer/testnet';
export const shortAddress = (address: string) => `${address.slice(0,4)}…${address.slice(-4)}`;
export const chance = (level: number, aggressive: boolean) => aggressive ? (level < 2 ? 0 : 70 - 10 * (level - 1)) : 80 - 12 * (level - 1);
