# Reddmule Wi-Fi v2 — Deployment Plan (Polygon Mainnet ONLY)

Status: **DRAFT contracts, compiled + scanned + unit-tested locally. NOT deployed
anywhere. INDEPENDENTLY AUDITED 2026-12-29 (verdict: NOT SAFE FOR MAINNET
PILOT — see AUDIT.md), then F1–F4 + F5–F7/F9/F13 fixed the same day (see
AUDIT.md §9 "FIXES"). A fresh independent RE-AUDIT of the fixed code
verdicted SAFE WITH FIXES (AUDIT.md §10, 2026-12-29), and the G1/G2
fixes from that re-audit are now applied too (AUDIT.md §11 "FIXES-2").
A THIRD independent re-audit (round 3) of the FIXES-2 code is still
required before mainnet — no audit covers code written after it.
**CHANGES 2026-12-29 (R70-B / R87 / G2-A) — NOT AUDITED EITHER:**
R70 picked B alone (transfer burns attribution; operator freeze A,
no freeze), R87 Reddmule Dust added (10:1, direct transfer disabled,
sendGB only, not swappable/withdrawable), G2=A per-channel confirmed.
See "Changes 2026-12-29 — R70-B / R87 / G2-A" below and AUDIT.md §12.
**CHANGES 2026-12-29 (R88 / H1 fix) — NOT AUDITED EITHER:** the
R70-mint-B price-setting function is REMOVED (R88, picked 2026-12-29,
per R72 — round-3 finding H1, AUDIT.md §15). Mint price is LOCKED at
$0.30/GB forever (`PRICE_PER_GB_MICRO_USDC = 300_000`, constant, no
owner setter of any kind); changing the price later means deploying a
new contract. A round-4 independent re-audit is still required before
mainnet. NOT wired into the portal or control panel.**

**CORRECTION (found while implementing G5, 2026-12-29):** the official
Polygon USDC address used in this project's docs was a 42-hex-character
string, which can never be a real address. (The wrong string was corrected
out of this file on 2026-12-29; it is not reproduced here.) The correct Circle native USDC on
Polygon PoS (chain 137) is `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359`
(40 hex characters, ending …3359). The contract constant
`OFFICIAL_USDC` and this plan now use the correct address. Verify it
on Polygonscan before deploying, and correct it anywhere else it
appears in the project's docs.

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
| 1. Reddmule Token | `ReddmuleToken.sol` | ERC-20, 1 token = 1 GB, 18 decimals. Mint / transfer / burn only. Only Access/Metering can mint or burn-for-usage. |
| 2. Access / Metering | `AccessMetering.sol` | Watches the token, credits GB on a verified USDC payment, splits commission, checks transfers, burns metered usage. Metering itself stays off-chain (60-second daemon). |

Pricing in the draft: mint price LOCKED at **$0.30/GB forever**
(`PRICE_PER_GB_MICRO_USDC = 300_000`, a constant — R88, picked
2026-12-29, per R72; the R70-mint-B price-setting function was removed,
so there is no owner price setter of any kind) — $3 = 10 GB, $6 = 20 GB,
$12 = 40 GB, $12 with a worker code = 44 GB (+10% bonus, operator pays).
Changing the price later means deploying a new contract. Every mint
also mints **Reddmule Dust at 10:1** (R87): $3 → 10 GB + 1 Dust,
$6 → 20 + 2, $12 → 40 + 4 ($12 + code → 44 GB + 5 Dust, NOT 4.4 —
the bonus 4 GB carries 1 Dust, rounded up from 0.4; Fix 1, 2026-12-29).
Commission **15%** of revenue, no cap, worker earns forever, vests
immediately (paid weekly, off-chain payout — the contract splits USDC
at sale time).
Official Polygon USDC `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` on mainnet,
chain 137. This plan uses that address only — never a test token on mainnet.

