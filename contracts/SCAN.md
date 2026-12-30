# Slither scan — Reddmule v2 contracts (FIXES-2, 2026-12-29)

- Slither 0.11.6, solc 0.8.24 static binary, 10 contracts, 102 detectors.
- **5 results, all Informational. No high, medium, or low findings.**
- Slither does not catch logic/deployment bugs (G1/G2 were found by
  reading + adversarial testing, not by Slither).

1. `incorrect-equality` (Informational, NEW in this run — the check
   itself is pre-existing): `AccessMetering._safeTransfer` uses
   `data.length == 0` to tolerate USDC-style tokens returning no
   bool. This is an exact-length check on returndata, not a balance
   equality — safe and deliberate. Accepted.
2. `timestamp` (Informational, F20): weekly windows use
   `block.timestamp / 7 days` in `mintForPayment` and `burnForUsage`.
   Accepted: a seconds-level shift cannot move a 7-day limit
   meaningfully.
3. `low-level-calls` (Informational, F21): `_safeTransfer` and
   `_safeTransferFrom` use low-level calls deliberately, same pattern
   as the escrow, to tolerate tokens returning no bool. Accepted.

Full output saved from the run; the detector summary above is the
complete finding list (5 results).

## Re-run 2026-12-29 — Dust fixes (Fixes 1–3, AUDIT.md §13)

- Slither 0.11.6, solc 0.8.24 (solc-select), 10 contracts, 102 detectors.
- **5 results, all Informational — identical to the FIXES-2 run above.
  No high, medium, or low findings. No NEW findings** vs the §12 run:
  timestamp (×2, weekly window — F20, accepted), low-level-calls (×2,
  `_safeTransfer`/`_safeTransferFrom` — F21, deliberate),
  incorrect-equality (×1, pre-existing `data.length == 0` check).
- Slither does not catch the Dust-fix logic (dustForMint rounding,
  gate removal, Dust-stays-on-burn) — those are covered by the
  227-check test run, not by this scan.

## Re-run 2026-12-30 — R89 exact payments only (AUDIT.md §18)

- Slither 0.11.6, solc 0.8.24 (solc-select), 102 detectors.
  `AccessMetering.sol` (+ `ReddmuleToken.sol` via import): **5 results, all
  Informational — identical to the FIXES-2 / Dust / round-4 runs. No
  high, medium, or low findings. No NEW findings:** timestamp (×2,
  weekly window — F20, accepted), low-level-calls (×2,
  `_safeTransfer`/`_safeTransferFrom` — F21, deliberate),
  incorrect-equality (×1, pre-existing `data.length == 0` check).
  `ReddmuleToken.sol` standalone: **0 results.**
- Slither does not catch the R89 logic (exact-package enforcement,
  tier-fallback removal) — that is covered by the 453-check test run
  (including the new 47-check `test/r89-exact-payments.js`), not by
  this scan. The portal R89 edit is still pending; Slither does not
  cover the portal at all.

## Re-run 2026-12-30 — Rename GBToken → ReddmuleToken (AUDIT.md §20)

- Slither 0.11.6, solc 0.8.24 static binary, 102 detectors.
  `AccessMetering.sol` (+ `ReddmuleToken.sol` via import): **5 results, all
  Informational — identical to the FIXES-2 / Dust / round-4 / R89 runs. No
  high, medium, or low findings. No NEW findings:** timestamp (×2,
  weekly window — F20, accepted), low-level-calls (×2,
  `_safeTransfer`/`_safeTransferFrom` — F21, deliberate),
  incorrect-equality (×1, pre-existing `data.length == 0` check).
  `ReddmuleToken.sol` standalone: **0 results.**
- Wording-only rename (contract `GBToken` → `ReddmuleToken`, ERC-20 name
  "Reddmule Wi-Fi GB" → "Reddmule Token", symbol "RMGB" → "RDM"; file
  `GBToken.sol` → `ReddmuleToken.sol`; `IGBTokenCheck` →
  `IReddmuleTokenCheck`). No logic changed: price, Dust ratios, burn
  caps, G2 limits, sendGB-only transfers untouched. Verified by the
  540-check test run (453 fixer + 87 round-5, all passing, same counts
  as before the rename) and a live Ganache check that `name()` returns
  "Reddmule Token" and `symbol()` returns "RDM".
