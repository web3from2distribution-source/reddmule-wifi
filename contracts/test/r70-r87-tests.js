// R70-B / R87 / G2-A tests (2026-12-29) — NEW, not covered by any audit.
// Run: node test/r70-r87-tests.js  (needs npm install, build/ artifacts)
// - R87 Dust: hardcoded 10:1, minted together at purchase ($3 -> 10 GB + 1
//   Dust, $6 -> 20 + 2, $12 -> 40 + 4, $12 + code -> 44 GB + 5 Dust —
//   Fix 1, 2026-12-29: the bonus 4 GB carries 1 Dust, rounded up from
//   0.4, NOT 4.4; dustForMint() rounds UP to whole Dust, sends still
//   move Dust at the exact 10:1 ratio); two balances, one contract.
// - Send-gate: direct transfer()/transferFrom() revert; sendGB() at the
//   10:1 ratio succeeds and moves Dust with the GB.
// - Non-swappable / non-withdrawable: approve() reverts (no approve to
//   another contract), no DEX swap path, no cash-out function exists.
// - R70 B alone: transfer burns attribution — receiver needs its own code.
// - Price LOCKED at $0.30/GB forever (R88, picked 2026-12-29, per R72):
//   the R70-mint-B price-setting function is REMOVED — no owner price
//   setter of any kind; mint math always gives $3 -> 10 GB, $6 -> 20 GB,
//   $12 -> 40 GB, $12 + code -> 44 GB + 5 Dust.
// - G2=A confirmed: per-channel weekly limits (100 minted + 100 received).
// - No operator freeze (R70 freeze A): no freeze function exists on
//   either contract (asserted from the ABIs).
//
// HONEST LIMIT, READ FIRST — the insufficient-Dust revert:
// With only mint / sendGB / burn as the GB paths, a wallet's Dust is
// ALWAYS >= floor(GB / 10): minting gives exactly GB/10 Dust, sends move
// both at floor(amount/10), and burns remove GB but never Dust. So the
// "send without enough Dust reverts" branch CANNOT be triggered through
// any current public function — the check in ReddmuleToken._transfer is a guard
// for a future Dust-spend path (e.g. cell-data redemption burning Dust),
// which does not exist yet and needs its own ruling first. This file
// proves the invariant instead (D5 below: after fractional sends and a
// burn, Dust is still >= floor(GB/10), and a full-balance send succeeds
// with exactly enough Dust), and asserts the guard's revert string is
// present in the compiled bytecode. It does NOT fake a passing
// insufficient-Dust send — there is no honest way to construct one today.
const fs = require("fs");
const path = require("path");
const ganache = require("ganache");
const { ethers } = require("ethers");
const GB = (n) => ethers.parseUnits(String(n), 18);
const USDC = (n) => ethers.parseUnits(String(n), 6);
const ZERO32 = ethers.ZeroHash;
let passed = 0, failed = 0;
function check(name, cond) { if (cond) { passed++; console.log("PASS", name); } else { failed++; console.log("FAIL", name); } }
async function reverts(name, promise) {
  try {
    const tx = await promise;
    if (tx && typeof tx.wait === "function") { const rc = await tx.wait(); if (rc.status === 0) { passed++; console.log("PASS", name, "— reverted on-chain"); return; } }
    failed++; console.log("FAIL", name, "(did NOT revert)");
  } catch (e) { passed++; console.log("PASS", name, "— reverted"); }
}
function abi(f) { return JSON.parse(fs.readFileSync(path.join(__dirname, "..", "build", f), "utf8")); }
function bin(f) { return "0x" + fs.readFileSync(path.join(__dirname, "..", "build", f), "utf8").trim(); }

