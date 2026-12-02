import { NETWORK } from './config';
let kitPromise: Promise<typeof import('@creit.tech/stellar-wallets-kit/sdk').StellarWalletsKit> | undefined;
export function walletKit() {
  kitPromise ??= Promise.all([
    import('@creit.tech/stellar-wallets-kit/sdk'),
    import('@creit.tech/stellar-wallets-kit/modules/freighter'),
    import('@creit.tech/stellar-wallets-kit/modules/xbull'),
    import('@creit.tech/stellar-wallets-kit/modules/lobstr'),
    import('@creit.tech/stellar-wallets-kit/types'),
  ]).then(([{StellarWalletsKit}, {VarialModule}, {xBullModule}, {LobstrModule}, {Networks}]) => {
    StellarWalletsKit.init({modules:[new VarialModule(), new xBullModule(), new LobstrModule()], network:Networks.TESTNET});
    return StellarWalletsKit;
  }).catch(error => { kitPromise = undefined; throw error; });
  return kitPromise;
}
export async function connectWallet() { return (await walletKit()).authModal(); }
export async function disconnectWallet() { return (await walletKit()).disconnect(); }
export async function verifyWallet(player: string) {
  const kit = await walletKit();
  const {address} = await kit.fetchAddress();
  if (address !== player) throw new Error('La cuenta cambió. Reconectá la wallet antes de continuar.');
  try {
    const network = await kit.getNetwork();
    if (network.networkPassphrase !== NETWORK) throw new Error('Cambiá tu wallet a Stellar Testnet.');
  } catch (error) {
    // xBull and Lobstr explicitly report -3 for unsupported network discovery.
    // Both receive the mandatory Testnet passphrase when signing.
    if (!(typeof error === 'object' && error !== null && 'code' in error && error.code === -3)) throw error;
  }
}
export async function signWithWallet(xdr: string, address: string) {
  await verifyWallet(address);
  return (await walletKit()).signTransaction(xdr, {address, networkPassphrase:NETWORK});
}
export async function fundAccount(address: string) {
  const response = await fetch(`https://friendbot.stellar.org?addr=${encodeURIComponent(address)}`);
  if (!response.ok) throw new Error('Friendbot no pudo fondear la cuenta. Puede estar fondeada o temporalmente limitado.');
}
