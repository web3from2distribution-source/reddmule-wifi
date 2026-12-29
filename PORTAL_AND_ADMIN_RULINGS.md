# Customer Portal + Admin Control Panel — Rulings

**Project name: ___ (to be chosen — see the Name options in DECISIONS.md)**
Working name until then: Wi-Fi GB — 40 GB for $10, USDC on Polygon, WireGuard full tunnel via an Israeli server.

Date: 2026-12-27
Apps: Wi-Fi GB Customer Portal (slug `wi-fi-gb-customer-portal`) and Wi-Fi GB Control Panel / Admin Panel (slug `wi-fi-gb-control-panel`)
Rule: separate repos, separate apps, connected — they share the same users, WireGuard peers, Wi-Fi GB balances, payments, and metering data.

This is different from the user's other apps. Those have no admin privileges. This one is a set Wi-Fi provider — the operator is selling internet transit to paying customers. That means the admin panel must have real power: to create and kill access, to take money, to refund it, to cut a user off, to shut a server down, and to see abuse before the provider does. It also means those powers need guardrails, audit logs, and limits, or one mistake can cut off every customer, lose money, or get the server terminated.

How to use this list: for each Ruling, pick ONE choice (A, B or C). A ruling is final for the build until the user changes it in writing. "My recommendation" is the simple, secure, lowest-cost option — it is not a ruling until the user picks it. Items marked **DECIDED** are already decided in this conversation and are not to be re-opened here unless the user says so.

---

## Already decided — do not re-decide here

- **Product:** Wi-Fi GB only, for now. Cell-data GB and storage GB-year are parked, separate products, separate balances, not mixed in.
- **Price:** $0.25/GB flat, worldwide. Strictly **40 GB for $10 per user**, minimum top-up $10. No smaller top-ups.
- **Payment:** USDC on the Polygon network, and that is all. BTC is not accepted as payment — it is only a step in the on-ramp guide (Cash App → BTC → MetaMask → Polygon → USDC on Polygon).
- **Routing:** Full tunnel, AllowedIPs = 0.0.0.0/0, ::/0, DNS 1.1.1.1 / 8.8.8.8.
- **Metering:** `wg show wg0 transfer` every 60 seconds, deduct from Wi-Fi GB balance only, disable peer at zero, re-enable on top-up.
- **Keys:** Per-user WireGuard keypair, server-generated, one config + QR per purchase, revocable per user. No shared key.
- **Admin access:** Operator-only. No customer, no viewer, no guest can open the admin panel.
- **Separation:** Each app has its own repo. Portal and admin are connected, not merged.
- **Provider:** Not bought yet. No server is rented, no money is being taken. Quote emails are written but NOT sent — verify provider details online first.

---

## Part A — Customer Portal rulings

### Ruling P1 — Who can sign up, and how?
- A) Anyone, worldwide, with an email + a wallet address. No ID, no phone.
- B) Email + wallet only for the closed pilot (5–10 trusted users, by invite code). Public sign-up later.
- C) Email + wallet + phone / ID verification from day one.
- My recommendation: B for the pilot, then A for public launch. C adds friction and a data-protection burden before there is any volume to justify it.
- Ruling: ___

### Ruling P2 — What does a customer see on their dashboard?
- A) Balance in GB and in $ value, GB used this period, days / sessions, current peer status (active / cut off at zero / suspended), and their WireGuard QR + config download.
- B) A only, plus full usage history (per day, per session, GB in/out) and payment history with transaction hashes.
- C) Balance only — no history, no QR after first download.
- My recommendation: B. A customer who cannot see what they used and what they paid for will open a support ticket for every top-up. C makes the QR unrecoverable if they lose their phone.
- Ruling: ___

### Ruling P3 — How does a customer buy / top up?
- A) Buy a fixed pack only: 40 GB for $10, 80 GB for $20, 200 GB for $50 — all $0.25/GB, minimum $10.
- B) Any amount $10 and up, in $5 steps ($10, $15, $20…), credited at $0.25/GB.
- C) Subscription: $10/month auto-charged for 40 GB, renews until cancelled.
- My recommendation: A for the pilot — one pack, one price, one QR flow, no subscription billing to build or cancel. B later if customers ask for odd amounts. C only after the pilot proves people renew.
- Ruling: ___