Ruling 70 is **picked 2026-12-29: B ALONE** — transfer burns attribution
(receiving wallet needs its own code). Mint price is **LOCKED at
$0.30/GB forever** (R88, picked 2026-12-29, per R72 — the R70-mint-B
price-setting function was removed; see the Ruling 70 section below).
Operator freeze: **A — no freeze**; no freeze function exists in either contract.
(Correction: B + C was wrongly recorded as picked earlier on 2026-12-29;
the user never picked B + C. The real pick is B alone, mint B, freeze A.)
The clean-wallet + receiver-limit gate from draft C was REMOVED
2026-12-29 (R87 transfer-gate pick B, AUDIT.md §13 Fix 3): R70 as
picked is B alone — there is NO clean-wallet check in the Access hook.
A banned wallet CAN send its GB to a fresh wallet and CAN receive GB;
that is the accepted consequence of pick B. What REMAINS in the hook
is ONLY the G2=A receiver weekly-limit check (100 GB received/week),
enforced by the `weeklyReceived` tracker — the per-channel limits are
enforced by the separate `weeklyMinted` / `weeklyReceived` trackers,
not by any gate. See "Changes 2026-12-29 — Dust fixes" below.
Sends go ONLY through `ReddmuleToken.sendGB()` (R87): direct `transfer()` /
`transferFrom()` / `approve()` revert, and every send moves Reddmule
Dust at 10:1 or reverts. GB/Dust are sendable but NOT swappable or
withdrawable: no DEX swap, no approve to another contract, no cash-out
for USDC. G2 is **picked A, confirmed 2026-12-29**: per-channel weekly
limits — 100 GB minted + 100 GB received per wallet per week, 200 GB
total max, enforced by the separate `weeklyMinted` / `weeklyReceived`
trackers. The contracts were already implementing this; the change
confirms it and does not alter it.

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
2. **Deploy ReddmuleToken** with constructor arg `owner_` = deployer wallet.
   Record its address.
3. **Deploy AccessMetering** with constructor args, in order:
   `usdcToken` = `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` (official
   Polygon USDC, mainnet — correct address, see the correction above),
   `token_` = ReddmuleToken address from step 2,
   `operator_` = daemon wallet, `revenueWallet_` = revenue wallet.
   Record its address. The constructor now reverts if `token_` is
   not a ReddmuleToken (audit G5) — a wrong-token deployment fails here,
   loudly, instead of at first mint.
4. **Wire the two contracts together** (deployer calls, owner-only):
   - `ReddmuleToken.setMinter(AccessMetering address)`
   - `ReddmuleToken.setHook(AccessMetering address)`
   Until step 4 is done, nothing can mint. **BLOCKING GATE — do not
   proceed to any sale until ALL of these pass on-chain:**
   - `ReddmuleToken.minter()` == Access address AND `ReddmuleToken.hook()` ==
     Access address;
   - `AccessMetering.token()` == ReddmuleToken address;
   - `AccessMetering.usdcIsOfficial()` == true (the USDC is the
     official Polygon USDC, audit G5).
   The contracts now validate wiring themselves (audit G1: a
   candidate minter/hook must be an Access contract for THIS token —
   wiring to any other contract reverts), but this gate is still
   required as the human check before any customer money moves.
   A failed gate means STOP — redeploy, do not work around it.
5. **Register a pilot worker code** (owner): `registerWorker(keccak256("12345"), workerWallet)`.
   Use a real 5-digit code for the pilot only.
6. **Verify both contracts on Polygonscan mainnet** (flatten or standard-JSON
   input, Solidity 0.8.24, optimizer on, 200 runs — see `build/` ABIs).
7. **Pilot flow A — $3, no code, low tier, friends-and-family only.
   PULL MODEL (audit F1/F2 fix — the buy flow changed):**
   - Pilot buyer APPROVES the AccessMetering contract for 3 real USDC
     (MetaMask approve, in the portal). No USDC moves yet.
   - Off-chain, verify the sale (R37/R57): buyer wallet, amount ≥ $3,
     worker code if any, approval exists for that amount. The mint
     transaction itself IS the payment — confirmed on-chain when mined.
   - Operator calls `mintForPayment(paymentHash, buyer, 3_000_000, 0x0)`
     with a fresh one-time order nonce as `paymentHash` (NOT a Polygon
     transaction hash of a prior payment — there is no prior payment
     in the pull model; see AccessMetering NatSpec).
   - **Wait 12 CONFIRMATIONS on the mint transaction (R57, audit G9)
     BEFORE enabling the buyer's peer.** The mint tx itself is the
     payment, and it can still be reorged — a 1-confirm mint that
     reorgs would grant access for GB that was never paid for. The
     daemon reads `isAccessAllowed` / balance only after 12
     confirmations. This step is blocking, not optional.
   - Expect: buyer holds 10 GB (`balanceOf` = 10e18) AND 1 Dust
     (`dustBalanceOf` = 1e18, R87), revenue wallet holds
     3 USDC, `isAccessAllowed(buyer)` is true, `recordsLength` grew.
   - Repeat flow A for a SECOND buyer with $3, then a THIRD with $12:
     all three must succeed with no extra funding — this is the
     sequential-sales test that caught audit F1. Expect the $12 buyer
     to hold 40 GB + 4 Dust.
8. **Pilot flow B — $12, with worker code.**
   - Buyer approves 12 real USDC to Access; operator calls `mintForPayment`
     with a new hash and `codeHash = keccak256("12345")`.
   - Expect: buyer +44 GB + 5 Dust, worker wallet +1.80 USDC, revenue +10.20.
   - Re-use the same worker code from a different wallet: expect revert
     ("code locked to another wallet").
