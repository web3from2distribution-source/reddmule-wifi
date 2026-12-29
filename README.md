# Reddmule Wi-Fi

Selling Wi-Fi GB as full-internet WireGuard transit. $3/10 GB, $6/20 GB,
$12/40 GB ($0.30/GB), $12/44 GB with a 5-digit worker code. USDC on
Polygon only, no login — credits by MetaMask wallet address.

**Status, 2026-12-28: not live.** No server rented, no GB sold, no
payment address published. Field test first, then public use, then an
entity once sales start. See `DECISIONS.md`.

## What is in this repo

- `DECISIONS.md` — all rulings, R1–R74. Picked: R1–R55, R56, R57, R65,
  R66, R74. Still to pick: R58–R64, R67–R73 (see
  `RULINGS_56-73_TO_DECIDE.md`).
- `LICENSE.md` — proprietary, study-only. Viewing to study is allowed;
  use, copy, run, modify, and distribution are not. This is NOT an
  open-source license.
- `CLOUDFLARE_SECRETS_CHECKLIST.md` — secrets live in Cloudflare
  Workers/Pages secrets, never in this repo.
- `PAYMENT_GUIDE_USDC_POLYGON.md` — how customers pay.
- `COMMISSION_TRACKING.md` — 15% worker commission, worker codes.
- `PROVIDERS_WIFI_GB.md` / `QUOTE_REQUESTS.md` — Israeli providers,
  Empire IL and HQserv. Provider decided: Contabo Cloud VPS 4.
- `WIFI_GB_FOCUS.md` / `GB_RESALES.md` / `BLOCKCHAIN_USE.md` /
  `LOW_COST_ENTRY.md` — Wi-Fi vs cell-data vs storage GB, kept separate.

## Secrets — read this first

No secret is in this repo. Secrets are in Cloudflare:

- `ALCHEMY_RPC_URL`, `INFURA_RPC_URL`
- `WIREGUARD_SERVER_PRIVATE_KEY`
- `DAEMON_CREDENTIAL`, `OPERATOR_CREDENTIAL`
- `CITRUS_API_KEY` (future only — eSIM provisioning is manual)

Public by design: payment address, server domain endpoint, WireGuard
server public key. See `CLOUDFLARE_SECRETS_CHECKLIST.md`.

If a secret ever lands in this repo, rotate it immediately — deleting
it does not un-leak it.

## Repo visibility

This repo is **Private**. A license does not hide public code — if you
do not want public scrutiny, do not make it Public.