### Ruling P4 — What happens at zero GB?
- A) Peer is disabled immediately, customer sees "Out of GB — top up to reconnect", QR/config stay visible, top-up re-enables the same peer automatically.
- B) Peer is disabled, and the customer must request a new QR/config after topping up.
- C) Grace period: 100 MB free overdraft, then disabled.
- My recommendation: A. B punishes a paying customer for topping up. C lets every user burn free GB and complicates metering.
- Ruling: ___

### Ruling P5 — Can a customer manage their own keys?
- A) Yes: download QR/config, regenerate a new key (old one dies immediately), revoke their own peer if their phone is lost.
- B) Download only — only the admin can regenerate or revoke.
- C) No download after first view — QR shown once, then only in the admin panel.
- My recommendation: A. A lost phone with a live key is an abuse risk, and the customer should be able to kill it without waiting for the admin. Regeneration must be confirmed and logged.
- Ruling: ___

### Ruling P6 — What payment guidance does the portal show?
- A) The full Cash App → BTC → MetaMask → Polygon → USDC on Polygon guide, in the portal, with the $10 minimum and the "buy $12–$15 of BTC so fees don't drop you below $10 USDC" warning.
- B) "Pay $10+ USDC on Polygon to this address" only, with a link to the guide.
- C) No guidance in the portal — support sends it on request.
- My recommendation: A. This is the whole on-ramp for a customer who has never used crypto. Hiding it creates a support queue. The guide file is `PAYMENT_GUIDE_USDC_POLYGON.md`.
- Ruling: ___

### Ruling P7 — Can a customer get a refund?
- A) No refunds once GB is credited, except if the service was down / the GB was never usable. Refund is in USDC on Polygon, to the wallet that paid, for the unused GB only.
- B) Full refund within 24 hours of purchase, unused GB only, same rule as A after that.
- C) No refunds at all, ever.
- My recommendation: A. C will lose a dispute every time the server is at fault. B is fairer, but needs a clock and a record of what was used in those 24 hours — build it only if you want it.
- Ruling: ___

### Ruling P8 — What can a customer change about their account?
- A) Email, wallet address for refunds, and password / sign-in method. Nothing else.
- B) A, plus their display name and notification preferences (email on low balance, on cutoff, on top-up).
- C) Nothing — account is fixed at sign-up, admin changes everything.
- My recommendation: B. Low-balance and cutoff emails are the difference between a customer topping up and a customer thinking the service died.
- Ruling: ___

### Ruling P9 — Support in the portal
- A) In-portal ticket / message, with the checklist: wallet/account, best noted time, what happened.
- B) Email only, no in-portal ticket.
- C) WhatsApp / phone.
- My recommendation: A for the pilot. It keeps the ticket next to the customer's balance and usage, so the admin can see what happened without asking for it twice.
- Ruling: ___

### Ruling P10 — What does the portal NEVER show a customer?
- A) Other customers, other customers' balances or usage, server IPs / provider details, admin notes, abuse flags on other users, or the operator's wallet / revenue.
- B) A, plus their own raw WireGuard public key is hidden (QR only).
- My recommendation: A is non-negotiable. B is a choice — showing the customer their own public key helps advanced users, hiding it does not hurt beginners.
- Ruling: ___

---

## Part B — Admin Control Panel rulings

This panel is the provider's control room. Unlike the user's other apps, it must have admin privileges — and they must be complete, logged, and reversible where money or access is involved.

### Ruling A1 — Who is an admin, and how many?
- A) One admin only: the owner/operator. One login, one key, no other accounts.
- B) Owner + one trusted operator, with separate logins and separate audit trails.
- C) Owner + operators + read-only viewers (e.g. Exodus, a collaborator, can see but cannot change anything).
- My recommendation: A for the pilot. B when the pilot needs cover while the owner is away. C only with a real read-only role that cannot top up, refund, revoke, or change a price — a viewer who can click "refund" is not a viewer.
- Ruling: ___

