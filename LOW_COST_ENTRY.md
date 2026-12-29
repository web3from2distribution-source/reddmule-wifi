# Low-Cost Entry — Wi-Fi GB at $0.25/GB

User ask, 2026-12-26: a low-cost entry barrier to get in with any Wi-Fi source, while keeping the $0.25/GB price.

## The key idea: you do NOT provide the Wi-Fi

"Any Wi-Fi source" means the customer brings their own Wi-Fi — cafe, home, office, hotel. You only sell the tunnel through it.

That removes the whole expensive part:
- No hotspot hardware, no MikroTik, no Starlink, no Nigeria site, no land, no staff, no NCC public Wi-Fi licence for a site you do not run.
- Entry cost = one server + $0 software. Nothing else.

The Cafe-to-WireGuard model is the low-cost entry. The Nigeria hotspot model is NOT — that is a later, physical operation.

## Cheapest Israeli entry — the pilot server

All prices are live list prices found 2026-12-26/27, not written quotes. Confirm VPN transit in writing before you rely on "unlimited".

### Option A — Empire IL EM-1000 VPS: ~₪35/mo (about $9–$10)
- 2 cores, 4GB RAM, 45GB NVMe, unlimited traffic, DDoS protection, root access, set up in minutes, Rosh HaAyin / Petah Tikva.
- Break-even at $0.25/GB: **~40 GB sold per month**.
- That is 5 pilot users buying 8 GB each, or 10 users buying 4 GB each.
- Annual billing: ₪28/mo.
- Site: https://empire-il.co.il/en/linux-vps

### Option B — HQserv SX1 VPS: $10/mo
- 1 vCPU, 1GB RAM, 20GB SSD, KVM, unmetered bandwidth — choose 50, 100 or 200 Mbps unmetered.
- Break-even at $0.25/GB: **40 GB sold per month**.
- Next step up: SX2 $30/mo, 2 vCPU, 4GB RAM.
- Site: https://www.hqserv.co.il/vps-hosting

### Option C — Hetzner CPX02 (test rig only, NOT Israeli): €5.49/mo (~$5.88)
- 1 vCPU, 1GB RAM, 20GB NVMe, 20 TB traffic included in EU, €1/TB overage.
- Break-even at $0.25/GB: **~24 GB sold per month**.
- Use this only to test the WireGuard + metering + QR flow for $0, before you pay for Israel. It does NOT give you the Israeli advantage, and it is not the product you will sell.

## What NOT to start with

| Start | Monthly cost | Break-even at $0.25/GB | Why not for entry |
|---|---|---|---|
| HQserv 1 Gbps dedicated unmetered | $110/mo | 440 GB/mo | Great later, 11x the pilot cost |
| HQserv dedicated server | $129/mo | 516 GB/mo | Great later, not entry |
| Empire colocation 1U | ₪350/mo | ~140 GB/mo, plus you must buy/ship hardware | Hardware cost kills low entry |
| FastServ dedicated | $199/mo | 796 GB/mo | Not entry |
| Nigeria site / Starlink / hotspot | ₦6.35M–₦9.7M Day-1 CapEx in the thread | — | A physical business, not a Wi-Fi GB pilot |

## The $0 software stack (pilot)

- Ubuntu 24.04 LTS, WireGuard native — $0.
- `wg show wg0 transfer` every 60 seconds, deduct from the Wi-Fi GB balance only, disable peer at zero — $0, script it.
- Per-user keypair, server-generated, one QR per purchase, revocable per user — $0.
- QR generation (qrencode / Python) — $0.
- Payment in the pilot: manual USDC on Polygon to your wallet, then you send the QR by WhatsApp/email. No portal, no merchant-of-record, no card processor yet. That is the low entry — build the self-serve portal only after the pilot proves people will pay $0.25/GB.
- Logging: metering only, 90 days. No browsing/DNS logs.

Total first-month entry: **~$10 server + $0 software**. No hardware, no site, no licence fee for a site you do not run.

