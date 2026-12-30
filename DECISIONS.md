# WireGuard / Data Bank — Decisions to be made (Rulings)

**Project name: Kuok Server** (picked 2026-12-27; see the name ruling at the end of this file)
Working name until then: Wi-Fi GB — 40 GB for $12, USDC on Polygon, WireGuard full tunnel via Contabo.

Source: Arshad's email (web3from2distribution@gmail.com, 10:14 PM, 2026-12-26) and the Google AI Mode conversation it shared.
Important correction from the link review (2026-12-27, 06:46–06:50 UTC): the three share links are NOT three separate documents. They are the same single AI Mode conversation, "Nigerian labor laws", ~50 turns, with different in-conversation anchors. So there is one research thread, not three.

That thread covers, in order: Nigerian labour law; cost of living / $15/week; energy/manufacturing; an open-source solar proving ground in Nigeria; staffing/security/community; Data Bank / Wi-Fi / licensing; global DePIN / Data Bank; Israeli wholesale core; pricing/profit math; legal/entity; a free $0 stack and scripts; VTU/eSIM resale; and the Cafe-to-WireGuard model.

All prices, rates and legal claims in that thread are AI Mode claims as shown, NOT independently verified. Several are estimates. Verify each money/legal claim before spending or promising it to customers.

How to use this list: for each Ruling, pick ONE choice (A, B or C). A ruling is final for the build until the user changes it in writing. "My recommendation" is the simple, secure, lowest-cost option — it is not a ruling until the user picks it.

---

## Blockers — decide these first

### Ruling 1 — What exactly are we selling?
- A) Cafe-to-WireGuard only: full-internet WireGuard passes through the Israeli server, Data Bank included as a bonus. No Nigeria site yet.
- B) Nigeria proving-ground + Wi-Fi first: solar site, on-site hotspot, $20/year membership, Data Bank on site. WireGuard later.
- C) Both together from day one: Nigeria site + Israeli WireGuard + Data Bank, one brand.
- My recommendation: A. Simplest, cheapest, no land/security/staffing. B/C add a whole physical operation.
- Ruling: **A — Cafe-to-WireGuard only, picked 2026-12-27**

### Ruling 2 — Who is the customer, and where?
- A) Anyone worldwide on cafe/public Wi-Fi who wants a cheap full-internet pass.
- B) Nigeria only: proving-ground members, local Wi-Fi buyers, community users.
- C) Nigeria first, global WireGuard second (staged).
- My recommendation: A for the WireGuard product; B only if we actually build the Nigeria site. Do not promise global service until the server is tested from those countries.
- Ruling: **A — Anyone worldwide on cafe/public Wi-Fi, picked 2026-12-27**

### Ruling 3 — Legal entity and jurisdiction
- A) US entity only (e.g. LLC), operating the software/Data Bank; Israeli colocation as a vendor, Nigeria as a separate local partner/entity if/when built.
- B) Non-US entity (Panama / BVI / Cayman / UAE, per the thread's price ranges $1,500–$10,000+) — needs tax advice for a US resident (CFC/GILTI rules were flagged in the thread).
- C) No entity yet: personal pilot, friends-and-family only, no public sales until an entity exists.
- My recommendation: C for the pilot, then A before any public sale. Do not sell to the public as an individual with no terms, no tax handling, and no liability separation.
- Ruling: **C — No entity yet: personal pilot, friends-and-family only, no public sales until an entity exists, picked 2026-12-27 (corrected from A — user clarified "i mean C for ruling 3")**

### Ruling 4 — Israeli provider — verify before you buy
The thread claims ~$80–$140/month for 1–10 Gbps unmetered in Tel Aviv / Petah Tikva / Rosh HaAyin, ~$0.0003/GB effective, vs AWS ~$80–$90/TB egress. That $0.0003/GB figure is a derived claim, not a quote.
- A) Get 2–3 written quotes (dedicated vs shared port, 95th-percentile billing, abuse/DMCA policy, refund, contract term) and pick the cheapest dedicated unmetered 1 Gbps that allows VPN transit.
- B) Take the thread's cheapest named option sight unseen.
- C) Start even cheaper elsewhere first (e.g. Hetzner Germany/Finland, cited $0.0001–$0.0002/GB) and move to Israel only if Israel is actually required.
- My recommendation: A, and treat C as the fallback if Israel quotes come back higher or with a no-VPN clause. "Unmetered" means port-speed limited, not infinite.
- Ruling: **A — Get written quotes, picked 2026-12-27. Plain server quotes only, no VPN questions, submitted 2026-12-27 as Arshad Khalil Redd, web3from2distribution@gmail.com: Empire IL EM-1000 (confirmed "message sent successfully") and HQserv SX1 + 1 Gbps dedicated (confirmed "Thanks Arshad Khalil Redd. Your message has been sent."). No order, nothing paid, no reference numbers. Replies pending to web3from2distribution@gmail.com.**

### Ruling 5 — What the server is allowed to do (abuse / legality)
- A) Full internet, no content filtering, but with an Acceptable Use Policy, abuse reporting, per-user caps, and blocking of spam ports / known abuse (SMTP out, etc.).
- B) Full internet, no restrictions at all.
- C) Split tunnel only: Data Bank + a small allow-list, no full internet.
- My recommendation: A. B will get the IP blacklisted and the provider will terminate you. C kills the main selling point (full internet).
- Ruling: **A — Full internet, no content filtering, but with an Acceptable Use Policy, abuse reporting, per-user caps, and blocking of spam ports / known abuse, picked 2026-12-27**

---

## Product and pricing

### Ruling 6 — Routing mode
- A) Full tunnel: AllowedIPs = 0.0.0.0/0, ::/0 — 100% of device traffic through Israel. DNS 1.1.1.1 / 8.8.8.8.
- B) Split tunnel: only Data Bank (10.13.13.0/24) + on-chain apps through the tunnel, rest direct.
- C) User chooses per pass (full or split).
- My recommendation: A as the default product, with B as a cheaper/lower-risk option later. C adds support confusion.
- Ruling: **A — Full tunnel: AllowedIPs = 0.0.0.0/0, ::/0 — 100% of device traffic through Israel, picked 2026-12-27**

### Ruling 7 — Pricing (GB)
Thread claims: sell $0.25–$0.50/GB; Nigeria $0.15–$0.25/GB; US/EU $1.00–$2.50/GB; Data Bank storage $0.10–$0.50/GB/year. Cost claimed $0.0003/GB transit + ~$0.005/GB L2 gas.
- A) One flat price worldwide: $0.25/GB, pay-as-you-go.
- B) Regional pricing: Nigeria $0.15–$0.25/GB, US/EU $1.00–$2.50/GB, Asia $0.05–$0.15/GB.
- C) Bundles only: e.g. 20GB for $10–$15, $3–$5/month pass, no per-GB sale.
- My recommendation: A for the pilot (simple to meter and explain), then B if regional costs/abuse differ. Verify the $0.0003/GB cost first — if the real cost is higher, $0.25/GB still leaves margin, but the "98% margin" claim should not be quoted to customers.
- Ruling: **A — One flat price worldwide: $0.25/GB, pay-as-you-go, picked 2026-12-27, SUPERSEDED 2026-12-27: price is now $12 for 40 GB standard = $0.30/GB, worker code gives $12 for 44 GB = $0.27/GB, minimum purchase $12. Confirmed by the user 2026-12-27. Operator pays for the extra 4 GB, worker keeps full 15% commission ($1.80 on a $12 sale). Small packages added 2026-12-27, to be remembered: $3 for 10 GB, $6 for 20 GB, $12 for 40 GB standard, $12 for 44 GB worker-code — so 100 new people do not all get 40 GB at once on day one, they start small and top up.**

### Ruling 8 — Membership / Data Bank storage pricing
- A) No membership: pay per GB only; Data Bank storage $0.25/GB/year.
- B) $20/year Builder/Explorer membership (as in the thread) + pay per GB.
- C) Membership includes a GB allowance, then pay per GB over it.
- My recommendation: A for the WireGuard pilot. B/C only make sense with the Nigeria proving ground, where membership buys site access.
- Ruling: **A — No membership: pay per GB only; Data Bank storage $0.25/GB/year, picked 2026-12-27**

### Ruling 9 — Payment rails
- A) Crypto only: USDC on Polygon (or Base/Arbitrum) — matches the Chinese Checkers stack, low fees, no card processor.
- B) Fiat only: card via a merchant-of-record (Lemon Squeezy / Paddle / Stripe Tax) — handles sales/telecom tax, refunds, chargebacks.
- C) Both: crypto for GB credits, fiat via merchant-of-record for everyone else.
- My recommendation: C, but launch with A first if fiat onboarding is slow. Do NOT take card numbers yourself, and do NOT hold customer fiat without a processor.
- Ruling: **A — Crypto only: USDC on Polygon, picked 2026-12-27**

### Ruling 10 — Where blockchain helps, and where it does not
- A) Blockchain for payment + GB credits only: pay USDC, get an on-chain credit / NFT pass, server checks it. Metering and WireGuard stay off-chain.
- B) Blockchain for everything: credits, metering, storage proofs, payouts on-chain.
- C) No blockchain in v1: off-chain ledger in the portal database, crypto payment converted to credits on receipt.
- My recommendation: A. B is expensive, slow and complex for metering every 60 seconds. C is simplest and cheapest — use it if on-chain credits delay launch. Blockchain helps for payment, audit trail and host payouts; it does not help for real-time GB metering.
- Ruling: **C — No blockchain in v1: off-chain ledger in the portal database, crypto payment converted to credits on receipt, picked 2026-12-27. User: "okay C for now". v2 will be A+C dual ledger — on-chain as source of truth, off-chain as fast copy for metering, keep both up.**

---

## Security and privacy

