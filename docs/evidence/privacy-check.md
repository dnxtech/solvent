# What became public (BSC testnet, 2026-12-25)

A run with an early prototype of the contracts, to see who can decrypt what and what each chain records.

- MockUSD `0x9a2994df330995b857d0d9d92812341253ebb1b9`
- Solvent `0x5085e3bb8175af8f6046d68d7cae3892f672daa2`
- Operator `0xcCea8CF07421d5fce2e5Ff0ba3245f138Aa18f13`; customer "Dan" `0xCEC8F8DF48dCD7Cd606375116C09f6D727a5433C`

## Result

| Step | Result |
|---|---|
| Deploy, mint, approve, deposit, post one encrypted entry | ✓ |
| Public decrypt, then `finalize` | ✓ SOLVENT, decrypt 11.4 s |
| Withdraw reserve | ✓ status UNVERIFIED at once |
| Public decrypt, then `finalize` | ✓ INSOLVENT, decrypt 6.5 s |
| Dan decrypts his own entry | ✓ 500.000000, 3.6 s |
| Stranger tries to decrypt Dan's entry | refused by the SDK's check of the on-chain ACL (the KMS was never asked) |
| Public decrypt of Dan's entry | refused ("Public decryption failed") |
| On-chain ACL for Dan's handle | Dan allowed; stranger, operator and public not |

## What became public

| Where | What anyone can read |
|---|---|
| BSC testnet | Operator address, customer addresses (in `setBalances` calldata and `historyOf`), balance handles (not values), reserve amounts, each yes/no answer |
| Gateway chain 10901, public decrypt | The result handle, then the answer in clear (1, then 0). The request names neither the operator nor the Solvent contract; it is sent by a relayer address |
| Gateway chain 10901, user decrypt | **Dan's address and the handle of his entry**, plus the responses. The request does not name the Solvent contract, but the handle leads to it through BSC data |

Not measured: what the relayer itself logs (it receives the caller's IP). The claim that user-decrypt responses are
readable only with Dan's one-time key is Zama's design and was not tested.

## Transactions

| Call | BSC testnet tx | Gas |
|---|---|---|
| `deploy` | `0xbe69e4fa67e9f52e71ba46b77b73492e4f645ac84d668128314161ccecf26d61` | 337,420 |
| `deploy` | `0x546c5fb336d1bae0604dbad6f5fe26af5e521bb9f9bd8f3ad2e5ef9db74ae0e0` | 1,591,927 |
| `mint` | `0xba95f9cee3f875bf155f5a27fec4cf953408b0be20335a2a946bd1a0af652076` | 46,048 |
| `approve` | `0x8c6e83c112db129a3163d8e8d259438792abf49a79dbe3f2b24ea2ee83448590` | 46,115 |
| `depositReserve` | `0xa38523b41da7a153afe9e27984a011b3a9615d9d9f110856ee24f769e58ca8f1` | 219,188 |
| `setBalances` | `0xf6c90db17b17bf2eabd5c7a5908a7ea8034e47b72d344577c528cb6a058395c6` | 591,047 |
| `finalize` | `0x8bf42140abe2fb7523ad1d582fd02fd8b4c2b3a055477a3aef3401762ede363c` | 433,923 |
| `withdrawReserve` | `0x579ebe10b04190bb5a2d1169438a718be9a87f7023f4ee235a42a3bba98d61ce` | 182,400 |
| `finalize` | `0x5fc86a482a629195975d16be5f52a34cb714778f9e2b0679a5f0cc3861a66532` | 399,428 |

| Gateway event | Gateway tx |
|---|---|
| PublicDecryptionRequest | `0x4387af5b79e782286c158b8151cce086c867d4406377bf937fc248c125441084` |
| PublicDecryptionRequest | `0x9bd24a3a19204764eacc447fbb9e110ce05dee0e0dd7d1fd736f1f16b6b3e882` |
| UserDecryptionRequest | `0x0dfa84bfc80603fbd5305f182a7316b89073c86ddeb12f16f18320edf42f408f` |
