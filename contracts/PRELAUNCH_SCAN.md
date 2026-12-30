# Reddmule Wi-Fi v2 — Pre-Launch Scan

Date: 2026-12-29 (after the 9am-meeting update)
Scope: Reddmule Wi-Fi only. Chinese Checkers and its escrow were not touched.

## 1. Deployment strategy change — applied everywhere

**User decision, 2026-12-29: NO Amoy rehearsal. Build only on live Polygon
mainnet**, because it is cheap and more time-effective than searching for
test POL / Amoy one at a time.

**Immutability risk, noted once:** these contracts have no proxy and no
upgrade function. Once deployed on mainnet, the code cannot be fixed in
place — a mainnet bug needs a whole new deployment plus a balance migration.
That is the trade for skipping testnet, and it is why the audit + small
low-tier pilot below are not skipped.

### Files updated

- `contracts/DEPLOYMENT_PLAN.md` — rewritten as a **mainnet-only** deployment
  plan. No Amoy steps, no faucet, no test MATIC, no Amoy Polygonscan, no
  MockUSDC deployed anywhere. Official Polygon USDC
  `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359`, mainnet chain 137, Alchemy
  Mainnet RPC only (`ALCHEMY_RPC_URL`). Low-tier pilot discipline kept:
  audit first, then a small mainnet pilot (friends-and-family only), then wider.
  R70 is recorded as picked 2026-12-29 (B + C). **CORRECTED 2026-12-29
  (see §8): B + C was never picked; the real pick is B alone, mint B,
  freeze A.**
- `contracts/ReddmuleToken.sol`, `contracts/AccessMetering.sol` — comments/NatSpec
  updated to mainnet-only; R70 references updated from "UNPICKED / draft
  assumption" to "picked 2026-12-29: B + C". **No contract logic changed.**
  (That "B + C" record was itself wrong — corrected 2026-12-29 to B alone,
  mint B, freeze A; see §8.)
  Pricing $0.30/GB, commission 15%, 0.1 GB cutoff, 100 GB/week limit all
  verified still in place (see §2).
- `contracts/MockUSDC.sol` — comment updated: local unit tests only, never
  deploy to mainnet, never use as real USDC. Mainnet uses official USDC only.
- `contracts/SCAN.md` — replaced with the fresh Slither re-run from this scan.
- `proactivity/…/amoy-rehearsal-prep.md` — rewritten as a mainnet prep sheet,
  headed "SUPERSEDES the Amoy rehearsal prep". Points to the mainnet
  `DEPLOYMENT_PLAN.md`. No Amoy steps remain as instructions.
- `wireguard-data-bank/files/DECISIONS.md` (:419) and
  `reddmule-wifi-repo/DECISIONS.md` (:419) — the "Amoy rehearsal before real
  money" line now carries the 2026-12-29 update: Amoy rejected for the
  Reddmule contracts, mainnet only, with the immutability risk noted once.
  The Chinese Checkers escrow keeps its own Amoy rehearsal history; that is
  a separate app. **Not pushed to GitHub.**
- `your_files/reddmule-wifi-down-pat.md` — verified: step 1 now says Mainnet
  app only, no Amoy app; step 5 already said mainnet-only, no Amoy rehearsal.
- `wireguard-data-bank/files/RULINGS_56-73_TO_DECIDE.md` — no Amoy mention
  was present; no change needed. R70 already recorded there as picked B + C.
  (That record was itself wrong — corrected 2026-12-29 to B alone; see §8.)
- Portal / control panel artifacts — **not edited**. Read-only check of
  `ts-spaces/wi-fi-gb-customer-portal/` and `wi-fi-gb-control-panel/`
  (DATA-PLAN.md, NEW-RULINGS.md): zero Amoy / testnet-rehearsal mentions
  outside `node_modules`.

Left alone, as instructed: `self_improvement/` and proactivity hidden files,
`agents/` tool-outputs, and `space-versions/` (history, not live docs).

## 2. Compile / test / scan — re-run 2026-12-29