### Ruling A2 — How does the admin sign in?
- A) Email + strong password + a second factor (authenticator app), plus an allow-list of devices / IPs if possible.
- B) Email + password only.
- C) A hardware key / passkey only.
- My recommendation: A. This panel can move money and cut off every customer. Password-only is not enough for a provider panel.
- Ruling: ___

### Ruling A3 — What is logged, and can it be deleted?
- A) Every admin action is logged forever (or 2 years minimum): who, when, what, before/after value, customer affected. Logs cannot be edited or deleted from the panel — only exported.
- B) Logs kept 90 days, admin can clear them.
- C) No admin action log — only payment and metering logs.
- My recommendation: A, non-negotiable for a provider. If a refund, a balance change, or a revocation is disputed, the log is the only proof. B/C leave the operator with no defence.
- Ruling: ___

### Ruling A4 — Are dangerous actions confirmed, and can they be undone?
- A) Two-step confirm for: refund, balance change, revoke key, suspend customer, suspend server, change price, change a cap. Refunds and balance changes are reversible only by a second, logged, opposite entry — never by editing the original.
- B) Confirm only for refunds and server shutdown. Everything else is one click.
- C) No confirms — speed over safety.
- My recommendation: A. One wrong click on "revoke all" or "change price to $0.01" should not be possible in a single tap.
- Ruling: ___

### Ruling A5 — Can the admin change the price?
- A) Yes, but a price change applies only to new purchases, never to GB already bought. Old balances keep the price they were bought at.
- B) Yes, and it reprices existing balances too.
- C) No — price is fixed in code, only a new build changes it.
- My recommendation: A. B is a retroactive change to a customer's paid balance. C is safe but slow if the provider quote forces a price change.
- Ruling: ___

### Ruling A6 — Can the admin give free GB, credit, or a discount?
- A) Yes: manual credit (test users, goodwill, service outage), with a reason, an amount, and an expiry. Logged, and shown to the customer as "Credit — [reason]".
- B) No free GB — every GB must be paid for in USDC.
- C) Yes, unlimited and unlogged.
- My recommendation: A. A pilot needs test GB and outage goodwill. C is how free GB leaks until the server is full of unpaid users.
- Ruling: ___

### Ruling A7 — Refunds from the admin side
- A) Refund unused GB only, in USDC on Polygon, to the wallet that paid, at $0.25/GB. Used GB is never refunded. Refund disables / reduces the balance first, then pays — never pay first.
- B) Refund any amount the admin types, to any wallet the admin types.
- C) No refunds from the panel — refunds are manual, outside the panel.
- My recommendation: A. B is a way to send money to the wrong wallet. C leaves no record of the refund next to the customer's balance.
- Ruling: ___

### Ruling A8 — What happens when the provider sends an abuse notice?
- A) Admin gets an alert in the panel + email, can suspend that one peer immediately, can see that peer's recent usage (GB, time, not content), and can reply / resolve the notice in the panel with a note.
- B) Alert only — suspension is manual outside the panel.
- C) Auto-suspend the peer on any provider notice, no admin review.
- My recommendation: A. C will suspend innocent users on a false notice. B is too slow if the provider gives a short deadline before terminating the server.
- Ruling: ___

### Ruling A9 — Server controls in the panel
- A) Full server levers: start / stop / restart WireGuard, add a server, switch a customer to another server, set the global speed cap, set per-user speed caps, block a port / protocol globally, and a global kill-switch that disables all peers at once (for a provider termination or a breach).
- B) Read-only server health: CPU, RAM, speed, uptime, active peers. No start/stop, no kill-switch.
- C) No server controls in the panel — server is managed by SSH only.
- My recommendation: A. A provider who cannot stop their own server from the panel is not in control of their own service. The kill-switch must be two-step confirmed and logged, and must be reversible.
- Ruling: ___