### Ruling 11 — Keys and identity
- A) Per-user WireGuard keypair, generated server-side, one config + QR per purchase, revocable per user.
- B) One shared key for all users.
- C) User generates their own keypair and submits the public key.
- My recommendation: A. B cannot revoke one abuser without breaking everyone. C is secure but too hard for cafe users.
- Ruling: **A — Per-user WireGuard keypair, generated server-side, one config + QR per purchase, revocable per user, picked 2026-12-27**

### Ruling 12 — Logging
- A) Metering only: bytes per user (wg show transfer), timestamps, payment record. No browsing history, no DNS logs, no traffic content. Retain metering 90 days.
- B) No logs at all, including no metering — then GB enforcement cannot work.
- C) Full logs for abuse investigation.
- My recommendation: A. It is the only option that both enforces GB balance and keeps the privacy promise honest.
- Ruling: **A — Metering only: bytes per user, timestamps, payment record. No browsing history, no DNS logs, no traffic content. Retain metering 90 days, picked 2026-12-27**

### Ruling 13 — Server hardening (non-negotiable, no choice needed — confirm it)
Ubuntu 24.04 LTS, automatic security updates, SSH key-only (no password, no root login), firewall (only 51820/UDP + portal port open), fail2ban, separate operator/owner keys, secrets in a vault not in code, daily encrypted backups off-server, WireGuard in Docker or native — pick one and document it. If any of this is skipped, say so in writing.
- Confirmed: ___

### Ruling 14 — GB metering and enforcement
- A) Daemon polls `wg show wg0 transfer` every 60 seconds, deducts from balance, disables the peer at zero, re-enables on top-up.
- B) Daily batch metering.
- C) Honour system / unlimited until abuse is noticed.
- My recommendation: A, as in the thread. B lets a user burn far past their balance in a day. C is not a business.
- Ruling: **A — Daemon polls `wg show wg0 transfer` every 60 seconds, deducts from balance, disables the peer at zero, re-enables on top-up, picked 2026-12-27, with a user modification: stop just before the balance hits 0, at 0.1 GB remaining — a 0.1 GB buffer, so the peer is cut off before it can overrun past zero between polls.**

### Ruling 15 — Abuse, spam and takedowns
- A) Block outbound SMTP (25/465/587) by default, rate-limit new peers, per-user GB caps, suspend on provider abuse notice, publish an abuse contact.
- B) No blocks, respond to complaints after the fact.
- My recommendation: A. This is what keeps the Israeli provider from terminating the server.
- Ruling: **A — Block outbound SMTP (25/465/587) by default, rate-limit new peers, per-user GB caps, suspend on provider abuse notice, publish an abuse contact, picked 2026-12-27, with a user modification: everyone on a 100 GB per week limit. No cool down — the 100 GB/week limit is enough, corrected 2026-12-27. Earlier versions (200 GB/14 days, block-and-create-new-account, 7-day cooldown) are all superseded by this.**
- Note 2026-12-29 (audit G2, CONFIRMED): the contracts implement the 100 GB/week limit as PER-CHANNEL — 100 GB minted per wallet per week AND 100 GB received via transfer per wallet per week, 200 GB total max, enforced by two separate on-chain trackers (`weeklyMinted`, `weeklyReceived` transfers-in only). See AUDIT.md §11. **G2 picked A by the user on 2026-12-29 — per-channel, confirmed.**

---

## Data Bank (storage)

### Ruling 16 — Storage backend
- A) Garage (S3-compatible) on the same Israeli server + IPFS (Kubo) for public content.
- B) IPFS only.
- C) S3-compatible only (Garage / SeaweedFS / MinIO), no IPFS.
- My recommendation: A, as in the thread — Garage for private/user files, IPFS for public/shared. Keep it simple: one backend first if A delays launch.
- Ruling: ___

### Ruling 17 — Data Bank rules
- A) Encrypted user files, user holds the key / access is per-account, no public listing, illegal-content takedown on notice, storage quota = paid GB.
- B) Public IPFS by default, anyone can fetch anything.
- My recommendation: A. B creates liability for other people's uploads.
- Ruling: ___

---

## Nigeria site — only if Ruling 1 = B or C

### Ruling 18 — Nigeria site scope
- A) No Nigeria site in v1 (defer).
- B) Phase 1 only: panel/charge-controller/inverter/battery assembly + solar charging (phones ₦100–₦300, laptops ₦500–₦1,000+), as in the thread.
- C) Full phased plan: assembly, then thermal/cooling R&D, then drones/humanoids/space-tech proving ground.
- My recommendation: A for now; B only with a local partner, a written community MOU, and the Day-1 CapEx (₦6.35M–₦9.7M in the thread) actually funded.
- Ruling: ___

### Ruling 19 — Nigeria employment (if a site is built)
Thread law summary (verify with a Nigerian lawyer): minimum wage ₦70,000/month (2024 amendment), written particulars within 3 months, 8-hour days / up to 40 hours, 6+ days annual leave after 12 months, 12 days sick leave/year, 12 weeks maternity, notice 1 day / 1 week / 2 weeks / 1 month by tenure, pension 8% employee / 10% employer, group life insurance at least 3× annual emoluments, NDPA, NHIA.
- A) Direct employees, at/above minimum wage, with pension, insurance and written contracts.
- B) Contractors / community bounties only (e.g. ₦10,000–₦25,000 per task in the thread), no employees.
- C) Mix: small Core Crew (3–5 staff, thread range ₦120,000–₦180,000/month) + task bounties.
- My recommendation: C if a site is built, with A-level contracts for the Core Crew. Do not hire in Nigeria on a handshake.
- Ruling: ___

### Ruling 20 — Nigeria Wi-Fi licensing (if public Wi-Fi is sold there)
Thread claim: "license-exempt" covers spectrum only, not commercial public resale. Public Wi-Fi needs an NCC ISP licence (~₦500,000 for 5 years + 5% fee; ₦100M CAC capital if foreign-owned) or an ISP franchise/partner.
- A) Do not sell public Wi-Fi in Nigeria — member/facility intranet only, or partner/franchise with a licensed ISP.
- B) Apply for the ISP licence.
- C) Sell Wi-Fi anyway and sort licensing later.
- My recommendation: A. C is the illegitimate option. B only if Nigeria Wi-Fi becomes a real revenue line.
- Ruling: ___

### Ruling 21 — Nigeria security
Thread ranges: unarmed guard ₦40,000–₦100,000/month, armed MOPOL ₦40,000–₦150,000/day, monthly MOPOL detail ~₦250,000–₦450,000/month, via NPF POSSAP or NSCDC-accredited firms.
- A) Community-first: local hiring, free/half-price charging, Baale/CDA engagement, unarmed guard only.
- B) A + armed MOPOL detail for events / high-risk days.
- C) Armed security as standard.
- My recommendation: A, with B as an event-only exception. Decide this with the local partner, not from abroad.
- Ruling: ___

---

## Launch

## Wi-Fi only — storage parked, 2026-12-27
User: "We dont care about storage with this app, its wifi provider only 0.25$ a gig". So this app is Wi-Fi GB only, $0.25/GB. Data Bank storage (Rulings 16, 17, and the storage part of Ruling 8) is parked, not in this app — separate bonus later, not to be built here. Rulings 18–21 (Nigeria site) are also not applicable, Ruling 1 = A.

### Ruling 22 — Launch scope
- A) Closed pilot: 5–10 trusted users, $0.10–$1 test purchases, Israeli server only, no public marketing.
- B) Public launch immediately.
- My recommendation: A. Test the full flow — pay, QR, connect, use GBs, hit zero, top up — before anyone else's money is involved.
- Ruling: **B — Public launch immediately, picked 2026-12-27, clarified 2026-12-27: after testing in the field, public use will start and sales will enable LLC registry — no sales, no need to register. Sequence: field test first (pilot, Ruling 3 = C), then public launch, then LLC registered once sales start / sales fund it. This resolves the conflict with Ruling 3 = C.**

### Ruling 23 — What "done" means before public sale
All of these, or list the exceptions in writing: (1) provider quote in writing, (2) entity + terms + privacy + AUP published, (3) payment tested end-to-end, (4) metering tested (including zero-balance cutoff), (5) key revocation tested, (6) backup/restore tested, (7) support channel live.
- Confirmed / exceptions: ___

### Ruling 24 — Support
- A) Email + in-portal ticket only, with the same checklist style as Chinese Checkers support: wallet/account, time, what happened.
- B) Phone/WhatsApp support.
- My recommendation: A for the pilot. B only when volume justifies it.
- Ruling: **A+B — Email + in-portal ticket only, with wallet/time/what-happened checklist, AND phone/WhatsApp support, picked 2026-12-27**

---

## Commission, admission codes, and tracking — added 2026-12-27 (Rulings 25–31)

Source: the user's commission design, full detail in `COMMISSION_TRACKING.md`. These rulings were added to this existing list at the user's request on 2026-12-27. The same C1–C7 rulings also appear as Part E in `PORTAL_AND_ADMIN_RULINGS.md` — pick them in one place, and the other copy is updated to match.