9. **Pilot flow C — send, replay, burn, cutoff.**
   - Buyer sends 2.5 GB to a second wallet via `sendGB`, then 0.37 GB: both land,
     sender debited, Dust moves 10:1 with the GB (2.5 GB carries 0.25 Dust).
     The second wallet carries no worker attribution (R70 B). Direct
     `transfer()` must revert — try it and expect a revert.
   - Re-submit the flow-A payment hash: expect revert ("already used").
   - Operator calls `burnForUsage(buyer, <amount>)` in calls of at most
     2 GB each (audit F4 cap — a single call over 2 GB reverts):
     balance must stop at exactly 0.1 GB, never below, and
     `isAccessAllowed` must turn false at 0.1 GB.
   - Ban a pilot wallet (`setBanned`), then try a transfer to/from it:
     expect SUCCESS both ways — the draft-C clean-wallet gate was
     REMOVED 2026-12-29 (R87 transfer-gate pick B, Fix 3): a banned
     wallet CAN send and CAN receive; banning blocks buying and access
     only. The banned wallet may still burn its own balance
     down (audit F5 — no freeze). Unban it. Also try sending 101 GB
     to a wallet that already received 100 GB this week: expect revert
     ("receiver 100 GB/week limit" — the G2=A received channel is still
     enforced by the `weeklyReceived` tracker, not by any gate).
10. **Pilot flow D — dual ledger (R10 v2 A+C).**
    - Mirror every on-chain mint/transfer/burn into the off-chain portal
      ledger and confirm the two agree on every balance. Any mismatch
      stops the pilot.

## What is NOT yet done (do not skip these)

- **No mainnet deployment has happened.** These contracts have only ever run
  on a local Ganache chain in this workspace.
- **Independent audit DONE, re-audit DONE, ROUND-3 RE-AUDIT STILL NEEDED.**
  The 2026-12-29 audit (AUDIT.md §1–§8) found 22 findings (1 Critical,
  3 High) and verdict NOT SAFE. F1–F4 and F5–F7/F9/F13 were fixed the
  same day (§9) and re-tested (48 author tests + 40 adversarial tests).
  A fresh independent re-audit (§10) verdicted SAFE WITH FIXES (9 new
  findings, 0 Critical/High), and the G1/G2 fixes from it are now
  applied (§11 FIXES-2, 48 + 40 + 51 + 29 tests passing, Slither
  informational only). The R70-B / R87 changes of 2026-12-29 (§12, 216
  checks passing, Slither 5 informational) are NEW code on top of that
  and are NOT covered by any audit either — and the Dust fixes of
  2026-12-29 (§13, 227 checks passing, Slither 5 informational) are
  newer still and also NOT covered by any audit. Same discipline as the
  Chinese Checkers escrow: do NOT deploy to mainnet on the strength of
  the fixes alone — a THIRD independent re-audit (round 3) of the
  FIXES-2 code PLUS the R70-B / R87 code PLUS the Dust fixes must pass
  first. Skipping Amoy does not skip the audit.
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
  `npx solcjs --bin --abi --optimize --optimize-runs 200 -o build ReddmuleToken.sol AccessMetering.sol MockUSDC.sol`
- **Unit tests (after the 2026-12-29 audit fixes):** `node test/run-tests.js`
  on local Ganache — **48 passed, 0 failed.** Covers: sequential sales
  ($3, $3, $12 with no top-ups — the F1 proof), $12 mint = 40 GB, $12 +
  worker code = 44 GB with $1.80 worker / $10.20 operator split, code
  locked to first wallet, frozen code still works for the locked wallet
  (F7), 2.5 GB and 0.37 GB fractional transfers, zero-amount transfer
  allowed (F13), 100 GB/week rejection including the bonus (F6),
  transfer-in does not fill the mint limit (F9), below-$3 rejection,
  no-approval / invented-hash rejection (F2), replay rejection, metered
  burn in 2 GB calls, single burn over 2 GB reverts (F4), burn capped
  at the 0.1 GB cutoff, access denied at the cutoff, banned wallet CAN
  send and CAN receive (Fix 3, 2026-12-29 — the draft-C clean-wallet
  gate is removed; banning blocks buying and access only), banned
  wallet CAN self-burn (F5), burn-for-usage leaves Dust untouched
  (Fix 2), $12 + code mints 44 GB + 5 Dust (Fix 1),
  non-operator cannot mint/burn, owner cannot mint directly, minter
  starts at address(0), one-time wiring (F3).
- **Adversarial tests (updated for the fixes):**
  `node test/audit-adversarial.js` on local Ganache — **40 passed,
  0 failed.** Every exploit from the audit now fails (owner rotation,
  invented hash, mint-to-attacker, $30+code weekly bypass, frozen-code
  lockout, banned-wallet freeze, griefing by unsolicited transfer,
  single-call drain), and the legitimate flows succeed.
