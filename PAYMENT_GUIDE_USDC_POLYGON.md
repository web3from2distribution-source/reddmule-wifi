# How to Pay — USDC on Polygon Only

**Rule: we accept USDC on the Polygon network, and that is all.**
No BTC, no cash, no other coin, no USDC on Ethereum or any other network — only USDC on Polygon.

**Minimum pack: $3 USDC = 10 GB of Wi-Fi GB**
- Price: $0.30 / GB
- Standard pack: $12 USDC = 40 GB (40 GB × $0.30)
- With a 5-digit worker code: $12 USDC = 44 GB (+10% GB)
- Small packs: $3 = 10 GB, $6 = 20 GB (11 GB / 22 GB with a worker code)
- The amount quoted is what we must *receive* in USDC, after all fees. Buy a little extra BTC at the start — $14–$17 worth for a $12 pack — so fees don't drop you below the pack price at the end.

BTC is not the payment. BTC is only a step on the way to getting USDC on Polygon, for customers who start with dollars in Cash App.

---

## The path, in one line

Cash App dollars → BTC in Cash App → BTC in MetaMask → USDC on Polygon in MetaMask → pay us in USDC on Polygon

---

## Step 1 — Buy BTC in Cash App

Cash App is US-only, and Bitcoin is the only crypto it supports.

1. Open Cash App → Money tab → Bitcoin.
2. Verify your identity first if asked — name, date of birth, Social Security number, sometimes photo ID.
3. Tap **Buy**, enter an amount in dollars. Buy **at least $14–$17** for a $12 pack, to cover the fees in the later steps, so at least $12 USDC arrives at the end. For a $3 pack, buy at least $5–$6.
4. Check the confirmation screen — price, fee, and how much BTC you get — then confirm with PIN / Face ID.
5. The BTC now sits in your Cash App Bitcoin wallet. It is held by Cash App until you withdraw it.

## Step 2 — Send that BTC from Cash App to BTC in MetaMask

MetaMask now supports native Bitcoin (added December 2025). Update MetaMask first — older versions don't have it.

1. Open MetaMask (extension or mobile app) and update it to the latest version.
2. Open your account / address list and select **Bitcoin**. MetaMask creates a native Bitcoin address for that account.
3. Copy that Bitcoin address. It starts with `bc1…` — it is **not** a `0x…` Ethereum address.
4. In Cash App: Money → Bitcoin → **Send / Withdraw**.
5. Paste the MetaMask Bitcoin address, or scan its QR code. Double-check it character by character — a wrong address can lose the funds.
6. Enter the amount, choose the speed. Standard is free but slower (can take up to 24 hours, batched); rush / priority costs a fee and is faster.
7. Confirm. Wait for the Bitcoin network to confirm it. It should then show as BTC in your MetaMask Bitcoin account.

Do NOT send BTC to a MetaMask `0x…` address. That is an Ethereum address, not a Bitcoin address.

## Step 3 — Move BTC in MetaMask to USDC on Polygon

BTC lives on the Bitcoin network. It can't be spent on Polygon as-is — it has to be bridged / swapped across chains into USDC on Polygon.

In MetaMask, use its cross-chain Swap / Bridge:

1. In MetaMask, open **Swap / Bridge**.
2. From: **BTC on Bitcoin**. To: **USDC on Polygon**.
3. Enter the amount. Check the quote carefully: the rate, the bridge fee, and the **minimum you will receive** on Polygon.
4. Make sure the destination is your own MetaMask Polygon address — the same wallet, on the Polygon network.
5. Confirm the swap in MetaMask. Wait for it to complete. You should now hold USDC on Polygon in MetaMask.

If the bridge instead delivers **WBTC on Polygon** (wrapped BTC), do one extra swap on Polygon: in MetaMask Swap, or on a Polygon DEX such as Uniswap / QuickSwap, swap WBTC → USDC on Polygon, and check you receive at least $12 USDC for a 40 GB pack ($3 for 10 GB, $6 for 20 GB).

Keep a little POL (Polygon's gas token, formerly MATIC) in your MetaMask Polygon account to pay for the final payment transaction. Without gas, the USDC can't move. A few dollars' worth is plenty for a $12 payment.

## Step 4 — Pay us in USDC on Polygon

1. In MetaMask, switch the network to **Polygon**.
2. Send USDC to the payment address we give you for your order — **only** on Polygon, **only** USDC.
3. Check before you send:
   - Network: **Polygon** — not Ethereum, not Bitcoin, not any other network
   - Token: **USDC on Polygon** — official contract `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359F4`
   - Amount: **at least $12 USDC** for 40 GB ($12 for 44 GB with a worker code), or $3 for 10 GB / $6 for 20 GB — at $0.30/GB
   - Address: the exact payment address we gave you, checked character by character
4. Send, wait for confirmation on Polygon, then send us the transaction hash. Once we see $12+ USDC received on Polygon, we credit 40 GB (44 GB with a worker code, or more, at $0.30/GB) to your Wi-Fi GB balance and send your WireGuard QR code.

---

## Safety checklist — read before you send anything

- **Test with a small amount first if you can**, then send the rest once you see it arrive.
- **Never share your MetaMask seed / recovery phrase with anyone**, including us. We will never ask for it. Store it offline, on paper, not in a screenshot or email.
- **Never send to a `0x…` address when the app asks for a Bitcoin address**, and never send BTC to a Polygon address. Wrong network = lost funds.
- **BTC price moves** between Step 1 and Step 3. That's why you buy $14–$17 of BTC for a $12 USDC payment — if the price drops, you still land at $12 USDC or more.
- **Fees at every step**: Cash App buy fee / spread, Cash App withdrawal speed fee, bridge / swap fee, Polygon gas. The pack price is what must *arrive* as USDC, not what you start with.
- **Keep your receipts**: Cash App confirmation, MetaMask transaction hash for the BTC send, bridge / swap confirmation, and the final USDC payment hash. If anything goes missing, those are what support needs, along with the time it happened.

---

## Quick example

- You want 40 GB.
- Buy $17 of BTC in Cash App.
- Withdraw it to your MetaMask Bitcoin address.
- Swap it in MetaMask to USDC on Polygon. After fees, say you receive $15.80 USDC.
- Pay $12 USDC on Polygon for 40 GB. You keep $3.80 USDC in your wallet for next time, or pay $15 for 50 GB instead.

## What we do NOT accept

- BTC sent directly to us — no
- USDC on Ethereum, Base, Solana, or any network other than Polygon — no
- Cash App dollars, bank transfer, or card — no, use the path above to turn them into USDC on Polygon first
- Any amount under the pack price received — no, the smallest pack is $3 for 10 GB