### Ruling A10 — How are new servers / upgrades handled?
- A) Panel shows the upgrade triggers (speed < ~10 Mbps at peak for ~2 weeks, >40 concurrent users, CPU >70–75%, RAM >80%, 400–500 GB/month sold) and the next server to buy, but the admin buys / adds the server — the panel does not rent servers by itself.
- B) Panel rents / provisions the next server automatically when a trigger is hit.
- C) No upgrade view — admin watches the numbers and decides outside the panel.
- My recommendation: A. B would spend the operator's money without a human checking the quote first. That is the opposite of the "verify in writing before you buy" rule.
- Ruling: ___

### Ruling A11 — Money the admin can see and move
- A) See: revenue, profit (revenue − server cost − any fees), GB sold, GB used, refunds, credits, outstanding balances. Move: refunds only (Ruling A7). No other money movement from the panel — no paying the provider, no withdrawing to a personal wallet, from inside the panel.
- B) A, plus pay the provider and withdraw profit from the panel.
- C) See revenue only, no money movement at all.
- My recommendation: A. The panel is for running the service, not a wallet. Paying a provider or withdrawing profit from the same panel that can be phished is a second attack surface for no benefit.
- Ruling: ___

### Ruling A12 — What the admin can see about a customer — and what they cannot
- A) See: email, wallet address, GB balance, GB used, peer status, payment history, support tickets, abuse flags. Cannot see: browsing history, DNS queries, traffic content, or any other customer's data mixed into this customer's view.
- B) See everything, including traffic content / DNS, for abuse investigation.
- My recommendation: A, non-negotiable. The metering log is bytes + timestamps only (see DECISIONS.md Ruling 12). A provider that reads customer traffic breaks the privacy promise and creates liability. Abuse is handled by GB volume, speed, ports, and provider notices — not by reading content.
- Ruling: ___

---

## Part C — Exact admin controls and levers

Every lever below must exist in the admin panel, with the guardrail shown. If a lever is missing, say so in writing — do not assume it is there.

### 1. Identity and access
| Lever | What it does | Guardrail |
|---|---|---|
| Admin sign-in (2FA) | Owner/operator signs in; session expires, re-auth for money actions | No shared admin password; no password-only sign-in for money actions |
| Add / remove admin | Add a second operator, or remove one | Removing the last admin is blocked; removal revokes their sessions immediately |
| Read-only viewer | See dashboards, no changes | Cannot top up, refund, revoke, suspend, change price, or export customer wallets |
| Session list | See active admin sessions, kill any session | Killing your own session signs you out too |

### 2. Customers and peers
| Lever | What it does | Guardrail |
|---|---|---|
| Create customer | Add a customer (email + wallet), invite code for pilot | No customer without an email and a wallet on file |
| Suspend customer | Disable all their peers, stop all traffic, keep balance frozen | Two-step confirm; reason required; customer sees "Suspended — contact support" |
| Unsuspend customer | Re-enable peers, balance unchanged | Logged; if suspension was for abuse, note the resolution |
| Revoke one key | Kill one peer/config, issue a new QR on request | Two-step confirm; old key dies immediately, cannot be revived |
| Revoke all keys for a customer | Kill every peer for that customer | Two-step confirm; use only for a lost/stolen device or abuse |
| Regenerate QR/config | Issue a new config for a customer | Old config dies; customer is told to delete the old one |
| Delete customer | Remove the account, after balance is refunded or zeroed | Blocked if balance > 0 and no refund recorded; deletion is logged, metering history is kept for audit |
| Search / filter | Find by email, wallet, peer, status, balance | No bulk export of wallets/emails without a reason |

