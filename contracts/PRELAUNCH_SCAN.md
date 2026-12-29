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
  `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359F4`, mainnet chain 137, Alchemy
  Mainnet RPC only (`ALCHEMY_RPC_URL`). Low-tier pilot discipline kept:
  audit first, then a small mainnet pilot (friends-and-family only), then wider.
  R70 is recorded as picked 2026-12-29 (B + C).
- `contracts/GBToken.sol`, `contracts/AccessMetering.sol` — comments/NatSpec
  updated to mainnet-only; R70 references updated from "UNPICKED / draft
  assumption" to "picked 2026-12-29: B + C". **No contract logic changed.**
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
  `WEEKLY_LIMIT_GB = 100e18`, R70 B + C.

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
`0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359F4` appears in the docs; it is a
public contract address, not a secret. No values are reproduced here.)

## 5. Still NOT done — do not treat this scan as launch-ready

- **No independent audit.** Skipping Amoy does not skip the audit.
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
- Rulings still unpicked: R58–R64, R67–R69, R71–R73 (R70 is picked).
