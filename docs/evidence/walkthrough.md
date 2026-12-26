# Browser walkthrough

2026-12-26. The app served on the developer's computer, against an earlier BSC testnet deployment of the same code.

| Step | Result | Wallet |
|---|---|---|
| 1. No wallet connected | ✓ SOLVENT, ciphertext rows | none |
| 2. Customer opens their entries, records say 500 | ✓ 500.00 today and 500.00 counted, no flag | MetaMask |
| 3. Unlisted account (the operator) | ✓ "You are not in these books", no signature requested | stand-in |
| 4. Customer posted at 0, published, then 500 again | ✓ ✗ on the 0.00 answer only; the other two answers show 500.00 | stand-in |
| 5. Money shot, click to red badge | ✗ **target missed**: 16.0 s and 16.1 s (target 15 or less). Amber after 2.7 to 4.0 s | stand-in |
| 6. Batch of 8 from the browser | ✓ about 12 s from click to transaction (encryption) | stand-in |
| 7. Leave the demo green | ✓ reserve 15,000.00, SOLVENT | stand-in |

"Stand-in" is a test wallet written in code: it signed with throwaway testnet keys and asked for no
confirmation, so the timings contain no wallet clicks. MetaMask's transaction prompts have not been exercised.

Step 5 was timed once before and once after making the page refresh faster. The total did not change: most of it is the
wait for Zama's public decryption (about 12 s here).

Seen before step 2 passed: MetaMask refused the signature ("not been authorized"). It worked once the site's allowed
account was exactly the customer's. The cause of the first refusal was not confirmed.

This run left the demo books with eight extra 1.00 entries and the customer's 0.00 episode in their history.
