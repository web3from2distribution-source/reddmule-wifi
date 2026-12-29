# Cloudflare Secrets Checklist — Reddmule Wi-Fi

Rule: no secret ever goes in the GitHub repo, in code, in a config file,
in a comment, or in a screenshot. Secrets live in Cloudflare Workers /
Pages secrets, and the code reads them at runtime.

## Secrets — store in Cloudflare, never in the repo

| Secret | What it is | Where it is used |
|---|---|---|
| `ALCHEMY_RPC_URL` | Full Alchemy Polygon RPC URL, with key — `https://polygon-mainnet.g.alchemy.com/v2/<key>` | On-chain payment verification (R56, Alchemy first) |
| `INFURA_RPC_URL` | Full Infura Polygon RPC URL, with key | On-chain payment verification (R56, Infura fallback) |
| `WIREGUARD_SERVER_PRIVATE_KEY` | The server's WireGuard private key | WireGuard server — never share this; the public key is the one customers see |
| `DAEMON_CREDENTIAL` | Scoped credential for the metering daemon (R68) | Daemon calls to operator-only actions — daemon gets its own credential, not the operator's |
| `OPERATOR_CREDENTIAL` | Operator / owner credential for the control panel | Operator-only actions — never in the repo, never in client code |
| `CITRUS_API_KEY` | Citrus API key, if one is ever wired | eSIM provisioning — currently manual, no API wired, so this is future-only |
| `CITRUS_API_SECRET` | Citrus API secret, if any | Same as above, future-only |

## Public by design — NOT secrets, can be in app settings

| Value | Why it is public |
|---|---|
| Payment address (USDC on Polygon) | Customers must send USDC to it to buy GB |
| Server domain endpoint (e.g. `vpn.reddmule.example`) | Customers' WireGuard configs point at it; never a hard-coded IP (R36) |
| WireGuard server public key | Customers need it in their config to connect; the private key is the secret |

## How to set a secret in Cloudflare

Workers:
```
npx wrangler secret put ALCHEMY_RPC_URL
npx wrangler secret put INFURA_RPC_URL
npx wrangler secret put WIREGUARD_SERVER_PRIVATE_KEY
npx wrangler secret put DAEMON_CREDENTIAL
```

Pages (dashboard): Project → Settings → Environment variables →
Add variable → set Type to **Secret** (encrypted, not shown after saving).

In code, read them from the environment (`env.ALCHEMY_RPC_URL`, etc.),
never hard-code a value, and never log a secret.

## Repo hygiene

- `.gitignore` must include: `.env`, `.env.*`, `*.pem`, `*.key`,
  `wrangler.toml` secrets, `secrets.json`, `*.secret`, and any local
  config with a real value.
- The repo may contain only placeholders, e.g. `.env.example`:
  ```
  ALCHEMY_RPC_URL=
  INFURA_RPC_URL=
  WIREGUARD_SERVER_PRIVATE_KEY=
  DAEMON_CREDENTIAL=
  ```
  No real values in `.env.example`.
- Before every push, check: `git status`, `git diff --cached`, and
  search for `g.alchemy.com/v2/`, `infura`, `PRIVATE KEY`, `sk-`,
  and any long random string.
- If a secret ever lands in GitHub: rotate it immediately in
  Cloudflare / the provider, then remove it from the repo. Deleting
  it from the repo does NOT un-leak it — anyone who saw it can still
  use it until it is rotated.

## Repo visibility

- License: `LICENSE_STUDY_ONLY.md` — proprietary, study-only.
  Viewing to study is allowed; use, copy, run, modify, and
  distribution are not.
- A license does NOT hide public code. If public scrutiny is not
  wanted, the repo must be **Private** on GitHub, not Public.
  Public repo + study-only license = visible, but not usable.
  Private repo + study-only license = visible only to invited
  people, and still not usable.

## Before migration / first live sale

- [ ] Alchemy key created, stored in Cloudflare, RPC reachable
- [ ] Infura key created, stored in Cloudflare, RPC reachable
- [ ] Payment address published in the portal (operator only)
- [ ] WireGuard private key on the server only, public key in configs
- [ ] Daemon credential created, stored in Cloudflare, daemon polling
- [ ] No secret in `git log`, `git diff`, or any pushed commit
- [ ] Repo is Private, with `LICENSE_STUDY_ONLY.md` at the root
- [ ] Field test passed: small $3 sale, config/QR in real WireGuard,
      daemon poll to the 0.1 GB cutoff, kill-switch, manual eSIM