Key specifics already decided in the commission design (do not re-decide here unless the user says so):
- No promo / discount codes in v1. A 50%-off code is rejected — it doubles break-even to 80 GB/month and can be farmed, shared, and used on self-purchases.
- Admission code, not promo code: sign-up / buy cannot move forward without a code, and that code gives credit to exactly one administrator / worker. The owner's code is pre-filled on the main website as the trust piece; workers have their own codes.
- Code is locked to a customer at sign-up forever — no poaching, no switching codes later.
- Every sale is attributed to exactly one code, in an append-only commission ledger (sale ID / Polygon tx hash, customer wallet + email, code, worker, GB bought, amount paid, commission earned / net, status pending → vested → paid / clawed back / capped, vesting date, cap check, payout date + tx hash).
- No commission on refunded sales, no commission on self-referral (customer wallet/email matches the worker's), no commission if the customer never used GB.

### Ruling 25 — Commission base (was C1)
- A) 15% of revenue per verified sale — $10 sale = $1.50 commission (recommended).
- B) 15% of profit per sale. At 1 user profit is $0, so commission is $0 — the worker who brought the first customer gets nothing, and profit changes every month.
- C) Flat $1.50 per 40 GB sale (same as A at $10, but does not scale if the price ever changes).
- My recommendation: A.
- Ruling: **A — 15% of revenue per verified sale, picked 2026-12-28. At $12, $1.80 per sale; worker-code sale operator keeps $9.00 after $1.20 extra-GB cost, standard sale operator keeps $10.20.**
- A) Per worker, per month: commission cannot exceed 25% of the attributable profit from that worker's sales. Attributable profit = revenue from their customers − their share of server cost (allocated by GB) − bonus GB they gave away, at retail. Unpaid commission above the cap is forfeited, not carried forward, and the admin log says why (recommended).
- B) Global pool: total commission to all workers cannot exceed 25% of total profit that month.
- C) No cap — 15% is the only limit.
- My recommendation: A. At 15% of revenue the cap is a safety net workers will not normally hit — e.g. 10 users, $100 revenue, ~$96 attributable profit, 25% cap $24, commission $15, paid in full.
- Ruling: **C — No cap, picked 2026-12-28. 15% of revenue is the only limit; no 25% attributable-profit cap per worker per month.**

### Ruling 27 — Admission code vs promo code (was C3)
- A) Admission code only, no discount codes at all (recommended).
- B) Admission code + a small discount code (e.g. 10% off) for workers.
- C) Promo codes allowed, including 50% off.
- My recommendation: A.
- **Clarified 2026-12-27 by the user: worker code IS a promo code, one in the same. Buyers should be able to just pay the regular price without a worker, and get extra GB by having a 5-digit worker code that will be listed next to the account showing which worker gave them the promo. So: 5-digit worker/promo code, entered at buy, code is listed next to the account, showing which worker gave them the promo. No worker / no code = regular price, $12 for 40 GB. With a worker's 5-digit code = $12 for 44 GB, permanent price for that account, commission counted to that worker. And added 2026-12-27: a 10% increase in GB for every package when they use a promo code — $3 for 10 GB becomes 11 GB, $6 for 20 GB becomes 22 GB, $12 for 40 GB becomes 44 GB.**
- Ruling: **B — Admission code + a small discount, picked 2026-12-28. The "discount" is +10% GB, not a price cut: 5-digit worker/promo code, listed next to the account, $3/11 GB, $6/22 GB, $12/44 GB, permanent price for that account. No 50% off.**

### Ruling 28 — How long does a worker earn on a customer? (was C4)
- A) First purchase + next 2 top-ups, or 90 days, whichever comes first — then the customer becomes the operator's (recommended).
- B) Forever, on every top-up that customer ever makes.
- C) First purchase only.
- My recommendation: A.
- Ruling: **B — Forever, on every top-up that customer ever makes, picked 2026-12-28. Code locked to that account forever, commission counted easily per account.**

### Ruling 29 — Worker bonus to the customer (was C5)
- A) 4 GB bonus (10%) on first purchase only, funded from the worker's commission: worker code pays $10, customer gets 44 GB, $1 of the worker's $1.50 commission pays for the bonus, worker nets $0.50 (recommended).
- B) No bonus — worker code gives the same 40 GB, worker's incentive is human help only (setup, WireGuard install, walking through the Cash App → BTC → MetaMask → USDC guide).
- C) Bigger bonus, e.g. 8 GB (20%), funded from the worker's commission — worker net goes to $0 or negative, do not pick this without changing the commission rate.
- D) **4 GB bonus every time the worker's code is used: $12 gets 44 GB, every purchase, not just the first. Corrected 2026-12-27 by the user: "a workers code gets you 44 for 10$ everytime you use it" — price updated to $12 on 2026-12-27, so $12 for 44 GB = $0.27/GB, standard is $12 for 40 GB = $0.30/GB. And clarified 2026-12-27: it will be that account's permanent price from the first time it is used — $12 for 44 GB locked in for that account forever, first use locks it — and then the commission from that account will be counted easily, because the code is locked to that account forever. And corrected 2026-12-27: the operator will pay for the extra GB, not the worker — worker keeps the full 15% commission per sale ($1.80 on a $12 sale), operator funds the extra 4 GB.**
- My recommendation: A. This is how a worker's code beats the owner's pre-filled code without a discount: a real extra, capped, first purchase only, not stackable, and paid for by the worker, not by the operator's $10.
- Ruling: **D — 4 GB bonus every time the worker's code is used, operator pays, picked 2026-12-28. $12 gets 44 GB every purchase, permanent price for that account, worker keeps full $1.80 commission, operator funds the extra 4 GB ($1.20).**
- A) Commission vests 7 days after payment, only if GB was used (>0 GB) and no refund; paid monthly in USDC on Polygon, minimum $10 payout (rolls forward below that) (recommended).
- B) Commission vests immediately on payment, paid weekly.
- C) Commission vests 30 days after payment.
- My recommendation: A. Fake accounts that never use GB earn $0; refunded sales are clawed back from pending balance before payout.
- Ruling: **B — Commission vests immediately on payment, paid weekly, picked 2026-12-28. Note: with immediate vesting, refunded / unused-GB sales still need clawback before payout — see Ruling 30 note in COMMISSION_TRACKING.md.**

### Ruling 31 — Who is a commission worker? (was C7)
- A) Invite-only, admin creates the code and the worker account. No public sign-up to become a worker (recommended).
- B) Anyone can apply in the portal, admin approves.
- C) Anyone can generate a code themselves.
- My recommendation: A. C is how codes flood and attribution breaks.
- Ruling: **A — Invite-only, admin creates the code and the worker account, picked 2026-12-28.**

### Commission admin levers (from Part C of PORTAL_AND_ADMIN_RULINGS.md — added with these rulings)
- Create / freeze / unfreeze a worker code, instantly, with a reason, logged.
- Commission ledger in the admin panel: all workers, all codes, all sales, commission earned / vested / paid, cap remaining per worker, abuse flags, export as CSV.
- Worker view (read-only, own data only): their code, their customer count, their sales, their commission earned / vested / paid, their cap. No other workers, no other customers, no operator revenue.
- No payout while a worker is frozen, or while a sale is under abuse review.

---

## Project name — to be chosen

Yes, this project needs a name. It has been called "Wi-Fi GB", "WireGuard / Data Bank", and "Cafe-to-WireGuard" so far — those are descriptions, not a brand. The name goes on the portal, the admin panel, the admission codes, and the payment guide, so pick it before public launch. Options offered to the user on 2026-12-27:
- A) **TunnelGB** — what it is: a tunnel, sold by the GB.
- B) **GBPass** — a pass, sold by the GB.
- C) **CafeTunnel** — from the Cafe-to-WireGuard model: buy a pass on cafe Wi-Fi, tunnel out.
- D) **WiFiGB** — plain, descriptive, matches the files so far.
- E) The user's own name (write it in).
- Project name ruling: **TunnelGB, picked 2026-12-27, SUPERSEDED 2026-12-27: user then proposed Wifi-Mogul, Traklik, Doomsday-Wifi, then naming after the most honest Catholic priest (St John of Kanty / John Cantius) and then the oldest billionaire of today (Robert Kuok, 103, $12.1B). User's latest name: Kuok Wallet, 2026-12-27, then corrected to Kuok Server, 2026-12-27. Final name: Kuok Server.**
- **Ruling 32 — Blockchain scope (added 2026-12-27, was B1):** A) v1 payment only, off-chain ledger/metering — **RULED: A, 2026-12-27. User: "v1 is safe. no need to exaggerate."** No on-chain GB credits, no escrow, no metering proofs in v1. B) v2 on-chain GB credits + automatic commission splits + wallet sign-in, after the pilot proves people pay $10 for 40 GB. C) Blockchain for everything from day one. v2/v3 remain future options only, not to be built now.

## Portal — no login, pay and play — added 2026-12-27 (Rulings 33–35)

These were decided by the user on 2026-12-27, after the portal was first built with sign-in. The portal is being edited to match them. The 40-users-bundled-as-1-device idea was dropped the same day ("nothing, forget it, theres no hiding it") — no bundling, no hiding from the provider.

### Ruling 33 — Portal login (was P1)
- A) No login required, just pay, and play (recommended by the user).
- B) Sign-in first with email/password, then pay.
- C) Sign-in first with wallet only.
- My recommendation: A, as the user ruled — simplest for cafe users, no password to lose or recover.
- Ruling: **A — No login required, just pay, and play, picked 2026-12-27**

### Ruling 34 — How GB credits are tracked
- A) Credits tracked by their MetaMask wallet address — the wallet is the identity, no email/password account (recommended by the user).
- B) Credits tracked by an email account, wallet is only for payment.
- C) Credits tracked by a device ID / IMEI.
- My recommendation: A. Same wallet, same balance, same QR next time. No sign-in to remember, no account recovery.
- Ruling: **A — Credits tracked by their MetaMask wallet address, picked 2026-12-27**

### Ruling 35 — Device credentials / IMEI
- A) No IMEI, no device serial, no device credentials collected or required — not needed (recommended by the user).
- B) User types in their IMEI / device number manually.
- C) App auto-grabs IMEI / device credentials.
- My recommendation: A. Browsers cannot see IMEI anyway, iOS never allows it, Android requires carrier permission and Play Store will reject it, and asking for IMEI scares users. Wallet address is enough to track credits, balance, and QR.
- Ruling: **A — No IMEI / device credentials needed, picked 2026-12-27**

Trade-offs recorded with Rulings 33–35: no password recovery — if the user loses their wallet, they lose their GB; support goes by wallet address + Polygon transaction hash. Abuse is banned by wallet / peer, not by account, so a banned user can make a new wallet — admission code and 1-peer-per-wallet matter more in this version.

