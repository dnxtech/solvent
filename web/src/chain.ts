import { createPublicClient, createWalletClient, custom, http, parseAbi, type Address, type EIP1193Provider } from 'viem';
import { bscTestnet } from 'viem/chains';
import { ZamaSDK, createConfig } from '@zama-fhe/sdk';
import { createConfig as createWalletConfig, ViemProvider } from '@zama-fhe/sdk/viem';
import { bscTestnet as fheBscTestnet } from '@zama-fhe/sdk/chains';
import { web } from '@zama-fhe/sdk/web';
import deployment from './deployment.json';
import type { Attestation, Entry } from './ledger.ts';

export const solventAddress = deployment.solvent as Address;
export const tokenAddress = deployment.token as Address;
export const deployed = !/^0x0{40}$/.test(solventAddress);

export const solventAbi = parseAbi([
  'struct Entry { uint64 version; bytes32 balance; }',
  'struct Attestation { uint64 version; uint64 time; uint128 reserve; bool solvent; }',
  'function operator() view returns (address)',
  'function version() view returns (uint64)',
  'function reserve() view returns (uint128)',
  'function status() view returns (uint8)',
  'function pendingResult() view returns (bytes32)',
  'function customers() view returns (address[])',
  'function historyOf(address) view returns (Entry[])',
  'function attestations() view returns (Attestation[])',
  'function setBalances(address[] customers, bytes32[] values, bytes inputProof)',
  'function depositReserve(uint128 amount)',
  'function withdrawReserve(uint128 amount)',
  'function finalize(bool solvent, bytes decryptionProof)',
]);

export const tokenAbi = parseAbi([
  'function mint(address to, uint256 value)',
  'function approve(address spender, uint256 value) returns (bool)',
]);

const rpcUrl = 'https://bsc-testnet-rpc.publicnode.com';
export const publicClient = createPublicClient({ chain: bscTestnet, transport: http(rpcUrl) });
const fheChain = { ...fheBscTestnet, network: rpcUrl };
const relayers = { [fheChain.id]: web() };
const contract = { address: solventAddress, abi: solventAbi } as const;

export type Books = {
  operator: Address;
  version: bigint;
  reserve: bigint;
  status: number;
  pendingResult: `0x${string}`;
  attestations: readonly Attestation[];
  rows: Array<{ customer: Address; handle: `0x${string}` }>;
};

/** Everything a visitor can see, from plain reads: no wallet and no decryption. */
export async function readBooks(): Promise<Books> {
  const [operator, version, reserve, status, pendingResult, customers, attestations] = await publicClient.multicall({
    allowFailure: false,
    contracts: [
      { ...contract, functionName: 'operator' },
      { ...contract, functionName: 'version' },
      { ...contract, functionName: 'reserve' },
      { ...contract, functionName: 'status' },
      { ...contract, functionName: 'pendingResult' },
      { ...contract, functionName: 'customers' },
      { ...contract, functionName: 'attestations' },
    ],
  });
  const rows = await Promise.all(
    customers.slice(0, 20).map(async (customer) => {
      const history = await readHistory(customer);
      return { customer, handle: history.at(-1)!.balance };
    }),
  );
  return { operator, version, reserve, status, pendingResult, attestations, rows };
}

export async function readHistory(customer: Address): Promise<readonly Entry[]> {
  return publicClient.readContract({ ...contract, functionName: 'historyOf', args: [customer] });
}

let reader: ZamaSDK | undefined;

/** The public yes/no and its KMS proof. Needs no wallet. */
export async function decryptAnswer(handle: `0x${string}`) {
  reader ??= new ZamaSDK(createConfig({ chains: [fheChain], relayers, provider: new ViemProvider({ publicClient }) }));
  const result = await reader.decryption.decryptPublicValues([handle]);
  return { solvent: Boolean(result.clearValues[handle]), proof: result.decryptionProof };
}

export type Session = Awaited<ReturnType<typeof connectWallet>>;

const injected = () => (window as unknown as { ethereum?: EIP1193Provider }).ethereum;