### 3. GB, balances, and billing
| Lever | What it does | Guardrail |
|---|---|---|
| View balance | GB remaining, GB used, $ value, expiry (if any) | Balance is ledger-derived — never edited by typing over it |
| Manual top-up / credit | Add GB for a paid USDC receipt, a test user, or goodwill | Amount + reason + receipt hash required; logged; shown to customer |
| Manual deduction | Remove GB for abuse / fraud / a billing error | Reason required; cannot take a balance below zero; customer is notified |
| Set price | Change $/GB for new purchases only | Two-step confirm; old balances keep old price; effective date shown |
| Set minimum top-up | Change the $10 / 40 GB minimum | Cannot go below $10 without a ruling change; portal must show the new minimum |
| Set per-user GB cap | Max GB one user can hold / buy at once | Prevents one user buying the whole server; default: no cap in pilot, cap added on abuse |
| Set per-user speed cap | Max Mbps per peer | Default: no cap in pilot; cap is the lever for a heavy user, not a punishment for all |
| Refund unused GB | Pay back unused GB in USDC on Polygon to the paying wallet | Balance is reduced first, then paid; used GB never refunded; two-step confirm |
| View revenue / profit | Revenue, server cost, profit, GB sold/used, refunds, credits | Profit = revenue − server cost; server cost is entered by the admin, not guessed |

### 4. Payments
| Lever | What it does | Guardrail |
|---|---|---|
| Payment address | The USDC-on-Polygon address customers pay to | Change requires two-step confirm + a test payment; old address is kept in history |
| Verify a payment | Mark a USDC receipt as verified, credit the GB | Only after the transaction is confirmed on Polygon; amount must match $0.25/GB |
| Reject a payment | Mark a payment as wrong network / wrong token / under $10, do not credit | Customer is told why, and what to do next; funds are not kept |
| Payment history | Every payment: wallet, amount, token, network, hash, time, GB credited | No payment can be edited after crediting — only reversed by a logged refund |
| Payout / withdrawal | — | **No lever.** The panel does not move operator money out. See Ruling A11. |

### 5. Servers and network — the provider levers
| Lever | What it does | Guardrail |
|---|---|---|
| Server list | Every server: provider, plan, IP, port speed, CPU, RAM, uptime, active peers, GB served | One server is the pilot; others are added only after a written quote |
| Add a server | Add a new server (provider, IP, WireGuard port, keys) | Server is "standby" until health checks pass; no customers moved until then |
| Move a customer to another server | Re-issue their config on the new server, kill the old peer | Customer gets a new QR; old peer dies; move is logged |
| Start / stop / restart WireGuard | Start, stop, or restart the WireGuard service on a server | Two-step confirm for stop/restart; customers on that server are warned in the panel |
| Global kill-switch | Disable ALL peers on ALL servers at once | Two-step confirm + type-to-confirm; for provider termination, breach, or a legal order only; reversible, logged, and the reason is recorded |
| Global speed cap | Cap total throughput for a server | Prevents one server saturating the port; default: port speed |
| Block a port / protocol | Block outbound SMTP (25/465/587) by default; block other ports on abuse | SMTP block is non-negotiable in the pilot; any other block needs a reason and a log entry |
| Set DNS | DNS for customers (default 1.1.1.1 / 8.8.8.8) | Change is global — do not change it per customer |
| Health checks | CPU, RAM, speed, uptime, peer count, abuse alerts, last check time | Alert when CPU >70–75%, RAM >80%, speed <10 Mbps at peak, or >40 concurrent users |

### 6. Abuse, security, and takedowns
| Lever | What it does | Guardrail |
|---|---|---|
| Abuse alert inbox | Provider notices, with customer, time, and the notice itself | Every notice must be resolved with a note — "suspended", "false notice", "warned" — or it stays open |
| Suspend on abuse | Suspend one peer / one customer on a provider notice | See Ruling A8; suspension is reversible, reason is logged |
| Rate-limit new peers | Limit how fast new peers can be created | Prevents a flood of new keys after a suspension |
| Block an IP / wallet | Block a wallet address or an IP from signing up again | Use for fraud / abuse only; block is logged and can be lifted |
| Publish abuse contact | The abuse email / contact shown to the provider and to customers | Must be a real, monitored address |
| Audit log | Every admin action, with who/when/what/before/after | Cannot be edited or deleted from the panel; export only; keep 2 years minimum |