### Ruling 36 — Provider portability — built ready to transfer providers at any time
- A) Provider-portable by design: standard Ubuntu 24.04, native WireGuard, no provider-specific API / service / proprietary panel, server setup as a repeatable script, all users / peers / GB balances / payments in an exportable ledger, endpoint via a domain name not a hard-coded IP, so a move is: spin up a new VPS anywhere, run the same setup script, restore the ledger, point the domain at the new IP, re-issue configs (recommended by the user).
- B) Provider-specific: use Empire / HQserv / Vultr proprietary tools and panels, hard-code the provider IP in configs.
- C) Single provider only, rebuild from scratch if it fails.
- My recommendation: A. B/C lock you to one host — if they suspend you, raise prices, or cap traffic, you lose the whole pilot while you rebuild.
- Ruling: **A — Built ready to transfer providers at any time, picked 2026-12-27**

Portability notes for Ruling 36: never hard-code the Israeli server IP in the portal, control panel, or customer QRs — use a domain (e.g. vpn.<project>.com) pointing at the current server IP. Keep the WireGuard setup, metering daemon, and ledger restore in one script/repo, separate from any provider. Keep daily encrypted backups of the ledger off-server, so a move does not lose GB balances. Moving still changes the endpoint IP, so customers will need a fresh QR / config after a move — tell them that in advance, and make re-issue one tap in the portal by wallet address.

## Loopholes — can it be faked? — added 2026-12-27 (Rulings 37–44)

Scan done 2026-12-27 at the user's request: "can it be faked, scan for loopholes". Short answer: **yes, several parts can be faked in v1 as built, because v1 is off-chain and trust-based.** The contract-gated v2 design closes most of these, but v1 needs the fixes below. None of these rulings have been picked yet — pick them before public sale, and implement the picks in both apps.

### Ruling 37 — Fake payment / fake transaction hash
Loophole: a customer pastes a fake or someone else's Polygon transaction hash, or a hash for a different amount / token, and claims 40 GB. In v1 the admin / portal must verify it — if it only checks "a hash was submitted", it can be faked.
- A) Verify every payment on-chain before crediting: check the hash on Polygon RPC, token is official USDC 0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359, amount ≥ $10 received, recipient is the published payment address, sender is the claiming wallet, and wait for confirmations (recommended).
- B) Admin eyeballs the hash on Polygonscan manually before crediting.
- C) Credit on hash submission alone, verify later.
- My recommendation: A. C is how fake credits happen. B works for 5–10 pilot users, but A is the only one that scales.
- Ruling: **A — Verify every payment on-chain before crediting, picked 2026-12-28. Official USDC, amount ≥ $12 received, recipient is published payment address, sender is claiming wallet, wait for confirmations.**
Loophole: the same $10 transaction hash is submitted twice, or by two wallets, to get 80 GB for $10.
- A) One transaction hash = one credit, forever: hash is recorded in an append-only ledger, a second submission of the same hash is rejected automatically (recommended).
- B) Admin checks the ledger manually before each credit.
- C) No replay check.
- My recommendation: A. This is cheap to build and closes the simplest double-spend.
- Ruling: **A — One transaction hash = one credit, forever, picked 2026-12-28. Hash recorded in append-only ledger, second submission rejected automatically.**
Loophole: customer sends a fake "USDC" token, WBTC, USDT, or USDC on another chain, and claims it was $10 USDC on Polygon.
- A) Accept only official Polygon USDC at 0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359, on Polygon only, amount ≥ $10 received after fees. Any other token / chain = $0 credit, no refund of the wrong payment (recommended).
- B) Accept any stablecoin on Polygon, convert at market rate.
- C) Accept any token, any chain, admin decides case by case.
- My recommendation: A. The payment guide already says this — the portal must enforce it, not just say it.
- Ruling: **A — Accept only official Polygon USDC at 0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359, on Polygon only, amount ≥ $12 received after fees, picked 2026-12-28. Any other token / chain = $0 credit, no refund of the wrong payment.**
Loophole: wallet addresses are public. Anyone who knows a customer's wallet can paste it, view their balance, claim their QR, or drain their GB — unless viewing/claiming requires proof they own the wallet.
- A) Require a free MetaMask signature (a challenge message, no funds moved) before viewing balance / QR / claiming a payment, for that wallet. Signature must match the wallet, be fresh / not expired, and not be reusable (recommended — already built in the portal edit, keep it).
- B) Wallet address alone is enough to view / claim.
- C) Add a PIN / password on top of the wallet.
- My recommendation: A. B is the loophole. C adds a login back, which Ruling 33 rejected.
- Ruling: **A — Require a free MetaMask signature before viewing balance / QR / claiming a payment, picked 2026-12-28. Signature must match the wallet, be fresh / not expired, and not be reusable. Already built in the portal, keep it.**
Loophole: one paying customer shares their WireGuard QR / private key with friends. All of them use the same 40 GB, or split it, and the operator cannot tell who is who. This is the "40 users as 1 device" problem, in reverse.
- A) One peer = one active connection at a time: if a second device connects with the same key while the first is on, the second is blocked (or the first is kicked off), and the event is logged (recommended).
- B) Allow unlimited simultaneous connections on one key, meter only total GB.
- C) Issue a new key per device, up to e.g. 2 devices per wallet, each with its own GB split.
- My recommendation: A for v1. C is friendlier, but it is really "2 users for $10" unless the GB is split — decide that in the ruling, don't leave it open.
- Ruling: **A — One peer = one active connection at a time, picked 2026-12-28. Second device blocked (or first kicked off), event logged.**
Loophole: the 100 GB/week limit (Ruling 15) and any abuse action are per-wallet. A user who hits the limit, or is suspended, just makes a new MetaMask wallet for free and starts again. No login means no account to ban.
- A) Friends-and-family approved wallets only in the pilot (Ruling 3C): only wallets the operator has approved can buy / claim, a new wallet cannot buy until approved (recommended for the pilot).
- B) Admission code required (Rulings 25–31): a new wallet still needs a code, and codes are locked to the first wallet that uses them — no code, no buy.
- C) No gate: anyone with a wallet can buy, limit is per-wallet only, accept that it can be dodged.
- My recommendation: A + B together in the pilot, then B alone at public launch. C makes the 100 GB/week limit unenforceable.
- Ruling: **C — No gate: anyone with a wallet can buy, limit is per-wallet only, picked 2026-12-28. User note: codes can't change — admission / worker code is locked to the first wallet that uses it, no switching codes later.**
Loophole: if metering is only in the portal, or the daemon stops, or the peer is re-enabled manually, a user can keep using GB past zero / past 0.1 GB. Also, if the server clock / daemon is the only enforcement, a user who disconnects and reconnects fast can burn GB between 60-second polls.
- A) Enforcement on the server, not in the portal: the WireGuard daemon itself disables the peer at 0.1 GB remaining, and the portal cannot re-enable a peer without a verified top-up. Daemon health is checked, and if the daemon is down, new connections are blocked, not left open (recommended).
- B) Enforcement in the portal only, daemon is a best-effort counter.
- C) No automatic cutoff, admin cuts off manually on complaint.
- My recommendation: A. The 0.1 GB buffer in Ruling 14 only works if the daemon is the one doing the cutting off.
- Ruling: **A — Enforcement on the server, not in the portal, picked 2026-12-28. Daemon disables peer at 0.1 GB remaining, portal cannot re-enable without verified top-up, daemon down = new connections blocked.**
Loophole 1: the fee calculator uses CoinGecko live prices — if that feed is stale, down, or spoofed, the estimate is wrong, and a customer could be told $10.35 will land $10 when it will not. Loophole 2: the control panel's portal actions are keyed by wallet — if they do not check the viewer is the owner, anyone can read / credit / debit any wallet.
- A) Calculator is estimate only, never used for crediting: GB is credited only on the on-chain USDC amount actually received (Ruling 37), not on the CoinGecko estimate. If CoinGecko is down / stale, show "price unavailable, estimate only" and do not show a firm number. Operator panel: every portal action requires owner verification first, wallet address alone grants nothing (recommended — already fixed in the control panel, keep it).
- B) Calculator estimate is treated as the amount to credit.
- C) No owner check on portal actions, wallet address is enough.
- My recommendation: A. B and C are both fake-credit paths.
- Ruling: **A — Calculator is estimate only, never used for crediting, picked 2026-12-28. GB credited only on on-chain USDC actually received. Operator panel: every portal action requires owner verification first, wallet alone grants nothing. Already fixed, keep it.**

Added at the user's request 2026-12-28: "add these features to the stack of waiting rulings." None of these have been picked yet — pick them before building, and implement the picks in both apps. Context: Reddmule Wi-Fi as built needs a road (cafe/home/cellular) — a customer cannot walk away from the cafe Wi-Fi that turned it on and keep it working. These rulings are the walk-away fix, using a data-only eSIM as the road, with Wi-Fi GB as the tunnel on top of it. Wi-Fi GB, cell-data GB, and storage GB-year stay strictly separated (see GB_RESALES.md) — this section adds a second, hidden cell-data ledger under one customer-facing balance, it does not merge the products into one GB.

