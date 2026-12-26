import { useEffect, useRef, useState } from 'react';
import { decryptAnswer, publishAnswer, type Books, type Session } from './chain.ts';
import { formatUsd } from './ledger.ts';

type Answer = { handle: string; solvent: boolean; proof: `0x${string}` };
type Props = { books: Books; session?: Session; isOperator: boolean; onSent: () => unknown; onError: (e: unknown) => void };

const BADGE = [
  { label: 'UNVERIFIED', tone: 'amber' },
  { label: 'SOLVENT', tone: 'green' },
  { label: 'INSOLVENT', tone: 'red' },
] as const;

export function Board({ books, session, isOperator, onSent, onError }: Props) {
  const [answer, setAnswer] = useState<Answer>();
  const [publishing, setPublishing] = useState(false);
  const autoPublished = useRef('');
  const waiting = books.status === 0 && books.version > 0n;
  const ready = waiting && answer?.handle === books.pendingResult ? answer : undefined;
  const badge = BADGE[books.status] ?? BADGE[0];

  useEffect(() => {
    if (!waiting || answer?.handle === books.pendingResult) return;
    const handle = books.pendingResult;
    let live = true;
    // The network needs a moment to compute the new handle, so a failed try is repeated.
    const attempt = () =>
      decryptAnswer(handle)
        .then((a) => live && setAnswer({ handle, ...a }))
        .catch(() => live && setTimeout(attempt, 2000));
    void attempt();
    return () => {
      live = false;
    };
  }, [waiting, books.pendingResult, answer?.handle]);

  const publish = (a: Answer) => {
    if (!session) return;
    setPublishing(true);
    publishAnswer(session, a)
      .then(onSent)
      .catch(onError)
      .finally(() => setPublishing(false));
  };

  // The operator's own screen publishes straight away; anyone else can press the button.
  useEffect(() => {
    if (!ready || !isOperator || autoPublished.current === ready.handle) return;
    autoPublished.current = ready.handle;
    publish(ready);
  });

  return (
    <section className="card">
      <div className={`badge ${badge.tone}`}>{badge.label}</div>
      <p className="reserve">
        Reserve <strong>{formatUsd(books.reserve)} mUSD</strong> · version {String(books.version)}
      </p>
      {waiting && !ready && <p>The books or the reserve changed. Waiting for the network's yes or no…</p>}
      {ready && (
        <p>
          Answer: the reserve <strong>{ready.solvent ? 'covers' : 'does not cover'}</strong> what is owed.{' '}
          <button disabled={!session || publishing} onClick={() => publish(ready)}>
            {publishing ? 'Publishing…' : session ? 'Publish proof on-chain' : 'Connect a wallet to publish'}
          </button>
        </p>
      )}
      <table>
        <thead>
          <tr>
            <th>Customer</th>
            <th>Balance as the chain holds it</th>
          </tr>
        </thead>
        <tbody>
          {books.rows.map((row) => (
            <tr key={row.customer}>
              <td>{`${row.customer.slice(0, 6)}…${row.customer.slice(-4)}`}</td>
              <td className="cipher">🔒 {row.handle.slice(0, 26)}…</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <small>
          Coverage is of the customers listed here only. Each published answer reveals one bit about the total: whether
          it is at or below the reserve.
        </small>
      </p>
    </section>
  );
}