### 7. Pricing, products, and messages
| Lever | What it does | Guardrail |
|---|---|---|
| Edit portal text | Change the buy page, the payment guide link, the support text | No change to the $10 minimum or the USDC-only rule without a ruling |
| Edit support contact | Change the support email / number shown in the portal | Support (310) 795-6784 is the Chinese Checkers number — do NOT reuse it here unless the user rules it so |
| Send a message to a customer | Email / in-portal message to one customer | Logged; no bulk message without a reason |
| Send a message to all customers | Outage, price change, or maintenance notice | Two-step confirm; used for outages and price changes only, not marketing |

### 8. Data, logs, and export
| Lever | What it does | Guardrail |
|---|---|---|
| Export customers | CSV of customers, balances, status | No bulk wallet/email export without a reason; export is logged |
| Export payments / ledger | CSV of payments, refunds, credits, GB sold/used | This is the bookkeeping record — keep it |
| Export metering | CSV of GB used per user per day | Metering only — bytes + timestamps, no content |
| Backup / restore | Daily encrypted backup off-server, restore test | Restore is tested before public sale; a backup that has never been restored is not a backup |

### 9. Emergency levers — use rarely, log always
| Lever | When to use it | Guardrail |
|---|---|---|
| Kill-switch (all peers) | Provider termination, breach, legal order | Type-to-confirm, reason, log, reversible |
| Suspend a server | Server is abused / blacklisted / compromised | Move customers first if you can; if you cannot, suspend and tell them why |
| Freeze new sign-ups | Abuse flood, or the server is full | Portal shows "Sign-ups paused" — existing customers are not affected |
| Freeze all top-ups | Payment problem, or a pricing error | Existing balances keep working; no new money is taken until fixed |

---

## Part D — What the admin panel must NOT do

- **No viewing customer traffic content.** No browsing history, no DNS queries, no traffic content. Metering is bytes + timestamps only.
- **No editing history.** Payments, metering, and audit logs are append-only. A mistake is fixed by a new, logged, opposite entry — never by editing the old one.
- **No spending operator money from the panel.** No paying the provider, no withdrawing profit, no sending USDC to an arbitrary wallet, from inside the panel.
- **No customer-to-customer visibility.** A customer never sees another customer. An admin never shows one customer's data to another customer.
- **No shared admin login.** One admin, one login. A shared password means the audit log cannot say who did it.
- **No "unlimited" promises in the portal.** The portal sells GB, not unlimited internet. The server's "unlimited traffic" is a provider term, not a customer promise.

---

---

## Part E — Commission, admission codes, and tracking (added 2026-12-27)

Added to this existing list at the user's request on 2026-12-27. Full detail in `COMMISSION_TRACKING.md`. The same rulings also appear as Rulings 25–31 in `DECISIONS.md` — pick them in one place, and the other copy is updated to match.

Key specifics (do not re-decide here unless the user says so):
- No promo / discount codes in v1. A 50%-off code is rejected.
- Admission code, not promo code: sign-up / buy cannot move forward without a code, and that code gives credit to exactly one administrator / worker. The owner's code is pre-filled on the main website as the trust piece; workers have their own codes.
- Code is locked to a customer at sign-up forever. Every sale is attributed to exactly one code, in an append-only commission ledger.
- No commission on refunded sales, no commission on self-referral, no commission if the customer never used GB.

### Ruling C1 — Commission base (also Ruling 25 in DECISIONS.md)
- A) 15% of revenue per verified sale — $10 sale = $1.50 commission (recommended).
- B) 15% of profit per sale.
- C) Flat $1.50 per 40 GB sale.
- My recommendation: A.
- Ruling: **A — 15% of revenue per verified sale, picked 2026-12-28. At $12, $1.80 per sale.**

### Ruling C2 — The 25% cap (also Ruling 26)
- A) Per worker, per month: commission cannot exceed 25% of the attributable profit from that worker's sales (recommended).
- B) Global pool: total commission to all workers cannot exceed 25% of total profit that month.
- C) No cap — 15% is the only limit.
- My recommendation: A.
- Ruling: **C — No cap, picked 2026-12-28. 15% of revenue is the only limit.**