Toolchain was reinstalled for this run (`npm install` in the contracts
folder; `node_modules/` removed again afterwards — re-running needs
`npm install` first). Slither 0.11.6 was installed in a throwaway venv
(`/tmp/slither-venv`, not in the workspace) with a downloaded solc 0.8.24
static binary (`/tmp/solc-0.8.24`).

- **Compile:** solc 0.8.24 (solcjs), optimizer on, 200 runs —
  **exit 0, zero warnings, zero errors.** ABIs/binaries regenerated in `build/`.
- **Unit tests:** `node test/run-tests.js` on local Ganache —
  **27 passed, 0 failed.** (One Ganache notice about a µWS binary falling
  back to a NodeJS implementation is a performance warning, not a failure.)
  Covers: $12 mint = 40 GB, $12 + code = 44 GB with $1.80 worker / $10.20
  operator split, code lock, fractional transfers (2.5 / 0.37 GB),
  100 GB/week rejection, below-$3 rejection, fake-hash rejection, replay
  rejection, metered burn, burn capped at the 0.1 GB cutoff, access denied
  at cutoff, banned-wallet transfers blocked both ways, non-operator
  cannot mint/burn, owner cannot mint directly.
- **Static scan:** Slither 0.11.6, 7 contracts, 102 detectors —
  **2 informational findings only; no high, medium, or low.**
  1. `timestamp` — 100 GB/week window uses `block.timestamp / 7 days`.
     Accepted: a seconds-level shift cannot move a 7-day limit meaningfully.
  2. `low-level-calls` — `_safeTransfer` uses a low-level call deliberately,
     same pattern as the escrow, to tolerate tokens returning no bool.
  Full output in `SCAN.md`.
- **Logic unchanged by this update:** only comments/NatSpec were edited.
  Verified: `PRICE_PER_GB_MICRO_USDC = 300_000` ($0.30/GB),
  `COMMISSION_BPS = 1500` (15%), `CUTOFF_GB = 1e17` (0.1 GB),
  `WEEKLY_LIMIT_GB = 100e18`, R70 B + C. (Historical record of this scan:
  the price constant is deleted and R70 is B alone as of §8, 2026-12-29.)

## 3. Leftover Amoy / testnet mentions — live Reddmule files

Grep for `Amoy | testnet | faucet | test MATIC | ALCHEMY_AMOY` across the
contracts folder, `wireguard-data-bank/files/`, `reddmule-wifi-repo/`
(excluding `push-batches/`), `reddmule-wifi-down-pat.md`, and the
proactivity prep sheet.

**Result: zero live instructions to use Amoy.** Every remaining match is
one of these intentional statements:

- "NO Amoy rehearsal / mainnet ONLY / Amoy was explicitly rejected
  2026-12-29" — in `DEPLOYMENT_PLAN.md`, the contract headers, the
  proactivity prep sheet, the down-pat page, and the `DECISIONS.md:419`
  update note.
- `BLOCKCHAIN_USE.md:63` (both copies) — "testnet first" describing the
  **Chinese Checkers escrow's** discipline, not Reddmule. Left untouched
  per the Reddmule-only scope.

No `faucet`, `test MATIC`, or `ALCHEMY_AMOY` instruction remains anywhere
in the live Reddmule files. `SCAN.md` has zero matches.

## 4. Secrets check

Grep for private keys (64-hex `0x…`), `rsk_` API keys, Alchemy/Infura
keyed URLs, `BEGIN PRIVATE KEY`, and `private key =` / `password =`
assignments across the contracts folder, `wireguard-data-bank/files/`,
`reddmule-wifi-repo/` (excluding `push-batches/`), and the down-pat page.

**Result: 0 hits. No secrets found.** (The official USDC contract address
`0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` appears in the docs; it is a
public contract address, not a secret. No values are reproduced here.)

## 5. Audit + fixes — added 2026-12-29 (after this scan)

- **Independent audit DONE 2026-12-29** (`AUDIT.md`): verdict **NOT SAFE
  FOR MAINNET PILOT** — 22 findings (1 Critical F1, 3 High F2–F4,
  8 Medium, 7 Low, 3 Informational). The Critical finding (F1) meant
  the second normal sale always reverted.
