# Solvent

Proves an exchange holds enough to cover its customers, without showing any balance.

## Demo

Live app: https://dnxtech.github.io/solvent/ (BSC testnet). The board and its answer need no wallet.

## What it does

An exchange that quietly runs short, or leaves you off its books, is usually found out when withdrawals freeze.
Publishing every balance is not an option. Solvent keeps each balance encrypted on-chain and keeps an encrypted
running total. Anyone can see whether the public reserve covers that total, and each customer can open their own
entry, including what was counted for them in every earlier answer.

## Tests

```bash
npm test
```

Run from the repository root with Node 24. It installs what it needs, then runs the contract tests (the whole flow on
the FHEVM mock: cover the books, drain the reserve, catch a short-changed entry) and the web unit tests.

## Evidence from BSC testnet

- [End-to-end run of the product code](docs/evidence/testnet-smoke.md), with transaction hashes
- [What became public](docs/evidence/privacy-check.md): who could decrypt, and what each chain recorded
- [Browser walkthrough](docs/evidence/walkthrough.md), including the one timing target it missed
- [The demo deployment](docs/evidence/deployment.md), including how its short-change was staged

## Built at BNB Privacy Hackathon

Track: Zama, Confidential Onchain Finance. Built from scratch during the event.

## How it works

| Folder | What is in it |
|---|---|
| `contracts/` | `Solvent.sol` (books, encrypted total, verified answer), `MockUSD.sol`, tests |
| `web/` | React app with no server: board, customer self-check, operator desk. Encrypts and decrypts in the browser |
| `live/` | Scripts that deploy, seed and smoke-test on BSC testnet |
| `demo/` | Script that records the demo video from the built app |

1. The operator encrypts each balance in the browser and posts it. The contract keeps a `euint128` total of
   `euint64` entries, so a fake huge entry cannot wrap the total around.
2. The reserve sits in the contract. Every change to books or reserve computes an encrypted `total <= reserve` and
   marks the status UNVERIFIED.
3. Anyone decrypts that one yes/no through Zama's KMS and publishes it with its proof. The contract verifies the proof.
4. A customer reads their history (no signature needed to see they are missing) and decrypts their own entries.

| Value | Who can read it |
|---|---|
| A customer's balance | That customer, and the operator who typed it |
| The total owed | Nobody through the protocol |
| Covered or not, reserve, customer addresses, times | Everyone |
| Who opened their own entry, and which one | Everyone (the Zama Gateway chain records the address and handle) |

### Limits, stated plainly

- Coverage is of **listed** entries. A missing or short entry is caught only if that customer looks.
- Each published answer reveals one bit about the total.
- Borrowing reserve for longer than one transaction is not detected.
- After a change, the new answer takes about 16 seconds, mostly Zama's public decryption.
- The operator is a single key.
- A wrong entry is visible to its owner but not provable to others: there are no signed receipts yet.
- Testnet, mock token, unaudited.

## Tech stack

Solidity 0.8.28, Zama FHEVM (`@fhevm/solidity` 0.14.9), Hardhat 3, `@zama-fhe/sdk` 3.10.0, viem, React, Vite.

## Run locally

```bash
cd web && npm install --ignore-scripts && npm run dev
```

That shows the demo deployment. To run your own, copy `.env.example` to `.env`, then:

```bash
cd contracts && npm install --ignore-scripts && npm run build
cd ../live && npm install --ignore-scripts && npm run deploy && npm run seed
```

`deploy` writes the new addresses to `web/src/deployment.json`.

| Variable (in `.env`) | Purpose |
|---|---|
| `DEPLOYER_PK` | Throwaway testnet key for `live/` scripts |
| `DAN_ADDRESS` | Wallet that plays the customer in the seeded demo |

## Contract addresses

| Network | Address | Explorer |
|---|---|---|
| BSC testnet | Solvent 0xaf99e0a5ccad903220a4533b473c0370c4b009f8 | https://testnet.bscscan.com/address/0xaf99e0a5ccad903220a4533b473c0370c4b009f8 |
| BSC testnet | MockUSD 0x5b24625722263e24f69a58bdfe4fc8a23e623a9a | https://testnet.bscscan.com/address/0x5b24625722263e24f69a58bdfe4fc8a23e623a9a |

## Roadmap

Multisig operator, reserve-ownership proof, signed deposit receipts, relayer proxy for mainnet, a keeper that
publishes answers, paging for large books, an audit.

## License

MIT