Key facts already established in the 2026-12-28 discussion (do not re-decide here unless the user says so):
- A blank eSIM is just an empty chip / empty profile slot. It has no data in it until a carrier puts a profile on it. Data still has to come from a carrier — buy it from a provider (Telnyx / Airalo / Citrus / SimOwl), or become your own carrier (MVNO), or do not use cellular at all.
- User constraint, 2026-12-28: "im not buying data from them" — do not buy eSIM data from eSIM wholesale providers without the user changing that instruction. The hidden-background purchase in Ruling 46 is the user's proposed exception to that, funded from Wi-Fi profit — it still needs a provider to buy from, so pick the provider in Ruling 46.
- Cellular cost, US, Dec 2026 web search: $0.61–$0.73/GB wholesale, plus $1.75 per eSIM provisioned, plus Telnyx $0.70 per eSIM and $2 per active SIM per month. Wi-Fi GB cost on Contabo is ~$0.002–$0.007/GB, sold at $0.30/GB — so the $3/10 GB, $6/20 GB, $12/40 GB price structure works for Wi-Fi GB only, not for cellular GB at the same GB amounts.
- Rate of use is bytes, not purpose: carrier charges per GB whether it is idle, messaging, browsing, or video. Idle / keeping Wi-Fi on is ~1–5 MB/hour, browsing ~50–150 MB/hour, HD video ~1–3 GB/hour. No discount for "only keeping Wi-Fi on" — total cost is lower only because usage is lower.
- If the Reddmule tunnel is on top of the eSIM, the same bytes are charged twice: once by the carrier for the eSIM GB (the road), once by Reddmule for the Wi-Fi GB (the tunnel). If the tunnel is off, only the carrier charges.

### Ruling 45 — Data-only eSIM in the app
- A) Sell a data-only eSIM in the app for $3, no phone number, no carrier calls, no carrier SMS — every call/text goes over the internet (WhatsApp / FaceTime / Telegram), as data (recommended by the user, 2026-12-28).
- B) Sell a full eSIM with a phone number, voice + SMS + data.
- C) No eSIM in the app — Wi-Fi GB only, customer brings their own cellular if they want to walk away.
- My recommendation: A. A number adds voice/SMS cost and waste, and a data-only eSIM has less ways to waste it. C keeps the $0.30/GB price, but leaves the walk-away problem unsolved.
- Ruling: **A — Sell a data-only eSIM in the app for $3, no phone number, picked 2026-12-28. No carrier calls/SMS, every call/text goes over the internet as data.**
- A) Operator buys 1 GB cellular in the background per customer, as a hidden expense taken from the operator's end, not shown to the customer, not charged as a second top-up — funded from Wi-Fi GB profit (e.g. ~$1 of the ~$11.72 profit on a $12/40 GB sale) (recommended by the user, 2026-12-28: "sacrifice some profits and buy 1 gb in cellular data in the background … it will be treated as one of our hidden expenses since it will be taken from our end").
- B) Customer pays for cellular GB separately, at cellular cost, on top of Wi-Fi GB.
- C) No hidden cellular — cellular is only bought when the customer explicitly tops up a cellular balance.
- My recommendation: A, as the user proposed — but note the math: $3 eSIM sale alone does not cover 1 GB cellular (~$0.61–$0.73) + $0.70 eSIM + $2/active SIM/month. The hidden 1 GB is only affordable as a subsidy from Wi-Fi profit, not from the $3 fee alone.
- Ruling: **A — Hidden 1 GB cellular, operator pays, picked 2026-12-28. Provider: Citrus Mobile, picked 2026-12-28. $1.75 per eSIM provisioned, no monthly minimum, US $0.73/GB pay-per-MB, start with $10 credit. Hidden 1 GB funded from Wi-Fi GB profit (~$1 of ~$11.72 profit on a $12/40 GB sale), not shown, not a second top-up.**

### Ruling 47 — One balance to the customer, two balances underneath
- A) One unified balance shown to the customer, two hidden ledgers underneath (Wi-Fi GB ledger and cellular GB ledger), with the app deciding which one to deduct from (recommended by the user, 2026-12-28).
- B) Two visible balances, customer tops up both separately — Wi-Fi GB top-up and cellular GB top-up, two prices, two cutoffs.
- C) One merged GB balance, no separation — Wi-Fi and cellular GB are the same pool.
- My recommendation: A. B confuses customers (two top-ups, two prices). C breaks the separation rule — Wi-Fi GB costs ~$0.007/GB, cellular GB costs $0.61–$0.73/GB, they cannot be the same pool at the same price.
- Ruling: **A — One unified balance shown, two hidden ledgers underneath, picked 2026-12-28. Wi-Fi GB ledger and cellular GB ledger, app decides which to deduct from.**
- A) Spend Wi-Fi GB first. Cellular GB is stored up, not spent first. When cellular builds up to 10 GB or 20 GB, the system transitions over and begins to spend cellular instead of Wi-Fi. When cellular drops to 0.5 GB, switch back to spending Wi-Fi only, and let cellular build up again to 10/20 GB (recommended by the user, 2026-12-28: "the program must only use the cellular data when it builds up … it will be switched over … until it is down to 0.5gb and then it goes back to spending only the wifi data up until the cellular data reaches 10gb or 20gb, and then thats when the system will transition over and begin to spend them instead of the wifi data. That is the solution.").
- B) Spend cellular first, Wi-Fi as backup.
- C) Spend whichever is cheaper at the moment, no thresholds, no reserve.
- My recommendation: A, as the user proposed. The 0.5 GB reserve keeps cellular from hitting zero, and the 10/20 GB switch point is the threshold to pick — 10 GB or 20 GB, not both. The app must do the switching — the phone / eSIM / WireGuard tunnel cannot do it automatically.
- Ruling: **A — Spend Wi-Fi first, cellular at 10 GB, back to Wi-Fi at 0.5 GB, picked 2026-12-28. Cellular stored up, not spent first; at 10 GB transition to cellular; at 0.5 GB switch back to Wi-Fi only and let cellular build again.**
- A) Data-only eSIM, locked to always-on WireGuard: phone sends no internet traffic unless the tunnel is up, kill-switch blocks traffic when the VPN is off, cellular data off for App Store / auto-updates / background refresh, only allowed apps on cellular — so every byte is forced through the Wi-Fi tunnel, and Reddmule meters it (recommended by the user, 2026-12-28: "the esim has less ways to waste it and its forced to use the wifi").
- B) eSIM as normal cellular, tunnel optional — customer can turn WireGuard off and browse direct, bypassing Reddmule metering.
- C) No lock — eSIM and Wi-Fi GB are independent products, customer chooses per session.
- My recommendation: A. B lets traffic bypass the tunnel and the meter. A is the tightest version, but note: with the tunnel on, the same bytes are charged twice (carrier + Reddmule, see the key facts above).
- Ruling: **A — Data-only eSIM locked to always-on WireGuard, kill-switch, picked 2026-12-28. No traffic unless tunnel is up, cellular off for App Store / auto-updates / background refresh, only allowed apps on cellular.**

### Ruling 50 — Cellular without Reddmule vs with Reddmule
- A) Cellular GB used without Reddmule is a plain eSIM product only — no tunnel, no Reddmule GB used, no Wi-Fi sale for that session. Cellular GB used with Reddmule on top burns both balances for the same bytes (recommended — this is the fact, not a choice to hide).
- B) Treat cellular-without-Reddmule as if it were a Wi-Fi GB sale.
- C) Block cellular use unless the Reddmule tunnel is on.
- My recommendation: A. B mis-attributes revenue. C is the strictest version of Ruling 49, and may be picked together with it.
- Ruling: **B — Treat cellular-without-Reddmule as if it were a Wi-Fi GB sale, picked 2026-12-28. Note: this is an accounting choice — cellular GB used without the tunnel is still carrier GB, not Wi-Fi GB, so the ledger must record it as a Wi-Fi-equivalent sale, not as Wi-Fi GB actually consumed.**

Added at the user's request 2026-12-28: "add all the new decisions as rulings." None of these have been picked yet. Context: user proposed rolling GB into transferable hashes that can be used by anyone — send that many hashes over to the next wallet, and when the last 0.1 GB is gone from that GB the hash for it is burned, and hashes will be encrypted. Discussion 2026-12-28 established: a hash alone cannot be split, a token can; a hash is the receipt / ID, a token is the value / the GB itself; a token transaction never breaks a hash, it creates a new one; an old hash cannot spend GB when there is no token / balance behind it. This is the v2 on-chain GB credits design (Ruling 10, A+C dual ledger), not v1 — v1 is off-chain (Ruling 10 = C). It needs a smart contract and an audit before real money. [UPDATE 2026-12-29: Amoy rehearsal was explicitly rejected by the user for the Reddmule contracts — no Amoy, mainnet only, because mainnet is cheap and more time-effective than searching for test POL/Amoy one at a time. The Chinese Checkers escrow keeps its own Amoy rehearsal history; that is a separate app. Immutability risk, noted once: the Reddmule contracts have no proxy, so a mainnet bug needs a new deployment + migration.] It also interacts with Rulings 25–31 (commission / code-lock): if GB can be transferred to anyone, the code locked to the first account and the forever commission do not work the same way — pick these rulings together with 25–31.