- **Fixes applied the same day** (AUDIT.md §9): F1+F2 pull-model payment
  (buyer approves, contract pulls via `transferFrom`, `usdcCredited`
  deleted); F3 minter starts at `address(0)`, one-time wiring with
  code-length checks, 0.1 GB cutoff enforced in `ReddmuleToken.burnFrom`;
  F4 burn caps (2 GB/call, 100 GB/week); F5 banned wallet may self-burn;
  F6 weekly check includes the +10% bonus; F7 frozen code still works
  for the locked wallet; F9 separate `weeklyMinted` tracker; F10/F15
  code-length checks; F13 zero transfers allowed; F22
  `increaseAllowance`/`decreaseAllowance`. Mint price ($0.30/GB),
  commission (15%), R70 B+C, 0.1 GB cutoff, and no operator freeze
  unchanged.
- **Re-verification of the fixed code:** compile solc 0.8.24 clean,
  zero warnings/errors; author tests **48 passed, 0 failed**
  (`test/run-tests.js`, rewritten for the pull model, incl. the
  sequential-sales test); adversarial tests **40 passed, 0 failed**
  (`test/audit-adversarial.js`, rewritten for the fixed behaviour);
  Slither 0.11.6 fresh — **4 informational findings only** (`SCAN.md`).
  `DEPLOYMENT_PLAN.md` pilot flows A/B updated to the pull model
  (approve → mint; payment hash is now a one-time order nonce).
- **Open after the fixes:** F8 calendar-week limit (accepted), F11
  single-EOA owner / no multisig or timelock, F12 no pause switch,
  F14 hand-rolled ERC-20 / no `permit`, F16–F19 accepted/documented,
  F2 residual (operator still chooses the buyer parameter) and F4
  residual (no signed usage attestation) — see AUDIT.md §9.5.

## 6. FIXES-2 — applied 2026-12-29 after the re-audit (AUDIT.md §11)

- **Re-audit verdict: SAFE WITH FIXES** (AUDIT.md §10, 2026-12-29) —
  9 new findings (0 Critical, 0 High, 2 Medium G1/G2, 5 Low, 2
  Informational). All of G1, G2, G3, G4, G5, G7, G9 are now fixed:
  G1 wiring validates the candidate IS the Access contract for this
  token (`token() == address(this)`); G2 R15 is per-channel in
  writing (100 GB minted/week AND 100 GB received/week, 200 GB total
  max — a combined cap was rejected because it re-introduces the F9
  griefing vector); G3 hook unwired fails closed (mint/transfer/burn
  revert); G4 owner-only `sweepUsdc()` to the revenue wallet; G5
  constructor rejects a non-ReddmuleToken `token_`, plus `OFFICIAL_USDC`
  and `usdcIsOfficial()` with a blocking deployment-plan gate; G7
  worker/revenue address guards and worker != buyer at mint; G9
  12-confirmation wait on the mint tx before the daemon enables a
  peer (DEPLOYMENT_PLAN.md pilot flow A).
- **CORRECTION (found while implementing G5):** the project's
  documented official Polygon USDC address was a 42-hex-character
  string and can never be a real address. (The wrong string was
  corrected out of this file on 2026-12-29; it is not reproduced
  here.) The correct address is
  `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` (ending …3359),
  verified against Circle/Polygon docs 2026-12-29. Corrected in the
  contracts, DEPLOYMENT_PLAN.md, this scan, MockUSDC comment, and
  DECISIONS.md. It never reached on-chain code before this fix.
- **Verification of the FIXES-2 code:** compile solc 0.8.24 clean,
  zero warnings/errors; author tests **48/48**, first auditor's
  adversarial **40/40**, re-auditor's adversarial **51/51**, new
  FIXES-2 tests **29/29** — **168 checks, 0 failed**; Slither 0.11.6
  fresh — **5 informational only** (timestamp, low-level-calls,
  incorrect-equality on the pre-existing `data.length == 0` check).
