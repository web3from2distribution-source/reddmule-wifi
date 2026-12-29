# Wi-Fi GB — Focus Track

Focus decision, 2026-12-26: Wi-Fi GB is the primary GB-resale track. Cell-data GB and storage GB-year are parked, not cancelled — they are separate products, kept in GB_RESALES.md, and not to be mixed into Wi-Fi pricing, costs, metering, or licensing.

## Why Wi-Fi GB is the biggest advantage — on paper

All figures below are AI Mode / Arshad-thread claims, NOT verified quotes. The advantage is real only if the Israeli quote verifies.

| Product | Claimed wholesale cost | Claimed retail | Claimed margin per GB |
|---|---|---|---|
| Wi-Fi GB (Israeli WireGuard) | ~$0.0003/GB | $0.25–$0.50/GB | ~$0.25–$0.50, ~99%+ |
| Wi-Fi GB (Nigeria hotspot, wholesale) | ~₦220–₦225/GB (~$0.16/GB) | ₦350+/GB (~$0.25/GB) | ~$0.09/GB, ~35% |
| Cell-data GB (Nigeria VTU) | $0.13–$0.53/GB depending on carrier/plan | ~$0.25–$0.53/GB | Often $0.00–$0.15/GB, thin and volatile |
| Cell-data GB (global eSIM) | $0.23–$1.14/GB | $0.75/GB (US example) | $0.20–$0.27/GB on the best routes, negative on the worst |
| Storage GB-year | ~$0.018–$0.02/GB one-time disk | $0.25/GB/year | High on paper, but slow, annual, and capacity is not consumed — a different business |

Wi-Fi GB wins on three counts:
1. **Lowest unit cost by far** — $0.0003/GB claimed vs $0.13+ for cell-data. That is roughly 400x cheaper per GB than the cheapest VTU route.
2. **You control the pipe** — your own Israeli server, your own WireGuard keys, your own meter. Cell-data depends on a carrier and a VTU/eSIM wholesaler who can change price, revoke a plan, or ban resale.
3. **Full-internet product** — one WireGuard pass covers YouTube, banking, gaming, streaming, every app. That is a stronger sell than a 1GB carrier top-up.

Storage is also cheap per GB, but it is GB-year, not GB consumed — a customer does not re-buy it every week the way they burn transit. It is a bonus / retention product, not the main engine.

## Accessibility — Wi-Fi GB vs cell-data GB

Both are accessible, but not equally, and not to the same people:

- **Wi-Fi GB is universally accessible.** Any customer, anywhere, with any phone or laptop that can install WireGuard and reach any internet connection (cafe Wi-Fi, home Wi-Fi, office Wi-Fi) can buy a pass, scan a QR, and use it. No SIM, no carrier, no eSIM-compatible phone, no country-specific plan needed. That is why it is the global product.
- **Cell-data GB is conditionally accessible.** Nigeria VTU only works for a customer with a Nigerian MTN / Glo / Airtel SIM, in Nigeria, on that carrier's plan. Global eSIM only works on an eSIM-capable phone, in a country/plan the wholesaler covers. An Israeli SIM cannot be exported — it roams at international rates abroad and permanent roaming is banned, per the thread itself.
- **Do not confuse underlying access with the product.** A WireGuard tunnel can technically run over a cellular connection as its underlying transport, but then the customer is paying their carrier for the underlying cell-data GB *and* paying you for the Wi-Fi GB transit through the tunnel. That is double-counting, not a combined product. Keep the two balances separate.

Conclusion: Wi-Fi GB is the accessible one for a worldwide sale. Cell-data GB is accessible only in slices, by country, carrier, and device.

These are the checks that decide whether the advantage is real:

1. **The $0.0003/GB figure is derived, not a quote.** It comes from ~$80–$140/month for 1–10 Gbps unmetered. Get 2–3 written quotes: dedicated vs shared port, 95th-percentile billing, VPN-transit allowed, abuse/DMCA policy, refund, term.
2. **"Unmetered" means port-speed limited, not infinite.** At 1 Gbps, ~324 TB/month maximum. At $0.25/GB that is a lot of headroom, but a shared port or a 95th-percentile cap changes the math.
3. **Abuse will get the IP blacklisted / the server terminated.** Full internet with no AUP is not viable. Block outbound SMTP (25/465/587), per-user GB caps, rate-limit new peers, suspend on provider abuse notice, publish an abuse contact.
4. **Nigeria public Wi-Fi is a different legal track.** Spectrum licence-exempt does not cover commercial resale. Public Wi-Fi in Nigeria needs an NCC ISP licence or an ISP franchise/partner. The Cafe-to-WireGuard product (user already on cafe Wi-Fi, buying a tunnel) is not the same as selling public Wi-Fi in Nigeria — keep them separate.
5. **DePIN Wi-Fi host share eats the margin.** If a local host takes 80%, your $0.25/GB becomes ~$0.05/GB to you. The Israeli-server WireGuard route keeps the full margin; the DePIN hotspot route does not.

## Wi-Fi GB product, as focused

- **Sell:** Wi-Fi GB transit via WireGuard, full tunnel AllowedIPs = 0.0.0.0/0, ::/0, DNS 1.1.1.1 / 8.8.8.8.
- **Price (pilot, claimed):** $0.25/GB flat worldwide, pay-as-you-go. Bundles later: 20GB for $10–$15, $3–$5/month pass.
- **Meter:** `wg show wg0 transfer` every 60 seconds, deduct from the Wi-Fi GB balance only, disable peer at zero, re-enable on top-up.
- **Keys:** per-user keypair, server-generated, one config + QR per purchase, revocable per user. No shared key.
- **Logging:** metering only — bytes per user, timestamps, payment record. No browsing history, no DNS logs, no traffic content. Retain metering 90 days.
- **Payment:** USDC on Polygon first (matches the Chinese Checkers stack), fiat via merchant-of-record later. Blockchain for payment + GB credits only; metering stays off-chain.
- **Launch:** closed pilot, 5–10 trusted users, $0.10–$1 test purchases, Israeli server only, no public marketing until the full flow is tested: pay, QR, connect, use Wi-Fi GB, hit zero, top up, revoke a key.

## Next steps — Wi-Fi GB only

1. Get 2–3 written Israeli provider quotes (Ruling 4 in DECISIONS.md).
2. Confirm the AUP / abuse rules (Ruling 5) and the metering daemon design (Ruling 14).
3. Decide the pilot price: $0.25/GB flat (Ruling 7, option A).
4. Run the closed pilot (Ruling 22, option A) and record real cost per Wi-Fi GB, real speed, and real abuse notices.
5. Only then decide whether cell-data GB or storage GB-year are worth adding — as separate products, with separate prices.

## Parked, not mixed in
- Cell-data GB: VTU/eSIM — see GB_RESALES.md §2.
- Storage GB-year: Data Bank — see GB_RESALES.md §3.
