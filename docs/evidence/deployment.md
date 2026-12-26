# Demo deployment

Date: 2026-12-26. Network: BSC testnet (chain 97). Commands: `cd live && npm run deploy && npm run seed`.

| Contract | Address |
|---|---|
| Solvent | https://testnet.bscscan.com/address/0xaf99e0a5ccad903220a4533b473c0370c4b009f8 |
| MockUSD | https://testnet.bscscan.com/address/0x5b24625722263e24f69a58bdfe4fc8a23e623a9a |

After seeding, a script lowered the demo customer's entry to 0 for one published answer and then restored it to 500,
so the self-check has a short-change to show. The last six lines below are that step. The demo video then added one
customer owed 750, took 5,000 from the reserve, and the reserve was added back afterwards.

```text
MockUSD at 0x5b24625722263e24f69a58bdfe4fc8a23e623a9a
Solvent at 0xaf99e0a5ccad903220a4533b473c0370c4b009f8
wrote web/src/deployment.json
mint  tx 0x92135729dd3be8b6347a5a9b264dfa919ccdf94b392968708ba9ba1706f83655
approve  tx 0xcb8e3a5c3a0563dc5338f94641eb0e6f45c0db34ba24b4eb146a10ed3c647c9b
depositReserve  tx 0x83879199bb22d5c7da194e5fcf963a2a39487434fff812a4267fcd72ee9080a0
setBalances  tx 0x1eaf965dcf14986c59ce6913801d7835f60d580d947b5d97085dfe1f52eec5b8
public decrypt 12382 ms
finalize  tx 0xb0df908f79f8b10d113bd31e1724eb236a43f374ab52ce566eaf7e3c07b48a6e
solvent: true
setBalances  tx 0x017f2ee75e515262f5a941f54952b6767cea2d759aee485fbcd20b4458f887cf
public decrypt 11645 ms
finalize  tx 0x6c7b7598e526422db429d864cdb76e45f013f0692223eef0c398a2b54658abe0
Dan posted at 0; solvent: true
setBalances  tx 0x3075cabb25dfedf6f4d7065bfa8075b4968e97b078d475245981e50136de286e
public decrypt 12060 ms
finalize  tx 0x22e3af8a887e73c17684c6d4831591408bb75c0e6a3dfa3f42c2c8675ac3a424
Dan posted at 500; solvent: true
```

Earlier deployments of the same code (`0x9dcf171bbf5b97c730ae39a99babe29fcb174069`,
`0x830b49af1c58325978e5cad2944658f1a7b49be1`) were used for the browser walkthrough and trial takes.
