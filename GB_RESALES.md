# GB Resales — Three Separate Products

User instruction, 2026-12-26: focus on GB resales, and keep Wi-Fi, cell-data, and storage strictly separated in this conversation.

These are three different products. They do not share a price, a cost, a licence, a meter, or a supplier. Do not add their GBs together, do not quote one product's price for another, and do not use one product's wholesale cost to justify another's margin.

All prices below are AI Mode / Arshad-thread claims as reviewed on 2026-12-26/27, NOT independently verified. Get live written quotes before spending or promising any of them.

---

## 1. Wi-Fi GB — transit over Wi-Fi / WireGuard

**What is sold:** Gigabytes of internet transit delivered over Wi-Fi, including full-internet WireGuard passes through the Israeli server.

**Unit:** GB consumed (transit). Once used, it is gone. Not capacity, not time.

**How it is delivered:**
- Cafe-to-WireGuard: user on free cafe/public Wi-Fi buys a pass, scans a WireGuard QR, full tunnel AllowedIPs = 0.0.0.0/0, ::/0.
- Nigeria site hotspot (only if a site is built): Starlink + MikroTik, vouchers.
- DePIN Wi-Fi: local host shares their Wi-Fi, protocol/host split cited as 80% host / 20% protocol + gas.

**Wholesale cost claimed:**
- Israeli server transit: ~$0.0003/GB effective (derived claim from ~$80–$140/month for 1–10 Gbps unmetered; verify with a written quote — dedicated vs shared, 95th-percentile, VPN-transit allowed).
- Nigerian proving-ground Wi-Fi wholesale: ~₦220–₦225/GB cited.

**Retail price claimed:**
- WireGuard: $0.25–$0.50/GB; Nigeria $0.15–$0.25/GB; US/EU $1.00–$2.50/GB; $3–$5/month pass or 20GB for $10–$15 as bundles.
- Nigeria hotspot vouchers: ₦200–₦300 for 24-hour / 2–5GB, ₦1,500/week, ₦5,000/month.

**Metering:** `wg show wg0 transfer` every 60 seconds for WireGuard; captive-portal / RADIUS metering for hotspot Wi-Fi. Disable at zero balance.

**Licensing / legal — Wi-Fi only:**
- Spectrum "license-exempt" (2.4/5/6 GHz) does NOT cover commercial public internet resale.
- Nigeria public Wi-Fi needs an NCC ISP licence (~₦500,000 for 5 years + 5% fee; ₦100M CAC capital if foreign-owned) OR an ISP franchise/partner. Member/facility intranet only is the licence-free route.
- Abuse: block outbound SMTP, per-user caps, AUP. A blacklisted Israeli IP kills this product.

**Do NOT mix with:** cell-data (different carrier rules) or storage (different unit — see §3).

---

## 2. Cell-data GB — mobile data resale (VTU / eSIM)

**What is sold:** Gigabytes of mobile carrier data, delivered as a VTU top-up or an eSIM data plan. The customer uses their phone's cellular connection, not your Wi-Fi and not your WireGuard tunnel (unless they separately buy a Wi-Fi/WireGuard pass on top).

**Unit:** GB consumed (transit over a carrier network). Once used, it is gone.

**How it is delivered:**
- Nigeria VTU: MTN SME / Gifting, Glo Corporate, Airtel — sold through VTU platforms (Swapeki, ClubKonnect, VTpass, MobileVTU, VTUvessel, Vtunaija, WiseSub).
- Global eSIM: wholesale platforms (EchoRoam, eSIM Access, Webbing, Simtex / Voye Global) — QR / top-up delivery.

**Wholesale cost claimed (Dec 2026, verify live):**
- Nigeria VTU: Glo 1GB Corporate ₦335–₦384 ($0.24–$0.28/GB), Glo 10GB ₦1,855–₦2,000 ($0.13–$0.14/GB), MTN 1GB SME ₦554–₦615 ($0.40–$0.44/GB), MTN 20GB Gifting ₦7,457 ($0.27/GB), Airtel 1GB ₦740 ($0.53/GB), Airtel 100GB ₦19,500 ($0.14/GB).
- Global eSIM: EchoRoam $0.23/GB UK, $0.33/GB Vietnam, $0.48/GB US (20GB $9.68); eSIM Access $0.55/GB US (20GB $10.90); Telkor/OmaxTelecom ~$1.04/GB; MegaEsim $1.14/GB.