- **Static scan:** Slither 0.11.6 (`SCAN.md`) — **4 informational findings
  only, no high / medium / low findings:**
  1. `timestamp` (x2) — the 100 GB/week window and the weekly burn cap
     use `block.timestamp / 7 days`. Accepted: a seconds-level shift
     cannot move a 7-day limit meaningfully.
  2. `low-level-calls` (x2) — `_safeTransfer` and `_safeTransferFrom`
     use low-level calls on purpose, same pattern as the escrow: they
     tolerate tokens returning no bool. Accepted, deliberate.
  (An earlier Slither run on the fixed code briefly flagged a
  reentrancy note on the code-lock write after the pull; the lock
  write was moved before the pull — effects before interactions —
  and the re-run no longer flags it.)
- **ERC-20 note:** the token is implemented in-file in the OpenZeppelin
  style (same function names, events, allowance semantics) so it
  compiles with no npm dependency for the local tests. Before audit /
  mainnet, swap it for the real `@openzeppelin/contracts` ERC20 + Ownable
  and re-run compile, scan, and tests.

## What could NOT be verified live

- No mainnet deployment, no mainnet transaction, no Polygonscan verification.
- Independent audit DONE 2026-12-29 (AUDIT.md, verdict NOT SAFE), F1–F4
  fixed the same day — but NO fresh independent re-audit of the fixed
  code yet. That re-audit must pass before mainnet.
- No live USDC payment, no live RPC call (Alchemy/Infura mainnet
  endpoints were not used here). In the pull model there is no
  separate 12-confirmation wait on a prior payment — the mint
  transaction itself is the payment — BUT the daemon must still wait
  12 confirmations on the mint transaction before enabling the peer
  (R57, audit G9 — see pilot flow A, step 4).
- No WireGuard server reading `isAccessAllowed`, no daemon calling
  `burnForUsage` from a real server, no portal/control-panel wiring.
- Gas costs on mainnet were not measured.

## Changes 2026-12-29 — R70-B / R87 / G2-A (NOT covered by any audit)

What changed, in `ReddmuleToken.sol` / `AccessMetering.sol` / `test/`:

- **R70 B alone:** NatSpec corrected everywhere (was wrongly "B + C").
  Transfer burns attribution (unchanged behaviour — already implemented).
- **R70 mint B:** the fixed `PRICE_PER_GB_MICRO_USDC = 300_000` constant
  is DELETED. New state variable `pricePerGbMicroUsdc` (default 300_000
  = $0.30/GB) + owner-only `setPricePerGb(newPrice)` (reverts on 0,
  emits `PricePerGbChanged`). `gbForUsdc()` is now `view`, not `pure`.
  No in-contract price cap — the operator must keep the price aligned
  with the portal $3/$6/$12 packages (R72 tension, see the R70 section).
  **SUPERSEDED by R88 (picked 2026-12-29, B):** `setPricePerGb` and
  `pricePerGbMicroUsdc` were REMOVED entirely the same day (round-3
  finding H1, AUDIT.md §15). Price is now a locked constant,
  `PRICE_PER_GB_MICRO_USDC = 300_000` ($0.30/GB forever) — the
  description above is historical only. See "Changes 2026-12-29 —
  R88 / H1 fix" below.
- **R70 freeze A:** confirmed — no operator freeze function exists in
  either contract (grep 2026-12-29; only `freezeWorker`, which freezes
  a worker *code*, not a balance).
- **R87 Reddmule Dust:** new second balance on ReddmuleToken (`dustBalanceOf`,
  `totalDustSupply`, `dustName = "Reddmule Dust"`, `dustSymbol = "RDUST"`,
  `dustForGb()`). `mint()` mints Dust together with the GB, rounded UP
  to whole Dust (`dustForMint()` — $12 + code → 44 GB + 5 Dust, NOT 4.4;
  Fix 1, 2026-12-29, see "Changes 2026-12-29 — Dust fixes" below).
  New `sendGB(to, amount)` — the ONLY send path — moves GB + Dust at
  10:1 or reverts (`insufficient Reddmule Dust for send (R87 10:1)`).
  `transfer()` / `transferFrom()` / `approve()` /
  `increaseAllowance()` / `decreaseAllowance()` now REVERT. No swap,
  no cash-out function exists. Burn leaves Dust untouched.
- **G2=A confirmed:** no code change. `weeklyMinted` / `weeklyReceived`
  already implement per-channel limits (100 minted + 100 received/week).