/** Calls `onStale` when the wallet moves to another account or chain. Returns the cleanup. */
export function watchWallet(onStale: () => void): () => void {
  const ethereum = injected();
  if (!ethereum) return () => {};
  const accounts = () => onStale();
  const chain = (id: string) => {
    if (Number(id) !== bscTestnet.id) onStale();
  };
  ethereum.on('accountsChanged', accounts);
  ethereum.on('chainChanged', chain);
  return () => {
    ethereum.removeListener('accountsChanged', accounts);
    ethereum.removeListener('chainChanged', chain);
  };
}

/** `choose` reopens the wallet's account picker, to move to another account. */
export async function connectWallet(choose = false) {
  const ethereum = injected();
  if (!ethereum) throw new Error('No browser wallet found');
  if (choose) await ethereum.request({ method: 'wallet_requestPermissions', params: [{ eth_accounts: {} }] });
  const [account] = await ethereum.request({ method: 'eth_requestAccounts' });
  if (!account) throw new Error('The wallet returned no account');
  const walletClient = createWalletClient({ account, chain: bscTestnet, transport: custom(ethereum) });
  try {
    await walletClient.switchChain({ id: bscTestnet.id });
  } catch {
    await walletClient.addChain({ chain: bscTestnet });
  }
  const sdk = new ZamaSDK(createWalletConfig({ chains: [fheChain], publicClient, walletClient, ethereum, relayers }));

  async function send(request: Parameters<typeof walletClient.writeContract>[0]) {
    const hash = await walletClient.writeContract(request);
    const receipt = await publicClient.waitForTransactionReceipt({ hash });
    if (receipt.status !== 'success') throw new Error(`Transaction reverted: ${hash}`);
  }

  return { account, walletClient, sdk, send };
}

const write = { address: solventAddress, abi: solventAbi, chain: bscTestnet } as const;

export async function publishAnswer(s: Session, answer: { solvent: boolean; proof: `0x${string}` }) {
  await s.send({ ...write, account: s.account, functionName: 'finalize', args: [answer.solvent, answer.proof] });
}

export async function postBatch(s: Session, batch: ReadonlyArray<{ customer: Address; value: bigint }>) {
  const input = await s.sdk.encrypt({
    values: batch.map((row) => ({ type: 'euint64' as const, value: row.value })),
    contractAddress: solventAddress,
    userAddress: s.account,
  });
  await s.send({
    ...write,
    account: s.account,
    functionName: 'setBalances',
    args: [batch.map((row) => row.customer), input.encryptedValues as `0x${string}`[], input.inputProof],
  });
}

export async function depositReserve(s: Session, amount: bigint) {
  const token = { address: tokenAddress, abi: tokenAbi, chain: bscTestnet, account: s.account } as const;
  await s.send({ ...token, functionName: 'mint', args: [s.account, amount] });
  await s.send({ ...token, functionName: 'approve', args: [solventAddress, amount] });
  await s.send({ ...write, account: s.account, functionName: 'depositReserve', args: [amount] });
}

export async function withdrawReserve(s: Session, amount: bigint) {
  await s.send({ ...write, account: s.account, functionName: 'withdrawReserve', args: [amount] });
}

const short = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;

/** A wallet says "not authorized" when this site may not sign with the account. Say which ones it may use. */
async function explainRefusal(account: Address, error: unknown) {
  if (!(error instanceof Error) || !error.message.includes('not been authorized')) return error;
  const allowed = await injected()!.request({ method: 'eth_accounts' }).catch((): Address[] => []);
  return new Error(
    `Your wallet refused to sign for ${short(account)}. It lets this site use: ${allowed.map(short).join(', ') || 'no account'}. ` +
      `In the wallet, disconnect this site, reload the page, and connect with only ${short(account)}.`,
  );
}

/** A user decryption: the wallet signs a permit, and only this browser learns the amounts. */
export async function openEntries(s: Session, handles: readonly `0x${string}`[]) {
  await s.sdk.permits.grantPermit([solventAddress]).catch(async (error: unknown) => {
    throw await explainRefusal(s.account, error);
  });
  const opened = new Map<`0x${string}`, bigint>();
  // One request carries at most 2048 encrypted bits, which is 32 balances.
  for (let i = 0; i < handles.length; i += 32) {
    const batch = handles.slice(i, i + 32);
    const clear = await s.sdk.decryption.decryptValues(
      batch.map((encryptedValue) => ({ encryptedValue, contractAddress: solventAddress })),
    );
    for (const handle of batch) opened.set(handle, clear[handle] as bigint);
  }
  return opened;
}