- **Accepted pilot risks recorded in writing** (AUDIT.md §11.8 and
  DEPLOYMENT_PLAN.md): F11 single-EOA owner, F12 no pause, F8
  calendar-week limit, F2/F4 residuals.

## 7. Still NOT done — do not treat this scan as launch-ready

- **No THIRD independent re-audit (round 3) of the FIXES-2 code.**
  The first audit and the re-audit do not cover this code. Skipping
  Amoy does not skip the audit.
- **No mainnet deployment.** No contract addresses exist yet.
- **No Alchemy Mainnet key configured** (`ALCHEMY_RPC_URL` in Cloudflare
  secrets — the user is doing this manually, starting with Alchemy).
- **No Contabo server rented, no WireGuard installed.**
- **No field test** as operator: publish payment address, $3 sale, worker
  create/freeze/payout, kill-switch, price change and back, daemon poll,
  config/QR scan in real WireGuard, eSIM activation/reserve, MetaMask
  pay/sign in a real browser.
- **Not wired into the portal or control panel.** Both apps stay off-chain
  (v1) until the audit + low-tier mainnet pilot pass. The second
  remote-control panel in the control panel stays paused until then.
- **No live USDC payment, no live 12-confirmation wait, no live RPC call,
  no gas measurement on mainnet.**
- Rulings still unpicked: R58–R64, R67–R69, R71–R73. R70 is picked
  (B alone, mint B, freeze A — corrected 2026-12-29; was wrongly
  recorded as B + C). G2 is picked A (per-channel, confirmed
  2026-12-29). R87 (Reddmule Dust, 10:1) is picked 2026-12-29.

## 8. R70-B / R87 / G2-A changes — 2026-12-29 (NOT audited, NOT deployable)

- **R70 B alone:** NatSpec corrected (was wrongly "B + C"). Mint price
  is now an owner price-setting function (`setPricePerGb`, default
  $0.30/GB); the fixed `PRICE_PER_GB_MICRO_USDC` constant is deleted.
  (Historical record of this scan: the price-setting function is
  REMOVED and the constant restored as the locked price by R88,
  2026-12-29 — see §10, AUDIT.md §15.)
  Operator freeze A confirmed — no freeze function exists in either
  contract (only `freezeWorker`, which freezes a worker *code*).
  The draft-C transfer gate was REMOVED 2026-12-29 (R87 transfer-gate
  pick B, Fix 3 — AUDIT.md §13): there is NO clean-wallet check in the
  Access hook. A banned wallet CAN send its balance to a fresh wallet
  and CAN receive GB; that is the accepted consequence of pick B.
  Banning blocks buying and access only. The G2=A received channel
  (100 GB received/week) is still enforced by the `weeklyReceived`
  tracker, not by any gate.