- **Tests:** existing suites updated to the send-gate (direct transfers
  became `sendGB`; A14/A15 rewritten for the R87 reverts) + new
  `test/r70-r87-tests.js` (42 checks). Verification of this change set:
  compile solc 0.8.24 clean, zero warnings/errors; author tests **51/51**,
  adversarial **43/43**, FIXES-2 **29/29**, re-audit adversarial **51/51**,
  new R70/R87 tests **42/42** — **216 checks, 0 failed**; Slither 0.11.6
  fresh — **5 informational only** (timestamp ×2, low-level-calls ×2,
  incorrect-equality ×1 on the pre-existing `data.length == 0` check),
  no high/medium/low, no NEW findings vs the FIXES-2 run.
- **USDC address:** the wrong 42-char string was swept out of the live
  contracts/docs (AUDIT.md, DEPLOYMENT_PLAN.md, PRELAUNCH_SCAN.md,
  DECISIONS.md, PAYMENT_GUIDE, FEATURE_SURVEY.md). It STILL appears in
  generated/history files that were deliberately NOT edited: the portal
  and control-panel built bundles (`.space-build*`, `dist/`, `space-versions/`),
  `push-batches/*.json`, and `self_improvement/` + `proactivity/` hidden
  conversation files. The portal's live copy must be fixed by the app
  workstream (FEATURE_SURVEY.md F1) — a deployment copying the 42-char
  string fails or points at the wrong token.
- **NOT deployable on the strength of this change.** A fresh independent
  round-3 re-audit is still required before any mainnet deployment, and
  it must now cover the R70-B / R87 code as well as the FIXES-2 code.
  Nothing is deployed, no real money, no real keys.

## Changes 2026-12-29 — Dust fixes, Fixes 1–3 (NOT covered by any audit)

What changed, in `ReddmuleToken.sol` / `AccessMetering.sol` / `test/` and in
the customer portal (`server/src/actions.ts`):

- **Fix 1 — Dust on bonus GB: 5 Dust, not 4.4.** New `ReddmuleToken.dustForMint()`
  (exact 10:1, rounded UP to whole Dust): $3 → 10 GB + 1 Dust, $6 → 20 + 2,
  $12 → 40 + 4, $12 + code → 44 GB + 5 Dust. The bonus 4 GB carries
  1 Dust, rounded up from 0.4 — this is NOT a strict 10:1 on the bonus,
  deliberately ("just give the 5 instead of 4.4", user 2026-12-29).
  Sends still move Dust at the exact 10:1 ratio (`dustForGb()`), so a
  wallet that minted 44 GB + 5 Dust keeps 0.6 Dust after sending its
  full 44 GB. The portal matches: `dustGrantedForBuy()` grants the
  same rounded-up Dust on a verified buy, and `dustGbForWifiGb()` shows
  the rounded-up Dust for the Wi-Fi held (44 GB shows 5 Dust).
- **Fix 2 — Dust as Wi-Fi is used, pick A: Dust STAYS.** `burnForUsage`
  and self-burn never burn Dust — verified by tests, not just by
  reading: a wallet drained to the 0.1 GB cutoff keeps all its Dust.
  Dust is only spent to turn on/keep on Wi-Fi. The 10 GB -> 0.5 GB
  spend-down is the off-chain cellular-reserve cycle already in the
  portal (R48/R65, `deductUsage` / `fundCellularReserve`) — no new
  on-chain spend path was added. The portal now halts access with the
  exact strings **"not enough reddmule dust"** (reserve spent down to
  0.5 GB and the Wi-Fi held carries under 0.1 Dust) or
  **"not enough reddmule wifi gb"** (Wi-Fi GB at/below the 0.1 GB
  cutoff), via `accessHaltReason()` — wired into `enforcePeerState`
  (peer goes to "cutoff"), the operator re-enable check (throws the
  exact string), and the daemon-poll result (`haltReason` field).
  The on-chain half is documented in the contract NatSpec.
- **Fix 3 — Transfer gate B: the draft-C gate is REMOVED.**
  `checkTransfer` no longer checks banned sender/receiver — R70 B
  alone, no clean-wallet check. Accepted consequence, recorded here
  and in DECISIONS.md (R87): **a banned wallet CAN send its balance
  to a fresh wallet, and CAN receive GB.** Banning still blocks buying
  and access, and does not seize or freeze a balance. G2=A per-channel
  limits are STILL enforced, by the separate weekly trackers, not by
  any gate: the mint limit is checked in `mintForPayment` against
  `weeklyMinted`, the received limit is checked in `checkTransfer`
  against `weeklyReceived` (a receiver at 100 GB received/week is
  still blocked; a sender at 100 GB minted/week is still blocked).