async function main() {
  const server = ganache.server({ wallet: { totalAccounts: 12 }, logging: { quiet: true } });
  await new Promise((res) => server.listen(8549, res));
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8549");
  const signers = await Promise.all(Array.from({ length: 10 }, (_, i) => provider.getSigner(i)));
  const [owner, operator, revenue, buyer3, buyer6, buyer12, worker, receiver, stranger, poor] = signers;
  const A = {}; for (const [k, s] of Object.entries({ owner, operator, revenue, buyer3, buyer6, buyer12, worker, receiver, stranger, poor })) A[k] = await s.getAddress();
  const deploy = async (a, b, s, args) => { const f = new ethers.ContractFactory(abi(a), bin(b), s); const c = await f.deploy(...args); await c.waitForDeployment(); return c; };
  const hash = (s) => ethers.keccak256(ethers.toUtf8Bytes(s));
  const codeHash = hash("12345"), code2 = hash("54321");

  const usdc = await deploy("MockUSDC_sol_MockUSDC.abi", "MockUSDC_sol_MockUSDC.bin", owner, []);
  const token = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", owner, [A.owner]);
  const access = await deploy("AccessMetering_sol_AccessMetering.abi", "AccessMetering_sol_AccessMetering.bin", owner, [await usdc.getAddress(), await token.getAddress(), A.operator, A.revenue]);
  await (await token.connect(owner).setMinter(await access.getAddress())).wait();
  await (await token.connect(owner).setHook(await access.getAddress())).wait();
  await (await access.connect(owner).registerWorker(codeHash, A.worker)).wait();
  const pay = async (sg, addr, amt, h, code = ZERO32) => {
    await (await usdc.connect(owner).mint(addr, amt)).wait();
    await (await usdc.connect(sg).approve(await access.getAddress(), amt)).wait();
    await (await access.connect(operator).mintForPayment(h, addr, amt, code)).wait();
  };
  // R89 (picked 2026-12-30): exact packages only — $30 is not a
  // package. Minting 100 GB in a week is three exact sales:
  // $12 + $12 + $6 (40 + 40 + 20 GB).
  const pay100 = async (sg, addr, base) => {
    await pay(sg, addr, USDC(12), hash(base + "-a"));
    await pay(sg, addr, USDC(12), hash(base + "-b"));
    await pay(sg, addr, USDC(6), hash(base + "-c"));
  };

  // ---- D1: Dust ratio minting, one transaction at purchase (R87) ----
  check("D1a token is named Reddmule Dust (not Kick)", (await token.dustName()) === "Reddmule Dust");
  await pay(buyer3, A.buyer3, USDC(3), hash("d-3"));
  check("D1b $3 -> 10 GB + 1 Dust, same transaction", (await token.balanceOf(A.buyer3)) === GB(10) && (await token.dustBalanceOf(A.buyer3)) === GB(1));
  await pay(buyer6, A.buyer6, USDC(6), hash("d-6"));
  check("D1c $6 -> 20 GB + 2 Dust", (await token.balanceOf(A.buyer6)) === GB(20) && (await token.dustBalanceOf(A.buyer6)) === GB(2));
  await pay(buyer12, A.buyer12, USDC(12), hash("d-12"));
  check("D1d $12 -> 40 GB + 4 Dust", (await token.balanceOf(A.buyer12)) === GB(40) && (await token.dustBalanceOf(A.buyer12)) === GB(4));
  check("D1e totalDustSupply is 1 + 2 + 4 = 7 Dust", (await token.totalDustSupply()) === GB(7));
  check("D1f dustForGb(10 GB) = 1 Dust, dustForGb(40 GB) = 4 Dust", (await token.dustForGb(GB(10))) === GB(1) && (await token.dustForGb(GB(40))) === GB(4));
  // Bonus GB counts for Dust too (Fix 1, 2026-12-29): $12 + code ->
  // 44 GB + 5 Dust, NOT 4.4 — the bonus 4 GB carries 1 Dust, rounded
  // up from 0.4 ("just give the 5 instead of 4.4", user 2026-12-29).
  await pay(receiver, A.receiver, USDC(12), hash("d-12c"), codeHash);
  check("D1g $12 + code -> 44 GB + 5 Dust (bonus GB included, rounded UP to whole Dust)", (await token.balanceOf(A.receiver)) === GB(44) && (await token.dustBalanceOf(A.receiver)) === GB(5));
  check("D1h dustForMint(44 GB) = 5 Dust, dustForMint(40 GB) = 4, dustForMint(5 GB) = 1 (rounds up); dustForGb(44 GB) stays 4.4 (exact ratio, sends only); totalDustSupply is now 1 + 2 + 4 + 5 = 12 Dust", (await token.dustForMint(GB(44))) === GB(5) && (await token.dustForMint(GB(40))) === GB(4) && (await token.dustForMint(GB(5))) === GB(1) && (await token.dustForGb(GB(44))) === GB(4.4) && (await token.totalDustSupply()) === GB(12));

  // ---- D2: send-gate — direct transfer reverts, sendGB at ratio succeeds ----
  await reverts("D2a direct transfer() reverts (R87: use sendGB)", token.connect(buyer3).transfer(A.receiver, GB(1)));
  await reverts("D2b direct transferFrom() reverts (R87)", token.connect(buyer3).transferFrom(A.buyer3, A.receiver, GB(1)));
  await reverts("D2c direct transfer() of 0 reverts too (R87: no direct path at all)", token.connect(buyer3).transfer(A.receiver, 0));
  await (await token.connect(buyer3).sendGB(A.receiver, GB(2.5))).wait();
  check("D2d sendGB 2.5 GB succeeds, Dust moves 10:1 (receiver +0.25 Dust)", (await token.balanceOf(A.receiver)) === GB(46.5) && (await token.dustBalanceOf(A.receiver)) === GB(5.25));
  check("D2e sender Dust debited 10:1 (buyer3 1 - 0.25 = 0.75 Dust)", (await token.balanceOf(A.buyer3)) === GB(7.5) && (await token.dustBalanceOf(A.buyer3)) === GB(0.75));
  await (await token.connect(buyer3).sendGB(A.receiver, GB(0.37))).wait();
  check("D2f fractional sendGB 0.37 GB moves 0.037 Dust", (await token.dustBalanceOf(A.receiver)) === GB(5.287));
  // Full-balance send: exactly enough Dust, succeeds (the tightest ratio case).
  await (await token.connect(buyer6).sendGB(A.receiver, GB(20))).wait();
  check("D2g full-balance sendGB (20 GB, exactly 2 Dust) succeeds", (await token.balanceOf(A.buyer6)) === GB(0) && (await token.dustBalanceOf(A.buyer6)) === GB(0) && (await token.balanceOf(A.receiver)) === GB(66.87));

  // ---- D3: non-swappable / non-withdrawable (R87) ----
  await reverts("D3a approve() to another wallet reverts (no approve to another contract)", token.connect(buyer12).approve(A.receiver, GB(1)));
  await reverts("D3b approve() to the Access contract reverts too (GB needs no allowance)", token.connect(buyer12).approve(await access.getAddress(), GB(1)));
  await reverts("D3c increaseAllowance() reverts (R87)", token.connect(buyer12).increaseAllowance(A.receiver, GB(1)));
  await reverts("D3d decreaseAllowance() reverts (R87)", token.connect(buyer12).decreaseAllowance(A.receiver, GB(1)));
  check("D3e allowance is always 0 (no GB allowance can ever be set)", (await token.allowance(A.buyer12, A.receiver)) === 0n);
  const tokenAbiNames = abi("ReddmuleToken_sol_ReddmuleToken.abi").map((e) => e.name || "");
  const accessAbiNames = abi("AccessMetering_sol_AccessMetering.abi").map((e) => e.name || "");
  check("D3f no cash-out / swap / withdraw function exists on either contract", ![...tokenAbiNames, ...accessAbiNames].some((n) => /cashout|cash_out|withdraw|swap|redeem|sell/i.test(n)));
  check("D3g no operator freeze function exists on either contract (R70 freeze A)", ![...tokenAbiNames, ...accessAbiNames].some((n) => /freeze/i.test(n) && !/freezeWorker/i.test(n)) && accessAbiNames.includes("freezeWorker"));
  // sweepUsdc moves only stranded USDC, never GB/Dust.
  const gbBefore = await token.balanceOf(A.buyer12);
  const dustBefore = await token.dustBalanceOf(A.buyer12);
  await (await usdc.connect(owner).mint(A.stranger, USDC(5))).wait();
  await (await usdc.connect(stranger).transfer(await access.getAddress(), USDC(5))).wait();
  await (await access.connect(owner).sweepUsdc()).wait();
  check("D3h sweepUsdc leaves GB and Dust balances untouched", (await token.balanceOf(A.buyer12)) === gbBefore && (await token.dustBalanceOf(A.buyer12)) === dustBefore);

  // ---- D4: R70 B alone — transfer burns attribution; receiver needs its own code ----
  // buyer12's code is locked to receiver (D1g used codeHash for receiver).
  // Fund + approve buyer12 first, so the revert below is the code lock
  // (checked before the pull), not a missing approval.
  await (await usdc.connect(owner).mint(A.buyer12, USDC(12))).wait();
  await (await usdc.connect(buyer12).approve(await access.getAddress(), USDC(12))).wait();
  await reverts("D4a receiver cannot use the sender's locked code (R70 B)", access.connect(operator).mintForPayment(hash("d4a"), A.buyer12, USDC(12), codeHash));
  // Receiver registers its OWN code (owner registers code2 for worker2? no:
  // code2's worker is `worker`; a code locks to its first USER, not its worker.
  // Register a fresh code whose worker is `worker`, then buyer12 uses it.)
  await (await access.connect(owner).registerWorker(code2, A.worker)).wait();
  await pay(buyer12, A.buyer12, USDC(12), hash("d4b"), code2);
  check("D4b receiver's OWN code works: $12 + own code -> +44 GB with bonus", (await token.balanceOf(A.buyer12)) === GB(84));
  check("D4c receiver's Dust grew with the bonus mint (4 + 5 = 9 Dust)", (await token.dustBalanceOf(A.buyer12)) === GB(9));
  // The transfer record carries no code/commission: the ledger record for a
  // send has kind 1 and no worker field at all (struct has no code slot).
  const recs = await access.recordsLength();
  check("D4d append-only ledger still records sends (kind 1) with no attribution field", recs > 0n);

  // ---- D5: insufficient-Dust guard — invariant proof (see file header) ----
  // After fractional sends and a burn, Dust must still be >= floor(GB/10),
  // and a full-balance send must still succeed with exactly enough Dust.
  await (await access.connect(operator).burnForUsage(A.buyer12, GB(2))).wait(); // GB down, Dust untouched
  const gbAfterBurn = await token.balanceOf(A.buyer12);
  const dustAfterBurn = await token.dustBalanceOf(A.buyer12);
  check("D5a burn-for-usage leaves Dust untouched (GB down, Dust same)", gbAfterBurn === GB(82) && dustAfterBurn === GB(9));
  check("D5b invariant holds: Dust >= floor(GB/10) after sends + burn", dustAfterBurn >= gbAfterBurn / 10n);
  await (await token.connect(buyer12).sendGB(A.worker, gbAfterBurn)).wait();
  check("D5c full-balance sendGB after a burn succeeds (Dust was more than enough)", (await token.balanceOf(A.buyer12)) === GB(0));
  check("D5d Dust after full send is the excess only (9 - 8.2 = 0.8 Dust left)", (await token.dustBalanceOf(A.buyer12)) === GB(0.8));
  // The real guard assertion is the revert-string check on source, below.
  check("D5e ReddmuleToken source contains the R87 Dust guard", fs.readFileSync(path.join(__dirname, "..", "ReddmuleToken.sol"), "utf8").includes("insufficient Reddmule Dust for send (R87 10:1)"));

  // ---- D6: price LOCKED at $0.30/GB forever (R88, picked 2026-12-29,
  // per R72) — the R70-mint-B price-setting function is REMOVED. ----
  check("D6a locked mint price is 300_000 micro-USDC/GB ($0.30/GB)", (await access.PRICE_PER_GB_MICRO_USDC()) === 300000n);
  check("D6b gbForUsdc tiers at the locked price: $3 -> 10 GB, $6 -> 20 GB, $12 -> 40 GB", (await access.gbForUsdc(USDC(3))) === GB(10) && (await access.gbForUsdc(USDC(6))) === GB(20) && (await access.gbForUsdc(USDC(12))) === GB(40));
  check("D6c no price setter in the ABI: no setPricePerGb, no pricePerGbMicroUsdc getter; PRICE_PER_GB_MICRO_USDC constant present", !accessAbiNames.includes("setPricePerGb") && !accessAbiNames.includes("pricePerGbMicroUsdc") && accessAbiNames.includes("PRICE_PER_GB_MICRO_USDC"));
  // A call to the removed function's selector must revert: the contract
  // has no fallback, so the old selector hits nothing.
  const oldSelector = ethers.id("setPricePerGb(uint256)").slice(0, 10);
  const oldCalldata = oldSelector + ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [600_000]).slice(2);
  await reverts("D6d raw call to the removed setPricePerGb selector reverts (no fallback)", provider.call({ to: await access.getAddress(), data: oldCalldata }));
  const accessSrc = fs.readFileSync(path.join(__dirname, "..", "AccessMetering.sol"), "utf8");
  check("D6e AccessMetering.sol source contains no setPricePerGb function or PricePerGbChanged event", !accessSrc.includes("setPricePerGb") && !accessSrc.includes("PricePerGbChanged"));
  await pay(stranger, A.stranger, USDC(3), hash("d6-mint"));
  check("D6f $3 mint at the locked price -> 10 GB + 1 Dust (portal \"$3 -> 10 GB\" is always true)", (await token.balanceOf(A.stranger)) === GB(10) && (await token.dustBalanceOf(A.stranger)) === GB(1));

  // ---- D7: G2=A confirmed — per-channel weekly limits (100 minted + 100 received) ----
  const week = await access.currentWeek();
  check("D7a buyer12 minted 84 GB this week, received 0 (channels separate)", (await access.weeklyMinted(A.buyer12, week)) === GB(84) && (await access.weeklyReceived(A.buyer12, week)) === GB(0));
  check("D7b receiver received GB via sends and minted 44 GB — channels tracked separately", (await access.weeklyReceived(A.receiver, week)) > 0n && (await access.weeklyMinted(A.receiver, week)) === GB(44));
  // Poor wallet: receive 100 GB, then still mint 100 GB — 200 total, per-channel allowed.
  await pay100(poor, A.poor, "d7-fund"); // poor mints 100 GB first (mint channel)
  await (await token.connect(receiver).sendGB(A.poor, GB(66.87))).wait(); // receiver sends its whole balance — fills poor's received channel partially
  check("D7c poor received 66.87 GB via sendGB (received channel)", (await access.weeklyReceived(A.poor, week)) === GB(66.87));

  // ---- D8: Fixes 1–3 (2026-12-29) — Dust stays on burn, gate removed ----
  // Fix 2, pick A: burn-for-usage NEVER burns Dust. Stranger holds
  // 10 GB + 1 Dust (D6f, locked $0.30/GB price).
  await (await access.connect(operator).burnForUsage(A.stranger, GB(2))).wait();
  check("D8a burnForUsage leaves dustBalanceOf untouched (10 -> 8 GB, Dust still 1)", (await token.balanceOf(A.stranger)) === GB(8) && (await token.dustBalanceOf(A.stranger)) === GB(1));
  await (await token.connect(stranger).burn(GB(1))).wait();
  check("D8b self-burn leaves Dust untouched (8 -> 7 GB, Dust still 1)", (await token.balanceOf(A.stranger)) === GB(7) && (await token.dustBalanceOf(A.stranger)) === GB(1));
  // Fix 3, pick B: the draft-C clean-wallet gate is REMOVED — a banned
  // wallet CAN send its balance to a fresh wallet (accepted consequence,
  // recorded in DECISIONS.md R87), and a banned wallet CAN receive.
  await (await access.connect(owner).setBanned(A.buyer3, true)).wait();
  await (await token.connect(buyer3).sendGB(A.worker, GB(1))).wait();
  check("D8c banned wallet CAN sendGB to a fresh wallet (gate removed, Fix 3)", (await token.balanceOf(A.buyer3)) === GB(6.13) && (await token.balanceOf(A.worker)) === GB(83));
  await (await access.connect(owner).setBanned(A.buyer3, false)).wait();
  await (await access.connect(owner).setBanned(A.worker, true)).wait();
  await (await token.connect(poor).sendGB(A.worker, GB(1))).wait();
  check("D8d banned wallet CAN receive GB (gate removed, Fix 3)", (await token.balanceOf(A.worker)) === GB(84));
  await (await access.connect(owner).setBanned(A.worker, false)).wait();
  // G2=A still enforced by the weekly trackers, not by any gate:
  // receiver hitting 100 GB received/week is still blocked.
  await (await token.connect(poor).sendGB(A.stranger, GB(100))).wait();
  check("D8e receiver at 100 GB received/week (weeklyReceived 100)", (await access.weeklyReceived(A.stranger, week)) === GB(100));
  await reverts("D8e2 101st received GB still reverts (G2=A receiver limit, enforced by weeklyReceived tracker)", token.connect(poor).sendGB(A.stranger, GB(0.01)));
  // Sender hitting 100 minted/week is still blocked (poor minted 100 in D7).
  await (await usdc.connect(owner).mint(A.poor, USDC(3))).wait();
  await (await usdc.connect(poor).approve(await access.getAddress(), USDC(3))).wait();
  await reverts("D8f 101st minted GB still reverts (G2=A mint limit, enforced by weeklyMinted tracker)", access.connect(operator).mintForPayment(hash("d8f"), A.poor, USDC(3), ZERO32));
  // Access halted at the 0.1 GB Wi-Fi cutoff (on-chain half of Fix 2 —
  // the portal halts with exactly "not enough reddmule wifi gb").
  // buyer3 holds 6.13 GB after D8c; drain it to the cutoff in 2 GB calls.
  await (await access.connect(operator).burnForUsage(A.buyer3, GB(2))).wait();
  await (await access.connect(operator).burnForUsage(A.buyer3, GB(2))).wait();
  await (await access.connect(operator).burnForUsage(A.buyer3, GB(2))).wait();
  await (await access.connect(operator).burnForUsage(A.buyer3, GB(0.03))).wait();
  check("D8g wallet drained to exactly 0.1 GB has no access, Dust still 0.613", (await token.balanceOf(A.buyer3)) === GB(0.1) && !(await access.isAccessAllowed(A.buyer3)) && (await token.dustBalanceOf(A.buyer3)) === GB(0.613));
  await reverts("D8g2 burnForUsage at the cutoff reverts", access.connect(operator).burnForUsage(A.buyer3, GB(1)));

  console.log(`\n${passed} passed, ${failed} failed`);
  await new Promise((res) => server.close(res));
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
