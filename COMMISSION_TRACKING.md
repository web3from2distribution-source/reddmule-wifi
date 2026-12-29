# Commission Tracking — Wi-Fi GB

Date: 2026-12-27
Status: design for the user to rule on — nothing in here is a ruling yet.

## The problem, in the user's own terms

- Commission workers / employees should take a cut — 15% was named, with a limit of 25% of the profit they bring in.
- Everything has to be tracked. Every sale, every worker, every payout.
- A 50%-off promo code introduces abuse. A worker (or a customer) can farm it, share it, use it on themselves, and the operator loses money on every sale.
- The alternative is not a promo code at all, but an **admission code**: the application cannot move forward unless a code is entered, and that code gives credit to one administrator / worker.
- The owner's code will be distributed openly on the main website, as the core trust piece. Workers have their own codes too.
- The tension: if a worker's code gives the customer no extra benefit, everyone will just use the owner's code on the main site, and the workers get nothing. If a worker's code gives a big benefit (like 50% off), it gets abused. The benefit has to be real, but small, capped, and paid for out of the worker's own commission — not out of the operator's price.

## The core decision: promo code vs admission code

|  | Promo code (50% off) | Admission code (no discount) |
|---|---|---|
| What the customer gets | $5 for 40 GB instead of $10 | 40 GB for $10, same as everyone |
| What the worker gets | Commission on a $5 sale, or on a $10 sale they discounted | Commission on a $10 sale, plus a small bonus they fund themselves (see below) |
| Abuse | High: self-buy at half price, resell the GB, share the code publicly, fake accounts, discount stacking | Low: no price to arbitrage — the code is worth $0 to the customer unless it carries a bonus, and the bonus is capped |
| Tracking | Hard: is the sale $5 or $10? Was the discount real? | Easy: every sale is $10 / 40 GB, attributed to exactly one code |
| Operator margin | Destroyed at scale: break-even doubles to 80 GB/month | Unchanged: $10 revenue per 40 GB, commission is a known % on top |

**Recommendation: admission code, not promo code. No discount codes at all in v1.** A 50%-off code is rejected for this product.

## What an admission code is

- A short code, e.g. `OWNER`, `MILES-01`, `WORKER-07`, tied to exactly one person: the owner, or one commission worker.
- Sign-up / buy flow **cannot move forward without a code**. The portal asks for it on the first screen.
- The owner's code is pre-filled on the main website. That is the default, the trust piece. A customer who arrives from the main site uses it without thinking.
- A worker's code is shared by that worker only — in person, on WhatsApp, on their own page. It is not on the main website.
- Once a customer signs up with a code, that code is **locked to that customer forever**. They cannot change it later to a different worker, and a worker cannot poach another worker's customer.
- Every sale by that customer is attributed to that code, for as long as the commission window lasts (see Ruling C4).

## Commission: 15% of what? — the math that matters

Price is fixed: 40 GB = $10, $0.25/GB. Server cost is fixed: ~$10/month, not per GB.

### Option 1 — 15% of revenue (recommended)
- Per 40 GB sale: $10 × 15% = **$1.50 commission**.
- Simple, trackable, payable the moment the USDC is confirmed on Polygon.
- Example, one worker brings 10 users in a month:
  - Revenue: 10 × $10 = $100
  - Commission: 10 × $1.50 = $15
  - Server cost: $10
  - Operator profit after commission: $100 − $10 − $15 = **$75**

### Option 2 — 15% of profit (not recommended)
- Profit depends on total volume and on how the $10 server cost is split between workers. At 1 user, profit is $0, so commission is $0 — the worker who brought your very first customer gets nothing.
- At 10 users, profit before commission is $90, commission is $13.50 — close to Option 1, but only by accident, and it changes every month as volume changes.
- It is hard to explain, hard to audit, and it punishes workers in the early months when you need them most.

### The 25% cap — how it works
- Cap: **total commission paid to one worker in a month cannot exceed 25% of the profit that worker's sales generated**.
- Attributable profit for a worker = (revenue from their customers) − (their share of server cost) − (bonus GB they gave away, at retail).
- Their share of server cost is allocated by GB: if their customers bought 400 GB out of 1,000 GB total that month, their share is 40% × $10 = $4.
- Example, worker brings 10 users (400 GB, $100 revenue):
  - Attributable profit before commission: $100 − $4 server share = $96
  - 25% cap: $24
  - Commission at 15% of revenue: $15 — **under the cap, paid in full**
