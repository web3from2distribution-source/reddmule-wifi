# INDEPENDENT AUDIT — Reddmule Wi-Fi v2 Smart Contracts

**Auditor:** independent audit subagent (not the author). I assumed the code
may have bugs, did not trust the author's test results or scan notes, and
verified everything from source, by re-running compile/tests/Slither myself
and by writing my own adversarial tests.

**Date:** 2026-12-29
**Scope:** `~/workspace/goals/kuok-server-wi-fi-gb-pilot/contracts/`
- `ReddmuleToken.sol` (480 lines) — Contract 1, ERC-20, 1 token = 1 GB, 18 decimals
  (renamed 2026-12-30 from `GBToken.sol`; §§1–19 below refer to it under its
  former name GBToken — same contract, wording-only rename, see §20)
- `AccessMetering.sol` (445 lines) — Contract 2, payment credit, commission,
  transfer gate, metered burn
- `MockUSDC.sol` (47 lines) — test-only fake USDC, never mainnet

**Deployment context (verified from DEPLOYMENT_PLAN.md / DECISIONS.md):**
mainnet only, NO Amoy rehearsal (user decision 2026-12-29). Contracts are
immutable, no proxy, no upgrade function. A mainnet bug needs a new
deployment + balance migration. R70 picked 2026-12-29: B+C. Pricing fixed
$0.30/GB ($3/10, $6/20, $12/40, $12/44 with worker code), commission 15%,
code locked to first wallet, 100 GB/week per wallet, 0.1 GB cutoff, one
wallet = one peer, metering off-chain (daemon calls `burnForUsage`).
Official Polygon USDC `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359`.

---

## VERDICT

### GBToken.sol: NOT SAFE
### AccessMetering.sol: NOT SAFE
### Overall: **NOT SAFE FOR MAINNET PILOT**

**Do not deploy to mainnet, even for a low-tier pilot, until F1 is fixed
and re-tested, and F2–F4 are fixed or formally accepted in writing with
mitigations.** F1 alone breaks the product after the first sale: the
contract cannot process a second normal sale. The author's 27 tests passed
because they over-funded the contract on every mint, which masked F1 —
see §5.

Findings by severity:

| Severity | Count | IDs |
|---|---|---|
| Critical | 1 | F1 |
| High | 3 | F2, F3, F4 |
| Medium | 8 | F5, F6, F7, F8, F9, F10, F11, F12 |
| Low | 7 | F13, F14, F15, F16, F17, F18, F19 |
| Informational | 3 | F20, F21, F22 |
| **Total** | **22** | |

No finding below is a copy of the earlier SCAN.md verdict. Slither was
re-run fresh (§4) and found only the same 2 informational items — Slither
does **not** catch F1–F12. They are logic / trust-model bugs, found by
reading the code and by adversarial testing.

---

## 1. Function inventory (who can call it, what state it changes)

### GBToken.sol

| Function | Caller | State changed |
|---|---|---|
| `constructor(owner_)` | deployer | `owner` (immutable), `minter = owner_` (see F3) |
| `setMinter(minter_)` | owner only | `minter` — anyone, any time, no timelock (F3, F10) |
| `setHook(hook_)` | owner only | `hook` — anyone, any time, no timelock (F3, F10) |
| `approve(spender, amount)` | anyone | `allowance[msg.sender][spender]` |
| `transfer(to, amount)` | anyone (holder) | `balanceOf` from/to, via `_transfer` + hook |
| `transferFrom(from, to, amount)` | approved spender | `allowance` (unless max), `balanceOf` from/to |
| `mint(to, amount, paymentHash)` | minter only | `totalSupply`, `balanceOf[to]`, via hook |
| `burn(amount)` | anyone (own balance) | `totalSupply`, `balanceOf[msg.sender]`, via `_burn` + hook |
| `burnFrom(from, amount)` | minter only | `totalSupply`, `balanceOf[from]` — **no 0.1 GB cutoff** (F3) |
| `_burn(from, amount, kind, refHash)` | internal | balances, hook check + record |
| `_transfer(from, to, amount, kind, refHash)` | internal | balances, hook check + record |
| `nonReentrant` guard | — | `_lock` (1↔2) on transfer/transferFrom/mint/burn/burnFrom |

### AccessMetering.sol

| Function | Caller | State changed |
|---|---|---|
| `constructor(usdc, token_, operator_, revenueWallet_)` | deployer | `usdc`, `token`, `owner=msg.sender`, `operator`, `revenueWallet` (all immutable except operator/revenue) |
| `gbForUsdc(usdcAmount)` | view, anyone | none — `(usdcAmount * 1e18) / 300_000` |
| `currentWeek()` | view | none — `block.timestamp / 7 days` (F8) |
| `isAccessAllowed(wallet)` | view | none — `!banned && balance > 0.1 GB` |
| `recordsLength()` | view | none |
| `mintForPayment(paymentHash, buyer, usdcAmount, codeHash)` | operator only | `paymentHashUsed`, `usdcCredited` (+= amount, never decreases — F1), `weeklyReceived[buyer]` (+= gb+bonus), worker code lock, USDC split out, `token.mint` |
| `burnForUsage(wallet, gbUsed)` | operator only | `weeklyBurned`, `token.burnFrom` — capped to 0.1 GB *here only* (F4) |
| `checkTransfer(from, to, amount, kind)` | token only, view | none — banned + weekly-receiver checks (kind 1/0/2) |
| `recordTransfer(from, to, amount, kind, refHash)` | token only | `weeklyReceived[to]` (kind 1 only), `records.push` (append-only) |
| `registerWorker(codeHash, worker)` | owner only | `workerCodes[codeHash]` |
| `freezeWorker(codeHash, frozen)` | owner only | `workerCodes[codeHash].frozen` (F7) |
| `setBanned(wallet, banned_)` | owner only | `banned[wallet]` (F5) |
| `setOperator(operator_)` | owner only | `operator` |
| `setRevenueWallet(revenueWallet_)` | owner only | `revenueWallet` (F18 in test A18) |
| `_safeTransfer(to, amount)` | private | USDC out via low-level `call` (F21) |

### MockUSDC.sol

`mint(to, amount)` — **anyone, no access control** (F19). `approve`,
`transfer`, `transferFrom` — standard mock. Test-only.

---

## 2. Findings

### F1 — CRITICAL — Second (and every later) sale reverts: `usdcCredited` never decreases while USDC is split out
- **Location:** `AccessMetering.sol:268` (check) and `:302` (`usdcCredited += usdcAmount`)
- **Code:**
  ```solidity
  require(usdc.balanceOf(address(this)) >= usdcCredited + usdcAmount, "USDC not received");
  // … later …
  usdcCredited += usdcAmount;
  // … then the full usdcAmount is split OUT to revenue/worker …
  ```
- **Exploit / failure scenario (proven, not theoretical):** a clean
  two-sale flow on local Ganache (`/tmp/two-sale.js`, reproduced in
  §5): buyer 1 pays $3, operator mints 10 GB — succeeds. Balance after
  the split is 0, `usdcCredited` is $3. Buyer 2 pays $3, balance is $3,
  `usdcCredited` is $3, the check demands $3 ≥ $3 + $3 — **reverts
  "USDC not received"**. Every sale after the first fails unless the
  operator pre-funds the contract with an ever-growing uncredited float
  equal to cumulative prior sales. That float is itself mintable-against
  (see F2), so the "fix" of topping up makes the next bug worse.
- **Why the author's tests missed it:** their `fund()` minted fresh
  MockUSDC to Access before *every* mint, including an extra $12 for a
  replay attempt that reverted before crediting. The uncredited float
  accumulated and masked the check. My adversarial test A4b hit it
  immediately on the second mint with the same $12 recycled.
- **Fix (required before any mainnet deployment):** change the payment
  flow so the contract *pulls* the payment instead of inferring it from
  a cumulative balance: buyer approves Access, `mintForPayment` calls
  `usdc.transferFrom(buyer, address(this), usdcAmount)` and then splits
  it. That binds sender, amount, and token on-chain, and removes the
  `usdcCredited` check entirely. If the push model is kept, the
  accounting must be `usdcCredited -= usdcAmount` after the split (net
  credited returns to zero per sale) and the check must be
  `balanceOf >= usdcAmount` — and the operator-trust limitation in F2
  must then be accepted in writing. Either way, **re-test with
  sequential sales and no over-funding** (my `/tmp/two-sale.js`
  pattern: two different buyers, each pays exactly $3, both mints must
  succeed).

### F2 — HIGH — Payment hash, buyer, and amount are never verified on-chain; operator can mint to anyone, for any (invented) hash
- **Location:** `AccessMetering.sol:254-317` (`mintForPayment`)
- **Facts:** the contract receives only `(paymentHash, buyer,
  usdcAmount, codeHash)` from the operator. It cannot check that
  `paymentHash` is a real Polygon transaction, that its sender was
  `buyer`, that its recipient was this contract, that its token was
  official USDC, or that it had 12 confirmations. All of that is
  off-chain (R37/R57) and entirely operator-trusted.
- **Exploit scenarios (proven in adversarial tests A5, A6):**
  - Buyer pays $12; operator calls `mintForPayment(hash, ATTACKER,
    $12, 0)` — attacker gets 40 GB, buyer gets 0. No on-chain check
    stops it.
  - Operator invents a random `bytes32` (never a real transaction) and,
    with any USDC balance covering it (a donation, or the F1 float),
    mints 10 GB. Proven: A6 minted on a hash generated from
    `"invented-" + Date.now()`.
  - Multiple small payments can be aggregated under one hash, or one
    payment split across hashes, at the operator's discretion —
    `usdcAmount` is whatever the operator claims, up to the balance.
- **Fix:** the pull model in F1 (transferFrom from `buyer`) binds
  sender + amount + token on-chain and removes the invented-hash path.
  If push is kept: operator key must be a multisig / hardware wallet,
  minting must be rate-limited and monitored, every mint must be
  reconciled against Polygonscan by an independent watcher, and the
  operator-trust assumption must be recorded as accepted risk. A
  compromised/hot daemon key today can steal every payment in flight.

### F3 — HIGH — "Owner can NEVER mint" is false: owner is the initial minter and can rotate minter/hook back to themselves or anyone, at any time
- **Location:** `GBToken.sol:115` (`minter = owner_` in constructor),
  `:125-139` (`setMinter`, `setHook`), `:170` (`mint`, onlyMinter),
  `:193` (`burnFrom`, onlyMinter, no cutoff)
- **Facts:** the NatSpec claims the owner "can NEVER mint, burn, or
  move anyone's tokens directly". That is false. Proven in adversarial
  tests A1–A3:
  - A1: before wiring, `owner.mint(attacker, 1000 GB)` succeeds —
    the constructor makes the owner the minter.
  - A2: after wiring, `owner.setMinter(owner)` then
    `owner.mint(attacker, 9999 GB)` succeeds — unlimited mint, no
    payment, no Access gate.
  - A3: `owner.setMinter(attacker)` — attacker mints, and
    `burnFrom(victim, …)` burns a victim's balance **to zero**,
    because `GBToken.burnFrom` has no 0.1 GB cutoff (the cutoff lives
    only in `AccessMetering.burnForUsage`, which a rotated minter
    bypasses entirely).
- **Fix:** (a) set `minter = address(0)` in the constructor, not the
  owner; (b) make `setMinter`/`setHook` one-time / lockable — add a
  `renounceMinterRotation()` or make them immutable after first set,
  called only as part of deployment step 4; (c) enforce the 0.1 GB
  cutoff inside `GBToken._burn` itself, not only in Access, so no
  minter can burn below it; (d) put minter/hook rotation behind a
  timelock and multisig, not a single EOA. Until (a)–(c) are done, the
  trust note in the file must be corrected — it currently misstates
  the privilege.

### F4 — HIGH — Operator can drain any wallet to 0.1 GB in one call, with no usage proof
- **Location:** `AccessMetering.sol:329-339` (`burnForUsage`)
- **Facts:** `burnForUsage(wallet, gbUsed)` takes only a wallet and a
  number. There is no daemon-signed usage report, no per-call or
  per-day cap, no linkage to a `wg show` reading, and no way for the
  contract to distinguish real usage from a malicious/compromised
  operator key. Proven in A12: one call burned 110 GB → 0.1 GB.
- **Fix:** cap `burnForUsage` per call and per week (e.g. no more than
  the 60-second metering interval could plausibly consume, plus a
  margin), require a daemon-signed usage attestation (operator signs
  `(wallet, cumulativeUsed, nonce)` off-chain; contract verifies the
  signature and a monotonic nonce), and alert/monitor every burn
  above a threshold. At minimum, rotate the operator key off the hot
  server into a separate, least-privilege daemon key, with
  `setOperator` behind the owner multisig.

### F5 — MEDIUM — A banned wallet is de facto frozen, contradicting "no operator freeze / balance not seized" (R70)
- **Location:** `AccessMetering.sol:349-367` (`checkTransfer`, kind 2),
  `GBToken.sol:198-210` (`_burn`)
- **Facts:** `checkTransfer` kind 2 (burn) requires `!banned[from]`.
  Proven in A11: a banned wallet cannot transfer out, cannot burn its
  own tokens (`burn()` reverts), and `burnForUsage` on it reverts too.
  Its balance remains on-chain but is unusable (`isAccessAllowed` is
  false), unmovable, and unburnable — functionally seized, with no
  unban-time refund path in the contracts.
- **Fix:** decide in writing which it is. Either (a) allow a banned
  wallet to burn / withdraw its own balance (self-burn and a
  `burnForUsage` path that works for banned wallets, so the balance
  can be wound down), or (b) record R70 as "ban = freeze" and drop
  the "balance is not seized" claim from the docs and the UI. Do not
  ship the current contradiction.

### F6 — MEDIUM — Weekly limit check ignores the +10% bonus: a $30 worker-code mint creates 110 GB against a 100 GB/week limit
- **Location:** `AccessMetering.sol:274-278` (check) vs `:302-303`
  (accounting)
- **Code:** check is `weeklyReceived[buyer][week] + gbAmount <= 100e18`,
  but accounting is `weeklyReceived[buyer][week] += gbAmount + bonusGb`.
  Proven in A9: $30 + code minted 110 GB, `weeklyReceived` = 110 GB.
- **Fix:** check `+ gbAmount + bonusGb` (compute the bonus before the
  check), or cap the minted total at the limit.

### F7 — MEDIUM — Freezing a worker code blocks even the locked wallet, contradicting R62
- **Location:** `AccessMetering.sol:287` (`require(!code.frozen, …)`)
- **Facts:** the NatSpec / R62 say a wallet already locked to a code
  "keeps its +10% price" after the code is frozen. The code checks
  `!frozen` unconditionally, before the lock check. Proven in A13:
  after `freezeWorker(code, true)`, the locked wallet's mint with
  that code reverts.
- **Fix:** change the check to `require(!code.frozen ||
  code.lockedWallet == buyer, "worker code is frozen")` — frozen
  blocks *new* wallets only, locked wallet keeps its price. Re-test
  both branches.

### F8 — MEDIUM — Weekly limit is a calendar week, not a rolling 7 days: 200 GB can be received in seconds across a boundary
- **Location:** `AccessMetering.sol:222-224` (`currentWeek() =
  block.timestamp / 7 days`)
- **Facts:** weeks align to the Unix epoch. A wallet can receive
  100 GB in the last second of week N and another 100 GB in the first
  second of week N+1. The stated rule is "100 GB/week per wallet".
- **Fix:** either accept it in writing as a calendar-week limit, or
  implement a rolling window (e.g. per-wallet `weekStart` + allowance
  that resets 7 days after first receipt in the window).

### F9 — MEDIUM — Unsolicited transfers can grief a victim by filling their weekly limit
- **Location:** `AccessMetering.sol:354-356, 375` (receiver weekly
  check + accounting in `recordTransfer`)
- **Facts:** there is no way to refuse an incoming GB transfer, and
  every incoming transfer counts toward the receiver's weekly limit.
  Proven in A16: attacker transferred 100 GB to a fresh victim; the
  victim's $3 mint then reverted ("100 GB/week limit") because
  `weeklyReceived[victim]` was already 100 GB.
- **Fix:** do not count *transfers in* toward the mint weekly limit
  (track mint-received and transfer-received separately), or allow a
  receiver to reject / return a transfer. At minimum, document it as
  a known griefing vector and monitor for it.

### F10 — MEDIUM — `setMinter` / `setHook` accept any address, including an EOA: checks can be silently disabled or the token bricked
- **Location:** `GBToken.sol:125-139`
- **Facts:** no `extcodesize` / interface check. Setting the hook to
  an EOA makes `checkTransfer`/`recordTransfer` calls succeed with
  empty returndata — the R70 gate silently disappears and transfers
  are no longer recorded. Setting the minter to an EOA bricks all
  minting (the EOA cannot call `mint`). Setting either to a malicious
  contract lets it revert every transfer/mint/burn (DoS).
- **Fix:** require the new minter/hook to be a contract
  (`address.code.length > 0`), and ideally verify it is the expected
  Access address (e.g. `require(minter_ == address(access))` via a
  stored Access address, or a one-time wiring function). Same for
  `AccessMetering` constructor args (F15).

### F11 — MEDIUM — Single-EOA owner, immutable, no ownership transfer, no timelock, no multisig on any admin action
- **Location:** `GBToken.sol:owner` (immutable, no transfer),
  `AccessMetering.sol:owner` (immutable), all `onlyOwner` functions
- **Facts:** deployer key loss = minter/hook/operator/revenue/code/
  ban administration is lost forever. Deployer key compromise = total
  control (F3, F4, A18 revenue rotation). No timelock on any change.
- **Fix:** use a multisig as `owner`, add a two-step ownership
  transfer, and add a timelock for `setMinter`/`setHook`/
  `setRevenueWallet`/`setOperator`. For a friends-and-family pilot,
  a 2-of-3 multisig is the minimum credible mitigation; record the
  single-key acceptance in writing if the user declines it.

### F12 — MEDIUM — No pause / emergency stop
- **Location:** both contracts (no `pause()` anywhere)
- **Facts:** if a bug is found live, the only stops are banning
  wallets one by one, or rotating the hook to a reverting contract
  (undocumented, and itself a privileged DoS). There is no
  `pauseMint` / `pauseTransfers` with a documented procedure.
- **Fix:** add a pausable mint/transfer/burn switch (owner multisig,
  timelocked unpause), with the exact emergency procedure written in
  DEPLOYMENT_PLAN.md. Note: adding pause after deployment is
  impossible (immutable) — it must be in the code before mainnet.

### F13 — LOW — Zero-amount transfers revert: non-standard ERC-20 behaviour
- **Location:** `GBToken.sol:217` (`require(amount > 0, "transfer amount is zero")`),
  also `:172` (mint), `:198` (burn)
- **Facts:** standard ERC-20 allows a 0 transfer (no-op, emits
  `Transfer`). Proven in A14/A14b: `transfer(0)` and
  `transferFrom(0)` both revert. Some wallets, routers, and
  accounting tools assume 0 transfers succeed.
- **Fix:** allow amount 0 in `_transfer` (and mint/burn, or keep the
  mint/burn guard and only relax transfer). Re-test.

### F14 — LOW — Hand-rolled ERC-20, not OpenZeppelin; no `permit`, no `increaseAllowance`/`decreaseAllowance`
- **Location:** `GBToken.sol:149-228`
- **Facts:** the file itself says to swap in real OpenZeppelin
  `ERC20 + Ownable` before audit/mainnet — that swap has **not**
  been done. The in-file implementation is close to OZ semantics
  (allowance, infinite-allowance handling in `transferFrom` —
  verified in A15), but it is unaudited hand-rolled code, and it
  lacks `permit` (EIP-2612) and allowance-race mitigations.
- **Fix:** do the swap the file already recommends, then re-run
  compile, Slither, and both test suites against the OZ version.
  Do not deploy the hand-rolled version to mainnet.

### F15 — LOW — Constructor does not verify `usdc` / `token_` are contracts
- **Location:** `AccessMetering.sol:199-212`
- **Facts:** only zero-address checks. Deploying with a wrong
  address (EOA, wrong token, test USDC on mainnet) is not caught at
  deploy time; `mintForPayment` then fails opaquely (or, worse,
  `_safeTransfer` to an EOA "succeeds" silently).
- **Fix:** `require(usdc.code.length > 0 && token_.code.length > 0)`
  and assert `token_` is the GBToken whose minter will be this
  contract (check after wiring in the deployment script).

### F16 — LOW — Append-only `records` array grows forever, with no pruning or pagination
- **Location:** `AccessMetering.sol:153, 369-390`
- **Facts:** every mint/transfer/burn pushes a `GBRecord`. There is
  no iteration over the array in-contract (so no direct DoS), but
  storage grows with every transaction, paid by the operator on
  mint/burn and by users on transfer, forever.
- **Fix:** acceptable for a pilot; record the growth expectation, or
  rely on events alone and drop the on-chain array. Do not add an
  in-contract loop over `records`.

### F17 — LOW — Decimal truncation dust on non-package amounts
- **Location:** `AccessMetering.sol:216-218` (`gbForUsdc`),
  `:290-293` (commission/bonus)
- **Facts:** integer division truncates. $3.01 mints
  10.033333333333333333 GB (proven in A8) — the buyer loses <1 wei
  of GB value, and commission truncates by <1 micro-USDC per sale.
  Negligible per sale, but the pricing promise is "$0.30/GB" and
  non-package amounts are not whole GB.
- **Fix:** document that only $3/$6/$12 package amounts are whole-GB
  and that other amounts truncate down, or round to the nearest
  0.01 GB. No code change required for a pilot if documented.

### F18 — LOW — Per-wallet weekly limit is bypassed by Sybil wallets (accepted by R42, but record it)
- **Location:** `AccessMetering.sol:274-278, 354-356`
- **Facts:** proven in A10: a fresh wallet mints its own 100 GB in
  the same week. There is no identity, no device, and no
  cross-wallet linkage — by design (R33/R34/R42: no login, no IMEI).
- **Fix:** none in-contract; record as accepted risk. The only
  mitigations are the friends-and-family pilot gate and off-chain
  abuse monitoring.

### F19 — LOW — `MockUSDC.mint` is public to anyone; catastrophic if ever deployed to mainnet
- **Location:** `MockUSDC.sol:18-22`
- **Facts:** anyone can mint unlimited fake USDC. The deployment plan
  says never deploy it to mainnet — but the contract itself has no
  guard, and `AccessMetering` accepts *any* `usdcToken` address in
  its constructor, so a wrong-address deployment would accept fake
  USDC as real.
- **Fix:** add a deployment-script assertion that `usdcToken ==
  0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` on chain 137, and
  keep MockUSDC out of any mainnet deployment artefact. Consider
  deleting MockUSDC from the repo before mainnet, or gating its
  `mint` behind an owner.

### F20 — INFORMATIONAL — `block.timestamp` for the weekly window (Slither)
- **Location:** `AccessMetering.sol:222-224, 274-278`
- **Facts:** Slither `timestamp` detector, re-run fresh (§4).
  A validator can shift the timestamp by seconds; that cannot move
  a 7-day boundary in a way that matters for a GB limit, except for
  the F8 boundary case (which is a design issue, not a timestamp
  attack). Accepted.

### F21 — INFORMATIONAL — Low-level call in `_safeTransfer` (Slither)
- **Location:** `AccessMetering.sol:440-444`
- **Facts:** Slither `low-level-calls` detector, re-run fresh (§4).
  Deliberate: tolerates USDC-style tokens returning no bool. The
  check `ok && (data.length == 0 || abi.decode(data, (bool)))`
  correctly rejects a `false` return. Accepted — but only because
  `usdc` is the immutable official USDC address. If the USDC
  address were ever changeable, this would need re-triage.

### F22 — INFORMATIONAL — `approve` front-running race (standard ERC-20)
- **Location:** `GBToken.sol:141-146`
- **Facts:** classic approve race: changing an allowance from N to M
  can be front-run so the spender spends N + M. No
  `increaseAllowance`/`decreaseAllowance` is provided.
- **Fix:** add `increaseAllowance`/`decreaseAllowance` (comes free
  with the F14 OpenZeppelin swap), and document that users should
  set allowance to 0 before changing it.

---

## 3. What I verified as CORRECT (do not "fix" these)

- **R51/R52:** transferable to anyone, divisible to 18 decimals.
  Proven: 2.5 GB and 0.37 GB transfers land exactly (author tests,
  re-run §5), and my A8 fractional mint.
- **R53:** hash never broken. No hash-splitting code exists; the
  append-only `records` array + chain history is the record. Mint
  records the payment hash; transfers/burns are receipted by their
  own transaction hash.
- **R54 (replay):** `paymentHashUsed` is set before any external
  call, and reuse reverts. Proven in author tests and in my A4b/A6
  runs (second use of a hash reverts). *Caveat:* this only stops
  reuse of the *same* hash — it does not stop an invented hash (F2).
- **R54 (old hash cannot spend):** access is on current balance
  (`isAccessAllowed`: balance > 0.1 GB, not banned), never on an old
  receipt. Proven: a wallet at 0.1 GB has no access (A19).
- **Cutoff:** `burnForUsage` caps at exactly 0.1 GB and
  `isAccessAllowed` is false at exactly 0.1 GB (A19, A19b). Burns
  below the cutoff revert. *Caveat:* the cap lives only in Access
  (F3) — `GBToken.burnFrom` has no cap.
- **Commission math:** $12 + code → worker $1.80, revenue $10.20,
  buyer 44 GB (author tests, re-run). $12 no code → revenue $12,
  buyer 40 GB. Correct.
- **Code lock (except F7):** a code locks to the first wallet and a
  second wallet cannot use it (author tests, and my A17).
- **Reentrancy:** `nonReentrant` on all state-changing GBToken
  functions and on `mintForPayment`/`burnForUsage`; effects before
  interactions in `mintForPayment` (hash/credited/weekly set before
  USDC split and `token.mint`); USDC `transfer` does not invoke
  recipient code, so no recipient reentrancy path exists with the
  official USDC. No reentrancy exploit was found. *Caveat:*
  `recordTransfer` has no reentrancy guard, but it is `onlyToken`
  and GBToken's lock is held during the call, so it cannot re-enter
  GBToken.
- **Integer safety:** Solidity 0.8.24 checked arithmetic throughout;
  no overflow/underflow path was found. `gbForUsdc` multiplication
  `usdcAmount * 1e18` reverts on absurd inputs rather than wrapping.
- **No self-destruct / delegatecall / upgrade:** none present.
  Immutability is real — which is why F1–F12 must be fixed *before*
  deployment, not after.

---

## 4. Verification I ran myself

