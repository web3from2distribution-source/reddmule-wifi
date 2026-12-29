# Blockchain in this design — where it is, and where it could go

Date: 2026-12-27
Project: Wi-Fi GB (name TBD) — 40 GB for $10, USDC on Polygon, WireGuard full tunnel via an Israeli server.

## Where blockchain is implemented today

Only in one place: **payment**.

1. **Payment rail — USDC on Polygon only.** Customers pay $10+ USDC on Polygon to the operator's payment address. That is the only accepted payment. The portal records the Polygon transaction hash, the admin verifies it on Polygon, then credits GB.
2. **Wallet as account.** Customers sign up with their Polygon wallet address. No card processor, no bank, no merchant-of-record in v1.
3. **On-ramp teaching — BTC is not a payment, it is a lesson.** Cash App dollars → BTC → MetaMask → Polygon → USDC on Polygon. That path is in the payment guide (`PAYMENT_GUIDE_USDC_POLYGON.md`) and in the portal's How-to-pay guide. Teaching a customer to move BTC around is, in the user's words, good for a starter — it is the onboarding funnel, not the product.

Everything else is **off-chain, on purpose, in v1**:
- GB balances: off-chain ledger in the portal / control panel database, derived from payments and from `wg show wg0 transfer` metering.
- Metering: off-chain daemon, every 60 seconds, disables a peer at zero.
- WireGuard keys: off-chain, server-generated, per user.
- Commission ledger: off-chain, append-only, in the admin panel.
- Admission codes: off-chain codes in the portal / admin database.
- No smart contract for Wi-Fi GB has been written or deployed. The only smart contract in this workspace is the Chinese Checkers escrow contract (`ChineseCheckersEscrow.sol`), which is a different app, is not wired into the Wi-Fi GB portal or control panel, and has never been deployed.

That matches DECISIONS.md Ruling 10, recommendation A: blockchain for payment + GB credits only, metering stays off-chain. In the builds as delivered, even the GB-credit part is off-chain — the blockchain stops at the USDC payment and its transaction hash.

## Where blockchain could improve the technology — and what it costs

### 1. On-chain GB credits (the next step, v2)
- **What:** Pay $10 USDC, a smart contract mints 40 GB of credit to the customer's wallet (an ERC-20-style credit, or an NFT pass). The WireGuard server checks the on-chain credit balance before it lets a peer connect, instead of checking a database row.
- **Improvement:** Credits become portable and auditable. A customer can prove on Polygonscan that they paid and hold 40 GB. The operator cannot silently edit a balance — a change is a visible on-chain transaction. The portal and the control panel no longer have to trust each other's databases; they both read the same chain.
- **Cost:** A contract to write, audit, and deploy; gas per mint / burn (small on Polygon, but not zero); the server must read the chain reliably; a chain outage or a contract bug can block all customers. Metering still has to happen off-chain every 60 seconds — putting every byte on-chain would be slow and expensive.

### 2. Automatic commission splits (v2, with the admission codes)
- **What:** The payment contract splits a $10 payment on receipt: $8.50 to the operator, $1.50 to the worker whose admission code was used (or $0.50 to the worker + $1 of bonus GB to the customer, per the commission design). The 25% attributable-profit cap and the 7-day vesting can be enforced by the contract holding the worker's share until it vests.
- **Improvement:** No monthly manual payout, no spreadsheet, no "did I get paid?" dispute. The worker can see their commission on-chain the moment a sale happens. The cap is code, not a promise.
- **Cost:** The contract must know which code maps to which wallet, and must handle refunds (clawback) and the cap. A bug here pays the wrong person automatically.

### 3. Escrow for GB (v2/v3, trustless prepay)
- **What:** Like the Chinese Checkers escrow, but for GB: the customer deposits USDC into a contract, the contract releases it to the operator as GB is used, and refunds unused GB automatically if the service is down or the customer cancels.
- **Improvement:** The customer does not have to trust the operator to refund unused GB, and the operator does not have to trust the customer to pay. Disputes are settled by the contract's rules, not by a support ticket.
- **Cost:** The contract needs a trusted source for "GB used" — that is an oracle problem. The metering daemon is still off-chain, so the contract is only as honest as the daemon that reports usage to it. This is the most complex option, and it needs an independent audit before real money.

### 4. Metering proofs (v3, auditability)
- **What:** Keep metering off-chain every 60 seconds, but publish a daily Merkle root / commitment of all usage on-chain. A customer can prove "I used 12 GB, not 40 GB" against that root.
- **Improvement:** Disputes about usage become checkable by anyone, without putting every byte on-chain.
- **Cost:** More engineering for a dispute that, in a 5–10 user pilot, is solved by a support ticket and a metering log.

### 5. Wallet sign-in, no passwords (v2, easy win)
- **What:** Sign in with your wallet (sign a message with MetaMask) instead of email + password.
- **Improvement:** No passwords to leak or reset, identity is the same wallet that paid, and it matches how the customer already pays.
- **Cost:** Low. This is the cheapest blockchain improvement after payment itself.

### 6. What blockchain does NOT help with
- **Speed / throughput:** WireGuard forwarding, port speed, and concurrent users are server problems. A chain does not make the tunnel faster.
- **Real-time metering:** Checking `wg show transfer` every 60 seconds cannot be done on-chain at a sane cost. Keep it off-chain.
- **Abuse / spam:** Blocking SMTP, suspending a peer, and answering a provider abuse notice are operator actions. A chain does not stop abuse.
- **Nigeria licensing, tax, or legal status:** A contract does not create a legal entity or an NCC licence.

## Recommendation — keep it simple for the starter

Yes, keep it simple in v1. The teaching is the product's onboarding, not a distraction from it:

- **v1 (now):** USDC on Polygon only, off-chain ledger and metering, and the Cash App → BTC → MetaMask → USDC guide front and centre in the portal. A customer who learns to move BTC to USDC on Polygon has learned the exact skill they need to pay you, and to use any Polygon app afterwards. That is a real, useful lesson, and it costs you no contract, no audit, and no gas.
- **v2 (after the pilot proves people will pay $10 for 40 GB):** on-chain GB credits + automatic commission splits + wallet sign-in. Those three are the highest value per unit of complexity, and they directly fix the two trust problems in v1: "did the operator really credit my GB?" and "did the worker really get paid?"
- **v3 (only if volume justifies it):** escrow + metering proofs, with an independent audit first. Do not build escrow before the pilot, and do not put real money through a new contract without an audit — the Chinese Checkers escrow went through exactly that discipline (compile, Slither, 60/60 functional checks, testnet first, no mainnet yet).

## Ruling to add
- **Ruling B1 / Ruling 32 in DECISIONS.md — Blockchain scope:** A) v1 payment only, off-chain ledger/metering — **RULED: A, 2026-12-27. User: "v1 is safe. no need to exaggerate."** B) v2 on-chain GB credits + automatic commission splits, after the pilot. C) Blockchain for everything from day one (not recommended).
- Ruling: **A**
- User clarification 2026-12-27: in the contract-gated (v2) design, the smart contract must tell the Israeli server it is **one user, not many** — one wallet = one WireGuard peer = one user per $10/40GB payment. The server must create exactly one peer per paying wallet, and must not let one payment serve many users.