- **Tests:** author tests **52/52** (was 51; +1 Dust-stays check),
  adversarial **43/43**, FIXES-2 **29/29**, re-audit adversarial
  **51/51**, R70/R87 tests **52/52** (was 42; +1 dustForMint check and
  +9 new D8 checks: burn leaves Dust untouched, banned CAN send,
  banned CAN receive, receiver 100 GB/week still blocked, mint
  100 GB/week still blocked, access false at the 0.1 GB cutoff) —
  **227 checks, 0 failed**; portal tier/Dust logic
  **13/13** (`portal-tier-dust-tests.js`: tiers, Dust granted 44 → 5,
  Dust shown 44 → 5, both exact halt strings); Slither 0.11.6 fresh —
  **5 informational only** (timestamp ×2, low-level-calls ×2,
  incorrect-equality ×1), no high/medium/low, no NEW findings vs the
  §12 run. Compile solc 0.8.24 clean, zero warnings/errors.
- **NOT deployable on the strength of this change.** A fresh independent
  round-3 re-audit is still required before any mainnet deployment, and
  it must now cover the FIXES-2 code, the R70-B / R87 code, AND these
  Dust fixes. Nothing is deployed, no real money, no real keys.

## Ruling 15 — CLARIFIED 2026-12-29 (audit G2): per-channel weekly limits