### Compile — clean
- `npx solcjs --bin --abi --optimize --optimize-runs 200 -o build-audit
  GBToken.sol AccessMetering.sol MockUSDC.sol` (solc 0.8.24)
- **Exit 0, zero warnings, zero errors.** ABIs/binaries regenerated
  (then `build-audit/` removed; `build/` is the author's artefact).

### Author's unit tests — re-run, 27/27 pass
- `node test/run-tests.js` on local Ganache: **27 passed, 0 failed.**
- Covers mint, replay, code lock, fractional transfers, weekly
  limit, below-minimum, fake-hash (no USDC), burn cap, cutoff,
  banned transfers, non-operator/non-owner reverts.
- **But:** see F1 — the tests over-fund Access before every mint
  (`fund(USDC(12))` before each mint, including an extra $12 for a
  replay attempt that reverted before crediting), so the cumulative
  `usdcCredited` check never bit. The tests are not wrong, they are
  insufficient: they never run two sequential sales with each buyer
  paying exactly the sale amount.

### My adversarial tests — 28/28 checks pass (i.e. the exploits work)
- File: `test/audit-adversarial.js` (auditor-written, kept in the
  contracts folder for re-running; it does not change contract source)
- Run: `node test/audit-adversarial.js` on local Ganache: **28 passed,
  0 failed.** Each "PASS" below means the adversarial behaviour was
  *confirmed*:
  - A1 owner mints directly before wiring; A1b owner mint reverts
    after wiring (until rotated back); A2 owner rotates minter→self,
    mints 9,999 GB with no payment; A3 minter rotated to attacker,
    attacker mints, `burnFrom` burns to zero (no cutoff);
  - A4 operator mint with revenue=operator: $12 returns in full
    (net $0 for that mint); A4b recycling the same $12 a second time
    reverts — the F1 proof;
  - A5 operator mints a buyer-paid $12 to an attacker, buyer gets 0;
    A6 invented hash mints 10 GB;
  - A7 $2.99 reverts; A8 $3.01 mints 10.0333… GB;
  - A9 $30+code mints 110 GB past the 100 GB/week limit;
  - A10 Sybil wallet mints its own 100 GB;
  - A11 banned wallet cannot transfer, cannot self-burn,
    `burnForUsage` on it reverts, balance stuck at 10 GB;
  - A12 operator drains 110 GB → 0.1 GB in one call;
  - A13 frozen code blocks even the locked wallet;
  - A14/A14b zero transfers revert; A15 infinite-allowance
    `transferFrom` works; A16 unsolicited 100 GB transfer fills a
    victim's weekly limit so their $3 mint reverts; A17 receiver
    cannot use sender's locked code; A18 owner rotates revenue
    wallet, next sale's $3 goes to the attacker; A19/A19b access
    false at exactly 0.1 GB, burn at cutoff reverts.
- Clean two-sale reproduction (separate script, `/tmp/two-sale.js`,
  not kept in the repo): buyer 1 pays $3 → mint succeeds (10 GB);
  buyer 2 pays $3 → mint **reverts "USDC not received"**. This is
  the F1 proof in the most normal possible flow.

### Slither — re-run fresh, 2 informational only
- Slither 0.11.6, installed in a throwaway venv
  (`/tmp/audit-slither-venv`), solc 0.8.24 static binary
  (`/tmp/solc-0.8.24`), 7 contracts, 102 detectors.
- **2 results, both Informational:** `timestamp`
  (`AccessMetering.sol#254-317`, weekly window — F20) and
  `low-level-calls` (`AccessMetering.sol#440-444`, `_safeTransfer`
  — F21). No high, medium, or low findings.
- Slither does not catch F1–F12. Do not treat "Slither clean" as
  "safe" — it is not a substitute for this audit.

---

## 5. How the author's tests masked F1

Author's `test/run-tests.js` `fund()` does
`usdc.mint(Access, amt)` before *every* `mintForPayment` call. After
the first successful mint, Access's USDC balance is 0 and
`usdcCredited` is $12, so the next mint needs balance ≥ $24. The test
happened to have an extra $12 sitting in Access from the replay test
(the replay `fund(USDC(12))` was never credited because the replay
reverted on the hash check first), so the second mint passed — and
each subsequent `fund()` kept topping the float up. In production
there is no `fund()`: each buyer pays exactly their sale amount, and
the second sale reverts. My two-sale reproduction (§4) proves it with
no extra funding at all.

**Lesson for re-testing after the fix:** the test suite must include
a sequential-sales test with exact payments and no top-ups, and a
test that asserts `usdcCredited` / balance accounting after N sales.

---

## 6. ERC-20 surface check (§4 of the task)

- `name` / `symbol` / `decimals` (18), `totalSupply`, `balanceOf`,
  `allowance`, `approve`, `transfer`, `transferFrom`,
  `Transfer` / `Approval` events: present, OZ-style semantics,
  verified by A15 (infinite allowance not decremented).
- **Non-standard traps:** zero-amount `transfer`/`transferFrom`
  revert (F13); no `permit` (F14/F22); no `increaseAllowance` /
  `decreaseAllowance` (F14/F22). A wallet or exchange that sends a
  0-value transfer, or that relies on `permit`, will fail.
- **No hidden traps found:** no fee-on-transfer, no blacklist in
  `transfer` itself (the ban lives in the Access hook, which is
  visible), no pausing of transfers in the token (F12), no
  max-wallet / max-tx limits. `totalSupply` tracks mints/burns
  correctly in all tested flows.

---

## 7. What I could NOT verify

- No mainnet deployment, no mainnet transaction, no Polygonscan
  verification, no live USDC payment, no live 12-confirmation wait,
  no live Alchemy/Infura RPC call, no gas measurement on mainnet.
- No audit of the off-chain daemon / portal / control panel: the
  daemon's `burnForUsage` reporting, the off-chain payment
  verification (R37/R57), the WireGuard server's reading of
  `isAccessAllowed`, and the portal's dual-ledger mirroring (R10 v2
  A+C) are all outside this audit. F2 and F4 are the on-chain halves
  of those off-chain trust assumptions.
- No formal verification, no fuzzing beyond the 28 adversarial
  checks above, no mainnet fork test (deliberately — mainnet only,
  no Amoy, per the user's decision; a fork test would have caught
  F1 earlier and is recommended before any re-audit).
