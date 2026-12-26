export type Entry = { version: bigint; balance: `0x${string}` };
export type Attestation = { version: bigint; time: bigint; reserve: bigint; solvent: boolean };

export const MAX_BATCH = 8;
const UNIT = 1_000_000n;

/** The entry that was in the total when `version` was attested: the last one written at or before it. */
export function countedEntry(history: readonly Entry[], version: bigint): Entry | undefined {
  return history.filter((e) => e.version <= version).at(-1);
}

export function parseUsd(text: string): bigint {
  const match = /^(\d+)(?:\.(\d{1,6}))?$/.exec(text.trim());
  if (!match) throw new Error(`Not an amount: "${text}"`);
  return BigInt(match[1]!) * UNIT + BigInt((match[2] ?? '').padEnd(6, '0'));
}

export function formatUsd(value: bigint): string {
  const cents = ((value % UNIT) / 10_000n).toString().padStart(2, '0');
  return `${(value / UNIT).toLocaleString('en-US')}.${cents}`;
}

/** One "address, amount" per line, split into batches the contract accepts. */
export function parseRows(text: string): Array<Array<{ customer: `0x${string}`; value: bigint }>> {
  const rows = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [address = '', amount = ''] = line.split(',').map((part) => part.trim());
      if (!/^0x[0-9a-fA-F]{40}$/.test(address)) throw new Error(`Not an address: "${address}"`);
      return { customer: address as `0x${string}`, value: parseUsd(amount) };
    });
  if (rows.length === 0) throw new Error('No rows');
  const batches = [];
  for (let i = 0; i < rows.length; i += MAX_BATCH) batches.push(rows.slice(i, i + MAX_BATCH));
  return batches;
}