### Ruling 51 — Transferable GB
- A) GB is transferable: customer can send GB to any other wallet, gift it, sell it on, no account needed — 1 GB = 1 transferable unit, sent wallet to wallet (recommended by the user, 2026-12-28).
- B) GB is not transferable: GB stays locked to the wallet that bought it, code locked to that account forever (current Rulings 27–28 model).
- C) GB is transferable only once, then locked to the receiving wallet.
- My recommendation: A if the goal is a tradable GB product, B if the goal is keeping commission attribution and abuse limits (Rulings 15, 25–31) enforceable. A makes B's limits unenforceable — a banned wallet can send its GB to a new wallet.
- Ruling: **A — GB is transferable to anyone, picked 2026-12-28. Customer can send GB to any other wallet, gift it, sell it on, no account needed.**
- A) Token + hash together: token is the GB itself (fungible, divisible to 18 decimals, can send 0.1 GB, 0.37 GB, 2.5 GB), hash is the proof / receipt for every mint, transfer, and burn (recommended, 2026-12-28).
- B) Token only: GB token, no separate hash record — the Polygon transaction hash is the only record.
- C) Hash only: 1 hash = 1 GB, whole chunks only, no fractions — to send 0.5 GB, burn the 1 GB hash and mint two new 0.5 GB hashes.
- My recommendation: A. C loses fractions. B is actually the same as A in practice — every token transfer already has a Polygon transaction hash — so A is the honest description.
- Ruling: **A — Token + hash together, picked 2026-12-28. Token is the GB itself, divisible to 18 decimals; hash is the proof / receipt for every mint, transfer, and burn.**
- A) Hash is never broken: a token transaction creates a new, whole transaction hash for that exact transfer and amount. The original mint hash stays whole in history, unchanged. The record is append-only — mint, transfer, burn, each with its own hash, in order, forever (recommended, 2026-12-28).
- B) Hash is split with the token: 1 GB hash becomes two 0.5 GB hashes.
- C) Hash is destroyed on split and replaced by new hashes.
- My recommendation: A. B is not how hashes work — a hash is a fixed fingerprint of a transaction, it cannot be halved. C is a description of A in different words, but A is the correct on-chain model.
- Ruling: **A — Hash is never broken, picked 2026-12-28. Token transaction creates a new, whole transaction hash for that exact transfer; original mint hash stays whole in history, record is append-only.**
- A) An old hash cannot spend GB when there is no token / balance behind it: the contract / server checks the current balance, not the old receipt. Copying an old hash creates no new GB. One hash = one credit, forever, replay rejected (recommended, 2026-12-28 — this is Ruling 38, applied to the token version).
- B) An old hash is a bearer instrument: whoever holds the hash can spend the GB it once represented, even if the balance is 0.
- C) An old hash can be reused until its original GB amount is exhausted, regardless of current wallet.
- My recommendation: A. B and C are double-spend loopholes — they would let the same GB be spent twice.
- Ruling: **A — Old hash cannot spend GB when there is no token / balance behind it, picked 2026-12-28. You must own the token in your wallet to use the hash — contract / server checks current balance, not the old receipt. Copying an old hash creates no new GB. One hash = one credit, forever, replay rejected.**
- A) 1 contract: one GB token contract on Polygon that mints on USDC payment, transfers wallet to wallet, and burns as GB is used, down to 0.1 GB, then burns the last bit. Hashes are the Polygon transaction hashes (recommended, 2026-12-28).
- B) 2 contracts: Contract 1 is the GB Token (ERC-20, mint / transfer / burn only); Contract 2 is Access / Metering — watches the token, tells the WireGuard server to let a wallet in, tracks use, handles worker codes / commission splits, and calls burn on Contract 1.
- C) No smart contract: transferable GB is tracked off-chain only, in the portal ledger.
- My recommendation: A for v2. B separates money from access logic, so a bug in access cannot mint fake GB, but it is 2 audits and 2 deployments. C is v1 (Ruling 10 = C) and cannot prove transfer / burn on-chain.
- Ruling: **B — 2 contracts, picked 2026-12-28. Contract 1: GB Token (ERC-20, mint / transfer / burn only). Contract 2: Access / Metering — watches the token, tells the WireGuard server to let a wallet in, tracks use, handles worker codes / commission splits, and calls burn on Contract 1.**
- Note 2026-12-30 (rename, wording only — the ruling itself is unchanged): Contract 1 was renamed from "GB Token" / `GBToken` ("Reddmule Wi-Fi GB" / "RMGB") to "Reddmule Token" / `ReddmuleToken` ("Reddmule Token" / "RDM"). File `GBToken.sol` → `ReddmuleToken.sol`. No logic changed; see `contracts/AUDIT.md` §20.

## Conflicts found implementing R1–R55 — added 2026-12-28 (Rulings 56–73)

Added at the user's request 2026-12-28: "add all 18 then make list of what needs to be decided". Source: N1–N18 in `~/workspace/ts-spaces/wi-fi-gb-customer-portal/NEW-RULINGS.md`, found while implementing R1–R55 in both apps. Nothing below changes a picked ruling (R1–R55). Each item is a collision between two picked rulings, or a place the code had to guess. "Implemented now" is what the apps already do, so they stay safe until you pick. None of these have been picked yet — Ruling: ___ on each.

Most are just confirming what is already built. The ones that actually change something are **R65 (N10), R66 (N11), R70 (N15), and R72 (N17)**.

### Ruling 56 — Polygon RPC for on-chain verification (N1) — BLOCKER
R37 says verify every payment on-chain before crediting. Tested 2026-12-28: every public Polygon JSON-RPC endpoint tried (publicnode, 1rpc, drpc, llamarpc, polygon-rpc, tenderly, alchemy demo, omniatech, onfinality, ankr) was unreachable/empty from this environment or needs an API key. Implemented now: verification code is real and fails closed — orders stay pending, never credited on trust, operator has no manual-credit override.
- A) Operator gets a free RPC API key (Alchemy/Infura/QuickNode) and it is configured server-side; verification goes live. Alchemy free tier: $0, 30M compute units/month, ~15 req/s, no credit card required — sign up at dashboard.alchemy.com, create an app for Polygon PoS Mainnet (chain 137), copy the HTTPS URL `https://polygon-mainnet.g.alchemy.com/v2/<key>`. Keep the key private — anyone with the URL can spend your quota.
- B) Allowlist one public RPC domain for the portal's server egress.
- C) Manual operator verification on Polygonscan (weakens R37, fake-credit path returns).
- Do not use QuickNode as the main key — it has no permanent free plan, only a 1-month trial (10M credits), then it deactivates.
- My recommendation: **A + B** — Alchemy first, Infura as fallback (Infura free: 3M credits/day, ~37,500 eth_call/day). Do this before any real payment — nothing else on this sheet unblocks a sale.
- Ruling: **A + B — Alchemy first, Infura as fallback, picked 2026-12-28. Free Alchemy key configured server-side, Infura as second key/fallback. QuickNode not used as main key.**

### Ruling 57 — Confirmation count (N2)
R37 says "wait for confirmations" with no number. Implemented now: 12.
- A) 12 confirmations (~30s on Polygon). B) 1–3 (fast, reorg risk). C) 64+ (slow, safest).
- My recommendation: **A, 12**, revisit if customers complain about wait.
- Ruling: **A — 12 confirmations (~30s on Polygon), picked 2026-12-28.**

### Ruling 58 — "≥$12 received" vs $3/$6 small packs (N3)
R39 as recorded says official USDC only, ≥$12; pricing rulings allow $3/10 GB and $6/20 GB packs. Implemented now: amount received must be ≥ the package price ($3/$6/$12, $3 eSIM).
- A) ≥ package price (current). B) ≥$12 for everything (kills small packs). C) ≥$12 for the 40 GB pack only, small packs exempt (same as A in effect).
- My recommendation: **A/C** — confirm the $12 floor was about the 40 GB pack.
- Ruling: **A — ≥ package price ($3/$6/$12), picked 2026-12-29.**

### Ruling 59 — Overpayment and short payment (N4)
GB is now credited on USDC actually received (R44), so $13 received credits 43.33 GB (+bonus). A short payment (e.g. $11.90 for the $12 pack) credits $0, no refund, order rejected.
- A) Proportional credit, short = $0 (current). B) Cap credit at the package GB, keep the extra. C) Credit short payments proportionally too (no minimum in effect).
- My recommendation: **A**, but decide whether short payments get a support top-up path (send the missing $0.10 with a second hash).
- Ruling: **Exact package tiers only — picked 2026-12-29, corrected same day. Only exact package amounts are credited, no proportional GB — too hard to audit. A payment credits at the highest package fully covered by the amount sent: $11.90 reverts to the $6 package (20 GB), $5.90 reverts to the $3 package (10 GB), under $3 credits $0. Overpay above a package (e.g. $13 for the $12 pack) credits that package only (40 GB). The excess is NOT kept by the operator — "in 59 we dont end up with any extra money from buyers" — the excess over the credited package price is returned to the buyer (refund to the paying wallet).**

### Ruling 60 — R40 non-reusable signature vs viewing your balance (N5)
A signature that can never be reused means signing for every view. Implemented now: 15-minute fresh challenge; viewing allowed inside the window; every claim/recheck consumes the nonce exactly once and the client always signs fresh for claims.
- A) Current compromise. B) Sign for every single view (strictest). C) 7-day signature like before (replayable if captured).
- My recommendation: **A**.
- Ruling: **A — 15-minute fresh challenge; viewing allowed inside the window; every claim/recheck consumes the nonce exactly once, picked 2026-12-29.**

### Ruling 61 — R42 no gate vs pilot + invite-only codes (N6)
R42C: anyone with a wallet can buy. R3C: friends-and-family pilot only. R31A: worker codes invite-only. Implemented now: anyone can buy at regular price with the pilot acknowledgement; unknown codes are rejected (previously any 5 digits worked — that was broken); codes lock to first wallet.
- A) Current. B) Pilot allowlist of wallets (gate returns). C) Code required to buy at all.
- My recommendation: **A** in pilot, revisit at public launch. Note: R42C still makes the 100 GB/week limit dodgeable with a new wallet — accepted by the ruling, flagged here.
- Ruling: **A — anyone can buy at regular price with the pilot acknowledgement; unknown codes rejected; codes lock to first wallet, picked 2026-12-29.**

### Ruling 62 — Code lock griefing / frozen codes vs permanent price (N7)
A code locks on first claim; if that payment proves invalid the portal now unlocks it again (no verified order = no lock), so nobody can burn a worker's code to a throwaway wallet. Frozen codes: unused frozen code can't lock; an already-locked wallet keeps its permanent +10% even if the code is later frozen.
- A) Current. B) Freeze also ends locked wallets' bonus (breaks "permanent price"). C) Lock only after verified payment (code could be raced by two wallets while pending).
- My recommendation: **A**.
- Ruling: **Invalid payment does nothing — picked 2026-12-29. An invalid payment should not unlock anything, because it never locked anything in the first place: the code locks only on a verified payment. R62 as framed is irrelevant — there is no unlock step. Locked wallets keep their permanent +10% even if the code is later frozen (the code itself never changes, R86).**

