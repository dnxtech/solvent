import { useEffect, useState } from 'react';
import { openEntries, readHistory, type Books, type Session } from './chain.ts';
import { countedEntry, formatUsd, parseUsd, type Entry } from './ledger.ts';

type Props = { session: Session; books: Books; onError: (e: unknown) => void };

export function Mine({ session, books, onError }: Props) {
  const [history, setHistory] = useState<readonly Entry[]>();
  const [amounts, setAmounts] = useState(new Map<string, bigint>());
  const [expected, setExpected] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    readHistory(session.account).then(setHistory).catch(onError);
  }, [session.account, books.version, onError]);

  if (!history) return null;
  if (history.length === 0) {
    return (
      <section className="card">
        <h2>Your entry</h2>
        <p className="badge red">You are not in these books</p>
        <p>This is a plain read: nothing was signed and nothing was recorded on-chain.</p>
      </section>
    );
  }

  const open = () => {
    setBusy(true);
    openEntries(session, history.map((e) => e.balance))
      .then(setAmounts)
      .catch(onError)
      .finally(() => setBusy(false));
  };

  let wanted: bigint | undefined;
  try {
    wanted = parseUsd(expected);
  } catch {
    wanted = undefined;
  }

  const show = (entry: Entry | undefined) => {
    if (!entry) return <span className="bad">not in the books</span>;
    const value = amounts.get(entry.balance);
    if (value === undefined) return <span className="cipher">🔒</span>;
    const short = wanted !== undefined && value < wanted;
    return <span className={short ? 'bad' : ''}>{formatUsd(value)} mUSD{short ? ' ✗ less than your records' : ''}</span>;
  };

  return (
    <section className="card">
      <h2>Your entry</h2>
      <label>
        Your records say you are owed <input value={expected} onChange={(e) => setExpected(e.target.value)} placeholder="500" /> mUSD
      </label>
      <p>
        <button disabled={busy} onClick={open}>{busy ? 'Opening…' : 'Open my entries'}</button>{' '}
        <small>The request is public (your address asked). The amounts are visible only to you.</small>
      </p>
      <p>Today: {show(history.at(-1))}</p>
      <table>
        <thead>
          <tr>
            <th>Published answer</th>
            <th>What was counted for you</th>
          </tr>
        </thead>
        <tbody>
          {[...books.attestations].reverse().map((a) => (
            <tr key={String(a.version)}>
              <td>
                {new Date(Number(a.time) * 1000).toLocaleString()} · {a.solvent ? 'SOLVENT' : 'INSOLVENT'}
              </td>
              <td>{show(countedEntry(history, a.version))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