### Ruling C3 — Admission code vs promo code (also Ruling 27)
- A) Admission code only, no discount codes at all (recommended).
- B) Admission code + a small discount code (e.g. 10% off) for workers.
- C) Promo codes allowed, including 50% off.
- My recommendation: A.
- Ruling: **B — Admission code + a small discount, picked 2026-12-28. The "discount" is +10% GB, not a price cut: 5-digit worker/promo code, listed next to the account, $3/11 GB, $6/22 GB, $12/44 GB, permanent price for that account. No 50% off.**

### Ruling C4 — How long does a worker earn on a customer? (also Ruling 28)
- A) First purchase + next 2 top-ups, or 90 days, whichever comes first — then the customer becomes the operator's (recommended).
- B) Forever, on every top-up that customer ever makes.
- C) First purchase only.
- My recommendation: A.
- Ruling: **B — Forever, on every top-up that customer ever makes, picked 2026-12-28.**

### Ruling C5 — Worker bonus to the customer (also Ruling 29)
- A) 4 GB bonus (10%) on first purchase only, funded from the worker's commission: $10 pays, customer gets 44 GB, worker nets $0.50 (recommended).
- B) No bonus — worker code gives the same 40 GB, worker's incentive is human help only.
- C) Bigger bonus, e.g. 8 GB (20%), funded from the worker's commission.
- D) 4 GB bonus every time the worker's code is used, operator pays: $12 gets 44 GB every purchase, permanent price for that account, worker keeps full commission.
- My recommendation: A.
- Ruling: **D — 4 GB bonus every time, operator pays, picked 2026-12-28. $12 gets 44 GB every purchase, worker keeps full $1.80, operator funds extra 4 GB.**

### Ruling C6 — Vesting and payout (also Ruling 30)
- A) Commission vests 7 days after payment, only if GB was used (>0 GB) and no refund; paid monthly in USDC on Polygon, minimum $10 payout (recommended).
- B) Commission vests immediately on payment, paid weekly.
- C) Commission vests 30 days after payment.
- My recommendation: A.
- Ruling: **B — Commission vests immediately on payment, paid weekly, picked 2026-12-28.**

### Ruling C7 — Who is a commission worker? (also Ruling 31)
- A) Invite-only, admin creates the code and the worker account (recommended).
- B) Anyone can apply in the portal, admin approves.
- C) Anyone can generate a code themselves.
- My recommendation: A.
- Ruling: **A — Invite-only, admin creates the code and the worker account, picked 2026-12-28.**

### Commission admin levers — added with these rulings
- Create / freeze / unfreeze a worker code, instantly, with a reason, logged.
- Commission ledger in the admin panel: all workers, all codes, all sales, commission earned / vested / paid, cap remaining per worker, abuse flags, export as CSV.
- Worker view (read-only, own data only): their code, their customer count, their sales, their commission earned / vested / paid, their cap. No other workers, no other customers, no operator revenue.
- No payout while a worker is frozen, or while a sale is under abuse review.

## Blockers — decide these first

1. **Ruling A1** — One admin, or owner + operator, or owner + operator + read-only viewer?
2. **Ruling P1** — Invite-only pilot, or open sign-up?
3. **Ruling P3** — Fixed 40 GB packs only, or any amount $10 and up?
4. **Ruling P7 / A7** — Refund rule: unused GB only, or 24-hour full refund?
5. **Ruling A9** — Full server levers including the global kill-switch, or read-only health?
6. **Ruling C1 / 25** — 15% of revenue, or 15% of profit?
7. **Ruling C3 / 27** — Admission code only, or promo codes too?
8. **Ruling C5 / 29** — 4 GB bonus from the worker's commission, or no bonus?

## Next step

Pick the five blockers above. Then pick the rest of Part A and Part B in order. Once the rulings are picked, apply them to both builds — the control panel (already built, will need edits) and the customer portal (building now) — and do not build a lever that has not been ruled on.