## Speed and how many GB units it can supply

- The server does NOT automatically limit output to what a user paid for. WireGuard will keep forwarding until you stop it. You must enforce the limit yourself: `wg show wg0 transfer` every 60 seconds, deduct from the Wi-Fi GB balance, disable the peer at zero.
- Empire does not publish the EM-1000 external port speed. Its VPS page says unlimited traffic, and its infrastructure is 1/10 Gbps, but the sustained external speed for EM-1000 specifically is not stated — ask Empire, then test with iperf3.
- WireGuard on 2 vCPU is not the bottleneck for a pilot: benchmarks put WireGuard at 600–850 Mbps on a 2-vCPU guest, and ~912 Mbps on a 2-vCPU VPS in one test. A 1 vCPU can route well over 1 Gbps in theory. In practice you are bandwidth-bound, not CPU-bound.
- Volume limit is speed × time, not a GB cap:
  - 50 Mbps sustained = ~16 TB/month = ~16,000 GB units
  - 100 Mbps sustained = ~32 TB/month = ~32,000 GB units
  - 500 Mbps sustained = ~162 TB/month = ~162,000 GB units
  - 1 Gbps sustained = ~324 TB/month = ~324,000 GB units
- Concurrent users: a 2 vCPU / 2–4 GB WireGuard hub is comfortable for 5–40 active peers, and sizing guides list up to 250 clients for 2 vCPU at 1 Gbps. For the pilot, 5–10 users is trivial. The real limit is simultaneous speed: 10 users sharing 100 Mbps get ~10 Mbps each if all stream at once, ~50–100 Mbps each if alone.

1. Rent Empire EM-1000 (₪35/mo) or HQserv SX1 ($10/mo). Ask in writing: VPN transit allowed, port speed, fair-use limit.
2. Install WireGuard, test full tunnel AllowedIPs = 0.0.0.0/0, ::/0, DNS 1.1.1.1 / 8.8.8.8.
3. Sell to 5–10 trusted users, $0.10–$1 test purchases first, then $0.25/GB.
4. Record: real GB sold, real speed per user, real abuse notices, real cost per GB.
5. Upgrade only when you are selling more than the server can handle:
   - >40 GB/mo sold: you are covering the VPS. Stay on it.
   - >200–300 GB/mo sold, or speed complaints: move to HQserv SX2 ($30/mo) or dedicated 200 Mbps ($129/mo).
   - >440 GB/mo sold: move to HQserv 1 Gbps dedicated unmetered ($110/mo) — that is cheaper per GB than the dedicated server, and it is the scale server.
6. Do NOT drop the price to get volume. $0.25/GB is the pilot price. If you cannot sell 40 GB/mo at $0.25, the problem is demand, not price — dropping to $0.10 still needs 100 GB/mo to cover a $10 server, and it trains customers to expect cheap.

## Guardrails for the cheap entry

- "Unlimited traffic" on a VPS is shared / port-limited. Empire EM-1000 and HQserv SX1 are 50–200 Mbps class, not 1 Gbps dedicated. That is fine for 5–10 pilot users, not for 100 users streaming at once.
- Block outbound SMTP (25/465/587), per-user GB caps, suspend on abuse notice. One abuser on a $10 VPS can get the IP blacklisted and end the pilot.
- Keep the Wi-Fi GB balance separate. Do not let a pilot user spend cell-data GB or storage GB-year from the same balance.
- Do not promise 1 Gbps speeds on a $10 VPS. Promise $0.25/GB, a working tunnel, and a QR in minutes.

## Decision for the user

Pick the pilot server:
- A) Empire IL EM-1000, ₪35/mo — cheapest Israeli, 2 cores / 4GB.
- B) HQserv SX1, $10/mo — cheapest USD, 1 core / 1GB, 50–200 Mbps unmetered.
- C) Test first on Hetzner €5.49/mo, then move to Israel — $0 Israeli advantage in the test, lowest cash outlay.
