# Testnet end-to-end smoke

Date: 2026-12-25. Network: BSC testnet (chain 97). Command: `cd live && npm run smoke`, run on the committed product code.

Solvent: https://testnet.bscscan.com/address/0x93816bce321a16447c2ed67e4c2aa98826809cbf

```text
MockUSD at 0xa1b33657d39faeaadc5bfb577c7df6620b839412
Solvent at 0x93816bce321a16447c2ed67e4c2aa98826809cbf
mint  tx 0x0621a55b77de4a3f4c302ba5c59a691b0ee754c27e42ec2d055988348518f7c8
approve  tx 0x9e4e3d67ea965c63c8dfbf5cb78f47960cf9fcbb5eaaed49b95df056da09b356
depositReserve  tx 0x7439f805718990640a9434bc0757f407318ed5e0dc2487ee25c9a7021c92f5c5
setBalances  tx 0x1383528871e373caed71ea204e0520aacf11fa7ee472dc3f813a60ebfa53f44e
public decrypt 6824 ms
finalize  tx 0x46e8c25ad4dd8da7f47851d5d01ea4c4fd4d8db105534a26d11404c2c3c57601
withdrawReserve  tx 0x18162bb661db53160045a6689238cf8de89752c94a7d362e119dde66e04db2ea
public decrypt 11038 ms
finalize  tx 0xf1f3b737ac89d43aaee52c138348d716b6793c2f0a273e5ee6e2174b0ed618b2
user decrypt 3515 ms
SMOKE PASS
```
