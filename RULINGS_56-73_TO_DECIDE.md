# What needs to be decided — Rulings 56–73

Note: Ruling 74 was added after this list — Secrets and license, picked 2026-12-28: A — secrets in Cloudflare, never in the repo; proprietary study-only license; repo Private. See `DECISIONS.md` R74, `LICENSE_STUDY_ONLY.md`, `CLOUDFLARE_SECRETS_CHECKLIST.md`.

Added to `DECISIONS.md` 2026-12-28, all unpicked. Full A/B/C options and recommendations are in `DECISIONS.md` (Rulings 56–73). Source: N1–N18 in `~/workspace/ts-spaces/wi-fi-gb-customer-portal/NEW-RULINGS.md`.

## Blocker — decided
- **R56 — Polygon RPC for on-chain verification (N1). PICKED 2026-12-28: A + B — Alchemy first, Infura as fallback.** Still needs doing: get the free Alchemy key and Infura key and configure them server-side — that is what actually unblocks a real payment. Do not use QuickNode as the main key (1-month trial only).

## Changes something — decide before building / selling
- **R65 — How does cellular ever build to 10 GB? (N10). PICKED 2026-12-28: A (modified) — operator tops the reserve up by 1 GB per every $3 spent, until it reaches 10 GB, then the 10 GB savings are spent down.**
- **R66 — eSIM economics and delivery (N11). PICKED 2026-12-28: A (modified) — keep $3 eSIM, deliver QR in-portal after signature. Reserve is NOT once-only: funded every buy per R65 (1 GB per $3, until 10 GB, then spent down).** Still open: whether Citrus needs identity/KYC — decide before selling one eSIM.
- **R70 — Transferable GB vs code-lock, commission, bans, weekly limit (N15).** v2 only, nothing live. Recommended: B + C before any contract work. Also decide mint price (fixed $0.30/GB?) and whether the operator can freeze the token.
- **R72 — Price lever vs fixed packages (N17).** Control panel lever vs portal hard-enforced $3/$6/$12. Recommended: B long-term, A until the apps share a database.

## Confirm what the apps already do
- **R57 — Confirmation count (N2). PICKED 2026-12-28: A — 12 confirmations.**
- **R58 — ≥$12 vs $3/$6 packs (N3).** Implemented: ≥ package price. Recommended: A/C.
- **R59 — Overpayment and short payment (N4).** Implemented: proportional credit, short = $0, no refund. Recommended: A. Open follow-up: support top-up path for a short payment (send the missing amount with a second hash)?
- **R60 — Signature vs viewing balance (N5).** Implemented: 15-minute fresh challenge. Recommended: A.
- **R61 — No gate vs friends-and-family pilot (N6).** Implemented: anyone can buy at regular price, unknown codes rejected. Recommended: A in pilot, revisit at public launch.
- **R62 — Code lock griefing / frozen codes (N7).** Implemented: invalid payment unlocks the code again; locked wallet keeps +10% even if code later frozen. Recommended: A.
- **R63 — R50B cellular-without as a "Wi-Fi sale" (N8).** Implemented: flag-only, counts to weekly limit, no commission. Recommended: A. Still open: who reports cellular use outside the tunnel?
- **R64 — Hidden reserve vs one unified balance (N9).** Implemented: reserve inside unified balance, labelled "operator-funded reserve". Recommended: A.
- **R67 — One connection vs roaming / NAT (N12).** Implemented: block on count >1 or endpoint change <3 min. Recommended: B — 60s idle grace period, once the daemon reports real handshakes.
- **R68 — Daemon authentication and daemon-down behaviour (N13).** Implemented: heartbeat, no poll in 3 min blocks new configs. Recommended: A — daemon gets its own scoped credential; existing peers keep running, new connections blocked. Decide credential before renting Contabo.
- **R69 — Append-only ledger vs 90-day purge (N14).** Implemented: sale/payment entries never purged; usage aggregates after 90 days. Recommended: A.
- **R71 — Kill-switch vs paid balances (N16).** Implemented: notice in portal + support line, no compensation. Recommended: A for pilot, B at public launch.
- **R73 — Support channel details (N18).** Implemented: (310) 795-6784 call/WhatsApp + form. Recommended: A — confirm WhatsApp is on that number and who answers.

## Suggested picking order
1. R56 — picked 2026-12-28 (A + B). Next: get the keys and configure them server-side.
2. R65 — picked 2026-12-28 (A modified, 1 GB per $3, spend down at 10 GB). R66 — picked 2026-12-28 (A modified, $3, QR in-portal, reserve funded every buy per R65).
3. R70 (transferable GB, before any contract work)
4. R72 (price source of truth)
5. The rest — mostly confirmations of what is already built.
