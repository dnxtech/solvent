import { useCallback, useEffect, useState } from 'react';
import { connectWallet, deployed, readBooks, watchWallet, type Books, type Session } from './chain.ts';
import { Board } from './Board.tsx';
import { Mine } from './Mine.tsx';
import { Operator } from './Operator.tsx';

export function App() {
  const [books, setBooks] = useState<Books>();
  const [session, setSession] = useState<Session>();
  const [error, setError] = useState('');

  const fail = useCallback((e: unknown) => setError(e instanceof Error ? e.message.split('\n')[0]! : String(e)), []);

  const refresh = useCallback(() => readBooks().then(setBooks).catch(fail), [fail]);
  // Poll faster while an answer is awaited, so the badge turns as soon as the proof lands.
  const waiting = books?.status === 0 && books.version > 0n;

  useEffect(() => {
    if (!deployed) return;
    void refresh();
    const timer = setInterval(refresh, waiting ? 1000 : 3000);
    return () => clearInterval(timer);
  }, [refresh, waiting]);

  // A switched account or chain ends the session, so nothing is shown or signed for the wrong wallet.
  useEffect(() => watchWallet(() => setSession(undefined)), []);

  const connect = () => connectWallet(!!session).then(setSession).catch(fail);
  const isOperator = !!session && !!books && session.account.toLowerCase() === books.operator.toLowerCase();

  return (
    <main>
      <header>
        <h1>Solvent</h1>
        <p>Does the reserve cover the books? Anyone can see the answer. No balance is published.</p>
        <button onClick={connect}>{session ? `${session.account.slice(0, 6)}…${session.account.slice(-4)}` : 'Connect wallet'}</button>
      </header>
      {error && <p className="error" onClick={() => setError('')}>{error} (dismiss)</p>}
      {!deployed && <p className="card">The contract is not deployed yet.</p>}
      {books && (
        <>
          <Board books={books} session={session} isOperator={isOperator} onSent={refresh} onError={fail} />
          {session && <Mine key={session.account} session={session} books={books} onError={fail} />}
          {session && isOperator && <Operator session={session} onSent={refresh} onError={fail} />}
        </>
      )}
      <footer>BSC testnet · balances encrypted with Zama FHE · no server behind this page</footer>
    </main>
  );
}