R15's "100 GB/week per wallet" is **per-channel**: 100 GB **minted** per
wallet per week AND 100 GB **received via transfer** per wallet per week,
200 GB total max. A combined 100 GB cap was rejected in writing because
it re-introduces the F9 griefing vector (an unsolicited 100 GB transfer
would block the victim's minting). The contracts enforce it with two
separate trackers (`weeklyMinted` for mints, `weeklyReceived` for
transfers-in only). Recorded in DECISIONS.md under R15 and in AUDIT.md
§11. The limit is still a calendar week (F8, accepted for the pilot).
**G2=A picked and confirmed by the user 2026-12-29 — per-channel is now
decided, no longer unconfirmed. No code change was needed; the change
confirms the implemented behaviour.**

## Accepted pilot risks — recorded in writing before mainnet (re-audit §10.8)

- **F11 — single-EOA owner, no multisig/timelock, no ownership transfer.**
  Deploy with a multisig as `owner` if at all possible. If a single key
  is used for the pilot, that is accepted pilot risk, recorded here.
- **F12 — no pause / emergency stop.** Emergency stop is banning wallets
  one by one. Adding pause is a contract change that must land before
  mainnet, not after — it was not added.
- **F8 — calendar-week limit.** 100 GB in the last second of week N +
  100 GB in the first second of week N+1 is possible, per channel
  (up to 200 GB per channel across a boundary under the G2 rule).
- **F2 residual — operator chooses the buyer parameter.** Bounded: the
  pull binds payment to the named buyer, but a compromised daemon key
  can force-purchase for any approved buyer, bounded by that buyer's
  approval and the 100 GB/week mint cap (≈ $30/week/victim).
  Mitigation: least-privilege daemon key, exact-amount approvals only
  in the portal (never unlimited), off-chain reconciliation of every
  mint, monitoring.
- **F4 residual — no signed usage attestation.** Bounded: burn caps
  (2 GB/call, 100 GB/week/wallet). A compromised operator key can
  still drain every wallet to 0.1 GB at 100 GB/wallet/week.
  Mitigation: least-privilege daemon key, burn monitoring/alerting.
  Signed attestation remains a documented follow-up before public
  launch.
- **H4 — receiver-channel griefing (Low, round-3 audit §14, recorded
  2026-12-29).** An attacker can send 100 GB unsolicited to a victim
  and fill that victim's 100 GB/week received channel, blocking
  legitimate transfers to them for the rest of the week. Minting is
  NOT affected — the victim can still buy and mint (separate
  `weeklyMinted` tracker). The attack costs the attacker the 100 GB
  they sent — it stays with the victim — so it is an expensive,
  self-limiting grief. Monitoring: watch `weeklyReceived` for wallets
  that jump to 100 GB in one week from a single sender, and for
  transfer complaints from customers who cannot receive. Accepted
  pilot risk, no code change.

## Ruling 70 — PICKED 2026-12-29: B ALONE (corrected; was wrongly recorded as B + C)

- **B — transfer burns attribution.** A transfer carries no worker code,
  no commission, and no locked price. The receiving wallet needs its own
  code for its own future buys. Commission is paid only on mint.
- **Mint price: LOCKED at $0.30/GB forever (R88, picked 2026-12-29,
  per R72).** `AccessMetering.PRICE_PER_GB_MICRO_USDC = 300_000`
  micro-USDC/GB is a constant; there is NO owner price setter of any
  kind — the R70-mint-B price-setting function was removed 2026-12-29
  (round-3 finding H1, fixed — see AUDIT.md §15). The old fixed
  constant was removed 2026-12-29 for mint B, then RESTORED as the
  locked price by R88 the same day. The R72 tension is gone: the price
  can never move away from the portal $3/$6/$12 packages, and the
  portal "$3 → 10 GB" copy is always true. Changing the price later
  means deploying a new contract. Dust minted per dollar is fixed too
  (Dust is 10:1 on GB minted).
- **Operator freeze: A — no freeze.** There is no freeze function on
  ReddmuleToken or AccessMetering (verified by grep 2026-12-29). `freezeWorker`
  freezes a *worker code*, not a token balance — different thing.
  Banned wallets are blocked from buying and from access, but since
  Fix 3 (2026-12-29) they are NOT blocked from sending/receiving —
  the draft-C clean-wallet gate is removed. Their balance is not
  seized and cannot be frozen in place.
- **C — NOT picked, and the gate is now REMOVED.** The clean-wallet +
  receiver-limit gate from draft C was REMOVED 2026-12-29 (R87
  transfer-gate pick B, AUDIT.md §13 Fix 3 — the open confirmation item
  is now decided: the gate goes). `checkTransfer` no longer checks
  banned sender/receiver at all — a banned wallet CAN send its balance
  to a fresh wallet and CAN receive GB; that is the accepted consequence
  of pick B, recorded in DECISIONS.md (R87). What REMAINS in the hook
  is ONLY the G2=A receiver weekly-limit check (100 GB received/week,
  enforced by the `weeklyReceived` tracker) — the per-channel limits
  are enforced by the separate weekly trackers, not by any gate.
  Banning still blocks buying (`mintForPayment`) and access
  (`isAccessAllowed`), and does not seize or freeze a balance.
- **R87 Reddmule Dust (picked 2026-12-29).** Hardcoded 10:1 — 0.1 Dust
  per 1 GB Wi-Fi. Minted together with GB at purchase in one transaction
  ($3 → 10 GB + 1 Dust, $6 → 20 + 2, $12 → 40 + 4; bonus GB included,
  rounded UP to whole Dust: $12 + code → 44 GB + 5 Dust, NOT 4.4 —
  the bonus 4 GB carries 1 Dust, rounded up from 0.4; Fix 1,
  2026-12-29). Two balances, one contract (ReddmuleToken
  holds `balanceOf` and `dustBalanceOf`). Sends ONLY through
  `sendGB()` at 10:1 — direct `transfer()` / `transferFrom()` /
  `approve()` revert. Sendable but NOT swappable or withdrawable: no DEX
  swap, no approve to another contract, no cash-out for USDC; only a
  contract-approved send or burn-for-usage moves tokens out. The
  community token is called Reddmule Dust ("Kick" was considered and
  rejected — do not use Kick). Dust is NOT burned when GB is burned for
  usage (Fix 2, pick A, 2026-12-29): Dust stays; it is only spent to
  turn on/keep on Wi-Fi. Off-chain, the cellular reserve spends down
  10 GB -> 0.5 GB (portal R48/R65), then access is halted until top-up
  — the portal halts with exactly "not enough reddmule dust" or
  "not enough reddmule wifi gb" (lowercase, as written). OPEN ITEMS: (a) R87 conflicts with R64 (show only Wi-Fi balance,
  keep cell data hidden) — Dust must be shown to be sent; (b) the
  insufficient-Dust revert is currently unreachable through any public
  function (mint/send/burn preserve Dust >= GB/10) — it is a guard for
  a future Dust-spend path, which needs its own ruling; (c) Dust is an
  entitlement to cell data, not cellular bytes — the actual cell data
  lives off-chain (Citrus eSIM / server reserve).
- **G2=A — CONFIRMED 2026-12-29.** Per-channel weekly limits: 100 GB
  minted + 100 GB received per wallet per week, 200 GB total max.
  The contracts already implemented this; the change confirms it and
  does not alter it. See "Ruling 15 — CLARIFIED" above.

## Changes 2026-12-29 — R88 / H1 fix (round-3 finding H1, AUDIT.md §15) (NOT covered by any audit)

- **R88 (picked 2026-12-29, B): the R70-mint-B price-setting function
  is REMOVED entirely, per R72.** `setPricePerGb` and the
  `PricePerGbChanged` event are gone from `AccessMetering.sol`; the
  mutable `pricePerGbMicroUsdc` state variable is replaced by the
  restored constant `PRICE_PER_GB_MICRO_USDC = 300_000` ($0.30/GB).
  There is NO owner price setter of any kind — no cap, no timelock,
  no replacement lever. Price is locked at $0.30/GB forever in these
  contracts; changing the price later means deploying a new contract.
  `gbForUsdc()` divides by the constant and is now `pure`, not `view`.
  The R70-mint-B vs R72 tension is gone: the portal "$3 → 10 GB" copy
  is always true, and mint math is $3 → 10 GB, $6 → 20 GB, $12 → 40 GB,
  $12 + code → 44 GB + 5 Dust.
- **H2 recorded as accepted (documentation-only):** with the price
  locked, the Dust:GB ratio can no longer invert by a price move; the
  only remaining deviation from exact 10:1 is the whole-Dust rounding
  the user picked ("5 not 4.4"). See AUDIT.md §15.2.
- **H3 recorded in writing (documentation-only):** Dust-spend / Dust-
  halt enforcement is portal-only; the on-chain Dust balance is an
  entitlement record, not an access gate; no on-chain Dust enforcement
  is claimed anywhere. See AUDIT.md §15.3.
- **Tests updated for the removal:** `test/r70-r87-tests.js` (D6
  rewritten for R88, D8a/D8b re-based to the locked price) and
  `test/round3-adversarial.js` (P section rewritten for R88, W2
  re-based). New tests prove the removal three ways: no setter in the
  ABI, a raw call to the old selector reverts, and the source contains
  no such function or event. Verification of this change set: compile
  solc 0.8.24 clean, zero warnings/errors; tests 317/317, 0 failed
  (run-tests 52/52, audit-adversarial 43/43, reaudit-adversarial 51/51,
  fixes2-tests 29/29, r70-r87-tests 50/50, round3-adversarial 92/92);
  Slither 0.11.6 — 5 informational only, no NEW findings — see
  AUDIT.md §15.4 for the final numbers.
- **Still NOT done:** round-4 independent re-audit of this change set
  (required — H1 was a code change). No mainnet deployment. Nothing in
  this section makes the contracts deployable.

## Changes 2026-12-30 — R89 exact payments only (NOT covered by any audit)

- **R89 (picked 2026-12-30): code accepts $3, $6, $12 exactly —
  nothing more, nothing less, direct on the cent.** Any other amount
  credits $0. Supersedes R59's tier-fallback rule ($11.90 → $6 package
  + $5.90 back, $13 → $12 package + $1 back): no fallback tier, no
  excess to refund, no manual send-back. In the pull model the mint
  only pulls the exact package amount, so excess USDC never leaves the
  customer's wallet. `AccessMetering.sol` gains `PACKAGE_3/6/12_MICRO_USDC`
  constants and `isExactPackageAmount()`; `mintForPayment` requires
  exactness before pulling USDC or consuming the payment hash, and
  `gbForUsdc()` reverts on non-exact amounts (no proportional minting:
  $3.50 → 11.666 GB no longer exists). `MIN_BUY_MICRO_USDC` (>= $3) is
  removed. Price stays locked at $0.30/GB (R88), Dust ratios unchanged
  ($3→10+1, $6→20+2, $12→40+4, $12+code→44+5 Dust).
