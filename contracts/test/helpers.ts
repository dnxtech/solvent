import { network } from 'hardhat';
import { getAddress, pad, toHex } from 'viem';

export const usd = (n: number) => BigInt(n) * 1_000_000n;
export const filler = (i: number) => getAddress(pad(toHex(i + 1000), { size: 20 }));

export async function setup() {
  const { viem, fhevm } = await network.connect();
  const client = await viem.getPublicClient();
  const [operator, dan, bob] = await viem.getWalletClients();
  const token = await viem.deployContract('MockUSD');
  const solvent = await viem.deployContract('Solvent', [token.address]);
  const mine = async (hash: `0x${string}`) => client.waitForTransactionReceipt({ hash });

  await mine(await token.write.mint([operator.account.address, usd(1_000_000)]));
  await mine(await token.write.approve([solvent.address, usd(1_000_000)]));

  const deposit = async (amount: bigint) => mine(await solvent.write.depositReserve([amount]));
  const withdraw = async (amount: bigint) => mine(await solvent.write.withdrawReserve([amount]));

  const post = async (customers: `0x${string}`[], values: bigint[]) => {
    const input = await fhevm.client.encryptValues({
      values: values.map((value) => ({ type: 'euint64' as const, value })),
      contractAddress: solvent.address,
      userAddress: operator.account.address,
    });
    return mine(
      await solvent.write.setBalances([
        customers,
        input.encryptedValues as `0x${string}`[],
        input.inputProof as `0x${string}`,
      ]),
    );
  };

  /** What the web app does off-chain: decrypt the public yes/no and keep the KMS proof. */
  const answer = async () => {
    const result = await fhevm.helpers.decryptPublicBoolWithSignatures({ ebool: await solvent.read.pendingResult() });
    return { solvent: result.clearValue, proof: result.checkSignaturesArgs.decryptionProof };
  };

  const publish = async () => {
    const a = await answer();
    await mine(await solvent.write.finalize([a.solvent, a.proof]));
  };

  const open = async (handle: `0x${string}`, as: `0x${string}`) =>
    fhevm.helpers.decryptUint64({ euint64: handle, contractAddress: solvent.address, userAddress: as });

  return { viem, fhevm, client, operator, dan, bob, token, solvent, mine, deposit, withdraw, post, answer, publish, open };
}