- The `build/` ABIs/binaries in the folder were not re-verified
  against a fresh compile byte-for-byte (I compiled to a separate
  `build-audit/` and removed it; `build/` is the author's artefact).

---

## 8. Required fixes before mainnet (checklist)

- [ ] **F1 (Critical):** pull-model payment (`transferFrom` from
  buyer) or corrected cumulative accounting; add a sequential-sales
  test with exact payments, no top-ups; re-run all tests.
- [ ] **F2 (High):** bind buyer+amount+token on-chain (pull model),
  or formally accept operator trust with multisig + monitoring +
  independent reconciliation.
- [ ] **F3 (High):** minter starts at `address(0)`; one-time/lockable
  minter+hook wiring; cutoff enforced in `GBToken._burn`;
  timelock + multisig on rotations; correct the "owner can NEVER
  mint" NatSpec.
- [ ] **F4 (High):** cap `burnForUsage`, require a daemon-signed
  usage attestation with a monotonic nonce, least-privilege daemon
  key, burn monitoring.
- [ ] **F5 (Medium):** decide ban = freeze vs. ban = block-only,
  and make the code match the decision (allow self-burn for banned
  wallets, or drop the "not seized" claim).
- [ ] **F6 (Medium):** weekly check must include the bonus GB.
- [ ] **F7 (Medium):** frozen code must still work for the locked
  wallet.
- [ ] **F8 (Medium):** calendar-week vs rolling-week decision,
  recorded.
- [ ] **F9 (Medium):** separate mint-received from transfer-received
  for the weekly limit, or document the griefing vector.
- [ ] **F10 (Medium):** `extcodesize` checks on minter/hook (and
  on constructor token/USDC addresses, F15).
- [ ] **F11 (Medium):** multisig owner + two-step ownership
  transfer + timelock on admin changes (or written acceptance).
- [ ] **F12 (Medium):** add a pause switch before deployment.
- [ ] **F13/F14/F22 (Low):** allow 0 transfers; swap in real
  OpenZeppelin ERC20 (+ `permit`, `increaseAllowance`).
- [ ] Re-run: compile, author tests (27), adversarial tests (28,
  updated for the fixes), Slither, and a mainnet-fork sequential-
  sales test. Then a second independent review of the fixed code —
  this audit does not cover code that has not been written yet.

**Files:** contracts unchanged (no source file was modified by this
audit). New files: `AUDIT.md` (this report),
`test/audit-adversarial.js` (28 adversarial checks).

---

## 9. FIXES — applied 2026-12-29 after this audit (NOT covered by this audit)

The fixes below were written the same day this audit landed, by a
different agent than the auditor. **This audit does NOT cover the fixed
code — a fresh independent re-audit is required before mainnet.** The
fixed version was verified only by the checks in §9.4 below.

### 9.1 F1 (Critical) + F2 (High) — FIXED: pull-model payment

- `AccessMetering.sol` — `mintForPayment` no longer infers a payment
  from a cumulative balance. The buyer approves Access for the package
  amount, and the contract pulls it with `transferFrom` from the named
  buyer (`_safeTransferFrom`, AccessMetering.sol:551). Sender + amount
  + token are now bound on-chain: minting "to an attacker" pulls USDC
  from that attacker, and an invented hash cannot mint without real
  USDC from the named buyer.
- `usdcCredited` and the `usdc.balanceOf >= usdcCredited + usdcAmount`
  check are DELETED (no `usdcCredited` remains in either contract).
  There is no cumulative accounting left to drift.
- `paymentHash` is now a one-time order nonce, NOT a Polygon transaction
  hash of a prior payment — there is no prior payment in the pull model.
  It is still one-use (replay reverts). Off-chain, the operator must
  link each hash to exactly one order and reconcile every mint against
  the portal ledger. The mint transaction itself is the payment, so
  there is no separate 12-confirmation wait on a prior transfer.
- Buy flow changed (DEPLOYMENT_PLAN.md pilot flows A/B updated):
  buyer approves Access for the amount → operator calls
  `mintForPayment` → contract pulls, splits, mints.
- Proven by the new sequential-sales test: buyer 1 ($3 → 10 GB), buyer 2
  ($3 → 10 GB), buyer 3 ($12 → 40 GB), exact payments, no top-ups, no
  Access funding — all three succeed (run-tests.js §0; adversarial A21).

### 9.2 F3 (High) — FIXED: owner can never mint, one-time wiring, cutoff in the token

- `GBToken.sol:139` — constructor sets `minter = address(0)`, not the
  owner. Nobody can mint until wiring, and the owner is never the minter.
- `GBToken.sol:153,164` — `setMinter` / `setHook` are ONE-TIME:
  each requires the current value to be `address(0)` and reverts
  afterwards ("minter already wired" / "hook already wired"). There is
  no rotation back to the owner or anyone else. A wrong wiring bricks
  minting and cannot be undone — verify the Access address first.
- `GBToken.sol:155,166` — wiring also requires the new address to be a
  contract (`code.length > 0`, audit F10): an EOA minter/hook is rejected.
- `GBToken.sol:94,246` — `CUTOFF_GB = 0.1 GB` constant added to the
  token, and `burnFrom` enforces it: a minter can never burn a wallet
  below 0.1 GB, even if AccessMetering's own cap were bypassed. A
  wallet's own `burn()` may still burn to zero to close out.
- NatSpec trust note corrected: it no longer claims the owner "can
  rotate" — it states the owner can never mint and wiring is one-time.

### 9.3 F4 (High) — FIXED (bounded): burn caps

- `AccessMetering.sol:155,157` — `MAX_BURN_PER_CALL_GB = 2e18`,
  `MAX_BURN_PER_WEEK_GB = 100e18`. `burnForUsage` (AccessMetering.sol:421,
  428) reverts on a single call over 2 GB and on over 100 GB burned per
  wallet per week. At 200 Mbit/s a 60-second poll can move at most
  ~1.5 GB, so a legitimate daemon call never hits the cap.
- What the daemon must supply is documented in the contract NatSpec:
  each burn must come from a real `wg show wg0 transfer` poll
  (<= 60s interval), and burns above 2 GB/day must be logged/alerted
  off-chain. A daemon-signed usage attestation (signed cumulative
  usage + monotonic nonce, verified on-chain) is NOT implemented —
  documented follow-up before public launch. The caps bound a
  compromised operator key to 2 GB per call / 100 GB per week per
  wallet; they do not remove the operator-trust assumption entirely.

### 9.4 Other findings fixed in the same pass

| Finding | Fix (file:line) |
|---|---|
| F5 (Medium) — banned wallet de facto frozen | `AccessMetering.sol:454` — `checkTransfer` kind BURN no longer blocks banned wallets. A banned wallet may burn its own balance down, and `burnForUsage` works on it. Banned still blocks buying, sending, receiving, and access. No freeze function added. |
| F6 (Medium) — weekly check ignored the +10% bonus | `AccessMetering.sol:347-365` — bonus is computed before the weekly check, and the check is `weeklyMinted + gbAmount + bonusGb <= 100 GB`. A $30+code mint (110 GB) now reverts. |
| F7 (Medium) — frozen code blocked the locked wallet | `AccessMetering.sol:347` — check is now `require(!code.frozen \|\| code.lockedWallet == buyer)`. Frozen blocks new wallets only; the locked wallet keeps its +10% (R62). |
| F9 (Medium) — unsolicited transfer fills victim's weekly limit | `AccessMetering.sol:202` — new `weeklyMinted` mapping (mints only). The mint weekly limit is checked against `weeklyMinted`; the transfer-receiver limit still uses `weeklyReceived` (mint + transfer in). A victim who receives 100 GB unsolicited can still mint. |
| F10 (Medium) — minter/hook accept any address | `GBToken.sol:155,166` code-length checks (see §9.2); `AccessMetering.sol` constructor now also requires `usdc`/`token_` to be contracts (F15). |
| F13 (Low) — zero transfers revert | `GBToken.sol` `_transfer` — the `amount > 0` requirement was removed for transfers (mint/burn keep their zero guards). A zero transfer is a standard ERC-20 no-op. |
| F15 (Low) — constructor does not verify usdc/token are contracts | `AccessMetering.sol` constructor — `require(usdcToken.code.length > 0)` and `require(token_.code.length > 0)`. The deployment script must still assert the USDC address is the official one on chain 137 (F19). |
| F22 (Informational) — approve race, no increase/decreaseAllowance | `GBToken.sol:183,190` — `increaseAllowance` / `decreaseAllowance` added. |

### 9.5 Findings NOT fixed — open, with what is needed

| Finding | Status / what is needed |
|---|---|
| F8 (Medium) — calendar-week limit (200 GB across a boundary) | OPEN, accepted as calendar-week for the pilot. A rolling 7-day window needs a per-wallet `weekStart` + allowance redesign — a ruling/design decision, not a bug fix. |
| F11 (Medium) — single-EOA owner, no multisig/timelock/ownership transfer | OPEN. Mitigation is operational, not in-contract in this pass: deploy with a multisig as `owner`. A two-step ownership transfer + timelock on admin actions needs a further contract change + re-audit. |
| F12 (Medium) — no pause / emergency stop | OPEN. Adding `pause()` is a contract change that must be in the code before mainnet; it was not added in this pass. If the user wants it, it goes in before the re-audit, not after. |
| F14 (Low) — hand-rolled ERC-20, no `permit` | OPEN. The in-file implementation was kept (plus `increaseAllowance`/`decreaseAllowance`, §9.4). Swapping in real OpenZeppelin ERC20 + `permit` is still the recommended pre-mainnet step, with a full re-test after the swap. |
| F16 (Low) — `records` array grows forever | OPEN, accepted for the pilot (no in-contract iteration over it). |
| F17 (Low) — decimal truncation dust on non-package amounts | OPEN, documented: only $3/$6/$12 package amounts are whole GB; other amounts truncate down. |
| F18 (Low) — weekly limit bypassed by Sybil wallets | OPEN, accepted by design (R42: no login, no IMEI). Mitigation is the friends-and-family pilot gate + off-chain abuse monitoring. |
| F19 (Low) — `MockUSDC.mint` is public | OPEN in the contract (test-only file). Mitigation is process: MockUSDC is never deployed to mainnet, and the deployment script must assert `usdcToken == 0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` on chain 137. Consider deleting MockUSDC from the repo before mainnet. |
| F20/F21 (Informational) — timestamp, low-level calls | Accepted, as in §4. Slither re-run after the fixes: 4 informational results (timestamp ×2, low-level-calls ×2 — the new `_safeTransferFrom` adds one), no high/medium/low. |
| F2 residual (High) — operator chooses the buyer parameter | PARTIALLY FIXED. The pull model binds the payment to the named buyer, but the operator still chooses *which* buyer to name. A compromised daemon key could credit a different approved wallet. Mitigation: least-privilege daemon key, off-chain reconciliation of every mint, monitoring. A daemon-signed attestation would remove this; documented follow-up. |
| F4 residual (High) — no signed usage attestation | PARTIALLY FIXED (caps, §9.3). Signed attestation is a documented follow-up before public launch. |

Unchanged by the fixes, as required: mint price fixed $0.30/GB,
commission 15%, R70 B+C, 0.1 GB cutoff, 100 GB/week limit, no operator
freeze function, no proxy / no upgrade.

### 9.6 Verification of the fixed code (run 2026-12-29)

- **Compile:** solc 0.8.24, optimizer on, 200 runs — **exit 0, zero
  warnings, zero errors.** ABIs/binaries regenerated in `build/`.
- **Author tests (rewritten for the pull model):**
  `node test/run-tests.js` — **48 passed, 0 failed.** Includes the
  sequential-sales test (§0), frozen-code locked-wallet test (F7),
  $30+code weekly rejection (F6), transfer-in vs mint limit (F9),
  no-approval / invented-hash rejection (F2), 2 GB burn cap (F4),
  banned self-burn (F5), zero transfer (F13), minter-at-zero and
  one-time wiring (F3). One test-helper lesson: the original
  `reverts()` only awaited transaction submission, not mining —
  a revert that surfaced only at mining (second `setMinter`) was
  missed. The helper now awaits `tx.wait()` and checks `status`.
- **Adversarial tests (rewritten for the fixed behaviour):**
  `node test/audit-adversarial.js` — **40 passed, 0 failed.** Every
  exploit from §4 now fails, and the legitimate flows succeed.
  (A4b's expected balance was corrected during the re-run: the
  helper mints a fresh $12 to the operator before the second sale,
  so the expected USDC balance is $24, not $12 — a test-arithmetic
  error, not a contract error.)
- **Slither 0.11.6, fresh** (`SCAN.md`) — **4 informational results
  only, no high/medium/low.** An intermediate Slither run briefly
  flagged a reentrancy note on the code-lock write after the pull;
  the lock write was moved before the pull (effects before
  interactions) and the re-run no longer flags it.
- **What was NOT re-verified:** no mainnet deployment, no live USDC,
  no mainnet-fork test, no gas measurement, no audit of the off-chain
  daemon/portal, no formal verification. **This section is not a
  re-audit.**

---

## 10. RE-AUDIT — fresh independent re-audit of the FIXED contracts (2026-12-29)

**Re-auditor:** a new independent audit subagent — not the author, not the
first auditor. I assumed the fixes may have introduced new bugs, did not
trust the fix report (§9) or the earlier test results, and verified
everything myself from source: fresh compile, re-ran both existing suites,
wrote my own 38 new adversarial checks, ran Slither fresh, and measured
gas. No contract source file was modified by this re-audit. New tests are
kept at `test/reaudit-adversarial.js`.

**Scope:** `GBToken.sol` and `AccessMetering.sol` as fixed 2026-12-29
(§9), `MockUSDC.sol` (test-only), `DEPLOYMENT_PLAN.md`, `SCAN.md`.

### 10.1 VERDICT

| Contract | Verdict |
|---|---|
| GBToken.sol | **SAFE WITH FIXES** (fix G1, G3 — both small, both wiring guards) |
| AccessMetering.sol | **SAFE WITH FIXES** (fix/record G2; add G4 sweep; G9 procedure) |
| **Overall** | **SAFE WITH FIXES — do not deploy yet** |

The Critical bug (F1) is genuinely fixed, F3 is genuinely fixed, and
F2/F4 are now bounded rather than open-ended. But the fixes introduced
two new Mediums (G1, G2) that must be fixed or formally decided before
mainnet, and the previously open F11/F12/F8 items are unchanged. After
G1 + G2 are addressed and the tests below are re-run, this code is fit
for a low-tier friends-and-family mainnet pilot — with F11, F12, F8 and
the F2/F4 residuals recorded as accepted pilot risks (see §10.8).

**Findings in this re-audit (new G-series plus carried-over opens):**

| Severity | Count | IDs |
|---|---|---|
| Critical | 0 | — |
| High | 0 | — |
| Medium | 7 | G1, G2, F2-residual, F4-residual, F8, F11, F12 |
| Low | 10 | G3, G4, G5, G7, G9, F14, F16, F17, F18, F19 |
| Informational | 4 | G6, G8, F20, F21 |
| **New findings (G-series) only** | **9** | G1–G9: 2 Medium, 5 Low, 2 Informational |

No new Critical or High was found. Slither was re-run fresh (§10.5) and
found only the same 4 informational items — Slither does not catch
G1/G2 either; they are logic / deployment-procedure bugs, found by
reading the code and by adversarial testing.

### 10.2 Fix verification — what the first audit demanded, re-checked

| Finding | Claim in §9 | Re-audit verdict |
|---|---|---|
| F1 Critical — second sale reverts | Pull model, `usdcCredited` deleted | **VERIFIED FIXED.** `grep usdcCredited` returns nothing in either contract. Sequential sales proven in my R1: $3 → 10 GB, $6 → 20 GB, $12+code → 44 GB, exact payments, no top-ups, Access USDC balance 0 after every mint. Author tests 48/48 re-run (§10.5). |
| F2 High — unverified payment | Pull binds sender+amount+token | **VERIFIED, with a bounded residual** (see F2-residual below). My R4: minting to a victim using a buyer's approval reverts (pull is from the victim). My R2/R3: approve-too-little and revoked-approval mints revert, and the hash is NOT consumed — a retry with correct approval succeeds. |
| F3 High — owner can mint | minter starts 0, one-time wiring, cutoff in token | **VERIFIED FIXED.** `GBToken.sol:139` sets `minter = address(0)`; `setMinter`/`setHook` (`:152`, `:163`) require current value `address(0)` and a contract address, so no rotation. `burnFrom` (`:244`) requires `balance - amount >= CUTOFF_GB` in the token itself. Existing adversarial tests A1–A3 re-run 40/40. |
| F4 High — one-call drain | 2 GB/call, 100 GB/week caps | **VERIFIED, with a bounded residual** (see F4-residual below). My R10: 2 GB works, 2 GB + 1 wei reverts, oversized burn burns only the burnable remainder to exactly 0.1 GB, `weeklyBurned` counts `toBurn` (43.9 GB exactly). My R11: 50 × 2 GB burns = 100 GB/week, 51st call reverts. |
| F5 Medium — banned = frozen | Burns allowed for banned wallets | **VERIFIED FIXED.** `checkTransfer` kind BURN is a no-op for banned wallets; my R11-equivalent and the existing A11 tests confirm self-burn and `burnForUsage` work while banned. |
| F6 Medium — bonus ignored in weekly check | Bonus computed before the check | **VERIFIED FIXED.** `AccessMetering.sol:363` checks `weeklyMinted + totalGb` (bonus included). $30+code (110 GB) reverts; existing tests confirm. |
| F7 Medium — frozen code blocks locked wallet | Frozen exempts the locked wallet | **VERIFIED FIXED.** Check is `!code.frozen \|\| code.lockedWallet == buyer`. Existing A13 re-run confirms both branches. |
| F9 Medium — transfer griefing | Separate `weeklyMinted` tracker | **VERIFIED FIXED, with a side effect** — see G2. Mint limit uses `weeklyMinted` (`:202`, `:363`); a victim who receives 100 GB unsolicited can still mint (existing tests + my R11a). |
| F10 Medium — any-address wiring | Code-length checks | **VERIFIED AS IMPLEMENTED, but insufficient** — see G1. `code.length > 0` is present in `setMinter`/`setHook` and the Access constructor, but nothing checks the address IS the Access contract. |
| F13 Low — zero transfers revert | Zero transfer allowed | **VERIFIED FIXED** for normal transfers (existing A14 re-run). Residual edge: see G8. |
| F15 Low — constructor checks | Code-length checks on usdc/token | **VERIFIED AS IMPLEMENTED, but insufficient** — see G5. |
| F22 Informational — approve race | `increaseAllowance`/`decreaseAllowance` added | **VERIFIED PRESENT** (`GBToken.sol` increase/decreaseAllowance). |

### 10.3 NEW findings (G-series) — introduced by the fixes, or found on re-read

#### G1 — MEDIUM — One-time wiring accepts ANY contract as minter/hook: a wrong address permanently bricks the deployment
- **Location:** `GBToken.sol:152-172` (`setMinter`, `setHook`) — only
  `code.length > 0` is checked.
- **Proof (my R7, R8):** `setMinter(MockUSDC address)` SUCCEEDS — no
  check it is the Access contract. Every later `mintForPayment` then
  reverts ("not minter") forever, because the minter is a contract that
  never calls `mint`, and the one-time wiring cannot be undone.
  `setHook(MockUSDC address)` also succeeds; every mint/transfer then
  reverts because MockUSDC has no `checkTransfer`, and that cannot be
  undone either. Both failures are loud and immediate (pilot flow A
  fails before any customer money moves), but recovery is a full
  redeployment of both contracts plus a balance migration — there is no
  in-contract recovery, by design (immutable, no proxy).
- **Fix (required before mainnet):** validate the wiring in-contract.
  Cheapest correct check: in `setMinter`/`setHook`, require the
  candidate to be an Access contract wired to THIS token, e.g.
  `require(AccessMetering(candidate).token() == address(this))`.
  At minimum, the deployment script must assert
  `minter() == hook() == Access address` on-chain before any sale, and
  DEPLOYMENT_PLAN.md step 4 must make that check explicit and blocking.
  (The plan currently says "verify on-chain" — make it a named,
  must-pass gate, not a suggestion.)

#### G2 — MEDIUM — The 100 GB/week limit is now 200 GB/week total: 100 minted + 100 received
- **Location:** `AccessMetering.sol:363` (mint checks `weeklyMinted`
  only) vs `:449` (transfer checks `weeklyReceived`, which includes
  mints) vs `:372`/` :476` (accounting).
- **Proof (my R11b):** wallet S2 receives 100 GB unsolicited
  (`weeklyReceived` = 100), then mints $30 = 100 GB
  (`weeklyMinted` = 100). Balance: **200 GB acquired in one week**,
  against R15's stated "100 GB/week per-wallet limit". The F9 fix
  (separate `weeklyMinted`) necessarily created this: the mint check
  no longer sees transfers-in, and the transfer check no longer binds
  later mints.
- **Note the tension:** a true total cap (minted + received ≤ 100)
  re-introduces the F9 griefing vector (an unsolicited 100 GB transfer
  would block the victim's minting). So this is a DESIGN DECISION,
  not just a bug: either (a) accept per-channel limits and rewrite
  R15/DECISIONS.md to say "100 GB minted + 100 GB received per week",
  or (b) enforce a combined cap with a third tracker
  (`weeklyTransferIn`) and accept/document the griefing vector with a
  return/reject path. Either way it must be decided in writing before
  mainnet — the code and the ruling currently disagree.
- **Fix:** pick (a) or (b) above, implement if (b), update the ruling
  if (a), and add a test asserting the chosen behaviour.

#### G3 — LOW — Hook left unwired: minting works with NO ledger record and NO transfer gate
- **Location:** `GBToken.sol:219-232` (`mint`), `:268` (`_transfer`) —
  all hook calls are skipped when `hook == address(0)`.
- **Proof (my R9):** with minter wired but hook never set, a $3 mint
  succeeds yet `recordsLength()` stays 0, and a BANNED wallet can
  still transfer (the R70 gate is absent). The deployment plan wires
  both in step 4, so this needs a sloppy deployment to occur — but the
  contract does not enforce it, and the failure is silent (unlike G1,
  which fails loudly). Pilot flows C (banned-transfer test) and D
  (dual-ledger check) would catch it — if they are actually run.
- **Fix:** require `hook != address(0)` in `mint` (and ideally in
  `_transfer`), so a half-wired deployment fails closed instead of
  silently ungated. One line, re-test.

#### G4 — LOW — USDC sent directly to Access is permanently stranded: no sweep function
- **Location:** `AccessMetering.sol` — no withdraw/sweep function exists.
- **Proof (my R15):** $5 USDC transferred directly to Access sits
  there with no way out. Normal mints leave a 0 balance (my R1
  checks), so any balance is accidental — but a donation, a
  misdirected payment, or a `revenueWallet`/`worker` set to the
  Access (or token) address strands real USDC forever.
- **Fix:** add an owner-only `sweepUsdc()` sending the contract's
  USDC balance to `revenueWallet`. Safe because a correct mint leaves
  a 0 balance; the sweep can only move accidental funds. Add a test
  proving a normal mint still leaves 0.

#### G5 — LOW — Constructor still accepts ANY contract as `token_` (F15 residual)
- **Location:** `AccessMetering.sol` constructor — only
  `code.length > 0` is checked for `usdcToken`/`token_`.
- **Proof (my R16):** deploying Access with MockUSDC as `token_`
  succeeds; the first mint then reverts opaquely (MockUSDC has no
  3-argument `mint`). No funds are at risk — the failure is loud at
  pilot flow A — but the deployment gives no useful error.
- **Fix:** deployment-script assertion that `token_` is the deployed
  GBToken (check `GBToken(token_).owner()` / `minter()` after wiring)
  and that `usdcToken` is the official Polygon USDC
  `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` on chain 137.
  Consider deleting MockUSDC from the repo before mainnet (F19).

#### G6 — INFORMATIONAL — Self-transfers inflate `weeklyReceived`
- **Location:** `AccessMetering.sol:444-476` — a transfer from a
  wallet to itself passes the receiver check and `recordTransfer`
  adds the amount to `weeklyReceived[to]`.
- **Effect:** a wallet can only grief itself (it blocks its own
  future incoming transfers); no other wallet is affected and no GB
  is created. Not an exploit. Note it so nobody "fixes" it by
  accident later.

#### G7 — LOW — `registerWorker` has no sanity checks on the worker address
- **Location:** `AccessMetering.sol:497` — only `worker != address(0)`.
- **Proof (my R17):** registering a code with `worker == buyer`
  works, and the buyer is paid their own $1.80 commission back on
  their own purchase. A worker set to the Access or token contract
  would strand commission (see G4). Harmless in a pilot where the
  owner registers codes by hand; still, the contract should reject
  `worker == address(this)` and `worker == address(token)`.
- **Fix:** add those two `require`s to `registerWorker` (and the
  same guard to `setRevenueWallet`).

#### G8 — INFORMATIONAL — Zero transfer to a banned receiver still reverts (F13 residual edge)
- **Location:** `GBToken.sol:268` + `AccessMetering.sol:444` — the
  hook gate runs before the zero-amount no-op.
- **Proof (my R18):** `transfer(victim, 0)` reverts when the victim
  is banned. Standard ERC-20 would succeed. Cosmetic only — no
  funds or access are affected — but F13's "zero transfers are
  standard no-ops" claim is not quite true at the edges.

#### G9 — LOW — No 12-confirmation wait on the MINT transaction (R57 gap in the pull model)
- **Location:** `DEPLOYMENT_PLAN.md` pilot flows A/B + `AccessMetering`
  NatSpec ("the mint transaction itself IS the payment").
- **Facts:** R57 picked 12 confirmations for on-chain payment
  verification. In the pull model there is no prior payment to wait
  on — correct — but the mint transaction itself can still be
  reorged, and the server reads `isAccessAllowed` / balance
  on-chain. The plan never says the daemon must wait 12
  confirmations on the mint tx before enabling the peer. A 1-confirm
  mint that reorgs would grant access for GB that was never paid for
  (until the next poll notices the balance is gone — the peer would
  already be up).
- **Fix (procedure, not code):** DEPLOYMENT_PLAN.md must state:
  the daemon enables a peer only after the mint transaction has 12
  confirmations on Polygon mainnet. Add it to pilot flow A as a
  named step.

### 10.4 Residuals — F2/F4 are bounded, not eliminated; carried-over opens unchanged

| Item | Status after the fixes |
|---|---|
| F2 residual — operator chooses the buyer parameter | **MEDIUM, bounded.** The pull binds payment to the NAMED buyer, so an operator can no longer steal a buyer's payment to an attacker (my R4 proves it). What remains: a compromised daemon key can mint to ANY buyer who has approved Access — a forced purchase. Bounded per victim: the buyer's approval amount, and the 100 GB/week mint cap (≈ $30/week). My R5 proves the forced purchase works with an invented nonce. Mitigation (unchanged): least-privilege daemon key, exact-amount approvals only in the portal (never unlimited approvals), off-chain reconciliation of every mint, monitoring. A daemon-signed attestation would remove this; still a documented follow-up. |
| F4 residual — no signed usage attestation | **MEDIUM, bounded.** Caps proven (R10/R11: 2 GB/call, 100 GB/week/wallet). What remains: a compromised operator key can still drain EVERY wallet to 0.1 GB, at 100 GB/wallet/week — the cap bounds the rate, not the total. No signed attestation exists. Mitigation: least-privilege daemon key, burn monitoring/alerting, and the caps. Signed attestation remains a documented follow-up before public launch. |
| F8 Medium — calendar-week limit | **OPEN, unchanged.** `currentWeek()` is still `block.timestamp / 7 days`. 100 GB in the last second of week N + 100 GB in the first second of week N+1 is still possible — and with G2, up to 200 GB per channel across a boundary. Accept in writing as a calendar-week limit, or implement a rolling window. |
| F11 Medium — single-EOA owner, no multisig/timelock | **OPEN, unchanged.** No `pause`, no timelock, no multisig, no ownership transfer anywhere (grep confirms zero matches). My R20 proves operator rotation is immediate and usable by an attacker who holds the owner key. For a friends-and-family pilot, deploy with a multisig as `owner` — that is the minimum credible mitigation; record single-key acceptance in writing if declined. |
| F12 Medium — no pause / emergency stop | **OPEN, unchanged.** No `pause()` exists. Emergency stop is still banning wallets one by one. Adding pause is a contract change that must land before mainnet, not after. |
| F14 Low — hand-rolled ERC-20, no `permit` | **OPEN, unchanged.** In-file implementation kept; `increaseAllowance`/`decreaseAllowance` added (F22 fixed). Swapping in real OpenZeppelin ERC20 + `permit` is still the recommended pre-mainnet step, with a full re-test after the swap. |
| F16 Low — `records` grows forever | **OPEN, accepted for the pilot.** No in-contract iteration over it. |
| F17 Low — truncation dust | **OPEN, documented.** My R19 proves it: $3.50 mints 11.666666666666666666 GB. Only $3/$6/$12 packages are whole GB. |
| F18 Low — Sybil bypass | **OPEN, accepted by design** (R42: no login, no IMEI). |
| F19 Low — `MockUSDC.mint` is public | **OPEN in the contract** (test-only file). Process mitigation only: never deploy to mainnet; deployment script must assert the official USDC address on chain 137. |
| F20/F21 Informational — timestamp, low-level calls | **Accepted.** Slither re-run: timestamp ×2, low-level-calls ×2 (now including the new `_safeTransferFrom`), no high/medium/low. |

### 10.5 Verification I ran myself

#### Function inventory (fixed contracts — who can call it, what state it changes)
**GBToken.sol** — `constructor(owner_)` sets `owner` (immutable),
`minter = address(0)`; `setMinter`/`setHook` owner-only, one-time,
contract-address-only; `approve` / `increaseAllowance` /
`decreaseAllowance` anyone (own allowance); `transfer` /
`transferFrom` holder/approved spender, hook-checked;
`mint` minter-only; `burn` own balance; `burnFrom` minter-only with
the 0.1 GB cutoff enforced in-token; `_burn` / `_transfer` internal,
hook-checked + recorded. `nonReentrant` on transfer/transferFrom/
mint/burn/burnFrom.

**AccessMetering.sol** — `constructor(usdc, token_, operator_,
revenueWallet_)` sets immutables + operator/revenue;
`gbForUsdc` pure; `currentWeek` view; `isAccessAllowed` view;
`recordsLength` view; `mintForPayment` operator-only, pull model;
`burnForUsage` operator-only, 2 GB/call + 100 GB/week caps;
`checkTransfer` / `recordTransfer` token-only (hook);
`registerWorker` / `freezeWorker` / `setBanned` / `setOperator` /
`setRevenueWallet` owner-only; `_safeTransfer` /
`_safeTransferFrom` private low-level USDC calls.

#### Compile — clean, and matches the shipped `build/`
- `npx solcjs --bin --abi --optimize --optimize-runs 200 -o
  build-reaudit GBToken.sol AccessMetering.sol MockUSDC.sol`
  (solc 0.8.24) — **exit 0, zero warnings, zero errors.**
- Fresh binaries are **byte-identical** to the shipped `build/`
  (`GBToken` and `AccessMetering` bins diff clean). `build-reaudit/`
  removed afterwards; `node_modules/` removed after testing
  (re-run needs `npm install` first).

#### Author's tests — re-run, 48/48 pass
- `node test/run-tests.js` on local Ganache: **48 passed, 0 failed.**
  Includes sequential sales ($3, $3, $12, no top-ups), $12+code =
  44 GB with $1.80/$10.20 split, frozen-code locked-wallet branch,
  $30+code weekly rejection, transfer-in vs mint limit, burn caps,
  cutoff, banned self-burn, one-time wiring.

#### First auditor's adversarial tests — re-run, 40/40 pass
- `node test/audit-adversarial.js` on local Ganache: **40 passed,
  0 failed.** Every exploit from §4 now fails; legitimate flows
  succeed.

#### My NEW adversarial tests — 38/38 pass
- File: `test/reaudit-adversarial.js` (re-auditor-written, kept in the
  contracts folder). Run: `node test/reaudit-adversarial.js` on local
  Ganache: **38 passed, 0 failed.**
- Coverage: R1 sequential sales with Access USDC balance asserted 0
  after every mint; R2 approve-too-little + hash-retry; R3 approve/
  revoke + hash-retry; R4 mint-to-victim with buyer's approval;
  R5 invented nonce + approval (F2 residual proven); R6 no
  double-counting of `weeklyReceived` on mint; R7/R8 wiring to an
  arbitrary contract (G1 proven); R9 hook unwired (G3 proven); R10
  burn caps + `weeklyBurned` counts `toBurn`; R11 200 GB/week (G2
  proven) + 100 GB/week burn cap; R13 banned-mint + hash-retry after
  unban; R14 unknown-code + hash-retry; R15 stranded USDC (G4 proven);
  R16 wrong-token constructor (G5 proven); R17 worker==buyer (G7
  proven); R18 zero transfer to banned receiver (G8 proven); R19
  $3.50 truncation dust; R20 immediate operator rotation (F11 proven).
- Three of my own test drafts were wrong on first run (R10 drain
  trace, R14b missing buyer funding, R17 weekly-limit arithmetic)
  and were corrected in the test file — each was a test-setup error,
  not a contract error; the contract behaved correctly in every case
  (the failed mints reverted for the right reasons: pull failed,
  weekly limit).

#### Slither — re-run fresh, 4 informational only
- Slither 0.11.6, fresh venv (`/tmp/reaudit-slither-venv`), solc
  0.8.24 static binary, 7 contracts, 102 detectors.
- **4 results, all Informational:** `timestamp` (weekly window in
  `mintForPayment` and `burnForUsage` — F20) and `low-level-calls`
  (`_safeTransfer` and the new `_safeTransferFrom` — F21). No high,
  medium, or low findings. Output saved in `SCAN.md` (identical to
  my fresh run). Slither does not catch G1/G2 — do not treat
  "Slither clean" as "safe".

#### Gas — measured on local Ganache (not mainnet)
- Deploy GBToken: 1,212,775 gas. Deploy AccessMetering: 2,031,159 gas.
- `mintForPayment` $3 no code: 313,879 gas (1st, cold storage),
  211,279 gas (2nd); $12 + code: 246,063 gas. Transfer 2.5 GB:
  187,832 gas. `burnForUsage` 2 GB: 157,888 gas. `registerWorker`:
  68,834 gas. `setBanned`: 45,753 gas.
- At Polygon gas prices these are a few tenths of a US cent per
  action (e.g. ~250k gas at 50 gwei ≈ 0.0125 POL). Gas on mainnet
  was NOT measured — re-measure at deployment.

#### ERC-20 surface check (re-run)
- `name`/`symbol`/`decimals` (18), `totalSupply`, `balanceOf`,
  `allowance`, `approve`, `transfer`, `transferFrom`, `Transfer` /
  `Approval` events: present, OZ-style semantics; infinite allowance
  not decremented (existing A15 re-run).
- Non-standard edges remaining: zero transfer to a banned wallet
  reverts (G8); no `permit` (F14); hand-rolled implementation, not
  OpenZeppelin (F14). No fee-on-transfer, no blacklist in `transfer`
  itself, no max-wallet / max-tx limits, no pause (F12).

### 10.6 Test-harness note — an ethers/Ganache estimation artifact, NOT a contract bug
During my testing, one retry-after-a-failed-mint (R3b) failed
deterministically through the standard ethers-v6 contract-call path
with "USDC pull failed" — while the identical call SUCCEEDED via
`eth_call`, SUCCEEDED via raw `eth_estimateGas` (0x55bb3), and SUCCEEDED
as a real transaction with an explicit gas limit (status 1, correct
state). The failure also disappeared with `cacheTimeout: 0` on the
ethers provider. Root cause is an ethers-v6 / Ganache estimation
artifact in this local harness (Ganache's µWS transport is
incompatible with this Node build and falls back to a NodeJS
implementation), not the contract: the contract executes correctly
through three independent paths. My test sends retry-after-failure
mints with an explicit gas limit and documents why. On mainnet the
operator/portal estimates gas against a real node (the raw
`eth_estimateGas` path), which works. If the portal ever hits this
pattern locally, use explicit gas or a fresh provider — do not "fix"
the contract for it.

### 10.7 What I could NOT verify
- No mainnet deployment, no mainnet transaction, no Polygonscan
  verification, no live USDC payment, no live Alchemy/Infura RPC
  call, no gas measurement on mainnet.
- No audit of the off-chain daemon / portal / control panel: the
  daemon's `burnForUsage` reporting, the off-chain payment
  verification (R37/R57), the WireGuard server's reading of
  `isAccessAllowed`, and the portal's dual-ledger mirroring (R10 v2
  A+C) are all outside this re-audit. F2 and F4 are the on-chain
  halves of those off-chain trust assumptions.
- No formal verification, no fuzzing beyond the 38 new checks above,
  no mainnet-fork test (deliberately — mainnet only, no Amoy, per the
  user's decision).
- The staged copies in `~/workspace/reddmule-wifi-repo/contracts/`
  were diffed against the live contracts and are byte-identical
  (GBToken, AccessMetering, MockUSDC, DEPLOYMENT_PLAN.md,
  PRELAUNCH_SCAN.md) — but the repo copy is the PRE-re-audit fixed
  version, not a post-G1/G2 version. Do not deploy from the repo
  until G1/G2 are fixed and the repo is re-synced.

### 10.8 Required fixes before mainnet pilot (checklist)
- [ ] **G1 (Medium):** validate minter/hook wiring in-contract
  (candidate's `token()` must equal this token), or at minimum make
  DEPLOYMENT_PLAN.md step 4 a named blocking gate (assert
  `minter() == hook() == Access` on-chain before any sale).
- [ ] **G2 (Medium):** decide the weekly-limit rule in writing —
  per-channel (100 minted + 100 received) with R15 rewritten, or
  combined cap with a `weeklyTransferIn` tracker — implement the
  chosen behaviour and add a test asserting it.
- [ ] **G3 (Low):** require `hook != address(0)` in `mint`
  (fail closed on a half-wired deployment).
- [ ] **G4 (Low):** add owner-only `sweepUsdc()` to `revenueWallet`.
- [ ] **G7 (Low):** reject `worker == address(this)` /
  `address(token)` in `registerWorker`, and the same guard in
  `setRevenueWallet`.
- [ ] **G9 (Low, procedure):** DEPLOYMENT_PLAN.md must require 12
  confirmations on the mint transaction before the daemon enables
  a peer.
- [ ] **G5 (Low, procedure):** deployment-script assertions for
  `token_` (is the deployed GBToken) and `usdcToken` (official
  Polygon USDC on chain 137); consider deleting MockUSDC from the
  repo before mainnet (F19).
- [ ] Re-run after the G1/G2 fixes: compile, author tests (48),
  adversarial tests (40), re-audit tests (38), Slither — all must
  pass on the changed code.
- [ ] Record as accepted pilot risks (in writing, before mainnet):
  F11 single-key owner (use a multisig as `owner` if at all
  possible), F12 no pause, F8 calendar-week limit, F2/F4 residuals
  (forced purchase bounded ≈ $30/week/victim; operator drain
  bounded 100 GB/wallet/week, no attestation), F14 hand-rolled
  ERC-20, F18 Sybil, F19 MockUSDC.
- [ ] After the fixes: re-sync the repo (`contracts/` in
  reddmule-wifi) with the fixed code, then — and only then — the
  user may copy from the repo to Remix and deploy to mainnet for
  the low-tier pilot, following DEPLOYMENT_PLAN.md pilot flows
  A–D. The second remote-control panel stays paused until the
  pilot passes.

**Files:** contracts unchanged (no source file was modified by this
re-audit). New file: `test/reaudit-adversarial.js` (38 new checks).
This section was appended to `AUDIT.md`; the original audit (§1–§8)
and the fixes section (§9) are preserved above, unedited.

---

## 11. FIXES-2 — applied 2026-12-29 after the re-audit (§10) (NOT covered by any audit)

The fixes below address the re-audit's G-series findings. **No audit
covers this code — a THIRD independent re-audit (round 3) is required
before mainnet.** This section is not a re-audit.

### 11.0 CORRECTION — the project's documented USDC address was wrong

While implementing G5, the OFFICIAL_USDC constant failed to compile:
the address used in this project's docs was a 42-hex-character string
— it can never be a real address. (The wrong string was corrected
out of this file on 2026-12-29; it is not reproduced here.) The correct Circle
native USDC on Polygon PoS (chain 137), verified against Circle /
Polygon docs on 2026-12-29, is
`0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` (40 hex characters,
ending …3359). The extra `F4` at the end of the project's copy was a
typo, propagated through DECISIONS.md, DEPLOYMENT_PLAN.md, the
contract comments, and the earlier audit text. It never reached
on-chain code before this fix (the contracts only ever used the
address in comments), so no funds were at risk — but any deployment
that had copied the 42-character string would have failed or, worse,
been pointed at the wrong token. Corrected in:
`AccessMetering.sol` (`OFFICIAL_USDC` constant + comments),
`DEPLOYMENT_PLAN.md`, `PRELAUNCH_SCAN.md`, `MockUSDC.sol` comment,
and `wireguard-data-bank/files/DECISIONS.md`. The historical text in
§1–§10 of this file still shows the old string — that is the record
of what was written then, not the address to use. **Use
`0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359`, and verify it on
Polygonscan before deploying.**

### 11.1 G1 (Medium) — FIXED: wiring validates the candidate IS the Access contract

- `GBToken.sol` — new `IAccessTokenCheck` interface (`token()`).
  `setMinter` / `setHook` now require
  `IAccessTokenCheck(candidate).token() == address(this)`, in
  addition to the existing one-time + code-length checks. Wiring to
  MockUSDC, to an Access contract for a DIFFERENT token, or to an
  EOA all revert, with minter/hook still `address(0)` — the token
  is never bricked and the wiring can be retried correctly.
  Proven: fixes2-tests G1a–G1i; updated reaudit tests R7/R8
  (previously proving the bug, now proving the fix).

### 11.2 G2 (Medium) — FIXED by written decision: R15 is per-channel

- **Decision, made here in writing (per the task): R15 is
  per-channel — 100 GB minted/week AND 100 GB received via
  transfer/week per wallet, 200 GB total max.** A combined 100 GB
  cap was NOT implemented, because it re-introduces the F9
  griefing vector (an unsolicited 100 GB transfer would block the
  victim's minting). No combined-cap implementation that avoids
  F9 was found — the two channels are genuinely independent, so
  the ruling was rewritten instead of the code being bent to fit it.
  Recorded in DECISIONS.md under R15 and in DEPLOYMENT_PLAN.md
  ("Ruling 15 — CLARIFIED 2026-12-29").
- `AccessMetering.sol` — `weeklyReceived` is now transfers-in
  ONLY: the mint no longer adds to it (`mintForPayment` no longer
  does `weeklyReceived[buyer][week] += totalGb`). The mint limit
  is checked against `weeklyMinted` (mints only); the transfer
  receiver limit is checked against `weeklyReceived` (transfers
  only). Proven: fixes2-tests G2a–G2i (100 received + 100 minted
  = 200 GB succeeds; 101st mint reverts; 101st received reverts;
  griefed victim can still mint; mint does not fill the received
  channel).

### 11.3 G3 (Low) — FIXED: hook unwired fails closed

- `GBToken.sol` — `mint`, `_transfer`, and `_burn` now
  `require(hook != address(0), "hook not wired")` instead of
  skipping the hook calls when unwired. A half-wired deployment
  reverts on mint/transfer/burn instead of silently minting with
  no ledger record and no R70 gate. Proven: fixes2-tests G3a–G3b;
  updated reaudit tests R9/R9a–R9c.

### 11.4 G4 (Low) — FIXED: sweep stranded USDC

- `AccessMetering.sol` — new owner-only `sweepUsdc()` (nonReentrant)
  sends the contract's whole USDC balance to `revenueWallet` and
  emits `UsdcSwept(amount)`. Safe because a correct mint leaves a
  0 balance (pull is split out in the same transaction); it can
  only move accidental funds. Reverts on a 0 balance. Proven:
  fixes2-tests G4a–G4b; updated reaudit test R15.

### 11.5 G5 (Low) — FIXED: constructor validates the token; official-USDC gate

- `AccessMetering.sol` — new `IGBTokenCheck` interface (`owner()`).
  The constructor now requires `IGBTokenCheck(token_).owner() !=
  address(0)`, so deploying with MockUSDC (or any non-GBToken) as
  `token_` reverts at deploy time, loudly. It also requires
  `usdcToken != token_`, `usdcToken != address(this)`, and
  `token_ != address(this)`.
- New `OFFICIAL_USDC` constant (corrected address, see §11.0) and
  `usdcIsOfficial()` view. The constructor does NOT hard-require
  the official address (that would break local tests, which use
  MockUSDC by design) — instead DEPLOYMENT_PLAN.md step 4 now has
  a BLOCKING gate: `usdcIsOfficial() == true` must be asserted
  on-chain before any sale. Proven: fixes2-tests G5a–G5b; updated
  reaudit test R16.

### 11.6 G7 (Low) — FIXED: worker / revenue address guards

- `AccessMetering.sol` — `registerWorker` now rejects worker ==
  `address(this)`, `address(token)`, `address(usdc)`, and `owner`.
  `setRevenueWallet` now rejects revenue == `address(this)`,
  `address(token)`, `address(usdc)`. `mintForPayment` now requires
  `worker != buyer` — a buyer can no longer be paid their own
  $1.80 commission back on their own purchase. Proven:
  fixes2-tests G7a–G7e; updated reaudit test R17.

### 11.7 G9 (Low) — FIXED (procedure): 12-confirmation wait on the mint tx

- `DEPLOYMENT_PLAN.md` pilot flow A now has a blocking step:
  **wait 12 confirmations on the mint transaction (R57) before
  the daemon enables the buyer's peer.** `AccessMetering.sol`
  NatSpec corrected — it previously said there was no separate
  12-confirmation wait; the wait is on the mint tx itself (there
  is no prior payment in the pull model). No code change — the
  daemon/operator procedure is the fix.

### 11.8 Accepted pilot risks — recorded in writing (re-audit §10.8)

Recorded here and in DEPLOYMENT_PLAN.md ("Accepted pilot risks"):

- **F11 — single-EOA owner, no multisig/timelock, no ownership
  transfer.** Deploy with a multisig as `owner` if at all
  possible. A single key for the pilot is accepted pilot risk.
- **F12 — no pause / emergency stop.** Emergency stop is banning
  wallets one by one. Adding pause is a contract change that must
  land before mainnet, not after — it was not added.
- **F8 — calendar-week limit.** 100 GB in the last second of week
  N + 100 GB in the first second of week N+1 is possible, per
  channel (up to 200 GB per channel across a boundary under G2).
- **F2 residual — operator chooses the buyer parameter.**
  Bounded: pull binds payment to the named buyer, but a
  compromised daemon key can force-purchase for any approved
  buyer, bounded by that buyer's approval and the 100 GB/week
  mint cap (≈ $30/week/victim). Mitigation: least-privilege
  daemon key, exact-amount approvals only (never unlimited),
  off-chain reconciliation of every mint, monitoring.
- **F4 residual — no signed usage attestation.** Bounded: burn
  caps (2 GB/call, 100 GB/week/wallet). A compromised operator
  key can still drain every wallet to 0.1 GB at 100 GB/wallet/
  week. Mitigation: least-privilege daemon key, burn
  monitoring/alerting. Signed attestation remains a documented
  follow-up before public launch.
- Carried over unchanged from §9.5/§10.4: F14 hand-rolled ERC-20
  (no `permit`), F16 records growth, F17 truncation dust, F18
  Sybil (accepted by R42 design), F19 MockUSDC public mint
  (never deploy to mainnet), F20/F21 informational (accepted).
  G6 (self-transfer inflates weeklyReceived) and G8 (zero
  transfer to a banned receiver reverts) are informational/
  cosmetic, unchanged.

Unchanged by these fixes, as required: mint price fixed $0.30/GB,
commission 15%, R70 B+C, 0.1 GB cutoff, 100 GB/week per channel,
no operator freeze, no proxy / no upgrade.

### 11.9 Verification of the FIXES-2 code (run 2026-12-29)

- **Compile:** solc 0.8.24, optimizer on, 200 runs — **exit 0, zero
  warnings, zero errors.** ABIs/binaries regenerated in `build/`.
- **Author tests:** `node test/run-tests.js` — **48 passed, 0 failed.**
- **First auditor's adversarial tests:**
  `node test/audit-adversarial.js` — **40 passed, 0 failed.**
  (One assertion updated for the intentional G2 change: A16c now
  expects weeklyReceived 98 GB, transfers-in only, not 108 GB.)
- **Re-auditor's adversarial tests:**
  `node test/reaudit-adversarial.js` — **51 passed, 0 failed.**
  (Was 38 checks; R6/R7/R8/R9/R11b/R15/R16/R17 updated for the
  intentional G1–G5/G7 behaviour changes, and new checks added
  for the sweep and the worker/revenue guards. Every updated
  check now asserts the FIXED behaviour, not the old bug.)
- **New FIXES-2 tests:** `node test/fixes2-tests.js` — **29 passed,
  0 failed.** Covers G1a–G1i (wrong-contract/EOA/cross-token
  wiring reverts, correct wiring works, one-time wiring), G3a–G3b
  (hook unwired fails closed), G2a–G2i (per-channel limits,
  101st mint/received revert, F9 preserved), G4a–G4b (sweep),
  G5a–G5b (wrong-token constructor reverts, usdcIsOfficial),
  G7a–G7e (worker/revenue guards, worker==buyer mint reverts).
- **Total: 48 + 40 + 51 + 29 = 168 checks, 0 failed.**
- **Slither 0.11.6, fresh** (`SCAN.md`) — **5 informational
  results only, no high/medium/low:** timestamp (×2 locations),
  low-level-calls (×2), and `incorrect-equality` (×1, NEW in this
  run — the `data.length == 0` check in `_safeTransfer` is
  pre-existing; an exact-length check on returndata, safe and
  deliberate, accepted).
- **What was NOT re-verified:** no mainnet deployment, no live
  USDC, no mainnet-fork test, no gas measurement on mainnet, no
  audit of the off-chain daemon/portal, no formal verification.
  **This section is not a re-audit. A THIRD independent re-audit
  (round 3) of this FIXES-2 code must pass before mainnet.**

---

## 12. CHANGES 2026-12-29 — R70-B / R87 / G2-A (NOT covered by any audit)

The changes below were written the same day as §11, by a different agent
than the auditors. **No audit covers this code — a THIRD independent
re-audit (round 3) is required before mainnet, and it must now cover
this change set as well as the FIXES-2 code.** This section is not a
re-audit. (Note: §9 and §11 above still record the pre-change state —
"mint price fixed $0.30/GB" and "R70 B+C" — as the assumptions of their
day. Those lines are history, not the current code; the current code is
described in this section and in DEPLOYMENT_PLAN.md.)

### 12.1 R70 — B ALONE (correction of a wrongly recorded pick)

- B + C was wrongly recorded as picked on 2026-12-29; the user never
  picked B + C. The real pick, in the user's own words after seeing the
  options, is **B alone — transfer burns attribution; receiving wallet
  needs its own code. Mint price: B — price-setting function instead of
  fixed $0.30/GB. Operator freeze: A — no freeze.** Recorded in
  DECISIONS.md (R70) and UNDECIDED_RULINGS.md.
- What changed in code: NatSpec corrected everywhere (was "B + C").
  Attribution-burning behaviour is unchanged (it was already implemented).
- **Mint price function (R70 mint B):** the fixed constant
  `PRICE_PER_GB_MICRO_USDC = 300_000` is DELETED from AccessMetering.
  New state variable `pricePerGbMicroUsdc` (default 300_000 = $0.30/GB)
  + owner-only `setPricePerGb(newPrice)` (reverts on 0, emits
  `PricePerGbChanged`). `gbForUsdc()` changed from `pure` to `view`.
  There is NO in-contract price cap. Tension flagged, not resolved:
  R72 (picked 2026-12-29) removed the control-panel price lever
  permanently and says portal packages ($3/$6/$12) are the price — this
  on-chain function is not the panel lever, but any price change moves
  mint math (and Dust per dollar) away from the portal packages, so the
  operator must keep them aligned or leave the price at the default.
- **Operator freeze A:** confirmed — no freeze function exists in either
  contract (grep 2026-12-29). `freezeWorker` freezes a worker *code*,
  not a token balance. Banning still blocks buying/sending/receiving
  and access; it does not seize or freeze a balance.
- **C gate — OPEN CONFIRMATION ITEM, not removed:** the clean-wallet +
  receiver-limit gate from draft C REMAINS in `checkTransfer` (both
  sides clean, receiver under the 100 GB/week received channel). It was
  NOT removed by the R70-B change, because removing it would leave the
  G2=A received channel unenforced and let a banned wallet launder its
  balance to a fresh wallet. R70 as picked is B alone; whether the C
  gate stays is for the user to confirm. Until then the gate stays and
  is documented as retained, not as picked.

### 12.2 R87 — Reddmule Dust (picked 2026-12-29, confirmed "yes, 100%")

- Hardcoded ratio **0.1 Dust per 1 GB Wi-Fi (10:1)**. Dust is a second
  balance on GBToken (`dustBalanceOf`, `totalDustSupply`,
  `dustName = "Reddmule Dust"`, `dustSymbol = "RDUST"`,
  `dustForGb()`), not a separate token contract. Dust represents
  entitlement to cell data, not cellular bytes (a token cannot carry
  radio/internet data; the actual cell data lives off-chain — Citrus
  eSIM / server reserve).
- Minted together with GB at purchase, in the same transaction:
  $3 → 10 GB + 1 Dust, $6 → 20 GB + 2 Dust, $12 → 40 GB + 4 Dust.
  Bonus GB is included in the Dust count: $12 + code → 44 GB + 4.4 Dust
  (a documented choice — the ratio rule is per GB of Wi-Fi minted).
- Sends ONLY through `GBToken.sendGB(to, amount)`: moves GB and Dust
  together at 10:1, or reverts if Dust is insufficient
  (`insufficient Reddmule Dust for send (R87 10:1)`). Direct
  `transfer()` / `transferFrom()` / `approve()` /
  `increaseAllowance()` / `decreaseAllowance()` now REVERT.
- Sendable but NOT swappable or withdrawable: no DEX swap, no approve
  to another contract, no cash-out for USDC (no such function exists on
  either contract); the only ways GB/Dust leave a wallet are a
  contract-approved sendGB or burn-for-usage. The community token is
  called Reddmule Dust — "Kick" was considered and rejected.
- Dust is NOT burned when GB is burned for usage (burn/burnFrom leave
  `dustBalanceOf` untouched).
- **Honest limit — insufficient-Dust revert currently unreachable:**
  with only mint / sendGB / burn as the GB paths, a wallet's Dust is
  always >= floor(GB / 10) — minting gives exactly GB/10 Dust, sends
  move both at floor(amount/10), burns remove GB but never Dust. So the
  Dust guard in `_transfer` cannot be triggered through any current
  public function; it is defense-in-depth for a future Dust-spend path
  (e.g. cell-data redemption burning Dust), which does not exist yet
  and needs its own ruling first. The new test file proves the
  invariant instead of faking the revert (see §12.4).
- **Open conflict — R87 vs R64:** R64 says show only the Wi-Fi balance
  and keep cell data hidden; R87 requires Dust to be shown so it can be
  sent. Unresolved; flagged in DEPLOYMENT_PLAN.md.

### 12.3 G2 — A, CONFIRMED 2026-12-29 (per-channel weekly limits)

- No code change. `weeklyMinted` / `weeklyReceived` already implement
  per-channel limits: 100 GB minted + 100 GB received per wallet per
  week, 200 GB total max. The pick confirms the implemented behaviour;
  it is no longer an unconfirmed design call.

### 12.4 Verification of this change set (run 2026-12-29)

- **Compile:** solc 0.8.24, optimizer on, 200 runs — **exit 0, zero
  warnings, zero errors.** ABIs/binaries regenerated in `build/`.
- **Author tests:** `node test/run-tests.js` — **51 passed, 0 failed**
  (was 48; +3 new Dust-move checks in §4).
- **First auditor's adversarial tests:**
  `node test/audit-adversarial.js` — **43 passed, 0 failed** (was 40;
  A14/A15 rewritten for the R87 reverts: direct transfer/transferFrom/
  approve now revert, sendGB(0) is the no-op, allowance stays 0; A21
  friend balance corrected 49 → 48 GB because A15 no longer moves
  1 GB from buyer to friend).
- **Re-auditor's adversarial tests:**
  `node test/reaudit-adversarial.js` — **51 passed, 0 failed**
  (unchanged; transfer calls became sendGB).
- **FIXES-2 tests:** `node test/fixes2-tests.js` — **29 passed,
  0 failed** (unchanged; transfer calls became sendGB).
- **New R70/R87 tests:** `node test/r70-r87-tests.js` — **42 passed,
  0 failed.** Covers: Dust ratio minting (10+1 / 20+2 / 40+4, plus
  44+4.4 with code), send-gate (direct transfer/transferFrom revert,
  sendGB at ratio succeeds, full-balance send with exactly enough
  Dust), non-swappable/non-withdrawable (approve/increase/decrease
  revert, allowance 0, no cash-out/swap/withdraw/freeze function in
  either ABI, sweepUsdc leaves GB/Dust untouched), R70 transfer-burns-
  attribution (receiver cannot use sender's code, own code works),
  price-setting function (default $0.30/GB, non-owner reverts, 0
  reverts, $0.60/GB → $3 = 5 GB + 0.5 Dust, back to $0.30/GB), G2=A
  per-channel trackers, and the Dust invariant (D5: Dust >= floor(GB/10)
  after fractional sends + a burn; full-balance send succeeds).
- **Total: 51 + 43 + 29 + 51 + 42 = 216 checks, 0 failed.**
- **Slither 0.11.6, fresh** (throwaway venv `/tmp/slither-venv-r70`,
  solc 0.8.24 static binary) — **5 informational results only, no
  high/medium/low:** timestamp (×2, weekly window — F20, accepted),
  low-level-calls (×2, `_safeTransfer`/`_safeTransferFrom` — F21,
  deliberate), incorrect-equality (×1, pre-existing `data.length == 0`
  check). No NEW findings vs the FIXES-2 run. Slither does not catch
  logic/design issues — it is not a substitute for the round-3 re-audit.
- **USDC address sweep:** the wrong 42-char string was removed from the
  live contracts/docs (this file, DEPLOYMENT_PLAN.md, PRELAUNCH_SCAN.md,
  DECISIONS.md, PAYMENT_GUIDE, FEATURE_SURVEY.md). It still appears in
  generated/history files deliberately not edited (portal + control-panel
  built bundles, `space-versions/`, `push-batches/*.json`, hidden
  conversation files) — see DEPLOYMENT_PLAN.md "Changes 2026-12-29".
- **What was NOT re-verified:** no mainnet deployment, no live USDC, no
  mainnet-fork test, no gas measurement on mainnet, no audit of the
  off-chain daemon/portal, no formal verification. **This section is not
  a re-audit. A THIRD independent re-audit (round 3) of the FIXES-2 code
  PLUS this R70-B / R87 code must pass before mainnet. Nothing is
  deployed, no real money, no real keys.**

---

## 13. CHANGES 2026-12-29 — Dust fixes, Fixes 1–3 (NOT covered by any audit)

The changes below apply the three user-picked R87 rulings recorded in
DECISIONS.md (R87) and UNDECIDED_RULINGS.md (R87) on 2026-12-29, to the
contracts AND the customer portal. **No audit covers this code — a THIRD
independent re-audit (round 3) is required before mainnet, and it must
now cover the FIXES-2 code (§11), the R70-B / R87 code (§12), AND this
change set.** This section is not a re-audit. (Note: §12 above still
records the pre-change state — "44 GB + 4.4 Dust" and "the C gate
REMAINS" — as the assumptions of its day. Those lines are history, not
the current code; the current code is described in this section and in
DEPLOYMENT_PLAN.md.)

### 13.1 Fix 1 — Dust on bonus GB: 5 Dust, NOT 4.4

- **Rule (user pick, 2026-12-29):** "$12 with a worker code (44 GB)
  mints 5 Dust, not 4.4" — "just give the 5 instead of 4.4". Base
  tiers unchanged: $3 → 10 GB + 1 Dust, $6 → 20 + 2, $12 → 40 + 4.
- `GBToken.sol` — new `dustForMint(uint256 gbAmount)` (public, pure):
  exact 10:1, rounded UP to whole Dust. 44 GB → 5 Dust (the bonus 4 GB
  carries 1 Dust, rounded up from 0.4); 40 GB → 4, 10 GB → 1, 5 GB → 1
  (a $3.50 mint of 11.666 GB mints 2 Dust, not 1.1666). `mint()` now
  uses `dustForMint()` instead of `dustForGb()`. This is NOT a strict
  10:1 on the bonus — the bonus Dust is deliberately rounded up to a
  whole Dust, documented in the function NatSpec and in the file
  header. `dustForGb()` is UNCHANGED (exact 10:1) and is still what
  `sendGB` uses to move Dust — so a wallet that minted 44 GB + 5 Dust
  keeps 0.6 Dust after sending its full 44 GB balance.
- Portal (`server/src/actions.ts`) — new `dustGrantedForBuy(totalGb)`
  grants the same rounded-up Dust on a verified buy (44 GB → 5 Dust),
  used in `creditVerifiedOrder`; `dustGbForWifiGb()` now rounds the
  Dust shown for the Wi-Fi held UP to whole Dust (44 GB shows 5 Dust).
  Both are documented as the mint rule, matching `dustForMint()`.
- Tests updated: `r70-r87-tests.js` D1g (44 + 5), D1h (new:
  `dustForMint` values + `dustForGb(44)` still 4.4), D2d/D2f, D4c
  (4 + 5 = 9), D5a/D5d (9 − 8.2 = 0.8 left), D6g ($3 at $0.60/GB →
  5 GB + 1 Dust, rounded up from 0.5); `run-tests.js` §4 (buyer minted
  95 GB → 11 Dust: 4 + 5 + 2); portal `portal-tier-dust-tests.js`
  D3/D4 (44 → 5).

### 13.2 Fix 2 — Dust as Wi-Fi is used, pick A: Dust STAYS

- **Rule (user pick, 2026-12-29):** "Dust stays — using Wi-Fi does NOT
  burn Dust, except Dust is only spent to turn on/keep on the Wi-Fi;
  when it reaches 10 GB it gets spent down to 0.5, then access is
  halted until you top up more." Error messages, exactly as written
  (lowercase): "not enough reddmule dust" or "not enough reddmule
  wifi gb".
- On-chain: `burnForUsage` must NOT burn Dust — verified, and kept:
  `GBToken._burn` / `burnFrom` never touch `dustBalanceOf` (no code
  change needed on-chain; the NatSpec in `GBToken.mint` / `burn` /
  `AccessMetering.burnForUsage` now states it). Proven by tests, not
  just by reading: `run-tests.js` §7 (buyer drained to the 0.1 GB
  cutoff keeps all 10.713 Dust), `r70-r87-tests.js` D8a/D8b/D8g
  (burn-for-usage and self-burn leave Dust untouched, including at
  the cutoff).
- The 10 GB → 0.5 GB spend-down is the off-chain cellular-reserve
  cycle ALREADY in the portal (R48/R65: `fundCellularReserve` /
  `deductUsage` — reserve builds 1 GB per $3 to 10 GB, spends down to
  0.5 GB, rebuilds on the next buys). No new on-chain spend path was
  added, and no Dust deduction exists in the portal's metering path
  (`deductUsage` never mentions Dust — asserted by the portal test
  preflight).
- Portal: new `accessHaltReason(ctx, account, cutoffGb)` returns the
  exact string or null — "not enough reddmule wifi gb" when the
  unified Wi-Fi + cellular balance is at/below the 0.1 GB cutoff
  (R14); "not enough reddmule dust" when, for a wallet in the eSIM
  hybrid flow, the reserve has spent down to ≤ 0.5 GB and the Wi-Fi
  held carries under 0.1 Dust (the Dust backing 1 GB of Wi-Fi — the
  halt uses the exact 10:1 backing, not the rounded-up Dust shown).
  Plain Wi-Fi wallets (no eSIM) are governed by the R14 cutoff only.
  Wired into the access-check path in three places: `enforcePeerState`
  (peer goes to "cutoff" on a Dust halt), `operatorSetPeerStatus`
  (re-enable throws the exact string), and the daemon poll result
  (new `haltReason` field, set when the peer is cut off). The
  `D8g`/`D8g2` contract tests cover the on-chain half (access false
  at exactly 0.1 GB, burn at the cutoff reverts); the portal
  `portal-tier-dust-tests.js` H1/H2 cover both exact strings.

### 13.3 Fix 3 — Transfer gate B: the draft-C gate is REMOVED

- **Rule (user pick, 2026-12-29):** "gate goes — remove the draft-C
  transfer gate, R70 B alone, no clean-wallet check." The open
  confirmation item from §12 is now decided.
- `AccessMetering.sol` — `checkTransfer` kind TRANSFER no longer
  checks `!banned[from]` / `!banned[to]` (both `require`s deleted;
  the now-unused `from` parameter is left unnamed so the compile
  stays warning-free). The NatSpec, the file-header TRANSFER RULES,
  the TRUST NOTES, the `banned` mapping comment, and `setBanned`
  were all updated: banning blocks buying (`mintForPayment`) and
  access (`isAccessAllowed`) only. The kind-MINT hook check
  (`!banned[to]`) is UNCHANGED — it is not part of the transfer gate,
  and `mintForPayment` blocks banned buyers anyway.
- **Accepted consequence, recorded:** a banned wallet CAN send its
  balance to a fresh wallet, and CAN receive GB. That is the pick, not
  a bug — recorded here, in DECISIONS.md (R87), and in
  DEPLOYMENT_PLAN.md ("Changes 2026-12-29 — Dust fixes").
- G2=A per-channel limits are STILL enforced, by the separate weekly
  trackers, not by any gate: the mint limit is checked in
  `mintForPayment` against `weeklyMinted` (a sender at 100 GB
  minted/week is still blocked), and the received limit is checked in
  `checkTransfer` against `weeklyReceived` (a receiver at 100 GB
  received/week is still blocked). `recordTransfer` still increments
  `weeklyReceived` on every transfer. Proven: `r70-r87-tests.js`
  D8e/D8e2 (101st received GB reverts) and D8f (101st minted GB
  reverts); `fixes2-tests.js` G2e (101st received GB reverts) is
  unchanged and still passes.
- Tests updated for the intended new behaviour: `run-tests.js` §9
  (transfer TO a banned wallet succeeds; banned wallet CAN send),
  `audit-adversarial.js` A11a (banned CAN transfer out; A11b/A11c
  balances and A21 friend balance updated for the moved 1 GB),
  `reaudit-adversarial.js` R9c (banned CAN transfer once the hook is
  wired) and R18 (zero sendGB to a banned receiver now succeeds);
  new `r70-r87-tests.js` D8c/D8d (banned CAN send to a fresh wallet,
  banned CAN receive).

### 13.4 Verification of this change set (run 2026-12-29)

- **Compile:** solc 0.8.24, optimizer on, 200 runs — **exit 0, zero
  warnings, zero errors.** ABIs/binaries regenerated in `build/`.
- **Author tests:** `node test/run-tests.js` — **52 passed, 0 failed**
  (was 51; +1 Dust-stays check in §7).
- **First auditor's adversarial tests:**
  `node test/audit-adversarial.js` — **43 passed, 0 failed**
  (unchanged count; A11/A21 updated for the gate removal).
- **Re-auditor's adversarial tests:**
  `node test/reaudit-adversarial.js` — **51 passed, 0 failed**
  (unchanged count; R9c/R18 updated for the gate removal).
- **FIXES-2 tests:** `node test/fixes2-tests.js` — **29 passed,
  0 failed** (unchanged).
- **R70/R87 tests:** `node test/r70-r87-tests.js` — **52 passed,
  0 failed** (was 42; +1 dustForMint check D1h, +9 new D8 checks
  for Fixes 2–3).
- **Total: 52 + 43 + 51 + 29 + 52 = 227 checks, 0 failed**
  (baseline before this change set: 216/216).
- **Portal:** `portal-tier-dust-tests.js` (new) — **13 passed,
  0 failed**: exact tiers ($2.99 → none, $5.90 → $3/10 GB, $11.90 →
  $6/20 GB, $13 → $12/40 GB), Dust granted 10 → 1 / 40 → 4 /
  44 → 5, Dust shown 44 → 5, both exact halt strings. Typecheck
  clean: `./node_modules/.bin/tsc --noEmit -p server/tsconfig.json`
  and `-p client/tsconfig.json`, both exit 0. (Note: `bun x tsc
  --noEmit` does not forward in this shell — it prints tsc help;
  the direct tsc runs above are the equivalent check.)
- **Slither 0.11.6, fresh** (throwaway venv `/tmp/slither-venv-dust`,
  solc 0.8.24 via solc-select, 10 contracts, 102 detectors) —
  **5 informational results only, no high/medium/low:** timestamp
  (×2, weekly window — F20, accepted), low-level-calls (×2,
  `_safeTransfer`/`_safeTransferFrom` — F21, deliberate),
  incorrect-equality (×1, pre-existing `data.length == 0` check).
  No NEW findings vs the §12 run.
- **Repo sync:** the staged copy in
  `~/workspace/reddmule-wifi-repo/contracts/` was re-synced to the
  fixed contracts (GBToken, AccessMetering, MockUSDC,
  DEPLOYMENT_PLAN.md, PRELAUNCH_SCAN.md, AUDIT.md, SCAN.md, test/)
  and `diff -r` verified clean. NOT pushed to GitHub.
- **What was NOT re-verified:** no mainnet deployment, no live USDC,
  no mainnet-fork test, no gas measurement on mainnet, no audit of
  the off-chain daemon beyond the portal logic tested here, no formal
  verification. **This section is not a re-audit. A THIRD independent
  re-audit (round 3) of the FIXES-2 code PLUS the R70-B / R87 code
  PLUS these Dust fixes must pass before mainnet. Nothing is deployed,
  no real money, no real keys.**

---

## 14. ROUND-3 RE-AUDIT — fresh independent re-audit of the FIXES-2 + R70-B/R87 + Dust-fixes code (2026-12-29)

**Round-3 re-auditor:** a new independent audit subagent — not the fix
author, not the first auditor, not the round-2 re-auditor. I assumed the
fixes may have introduced new bugs, did not trust the fix author's test
results (§11–§13) or the earlier suites, and verified everything myself
from source: fresh compile (byte-compared against the shipped `build/`),
re-ran all five existing suites, wrote my own 95 new adversarial checks
(`test/round3-adversarial.js`), ran Slither fresh, measured gas, read the
portal's Dust logic in source (`actions.ts`), and diffed the staged repo
copy. No contract source file was modified by this re-audit.

**Scope:** `GBToken.sol`, `AccessMetering.sol` as fixed through §13,
`MockUSDC.sol` (test-only), `DEPLOYMENT_PLAN.md`,
`~/workspace/wireguard-data-bank/files/DECISIONS.md` (R70, R72, R87),
and the portal Dust logic in
`~/workspace/ts-spaces/wi-fi-gb-customer-portal/server/src/actions.ts`
(read-only; portal behaviour is verified only where it touches the
contract/Dust semantics).

### 14.1 VERDICT

| Contract | Verdict |
|---|---|
| GBToken.sol | **SAFE WITH FIXES** (fix/record H2, H3) |
| AccessMetering.sol | **SAFE WITH FIXES** (decide H1, record H3) |
| **Overall** | **SAFE WITH FIXES — do not deploy yet** |

No new Critical or High was found. The §11–§13 fixes are real: F1, F3,
G1, G3, G4, G5, G7 are genuinely fixed (re-verified below), the Dust
minting matches the user's picks (44 GB → 5 Dust, Dust stays on burn),
and the transfer gate really is removed (see §14.4). But the round
surfaces three new Mediums (H1–H3) that must be decided or recorded
before mainnet — H1 is a genuine conflict between two of the user's own
picks (R70-mint-B vs R72), and H3 is a contract–portal enforcement gap
the fix reports do not mention. After H1 is decided (by the user, in his
own words) and H2/H3 are recorded as accepted pilot risks with the
guardrails in §14.8, this code is fit for a low-tier friends-and-family
mainnet pilot — with F11, F12, F8 and the F2/F4 residuals still recorded
as accepted pilot risks (see §14.7).

**Findings in this round (new H-series plus carried-over opens):**

| Severity | Count | IDs |
|---|---|---|
| Critical | 0 | — |
| High | 0 | — |
| Medium | 3 new + 5 carried | H1, H2, H3; F2-residual, F4-residual, F8, F11, F12 |
| Low | 2 new + 5 carried | H4, H5; F14, F16, F17, F18, F19 |
| Informational | 2 new + 2 carried | H6, H7; F20, F21 |
| **New findings (H-series) only** | **7** | H1–H7: 3 Medium, 2 Low, 2 Informational |

Slither was re-run fresh (§14.6) and found only the same 5 informational
items — Slither does not catch H1–H3 either; they are logic / ruling /
contract–portal-semantics issues, found by reading the code and the
portal source and by adversarial testing.

### 14.2 Fix verification — what §11–§13 claimed, re-checked

| Claim | Re-audit verdict |
|---|---|
| F1 Critical — pull model, `usdcCredited` deleted | **VERIFIED FIXED.** `grep usdcCredited` returns nothing. Sequential sales proven in my R-tests and in the re-run author suite; Access USDC balance is 0 after every mint (my Z5). |
| F3 High — owner can never mint, one-time wiring, cutoff in token | **VERIFIED FIXED.** `minter` starts at `address(0)`; owner mint reverts before and after wiring (my O1); `setMinter`/`setHook` second calls revert (O2a/O2b); `burnFrom` enforces the 0.1 GB cutoff in-token (B4a/B4b + D4a). |
| G1 Medium — wiring validates candidate IS the Access contract | **VERIFIED FIXED.** `setMinter` to MockUSDC reverts, to an Access wired to a *different* token reverts, to an EOA reverts (my O2c/O2d/O3a); correct wiring still works after failed attempts (O3b). |
| G2 Medium — per-channel limits (G2=A) | **VERIFIED FIXED/CONFIRMED.** 100 minted + 100 received = 200 GB in one week succeeds; 101st mint reverts (G8); 101st received GB reverts (G6b); mint does not add to `weeklyReceived`, transfer does not add to `weeklyMinted` (G7b/G8b). |
| G3 Low — hook unwired fails closed | **VERIFIED FIXED.** `mint`, `_transfer`, `_burn` all `require(hook != address(0))` — read in source; the existing suites' R9 checks re-run green. |
| G4 Low — `sweepUsdc()` | **VERIFIED FIXED.** Stranded $5 swept to revenue (O4b); non-owner reverts (O4a); zero balance reverts (O4d); sweep leaves GB/Dust untouched (O4c). |
| G5 Low — constructor validates token; official-USDC gate | **VERIFIED FIXED.** Wrong-token constructor reverts (existing G5 tests re-run); `OFFICIAL_USDC` is the corrected 40-hex address `0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359` (my Z4). The 42-char string appears nowhere in either contract (grep). |
| G7 Low — worker/revenue guards, worker != buyer | **VERIFIED FIXED.** `worker == buyer` mint reverts (C3a); `registerWorker`/`setRevenueWallet` guards re-run green; frozen code still works for the locked wallet and blocks new wallets (C3b/C3c). |
| G9 Low — 12 confirmations on the mint tx | **VERIFIED AS PROCEDURE.** Present in `DEPLOYMENT_PLAN.md` pilot flow A (read); no on-chain enforcement is possible or claimed. |
| R70 B alone — transfer burns attribution | **VERIFIED.** Receiver cannot use the sender's code; own code works (existing tests re-run); no attribution is recorded on transfer (source read). |
| R70 mint B — price-setting function | **VERIFIED AS IMPLEMENTED, with a new conflict** — see H1. Default 300,000 ($0.30/GB), 0 reverts, non-owner reverts (P1/P3a/P3b). |
| R87 Dust — 44 GB → 5 Dust (Fix 1) | **VERIFIED.** `$12+code` mints 44 GB + 5 Dust (D1d); `dustForMint` values proven for 44/40/11.666…/5/0.1 GB (D2a–D2e); sends still move Dust at exact 10:1 via `dustForGb` (D2g, S5, S6). |
| R87 Dust stays on burn (Fix 2, pick A) | **VERIFIED.** Drain to the 0.1 GB cutoff leaves Dust unchanged (D4b); self-burn leaves Dust unchanged (D4e). |
| R87 transfer gate B removed (Fix 3) | **VERIFIED — see §14.4 for the full ruling.** Banned CAN send (G1) and CAN receive (G2); banned still cannot buy (G3) and has no access (G2b). |
| Portal tier/Dust 13/13 (§13.4) | **VERIFIED.** `node portal-tier-dust-tests.js` re-run: **13 passed, 0 failed.** `accessHaltReason` in `actions.ts` matches the §13 description: 0.1 Dust threshold, eSIM wallets only (`esimStatus !== "none"`), exact 10:1 backing of Wi-Fi held — see H3 for the gap this leaves. |

### 14.3 NEW findings (H-series)

#### H1 — MEDIUM — R70-mint-B vs R72: the on-chain price function is an uncapped, immediate, single-key lever that can silently break the portal's $3/$6/$12 tiers
- **Location:** `AccessMetering.sol:637` (`setPricePerGb`), `:208`
  (`pricePerGbMicroUsdc`, no cap), `:300000` default.
- **Facts:** R70-mint-B (picked) replaced the fixed $0.30/GB constant
  with an owner-set price. R72 (picked) removed the control-panel price
  lever *permanently* and says portal packages ($3/$6/$12) are the
  price. The contracts' NatSpec flags the tension but does not resolve
  it — and the code implements only the R70 half: any owner call changes
  mint math for all later mints, immediately, with no cap, no timelock,
  no multisig, and no on-chain link to the portal packages.
- **Proof (my P2, P4):** `setPricePerGb(600_000)` → $3 mints 5 GB
  instead of 10. `setPricePerGb(30_000_000)` ($30/GB — no cap, the call
  succeeds) → $3 mints 0.1 GB. Both are single-owner transactions; the
  portal would still advertise "$3 → 10 GB" while the contract mints
  something else. Past mints are unaffected (P5), so the damage is
  forward-only — but a wrong price silently under-delivers every sale
  until someone notices, and the portal's off-chain ledger (which
  credits packages, not `gbForUsdc`) would then disagree with the
  chain about what a buyer owns.
- **Fix (required before mainnet — needs a USER decision, not just
  code):** the user picked both R70-mint-B and R72, and they point in
  opposite directions. Decide in his own words: either (a) keep the
  function but bound it — a price cap (e.g. ±50% of $0.30/GB) and/or a
  timelock, plus a written procedure that any price change ships with a
  matching portal-package change; or (b) remove `setPricePerGb`
  entirely (hard-code $0.30/GB again) to match R72's "remove the lever
  permanently", which would supersede the R70-mint-B pick and must be
  recorded as such. Until one is picked, the default $0.30/GB must be
  left untouched and the deployment checklist must assert
  `pricePerGbMicroUsdc == 300_000` on-chain before any sale.

#### H2 — MEDIUM — Dust is NOT 10:1 once the price moves or a mint is off-package: `dustForMint` rounds UP to whole Dust
- **Location:** `GBToken.sol:336` (`dustForMint`), called only from
  `mint` (`:396`).
- **Facts:** R87 says the ratio is "hardcoded 10:1". That is true only
  for the three package tiers at the default price. `dustForMint`
  rounds any fractional Dust UP to the next whole Dust, so every
  sub-10-GB mint yields at least 1 full Dust, and the over-mint grows
  as GB-per-dollar shrinks.
- **Proof (my D2c–D2e, P2b, P4c):** $3.50 at default price mints
  11.666… GB + **2 Dust** (exact ratio 1.1666 — +71% Dust). $3 at
  $0.60/GB mints 5 GB + **1 Dust** (exact 0.5 — +100%). $3 at $30/GB
  mints 0.1 GB + **1 full Dust** — Dust is 100× the 10:1 ratio per GB
  bought. The user's "5 not 4.4" pick *requires* rounding up for the
  44 GB case, so the rounding itself is picked — but its interaction
  with the uncapped price function (H1) is not: at any price above
  $0.30/GB the Dust entitlement per dollar exceeds the GB entitlement
  per dollar, and Dust is a promised entitlement to cell data (R87).
  Edge: `dustForMint(1 wei)` returns **0** (D2f) — at an extreme price
  a $3 buyer could receive GB with zero Dust, the mirror image.
- **Fix:** either (a) bound it via H1's price cap, so the Dust:GB
  ratio cannot invert in practice, and document that Dust is
  whole-Dust-rounded (portal already shows it that way); or (b) mint
  Dust at the exact ratio in sub-Dust units (18 decimals allow it) —
  but that contradicts the user's explicit "5 not 4.4" pick and must
  not be done without him re-picking. Minimum before mainnet: record
  the rounding + price interaction as accepted, with the price cap
  from H1 as the bound. Note the portal's `dustGrantedForBuy` rounds
  the same way, so portal and contract agree on *granted* Dust — the
  divergence is against the "10:1" *claim*, not between the two
  systems.

#### H3 — MEDIUM — No on-chain Dust-spend / Dust-halt rule exists: the 10 GB → 0.5 GB spend-down and the "not enough reddmule dust" halt are portal-only
- **Location:** `GBToken.sol` / `AccessMetering.sol` (absence);
  portal `actions.ts:307` (`accessHaltReason`).
- **Facts:** R87 Fix 2 (pick A) says Dust "is only spent to turn on /
  keep on Wi-Fi; when it reaches 10 GB it gets spent down to 0.5, then
  access is halted until you top up". None of that exists on-chain:
  - `grep dustBalanceOf` across both contracts: Dust increases only
    in `mint`, decreases only in `_transfer` (sendGB). No function
    burns, spends, or gates on Dust anywhere on-chain.
  - The exact strings "not enough reddmule dust" / "not enough
    reddmule wifi gb" appear in the contracts **only in NatSpec
    comments** — never as a revert string, never in a `require`.
  - The portal's `accessHaltReason` (read in source, not just tested)
    never reads the on-chain `dustBalanceOf`. It derives Dust as
    `wifiHeld × 0.1` from the *off-chain* ledger, applies it only to
    eSIM wallets (`esimStatus !== "none"`) whose cellular reserve has
    spent down to ≤ 0.5 GB, and halts below 0.1 Dust. The portal code
    itself admits the two Dust numbers differ ("the on-chain v2 Dust
    is a separate balance that only grows on mint and moves on send,
    so after usage/sends the two can differ by the rounding").
- **Proof of the divergence (my D4b + portal source):** burn GB to the
  0.1 GB cutoff on-chain and Dust stays put — the wallet still holds
  all its on-chain Dust — while the portal's derived Dust falls with
  the Wi-Fi held (0.1 GB held → 0.01 Dust) and the portal halts it.
  Conversely a wallet that sent its full 44 GB keeps 0.6 Dust
  on-chain (my S6) while the portal computes 0 Dust from 0 Wi-Fi held.
  The portal's halt is therefore conservative relative to on-chain
  Dust (it halts when on-chain Dust would allow), which is the safe
  direction for access — but the on-chain Dust balance plays **no
  role in any access decision**, and the 10 → 0.5 GB spend-down is
  enforced only by the portal/daemon, which the contracts cannot see.
  If the portal ledger is bypassed (direct contract interaction) or
  drifts from the chain, nothing on-chain enforces the Dust rule.
- **Fix:** before mainnet, record in writing that Dust-spend/halt
  enforcement is portal-only and the on-chain Dust balance is
  currently an entitlement record, not an access gate — and do not
  claim on-chain enforcement in the portal copy or DEPLOYMENT_PLAN.md.
  Before public launch, either add an on-chain Dust-spend path (needs
  its own ruling first — the fix author already notes this) or keep the
  portal-only design with the daemon/portal trust already accepted for
  F2/F4. This is a Medium, not a High, because the pilot's metering
  and access are already off-chain-trusted throughout (daemon burns,
  portal ledger), so H3 adds no *new* trust party — it only corrects
  the claim about where the Dust rule lives.

#### H4 — LOW — Receiver-channel griefing (the F9 mirror): unsolicited transfers can fill a victim's 100 GB/week received channel
- **Location:** `AccessMetering.sol:454` (`checkTransfer` kind
  TRANSFER) + `:recordTransfer` (`weeklyReceived[to] += amount`).
- **Facts:** the F9 fix separated mint-received from transfer-received,
  so an unsolicited transfer can no longer block a victim's *minting*
  (verified, G7). But it can still fill the victim's *received*
  channel: an attacker who sends 100 GB to a victim blocks all
  legitimate transfers *to* that victim for the rest of the week
  (the 101st received GB reverts — my G6b). The attacker must spend
  100 GB of their own to do it, no funds are lost, and the victim can
  still buy and still send — so this is Low. No code fix is proposed
  for the pilot; document it and monitor for it. A return/reject path
  would be the real fix, and needs a ruling first.

#### H5 — LOW — R87 vs R64 is still an open docs conflict: the portal now shows Dust
- **Facts:** R64 says show only the Wi-Fi balance and keep cell data
  hidden; R87 requires Dust to be shown so it can be sent. The portal
  resolved it in practice by showing two balances — Wi-Fi GB and
  Reddmule Dust (verified in `actions.ts`, ~line 130: "the customer
  sees TWO balances") — which is what R87 needs but what R64 forbids
  in letter. This is a ruling/docs conflict, not a code bug. Record
  which ruling wins (the portal has already picked R87's side) in
  DECISIONS.md so a later reader does not "fix" the portal back to
  R64 and break Dust sending.

#### H6 — INFORMATIONAL — Zero sendGB to an at-limit receiver succeeds; self-transfer inflates `weeklyReceived`
- **Proof (my G6c, G6):** the receiver limit is inclusive
  (`100 + 0 <= 100`), so a zero sendGB to a receiver at the 100 GB
  received limit succeeds and still pushes a ledger record — the old
  G8 claim ("zero transfer to a banned receiver reverts") is obsolete
  now that the banned check is gone. A self-transfer adds to the
  sender's own `weeklyReceived` (G6, unchanged from round 2) — self-
  grief only, no other wallet affected. Neither needs a fix; noted so
  nobody "fixes" either by accident.

#### H7 — INFORMATIONAL — Slither: 5 informational only (see §14.6)

### 14.4 The transfer-gate question — decided plainly (task item 2)

**The fix author's reading is correct: the draft-C clean-wallet gate is
removed entirely, and what remains is NOT a residual gate.** Evidence,
all from my own tests plus source reading:

- `checkTransfer` kind TRANSFER (`AccessMetering.sol:454`) contains no
  banned check of any kind — the `from` parameter is unnamed, both
  `require(!banned[…])` lines are deleted (source read). Its only check
  is `weeklyReceived[to][week] + amount <= 100 GB`.
- **Banned CAN send:** my G1 — a banned wallet sent its full 10 GB
  balance (plus its Dust) to a fresh wallet.
- **Banned CAN receive:** my G2 — a banned wallet received 1 GB from a
  third party.
- **Banned still cannot buy:** my G3 — `mintForPayment` to a banned
  wallet reverts, and the kind-MINT hook check (`!banned[to]`) is
  unchanged. That is a *mint* check, not a transfer gate.
- **The receiver weekly limit remains:** my G6b — the 101st received GB
  reverts. But that is the G2=A per-channel limit the user separately
  confirmed ("100 GB minted + 100 GB received/week, 200 total"), enforced
  by the `weeklyReceived` tracker — not a clean-wallet gate, and not a
  ban check. Calling it a "residual gate" would be wrong: it applies
  identically to banned and unbanned receivers, and it is the limit the
  user picked, not the gate he removed.
- **Accepted consequence, as recorded:** a banned wallet can launder
  its balance to a fresh wallet (G1 proves it). That is the pick (R87
  transfer-gate B), not a bug — recorded in DECISIONS.md, in §13.3, and
  here. The only mitigation is the one already accepted: banning blocks
  buying and access, never the balance, and a fresh wallet can buy
  again anyway (R42 C).

### 14.5 What I verified as CORRECT (do not "fix" these)

- **F1/F2 pull model:** sequential sales with exact payments, no
  top-ups; Access USDC balance 0 after every mint (Z5); pull binds to
  the named buyer (R4 — mint naming a non-approver reverts); failed
  pulls do not consume the hash (R2a/R2b, G3b).
- **Replay / double-spend:** same hash twice reverts (R1); sending the
  same GB twice reverts (R5); `totalSupply` equals the sum of all
  tested balances at end of run (Z1).
- **Owner can never mint:** O1–O3 (before/after wiring, one-time
  wiring, cross-token and MockUSDC wiring reverts, correct wiring still
  works after failed attempts).
- **Burn caps + cutoff:** 2 GB/call (B1/B1b), 100 GB/week (B2a/B2b —
  the 51st call reverts with balance still above the cutoff, so the
  weekly cap is genuinely the binding check), drain to exactly 0.1 GB
  (D4a), access false at exactly 0.1 GB (D4c), burn at cutoff reverts
  (D4d).
- **Dust invariant:** `dustBalanceOf >= floor(balanceOf / 10)` holds
  for every wallet after fractional sends and burns (D3a–D3d, Z2) — so
  the "insufficient Reddmule Dust for send" revert is, as the fix
  author states, currently unreachable through any public function. It
  is a guard for a future Dust-spend path, not a live check. Verified
  by invariant testing, not by faking the revert.
- **Commission:** $12+code → worker $1.80, revenue $10.20, buyer 44 GB
  + 5 Dust (C1/C1b); $12 no code → revenue $12, buyer 40 + 4 (D1c).
- **G2=A per-channel trackers:** §14.2 table; a griefed victim can
  still mint (G7).
- **Reentrancy (code review + behaviour):** `nonReentrant` on all
  state-changing GBToken functions and on `mintForPayment` /
  `burnForUsage`; effects before interactions in `mintForPayment`
  (hash/weekly/code-lock set before the pull and split); `token.mint`
  called after the USDC split; `recordTransfer` is `onlyToken` and the
  GBToken lock is held during the hook call. No reentrancy exploit was
  found. *Caveat:* MockUSDC cannot callback, so no live reentrant-token
  test was possible — see §14.7.
- **Integer safety:** Solidity 0.8.24 checked arithmetic throughout;
  no overflow/underflow path was found. `gbForUsdc` multiplication
  reverts on absurd inputs rather than wrapping.
- **No self-destruct / delegatecall / upgrade / operator freeze:** none
  present (grep + ABI check Z3). Immutability is real — which is why
  H1 must be decided *before* deployment, not after.

### 14.6 Verification I ran myself

#### Compile — clean, and matches the shipped `build/`
- `./node_modules/.bin/solcjs --bin --abi --optimize --optimize-runs 200
  -o build-r3 GBToken.sol AccessMetering.sol MockUSDC.sol` (solc 0.8.24)
  — **exit 0, zero warnings, zero errors.**
- Fresh binaries are **byte-identical** to the shipped `build/`
  (GBToken, AccessMetering, MockUSDC bins diff clean). `build-r3/`
  removed afterwards.

#### Author's tests — re-run, 227/227 pass
- `node test/run-tests.js` — **52 passed, 0 failed.**
- `node test/audit-adversarial.js` — **43 passed, 0 failed.**
- `node test/reaudit-adversarial.js` — **51 passed, 0 failed.**
- `node test/fixes2-tests.js` — **29 passed, 0 failed.**
- `node test/r70-r87-tests.js` — **52 passed, 0 failed.**
- **Total: 52 + 43 + 51 + 29 + 52 = 227, 0 failed** — matches the fix
  author's claim exactly.

#### Portal tests — re-run, 13/13 pass
- `node portal-tier-dust-tests.js` — **13 passed, 0 failed.**

#### My NEW adversarial tests — 95/95 pass
- File: `test/round3-adversarial.js` (round-3-auditor-written, kept in
  the contracts folder). Run: `node test/round3-adversarial.js` on
  local Ganache: **95 passed, 0 failed.**
- Coverage: S1–S9 send gate (direct transfer/transferFrom/approve/
  increase/decrease revert, allowance 0, sendGB ratio, full-balance
  send keeps 0.6 Dust, zero sendGB no-op); D1–D4 Dust minting incl.
  44+5, `dustForMint` values, Dust invariant, Dust stays on burn;
  G0–G8 gate removal + weekly limits (banned send/receive, banned
  buy blocked + hash retry, 101st received/minted revert, per-channel
  independence, self-transfer); P1–P5 price function (default, 0 and
  non-owner revert, $0.60/GB, $30/GB no cap, restore); B0–B5 burn
  caps/cutoff; R1–R5 replay/double-spend/pull binding + F2 residual;
  O1–O4 owner-never-mint, cross-token wiring, sweep; C1–C3
  commission, worker==buyer, frozen-code branches; W1–W2 calendar-week
  boundary via `evm_increaseTime`; Z1–Z5 final invariants.
- Three of my own test expectations were wrong on first run and were
  corrected in the test file — each was a test-arithmetic error, not a
  contract error: C1b/C3b (I wrote $12 → 13.2 GB and $3 → 3.3 GB; the
  contract correctly mints 44 GB and 11 GB at $0.30/GB), G3b (I wrote
  4 GB; the correct retry balance is 1 + 10 = 11 GB), and G6c (I
  expected a zero sendGB to an at-limit receiver to revert; the limit
  is inclusive, so it succeeds — see H6). The contract behaved
  correctly in every case.

#### Slither — re-run fresh, 5 informational only
- Slither 0.11.6, fresh venv (`/tmp/r3-slither-venv`), solc 0.8.24
  static binary, 10 contracts, 102 detectors.
- **5 results, all Informational:** `timestamp` (weekly window in
  `mintForPayment` and `burnForUsage` — F20), `low-level-calls`
  (`_safeTransfer` and `_safeTransferFrom` — F21), and
  `incorrect-equality` (`data.length == 0` in `_safeTransfer` —
  pre-existing, safe and deliberate). No high, medium, or low findings.
  Matches the fix author's claim exactly. Slither does not catch
  H1–H3 — do not treat "Slither clean" as "safe".

#### Gas — measured on local Ganache (not mainnet)
- `mintForPayment` $12+code: **374,880 gas** (first/cold mint; higher
  than round 2's 246,063 — Dust minting adds storage writes and a
  `DustTransfer` event).
- `sendGB` 2.5 GB: **212,909 gas.** `burnForUsage` 2 GB: **157,819 gas.**
- At Polygon gas prices these are a few tenths of a US cent per action.
  Gas on mainnet was NOT measured — re-measure at deployment.

#### Repo sync — verified
- `diff -r` of the staged copy in
  `~/workspace/reddmule-wifi-repo/contracts/` against the live contracts
  folder: identical except `node_modules`, `package.json` /
  `package-lock.json`, and this audit's new test file. The repo copy
  matches the audited code — but it will differ again once this §14 is
  appended to AUDIT.md, so re-sync the repo after this audit (docs
  only; no contract change).

### 14.7 What I could NOT verify

- No mainnet deployment, no mainnet transaction, no Polygonscan
  verification, no live USDC payment, no live 12-confirmation wait, no
  live Alchemy/Infura RPC call, no gas measurement on mainnet.
- No audit of the off-chain daemon / portal / control panel beyond the
  Dust functions read in `actions.ts` (`dustGrantedForBuy`,
  `dustGbForWifiGb`, `accessHaltReason`, `deductUsage` — read, not
  executed beyond the 13 portal tests): the daemon's `burnForUsage`
  reporting, the off-chain payment verification (R37/R57), the
  WireGuard server's reading of `isAccessAllowed`, and the portal's
  dual-ledger mirroring (R10 v2 A+C) are all outside this audit. H3 is
  the on-chain half of that boundary — the Dust rule lives entirely on
  the portal side of it.
- No formal verification, no fuzzing beyond the 95 new checks above,
  no mainnet-fork test (deliberately — mainnet only, no Amoy, per the
  user's decision).
- No live reentrancy test against a malicious USDC: MockUSDC has no
  callback, so reentrancy was verified by code review (effects before
  interactions, `nonReentrant` on both contracts) plus behaviour, not
  by a reentrant-token exploit attempt. The official USDC is not
  reentrant-capable in this flow (it does not call recipient code on
  `transfer`/`transferFrom` to an EOA/contract without a hook), so this
  is a small residual.
- The `build/` ABIs/binaries were verified byte-identical to a fresh
  compile (§14.6) — unlike round 1, this re-audit did compare them.

### 14.8 Carried-over opens (unchanged) + required fixes before mainnet pilot

| Item | Status after this round |
|---|---|
| F2 residual — operator chooses the buyer parameter | **MEDIUM, bounded, unchanged.** My R3 proves it again: an invented nonce + a real buyer approval mints. A compromised daemon key can force-purchase for any approved buyer, bounded by that buyer's approval and the 100 GB/week mint cap (≈ $30/week/victim). Mitigation unchanged: least-privilege daemon key, exact-amount approvals only, off-chain reconciliation, monitoring. |
| F4 residual — no signed usage attestation | **MEDIUM, bounded, unchanged.** Caps re-proven (B1/B2). A compromised operator key can still drain every wallet to 0.1 GB at 100 GB/wallet/week. Signed attestation remains a documented follow-up before public launch. |
| F8 Medium — calendar-week limit | **OPEN, unchanged, re-proven.** My W1/W2: a fresh mint succeeds in the next calendar week after `evm_increaseTime`. With G2 per-channel, up to 200 GB per channel can be acquired across a boundary (400 GB total in seconds). Accept in writing as a calendar-week limit, or implement a rolling window. |
| F11 Medium — single-EOA owner, no multisig/timelock | **OPEN, unchanged.** Grep confirms zero matches for pause/timelock/ownership-transfer anywhere in either contract. Deploy with a multisig as `owner` if at all possible; record single-key acceptance in writing if declined. |
| F12 Medium — no pause / emergency stop | **OPEN, unchanged.** No `pause()` exists. Emergency stop is still banning wallets one by one. Adding pause is a contract change that must land before mainnet, not after — it was not added. |
| F14 Low — hand-rolled ERC-20, no `permit` | **OPEN, unchanged.** In-file implementation kept; `approve`/`transfer`/`transferFrom` now revert by design (R87), so the ERC-20 surface is `sendGB`-only. Swapping in real OpenZeppelin ERC20 + `permit` is still the recommended pre-mainnet step, with a full re-test after the swap — but note it would conflict with the R87 direct-transfer ban and needs a design decision first. |
| F16 Low — `records` grows forever | **OPEN, accepted for the pilot.** No in-contract iteration over it. |
| F17 Low — truncation dust | **OPEN, documented.** Non-package amounts truncate down (e.g. $3.50 → 11.666… GB). |
| F18 Low — Sybil bypass | **OPEN, accepted by design** (R42: no login, no IMEI). |
| F19 Low — `MockUSDC.mint` is public | **OPEN in the contract** (test-only file). Process mitigation only: never deploy to mainnet; deployment script must assert the official USDC address on chain 137. Consider deleting MockUSDC from the repo before mainnet. |
| F20/F21 Informational — timestamp, low-level calls | **Accepted.** Slither re-run: same 5 informational (H7). |
| G6 Informational — self-transfer inflates `weeklyReceived` | **Unchanged, re-proven** (my G6). Self-grief only. |
| G8 (old) — zero transfer to a banned receiver reverts | **OBSOLETE.** The banned check is gone; a zero sendGB to an at-limit receiver now *succeeds* (H6). Do not cite the old G8. |

**Required fixes / decisions before mainnet pilot (checklist):**
- [ ] **H1 (Medium):** user decides — keep `setPricePerGb` with a cap and/or timelock + a portal-alignment procedure, OR remove it to match R72. Until decided, assert `pricePerGbMicroUsdc == 300_000` on-chain in the deployment checklist before any sale.
- [ ] **H2 (Medium):** record the whole-Dust rounding + price interaction as accepted (with the H1 price cap as the bound), or re-pick the Dust rule. Do not present Dust as strict 10:1 in any user-facing copy off the package tiers.
- [ ] **H3 (Medium):** record in writing that Dust-spend/halt enforcement is portal-only; correct any copy claiming on-chain Dust enforcement. Before public launch, either add an on-chain Dust-spend path (needs its own ruling) or keep portal-only with the accepted daemon/portal trust.
- [ ] **H4 (Low):** document the receiver-channel griefing vector; monitor for it.
- [ ] **H5 (Low):** record in DECISIONS.md that R87 (show Dust) wins over R64 (hide cell data) in the portal.
- [ ] **Carried over:** record as accepted pilot risks in writing — F11 (multisig owner if possible), F12 (no pause), F8 (calendar-week), F2/F4 residuals, F14, F18, F19.
- [ ] Re-run after any H1/H2/H3 change: compile, author tests (227), round-3 tests (95), Slither — all must pass on the changed code. A code change for H1 (cap/timelock/removal) needs a round-4 re-audit; a documentation-only recording of H2/H3 does not.
- [ ] Re-sync the repo (`contracts/` in reddmule-wifi) after this audit lands, then — and only then — the user may copy from the repo to Remix and deploy to mainnet for the low-tier pilot, following DEPLOYMENT_PLAN.md pilot flows A–D. The second remote-control panel stays paused until the pilot passes.

**Files:** contracts unchanged (no source file was modified by this
re-audit). New file: `test/round3-adversarial.js` (95 new checks). This
section was appended to `AUDIT.md`; §1–§13 are preserved above,
unedited. Nothing is deployed, no real money, no real keys.

## 15. CHANGES 2026-12-29 — R88 / H1 fix + H2/H3 recorded (NOT covered by any audit)

Ruling 88, picked by the user in his own words 2026-12-29 (DECISIONS.md):
**B — remove the price-setting function entirely, per R72.** This is
the round-3 finding H1's fix option (b), decided by the user — not a
cap, not a timelock, no replacement lever. Price is locked at $0.30/GB
forever in these contracts; changing the price later means deploying a
new contract. The portal "$3 → 10 GB" copy is then always true. H2 and
H3 are recorded below as accepted/documentation-only, as §14.8 allows
for H2/H3 (a code change for H1 needs a round-4 re-audit; the
documentation-only recording of H2/H3 does not). **A round-4
independent re-audit is still required before any mainnet deployment**
— do not deploy from the repo yet. Nothing is deployed, no mainnet,
no real money, no real keys.

### 15.1 H1 — FIXED (code): the price-setting function is removed

`AccessMetering.sol` only (`GBToken.sol` untouched):

- `setPricePerGb` REMOVED entirely — function, NatSpec, and the
  `PricePerGbChanged` event. No owner price setter of any kind
  remains in either contract.
- `pricePerGbMicroUsdc` (mutable state variable) REPLACED by
  `uint256 public constant PRICE_PER_GB_MICRO_USDC = 300_000`
  (300,000 micro-USDC = $0.30/GB), the constant the R70-mint-B change
  had deleted, restored as the locked price.
- `gbForUsdc()` now divides by the constant and is `pure`, not `view`
  (solc requires this for a 0-warning compile: a `view` that reads
  only a constant warns "state mutability can be restricted to pure").
- All NatSpec/comments referencing the removed function are gone,
  including the R70-mint-B vs R72 tension notes in the file header and
  the TRUST NOTES — replaced by R88 locked-price notes. `grep
  setPricePerGb|pricePerGbMicroUsdc|PricePerGbChanged` over
  `AccessMetering.sol` returns nothing; the compiled ABI contains no
  price setter and no price event — the only price-named entry is the
  `PRICE_PER_GB_MICRO_USDC` constant getter.
- Mint math at the locked price (verified by the updated tests, §15.4):
  $3 → 10 GB, $6 → 20 GB, $12 → 40 GB, $12 + worker code → 44 GB + 5
  Dust (R87: $3→10+1, $6→20+2, $12→40+4, $12+code→44+5). The portal
  "$3 for 10 GB, $6 for 20 GB, $12 for 40 GB" copy (customer portal
  `App.tsx`, verified by reading, not edited) is now always true
  against the contracts — no price move can ever make the contract
  mint something else. The portal apps were NOT edited: no test
  failed because of the removal, and the portal's own
  `pricePerGbUsd` display default (0.3) already matches.
- Nothing else changed: R87 Dust logic, the removed transfer gate
  (R70 B alone), G2 per-channel trackers, burn caps, cutoff, and the
  R64/R87 portal balances are untouched.
- Docs synced: `DEPLOYMENT_PLAN.md` (top summary, "Pricing in the
  draft", Ruling 70 section, new "Changes 2026-12-29 — R88 / H1 fix"
  section) and `PRELAUNCH_SCAN.md` (§8 marked superseded, new §10).
  `SCAN.md` never mentioned the price function and is unchanged.
- H1's §14.8 checklist item is now DONE (decided + fixed). The old
  pre-fix instruction "assert `pricePerGbMicroUsdc == 300_000`
  on-chain in the deployment checklist before any sale" is obsolete —
  there is no variable left to assert; the constant is 300,000 by
  construction.

### 15.2 H2 — RECORDED AS ACCEPTED (documentation-only, no code change)

H2's price interaction is now BOUNDED by the H1 fix, which is the
bound H2's own fix option (a) asked for — a price cap, in the
strongest form: the price cannot move at all.

- With the price locked at $0.30/GB, the only way Dust deviates from
  exact 10:1 is the whole-Dust rounding the user already picked
  ("5 not 4.4", Fix 1, 2026-12-29): on-package mints are $3→10+1,
  $6→20+2, $12→40+4, $12+code→44+5. The H2 proofs that depended on a
  moved price can no longer occur: $3 at $0.60/GB (5 GB + 1 Dust) and
  $3 at $30/GB (0.1 GB + 1 full Dust, 100× the ratio) are impossible
  — there is no price to move. The `dustForMint(1 wei) = 0` edge
  (a buyer receiving GB with zero Dust) likewise cannot be reached by
  any $3+ mint at the locked price.
- What REMAINS, accepted as picked: off-package amounts still round
  Dust UP to whole Dust (e.g. $3.50 → 11.666… GB + 2 Dust, exact
  ratio 1.1666 — +71% Dust), because the user's "5 not 4.4" pick
  requires rounding up for the 44 GB case. This is the same rounding
  the portal's `dustGrantedForBuy` applies, so portal and contract
  still agree on *granted* Dust. Dust must NOT be presented as strict
  10:1 in any user-facing copy off the package tiers — the portal
  copy ("1 Dust for every 10 GB", "$3 pack = 1, $6 = 2, $12 = 4")
  states the package tiers only, which is correct.
- No code change was made to `dustForMint` or `dustForGb`, and none
  is proposed: exact-ratio Dust in sub-Dust units would contradict
  the user's explicit "5 not 4.4" pick.

### 15.3 H3 — RECORDED IN WRITING (documentation-only, no code change)

Recorded here, as H3's fix requires, before mainnet:

- **Dust-spend / Dust-halt enforcement is portal-only.** No on-chain
  Dust-spend path exists and none was added: Dust increases only in
  `GBToken.mint`, decreases only in `_transfer` (sendGB). No function
  in either contract burns, spends, or gates on Dust. The 10 GB →
  0.5 GB spend-down and the "not enough reddmule dust" / "not enough
  reddmule wifi gb" halt live in the portal (`accessHaltReason`) and
  the daemon only — the contracts cannot see them, and the on-chain
  Dust balance plays no role in any access decision.
- **The on-chain Dust balance is an entitlement record, not an access
  gate.** It records what a wallet was granted (10:1 at mint, whole-
  Dust rounded) and moves with GB on sendGB; it does not decide
  access. If the portal ledger is bypassed (direct contract
  interaction) or drifts from the chain, nothing on-chain enforces
  the Dust rule.
- **No on-chain Dust enforcement is claimed anywhere.** Grep
  confirms: the exact strings "not enough reddmule dust" /
  "not enough reddmule wifi gb" appear in the contracts only in
  NatSpec comments (describing the portal halt), never as a revert
  string or in a `require`. No portal copy or `DEPLOYMENT_PLAN.md`
  passage claims on-chain Dust enforcement — checked 2026-12-29
  while applying this fix.
- **Accepted trust (unchanged):** this adds no *new* trust party —
  the pilot's metering and access are already off-chain-trusted
  throughout (daemon burns, portal ledger), the same trust already
  accepted for F2/F4. Before public launch, either add an on-chain
  Dust-spend path (needs its own ruling first) or keep the
  portal-only design with that accepted daemon/portal trust.
- H3's §14.8 checklist item is now DONE (recorded in writing).

### 15.4 Verification of this change set (run 2026-12-29)

- **Compile — clean, 0 warnings/errors.** `npx solcjs --bin --abi
  --optimize --optimize-runs 200 -o build GBToken.sol
  AccessMetering.sol MockUSDC.sol` (solc 0.8.24), rc 0, no output.
  (One warning appeared on the first compile after the removal —
  `gbForUsdc` view→pure — and was fixed the same run; the final
  compile is warning-free.)
- **Tests — 317 passed, 0 failed (baseline 322/322).** Per suite:
  run-tests **52/52**, audit-adversarial **43/43**,
  reaudit-adversarial **51/51**, fixes2-tests **29/29**,
  r70-r87-tests **50/50** (was 52/52; D6 rewritten for R88, D8a/D8b
  re-based to the locked price), round3-adversarial **92/92** (was
  95/95; P section rewritten for R88, W2 re-based). The count drop
  (322 → 317) is the removed price-change checks only: D6 went 8 → 6
  checks and P went 10 → 7. New tests prove the removal three ways:
  no `setPricePerGb` / `pricePerGbMicroUsdc` in the ABI (D6c/P2), a
  raw call to the old `setPricePerGb(uint256)` selector reverts
  (D6d/P3), and the source contains no such function or event (D6e);
  plus the locked-price constant and the four tier outcomes
  (D6a/D6b/D6f, P1/P1b/P4–P6).
- **Slither 0.11.6 — 5 informational only, no NEW findings.**
  `AccessMetering.sol` (+ `GBToken.sol` via import): incorrect-equality
  ×1, timestamp ×2, low-level-calls ×2 — the same 5 as the round-3 run
  (§14.6/H7), no high/medium/low. `GBToken.sol` standalone: 0 results.
  (Slither run with the solc-0.8.24 binary from solc-select; the
  `~/.local/bin/slither` shim is broken in this VM — its Python
  module is not installed — so the venv copy was used instead.)
- **Repo sync — DONE.** `diff -r` between `contracts/` here and
  `~/workspace/reddmule-wifi-repo/contracts/` is clean except for
  `build/`, `node_modules/`, `package.json`, `package-lock.json`,
  which live only in the working copy and were never part of the
  staged repo copy (this sync also added `test/round3-adversarial.js`
  to the staged copy — it had never been synced there). NOT pushed to
  GitHub.
- **Still NOT done:** round-4 independent re-audit of this change
  set (required — H1 was a code change). No mainnet deployment.
  Nothing in this section makes the contracts deployable.

## 16. ROUND-4 RE-AUDIT — fresh independent re-audit of the R88 / H1-fix code (2026-12-30)

**Round-4 re-auditor:** a new independent audit subagent — not the fix
author, not the first auditor, not the round-2 or round-3 re-auditors.
I assumed the R88 fix may have introduced new bugs, did not trust the
fix author's test results (§15.4) or the earlier suites, and verified
everything myself from source: fresh compile (byte-compared against the
shipped `build/`), re-ran all six existing suites, wrote my own 81 new
adversarial checks (`test/round4-adversarial.js`), ran Slither fresh,
checked the H2/H3 recording in §15 against the code and the portal,
checked the R88 pick against `DECISIONS.md`, and diffed the staged
repo copy. No contract source file was modified by this re-audit. No
deployment, no money, no real keys, nothing pushed to GitHub.

**Scope:** `GBToken.sol`, `AccessMetering.sol` as fixed through §15,
`MockUSDC.sol` (test-only), `test/` (all six suites),
`DEPLOYMENT_PLAN.md`, `PRELAUNCH_SCAN.md`, `SCAN.md`,
`~/workspace/wireguard-data-bank/files/DECISIONS.md` (R88, R72, R87),
and the portal pricing/Dust logic in
`~/workspace/ts-spaces/wi-fi-gb-customer-portal/server/src/actions.ts`
(read-only; portal behaviour verified only where it touches the
contract/Dust semantics).

### 16.1 VERDICT

| Contract | Verdict |
|---|---|
| GBToken.sol | **SAFE WITH FIXES** (record H4, H5 — doc-only, no code) |
| AccessMetering.sol | **SAFE WITH FIXES** (record H4, H5 — doc-only, no code) |
| **Overall** | **SAFE WITH FIXES — do not deploy yet** |

No new Critical, High, or Medium was found. The R88 removal is real
and complete: `setPricePerGb` is gone from the ABI, from the source,
and from the bytecode (a raw call to its old selector reverts — the
contracts have no fallback), the price is a compile-time constant
`PRICE_PER_GB_MICRO_USDC = 300_000`, and I enumerated every
owner-mutable function in the Access ABI and exercised each one —
none of them can move the price. The H1 conflict is closed. H2 and H3
as recorded in §15.2/§15.3 are accurate (verified below, not taken on
trust). All 317 existing checks re-run green and my 81 new checks
pass. The only remaining round-3 items are the two Low documentation
items H4 and H5, still unchecked — they need one-line records, not
code. After H4/H5 are recorded, this code is fit for a low-tier
friends-and-family mainnet pilot — with F11, F12, F8 and the F2/F4
residuals still recorded as accepted pilot risks (see §16.7), and with
the deployment gates in §16.8 still to be done (they are operational,
not code).

**Findings in this round (new R4-series plus carried-over opens):**

| Severity | Count | IDs |
|---|---|---|
| Critical | 0 | — |
| High | 0 | — |
| Medium | 0 new + 5 carried | F2-residual, F4-residual, F8, F11, F12 (all recorded as accepted pilot risks, §16.7) |
| Low | 0 new + 7 carried | H4, H5 (still unchecked, §16.6); F14, F16, F17, F18, F19 |
| Informational | 1 new + 2 carried | R4-I1 (stale R70 price-function passage in DEPLOYMENT_PLAN.md); H6, H7 |
| **New findings (R4-series) only** | **1** | R4-I1, Informational |

Slither was re-run fresh (§16.5) and found only the same 5
informational items as round 3 — Slither does not catch H1–H3 either;
they are logic / ruling / contract–portal-semantics issues, found by
reading the code and the portal source and by adversarial testing.

### 16.2 Compile — fresh, byte-compared

- `npx solcjs --bin --abi --optimize --optimize-runs 200 -o /tmp/r4-build
  GBToken.sol AccessMetering.sol MockUSDC.sol` (solc 0.8.24 from
  `node_modules`), rc 0, **zero warnings, zero errors**, no output.
- All 14 shipped `build/` artifacts are **byte-identical** to the fresh
  compile (abi + bin for GBToken, AccessMetering, MockUSDC and all
  interfaces). The shipped binaries are exactly what the current
  source produces.
- `gbForUsdc` is `pure` in source (reads only the constant) — the
  view→pure warning the fixer hit on the first compile is gone.

### 16.3 Test re-runs — all six suites, verified myself

| Suite | Result |
|---|---|
| `test/run-tests.js` | **52 passed, 0 failed** |
| `test/audit-adversarial.js` | **43 passed, 0 failed** |
| `test/reaudit-adversarial.js` | **51 passed, 0 failed** |
| `test/fixes2-tests.js` | **29 passed, 0 failed** |
| `test/r70-r87-tests.js` | **50 passed, 0 failed** |
| `test/round3-adversarial.js` | **92 passed, 0 failed** |
| **Total** | **317 passed, 0 failed — matches the fixer's §15.4 figure exactly** |

The 322 → 317 drop is the removed price-change checks only, as
claimed. Each suite was run separately on local Ganache; no suite
was skipped or modified.

### 16.4 My own adversarial suite — `test/round4-adversarial.js`, 81/81

Written from the rulings (R88, R72, R70 B alone, R87, G2=A) and from
the contract source, not from the fix author's tests. Sections:

- **A. `setPricePerGb` is gone (three independent proofs).** A1–A3:
  no `setPricePerGb`, no `pricePerGbMicroUsdc` getter, no
  `PricePerGbChanged` event in either ABI. A4–A5: neither contract has
  a fallback or receive entry, so unknown selectors revert rather
  than falling through. A6: the only price-named ABI entry is the
  `PRICE_PER_GB_MICRO_USDC` constant getter. A7–A9: a raw eth_call to
  the old `setPricePerGb(uint256)` selector reverts (two different
  argument values), and a real on-chain transaction from the OWNER to
  that selector also reverts. A10: plausible replacement setters
  (`setPrice`, `updatePrice`, `setPricePerGB`, `setMintPrice`) all
  revert too. A11–A14: source contains no such function/event in
  either contract; the price is a compile-time constant in source;
  `gbForUsdc` is `pure`.
- **B. H1 conflict closed — no owner price lever of any kind.**
  B1: the owner-mutable admin surface in the Access ABI is exactly
  `registerWorker / freezeWorker / setBanned / setOperator /
  setRevenueWallet / sweepUsdc` (+ operator-only `mintForPayment` /
  `burnForUsage`) — nothing price-shaped. B2: I exercised EVERY owner
  admin function (`setOperator` out and back, `setRevenueWallet` out
  and back, `freezeWorker` on/off, `setBanned` on/off, a second
  `registerWorker`), and the price was still 300,000 with $3 → 10 GB
  afterwards. B3: non-owner calls to every owner admin function
  revert.
- **C. Locked-price mint math.** C1: `gbForUsdc` pure math $3→10,
  $6→20, $12→40, $30→100. C2–C5 (live mints): $3 → 10 GB + 1 Dust,
  $6 → 20 GB + 2 Dust, $12 → 40 GB + 4 Dust, $12 + worker code → 44 GB
  + **5 Dust (not 4.4)**. C6: the $12+code split is worker $1.80,
  revenue $10.20. C7: the constant is identical across buyers.
- **D. H2 as recorded (§15.2).** D1–D2: `dustForMint` values 44 GB→5,
  10→1, 20→2, 40→4. D3–D4: `dustForMint(1 wei) = 0` exists in the pure
  function, but it cannot be reached by any $3+ mint at the locked
  price — the smallest mintable amount is $3 = 10 GB = 1 Dust. D5:
  off-package $3.50 mints 11.666… GB + 2 Dust, exactly the +71%
  rounding §15.2 records as accepted. D6: `dustForGb` (send ratio)
  stays exact 10:1 (2.5 GB → 0.25 Dust). The H2 price-move proofs
  ($3 at $0.60/GB → 5 GB + 1 Dust; $3 at $30/GB → 0.1 GB + 1 Dust)
  cannot be produced by any mint now — there is no price to move
  (proven by A7–A10 + C2–C5).
- **E. H3 as recorded (§15.3).** E1: no Dust-spend / Dust-burn /
  Dust-gate function exists in either ABI (only the read views and
  the mint/send movers). E2: the halt strings "not enough reddmule
  dust" / "not enough reddmule wifi gb" appear in the contracts only
  inside NatSpec comments — never in a `require` or revert string
  (checked line by line). E3–E6: a wallet drained to the 0.1 GB
  cutoff keeps all 1 Dust and has NO access — Dust does not decide
  access on-chain; a burn below the cutoff reverts.
- **F. F1 pull-model regression.** F1a: Access USDC balance is 0 after
  every mint. F1b: five sequential pulls credited, revenue received
  every cent. F1c: mint with no buyer approval reverts. F1d: replay
  of a used payment hash reverts.
- **G. F3 owner-never-mint regression.** G1: minter is the Access
  contract, not the owner. G2–G3: owner cannot `mint` or `burnFrom`
  on the token. G4–G5: `setMinter`/`setHook` second calls revert.
  G6: non-operator cannot `mintForPayment`.
- **H. F4 burn caps + cutoff regression.** H1: a burn over 2 GB in one
  call reverts. H2: exactly 2 GB succeeds. H3–H4: 50 × 2 GB burns hit
  the 100 GB/week cap, the 51st reverts with balance still above the
  cutoff. H5–H6: zero-usage and non-operator burns revert.
- **I. G2 per-channel 100 + 100 / week.** I1–I3: a wallet minted 100
  GB and received 100 GB in one week (200 total); channels tracked
  separately. I4: the 101st minted GB reverts. I5: the 101st received
  GB reverts. I6: an unrelated wallet with empty channels still mints.
- **J. Transfer gate removed (R70 B alone, Fix 3).** J1–J2: a banned
  wallet CAN sendGB out and CAN receive. J3: it has no access. J4: it
  CANNOT buy. J5: it CAN self-burn (F5, no freeze).
- **K. sendGB-only transfers (R87).** K1–K5: direct `transfer`,
  `transferFrom`, `approve`, `increaseAllowance`,
  `decreaseAllowance` all revert with the R87 strings. K6: allowance
  is always 0. K7–K8: `sendGB` moves Dust at exact 10:1 with exact
  balances (2.5 GB → 0.25 Dust).

**Result: 81 passed, 0 failed.** (Two checks failed on the first run
and were fixed in MY test, not in the contracts: A6 expected
`gbForUsdc` to contain the word "price" — it does not — and E1
matched the `DUST_UNITS_PER_GB` constant, which is a read, not a
function. Both expectations were corrected; no contract code was
touched.)

### 16.5 Slither — fresh, 5 informational, matches the fixer

- Slither 0.11.6, solc 0.8.24. Note: the `~/.local/bin/slither` shim
  is broken in this VM (its Python module is not installed for the
  system python), so — as in §15.4 — the venv copy was used:
  `~/workspace/goals/chinese-checkers-usdc-app/hidden_files/scan-work/venv/bin/slither`
  with that venv's solc 0.8.24 binary (`--solc <path>`, not a version
  string).
- `AccessMetering.sol` (+ `GBToken.sol` via import): **5 results, all
  informational** — incorrect-equality ×1 (`_safeTransfer`, the
  `data.length == 0` check), timestamp ×2 (`mintForPayment`,
  `burnForUsage` — the calendar-week rule, F8), low-level-calls ×2
  (`_safeTransfer`, `_safeTransferFrom`). Identical to the round-3
  run (§14.6/H7) and to the fixer's §15.4 claim. No high/medium/low.
- `GBToken.sol` standalone: **0 results.**
- Slither does not catch H1–H3 or R4-I1; they are logic / ruling /
  docs issues, found by reading and testing, not by the scanner.

### 16.6 H2/H3 recording verification (§15.2/§15.3) — accurate

- **R88 pick verified in the record:** `DECISIONS.md` Ruling 88
  (line 636) reads "Remove setPricePerGb entirely, per R72. Price is
  locked at $0.30/GB forever… No cap/timelock alternative. Ruling: B
  — picked 2026-12-29. H2/H3: leave as is, picked 2026-12-29 — H2
  accepted as documented (price locked, rounding only on tiers), H3
  portal-only Dust enforcement, recorded in writing, no on-chain
  Dust-spend/halt rule built." §15's account of the pick matches the
  record exactly.
- **H2 (§15.2) accurate.** Price locked, so the ratio cannot invert
  by a price move — proven by my A/B/C/D checks above, including the
  $3.50 off-package rounding (11.666… GB + 2 Dust) recorded as
  accepted. The `dustForMint(1 wei) = 0` edge is real in the pure
  function but unreachable by any $3+ mint at the locked price (D3–D4).
  No code change was made to `dustForMint`/`dustForGb`, and none is
  proposed — exact-ratio Dust in sub-Dust units would contradict the
  user's explicit "5 not 4.4" pick. The portal's `dustGrantedForBuy`
  rounds the same way (read in `actions.ts`), so portal and contract
  still agree on granted Dust.
- **H3 (§15.3) accurate.** Dust-spend/halt enforcement is portal-only
  (my E1/E2 + source reads); the on-chain Dust balance is an
  entitlement record, not an access gate (my E3–E5); no on-chain Dust
  enforcement is claimed anywhere — grep confirms
  `DEPLOYMENT_PLAN.md` claims portal-only enforcement in its R88
  section and records H3 the same way, and the portal copy states
  package tiers only. This adds no new trust party: metering and
  access are already off-chain-trusted throughout (daemon burns,
  portal ledger), the same trust already accepted for F2/F4.
- **H1 (§15.1) fixed, verified.** See §16.4 A–C. The old pre-fix
  instruction "assert `pricePerGbMicroUsdc == 300_000` on-chain in
  the deployment checklist before any sale" is obsolete — there is no
  variable left to assert — and no such stale assert remains in
  `DEPLOYMENT_PLAN.md` or `PRELAUNCH_SCAN.md` (grep: zero hits).
  `SCAN.md` never mentioned the price function (0 hits) and is
  unchanged, as claimed.

### 16.7 Carried-over opens — status

| Item | Status in this round |
|---|---|
| H1 Medium — uncapped price function | **FIXED and verified** (§16.4 A–C). Checklist item DONE. |
| H2 Medium — Dust rounding vs price | **RECORDED as accepted** (§15.2, verified §16.6). Bounded by the price lock. |
| H3 Medium — portal-only Dust enforcement | **RECORDED in writing** (§15.3, verified §16.6). |
| H4 Low — receiver-channel griefing (F9 mirror) | **STILL OPEN.** Unsolicited transfers can fill a victim's 100 GB/week received channel; no documentation or monitoring note exists in `DEPLOYMENT_PLAN.md` (grep: zero hits). Record the vector + monitor for it before mainnet (doc-only). |
| H5 Low — R87 vs R64 docs conflict | **STILL OPEN.** `DECISIONS.md` R87 notes the conflict ("dust must be shown to be sent") but does NOT record that R87 (show Dust) wins over R64 (hide cell data) in the portal. Record the resolution in `DECISIONS.md` before mainnet (doc-only). |
| F11 Medium — single-EOA owner | **OPEN, recorded as accepted pilot risk** in `DEPLOYMENT_PLAN.md` ("Accepted pilot risks"): deploy with a multisig as `owner` if at all possible; single-key use is accepted pilot risk. |
| F12 Medium — no pause / emergency stop | **OPEN, recorded as accepted pilot risk** in `DEPLOYMENT_PLAN.md`: emergency stop is banning wallets one by one; pause was not added. |
| F8 Medium — calendar-week limit | **OPEN, recorded as accepted pilot risk** in `DEPLOYMENT_PLAN.md` and under R15: 100 GB in the last second of week N + 100 GB in the first second of week N+1 is possible, per channel. |
| F2 residual — operator chooses buyer | **OPEN, recorded as accepted pilot risk** in `DEPLOYMENT_PLAN.md`, bounded by the buyer's approval and the 100 GB/week mint cap (≈ $30/week/victim); least-privilege daemon key + exact-amount approvals + reconciliation. |
| F4 residual — no signed usage attestation | **OPEN, recorded as accepted pilot risk** in `DEPLOYMENT_PLAN.md`, bounded by the burn caps; signed attestation remains a documented follow-up before public launch. |
| F14, F16, F17, F18, F19 (Low) | **OPEN, carried, unchanged** — no new evidence in this round. |
| H6, H7 (Informational) | **OPEN, carried, unchanged** — H7 is the same 5 Slither informational items, re-verified §16.5. |

### 16.8 NEW findings in this round (R4-series)

#### R4-I1 — INFORMATIONAL — Stale R70 price-function passage in `DEPLOYMENT_PLAN.md` (no inline supersede note)

- **Location:** `DEPLOYMENT_PLAN.md` "Changes 2026-12-29 — R70-B /
  R87 / G2-A" section — the R70-mint-B bullet still reads "New state
  variable `pricePerGbMicroUsdc` … + owner-only `setPricePerGb
  (newPrice)`" with no inline note that R88 removed it.
- **Facts:** the passage is a historical change log, and the document
  is correct overall — the top summary states R88 removed the
  function, and the later "Changes 2026-12-29 — R88 / H1 fix" section
  states the removal explicitly. `PRELAUNCH_SCAN.md` §8 carries the
  equivalent passage WITH a parenthetical "(Historical record… the
  price-setting function is REMOVED … by R88, 2026-12-29 — see §10)".
  `DEPLOYMENT_PLAN.md`'s R70 section has no such note, so a reader
  landing mid-document could mistake the removed function for current
  behaviour.
- **Fix (doc-only, before mainnet):** add the same one-line
  supersede note to the R70-mint-B bullet in `DEPLOYMENT_PLAN.md`.
  No code change.

No other new issue was found from the removal. Specifically checked
and clean: no dead code in either contract (no leftover event,
variable, or NatSpec for the removed function — grep over both `.sol`
files returns nothing); no stale references in the tests (the only
`setPricePerGb` mentions in `test/` are the negative assertions
D6c/P2, D6d/P3, D6e, which prove the absence); no mint-math edge
cases introduced — `gbForUsdc` truncation on off-package amounts
loses at most a fraction of a wei-unit of GB (same truncation note
as carried F17), and the `dustForMint(1 wei) = 0` edge is unreachable
at the locked price (D3–D4). The staged repo copy
(`~/workspace/reddmule-wifi-repo/contracts/`) diffs clean against
this working copy except for my new `test/round4-adversarial.js`,
which was not synced (per instructions, nothing is synced to GitHub).

### 16.9 Required fixes / decisions before mainnet pilot (checklist)

- [x] **H1 (Medium):** FIXED — `setPricePerGb` removed entirely per
  R88/R72, price locked at $0.30/GB as a constant, verified
  independently in this round (§16.4 A–C).
- [x] **H2 (Medium):** RECORDED as accepted (§15.2, verified §16.6).
- [x] **H3 (Medium):** RECORDED in writing (§15.3, verified §16.6).
- [ ] **H4 (Low):** document the receiver-channel griefing vector;
  monitor for it. (Doc-only.)
- [ ] **H5 (Low):** record in `DECISIONS.md` that R87 (show Dust)
  wins over R64 (hide cell data) in the portal. (Doc-only.)
- [ ] **R4-I1 (Informational):** add the R88 supersede note to the
  R70-mint-B bullet in `DEPLOYMENT_PLAN.md`. (Doc-only.)
- [ ] **Carried over (already recorded):** F11, F12, F8, F2/F4
  residuals are recorded as accepted pilot risks in
  `DEPLOYMENT_PLAN.md` (§16.7); F14/F16/F17/F18/F19 remain carried
  Lows.

### 16.10 What still blocks mainnet deployment (outside the code)

This audit covers the contracts only. These operational gates are
still undone and are NOT cleared by this verdict — they were already
open before this round and remain open:

- No server rented, no WireGuard installed, no daemon seen live; the
  12-confirmation wait on the mint tx is procedure in
  `DEPLOYMENT_PLAN.md` pilot flow A, not on-chain.
- No Polygon RPC key configured (R56: Alchemy first, Infura fallback)
  — on-chain payment verification fails closed until the operator sets
  one up server-side. The user is doing the Alchemy/Cloudflare hookup
  manually.
- The official Polygon USDC address
  (`0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359`, 40 hex chars) must
  still be verified on Polygonscan and `usdcIsOfficial()` asserted
  on-chain before any wiring on mainnet (audit G5 / deployment-plan
  gate). The 42-char typo string appears nowhere in either contract
  (grep, re-checked this round).
- Contracts are immutable with no proxy — a mainnet bug cannot be
  fixed in place — and the deployment strategy is mainnet-only, no
  Amoy rehearsal, per the user's 2026-12-29 decision. The wiring
  (`setMinter`/`setHook`, one-time, no undo) must be verified before
  it is called; a wrong wiring bricks minting.
- Nothing is deployed, no mainnet, no real money, no real keys.

## 17. ROUND-4 FOLLOW-UP — doc-only records H4 / H5 / R4-I1 written (2026-12-30)

No code changed. This section records the three documentation items
the round-4 auditor left unchecked in §16.9, so the checklist there
can be read as complete. §1–§16 preserved unedited.

- **H4 (Low) — RECORDED.** The receiver-channel griefing vector is
  now documented in `DEPLOYMENT_PLAN.md`, section "Accepted pilot
  risks": an unsolicited 100 GB transfer fills a victim's 100 GB/week
  received channel and blocks legitimate transfers to them for the
  week; minting is unaffected (separate `weeklyMinted` tracker); the
  attack costs the attacker the 100 GB they sent, which stays with
  the victim. Monitoring: watch `weeklyReceived` for wallets jumping
  to 100 GB in one week from a single sender, and for transfer
  complaints from customers who cannot receive. Accepted pilot risk.
- **H5 (Low) — RECORDED.** `DECISIONS.md` Ruling 87 now states that
  R87 wins over R64 in the portal: the customer sees two balances,
  Wi-Fi GB and Reddmule Dust; the underlying cellular reserve /
  cell-data ledger stays hidden and is never labelled as cell data.
- **R4-I1 (Informational) — RECORDED.** The historical R70-mint-B
  bullet in `DEPLOYMENT_PLAN.md` ("Changes 2026-12-29 — R70-B / R87 /
  G2-A") now carries an inline "SUPERSEDED by R88" note: `setPricePerGb`
  and `pricePerGbMicroUsdc` were removed entirely 2026-12-29; price is
  a locked constant, `PRICE_PER_GB_MICRO_USDC = 300_000` ($0.30/GB
  forever); the bullet's description is historical only.

With H4, H5 and R4-I1 recorded, the round-4 verdict's remaining items
are the operational gates in §16.10 (no server, no RPC key, USDC
address still to be verified on Polygonscan, one-time wiring to be
verified before calling) — none of them cleared by documentation.
Nothing is deployed, no mainnet, no real money, no real keys.

## 18. CHANGES 2026-12-30 — R89 exact payments only (NOT covered by any audit)

Ruling 89 (picked 2026-12-30, `DECISIONS.md`): code accepts $3, $6,
$12 exactly — nothing more, nothing less, direct on the cent. Any
other amount credits $0. Supersedes R59's tier-fallback rule ($11.90
→ $6 package + $5.90 back, $13 → $12 package + $1 back). No excess to
refund, no manual send-back by the operator. In the pull model the
mint only pulls the exact package amount, so excess USDC never leaves
the customer's wallet.

### 18.1 What changed (code)

- **`AccessMetering.sol` — exactness is now the mint rule.** Three
  new constants, `PACKAGE_3_MICRO_USDC = 3_000_000`,
  `PACKAGE_6_MICRO_USDC = 6_000_000`,
  `PACKAGE_12_MICRO_USDC = 12_000_000`, plus a public pure view
  `isExactPackageAmount(usdcAmount)`. `mintForPayment` requires it
  first — `require(isExactPackageAmount(usdcAmount), "not an exact
  package amount ($3/$6/$12 only)")` — before any USDC is pulled,
  before the payment hash is consumed, and before the weekly-limit
  check. A non-exact attempt therefore credits $0, pulls $0, and
  leaves the hash usable for a later exact-amount attempt (proven by
  test R89n/R89o: $11.90 with hash H reverts, then $12 with the same
  hash H mints 40 GB).
- **`gbForUsdc` now reverts on non-exact amounts.** The conversion
  is the single place USDC becomes GB, so exactness is enforced
  there too — any future mint path that converts through it inherits
  it. It stays `pure`. $3 → 10 GB, $6 → 20 GB, $12 → 40 GB, unchanged.
- **`MIN_BUY_MICRO_USDC` (`>= $3`) is REMOVED.** "At least $3" is no
  longer the rule; exactness is. No other code referenced it.
- **`GBToken.sol` — comments only.** The `$3.50 → 11.666 GB`
  fractional-Dust-mint example is removed from the R87 header note
  and from `dustForMint`: under R89 the only fractional-Dust mint
  left is the bonus case (44 GB → 5 Dust). `dustForMint` logic,
  `dustForGb`, mint/burn/send paths — unchanged. Price stays locked
  at $0.30/GB (R88), Dust ratios unchanged, no other ruling changed.

### 18.2 What was removed

- **Proportional minting.** $3.01 → 10.0333 GB, $3.50 → 11.666 GB,
  $30 → 100 GB no longer exist anywhere in the contracts. The old
  §15.2 H2 case ($3.50 → 11.666 GB + 2 Dust, "+71%") can no longer
  be produced by any mint — it is now a revert, proven by tests D5
  (round4) and R19 (reaudit) and by the new R89 suite.
- **R59 tier fallback.** $11.90 → $6 package, $5.90 → $3 package,
  $13 → $12 package, "excess returned to the paying wallet" — all
  gone from the contracts. There is no fallback tier and no excess
  to refund: the pull never takes more than the exact package
  amount, so nothing extra ever leaves the customer's wallet.
- **Nothing else.** Weekly limits (100 GB minted + 100 GB received,
  G2=A), bonus math (+10%, Dust rounded UP to whole Dust: $12+code
  → 44 GB + 5 Dust, $6+code → 22 GB + 3 Dust, $3+code → 11 GB +
  2 Dust), commission split (85/15), one-hash-one-credit, burn caps
  — all unchanged and re-proven by the re-run below.

### 18.3 Test rework — why the old suites had to change

The old suites minted $30 (and $18, $3.50, $3.01) as a shortcut to
100 GB. Under R89 those amounts revert, so every such mint became
three exact sales via a new `pay100` helper ($12 + $12 + $6 =
40 + 40 + 20 GB), and the $18 fund became $12 + $6. Two reworks
matter beyond the mechanical swap:

- **The old F6 test never actually proved F6.** In `run-tests.js`
  and `audit-adversarial.js` the "$30+code (110 GB) reverts" test
  used a code already locked to another wallet, so it reverted on
  the code lock, before ever reaching the weekly-limit check. The
  new version (fresh wallet `f6`, fresh code) mints $12 + $12 =
  80 GB, then proves $6+code = 22 GB → 102 GB reverts on the
  weekly limit while $6 no-code = 20 GB → exactly 100 GB succeeds.
  That is now a true F6 proof: the bonus counts toward the limit.
- **The invented-hash test's buyer had to change.** In
  `run-tests.js` §5b the griefing fund moved from stranger to
  friend (friend already held 100 GB minted + 2.87 GB received),
  which left stranger holding its §3 $12 USDC + $12 approval — so
  the §6 "invented hash, no funds" mint would have succeeded.
  The buyer is now `seq1`, who has no USDC and no approval left
  (its §0 $3 was fully pulled) and weekly headroom, so the revert
  is the pull (F2) as intended. The §9 friend-balance checks were
  re-based from 102.87 GB to 2.87 GB for the same reason.

### 18.4 Verification of this change set (run 2026-12-30)

- **Compile — clean.** `npx solcjs --bin --abi --optimize
  --optimize-runs 200 -o /tmp/r89-build GBToken.sol
  AccessMetering.sol MockUSDC.sol` (solc 0.8.24 from
  `node_modules`), rc 0, **zero warnings, zero errors**. All 14
  shipped `build/` artifacts regenerated from the new source.
- **Author tests — re-run, all pass:**
  `node test/run-tests.js` — **54 passed, 0 failed** (was 52; +2
  F6 checks).
- **First auditor's adversarial tests:**
  `node test/audit-adversarial.js` — **46 passed, 0 failed**
  (was 43; +3: A8b, A9a/A9b/A9c).
- **Re-auditor's adversarial tests:**
  `node test/reaudit-adversarial.js` — **52 passed, 0 failed**
  (was 51; +1 R19b).
- **FIXES-2 tests:** `node test/fixes2-tests.js` — **29 passed,
  0 failed** (unchanged).
- **R70/R87 tests:** `node test/r70-r87-tests.js` — **50 passed,
  0 failed** (unchanged).
- **Round-3 adversarial tests:**
  `node test/round3-adversarial.js` — **92 passed, 0 failed**
  (unchanged).
- **Round-4 adversarial tests:**
  `node test/round4-adversarial.js` — **83 passed, 0 failed**
  (was 81; +2: C1b gbForUsdc($30) reverts, D5b $3.50 credits $0).
- **NEW R89 suite:** `node test/r89-exact-payments.js` — **47
  passed, 0 failed**: package constants + `isExactPackageAmount`
  (true only for $3/$6/$12, false for $0, $0.01, $2.99, $3.01,
  $5.90, $11.90, $12.01, $13, $30, and $3 ± 0.000001);
  `gbForUsdc` exact ($3→10, $6→20, $12→40) and reverts for
  $11.90, $13, $3.50, $30; twelve non-exact mints ($0.01, $2.99,
  $3.01, $5.90, $5.99, $6.01, $11.90, $11.99, $12.01, $13, $18,
  $30) each reverting with $0 credited, $0 pulled, allowance
  untouched and Access holding $0; $0 reverts; hash reuse after a
  failed attempt (R89n/R89o); exact mints still correct ($3→10+1,
  $6→20+2, $12→40+4, $12+code→44+5, $6+code→22+3, $3+code→11+2
  Dust); splits unchanged (revenue $50.85, worker $3.15, Access
  $0); price still locked $0.30/GB (R88).
- **Total: 54 + 46 + 29 + 50 + 52 + 92 + 83 + 47 = 453 checks,
  0 failed** (baseline before this change set: 317 + 81 = 398).
- **Slither 0.11.6, fresh** (venv
  `~/workspace/goals/chinese-checkers-usdc-app/hidden_files/scan-work/venv/bin/slither`,
  solc 0.8.24 via solc-select, 102 detectors) —
  **AccessMetering: 5 informational only, no high/medium/low,**
  identical to the round-3/round-4 runs (timestamp ×2, weekly
  window — F20, accepted; low-level-calls ×2,
  `_safeTransfer`/`_safeTransferFrom` — F21, deliberate;
  incorrect-equality ×1, pre-existing `data.length == 0` check).
  **GBToken standalone: 0 results.** No NEW findings vs §16.5.
- **Portal — spec only, NOT edited.** The portal
  (`~/workspace/ts-spaces/wi-fi-gb-customer-portal/`) is a web
  artifact and was not hand-edited. Its R59 tier-fallback /
  excess-goes-back copy and its `tierForAmountUsd` fallback are
  still live in `client/src/App.tsx` and `server/src/actions.ts`
  (see the exact edit spec in `R89_PORTAL_EDIT_SPEC.md` beside
  this file's goal folder — the parent agent applies it via
  artifact.edit). The portal test
  `portal-tier-dust-tests.js` was updated to R89 expectations
  (21 cases: 15 tier cases, 3 Dust-granted, 1 Dust-shown, 2 halt
  strings) and currently runs **11 passed, 10 failed** against
  the unedited `actions.ts` — the 10 failures are exactly the
  tier-fallback cases (T3, T5, T7, T9–T15), i.e. the expected red
  state proving the portal still needs the fix. It must read
  21/21 after the portal edit is applied.
- **Repo sync:** the staged copy in
  `~/workspace/reddmule-wifi-repo/contracts/` was re-synced to
  the R89 contracts (GBToken, AccessMetering, MockUSDC,
  AUDIT.md, DEPLOYMENT_PLAN.md, PRELAUNCH_SCAN.md, SCAN.md,
  test/ including the new `test/r89-exact-payments.js`, and
  `portal-tier-dust-tests.js` in the goal folder) and `diff -r`
  verified clean. NOT pushed to GitHub.
- **What was NOT re-verified:** no mainnet deployment, no live
  USDC, no mainnet-fork test, no gas measurement on mainnet, no
  audit of the off-chain daemon beyond the portal logic tested
  here, no formal verification. **This section is not a re-audit.
  A round-5 independent re-audit of the R89 code (plus the still
  pending portal edit) is required before any mainnet
  deployment.** The portal edit, once applied, must be verified
  by re-running `portal-tier-dust-tests.js` to 21/21 and the
  server + client typechecks.

### 18.5 Carried-over opens (unchanged)

All §16.10 operational gates still stand (no server, no RPC key,
USDC address still to be verified on Polygonscan, one-time wiring
to be verified before calling), plus the new one: the portal R89
edit is still unapplied — until it is, the portal credits by the
old R59 tier fallback while the contracts enforce exact packages,
so a $11.90 portal claim would credit the $6 package off-chain
and then fail on-chain. Apply the portal edit before any pilot
sale, and do not deploy from the repo until the round-5 re-audit
passes.

## 19. ROUND-5 RE-AUDIT — fresh independent re-audit of the R89 exact-payments code (2026-12-30)

Independent round-5 re-audit by a fresh auditor who did NOT write
the R89 fix and took nothing from the fixer on trust. Scope: the
R89 change set (§18) in `AccessMetering.sol` / `GBToken.sol`, the
portal R89 alignment, and a re-proof of the key prior fixes. Read
the contracts in full, compiled them fresh, re-ran every existing
suite, wrote and ran a new adversarial suite
(`test/round5-adversarial.js`, 87 checks), ran Slither 0.11.6 fresh,
and checked the portal by reading `server/src/actions.ts` and
`client/src/App.tsx` and running `portal-tier-dust-tests.js` plus
both `tsc --noEmit` typechecks. Sandbox only: no mainnet
deployment, no live USDC, no mainnet-fork test, no money, no real
keys, no server rented, nothing pushed to GitHub. Contracts NOT
edited by this audit.

## VERDICT — SAFE FOR MAINNET PILOT (with the operational gates in §19.9 still to clear)

The R89 exact-payments rule is correctly implemented and
correctly removes the R59 tier fallback. Every non-exact amount
tested reverts before any USDC moves and before the payment hash
is consumed; exact $3/$6/$12 mints still work with unchanged
Dust and splits; no tier-fallback, excess-return, proportional
mint, or price-setter path remains anywhere in either contract.
No new findings of any severity. The carried-over opens from
rounds 1–4 are unchanged (see §19.8) — they are operational /
accepted-risk items, not code defects found by this round.

## 19.1 Compile — clean, artifacts verified

- `npx solcjs --bin --abi --optimize --optimize-runs 200 -o
  /tmp/r5-build GBToken.sol AccessMetering.sol MockUSDC.sol`
  (solc 0.8.24 from `node_modules`), rc 0, **zero warnings,
  zero errors**.
- All 14 shipped `build/` artifacts byte-identical to the fresh
  compile (`cmp` on every `.abi` and `.bin` — 14/14 MATCH).
  The shipped build is the source in this folder.

## 19.2 Test suites — ALL re-run by this auditor (fixer's 453/453 confirmed, not trusted)

| Suite | This run |
|---|---|
| `test/run-tests.js` | **54 passed, 0 failed** |
| `test/audit-adversarial.js` | **46 passed, 0 failed** |
| `test/reaudit-adversarial.js` | **52 passed, 0 failed** |
| `test/fixes2-tests.js` | **29 passed, 0 failed** |
| `test/r70-r87-tests.js` | **50 passed, 0 failed** |
| `test/round3-adversarial.js` | **92 passed, 0 failed** |
| `test/round4-adversarial.js` | **83 passed, 0 failed** |
| `test/r89-exact-payments.js` | **47 passed, 0 failed** |
| **Fixer's suites total** | **453 passed, 0 failed** |
| **NEW `test/round5-adversarial.js` (this audit)** | **87 passed, 0 failed** |
| **Grand total** | **540 passed, 0 failed** |

The fixer's claimed 453/453 reproduced exactly. (Note: the first
draft of this auditor's own suite hit the 100 GB/week mint limit
because one wallet was re-used for 14 × $12 mints — a test-harness
bug, not a contract bug; the suite was rewritten with a fresh
funded wallet per amount and then passed 87/87.)

## 19.3 What the new round-5 adversarial suite proves (87 checks)

- **R5-1 — fourteen non-exact amounts, each fully inert.**
  $0.01, $0.50, $2.99, $3.01, $5.90, $5.99, $6.01, $11.90, $11.99,
  $12.01, $13, $18, $30, $100 — each, with the buyer funded and
  approved for the full amount, reverts; credits $0 GB; pulls $0
  USDC (buyer balance untouched); leaves the allowance untouched;
  leaves Access holding $0; leaves `paymentHashUsed` false. The
  SAME hash then mints an exact $12 → 40 GB (14/14 — the failed
  attempt never consumes the hash, so a customer who mistypes an
  amount can retry with the same order hash).
- **R5-2 — `gbForUsdc` is exact-only.** Reverts for all fourteen
  amounts above plus $0, $3 − 1 micro-USDC ($2.999999) and $3 + 1
  micro-USDC ($3.000001); converts exactly $3→10, $6→20, $12→40.
  Exactness is enforced in the single conversion function as well
  as in `mintForPayment`, so any future mint path converting
  through it inherits it.
- **R5-3 — exact packages still mint correctly.** $3→10 GB + 1
  Dust, $6→20 + 2, $12→40 + 4, $12 + code→44 + 5 Dust; code-sale
  split worker $1.80 / revenue $10.20 on the $12 code sale.
- **R5-4 — the extra dollar never leaves the wallet.** Buyer
  approves $13, holds $13: $13 mint reverts, buyer still holds
  $13, Access $0; then an exact $12 mint pulls exactly $12 and
  leaves $1 in the buyer's wallet. There is no path by which
  excess USDC is pulled, kept, or "returned" — it is never taken.
- **R5-5 — no fallback / excess / price path remains.** ABI
  inspection: no `setPrice` or any price setter, no `MIN_BUY`,
  no `tier`/`fallback`/`excess` function; `MIN_BUY_MICRO_USDC`
  is gone; `PRICE_PER_GB_MICRO_USDC == 300000` ($0.30/GB, R88).
  Grep of both contracts for `MIN_BUY_MICRO_USDC`,
  `tierForAmount`, `excessUsd`, `excess` returns only doc comments
  describing the removal — no live code.
- **R5-6 — prior fixes re-proven.** F3: minter is Access, owner
  cannot mint directly, `setMinter` one-time. F1/F2: invented hash
  with no funds/approval reverts (pull model intact). F4: burn
  > 2 GB per call reverts; burns stop at exactly the 0.1 GB
  cutoff and a burn at the cutoff reverts; `isAccessAllowed`
  false at 0.1 GB. G2: $12 mint over the 100 GB/week minted limit
  reverts (80 GB minted, third $12 rejected). Transfer gate
  removed (R70 B): banned wallet cannot buy or access, but CAN
  send GB (5 GB sent to a fresh wallet). Dust ratios unchanged:
  `dustForGb(44 GB) = 4.4 Dust`, `dustForMint(44 GB) = 5 Dust`.
  R38: reuse of a used payment hash reverts.

## 19.4 Slither 0.11.6 — fresh, no new findings

- Venv
  `~/workspace/goals/chinese-checkers-usdc-app/hidden_files/scan-work/venv/bin/slither`
  (0.11.6), solc 0.8.24 via solc-select, 102 detectors.
  (Note: `--solc 0.8.24` is not a version flag — it must be the
  solc binary path; the run used `--solc <venv>/bin/solc`.)
- **AccessMetering: 5 informational only, no high/medium/low —
  byte-identical to the round-3/round-4 runs:** timestamp ×2
  (weekly-window comparisons — F20, accepted), low-level-calls ×2
  (`_safeTransfer` / `_safeTransferFrom` — F21, deliberate),
  incorrect-equality ×1 (pre-existing `data.length == 0` check).
- **GBToken standalone: 0 results.**
- No NEW findings vs §16.5.

## 19.5 Portal — R89 edit IS applied (contrary to §18.5), verified 21/21

§18.5 said the portal R89 edit was still unapplied. It is now
applied — the parent agent applied `R89_PORTAL_EDIT_SPEC.md`
after §18 was written. Verified by reading, not by trust:

- `server/src/actions.ts`: `verifyPaymentOnChain` takes
  `exactAmountUsd` (not `minAmountUsd`); `settleOrder` passes
  `exactAmountUsd: order.amountUsd`; the check is
  `round2(amountUsd) !== round2(args.exactAmountUsd)` with the
  exact-only invalid reason ("$11.90 and $13 do not credit
  anything — there is no closest-package fallback and no extra to
  return"); `tierForAmountUsd` returns a tier only on
  `Math.abs(amountUsd - p.usd) < 0.000001`; the old
  `?? { usd: 3, gb: 10 }` fallback is deleted and the null branch
  credits nothing; `excessUsd` and `MIN_PACKAGE_USD` are gone
  (grep returns nothing in `server/src` or `client/src`).
- `client/src/App.tsx`: the "Exact packages only" box, claim
  paragraph, Rules-list Payments bullet, and "What we do not
  accept" bullet all say exact-only with no fallback wording.
  Remaining "11.90" mentions are examples of amounts that credit
  $0 — correct, not fallback copy. No "at least the package
  price" / "package your payment covers" wording remains.
- **Tests:** `node portal-tier-dust-tests.js` in the goal folder
  reads **21 passed, 0 failed** (was 11/10 red per §18 — the 10
  tier-fallback failures are now green).
- **Typechecks:** `./node_modules/.bin/tsc --noEmit -p
  server/tsconfig.json` and `-p client/tsconfig.json` both exit 0.
- No portal files were hand-edited by this audit; read-only plus
  the test/typecheck runs above.

## 19.6 Findings

**Critical: none. High: none. Medium: none. Low: none new.**

No new findings of any severity in the R89 change set. The
exactness check sits first in `mintForPayment` (before the pull,
before hash consumption, before the weekly-limit check) and again
in `gbForUsdc`, which is the single conversion point — the
ordering is correct and the hash-reuse proof (R5-1c, 14/14) shows
the failed-attempt path leaves no state behind.

## 19.7 Notes / observations (not findings)

- **N-R5-1 (documentation lag, now closed):** §18.5's "portal
  edit still unapplied" was stale at the time of this audit — the
  edit had been applied and verified 21/21 (§19.5). No action
  needed; §18.5 is left unedited as history.
- **N-R5-2 (accepted, unchanged):** the 1-micro-USDC tolerance in
  the portal's `tierForAmountUsd` (`Math.abs(...) < 0.000001`)
  is a float-dust guard, not a contract rule — the contract
  compares exact integers, so $3 ± 0.000001 reverts on-chain
  (proven R5-2c/d). The portal tolerance can only accept an
  amount the contract then rejects; it cannot credit a
  non-exact amount.
- **N-R5-3 (carried over):** the off-chain daemon still chooses
  the `buyer` parameter in `mintForPayment` (F11, open since
  round 1) — a compromised daemon key could credit a different
  approved wallet. Bounded by off-chain reconciliation; the
  daemon-signed attestation follow-up is still outstanding.
  Not an R89 issue.

## 19.8 Carried-over opens (unchanged from §16.10 / §18.5)

All §16.10 operational gates still stand: no server rented, no
Polygon RPC key (R56) verified live, official USDC address still
to be verified on Polygonscan before wiring, one-time wiring
(`setMinter`/`setHook`, G1) to be verified before calling. The
portal R89 gate from §18.5 is CLOSED (§19.5). Nothing is deployed,
no mainnet, no real money, no real keys.

## 19.9 What still blocks mainnet deployment

1. Operational gates (§19.8): Contabo server, Alchemy/Infura
   Polygon RPC key configured server-side, USDC address verified
   on Polygonscan, one-time wiring verified, live operator field
   test (publish payment address, a real $3 sale, worker
   create/freeze/payout, kill-switch, daemon poll, real WireGuard
   QR/scan, eSIM activation, MetaMask pay/sign in a real browser).
2. The staged repo copy in `~/workspace/reddmule-wifi-repo/contracts/`
   was re-synced to the R89 contracts plus this audit's
   `test/round5-adversarial.js` and this AUDIT.md §19
   (`diff -r` clean except `package.json`/`package-lock.json`,
   which were never in the staged copy). NOT pushed to GitHub.
   Do not deploy from the repo until the gates above clear.
3. No mainnet-fork test, no gas measurement on mainnet, no audit
   of the off-chain daemon beyond the portal logic tested here,
   no formal verification — same as every prior round.

## 20. RENAME 2026-12-30 — GBToken → ReddmuleToken (NOT covered by any audit)

Wording-only rename of Contract 1. No logic changed, no audit of the
renamed code has been run — the rename is verified by re-running the
existing compile / test / Slither checks below, not by a fresh audit.
Nothing is deployed, no mainnet, no real money, no real keys.

### 20.1 Old → new

| Item | Old | New |
|---|---|---|
| Contract | `GBToken` | `ReddmuleToken` |
| File | `GBToken.sol` | `ReddmuleToken.sol` |
| ERC-20 name | "Reddmule Wi-Fi GB" | "Reddmule Token" |
| ERC-20 symbol | "RMGB" | "RDM" |
| Wiring-check interface | `IGBTokenCheck` | `IReddmuleTokenCheck` |
| Revert string | "token is not GBToken" | "token is not ReddmuleToken" |
| Reddmule Dust | "Reddmule Dust" / "RDUST" | **unchanged** — "Reddmule Dust" / "RDUST" |

No reason was found to keep "RMGB": "RDM" matches "Reddmule Token",
does not collide with the Dust symbol "RDUST", and the symbol is not
referenced anywhere else (portal, docs, tests) — only the contract
itself. The old name/symbol are recorded in the code comments
(`ReddmuleToken.sol` header + name/symbol lines) and here, so the
rename is traceable.

### 20.2 Files changed

- `contracts/ReddmuleToken.sol` — renamed file; contract name, ERC-20
  name/symbol, `@title`/`@notice`, rename-record comments. All other
  "GB Token" / "GBToken" wording in the file was already the Dust /
  GB-unit wording and is untouched.
- `contracts/AccessMetering.sol` — import `./ReddmuleToken.sol`;
  `ReddmuleToken` type, `IReddmuleTokenCheck`, NatSpec/error strings
  ("Watches the Reddmule Token", `ReddmuleToken.dustForMint`,
  `ReddmuleToken.sendGB()`, `ReddmuleToken.mint()`, "token is not
  ReddmuleToken", "called by ReddmuleToken"). `sendGB`, `GBRecord`,
  `PRICE_PER_GB_MICRO_USDC` and all GB-unit wording are untouched —
  they name the GB unit, not the token.
- `contracts/test/*.js` (all 9 suites) — build-artifact names
  (`ReddmuleToken_sol_ReddmuleToken.abi/.bin`), source paths, and
  check names only. No assertion logic changed.
- `contracts/DEPLOYMENT_PLAN.md`, `PRELAUNCH_SCAN.md`, `SCAN.md` —
  renamed throughout to the new name.
- `contracts/AUDIT.md` — this section (§20) plus the Scope header
  (§0). §§1–19 are left unedited as history and refer to the same
  contract under its former name GBToken; the Scope header now says
  so explicitly.
- `contracts/build/` — rebuilt; `ReddmuleToken_sol_ReddmuleToken.*`
  and `AccessMetering_sol_IReddmuleTokenCheck.*` replace the old
  `GBToken_sol_GBToken.*` / `IGBTokenCheck` artifacts. No stale
  GBToken artifacts remain in `build/`.

### 20.3 No-logic-change evidence

- `diff` of `GBToken.sol` (pre-rename backup) vs `ReddmuleToken.sol`:
  only the `@title`, `@notice` (+ 3 rename-record comment lines),
  `contract` line, and `name`/`symbol` lines differ. No function
  body, constant value (other than name/symbol), or revert string
  outside the one renamed token check changed.
- `diff` of `AccessMetering.sol`: only the import, the
  `ReddmuleToken` type / `IReddmuleTokenCheck` interface name, and
  NatSpec/comment/error strings naming the token. No executable
  statement changed except the type name on the `token` immutable
  and the interface name in the constructor check.
- Unchanged by design (verified by grep + the diffs above): price
  locked $0.30/GB (R88, `PRICE_PER_GB_MICRO_USDC = 300_000`), R89
  exact $3/$6/$12 only, Dust 10:1 mint/send ratios and Dust-stays-
  on-burn (R87), 2 GB/call and 100 GB/week burn caps, G2 per-channel
  100 GB minted + 100 GB received/week, sendGB-only transfers,
  transfer gate removed (R70 B alone).

### 20.4 Verification (re-run after the rename)

- **Compile — clean, 0 warnings/errors.** `solcjs` (solc 0.8.24,
  `--optimize --optimize-runs 200`): `ReddmuleToken.sol
  AccessMetering.sol MockUSDC.sol` → `build/`, exit 0. Also
  compiled clean with the real solc 0.8.24 static binary
  (optimizer on, 200 runs) into a scratch dir.
- **Tests — ALL pass, counts identical to the pre-rename baseline:**

  | Suite | Before | After |
  |---|---|---|
  | `test/run-tests.js` | 54 passed, 0 failed | 54 passed, 0 failed |
  | `test/audit-adversarial.js` | 46 passed, 0 failed | 46 passed, 0 failed |
  | `test/reaudit-adversarial.js` | 52 passed, 0 failed | 52 passed, 0 failed |
  | `test/fixes2-tests.js` | 29 passed, 0 failed | 29 passed, 0 failed |
  | `test/r70-r87-tests.js` | 50 passed, 0 failed | 50 passed, 0 failed |
  | `test/round3-adversarial.js` | 92 passed, 0 failed | 92 passed, 0 failed |
  | `test/round4-adversarial.js` | 83 passed, 0 failed | 83 passed, 0 failed |
  | `test/r89-exact-payments.js` | 47 passed, 0 failed | 47 passed, 0 failed |
  | **Fixer/author total** | **453 passed, 0 failed** | **453 passed, 0 failed** |
  | `test/round5-adversarial.js` | 87 passed, 0 failed | 87 passed, 0 failed |
  | **Grand total** | **540 passed, 0 failed** | **540 passed, 0 failed** |

- **Live name/symbol check (local Ganache, fresh deploy of the
  rebuilt artifact):** `name()` returns "Reddmule Token",
  `symbol()` returns "RDM", `decimals()` 18, `dustName()` still
  "Reddmule Dust", `dustSymbol()` still "RDUST".
- **Slither 0.11.6 (fresh, solc 0.8.24 static binary):**
  `AccessMetering.sol` (+ `ReddmuleToken.sol` via import): **5
  results, all Informational — identical to every prior run**
  (timestamp ×2, low-level-calls ×2, incorrect-equality ×1;
  see SCAN.md). `ReddmuleToken.sol` standalone: **0 results.**
  No NEW findings vs §19.4.
- **Portal — NOT edited (out of scope, reported):** the customer
  portal source still says "GB Token" once
  (`wi-fi-gb-customer-portal/client/src/App.tsx:2008`, Rules &
  privacy: "Contract 1, the GB Token (ERC-20 mint / transfer /
  burn)"), and the control panel source once
  (`wi-fi-gb-control-panel/client/src/App.tsx:2541`, "Contract 1
  GB Token"). Both should say "Reddmule Token" in a portal edit;
  the contracts do not depend on that copy.

### 20.5 Staged copy

The staged repo copy in `~/workspace/reddmule-wifi-repo/contracts/`
was re-synced to the renamed contracts plus this AUDIT.md §20
(`diff -r` clean except `package.json`/`package-lock.json`, which
were never in the staged copy). The old `GBToken.sol` does NOT
remain in the staged copy. NOT pushed to GitHub. Do not deploy
from the repo until the §19.9 operational gates clear.
## 21. ROUND-6 RE-AUDIT — fresh independent re-audit of the GBToken → ReddmuleToken rename (2026-12-30)

Independent round-6 re-audit by a fresh auditor who did NOT do the
rename and took nothing from the renamer on trust. Scope: the rename
change set (§20) in `ReddmuleToken.sol` / `AccessMetering.sol` — the
contract rename, the ERC-20 name/symbol change, the file rename, the
`IReddmuleTokenCheck` interface rename — plus a re-proof of the key
prior fixes. Read both contracts in full, compiled them fresh two
independent ways, verified the shipped `build/` artifacts byte-match
a fresh compile, re-ran every existing suite, wrote and ran a new
adversarial suite (`test/round6-adversarial.js`, 73 checks), ran
Slither 0.11.6 fresh, and checked the portal copy and the deployment
docs for stale token-name references. Sandbox only: no mainnet
deployment, no live USDC, no mainnet-fork test, no money, no real
keys, no server rented, nothing pushed to GitHub. Contracts NOT
edited by this audit.

## VERDICT — SAFE FOR MAINNET PILOT (with the operational gates in §21.9 still to clear)

The rename is complete and behavior-preserving. `name()` returns
"Reddmule Token", `symbol()` returns "RDM", `decimals()` 18, Dust
name/symbol unchanged ("Reddmule Dust" / "RDUST"); no `GBToken`
contract, file, ABI entry, artifact, or bytecode string remains
anywhere in the contracts folder — the only "GBToken" / "RMGB"
mentions left are the deliberate rename-record comments in the two
`.sol` headers and the §20 history in this file and `SCAN.md`. All
540 prior checks re-run green with identical counts, and the new
73-check adversarial suite proves the rename plus the exact-payment
rules, the Dust ratios, and the key prior fixes from scratch. One
new Low finding (L-R6-1, documentation only): a stale header
comment in `ReddmuleToken.sol` still says the mint price is a
price-setting function, contradicting R88 — the code has no price
setter (verified by ABI inspection and by test), so this cannot
move money, but the comment should be corrected before mainnet so
a future deployer is not misled. No other new findings of any
severity. The carried-over opens from rounds 1–5 are unchanged
(see §21.8) — they are operational / accepted-risk items, not code
defects found by this round.

## 21.1 Compile — clean, artifacts verified two independent ways

- `npx solcjs --bin --abi --optimize --optimize-runs 200 -o
  /tmp/r6-build ReddmuleToken.sol AccessMetering.sol MockUSDC.sol`
  (solc 0.8.24 from `node_modules`), rc 0, **zero warnings,
  zero errors**.
- All 14 shipped `build/` artifacts byte-identical to the fresh
  solcjs compile (`cmp` on every `.abi` and `.bin` — 14/14 MATCH).
- Second compile with the real solc 0.8.24 static binary
  (`~/.solc-select/artifacts/solc-0.8.24/solc-0.8.24`, optimizer
  on, 200 runs): all 7 contracts byte-identical to the shipped
  artifacts (BIN MATCH + ABI MATCH for AccessMetering, IERC20,
  IReddmuleTokenCheck, MockUSDC, IAccessTokenCheck, ITransferHook,
  ReddmuleToken — the native binary names outputs by contract
  only, the solcjs outputs by file + contract; contents identical).
  The shipped build is the source in this folder.

## 21.2 Test suites — ALL re-run by this auditor (fixer's 453/453 and round-5's 87/87 confirmed, not trusted)

| Suite | This run |
|---|---|
| `test/run-tests.js` | **54 passed, 0 failed** |
| `test/audit-adversarial.js` | **46 passed, 0 failed** |
| `test/reaudit-adversarial.js` | **52 passed, 0 failed** |
| `test/fixes2-tests.js` | **29 passed, 0 failed** |
| `test/r70-r87-tests.js` | **50 passed, 0 failed** |
| `test/round3-adversarial.js` | **92 passed, 0 failed** |
| `test/round4-adversarial.js` | **83 passed, 0 failed** |
| `test/r89-exact-payments.js` | **47 passed, 0 failed** |
| **Fixer's suites total** | **453 passed, 0 failed** |
| `test/round5-adversarial.js` | **87 passed, 0 failed** |
| **Prior total** | **540 passed, 0 failed** |
| **NEW `test/round6-adversarial.js` (this audit)** | **73 passed, 0 failed** |
| **Grand total** | **613 passed, 0 failed** |

The pre-rename baseline (453 + 87 = 540) reproduced exactly, same
counts as §20.4 — the rename changed no behavior any existing
suite can observe.

## 21.3 What the new round-6 adversarial suite proves (73 checks)

- **R6-1 — on-chain identity.** `name()` = "Reddmule Token",
  `symbol()` = "RDM", `decimals()` = 18, `dustName()` =
  "Reddmule Dust", `dustSymbol()` = "RDUST", `dustDecimals()` =
  18; `totalSupply` and `totalDustSupply` start at 0.
- **R6-2 — no GBToken remains.** No "GBToken" / "RMGB" /
  "Reddmule Wi-Fi GB" string in either contract's ABI or bytecode
  (checked in plain ASCII and in the optimizer's bit-shifted
  constant encodings — see the note below); the new revert
  string "token is not ReddmuleToken" IS in the Access bytecode;
  the new name/symbol ARE in the token bytecode;
  `IReddmuleTokenCheck` is in the Access source and its build
  artifact, `IGBTokenCheck` is gone from source and `build/`;
  `build/` holds exactly 14 files, none mentioning GBToken;
  `GBToken.sol` does not exist and `ReddmuleToken.sol` does;
  `sendGB` / `dustForMint` / `dustForGb` / `mint` / `burnFrom` /
  `burn` all still present in the token ABI. (Optimizer note:
  the 200-run optimizer stores constant-string getter literals
  bit-shifted — e.g. `name()` is `shl(0x91,
  0x2932b23236bab632902a37b5b2b7)` where the literal is
  "Reddmule Token" >> 1, and `dustSymbol()` is `shl(0xda,
  0x14911554d5)` where the literal is "RDUST" >> 2 — so the
  plain ASCII of "Reddmule Token" / "RDUST" never appears
  contiguously in the bytecode. A naive ASCII-only grep for the
  new name in the bytecode FAILS even though `name()` returns
  it on-chain; the suite checks the plain, >>1 and >>2 forms.
  The first draft of this suite hit exactly this and was fixed
  by reading the solc `--asm` output — a test-harness artifact,
  not a contract issue. The on-chain `name()` / `symbol()` /
  `dustName()` / `dustSymbol()` calls in R6-1 are the ground
  truth.)
- **R6-3 — exact packages still mint with correct Dust (R87/R89).**
  $3 → 10 GB + 1 Dust, $6 → 20 + 2, $12 → 40 + 4,
  $12 + code → 44 + 5 Dust (bonus Dust rounds UP, not 4.4);
  code-sale split worker $1.80 / revenue $10.20; `dustForGb(44)`
  = 4.4 Dust exact, `dustForMint(44)` = 5 Dust;
  `totalSupply` 114 GB / `totalDustSupply` 12 Dust after the
  four mints.
- **R6-4 — non-exact amounts still revert (R89).** $11.90, $13,
  $3.01, $2.99 each revert, credit $0 GB, pull $0 USDC, leave
  the payment hash unused — and the same hash then mints an
  exact $12 → 40 GB (4/4). `gbForUsdc($11.90)` and
  `gbForUsdc($13)` revert with the exact-package message.
- **R6-5 — prior fixes re-proven.** F3: minter and hook are
  Access, owner cannot mint directly, `setMinter`/`setHook`
  one-time. G1: on a freshly deployed token,
  `setMinter(MockUSDC)`, `setMinter(EOA)` and
  `setHook(MockUSDC)` all revert and the token stays unwired
  (minter/hook still address(0), fail-closed); mint on the
  unwired token reverts. F1/F2: invented hash with no
  funds/approval reverts; a mint naming an unfunded buyer
  reverts (nothing to pull). R38: hash reuse reverts. R88:
  `PRICE_PER_GB_MICRO_USDC == 300000`, no price setter in the
  Access ABI. R89: no `MIN_BUY` / tier / fallback / excess
  function in the Access ABI. R87: direct `transfer()` /
  `transferFrom()` / `approve()` all revert with the R87
  messages; Dust moves with GB on send at exact 10:1
  (5 GB send moves 0.5 Dust). F4: `burnForUsage` > 2 GB per
  call reverts; burns stop at exactly the 0.1 GB cutoff and a
  burn at the cutoff reverts; `isAccessAllowed` false at the
  cutoff; Dust stays untouched through burns to the cutoff
  (R87 Fix 2). G2: $12 mint over the 100 GB/week minted limit
  reverts; a wallet with 80 GB minted can still RECEIVE 100 GB
  via transfer — the channels are independent (G2/F9) — and
  one further GB to that receiver reverts at the 100 GB/week
  received limit. Transfer gate removed (R70 B): a banned
  wallet cannot buy or access, but CAN send GB (5 GB sent, Dust
  moved 4 → 3.5) and CAN receive GB (1 GB in, Dust 3.5 → 3.6);
  a self-burn leaves Dust untouched (3.6 Dust after burning
  1 GB).

## 21.4 Slither 0.11.6 — fresh, no new findings

- Venv
  `~/workspace/goals/chinese-checkers-usdc-app/hidden_files/scan-work/venv/bin/slither`
  (0.11.6), solc 0.8.24 via the venv's solc wrapper (verified
  0.8.24+commit.e11b9ed9), 102 detectors.
- **AccessMetering: 5 informational only, no high/medium/low —
  byte-identical to the round-3/round-4/round-5 runs:** timestamp
  ×2 (weekly-window comparisons — F20, accepted),
  low-level-calls ×2 (`_safeTransfer` / `_safeTransferFrom` —
  F21, deliberate), incorrect-equality ×1 (pre-existing
  `data.length == 0` check).
- **ReddmuleToken standalone: 0 results.**
- No NEW findings vs §19.4 / §20.4.

## 21.5 Findings

**Critical: none. High: none. Medium: none.**

**Low: 1 (documentation only, no code impact).**

- **L-R6-1 — stale header comment contradicts R88
  (ReddmuleToken.sol, §2b R70 block, lines ~83–85).** The token
  header still says: "Mint price is a price-setting function in
  AccessMetering (R70 mint B), NOT fixed $0.30/GB." That was true
  when R70-mint-B was implemented, but R88 (picked 2026-12-29,
  per R72) removed the price-setting function entirely and the
  price is now the locked constant
  `PRICE_PER_GB_MICRO_USDC = 300_000` in AccessMetering. The
  comment directly contradicts the file's own TRUST NOTES, the
  AccessMetering header, and the code: there is no price setter
  anywhere in either contract (verified by ABI inspection in
  R6-5o and by the 540 prior checks). This cannot move money —
  it is a comment — but a future deployer reading the token
  header could believe a price lever exists and plan around
  one. Fix: correct the two lines to say the price is locked at
  $0.30/GB forever (R88) and the R70-mint-B setter was removed.
  Pre-existing, not introduced by the rename: it sits in the
  §2b R70 block, which §20.3's rename diff did not touch (the
  diff changed only the title/notice, contract line and
  name/symbol lines). No `GBToken.sol` backup survives on disk
  to re-run that diff against, so the pre-rename origin is
  established by the comment's subject matter (R70-mint-B,
  superseded 2026-12-29) rather than by a diff — the rename
  itself is verified independently by the ABI/bytecode checks
  and the 613 passing checks.

**No other new findings of any severity.** The rename changed
no executable statement: the only live-code differences vs the
pre-rename contracts are the contract/interface type names and
the name/symbol constant values, both proven by the R6-1/R6-2
checks above.

## 21.6 Notes / observations (not findings)

- **N-R6-1 (portal copy, carried over from §20.4, unchanged):**
  the customer portal still says "Contract 1, the GB Token"
  (`workspace/ts-spaces/wi-fi-gb-customer-portal/client/src/App.tsx:2008`,
  Rules & privacy) and the control panel still says
  "Contract 1 GB Token"
  (`workspace/ts-spaces/wi-fi-gb-control-panel/client/src/App.tsx:2541`,
  R55B line). Both should say "Reddmule Token" in a portal
  edit. The other "Reddmule Wi-Fi GB" mentions in the portals
  are GB-unit/package wording ("Reddmule Wi-Fi GB you get",
  "deduct Reddmule Wi-Fi GB"), not the token name, and are
  correct as written. The contracts do not depend on portal
  copy. Out of scope for this audit; no portal files edited.
- **N-R6-2 (docs clean):** `DEPLOYMENT_PLAN.md` and
  `PRELAUNCH_SCAN.md` contain no live "GBToken" / "RMGB"
  references; the only old-name mentions in `SCAN.md` are the
  deliberate rename-record lines in its §20 section. The
  rename-record comments in the two `.sol` headers are the
  intended traceability, not staleness.
- **N-R6-3 (carried over):** the off-chain daemon still chooses
  the `buyer` parameter in `mintForPayment` (F11, open since
  round 1) — a compromised daemon key could credit a different
  approved wallet. Bounded by off-chain reconciliation; the
  daemon-signed attestation follow-up is still outstanding.
  Not a rename issue.

## 21.7 Staged copy

The staged repo copy in `~/workspace/reddmule-wifi-repo/contracts/`
was re-synced to the renamed contracts plus this audit's
`test/round6-adversarial.js` and this AUDIT.md §21 (`diff -r`
clean except `package.json`/`package-lock.json`, which were
never in the staged copy, and `build/`/`node_modules/`, which
were never in the staged copy). The old `GBToken.sol` does NOT
remain in the staged copy. NOT pushed to GitHub. Do not deploy
from the repo until the §21.9 operational gates clear.

## 21.8 Carried-over opens (unchanged from §19.8 / §20)

All §19.8 operational gates still stand: no server rented, no
Polygon RPC key (R56) verified live, official USDC address still
to be verified on Polygonscan before wiring, one-time wiring
(`setMinter`/`setHook`, G1) to be verified before calling, live
operator field test still outstanding. L-R6-1 above is a new
doc-only item to correct alongside them. Nothing is deployed,
no mainnet, no real money, no real keys.

## 21.9 What still blocks mainnet deployment

1. Operational gates (§21.8): Contabo server, Alchemy/Infura
   Polygon RPC key configured server-side, USDC address verified
   on Polygonscan, one-time wiring verified, live operator field
   test (publish payment address, a real $3 sale, worker
   create/freeze/payout, kill-switch, daemon poll, real WireGuard
   QR/scan, eSIM activation, MetaMask pay/sign in a real browser).
2. L-R6-1: correct the stale price-setter comment in
   `ReddmuleToken.sol` (§21.5) — doc-only, but do it before
   mainnet so no future deployer plans around a price lever
   that does not exist.
3. The portal "GB Token" copy (§21.6 N-R6-1) should say
   "Reddmule Token" in the next portal edit — cosmetic, not a
   deployment blocker.
4. No mainnet-fork test, no gas measurement on mainnet, no audit
   of the off-chain daemon beyond the portal logic tested in
   round 5, no formal verification — same as every prior round.

## 22. L-R6-1 FIX — stale price-setter comment corrected (2026-12-30, after round-6)

L-R6-1 (§21.5) fixed: the stale header comment in `ReddmuleToken.sol` that said the mint price was a price-setting function now says the price setter was removed by R88 and price is locked at $0.30/GB forever, with no price-setter identifier named in the comment (so the round-4 source check for a price setter still passes). Comment-only change, no logic, no bytecode change in behaviour.

Re-verification after the fix: all 10 suites re-run sequentially — run-tests 54, audit-adversarial 46, reaudit-adversarial 52, fixes2-tests 29, r70-r87-tests 50, round3-adversarial 92, round4-adversarial 83, r89-exact-payments 47, round5-adversarial 87, round6-adversarial 73 — **613 passed, 0 failed**. (First wording of the fix reintroduced the removed setter's name into the comment and failed round-4 check A12; reworded without the identifier, round-4 then passed 83/83.)

`DEPLOYMENT_SEQUENCE.md` (goal folder) also renamed GBToken → ReddmuleToken in its live deploy steps. Portal "GB Token" copy (customer portal App.tsx:2008, control panel App.tsx:2541) still awaits the next portal edit — cosmetic, not a deployment blocker.
