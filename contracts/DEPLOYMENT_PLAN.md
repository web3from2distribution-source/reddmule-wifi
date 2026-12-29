# Reddmule Wi-Fi v2 — Deployment Plan (Polygon Mainnet ONLY)

Status: **DRAFT contracts, compiled + scanned + unit-tested locally. NOT deployed
anywhere. NOT audited. NOT wired into the portal or control panel.**

## Deployment strategy — decided by the user 2026-12-29

**NO Amoy rehearsal. Build only on live Polygon mainnet.**

The user decided this on 2026-12-29: mainnet is cheap, and more time-effective
than searching for test POL / Amoy one at a time. There is no Amoy step in
this plan — no Amoy app, no faucet, no test MATIC, no Amoy Polygonscan, no
MockUSDC deployed anywhere. The previous Amoy rehearsal version of this plan
is superseded.

**Immutability risk, noted once:** these contracts have no proxy and no
upgrade function. Once deployed on mainnet, the code cannot be fixed in
place. A mainnet bug needs a whole new deployment plus a balance migration.
That is the trade for skipping testnet, and it is why the audit + small
low-tier pilot below are not skipped.

## What this is

Two contracts (R55 B, 2 contracts):

| Contract | File | Role |
|---|---|---|
| 1. GB Token | `GBToken.sol` | ERC-20, 1 token = 1 GB, 18 decimals. Mint / transfer / burn only. Only Access/Metering can mint or burn-for-usage. |
| 2. Access / Metering | `AccessMetering.sol` | Watches the token, credits GB on a verified USDC payment, splits commission, checks transfers, burns metered usage. Metering itself stays off-chain (60-second daemon). |

Pricing in the draft: fixed **$0.30/GB** — $3 = 10 GB, $6 = 20 GB, $12 = 40 GB,
$12 with a worker code = 44 GB (+10% bonus, operator pays). Commission **15%**
of revenue, no cap, worker earns forever, vests immediately (paid weekly,
off-chain payout — the contract splits USDC at sale time).
Official Polygon USDC `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359F4` on mainnet,
chain 137. This plan uses that address only — never a test token on mainnet.

Ruling 70 is **picked 2026-12-29: B + C** — transfer burns attribution
(receiving wallet needs its own code), transfers only between clean wallets
under limits, checked by Contract 2 at transfer time. Mint price fixed
$0.30/GB. No operator freeze — banned wallets are blocked from
sending/receiving, but their balance is not seized. The contract draft was
written to exactly this.

## What the operator must supply (nothing else is needed from the user)

1. **Deployer wallet** — a fresh wallet for mainnet deployment only. This
   wallet becomes `owner` (immutable, same house style as the Chinese
   Checkers escrow). Fund it with enough real POL for gas only.
2. **Operator / daemon wallet** — the server wallet that calls `mintForPayment`
   and `burnForUsage` after off-chain verification.
3. **Revenue wallet** — where the operator's 85% (or 100%) of each sale goes.
4. **Mainnet RPC URL** — Alchemy Polygon Mainnet, `ALCHEMY_RPC_URL`, stored
   in Cloudflare secrets (R56 A + B, Infura as fallback). No key is stored
   in this repo or in these files. No Amoy RPC is needed.
5. **Real USDC on Polygon** — official USDC only, address above. Verify it
   on Polygonscan mainnet before deploying. `MockUSDC.sol` in this folder
   is test-only for local unit tests — **never deploy it to mainnet and
   never use it as real USDC.**

## Mainnet deployment — exact steps

Do these only after the independent audit below. Start small: the first
deployment is the pilot deployment. Do not open it to public sales.

1. **Fund the deployer wallet** with real POL for gas (mainnet, chain 137).
   Confirm the wallet is on Polygon Mainnet, chain 137, before deploying.
2. **Deploy GBToken** with constructor arg `owner_` = deployer wallet.
   Record its address.
3. **Deploy AccessMetering** with constructor args, in order:
   `usdcToken` = `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359F4` (official
   Polygon USDC, mainnet),
   `token_` = GBToken address from step 2,
   `operator_` = daemon wallet, `revenueWallet_` = revenue wallet.
   Record its address.
4. **Wire the two contracts together** (deployer calls, owner-only):
   - `GBToken.setMinter(AccessMetering address)`
   - `GBToken.setHook(AccessMetering address)`
   Until step 4 is done, nothing can mint. Verify on-chain that
   `GBToken.minter()` and `GBToken.hook()` equal the Access address.
5. **Register a pilot worker code** (owner): `registerWorker(keccak256("12345"), workerWallet)`.
   Use a real 5-digit code for the pilot only.
6. **Verify both contracts on Polygonscan mainnet** (flatten or standard-JSON
   input, Solidity 0.8.24, optimizer on, 200 runs — see `build/` ABIs).
7. **Pilot flow A — $3, no code, low tier, friends-and-family only.**
   - Pilot buyer sends 3 real USDC to the AccessMetering contract address.
   - Off-chain, verify the payment like a real sale (R37/R57): token is
     official Polygon USDC, amount ≥ $3, sender is the buyer, recipient
     is Access, 12 confirmations on mainnet.
   - Operator calls `mintForPayment(paymentHash, buyer, 3_000_000, 0x0)`.
   - Expect: buyer holds 10 GB (`balanceOf` = 10e18), revenue wallet holds
     3 USDC, `isAccessAllowed(buyer)` is true, `recordsLength` grew.