- **R87 Reddmule Dust:** second balance on ReddmuleToken, hardcoded 10:1,
  minted together at purchase ($3 → 10 GB + 1 Dust, $6 → 20 + 2,
  $12 → 40 + 4; $12 + code → 44 GB + 5 Dust, NOT 4.4 — Fix 1,
  2026-12-29: the bonus 4 GB carries 1 Dust, rounded up from 0.4).
  `sendGB()` is the only send path and moves Dust at 10:1 or reverts;
  direct `transfer()` / `transferFrom()` / `approve()` revert; no swap,
  no cash-out. Dust is NOT burned on burn-for-usage (Fix 2, pick A:
  Dust stays; only spent to turn on/keep on Wi-Fi — the 10 GB -> 0.5 GB
  spend-down is the off-chain cellular-reserve cycle, and the portal
  halts with exactly "not enough reddmule dust" or "not enough
  reddmule wifi gb"). The insufficient-Dust revert is currently
  unreachable through any public function (mint/send/burn preserve
  Dust >= GB/10) — a guard for a future Dust-spend path, which needs
  its own ruling. R87 conflicts with R64 (Dust must be shown to be
  sent) — open item.
- **G2=A confirmed:** per-channel weekly limits (100 minted + 100
  received/week, 200 total). No code change — the contracts already
  implemented this; the pick confirms it.
- **Verification of this change set:** compile solc 0.8.24 clean, zero
  warnings/errors; author tests **51/51**, adversarial **43/43**,
  FIXES-2 **29/29**, re-audit adversarial **51/51**, new R70/R87 tests
  **42/42** — **216 checks, 0 failed**; Slither 0.11.6 fresh —
  **5 informational only** (timestamp ×2, low-level-calls ×2,
  incorrect-equality ×1 on the pre-existing `data.length == 0` check),
  no high/medium/low, no new findings vs the FIXES-2 run. New test file:
  `test/r70-r87-tests.js`. Existing suites were updated to the send-gate.
- **USDC address:** the wrong 42-char string was swept out of the live
  contracts/docs (this scan, DEPLOYMENT_PLAN.md, AUDIT.md, DECISIONS.md,
  PAYMENT_GUIDE, FEATURE_SURVEY.md). It STILL appears in generated /
  history files deliberately not edited (portal + control-panel built
  bundles, `space-versions/`, `push-batches/*.json`, hidden conversation
  files). The portal's live copy must be fixed by the app workstream
  (FEATURE_SURVEY.md F1).
- **Still NOT done (at §8 time):** no third independent re-audit
  (round 3) — required to cover the R70-B / R87 code as well as
  FIXES-2. No mainnet deployment. Nothing in this section makes the
  contracts deployable. (Superseded by §9 below: the Dust fixes add a
  third change set the round-3 re-audit must now cover.)

## 9. Dust fixes, Fixes 1–3 — 2026-12-29 (NOT audited, NOT deployable)

- **Fix 1 — Dust on bonus GB: 5 Dust, not 4.4.** `ReddmuleToken.dustForMint()`
  rounds exact 10:1 UP to whole Dust ($12 + code → 44 GB + 5 Dust;
  the bonus 4 GB carries 1 Dust, rounded up from 0.4 — deliberately
  NOT a strict 10:1 on the bonus). Sends still move Dust at the exact
  10:1 ratio (`dustForGb()`). The portal matches
  (`dustGrantedForBuy()`, `dustGbForWifiGb()`).
- **Fix 2 — Dust as Wi-Fi is used, pick A: Dust STAYS.** `burnForUsage`
  and self-burn never burn Dust (test-verified: drained to the 0.1 GB
  cutoff, Dust untouched). The 10 GB -> 0.5 GB spend-down is the
  off-chain cellular-reserve cycle (portal R48/R65); the portal halts
  access with exactly "not enough reddmule dust" or "not enough
  reddmule wifi gb" (`accessHaltReason()`, wired into peer cutoff,
  operator re-enable, and the daemon-poll `haltReason` field).
- **Fix 3 — Transfer gate B: the draft-C gate is REMOVED.** No
  clean-wallet check in `checkTransfer` — a banned wallet CAN send its
  balance to a fresh wallet and CAN receive GB (accepted consequence
  of pick B, recorded in DECISIONS.md R87). G2=A per-channel limits
  are still enforced by the separate weekly trackers
  (`weeklyMinted` / `weeklyReceived`), not by any gate: receiver at
  100 GB received/week is still blocked, sender at 100 GB minted/week
  is still blocked.
- **Verification of this change set:** compile solc 0.8.24 clean, zero
  warnings/errors; author tests **52/52**, adversarial **43/43**,
  FIXES-2 **29/29**, re-audit adversarial **51/51**, R70/R87 tests
  **52/52** — **227 checks, 0 failed**; portal tier/Dust logic
  **13/13**; portal typecheck clean (server + client); Slither 0.11.6
  fresh — **5 informational only** (timestamp ×2, low-level-calls ×2,
  incorrect-equality ×1), no high/medium/low, no NEW findings vs the
  §12 run.
- **Still NOT done:** no third independent re-audit (round 3) — now
  required to cover the FIXES-2 code, the R70-B / R87 code, AND these
  Dust fixes. No mainnet deployment. Nothing in this section makes the
  contracts deployable.

## 10. R88 / H1 fix — price function removed, 2026-12-29 (AUDIT.md §15) (NOT audited, NOT deployable)

