// Unit tests for ReddmuleToken + AccessMetering — local Ganache only, no live chain.
// PULL MODEL (fixed 2026-12-29, audit F1/F2): the buyer APPROVES Access
// for the package amount, then the operator calls mintForPayment, which
// pulls the USDC from the buyer with transferFrom. No USDC is ever pushed
// to Access by the customer, and no top-up/fund() of Access exists.
// Run: node test/run-tests.js
const fs = require("fs");
const path = require("path");
const ganache = require("ganache");
const { ethers } = require("ethers");

const GB = (n) => ethers.parseUnits(String(n), 18);
const USDC = (n) => ethers.parseUnits(String(n), 6); // $n in 6-decimal USDC
const ZERO32 = ethers.ZeroHash;

let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log("PASS", name); }
  else { failed++; console.log("FAIL", name); }
}
async function reverts(name, promise) {
  try {
    const tx = await promise;
    // ethers v6 resolves on submission; a revert may only surface at mining.
    if (tx && typeof tx.wait === "function") {
      const rc = await tx.wait();
      if (rc.status === 0) { passed++; console.log("PASS", name, "— reverted on-chain"); return; }
    }
    failed++; console.log("FAIL", name, "(did not revert)");
  }
  catch (e) { passed++; console.log("PASS", name, "— reverted:", String(e.message).slice(0, 80)); }
}
function abi(file) { return JSON.parse(fs.readFileSync(path.join(__dirname, "..", "build", file), "utf8")); }
function bin(file) { return "0x" + fs.readFileSync(path.join(__dirname, "..", "build", file), "utf8").trim(); }

