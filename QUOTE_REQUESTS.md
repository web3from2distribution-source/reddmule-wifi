# Wi-Fi GB — Quote Requests (ready to send)

Prepared 2026-12-27. This is the next step for the pilot: get VPN transit confirmed
in writing before any server is rented. Do not buy on the $0.0003/GB claim alone.

## The pilot, in one paragraph (use it in both emails)

- Product: Wi-Fi GB — full-internet WireGuard tunnel, customers bring their own
  Wi-Fi (cafe / home / office). We sell only the tunnel.
- Price: strictly **40 GB for $10 per user** ($0.25/GB), minimum top-up $10.
  No smaller top-ups. Payment: USDC on Polygon only.
- Pilot size: 5–10 trusted users to start. Upgrade point, from the user's own
  math: **10 users/month = 400 GB sold = $100 revenue**, which is when we
  step up from the ~$10/mo VPS. At 25 users/month (1,000 GB) we move to a
  1 Gbps dedicated server. Speed limit to watch: ~40 users active at once.
- Metering: `wg show wg0 transfer` every 60 seconds, peer disabled at zero,
  re-enabled on top-up. Outbound SMTP blocked, per-user caps, abuse suspension.

## 1. Empire IL — EM-1000 VPS

- To: office@empire-il.co.il
- Also: WhatsApp / phone 03-330-1915 (+972-3-330-1915), https://empire-il.co.il/en/linux-vps
- Plan on their site, confirmed 2026-12-27: EM-1000, ₪35/mo, 2 vCPU, 4 GB RAM,
  45 GB NVMe, unlimited traffic, DDoS protection, root access.
- Subject: Written quote — EM-1000 VPS for WireGuard VPN transit (pilot, 5–10 users)

> Hello,
>
> I am planning a small pilot and would like a written quote for your EM-1000
> VPS (₪35/month, 2 vCPU, 4 GB RAM, 45 GB NVMe).
>
> Use: a WireGuard VPN server (Ubuntu 24.04, UDP 51820) providing full-internet
> transit to paying customers. Customers bring their own Wi-Fi; I sell only
> the tunnel, at 40 GB for $10 per user. Pilot is 5–10 users, growing to
> about 10 users/month (400 GB/month) before we upgrade.
>
> Please confirm in writing:
> 1. Is running a WireGuard VPN for paying customers allowed on EM-1000?
>    Is there any no-VPN / no-resale clause?
> 2. What is the sustained external port speed for EM-1000 (not the
>    datacentre backbone — the speed this VPS actually gets)?
> 3. Is "unlimited traffic" really unmetered, or is there a fair-use limit
>    or TB cap? If there is a cap, what is it, and what happens over it?
> 4. Dedicated or shared port / CPU? Is the 2 vCPU guaranteed or burstable?
> 5. Abuse / DMCA policy: how are notices handled, how much warning before
>    suspension, and is there an abuse contact I should publish?
> 6. Total monthly price including VAT and any fees, contract term, refund
>    policy, and setup time. Is the ₪28/mo annual price still available?
> 7. How many extra IPs can I add, and at what price?
>
> Thank you.

## 2. HQserv — SX1 VPS now, 1 Gbps dedicated later

- To: sales@hqserv.co.il
- Also: +972-76-543-2395, https://www.hqserv.co.il/vps-hosting
- Plans on their site: SX1 $10/mo (1 vCPU, 1 GB RAM, 20 GB SSD, unmetered
  50/100/200 Mbps); 1 Gbps dedicated unmetered from $110/mo.
- Subject: Written quote — SX1 VPS for WireGuard VPN transit, plus 1 Gbps dedicated pricing

> Hello,
>
> I am planning a small pilot and would like a written quote for your SX1 VPS
> ($10/month, 1 vCPU, 1 GB RAM, 20 GB SSD), and pricing for a 1 Gbps
> dedicated unmetered server for later scale.
>
> Use: a WireGuard VPN server (Ubuntu 24.04, UDP 51820) providing full-internet
> transit to paying customers. Customers bring their own Wi-Fi; I sell only
> the tunnel, at 40 GB for $10 per user. Pilot is 5–10 users, growing to
> about 10 users/month (400 GB/month) before we upgrade, and about
> 25 users/month (1,000 GB/month) before we move to 1 Gbps dedicated.
>
> Please confirm in writing:
> 1. Is running a WireGuard VPN for paying customers allowed on SX1, and
>    on the 1 Gbps dedicated server? Is there any no-VPN / no-resale clause?
> 2. SX1: which unmetered speed (50, 100 or 200 Mbps) applies, sustained?
>    1 Gbps dedicated: is the port dedicated, sustained 1 Gbps?
> 3. Is "unmetered" really unmetered, or is there a fair-use limit or
>    TB cap? If there is a cap, what is it, and what happens over it?
> 4. Abuse / DMCA policy: how are notices handled, how much warning before
>    suspension, and is there an abuse contact I should publish?
> 5. Total monthly price for SX1 and for 1 Gbps dedicated, including VAT
>    and any fees, contract term, refund policy, and setup time.
> 6. How many extra IPs can I add, and at what price?
>
> Thank you.

## Compare the replies — fill this in when they answer

| Question | Empire EM-1000 | HQserv SX1 | HQserv 1 Gbps |
|---|---|---|---|
| VPN transit allowed in writing? (Y/N) | | | |
| Sustained port speed | | | |
| Unmetered / fair-use limit / TB cap | | | |
| Dedicated or shared port | | | |
| Total monthly price incl. VAT/fees | | | |
| Contract term / refund | | | |
| Abuse process / warning before suspension | | | |
| Extra IP price | | | |
| Setup time | | | |

## Buy rule

- Buy only if VPN transit is confirmed **in writing** and the speed/cap
  answer is in writing. A "yes" on the phone is not enough — ask them to
  email it.
- If either provider says no to VPN transit, or the cap makes $0.25/GB
  unworkable, do not buy — bring the reply back and pick the fallback
  (the other provider, or Hetzner as a test rig only, not the product).
- Cheapest first: whoever confirms VPN + a usable speed at ~$10/mo wins
  the pilot. The $110/mo 1 Gbps server is for 1,000+ GB/month only.

## Sources

- Empire EM-1000 price/specs and office@empire-il.co.il, phone 03-330-1915:
  empire-il.co.il, checked 2026-12-27.
- HQserv SX1 $10/mo and sales@hqserv.co.il: see PROVIDERS_WIFI_GB.md
  (live search 2026-12-26/27).
- Pilot math: LOW_COST_ENTRY.md — break-even 40 GB/mo, 10 users/mo =
  first upgrade point, 25 users/mo = 1 Gbps dedicated point.
