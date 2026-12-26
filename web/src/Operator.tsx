import { useState } from 'react';
import { depositReserve, postBatch, withdrawReserve, type Session } from './chain.ts';
import { parseRows, parseUsd } from './ledger.ts';

type Props = { session: Session; onSent: () => unknown; onError: (e: unknown) => void };

export function Operator({ session, onSent, onError }: Props) {
  const [rows, setRows] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState('');

  const run = (label: string, action: () => Promise<void>) => {
    setBusy(label);
    Promise.resolve()
      .then(action)
      .then(onSent)
      .catch(onError)
      .finally(() => setBusy(''));
  };

  return (
    <section className="card">
      <h2>Operator desk</h2>
      <textarea rows={5} value={rows} onChange={(e) => setRows(e.target.value)} placeholder="0xCustomerAddress, 500" />
      <p>
        <button
          disabled={!!busy}
          onClick={() =>
            run('post', async () => {
              for (const batch of parseRows(rows)) await postBatch(session, batch);
            })
          }
        >
          Encrypt and post balances
        </button>
      </p>
      <p>
        <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount in mUSD" />{' '}
        <button disabled={!!busy} onClick={() => run('deposit', () => depositReserve(session, parseUsd(amount)))}>
          Add to reserve
        </button>{' '}
        <button className="danger" disabled={!!busy} onClick={() => run('withdraw', () => withdrawReserve(session, parseUsd(amount)))}>
          Take from reserve
        </button>
      </p>
      {busy && <p>Working: {busy}… confirm in your wallet.</p>}
    </section>
  );
}