- **R88 (picked 2026-12-29, B):** the R70-mint-B price-setting function
  is REMOVED entirely, per R72. `setPricePerGb` and the
  `PricePerGbChanged` event are gone; `pricePerGbMicroUsdc` is replaced
  by the restored constant `PRICE_PER_GB_MICRO_USDC = 300_000`
  ($0.30/GB, locked forever). No owner price setter of any kind
  remains. `gbForUsdc()` is now `pure`. Mint math: $3 → 10 GB,
  $6 → 20 GB, $12 → 40 GB, $12 + code → 44 GB + 5 Dust — the portal
  "$3 → 10 GB" copy is always true.
- **H2 recorded as accepted:** the price can no longer move, so the
  Dust:GB ratio cannot invert by a price move; only the picked
  whole-Dust rounding ("5 not 4.4") remains. See AUDIT.md §15.2.
- **H3 recorded in writing:** Dust-spend / Dust-halt enforcement is
  portal-only; on-chain Dust is an entitlement record, not an access
  gate; no on-chain Dust enforcement is claimed anywhere.
  See AUDIT.md §15.3.
- **Verification of this change set:** compile solc 0.8.24 clean, zero
  warnings/errors; tests 317/317, 0 failed (run-tests 52/52,
  audit-adversarial 43/43, reaudit-adversarial 51/51, fixes2-tests
  29/29, r70-r87-tests 50/50, round3-adversarial 92/92); Slither
  0.11.6 — 5 informational only, no NEW findings — see AUDIT.md §15.4
  for the final numbers. The portal apps were NOT edited.
- **Still NOT done:** round-4 independent re-audit of this change set
  (required — H1 was a code change). No mainnet deployment. Nothing in
  this section makes the contracts deployable.

## 11. R89 exact payments only — 2026-12-30 (AUDIT.md §18) (NOT audited, NOT deployable)

- **R89 (picked 2026-12-30):** code accepts $3, $6, $12 exactly —
  nothing more, nothing less, direct on the cent. Any other amount
  credits $0. Supersedes R59's tier-fallback rule ($11.90 → $6 package
  + $5.90 back, $13 → $12 package + $1 back): no fallback tier, no
  excess to refund, no manual send-back. In the pull model the mint
  only pulls the exact package amount, so excess USDC never leaves the
  customer's wallet. `mintForPayment` requires exactness before pulling
  USDC or consuming the payment hash; `gbForUsdc()` reverts on
  non-exact amounts (no proportional minting — $3.50 → 11.666 GB no
  longer exists); `MIN_BUY_MICRO_USDC` (>= $3) removed. Price locked
  $0.30/GB (R88), Dust ratios unchanged ($3→10+1, $6→20+2, $12→40+4,
  $12+code→44+5 Dust).
- **Verification of this change set:** compile solc 0.8.24 clean, zero
  warnings/errors; tests 453/453, 0 failed (run-tests 54/54,
  audit-adversarial 46/46, reaudit-adversarial 52/52, fixes2-tests
  29/29, r70-r87-tests 50/50, round3-adversarial 92/92,
  round4-adversarial 83/83, r89-exact-payments 47/47 — new suite
  proving the twelve non-exact amounts revert with $0 credited /
  $0 pulled, the hash surviving a failed attempt, and exact packages
  still minting correctly); Slither 0.11.6 — 5 informational only,
  no NEW findings — see AUDIT.md §18 for the final numbers.
  **The portal apps were NOT edited** — the R59 tier-fallback copy
  and `tierForAmountUsd` fallback are still live in the portal; exact
  edit spec in `R89_PORTAL_EDIT_SPEC.md` (goal folder), to be applied
  via artifact.edit. `portal-tier-dust-tests.js` updated to R89
  (21 cases) and currently 11 passed, 10 failed against the unedited
  portal — the expected red state; must read 21/21 after the edit.
- **Still NOT done:** round-5 independent re-audit of this change set
  (required — R89 was a code change) plus the pending portal edit.
  No mainnet deployment. Nothing in this section makes the contracts
  deployable.