- Example, worker brings 100 users (4,000 GB, $1,000 revenue):
  - Attributable profit: ~$1,000 − $10 server share (they are almost all the volume) = $990
  - 25% cap: $247.50
  - Commission at 15%: $150 — **under the cap, paid in full**
- The cap only bites if the commission rate is raised, or if bonus GB eats the margin. At 15% of revenue, the cap is a safety net, not a limit that workers will normally hit. That is the point: it stops a runaway payout, it does not stop normal earnings.

**Recommendation: 15% of revenue per verified sale, capped at 25% of attributable profit per worker per month. Unpaid commission above the cap is not carried forward — it is forfeited, and the admin log says why.**

## How a worker's code can beat the owner's code — without a discount

The owner's code is on the main site. It will win on trust and convenience. A worker's code must offer something extra, but that extra must come out of the worker's commission, not out of the operator's $10.

### The recommended extra: bonus GB, funded by the worker
- Worker code: customer pays $10, gets **44 GB instead of 40 GB** — a 4 GB (10%) bonus.
- That 4 GB is worth $1 at retail. It is deducted from the worker's $1.50 commission.
- Worker net per sale: $1.50 − $1.00 = **$0.50**, plus the customer they brought.
- Operator net per sale: $10 − $1.50 commission = $8.50 (the bonus GB costs the operator almost nothing in cash — the server is unmetered — but it is accounted for at $1 so the ledger is honest).
- At 10 users: revenue $100, commission $15, bonus GB 40 GB, operator profit after commission and server: $75. Same as before — the bonus does not change operator profit, it changes how the worker's $1.50 is split: $1 to the customer as GB, $0.50 to the worker as cash.

### What the bonus is NOT
- Not a price cut. The customer still pays $10.
- Not unlimited. Bonus is **first purchase only** (see Ruling C4). Repeat top-ups get 40 GB for $10, no bonus, and the worker still gets commission on them — so the worker is not punished for a loyal customer, and the customer cannot farm bonuses by topping up again and again.
- Not stackable. One code, one bonus, one customer. No combining two codes.

### Other extras a worker can offer (no cost to the operator)
- Free setup help: install WireGuard, scan the QR, test the connection.
- Priority support from that worker.
- A local-language walkthrough of the Cash App → BTC → MetaMask → USDC guide.
These cost the worker time, not the operator money, and they are the real reason a customer would use a worker's code instead of the owner's — a human helping them get online.

## Abuse — and how each control deters it

| Abuse | How it works | Control |
|---|---|---|
| Self-referral | Worker signs up with their own code, buys GB, pockets commission | No commission if the customer's wallet / email matches the worker's wallet / email. Admin flag on match. |
| Fake accounts | Worker creates 10 fake customers, buys $10 each, pockets $15 | Commission vests only after payment is confirmed on Polygon **and** the customer has actually used GB (>0 GB used) **and** 7 days have passed with no refund. Fake accounts that never use GB earn $0. |
| Code sharing / public posting | Worker posts their code publicly, strangers use it, worker gets commission for traffic they did not bring | Code is attribution, not a discount — there is no reason for a stranger to hunt for a worker's code over the owner's pre-filled code. Bonus is first-purchase only, so a shared code cannot be farmed repeatedly. |
| Discount farming | 50%-off code used to buy cheap GB and resell it | No discount codes. Rejected. |
| Poaching | Worker changes a customer's code to theirs | Code is locked at sign-up. It cannot be changed by the customer, the worker, or the admin without a logged, two-person override. |
| Refund farming | Buy, get commission, refund the purchase, keep the commission | No commission on refunded sales. If a sale is refunded, the commission is clawed back from the worker's pending balance before it is paid. Commission is only paid monthly, after the vesting period. |
| One customer, many codes | Customer uses a different code on every top-up | Attribution is per customer, not per sale. The first code owns the customer for the commission window. |
| Worker collusion | Two workers swap codes to double-claim | One code per customer, one worker per code, audit log shows who created which code and when. |
| Uncapped payout | A worker brings a flood and the operator owes more than the profit | 25% attributable-profit cap per worker per month (above). Admin can also freeze a worker's code instantly. |
| Owner-code overshadowing | Everyone uses the owner's code, workers earn nothing | That is expected for main-site traffic. Workers earn only on customers they actually bring in via their own code. Their incentive is the 4 GB bonus + human help, not a discount. If a worker brings no one, they earn nothing — that is the point of a commission, not a salary. |

