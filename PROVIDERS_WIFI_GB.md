# Wi-Fi GB Providers — Israeli Server

Focus: Wi-Fi GB is the global advantage. This list is for the Israeli server that runs the WireGuard full-internet tunnel.

Prices below are from live web search on 2026-12-26/27, plus the AI Mode thread claims. They are list prices / starting prices, NOT written quotes for VPN transit. Get a written quote from each before buying — especially: is VPN transit allowed, is the port dedicated or shared, is "unmetered" really unmetered or fair-use / TB-capped, and what is the abuse policy?

## 1. HQserv — best fit on paper for a dedicated unmetered server

- Locations: Tel Aviv, Petah Tikva, Rosh HaAyin. In Israel since 2008.
- Dedicated servers: from $129/mo, 200 Mbps unmetered, 1 Gbps switchport, IPMI, anti-DDoS.
- High-bandwidth dedicated: 1 Gbps unmetered from $110/mo, also 5 / 10 / 40 Gbps, dedicated fiber, not shared. 1 Gbps for a full month is about 324 TB.
- Colocation: 1U from $80/mo, 2U from $140/mo, 4U from $280/mo, 1 Gbps uplink, "unlimited (fair use)" — note: fair use, not a guaranteed unmetered rate. Other pages list 1U from $99/mo with 20 Mbps unmetered, so ask which plan the quote is for.
- Private rack: 12U / 24U / 48U, 100 / 250 / 500 Mbps unmetered, priced on request.
- Contact: sales@hqserv.co.il, +972-76-543-2395
- Site: https://www.hqserv.co.il/dedicated-servers and https://www.hqserv.co.il/colocation

Ask HQserv first: 1 Gbps dedicated unmetered, VPN/WireGuard transit allowed in writing, abuse/DMCA handling, refund/term.

## 2. Empire IL — colocation, Tier III

- Locations: Petah Tikva, Rosh HaAyin, Beit Yehoshua. Tier III, ISO 27001.
- Colocation: 1U ₪350/mo, 2U ₪650/mo, 4U ₪1,100/mo. Includes 10 IPs (1U) / 20 IPs (2U/4U), 1/10 Gbps port, unlimited traffic, DDoS protection, dual power.
- VPS: from ₪35/mo, unlimited traffic. Dedicated server: from ₪450/mo.
- Site: https://empire-il.co.il/en/prices/colocation and https://empire-il.co.il/en/data-center-petah-tikva

Ask Empire IL: is the "unlimited" port dedicated or shared, what is the sustained speed, is VPN transit allowed, and what is the price for a 1 Gbps dedicated unmetered port (not just colocation space)?

## 3. FastServ — near Tel Aviv, watch the TB caps

- Locations: Rosh HaAyin and Rishon LeZion, greater Tel Aviv. Tier III.
- Colocation: 1U $96/mo — 1 Gbps port, but only 10 TB included. 4U $240/mo — 30 TB. Quarter rack $480/mo — 100 TB. Full rack $1,450/mo. These are TB-capped, NOT unmetered, so colocation here does not fit the Wi-Fi GB model unless you buy a dedicated server.
- Dedicated: D-Line 8 $199/mo, 1 Gbps unmetered (FUP), 14 cores, 128 GB RAM, 2x800 GB SSD. Higher lines up to 10 Gbps, 300 TB @ 10 Gbps dedicated.
- VPS: from $43/mo, 100 Mbps unmetered.
- Site: https://www.fastserv.co.il/colocation/ and https://www.fastserv.co.il/

Ask FastServ: dedicated 1 Gbps unmetered (FUP) — what is the fair-use limit in TB/month, is VPN transit allowed, and what happens on abuse notice?

## Fallback — cheaper outside Israel (from the AI Mode thread, NOT verified live)

If Israeli quotes come back higher, or with a no-VPN clause, the thread cited:
- Hetzner, Germany/Finland: €3.79–€39/mo, claimed $0.0001–$0.0002/GB.
- Aruba.it, Italy: from €59/mo.
- ServerKing, Netherlands/Frankfurt: €150/mo.

These are cheaper per GB on paper, but they are NOT Israeli — the "Israeli advantage" claim was specifically about the Israeli port. Only use a fallback if Israel is not actually required for the product, and verify its VPN-transit and abuse terms the same way.

## Quote request — send the same text to all three

> 1U/2U dedicated server or colocation, Tel Aviv area, 1 Gbps dedicated unmetered port.
> Use: WireGuard VPN server, full-internet transit for paying customers, ~5–10 pilot users, then scaling.
> Please confirm in writing: (1) dedicated vs shared port, sustained speed, (2) unmetered, fair-use limit, or TB cap, (3) VPN transit allowed, (4) abuse/DMCA policy and notice process, (5) refund and contract term, (6) extra IPs and price, (7) total monthly price including VAT/fees.

## What NOT to do

- Do not buy on the $0.0003/GB claim alone. That figure is derived from $80–$140/mo unmetered, not a quote.
- Do not take "unlimited" at face value — HQserv colocation says "fair use", FastServ colocation is TB-capped, Empire IL needs a dedicated-port confirmation.
- Do not mix these providers into cell-data or storage pricing. These are Wi-Fi GB transit providers only.