**Retail price claimed:**
- Nigeria VTU: sell at ₦350+/GB.
- Global eSIM: $0.75/GB US example (20GB for $15).

**Metering:** Carrier / VTU platform / eSIM platform reports usage. Do NOT meter this with `wg show transfer` — WireGuard does not see carrier data unless the user is also tunneled, and then you would double-count.

**Licensing / legal — cell-data only:**
- This is carrier resale, not Wi-Fi resale and not a VPN. It depends on the VTU/eSIM wholesaler's terms and the carrier's rules.
- Israeli mobile data (~$0.02/GB claimed) CANNOT be exported: the thread itself says an Israeli SIM roams at international rates abroad and permanent roaming is banned. Do not build a cell-data product on an Israeli SIM.
- US Lifeline resale needs FCC ETC status via USAC; the alternative is a Lifeline master-agent/distributor or a US MVNO reseller — a separate decision, not part of the Israeli server.

**Do NOT mix with:** Wi-Fi GB (different network, different licence, different meter) or storage (different unit).

---

## 3. Storage GB — Data Bank capacity

**What is sold:** Gigabytes of storage capacity in the Data Bank, held over time. The customer stores files; they do not "use up" storage by browsing.

**Unit:** GB-year (capacity × time). Example claimed: $0.25/GB/year, or $2.50 for 10GB/year. A GB stored for a year is one unit; a GB downloaded is transit, not storage — count it separately if it crosses the WireGuard/Wi-Fi meter.

**How it is delivered:**
- Garage (S3-compatible) on the Israeli server + IPFS (Kubo) for public content. Private files encrypted, user holds key, per-account access, quota = paid GB.

**Wholesale cost claimed:**
- 20TB HDD ~$350–$400 one-time (~$0.018–$0.02/GB one-time), not per GB consumed.
- Transit to upload/download is a separate cost (see §1) — do not bundle it silently into the storage price.

**Retail price claimed:** $0.10–$0.50/GB/year (example $0.25/GB/year).

**Metering:** Storage quota / bytes stored, checked on upload — not `wg show transfer`, not carrier usage. Expiry / renewal is by time, not by bytes downloaded.

**Licensing / legal — storage only:**
- Illegal-content takedown on notice, no public listing by default, encrypted private files. This is a storage liability question, not a telecom licence question.
- Do not promise "unlimited storage" — quota is the paid GB.

**Do NOT mix with:** Wi-Fi or cell-data GB. A customer buying 10GB of storage has NOT bought 10GB of internet, and a customer buying 10GB of internet has NOT bought 10GB of storage.

---

## Precautions — the separation rules

1. **Three ledgers, three balances.** A customer has a Wi-Fi GB balance, a cell-data GB balance, and a storage GB balance. Never one combined "GB balance."
2. **Three prices, three costs.** Never apply the Israeli $0.0003/GB transit cost to cell-data or storage, and never apply VTU/eSIM wholesale prices to Wi-Fi.
3. **Three meters.** WireGuard: `wg show transfer`. Hotspot Wi-Fi: RADIUS / captive portal. Cell-data: carrier/VTU/eSIM platform. Storage: stored bytes + time. No meter measures another product.
4. **Three legal tracks.** Wi-Fi: NCC / ISP licence for public resale. Cell-data: carrier + wholesaler terms, roaming/export limits. Storage: content liability / takedown, privacy.
5. **Three supplier checks.** Israeli colocation quote, VTU/eSIM live wholesale quote, and storage hardware/hosting cost — each verified separately, in writing.
6. **Say which GB in every sentence.** "GB" alone is ambiguous from now on. Use "Wi-Fi GB", "cell-data GB", or "storage GB-year".
7. **No cross-subsidy claim.** Do not claim a margin calculated on one product for another product.

## Open verifications (per product)
- Wi-Fi: Israeli provider written quote; NCC position if Nigeria public Wi-Fi is sold.
- Cell-data: live VTU prices (Nigeria) and live eSIM wholesale quotes (EchoRoam, eSIM Access, Webbing, Simtex); confirm Israeli SIM export limit in writing from a carrier source.
- Storage: Garage/IPFS hosting cost on the chosen server; takedown / encryption design confirmed.