### Ruling 63 — R50B cellular-without-Reddmule as a "Wi-Fi sale" (N8)
Implemented now: bytes deduct from the cellular ledger; a zero-GB flagged Wi-Fi-equivalent entry records the sale attribution. It is NOT Wi-Fi GB consumed, and it is not double-counted. Open: does it count toward the 100 GB/week limit (currently yes, via cellular usage), does it earn worker commission as a Wi-Fi sale, and who reports it (the phone must report cellular use outside the tunnel — metering can't see it)?
- A) Current flag-only accounting, counts to weekly limit, no commission. B) Full Wi-Fi sale: deduct Wi-Fi GB too (double-counts the same bytes). C) Drop R50B, record as plain cellular (R50A).
- My recommendation: **A**, and decide the reporting path before eSIM launch.
- Ruling: **Cellular turns off when Reddmule turns off — picked 2026-12-29, threshold added same day. Turn the cell data off also when they turn Reddmule off. There is no cellular-without-Reddmule case: the eSIM data line is tied to the WireGuard tunnel, so when the tunnel/app is off, the cellular data is off too. R63's counting question is moot — no bytes can be used outside the tunnel because the cellular transport is off. Activation threshold (user, 2026-12-29): when Reddmule has credits, it will just use cell data to come on; only when the app can see there is over 0.4 GB of Wi-Fi will it be permitted to turn on both the cell data and the Wi-Fi data. Below 0.4 GB Wi-Fi, both together are not permitted — cell data alone comes on to establish the connection.**

### Ruling 64 — Hidden reserve vs one unified balance (N9)
R46: hidden 1 GB, not shown. R47: one balance shown. Implemented now: the reserve is inside the unified balance and labelled "operator-funded reserve" in the eSIM tab, never a charge. A customer can still infer it (+1 GB on activation).
- A) Current (labelled, included). B) Exclude reserve from shown balance (balance jumps when it is spent — confusing). C) Show two balances (breaks R47).
- My recommendation: **A**.
- Ruling: **Show only the Wi-Fi balance, keep cell data hidden — picked 2026-12-29. The customer sees only their Wi-Fi GB balance; the cellular reserve / cell data is hidden, not shown and not labelled.**

### Ruling 65 — How does cellular ever build to 10 GB? (N10) — changes something
Auto-switch spends cellular at 10 GB, back at 0.5 GB. But the only cellular inflow is the 1 GB reserve grant (plus operator top-ups), so 10 GB is unreachable in normal use and the switch may never fire.
- A) Operator tops the reserve up by 1 GB per $12 Wi-Fi pack until 10 GB. B) Lower the switch point to 2 GB. C) Sell cellular top-ups (breaks "not a second top-up"). D) Keep 10 GB as a rarely-reached safeguard.
- My recommendation: **A or D** — pick the reserve replenishment rule and a monthly operator cost cap ($0.73/GB adds up).
- Ruling: **A (modified) — Operator tops the cellular reserve up by 1 GB per every $3 spent, until it reaches 10 GB, then the 10 GB savings are spent down, picked 2026-12-28. User: "A, but with 1gb per every 3$, and then the 10gb savings will be spent down when it reaches 10gb".**

### Ruling 66 — eSIM economics and delivery (N11) — changes something
$3 eSIM − $1.75 Citrus provisioning − $0.73 first reserve GB = $0.52 before support, fees and repeat reserve grants. Also undecided: how the eSIM QR/activation code reaches the customer (no login, no email collected), whether Citrus needs identity/KYC, and repeat-reserve cost. No Citrus API is wired; provisioning is manual, operator activates in the portal.
- A) Keep $3, reserve once only, deliver QR in-portal after signature. B) Raise eSIM to $5. C) $3 but reserve funded only after the first $12 pack.
- My recommendation: **A or C**; decide delivery channel before selling one.
- Ruling: **A (modified) — Keep $3 eSIM, deliver QR in-portal after signature, picked 2026-12-28. Reserve is NOT once-only: it is funded every buy per R65 (1 GB per every $3 spent, until 10 GB, then spent down), bit by bit to keep Wi-Fi running. User clarified 2026-12-28: "Wont it be funded everytime the buy, bit by bit just to keep the wifi running?" — yes.**

### Ruling 67 — One connection vs roaming / NAT (N12)
Implemented now: daemon-reported active count >1, or a new endpoint while the old handshake is <3 minutes fresh, blocks + logs. Cafe Wi-Fi NAT/roaming can change endpoints legitimately and false-block a paying customer.
- A) Current. B) Grace period: allow endpoint change after 60s idle. C) Only block on reported count >1, never on endpoint change.
- My recommendation: **B** once the daemon reports real handshakes.
- Ruling: **C — only block on reported count >1, never on endpoint change, picked 2026-12-29. User: "C makes me more money, who cares if there are multiple people sharing an account, simply only let 1 account login only, its to easy to create a new metamask wallet." One account login only per wallet; sharing is not policed by endpoint — a new MetaMask wallet is too easy to create for that to matter.**

### Ruling 68 — Daemon authentication and daemon-down behaviour (N13)
R43: daemon down = new connections blocked. Implemented now: heartbeat via operatorDaemonPoll; no poll in 3 minutes blocks new config issuance and shows daemon-down. Open: the daemon calls an operator-only action — how does a server script authenticate as owner? And should existing active peers be cut when the daemon dies, or only new connections?
- A) Daemon gets its own scoped credential; existing peers keep running until balance/weekly checks resume, new connections blocked (current). B) Daemon death disables everyone (fail-closed, harsh). C) Daemon death changes nothing (breaks R43).
- My recommendation: **A**, with the credential decision made before the Contabo server is rented.
- Ruling: **A — daemon gets its own scoped credential; existing peers keep running until balance/weekly checks resume, new connections blocked, picked 2026-12-29.**

### Ruling 69 — Append-only ledger vs 90-day purge (N14)
R38: append-only, one hash one credit forever. R12: metering kept 90 days then purged. Implemented now: sale/payment entries are never purged (they are the one-hash proof); detailed usage entries purge to an aggregate after 90 days.
- A) Current. B) Purge everything at 90 days (hash replay window opens). C) Keep everything forever (breaks metering-only promise).
- My recommendation: **A**.
- Ruling: **B — purge everything at 90 days, picked 2026-12-29. Note: this opens a hash-replay window after 90 days — sale/payment proof is gone after purge, so a payment hash could be replayed after that point. Recorded as picked, against the recommendation.**

### Ruling 70 — Transferable GB vs code-lock, commission, bans, weekly limit (N15) — changes something
R51 transferable to anyone collides with: code locked to first wallet + forever worker earning (transferred GB leaves the code behind), abuse suspension (banned wallet sends GB to a fresh wallet), 100 GB/week per-wallet limit, and the 0.1 GB cutoff burn. v2 UI is disabled and flags this; nothing is live.
- A) Token carries code attribution with it; commission follows the GB. B) Transfer burns attribution; receiving wallet needs its own code. C) Transfers only between wallets with no suspension and under limits, checked by Contract 2 at transfer time.
- My recommendation: **B + C** before any contract work; also decide mint price (fixed $0.30/GB?) and whether the operator can freeze the token.
- Ruling: **B — transfer burns attribution; receiving wallet needs its own code, picked 2026-12-29 in the user's own words after seeing the options. Mint price: B — price-setting function instead of fixed $0.30/GB. Operator freeze: A — no freeze. Correction: B + C was wrongly recorded as picked earlier on 2026-12-29; the user never picked B + C. The real pick, 2026-12-29, is B alone, mint B, freeze A. The v2 contracts' draft assumptions (B + C, fixed $0.30/GB, no freeze) must be updated to match: mint price is now a price-setting function, not fixed.**

### Ruling 71 — Kill-switch vs paid balances (N16)
Kill-switch disables every peer immediately; balances stay. Undecided: customer notice, maximum duration, and whether long outages earn bonus GB/refunds.
- A) Notice in portal + support line, no compensation (current copy). B) Bonus GB after 24h outage. C) Refund path in USDC.
- My recommendation: **A** for pilot, **B** at public launch.
- Ruling: **A leading to a choice between B and C — picked 2026-12-29. Notice in the portal + support line, leading to a choice between B (bonus GB after 24h outage) and C (refund path in USDC).**

### Ruling 72 — Price lever vs fixed packages (N17) — changes something
The control panel has a price-change lever; the portal now hard-enforces $3/$6/$12 packages at $0.30/GB. If the operator changes price in one app, the other disagrees.
- A) Portal packages are the source of truth; control panel mirrors. B) Price lives in one shared setting both apps read. C) Remove the lever until public launch.
- My recommendation: **B** long-term, **A** until the apps share a database.
- Ruling: **Remove the price lever permanently — picked 2026-12-29. The control-panel price lever is removed, permanently, not just until public launch. Portal packages ($3/$6/$12 at $0.30/GB) are the price; there is no panel lever to change them.**

### Ruling 73 — Support channel details (N18)
Portal shows (310) 795-6784 as call/WhatsApp with the wallet/time/what-happened checklist, plus the in-portal report form. Confirm WhatsApp is on that number and who answers, and whether an email/ticket address should be published too (R24 A+B).
- A) Phone/WhatsApp + form (current). B) Add published email. C) Form only.
- My recommendation: **A**, confirm WhatsApp.
- Ruling: **A — phone/WhatsApp + form (current), picked 2026-12-29. Open verification: confirm WhatsApp is actually on (310) 795-6784 and who answers it.**