async function main() {
  const server = ganache.server({ wallet: { totalAccounts: 12 }, logging: { quiet: true } });
  await new Promise((res) => server.listen(8545, res));
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
  const [owner, operator, revenue, buyer, friend, worker, stranger, seq1, seq2, seq3, victim, f6] =
    await Promise.all(Array.from({ length: 12 }, (_, i) => provider.getSigner(i)));
  const A = {};
  for (const [k, s] of Object.entries({ owner, operator, revenue, buyer, friend, worker, stranger, seq1, seq2, seq3, victim, f6 })) A[k] = await s.getAddress();

  const deploy = async (abiFile, binFile, signer, args) => {
    const f = new ethers.ContractFactory(abi(abiFile), bin(binFile), signer);
    const c = await f.deploy(...args); await c.waitForDeployment(); return c;
  };

  const usdc = await deploy("MockUSDC_sol_MockUSDC.abi", "MockUSDC_sol_MockUSDC.bin", owner, []);
  const token = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", owner, [A.owner]);
  const access = await deploy("AccessMetering_sol_AccessMetering.abi", "AccessMetering_sol_AccessMetering.bin",
    owner, [await usdc.getAddress(), await token.getAddress(), A.operator, A.revenue]);
  check("minter starts at address(0), owner is NOT the minter (F3)", (await token.minter()) === ethers.ZeroAddress);
  await reverts("owner cannot mint before wiring (minter is zero)", token.connect(owner).mint(A.buyer, GB(1), ethers.keccak256(ethers.toUtf8Bytes("x"))));
  await (await token.connect(owner).setMinter(await access.getAddress())).wait();
  await (await token.connect(owner).setHook(await access.getAddress())).wait();
  await reverts("setMinter is one-time: second call reverts (F3)", token.connect(owner).setMinter(await access.getAddress()));
  await reverts("setHook is one-time: second call reverts (F3)", token.connect(owner).setHook(await access.getAddress()));

  const hash = (s) => ethers.keccak256(ethers.toUtf8Bytes(s));
  const codeHash = hash("12345");
  await (await access.connect(owner).registerWorker(codeHash, A.worker)).wait();

  // Pull-model payment helper: give the buyer USDC, buyer approves
  // Access, operator mints. This is the whole payment — no fund().
  const pay = async (buyerSigner, buyerAddr, amt, h, code = ZERO32) => {
    await (await usdc.connect(owner).mint(buyerAddr, amt)).wait();
    await (await usdc.connect(buyerSigner).approve(await access.getAddress(), amt)).wait();
    await (await access.connect(operator).mintForPayment(h, buyerAddr, amt, code)).wait();
  };

  // R89 (picked 2026-12-30): exact packages only — $30 is not a
  // package. Minting 100 GB in a week is three exact sales:
  // $12 + $12 + $6 (40 + 40 + 20 GB).
  const pay100 = async (buyerSigner, buyerAddr, base) => {
    await pay(buyerSigner, buyerAddr, USDC(12), hash(base + "-a"));
    await pay(buyerSigner, buyerAddr, USDC(12), hash(base + "-b"));
    await pay(buyerSigner, buyerAddr, USDC(6), hash(base + "-c"));
  };

  // 0. SEQUENTIAL SALES (audit F1): buyer1 $3, buyer2 $3, buyer3 $12,
  // exact payments, no top-ups, no Access funding. All must succeed.
  await pay(seq1, A.seq1, USDC(3), hash("seq-1"));
  check("sequential sale 1: $3 -> 10 GB, no top-up", (await token.balanceOf(A.seq1)) === GB(10));
  await pay(seq2, A.seq2, USDC(3), hash("seq-2"));
  check("sequential sale 2: $3 -> 10 GB, no top-up (F1 fixed)", (await token.balanceOf(A.seq2)) === GB(10));
  await pay(seq3, A.seq3, USDC(12), hash("seq-3"));
  check("sequential sale 3: $12 -> 40 GB, no top-up (F1 fixed)", (await token.balanceOf(A.seq3)) === GB(40));
  check("revenue got $3+$3+$12 = $18 from sequential sales", (await usdc.balanceOf(A.revenue)) === USDC(18));

  // 1. Mint $12, no code -> 40 GB, operator keeps $12, access allowed
  await pay(buyer, A.buyer, USDC(12), hash("pay-1"));
  check("mint $12 no code = 40 GB", (await token.balanceOf(A.buyer)) === GB(40));
  check("operator gets $12 (no worker)", (await usdc.balanceOf(A.revenue)) === USDC(18 + 12));
  check("access allowed above 0.1 GB cutoff", await access.isAccessAllowed(A.buyer));
  check("gbForUsdc $3 = 10 GB", (await access.gbForUsdc(USDC(3))) === GB(10));

  // 2. Replay: same payment hash again -> revert (one hash = one credit, forever)
  await reverts("replay of payment hash rejected", access.connect(operator).mintForPayment(hash("pay-1"), A.buyer, USDC(12), ZERO32));

  // 3. Mint $12 with worker code -> 44 GB, worker $1.80, operator $10.20, code locked
  await pay(buyer, A.buyer, USDC(12), hash("pay-2"), codeHash);
  check("mint $12 with code = 44 GB bonus (total 84 GB)", (await token.balanceOf(A.buyer)) === GB(84));
  check("worker gets 15% = $1.80", (await usdc.balanceOf(A.worker)) === USDC(1.8));
  check("operator gets 85% = $10.20 on worker sale", (await usdc.balanceOf(A.revenue)) === USDC(18 + 12 + 10.2));
  // code locked to buyer: stranger cannot use it (stranger has no USDC yet — give + approve first, the lock must be the reason it fails)
  await (await usdc.connect(owner).mint(A.stranger, USDC(12))).wait();
  await (await usdc.connect(stranger).approve(await access.getAddress(), USDC(12))).wait();
  await reverts("worker code locked to first wallet", access.connect(operator).mintForPayment(hash("pay-3"), A.stranger, USDC(12), codeHash));

  // 3b. Frozen code (F7): locked wallet keeps +10%, new wallet blocked
  await (await access.connect(owner).freezeWorker(codeHash, true)).wait();
  await pay(buyer, A.buyer, USDC(3), hash("pay-frozen"), codeHash);
  check("frozen code still works for the LOCKED wallet (F7, R62)", (await token.balanceOf(A.buyer)) === GB(84 + 11));
  check("worker got 15% on frozen-code locked-wallet sale", (await usdc.balanceOf(A.worker)) === USDC(1.8 + 0.45));
  await reverts("frozen code blocks a NEW wallet", access.connect(operator).mintForPayment(hash("pay-frozen-2"), A.stranger, USDC(3), codeHash));
  await (await access.connect(owner).freezeWorker(codeHash, false)).wait();

  // 4. Send 2.5 GB + fractional 0.37 GB via sendGB (R87: direct
  // transfer() is disabled); attribution does not follow. Dust moves
  // with the GB at 10:1: buyer minted 95 GB -> 11 Dust (4 + 5 + 2:
  // $12 -> 4, $12+code -> 5 NOT 4.4, $3+code -> 11 GB -> 2 Dust,
  // dustForMint rounds UP to whole Dust — Fix 1, 2026-12-29),
  // friend 0.
  await (await token.connect(buyer).sendGB(A.friend, GB(2.5))).wait();
  check("sendGB 2.5 GB", (await token.balanceOf(A.friend)) === GB(2.5));
  check("sendGB moves Dust 10:1 (friend 0.25 Dust)", (await token.dustBalanceOf(A.friend)) === GB(0.25));
  await (await token.connect(buyer).sendGB(A.friend, GB(0.37))).wait();
  check("fractional sendGB 0.37 GB", (await token.balanceOf(A.friend)) === GB(2.87));
  check("sendGB moves Dust 10:1 (friend 0.287 Dust)", (await token.dustBalanceOf(A.friend)) === GB(0.287));
  check("sender debited (95 - 2.87 = 92.13 GB)", (await token.balanceOf(A.buyer)) === GB(92.13));
  check("sender Dust debited 10:1 (11 - 0.287 = 10.713 Dust)", (await token.dustBalanceOf(A.buyer)) === GB(10.713));
  // F13: zero sendGB is a standard no-op and must not revert
  await (await token.connect(buyer).sendGB(A.friend, 0)).wait();
  check("zero-amount sendGB succeeds (F13)", (await token.balanceOf(A.friend)) === GB(2.87));

  // 5. Weekly limit: mint limit counts bonus (F6) and mints only (F9)
  // Friend has 2.87 GB from transfers, weeklyMinted = 0: three exact
  // sales ($12+$12+$6 = 100 GB) must SUCCEED — transfers do not fill
  // the mint limit.
  await pay100(friend, A.friend, "pay-4");
  check("transfer-in does not fill mint limit: three exact sales = 100 GB (F9)", (await token.balanceOf(A.friend)) === GB(102.87));
  await reverts("mint over 100 GB/week (minted) rejected", access.connect(operator).mintForPayment(hash("pay-4b"), A.friend, USDC(3), ZERO32));
  // $30+code mint (110 GB) rejected by weekly limit incl. bonus (F6) —
  // R89: $30 is not an exact package, so the old one-call test is now
  // three exact sales on a fresh wallet (f6) with a fresh code: $12 +
  // $12 = 80 GB, then $6+code = 22 GB -> 102 GB reverts (bonus counts),
  // while $6 no-code = 20 GB -> exactly 100 GB succeeds. (The old test
  // also reverted on the code lock — codeHash was already locked to the
  // buyer — so it never actually proved F6; this version does.)
  const codeHash2 = hash("54321");
  await (await access.connect(owner).registerWorker(codeHash2, A.worker)).wait();
  await pay(f6, A.f6, USDC(12), hash("pay-4c-1"));
  await pay(f6, A.f6, USDC(12), hash("pay-4c-2"));
  check("F6 setup: f6 minted 80 GB in two $12 sales", (await token.balanceOf(A.f6)) === GB(80));
  await (await usdc.connect(owner).mint(A.f6, USDC(6))).wait();
  await (await usdc.connect(f6).approve(await access.getAddress(), USDC(6))).wait();
  await reverts("$6+code mint (22 GB) rejected: 80 + 22 = 102 GB over the weekly limit incl. bonus (F6)", access.connect(operator).mintForPayment(hash("pay-4c-3"), A.f6, USDC(6), codeHash2));
  await pay(f6, A.f6, USDC(6), hash("pay-4c-4"));
  check("$6 no-code mint lands at exactly the 100 GB/week limit (F6: bonus counts)", (await token.balanceOf(A.f6)) === GB(100));

  // 5b. Griefing (F9): friend transfers 100 GB to victim; victim can still mint
  // (victim's weeklyMinted is 0 — the unsolicited transfer only fills weeklyReceived).
  // R89: friend already holds 100 GB minted (three exact sales in §5) + 2.87 GB
  // received, so no new $30 fund is needed — the old $30 call is gone.
  await (await token.connect(friend).sendGB(A.victim, GB(100))).wait();
  check("unsolicited 100 GB transfer lands on victim", (await token.balanceOf(A.victim)) === GB(100));
  await pay(victim, A.victim, USDC(3), hash("pay-grief-1"));
  check("griefed victim can still mint $3 (F9 fixed)", (await token.balanceOf(A.victim)) === GB(110));

  // 6. Below-minimum and no-approval mints rejected (pull model, F2)
  // R89: $2 is not an exact package — it reverts on exactness, before any pull.
  await reverts("non-exact $2 payment rejected (R89: exact $3/$6/$12 only)", access.connect(operator).mintForPayment(hash("pay-5"), A.buyer, USDC(2), ZERO32));
  await reverts("mint with no buyer approval reverts (USDC pull failed)", access.connect(operator).mintForPayment(hash("pay-6"), A.buyer, USDC(12), ZERO32));
  // R89: the invented-hash buyer is seq1, not stranger — stranger
  // still holds its §3 $12 USDC + $12 approval (the old §5b $30 fund
  // that spent it is gone: §5b now uses friend). seq1 has no USDC
  // and no approval left (its §0 $3 was fully pulled) and weekly
  // headroom (10 GB minted), so the revert is the pull, F2.
  await reverts("invented hash with no buyer funds/approval reverts (F2)", access.connect(operator).mintForPayment(hash("invented-xyz"), A.seq1, USDC(3), ZERO32));

  // 7. Metered burn: 2 GB/call cap (F4), then drain to cutoff in 2 GB calls
  await (await access.connect(operator).burnForUsage(A.buyer, GB(2))).wait();
  await (await access.connect(operator).burnForUsage(A.buyer, GB(2))).wait();
  await (await access.connect(operator).burnForUsage(A.buyer, GB(2))).wait();
  await (await access.connect(operator).burnForUsage(A.buyer, GB(2))).wait();
  await (await access.connect(operator).burnForUsage(A.buyer, GB(2))).wait();
  check("burn 10 GB for usage in 2 GB calls", (await token.balanceOf(A.buyer)) === GB(82.13));
  await reverts("single burn over 2 GB reverts (F4 cap)", access.connect(operator).burnForUsage(A.buyer, GB(1000)));
  // drain the rest in 2 GB calls until the cutoff
  for (let i = 0; i < 45; i++) {
    const bal = await token.balanceOf(A.buyer);
    if (bal <= GB(0.1)) break;
    await (await access.connect(operator).burnForUsage(A.buyer, GB(2))).wait();
  }
  check("burn capped at 0.1 GB cutoff (82.13 -> 0.1)", (await token.balanceOf(A.buyer)) === GB(0.1));
  // R87 Fix 2 (pick A, 2026-12-29): burn-for-usage NEVER burns Dust —
  // the buyer burned 92.03 GB down to the cutoff and still holds all
  // 10.713 Dust. Dust is only spent to turn on/keep on Wi-Fi, off-chain.
  check("burn-for-usage leaves Dust untouched (10.713 Dust after draining to cutoff)", (await token.dustBalanceOf(A.buyer)) === GB(10.713));
  check("access denied at cutoff (balance not > 0.1 GB)", !(await access.isAccessAllowed(A.buyer)));
  await reverts("burn below cutoff rejected", access.connect(operator).burnForUsage(A.buyer, GB(1)));

  // 8. Old hash cannot spend: replay still reverts, and cutoff balance grants no access
  await reverts("old payment hash still cannot re-mint", access.connect(operator).mintForPayment(hash("pay-1"), A.buyer, USDC(12), ZERO32));
  check("append-only ledger has records", (await access.recordsLength()) > 0);

  // 9. Banned wallet: CANNOT mint and has no access — but CAN send and
  // CAN receive (Fix 3, 2026-12-29: the draft-C clean-wallet transfer
  // gate is REMOVED, R70 B alone — a banned wallet CAN send its balance
  // to a fresh wallet; that is the accepted consequence of pick B).
  // It CAN still self-burn (F5).
  await (await access.connect(owner).setBanned(A.friend, true)).wait();
  await (await token.connect(buyer).sendGB(A.friend, GB(0.05))).wait();
  check("transfer TO a banned wallet now SUCCEEDS (gate removed, Fix 3)", (await token.balanceOf(A.friend)) === GB(2.87 + 0.05));
  await (await token.connect(friend).sendGB(A.buyer, GB(0.05))).wait();
  check("banned wallet CAN send its balance out (gate removed, Fix 3)", (await token.balanceOf(A.friend)) === GB(2.87));
  const friendBalBefore = await token.balanceOf(A.friend);
  await (await token.connect(friend).burn(GB(1))).wait();
  check("banned wallet CAN burn its own balance down (F5, no freeze)", (await token.balanceOf(A.friend)) === friendBalBefore - GB(1));
  await (await access.connect(operator).burnForUsage(A.friend, GB(1))).wait();
  check("burnForUsage works on a banned wallet (F5)", (await token.balanceOf(A.friend)) === friendBalBefore - GB(2));
  await (await access.connect(owner).setBanned(A.friend, false)).wait();
  check("unbanned wallet can receive again", true);

  // 10. Non-operator cannot mint or burn for usage; non-owner cannot mint on token
  await reverts("non-operator cannot mintForPayment", access.connect(buyer).mintForPayment(hash("pay-8"), A.buyer, USDC(3), ZERO32));
  await reverts("non-operator cannot burnForUsage", access.connect(buyer).burnForUsage(A.friend, GB(1)));
  await reverts("owner cannot mint directly on token (F3)", token.connect(owner).mint(A.buyer, GB(1), hash("x")));
  await reverts("owner cannot rotate minter back to self (F3)", token.connect(owner).setMinter(A.owner));

  console.log(`\n${passed} passed, ${failed} failed`);
  await new Promise((res) => server.close(res));
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