- **Tests updated for exactness:** every $30/$18/$3.50/$3.01 mint in
  the old suites became exact sales via a `pay100` helper ($12+$12+$6
  = 100 GB); the F6 weekly-limit test now actually proves F6 (fresh
  wallet + fresh code: 80 GB, then $6+code = 22 GB → 102 GB reverts,
  $6 no-code = 20 GB → exactly 100 GB succeeds — the old version
  reverted on the code lock, not the limit). New suite
  `test/r89-exact-payments.js` (47 checks) proves the twelve
  non-exact amounts revert with $0 credited / $0 pulled, the hash
  survives a failed attempt, and exact packages still mint correctly.
  Verification of this change set: compile solc 0.8.24 clean, zero
  warnings/errors; tests 453/453, 0 failed (run-tests 54/54,
  audit-adversarial 46/46, reaudit-adversarial 52/52, fixes2-tests
  29/29, r70-r87-tests 50/50, round3-adversarial 92/92,
  round4-adversarial 83/83, r89-exact-payments 47/47); Slither 0.11.6
  — 5 informational only, no NEW findings — see AUDIT.md §18 for the
  final numbers.
- **Portal NOT edited yet (spec only).** The portal still carries the
  R59 tier-fallback copy and `tierForAmountUsd` fallback in
  `client/src/App.tsx` and `server/src/actions.ts`. Exact edit spec:
  `R89_PORTAL_EDIT_SPEC.md` in the goal folder; apply it via
  artifact.edit before any pilot sale. `portal-tier-dust-tests.js`
  is updated to R89 (21 cases) and currently runs 11 passed, 10
  failed against the unedited portal — the expected red state; it
  must read 21/21 after the edit.
- **Still NOT done:** round-5 independent re-audit of this change set
  (required — R89 was a code change) plus the pending portal edit.
  No mainnet deployment. Nothing in this section makes the contracts
  deployable.