### Ruling 74 — Secrets and license (added 2026-12-28)
When the code goes to GitHub / migration, variables/secrets must not be usable from the code in the repo, and public scrutiny of the code is not wanted.
- A) Secrets in Cloudflare (Workers/Pages secrets, never in the repo), proprietary study-only license, repo Private. Secrets: Alchemy RPC URL/key, Infura RPC URL/key, WireGuard server private key, daemon scoped credential (R68), operator credential, Citrus API key/secret if ever wired. Public by design (not secrets): payment address, server domain endpoint, WireGuard server public key. Full list and setup in `CLOUDFLARE_SECRETS_CHECKLIST.md`; license text in `LICENSE_STUDY_ONLY.md`.
- B) Secrets in the repo / in `.env` committed to GitHub.
- C) Open-source license, repo Public.
- My recommendation: **A**. A license does not hide public code — a public repo is still visible — so the repo must be Private if scrutiny is not wanted. If a secret ever lands in GitHub, rotate it immediately; deleting it does not un-leak it.
- Ruling: **A — Secrets in Cloudflare, never in the repo; proprietary study-only license; repo Private, picked 2026-12-28. Updated 2026-12-28: GitHub Pages site is public, repo stays Private — code not visible, site visible.**

### Ruling 85 — Entry list: on/off switch as a temporary valve, not an allowlist (added 2026-12-29, corrected same day)
An entry list in the control panel gets an on/off switch — not an allowlist. It is a temporary valve to slow traffic when needed: when the entry list is ON, the app is gated momentarily to manual entry only (operator manually approves each entry); when OFF, normal flow resumes. It is temporary — on only while traffic needs slowing, off again when it does not. It does not pick who is allowed in by list; it gates the app to manual entry while it is on.
- Ruling: **Entry list on/off switch as a temporary valve to manual entry only, picked 2026-12-29.**

## Open verifications (do not promise these numbers until checked)
- Israeli provider: written quote, dedicated vs shared, 95th-percentile, VPN-transit allowed, abuse policy.
- $0.0003/GB, $0.02/GB Israeli mobile data, and "Israeli SIM cannot be exported / permanent roaming banned" — the thread itself flags the export limit.
- Nigerian law, NCC licensing, tax, NDPA — Nigerian lawyer, not AI Mode.
- VTU/eSIM wholesale prices (EchoRoam, eSIM Access, Webbing, Simtex) — get live quotes; do not build on Dec 2026 prices.
- Code in the thread is truncated (Solidity contract, docker-compose, Python metering daemon) — do not copy it as complete.

## Next step
Pick the Blockers (Rulings 1–5) first. Everything else follows from those five.

### Ruling 86 — Worker code is the dealer's ID; member ID is the promo code (added 2026-12-29, corrected same day)
The worker/dealer code is the dealer's ID. A member's member ID is also used as a promo code. **The code never changes** — not on request, not after a freeze, not after a lock.
- Ruling: **The code will be the dealer's ID. Their member ID will be used for a promo as well. The code never changes, picked 2026-12-29.**

### Ruling 87 — Community dust: 0.1 GB cell data per 1 GB Wi-Fi, hardcoded (added 2026-12-29)
Transfers of Wi-Fi GB must carry cell data with them at a hardcoded ratio: **0.1 GB of cell data ("community dust") for every 1 GB of Wi-Fi GB** (10%). Dust is not actual cellular bytes inside a token — a token cannot carry radio/internet data. Dust is a second token balance representing entitlement to cell data; the actual cell data lives off-chain (Citrus eSIM, server reserve). Sending Wi-Fi GB automatically moves the dust with it at the ratio; a sender must have enough dust to send, otherwise they wait until they have built enough. User: "they should be happy to send it if it even turn out to work" — dust moves automatically as part of the transfer, no extra step for the customer. This conflicts with R64 (show only Wi-Fi balance, keep cell data hidden) — dust must be shown to be sent — and requires a contract change + re-audit before deployment.
- Ruling: **0.1 GB cell dust per 1 GB Wi-Fi, hardcoded, picked 2026-12-29. The community token is called Reddmule Dust. ("Kick" was considered and rejected — it gives away the design a bit too deliberately.) Minted together at purchase, in one transaction: $3 → 10 Reddmule tokens + 1 Reddmule Dust, $6 → 20 + 2, $12 → 40 + 4. Two tokens, different abilities, merged on one contract: 10 Reddmule tokens + 1 Reddmule Dust. Sends can only take place within our smart contract, so sends cannot break the 10:1 ratio — direct transfer() is disabled, the contract send function checks the ratio and reverts if Dust is insufficient. Sendable but not swappable or withdrawable: no DEX swap, no approve to another contract, no cash-out for USDC; the only ways they leave a wallet are a contract-approved send or burn-for-usage. User: "yes, 100%". Dust on bonus GB, picked A 2026-12-29, then corrected same day: Dust on the full GB, including bonus — $12 with a worker code (44 GB) mints **5 Dust, not 4.4** — user: "just give the 5gb instead of 4.4". Dust as Wi-Fi is used, picked A 2026-12-29: Dust stays — using Wi-Fi does NOT burn Dust, except Dust is only spent to turn on/keep on the Wi-Fi; when it reaches 10 GB it gets spent down to 0.5, then access is halted until you top up more. Error messages: "not enough reddmule dust" or "not enough reddmule wifi gb". Transfer gate, picked B 2026-12-29: gate goes — remove the draft-C transfer gate, R70 B alone, no clean-wallet check. A banned wallet could then send its balance to a fresh wallet; that is accepted. **R87 vs R64, recorded 2026-12-29 (round-3 finding H5): R87 wins over R64 in the portal — the customer sees two balances, Wi-Fi GB and Reddmule Dust. The underlying cellular reserve / cell-data ledger stays hidden and is never labelled as cell data; only the Dust balance is shown.**

### Ruling 75 — Commission count-claim (survey D1 + D2, picked 2026-12-29)
Worker submits a count claim, max 2/month; operator approves/denies; approval queues the payout; claims counted and paid weekly as now (R30: vests immediately, paid weekly). Denied claims do NOT count against the 2/month limit — only approved/paid claims count.
- Ruling: **A, then A — picked 2026-12-29.**

### Ruling 76 — Alerts (survey D3, picked 2026-12-29)
In-panel + email from day one, for everything. No alerts exist today; this adds a notification centre plus email for all alerts.
- Ruling: **C — picked 2026-12-29.**

### Ruling 77 — Analytics dashboard (survey D4, picked 2026-12-29)
Weekly revenue/GB/users + per-worker table, plus server utilisation + upgrade-trigger gauges (viral transition numbers).
- Ruling: **B — picked 2026-12-29.**

### Ruling 78 — eSIM automation (survey D8, picked 2026-12-29)
Wire the Citrus API now. QR + activation code delivered instantly in-portal, Citrus invisible to the customer in the portal flow. Needs a Citrus API key in Cloudflare secrets.
- Ruling: **B — picked 2026-12-29.**

### Ruling 79 — Admin access (survey D9, picked 2026-12-29)
Owner only. Control panel remains owner-only, no operator or read-only viewer.
- Ruling: **A — picked 2026-12-29.**

### Ruling 80 — Refund rule (survey D10, picked 2026-12-29)
Refund unused GB only, at $0.30/GB in USDC to the paying wallet, only after the customer sends the unused tokens back via sendGB (with Dust at 10:1). GB does not come back on its own — no operator freeze/pull-back.
- Ruling: **A — picked 2026-12-29.**

### Ruling 81 — Failover switch (survey D14 / C13, picked 2026-12-29, partial)
Live mirror, synced every 60 seconds; switch flips reads and writes to Cloudflare, flips back merge writes made while on secondary. At least 5 rotating sources, switchable at any time, staying aligned with credits. Store / rotation / alignment check still unpicked.
- Ruling: **B — picked 2026-12-29. Store: A — Workers KV. Rotation: manual + scheduled — operator turns on the alternate source just before the switch; panel can stay on 1 source for a long time; built way to switch between providers back and forth on a schedule, to minimize heat from one source only; can change every hour once that many APIs are connected. Alignment check: meet in the middle with math by default — if sources disagree on a balance, reconcile by math in the middle by default. User: "So we only lose small fragments if any, no real loss. (We can chop that up as an insignificant cost of doing business)" — rounding/fragment loss is insignificant.**

### Ruling 82 — Credit update (survey D15 / C13, picked 2026-12-29)
Add, remove, or set GB per wallet, with a reason, logged — for help (goodwill, fix a missed credit) and for abuse (cut to 0.1 GB, zero on ban).
- Ruling: **A — picked 2026-12-29.**

### Ruling 83 — Payout execution + reconciliation (survey C6, picked 2026-12-29)
Panel payout only; contract split disabled until a ruling says otherwise. Workers are paid once, via the panel weekly payout, not via the contract split.
- Ruling: **B — picked 2026-12-29.**

### Ruling 84 — Build order (survey D13, picked 2026-12-29)
Core first, then claim → alerts → analytics, then alerts-first pass. All in that order. Leave no stone unturned.
- Ruling: **C, then A, then B — picked 2026-12-29.**

### Ruling 88 — H1 price function removed (round-3 finding, picked 2026-12-29)
Remove setPricePerGb entirely, per R72. Price is locked at $0.30/GB forever in these contracts; changing the price later means deploying a new contract. Portal "$3 → 10 GB" copy is then always true. No cap/timelock alternative.
- Ruling: **B — picked 2026-12-29. H2/H3: leave as is, picked 2026-12-29 — H2 accepted as documented (price locked, rounding only on tiers), H3 portal-only Dust enforcement, recorded in writing, no on-chain Dust-spend/halt rule built.**

### Ruling 89 — Exact payments only (picked 2026-12-30)
Code accepts $3, $6, $12 exactly — nothing more, nothing less, direct on the cent. Any other amount credits $0. Supersedes R59's tier-fallback rule ($11.90 → $6 package + $5.90 back, $13 → $12 package + $1 back). No excess to refund, no manual send-back by the operator. In the pull model the mint only pulls the exact package amount, so excess USDC never leaves the customer's wallet.
- Ruling: **picked 2026-12-30.**
