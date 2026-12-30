// INDEPENDENT AUDIT — adversarial tests, UPDATED FOR THE FIXED CONTRACTS.
// Run: node test/audit-adversarial.js  (needs npm install, build/ artifacts)
// These tests assert the FIXED behaviour: every exploit from the 2026-12-29
// audit (F1–F4, F5–F7, F9, F13) must now FAIL, and the legitimate flows
// (including sequential sales with no top-ups) must succeed.
// A "PASS" means the fixed behaviour was confirmed.
const fs = require("fs");
const path = require("path");
const ganache = require("ganache");
const { ethers } = require("ethers");
const GB = (n) => ethers.parseUnits(String(n), 18);
const USDC = (n) => ethers.parseUnits(String(n), 6);
const ZERO32 = ethers.ZeroHash;
let passed = 0, failed = 0, notes = [];
function check(name, cond, note) { if (cond) { passed++; console.log("PASS", name); } else { failed++; console.log("FAIL", name); } if (note) notes.push(name + ": " + note); }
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
  await new Promise((res) => server.listen(8546, res));
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8546");
  const signers = await Promise.all(Array.from({ length: 11 }, (_, i) => provider.getSigner(i)));
  const [owner, operator, revenue, buyer, friend, worker, attacker, victim, worker2, stranger, f6] = signers;
  const A = {}; for (const [k, s] of Object.entries({ owner, operator, revenue, buyer, friend, worker, attacker, victim, worker2, stranger, f6 })) A[k] = await s.getAddress();
  const deploy = async (a, b, s, args) => { const f = new ethers.ContractFactory(abi(a), bin(b), s); const c = await f.deploy(...args); await c.waitForDeployment(); return c; };
  const hash = (s) => ethers.keccak256(ethers.toUtf8Bytes(s));
  const codeHash = hash("12345"), code2 = hash("99999");

  const usdc = await deploy("MockUSDC_sol_MockUSDC.abi", "MockUSDC_sol_MockUSDC.bin", owner, []);
  const token = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", owner, [A.owner]);
  const access = await deploy("AccessMetering_sol_AccessMetering.abi", "AccessMetering_sol_AccessMetering.bin", owner, [await usdc.getAddress(), await token.getAddress(), A.operator, A.revenue]);
  // Pull-model payment: buyer holds USDC and approves Access, operator mints.
  const pay = async (buyerSigner, buyerAddr, amt, h, code = ZERO32, acc = access, u = usdc) => {
    await (await u.connect(owner).mint(buyerAddr, amt)).wait();
    await (await u.connect(buyerSigner).approve(await acc.getAddress(), amt)).wait();
    await (await acc.connect(operator).mintForPayment(h, buyerAddr, amt, code)).wait();
  };
  const mintPay = async (h, buyerAddr, amt, code = ZERO32, op = operator) => access.connect(op).mintForPayment(h, buyerAddr, amt, code);
  // R89 (picked 2026-12-30): exact packages only — $30 is not a
  // package. Minting 100 GB in a week is three exact sales:
  // $12 + $12 + $6 (40 + 40 + 20 GB).
  const pay100 = async (sg, addr, base) => {
    await pay(sg, addr, USDC(12), hash(base + "-a"));
    await pay(sg, addr, USDC(12), hash(base + "-b"));
    await pay(sg, addr, USDC(6), hash(base + "-c"));
  };

  // A1: owner is NOT the minter before wiring — owner mint reverts (F3)
  await reverts("A1 owner mint BEFORE wiring reverts (minter starts at address(0), F3)", token.connect(owner).mint(A.attacker, GB(1000), hash("a1")));
  check("A1b minter is address(0) before wiring", (await token.minter()) === ethers.ZeroAddress);
  // wire it (one-time)
  await (await token.connect(owner).setMinter(await access.getAddress())).wait();
  await (await token.connect(owner).setHook(await access.getAddress())).wait();
  await reverts("A1c after wiring, owner direct mint reverts", token.connect(owner).mint(A.attacker, GB(1), hash("a1b")));

  // A2: owner cannot rotate minter back to self (one-time wiring, F3)
  await reverts("A2 owner rotating minter->self reverts (one-time wiring, F3)", token.connect(owner).setMinter(A.owner));
  // A3: owner cannot rotate minter to attacker; attacker cannot mint/burnFrom
  await reverts("A3 owner rotating minter->attacker reverts (F3)", token.connect(owner).setMinter(A.attacker));
  await reverts("A3b attacker mint reverts (not minter)", token.connect(attacker).mint(A.attacker, GB(5), hash("a3")));
  await reverts("A3c attacker burnFrom reverts (not minter, no cutoff bypass)", token.connect(attacker).burnFrom(A.buyer, GB(5)));

  // A4: operator USDC recycling — revenue = operator in a 2nd deployment.
  // Pull model: each mint pulls $12 from the operator and splits $12 back
  // to revenue=operator. Both sequential mints must now SUCCEED (F1 fixed).
  const usdc2 = await deploy("MockUSDC_sol_MockUSDC.abi", "MockUSDC_sol_MockUSDC.bin", owner, []);
  const token2 = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", owner, [A.owner]);
  const access2 = await deploy("AccessMetering_sol_AccessMetering.abi", "AccessMetering_sol_AccessMetering.bin", owner, [await usdc2.getAddress(), await token2.getAddress(), A.operator, A.operator]); // revenue = operator
  await (await token2.connect(owner).setMinter(await access2.getAddress())).wait();
  await (await token2.connect(owner).setHook(await access2.getAddress())).wait();
  await pay(operator, A.operator, USDC(12), hash("recycle-1"), ZERO32, access2, usdc2);
  check("A4 recycling: operator mints 40GB, $12 returns to revenue=operator (net $0)", (await token2.balanceOf(A.operator)) === GB(40) && (await usdc2.balanceOf(A.operator)) === USDC(12));
  await pay(operator, A.operator, USDC(12), hash("recycle-2"), ZERO32, access2, usdc2);
  // Note: pay() minted a fresh $12 to the operator before the 2nd mint, so
  // the operator holds $12 (returned by sale 1) + $12 (fresh) - $12 (pulled)
  // + $12 (split back) = $24, with 80 GB minted across the two sales.
  check("A4b same $12 recycled a 2nd time SUCCEEDS (F1 fixed — sequential sales work)", (await token2.balanceOf(A.operator)) === GB(80) && (await usdc2.balanceOf(A.operator)) === USDC(24));

  // A5: operator cannot mint a buyer-paid $12 to an attacker — the pull
  // would come from the attacker, who never approved/funded it (F2)
  await (await usdc.connect(owner).mint(A.buyer, USDC(12))).wait();
  await (await usdc.connect(buyer).approve(await access.getAddress(), USDC(12))).wait();
  await reverts("A5 operator minting buyer-approved $12 to ATTACKER reverts (pull is from attacker, F2)", mintPay(hash("pay-steal"), A.attacker, USDC(12)));
  check("A5b attacker got 0 GB, buyer kept their USDC approval", (await token.balanceOf(A.attacker)) === GB(0));
  // the buyer's own mint with that approval now succeeds
  await (await mintPay(hash("pay-real"), A.buyer, USDC(12))).wait();
  check("A5c buyer minting to themselves with the same approval succeeds", (await token.balanceOf(A.buyer)) === GB(40));

  // A6: invented hash with no buyer funds/approval reverts (F2)
  await reverts("A6 invented hash (never a real tx) reverts — no USDC pulled (F2)", mintPay(ethers.keccak256(ethers.toUtf8Bytes("invented-" + Date.now())), A.friend, USDC(3)));

  // A7/A8: under/over payment, decimals — R89 (picked 2026-12-30):
  // exact packages only. $2.99, $3.01 and every other non-exact
  // amount revert and credit $0 (the old $3.01 -> 10.0333 GB
  // proportional mint is gone, as is the R59 tier fallback).
  await reverts("A7 $2.99 underpayment reverts (R89: not an exact package)", mintPay(hash("u1"), A.buyer, USDC(2.99)));
  await reverts("A8 $3.01 overpayment reverts (R89: exact $3/$6/$12 only, no proportional mint)", mintPay(hash("u2"), A.buyer, USDC(3.01)));
  check("A8b buyer still holds exactly 40 GB after both rejected payments", (await token.balanceOf(A.buyer)) === GB(40));

  // A9: weekly-limit bonus bypass CLOSED — $30+code = 110GB must revert (F6).
  // R89: $30 is not an exact package, so the old one-call test is now
  // three exact sales on a fresh wallet (f6) with a fresh code (code2):
  // $12 + $12 = 80 GB, then $6+code = 22 GB -> 102 GB reverts (bonus
  // counts toward the limit), while $6 no-code = 20 GB -> exactly 100 GB
  // succeeds. (The old test also reverted on the code lock — codeHash
  // was already locked to the buyer — so it never actually proved F6;
  // this version does: code2 is fresh and unlocked here.)
  await (await access.connect(owner).registerWorker(codeHash, A.worker)).wait();
  await (await access.connect(owner).registerWorker(code2, A.worker)).wait();
  await pay(f6, A.f6, USDC(12), hash("bonus-week-1"));
  await pay(f6, A.f6, USDC(12), hash("bonus-week-2"));
  check("A9a f6 minted 80 GB in two $12 sales", (await token.balanceOf(A.f6)) === GB(80));
  await (await usdc.connect(owner).mint(A.f6, USDC(6))).wait();
  await (await usdc.connect(f6).approve(await access.getAddress(), USDC(6))).wait();
  await reverts("A9 $6+code (22 GB) reverts: 80 + 22 = 102 GB over the weekly limit incl. bonus (F6)", mintPay(hash("bonus-week-3"), A.f6, USDC(6), code2));
  check("A9b f6 still holds 80 GB after the rejected mint", (await token.balanceOf(A.f6)) === GB(80));
  await pay(f6, A.f6, USDC(6), hash("bonus-week-4"));
  check("A9c $6 no-code lands f6 at exactly the 100 GB/week limit (F6: bonus counts)", (await token.balanceOf(A.f6)) === GB(100));

  // A10: Sybil — fresh wallet mints its own 100GB/week (accepted risk, F18 — no identity by design R42)
  await pay100(stranger, A.stranger, "sybil-1");
  check("A10 Sybil: fresh wallet mints 100GB in same week (per-wallet limit only, accepted R42)", (await token.balanceOf(A.stranger)) === GB(100));

  // A11: banned wallet — CAN transfer out and CAN receive (Fix 3,
  // 2026-12-29: draft-C clean-wallet gate REMOVED, R70 B alone), and
  // CAN self-burn and burnForUsage works (F5, no freeze)
  await pay(friend, A.friend, USDC(3), hash("ban-fund"));
  await (await access.connect(owner).setBanned(A.friend, true)).wait();
  await (await token.connect(friend).sendGB(A.buyer, GB(1))).wait();
  check("A11a banned wallet CAN transfer out (gate removed, Fix 3 — accepted consequence of pick B)", (await token.balanceOf(A.friend)) === GB(9));
  await (await token.connect(friend).burn(GB(1))).wait();
  check("A11b banned wallet CAN burn its OWN tokens (F5 — balance not frozen)", (await token.balanceOf(A.friend)) === GB(8));
  await (await access.connect(operator).burnForUsage(A.friend, GB(1))).wait();
  check("A11c burnForUsage works on banned wallet (F5)", (await token.balanceOf(A.friend)) === GB(7));
  check("A11d banned wallet has no access while banned", !(await access.isAccessAllowed(A.friend)));
  await (await access.connect(owner).setBanned(A.friend, false)).wait();

  // A12: operator cannot drain a wallet in one call (F4 caps: 2 GB/call)
  await reverts("A12 burnForUsage of 1000GB in one call reverts (2 GB/call cap, F4)", access.connect(operator).burnForUsage(A.stranger, GB(1000)));
  await (await access.connect(operator).burnForUsage(A.stranger, GB(2))).wait();
  check("A12b a 2 GB burn works (at the cap)", (await token.balanceOf(A.stranger)) === GB(98));

  // A13: frozen code — locked wallet still works (F7/R62), new wallet blocked
  await pay(victim, A.victim, USDC(12), hash("lock-1"), codeHash); // locks code to victim
  await (await access.connect(owner).freezeWorker(codeHash, true)).wait();
  await pay(victim, A.victim, USDC(3), hash("frozen-1"), codeHash);
  check("A13 frozen code still works for the LOCKED wallet (F7)", (await token.balanceOf(A.victim)) === GB(44 + 11));
  await reverts("A13b frozen code blocks a NEW wallet", mintPay(hash("frozen-2"), A.worker2, USDC(3), codeHash));
  await (await access.connect(owner).freezeWorker(codeHash, false)).wait();

  // A14 (R87, 2026-12-29): direct ERC-20 transfer() is DISABLED —
  // sends go only through sendGB(). A zero sendGB is the standard
  // no-op (F13). Direct transfer(0) and transferFrom(0) REVERT.
  await reverts("A14 direct transfer(0) reverts (R87: direct transfer disabled)", token.connect(buyer).transfer(A.friend, 0));
  await reverts("A14b direct transferFrom(0) reverts (R87: direct transfer disabled)", token.connect(buyer).transferFrom(A.buyer, A.friend, 0));
  await (await token.connect(buyer).sendGB(A.friend, 0)).wait();
  check("A14c sendGB(0) succeeds (standard no-op, F13)", true);

  // A15 (R87, 2026-12-29): GB is NOT approvable / NOT swappable.
  // approve() reverts, so no DEX / wrapper / other contract can ever
  // be approved to spend GB, and transferFrom() reverts. Allowance stays 0.
  await reverts("A15 approve() reverts (R87: no approve to another contract, not swappable)", token.connect(buyer).approve(A.friend, ethers.MaxUint256));
  await reverts("A15b transferFrom() reverts (R87: direct transfer disabled)", token.connect(friend).transferFrom(A.buyer, A.friend, GB(1)));
  check("A15c allowance stays 0 — no GB allowance can ever be set (R87)", (await token.allowance(A.buyer, A.friend)) === 0n);

  // A16: griefing CLOSED — unsolicited transfer does not fill mint limit (F9)
  await (await token.connect(stranger).sendGB(A.worker2, GB(98))).wait();
  check("A16 victim received 98GB unsolicited", (await token.balanceOf(A.worker2)) === GB(98));
  await pay(worker2, A.worker2, USDC(3), hash("grief-1"));
  check("A16b victim who received GB unsolicited CAN still mint $3 (F9 fixed)", (await token.balanceOf(A.worker2)) === GB(108));
  // G2 (FIXES-2, 2026-12-29): weeklyReceived is transfers-in ONLY now —
  // the victim's $3 mint (10 GB) does NOT add to it, so it is 98 GB, not 108.
  check("A16c victim weeklyMinted is 10GB, weeklyReceived is 98GB transfers-in only (G2 per-channel)", (await access.weeklyMinted(A.worker2, await access.currentWeek())) === GB(10) && (await access.weeklyReceived(A.worker2, await access.currentWeek())) === GB(98));

  // A17: transfer does not carry code attribution (R70 B) — receiver cannot use sender's code
  await reverts("A17 receiver cannot use sender's locked code", mintPay(hash("code-2"), A.worker2, USDC(12), codeHash));

  // A18: owner can rotate operator/revenue at will (accepted owner-admin power, F11 open — single-EOA owner, no multisig/timelock yet)
  await (await access.connect(owner).setRevenueWallet(A.attacker)).wait();
  await pay(buyer, A.buyer, USDC(3), hash("rev-1"));
  check("A18 owner rotates revenue wallet, next sale's $3 goes to attacker (accepted admin power, F11 open)", (await usdc.balanceOf(A.attacker)) === USDC(3));
  await (await access.connect(owner).setRevenueWallet(A.revenue)).wait();

  // A19: burnForUsage on a wallet at exactly cutoff reverts; access at exactly 0.1 is false
  // drain victim (55 GB) to the cutoff in 2 GB calls, then check
  for (let i = 0; i < 30; i++) { const bal = await token.balanceOf(A.victim); if (bal <= GB(0.1)) break; await (await access.connect(operator).burnForUsage(A.victim, GB(2))).wait(); }
  check("A19 access false at exactly 0.1GB", !(await access.isAccessAllowed(A.victim)) && (await token.balanceOf(A.victim)) === GB(0.1));
  await reverts("A19b burnForUsage at cutoff reverts", access.connect(operator).burnForUsage(A.victim, GB(1)));

  // A20: no pause — still open (F12), documented, no test
  console.log("A20 note: no pause() exists (F12 OPEN) — emergency stop is still banning wallets one-by-one");

  // A21: sequential sales, exact payments, no top-ups — the F1 proof, three buyers in a row
  // NOTE (R87, Fix 3): friend is 7 GB here, not 8 — A11 now moves 1 GB
  // out of the banned friend (gate removed) before the burns.
  await pay(attacker, A.attacker, USDC(3), hash("seq-a21-1"));
  await pay(worker2, A.worker2, USDC(3), hash("seq-a21-2"));
  await pay(friend, A.friend, USDC(12), hash("seq-a21-3"), code2 === ZERO32 ? ZERO32 : ZERO32);
  check("A21 sequential sales $3/$3/$12 all succeed with no top-ups (F1 fixed)", (await token.balanceOf(A.attacker)) === GB(10) && (await token.balanceOf(A.worker2)) === GB(108 + 10) && (await token.balanceOf(A.friend)) === GB(7 + 40));

  // A22: one-time wiring rejects an EOA minter/hook (F10) — fresh unwired token
  const token3 = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", owner, [A.owner]);
  await reverts("A22 setMinter to an EOA reverts (F10, code-length check)", token3.connect(owner).setMinter(A.owner));
  await reverts("A22b setHook to an EOA reverts (F10)", token3.connect(owner).setHook(A.owner));
  check("A22c unwired token minter is still address(0)", (await token3.minter()) === ethers.ZeroAddress);

  console.log(`\n${passed} passed, ${failed} failed`);
  await new Promise((res) => server.close(res));
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