8. **Pilot flow B — $12, with worker code.**
   - Buyer sends 12 real USDC to Access; operator calls `mintForPayment`
     with a new hash and `codeHash = keccak256("12345")`.
   - Expect: buyer +44 GB, worker wallet +1.80 USDC, revenue +10.20.
   - Re-use the same worker code from a different wallet: expect revert
     ("code locked to another wallet").
9. **Pilot flow C — transfer, replay, burn, cutoff.**
   - Buyer transfers 2.5 GB to a second wallet, then 0.37 GB: both land,
     sender debited. The second wallet carries no worker attribution.
   - Re-submit the flow-A payment hash: expect revert ("already used").
   - Operator calls `burnForUsage(buyer, <large amount>)`: balance must
     stop at exactly 0.1 GB, never below, and `isAccessAllowed` must
     turn false at 0.1 GB.
   - Ban a pilot wallet (`setBanned`), then try a transfer to/from it:
     expect revert. Unban it.
10. **Pilot flow D — dual ledger (R10 v2 A+C).**
    - Mirror every on-chain mint/transfer/burn into the off-chain portal
      ledger and confirm the two agree on every balance. Any mismatch
      stops the pilot.

## What is NOT yet done (do not skip these)

- **No mainnet deployment has happened.** These contracts have only ever run
  on a local Ganache chain in this workspace.
- **No independent audit.** Same discipline as the Chinese Checkers escrow:
  compile, Slither, unit tests, then an independent audit before any
  mainnet money moves. Skipping Amoy does not skip the audit. Do not
  deploy to mainnet on the strength of this draft alone.
- **Not wired into the portal or control panel.** Both apps stay off-chain
  (v1, R10 C) until the audit passes and the low-tier mainnet pilot passes.
  The second remote-control panel in the control panel is paused for the
  same reason — it must be wired to the deployed contracts, not to v1.
- **No real money, no real private key** was used or is needed for any of
  the local work in this folder. Real POL / USDC are needed only at the
  mainnet deployment step above, supplied by the operator.

## Local verification already done (2026-12-29)

- **Compile:** solc 0.8.24, optimizer on, 200 runs — clean, zero warnings,
  zero errors. ABIs/binaries in `build/`. Re-run:
  `npx solcjs --bin --abi --optimize --optimize-runs 200 -o build GBToken.sol AccessMetering.sol MockUSDC.sol`
- **Unit tests:** `node test/run-tests.js` on local Ganache — **27 passed,
  0 failed.** Covers: $12 mint = 40 GB, $12 + worker code = 44 GB with
  $1.80 worker / $10.20 operator split, code locked to first wallet,
  2.5 GB and 0.37 GB fractional transfers, 100 GB/week limit rejection,
  below-$3 rejection, fake-hash (no USDC received) rejection, replay
  rejection, metered burn, burn capped at the 0.1 GB cutoff, access
  denied at the cutoff, banned-wallet transfer blocked both ways,
  non-operator cannot mint/burn, owner cannot mint directly on the token.
- **Static scan:** Slither 0.11.6 (`SCAN.md`) — **2 informational findings
  only, no high / medium / low findings:**
  1. `timestamp` — the 100 GB/week window uses `block.timestamp / 7 days`.
     Accepted: a miner shifting the timestamp by seconds cannot move a
     7-day boundary in any way that matters for a weekly GB limit.
  2. `low-level-calls` — `_safeTransfer` uses a low-level call on purpose,
     same pattern as the escrow: it tolerates USDC-style tokens that
     return no bool. Accepted, deliberate.
- **ERC-20 note:** the token is implemented in-file in the OpenZeppelin
  style (same function names, events, allowance semantics) so it
  compiles with no npm dependency for the local tests. Before audit /
  mainnet, swap it for the real `@openzeppelin/contracts` ERC20 + Ownable
  and re-run compile, scan, and tests.

## What could NOT be verified live

- No mainnet deployment, no mainnet transaction, no Polygonscan verification.
- No audit (independent or otherwise).
- No live USDC payment, no live 12-confirmation wait, no live RPC call
  (Alchemy/Infura mainnet endpoints were not used here).
- No WireGuard server reading `isAccessAllowed`, no daemon calling
  `burnForUsage` from a real server, no portal/control-panel wiring.
- Gas costs on mainnet were not measured.

## Ruling 70 — PICKED 2026-12-29: B + C (no longer blocks mainnet)

- **B — transfer burns attribution.** A transfer carries no worker code,
  no commission, and no locked price. The receiving wallet needs its own
  code for its own future buys. Commission is paid only on mint.
- **C — transfers only between clean wallets under limits, checked by
  Contract 2 at transfer time.** Banned sender or receiver blocks the
  transfer; receiver over 100 GB/week blocks it. A banned wallet cannot
  launder its balance to a fresh wallet.
- Mint price fixed $0.30/GB (`PRICE_PER_GB_MICRO_USDC = 300_000`). If the
  portal price lever (R72) is meant to move the mint price, the contract
  needs a price-setting function instead of a constant — that is an R72
  decision, not a change made here.
- No operator freeze: there is no freeze function on GBToken. Banned
  wallets are blocked from sending/receiving by the Access hook, but
  their balance is not seized and cannot be frozen in place.