## Tracking — what must be recorded for every sale

No commission is paid on a sale that is not in this ledger. The ledger is append-only.

| Field | Example |
|---|---|
| Sale ID / transaction hash | Polygon tx hash for the USDC payment |
| Customer wallet + email | 0x… / customer@example.com |
| Admission code | `WORKER-07` |
| Worker | Name / worker ID tied to that code |
| GB bought | 40 GB (+ 4 GB bonus, if first purchase via a worker code) |
| Amount paid | $10 USDC on Polygon |
| Commission rate | 15% of revenue |
| Commission earned | $1.50 |
| Bonus GB cost (deducted) | $1.00, if bonus applied |
| Commission net | $0.50 |
| Status | pending → vested → paid / clawed back / capped |
| Vesting date | Payment date + 7 days, and only if GB used > 0 and no refund |
| Cap check | Attributable profit this month, 25% cap, amount paid vs cap |
| Payout | Date, amount, USDC tx hash to the worker's wallet |

### Views
- **Admin (control panel):** all workers, all codes, all sales, commission earned / vested / paid, cap remaining per worker, abuse flags, freeze / unfreeze a code, export the ledger as CSV.
- **Worker (read-only, own data only):** their code, their customers (count, not other workers' customers), their sales, their commission earned / vested / paid, their cap. They cannot see other workers, other customers, or operator revenue.
- **Customer (portal):** they see their own code, their GB, their bonus if any. They do not see the worker's commission.

### Payout rules (to be ruled on)
- Paid monthly, in USDC on Polygon, to the worker's registered wallet.
- Minimum payout: $10 (so a worker with $0.50 net does not get a $0.50 transfer with a gas fee bigger than the payout — it rolls forward).
- No payout while a worker is frozen, or while a sale is under an abuse review.

## Rulings to pick

### Ruling C1 — Commission base
- A) 15% of revenue per verified sale (recommended).
- B) 15% of profit per sale.
- C) Flat $1.50 per 40 GB sale (same as A at $10, but does not scale if the price ever changes).
- Ruling: ___

### Ruling C2 — The 25% cap
- A) Per worker, per month: commission cannot exceed 25% of the attributable profit from that worker's sales (recommended).
- B) Global pool: total commission to all workers cannot exceed 25% of total profit that month.
- C) No cap — 15% is the only limit.
- Ruling: ___

### Ruling C3 — Admission code vs promo code
- A) Admission code only, no discount codes at all (recommended).
- B) Admission code + a small discount code (e.g. 10% off) for workers.
- C) Promo codes allowed, including 50% off.
- Ruling: ___

### Ruling C4 — How long does a worker earn on a customer?
- A) First purchase + next 2 top-ups, or 90 days, whichever comes first — then the customer becomes the operator's (recommended).
- B) Forever, on every top-up that customer ever makes.
- C) First purchase only.
- Ruling: ___

### Ruling C5 — Worker bonus to the customer
- A) 4 GB bonus (10%) on first purchase only, funded from the worker's commission (recommended).
- B) No bonus — worker code gives the same 40 GB, worker's incentive is human help only.
- C) Bigger bonus, e.g. 8 GB (20%), funded from the worker's commission (worker net goes to $0 or negative — do not pick this without changing the commission rate).
- Ruling: ___

### Ruling C6 — Vesting and payout
- A) Commission vests 7 days after payment, only if GB was used and no refund; paid monthly in USDC on Polygon, minimum $10 payout (recommended).
- B) Commission vests immediately on payment, paid weekly.
- C) Commission vests 30 days after payment.
- Ruling: ___

### Ruling C7 — Who is a commission worker?
- A) Invite-only, admin creates the code and the worker account. No public sign-up to become a worker.
- B) Anyone can apply in the portal, admin approves.
- C) Anyone can generate a code themselves.
- Ruling: ___

## Blockers — decide these first
1. **C1** — 15% of revenue, or 15% of profit?
2. **C3** — Admission code only, or promo codes too? (50% off is in C, and it is not recommended.)
3. **C5** — 4 GB bonus from the worker's commission, or no bonus?
4. **C4** — How long does a worker earn on a customer — 3 purchases / 90 days, forever, or first purchase only?

## Next step
Pick the four blockers. Then apply the commission ledger to both apps: the portal (admission code at sign-up, bonus GB on first purchase, customer sees their code) and the admin panel (worker management, code freeze, commission ledger, cap check, payout). Do not build a promo-code field — if C3 = A, there is no promo code to build.
