// FRESH RE-AUDIT (2026-12-29) — adversarial tests written by the re-auditor.
// These are NEW checks, not copies of run-tests.js / audit-adversarial.js.
// Focus: new bugs the F1–F4 fixes may have introduced (pull model, one-time
// wiring, burn caps, weeklyMinted split), plus re-probing the §9.5 open items.
// Run: node test/reaudit-adversarial.js  (needs npm install, build/ artifacts)
// A "PASS" means the re-auditor's check behaved as stated in the check name.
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
  const server = ganache.server({ wallet: { totalAccounts: 14 }, logging: { quiet: true } });
  await new Promise((res) => server.listen(8547, res));
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8547");
  const signers = await Promise.all(Array.from({ length: 12 }, (_, i) => provider.getSigner(i)));
  const [owner, operator, revenue, buyer, friend, worker, attacker, victim, s1, s2, s3, donor] = signers;
  const A = {}; for (const [k, s] of Object.entries({ owner, operator, revenue, buyer, friend, worker, attacker, victim, s1, s2, s3, donor })) A[k] = await s.getAddress();
  const deploy = async (a, b, s, args) => { const f = new ethers.ContractFactory(abi(a), bin(b), s); const c = await f.deploy(...args); await c.waitForDeployment(); return c; };
  const hash = (s) => ethers.keccak256(ethers.toUtf8Bytes(s));
  const codeHash = hash("12345");

  const usdc = await deploy("MockUSDC_sol_MockUSDC.abi", "MockUSDC_sol_MockUSDC.bin", owner, []);
  const token = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", owner, [A.owner]);
  const access = await deploy("AccessMetering_sol_AccessMetering.abi", "AccessMetering_sol_AccessMetering.bin", owner, [await usdc.getAddress(), await token.getAddress(), A.operator, A.revenue]);
  await (await token.connect(owner).setMinter(await access.getAddress())).wait();
  await (await token.connect(owner).setHook(await access.getAddress())).wait();
  await (await access.connect(owner).registerWorker(codeHash, A.worker)).wait();
  const week = await access.currentWeek();

  const fundApprove = async (signer, addr, amt) => {
    await (await usdc.connect(owner).mint(addr, amt)).wait();
    await (await usdc.connect(signer).approve(await access.getAddress(), amt)).wait();
  };
  // NOTE (re-auditor, 2026-12-29): retry-after-a-failed-mint is sent with an
  // explicit gasLimit. Reason, verified in isolation: after a mint reverts,
  // ethers v6's cached-provider estimateGas spuriously fails the RETRY with
  // "USDC pull failed" — while eth_call of the identical call SUCCEEDS,
  // raw eth_estimateGas SUCCEEDS (0x55bb3), and the same tx with explicit
  // gas mines with status 1 and correct state. This is an ethers-v6 /
  // Ganache test-harness estimation artifact, NOT a contract bug (the
  // contract executes correctly through three independent paths), and it
  // disappears with cacheTimeout: 0. The explicit gas here tests the
  // CONTRACT, not the harness. On mainnet the operator/portal estimates
  // gas against a real node (raw eth_estimateGas path), which works.

  // R1: sequential sales, exact payments, no top-ups — Access holds $0 after each mint
  await fundApprove(s1, A.s1, USDC(3));
  await (await access.connect(operator).mintForPayment(hash("r1-1"), A.s1, USDC(3), ZERO32)).wait();
  check("R1a sale 1: $3 -> 10 GB, Access USDC balance is 0 after split", (await token.balanceOf(A.s1)) === GB(10) && (await usdc.balanceOf(await access.getAddress())) === 0n);
  await fundApprove(s2, A.s2, USDC(6));
  await (await access.connect(operator).mintForPayment(hash("r1-2"), A.s2, USDC(6), ZERO32)).wait();
  check("R1b sale 2: $6 -> 20 GB, Access USDC balance still 0", (await token.balanceOf(A.s2)) === GB(20) && (await usdc.balanceOf(await access.getAddress())) === 0n);
  await fundApprove(s3, A.s3, USDC(12));
  await (await access.connect(operator).mintForPayment(hash("r1-3"), A.s3, USDC(12), codeHash)).wait();
  check("R1c sale 3: $12+code -> 44 GB, worker $1.80, revenue $10.20, Access $0", (await token.balanceOf(A.s3)) === GB(44) && (await usdc.balanceOf(A.worker)) === USDC(1.8) && (await usdc.balanceOf(A.revenue)) === USDC(3 + 6 + 10.2));

  // R2: approve too little -> revert, and the hash is NOT consumed (retry works)
  await (await usdc.connect(owner).mint(A.buyer, USDC(3))).wait();
  await (await usdc.connect(buyer).approve(await access.getAddress(), USDC(3))).wait();
  await reverts("R2a approve $3 but mint $12 reverts (pull fails)", access.connect(operator).mintForPayment(hash("r2"), A.buyer, USDC(12), ZERO32));
  await (await usdc.connect(buyer).approve(await access.getAddress(), USDC(3))).wait();
  await (await access.connect(operator).mintForPayment(hash("r2"), A.buyer, USDC(3), ZERO32)).wait();
  check("R2b same hash RETRY after failed pull succeeds (hash not consumed on revert)", (await token.balanceOf(A.buyer)) === GB(10));

  // R3: approve then revoke -> revert, hash reusable
  await (await usdc.connect(owner).mint(A.friend, USDC(3))).wait();
  await (await usdc.connect(friend).approve(await access.getAddress(), USDC(3))).wait();
  await (await usdc.connect(friend).approve(await access.getAddress(), 0)).wait();
  await reverts("R3a revoked approval -> mint reverts", access.connect(operator).mintForPayment(hash("r3"), A.friend, USDC(3), ZERO32));
  await (await usdc.connect(friend).approve(await access.getAddress(), USDC(3))).wait();
  await (await access.connect(operator).mintForPayment(hash("r3"), A.friend, USDC(3), ZERO32, { gasLimit: 1000000 })).wait();
  check("R3b same hash retry after revoke succeeds (explicit gas — see note above)", (await token.balanceOf(A.friend)) === GB(10));

  // R4: mint to B using A's approval -> pull is from B, who never approved -> revert
  await (await usdc.connect(owner).mint(A.buyer, USDC(12))).wait();
  await (await usdc.connect(buyer).approve(await access.getAddress(), USDC(12))).wait();
  await reverts("R4 mint to victim using buyer's approval reverts (pull from victim fails)", access.connect(operator).mintForPayment(hash("r4"), A.victim, USDC(12), ZERO32));
  check("R4b victim got 0 GB", (await token.balanceOf(A.victim)) === GB(0));

  // R5: invented nonce + buyer approval exists, but buyer never ordered -> mint SUCCEEDS.
  // This is the F2 residual: the nonce is operator-chosen, the pull is the only payment proof.
  await (await access.connect(operator).mintForPayment(hash("r5-invented-nonce"), A.buyer, USDC(12), ZERO32)).wait();
  check("R5 operator CAN mint with an invented nonce if buyer approved (F2 residual — forced purchase possible)", (await token.balanceOf(A.buyer)) === GB(10 + 40));

  // R6 (G2 FIXES-2, 2026-12-29): weeklyReceived is transfers-in ONLY —
  // mints add NOTHING to it (buyer minted 50 GB: weeklyMinted 50,
  // weeklyReceived 0). Transfer adds to weeklyReceived only.
  check("R6 mint adds 0 GB to weeklyReceived, 50 GB to weeklyMinted (G2 per-channel)", (await access.weeklyReceived(A.buyer, week)) === GB(0) && (await access.weeklyMinted(A.buyer, week)) === GB(50));
  await (await token.connect(buyer).sendGB(A.friend, GB(10))).wait();
  check("R6b transfer adds to weeklyReceived, not weeklyMinted", (await access.weeklyReceived(A.friend, week)) === GB(10) && (await access.weeklyMinted(A.friend, week)) === GB(10));

  // R7 (G1 FIXED 2026-12-29): one-time wiring now validates the candidate
  // is an Access contract for THIS token — wiring minter to MockUSDC reverts
  // and leaves minter at address(0), so the token is NOT bricked.
  const tokenB = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", owner, [A.owner]);
  const accessB = await deploy("AccessMetering_sol_AccessMetering.abi", "AccessMetering_sol_AccessMetering.bin", owner, [await usdc.getAddress(), await tokenB.getAddress(), A.operator, A.revenue]);
  await reverts("R7a setMinter to an arbitrary contract (MockUSDC) REVERTS (G1 fixed)", tokenB.connect(owner).setMinter(await usdc.getAddress()));
  check("R7a2 minter still address(0) after failed wiring (not bricked)", (await tokenB.minter()) === ethers.ZeroAddress);
  await (await tokenB.connect(owner).setMinter(await accessB.getAddress())).wait();
  await (await tokenB.connect(owner).setHook(await accessB.getAddress())).wait();
  await (await usdc.connect(owner).mint(A.buyer, USDC(3))).wait();
  await (await usdc.connect(buyer).approve(await accessB.getAddress(), USDC(3))).wait();
  await (await accessB.connect(operator).mintForPayment(hash("r7"), A.buyer, USDC(3), ZERO32)).wait();
  check("R7b mint through correctly-wired minter succeeds after the failed wiring", (await tokenB.balanceOf(A.buyer)) === GB(10));

  // R8 (G1 FIXED 2026-12-29): hook wired to an arbitrary contract reverts too.
  const tokenC = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", owner, [A.owner]);
  const accessC = await deploy("AccessMetering_sol_AccessMetering.abi", "AccessMetering_sol_AccessMetering.bin", owner, [await usdc.getAddress(), await tokenC.getAddress(), A.operator, A.revenue]);
  await (await tokenC.connect(owner).setMinter(await accessC.getAddress())).wait();
  await reverts("R8 setHook to an arbitrary contract (MockUSDC) REVERTS (G1 fixed)", tokenC.connect(owner).setHook(await usdc.getAddress()));
  check("R8b hook still address(0) after failed wiring (not bricked)", (await tokenC.hook()) === ethers.ZeroAddress);
  await (await tokenC.connect(owner).setHook(await accessC.getAddress())).wait();
  await (await usdc.connect(owner).mint(A.buyer, USDC(3))).wait();
  await (await usdc.connect(buyer).approve(await accessC.getAddress(), USDC(3))).wait();
  await (await accessC.connect(operator).mintForPayment(hash("r8"), A.buyer, USDC(3), ZERO32)).wait();
  check("R8c mint through correctly-wired hook succeeds after the failed wiring", (await tokenC.balanceOf(A.buyer)) === GB(10));

  // R9 (G3 FIXED 2026-12-29): hook NEVER wired -> mint and transfer now
  // FAIL CLOSED instead of silently minting with no ledger/gate.
  const tokenD = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", owner, [A.owner]);
  const accessD = await deploy("AccessMetering_sol_AccessMetering.abi", "AccessMetering_sol_AccessMetering.bin", owner, [await usdc.getAddress(), await tokenD.getAddress(), A.operator, A.revenue]);
  await (await tokenD.connect(owner).setMinter(await accessD.getAddress())).wait();
  // hook left at address(0) on purpose
  await (await usdc.connect(owner).mint(A.victim, USDC(3))).wait();
  await (await usdc.connect(victim).approve(await accessD.getAddress(), USDC(3))).wait();
  await reverts("R9a mint with hook unwired REVERTS (G3 fixed, fail closed)", accessD.connect(operator).mintForPayment(hash("r9"), A.victim, USDC(3), ZERO32));
  check("R9a2 no GB minted and no ledger record when hook is unwired", (await tokenD.balanceOf(A.victim)) === GB(0) && (await accessD.recordsLength()) === 0n);
  // wire the hook correctly, retry the same hash (not consumed by the failed mint)
  await (await tokenD.connect(owner).setHook(await accessD.getAddress())).wait();
  await (await accessD.connect(operator).mintForPayment(hash("r9"), A.victim, USDC(3), ZERO32, { gasLimit: 1000000 })).wait();
  check("R9b mint succeeds once the hook is wired, record appended", (await tokenD.balanceOf(A.victim)) === GB(10) && (await accessD.recordsLength()) === 1n);
  await (await accessD.connect(owner).setBanned(A.victim, true)).wait();
  // Fix 3 (2026-12-29): the draft-C clean-wallet gate is REMOVED —
  // a banned wallet CAN transfer once the hook is wired (R70 B alone).
  await (await tokenD.connect(victim).sendGB(A.buyer, GB(1))).wait();
  check("R9c banned wallet CAN transfer once the hook is wired (gate removed, Fix 3 — accepted consequence of pick B)", (await tokenD.balanceOf(A.victim)) === GB(9) && (await tokenD.balanceOf(A.buyer)) === GB(1));
  await (await accessD.connect(owner).setBanned(A.victim, false)).wait();

  // R10: burn caps — 2 GB exactly works, 2 GB + 1 wei reverts; partial burn to cutoff
  await (await access.connect(operator).burnForUsage(A.s3, GB(2))).wait();
  check("R10a 2 GB burn at the cap works", (await token.balanceOf(A.s3)) === GB(42));
  await reverts("R10b burn of 2 GB + 1 wei reverts (per-call cap)", access.connect(operator).burnForUsage(A.s3, GB(2) + 1n));
  // drain s3 to 2.0 GB in 2 GB calls (42 -> 2.0 in 20 calls), then a 1.85 GB
  // call leaves 0.15 GB, then a 2 GB call burns only the 0.05 burnable
  for (let i = 0; i < 25; i++) { const bal = await token.balanceOf(A.s3); if (bal <= GB(2)) break; await (await access.connect(operator).burnForUsage(A.s3, GB(2))).wait(); }
  check("R10c s3 drained to 2.0 GB", (await token.balanceOf(A.s3)) === GB(2));
  await (await access.connect(operator).burnForUsage(A.s3, GB(1.85))).wait();
  check("R10d burn of 1.85 GB leaves 0.15 GB", (await token.balanceOf(A.s3)) === GB(0.15));
  await (await access.connect(operator).burnForUsage(A.s3, GB(2))).wait();
  check("R10e oversized burn request burns only the 0.05 burnable, leaves exactly 0.1 GB", (await token.balanceOf(A.s3)) === GB(0.1));
  check("R10f weeklyBurned = 2 + 40 + 1.85 + 0.05 = 43.9 GB (counts toBurn, not requested)", (await access.weeklyBurned(A.s3, week)) === GB(43.9));

  // R11/R12: 200 GB acquired in one week — receive 100 first, then mint 100 (F9 split)
  // victim: mint $30 = 100 GB (fresh wallet in a new deployment to avoid week pollution)
  const usdc2 = await deploy("MockUSDC_sol_MockUSDC.abi", "MockUSDC_sol_MockUSDC.bin", owner, []);
  const token2 = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", owner, [A.owner]);
  const access2 = await deploy("AccessMetering_sol_AccessMetering.abi", "AccessMetering_sol_AccessMetering.bin", owner, [await usdc2.getAddress(), await token2.getAddress(), A.operator, A.revenue]);
  await (await token2.connect(owner).setMinter(await access2.getAddress())).wait();
  await (await token2.connect(owner).setHook(await access2.getAddress())).wait();
  const pay2 = async (sg, addr, amt, h, code = ZERO32) => {
    await (await usdc2.connect(owner).mint(addr, amt)).wait();
    await (await usdc2.connect(sg).approve(await access2.getAddress(), amt)).wait();
    await (await access2.connect(operator).mintForPayment(h, addr, amt, code)).wait();
  };
  // R89 (picked 2026-12-30): exact packages only — $30 is not a
  // package. Minting 100 GB in a week is three exact sales:
  // $12 + $12 + $6 (40 + 40 + 20 GB).
  const pay100_2 = async (sg, addr, base) => {
    await pay2(sg, addr, USDC(12), hash(base + "-a"));
    await pay2(sg, addr, USDC(12), hash(base + "-b"));
    await pay2(sg, addr, USDC(6), hash(base + "-c"));
  };
  await pay100_2(s1, A.s1, "r11-fund"); // s1: 100 GB minted
  await (await token2.connect(s1).sendGB(A.s2, GB(100))).wait(); // s2 receives 100 GB
  check("R11a s2 received 100 GB unsolicited (weeklyReceived 100)", (await token2.balanceOf(A.s2)) === GB(100));
  await pay100_2(s2, A.s2, "r11-mint"); // s2 mints ANOTHER 100 GB
  check("R11b s2 then mints 100 GB too — 200 GB acquired in one week (100 received + 100 minted) — EXPECTED under G2 per-channel R15", (await token2.balanceOf(A.s2)) === GB(200));
  // weekly burn cap: burn 2 GB x 50 = 100 GB, 51st call must revert
  for (let i = 0; i < 50; i++) { await (await access2.connect(operator).burnForUsage(A.s2, GB(2))).wait(); }
  check("R11c 50 x 2 GB burns = 100 GB burned in the week, balance 100 GB", (await token2.balanceOf(A.s2)) === GB(100));
  await reverts("R11d 51st burn in the week reverts (100 GB/week burn cap)", access2.connect(operator).burnForUsage(A.s2, GB(2)));

  // R13: banned mint reverts, hash reusable after unban
  await (await access.connect(owner).setBanned(A.attacker, true)).wait();
  await reverts("R13a mint to banned wallet reverts", access.connect(operator).mintForPayment(hash("r13"), A.attacker, USDC(3), ZERO32));
  await (await access.connect(owner).setBanned(A.attacker, false)).wait();
  await fundApprove(attacker, A.attacker, USDC(3));
  await (await access.connect(operator).mintForPayment(hash("r13"), A.attacker, USDC(3), ZERO32, { gasLimit: 1000000 })).wait();
  check("R13b same hash succeeds after unban (not consumed by the failed mint, explicit gas)", (await token.balanceOf(A.attacker)) === GB(10));

  // R14: unknown code reverts, hash reusable
  await reverts("R14a mint with unknown code reverts", access.connect(operator).mintForPayment(hash("r14"), A.buyer, USDC(3), hash("00000")));
  await fundApprove(buyer, A.buyer, USDC(3)); // buyer spent their USDC in R5 — fund + approve before the retry
  await (await access.connect(operator).mintForPayment(hash("r14"), A.buyer, USDC(3), ZERO32, { gasLimit: 1000000 })).wait();
  check("R14b same hash succeeds with no code (not consumed by failed mint, explicit gas; buyer 40 + 10 = 50)", (await token.balanceOf(A.buyer)) === GB(50));

  // R15 (G4 FIXED 2026-12-29): USDC donated directly to Access can now
  // be swept by the owner to the revenue wallet.
  await (await usdc.connect(owner).mint(A.donor, USDC(5))).wait();
  await (await usdc.connect(donor).transfer(await access.getAddress(), USDC(5))).wait();
  check("R15a $5 USDC donated to Access sits there before the sweep", (await usdc.balanceOf(await access.getAddress())) === USDC(5));
  const revenueBeforeSweep = await usdc.balanceOf(A.revenue);
  await (await access.connect(owner).sweepUsdc()).wait();
  check("R15b sweepUsdc sends the $5 to revenue, Access back to $0 (G4 fixed)", (await usdc.balanceOf(await access.getAddress())) === 0n && (await usdc.balanceOf(A.revenue)) === revenueBeforeSweep + USDC(5));
  await reverts("R15c sweepUsdc with a 0 balance reverts", access.connect(owner).sweepUsdc());
  await reverts("R15d non-owner cannot sweepUsdc", access.connect(operator).sweepUsdc());

  // R16 (G5 FIXED 2026-12-29): Access constructor now rejects a
  // non-ReddmuleToken contract as token_ — deploying with MockUSDC reverts
  // at deploy time instead of failing opaquely at first mint.
  let wrongDeployed = false;
  try {
    await deploy("AccessMetering_sol_AccessMetering.abi", "AccessMetering_sol_AccessMetering.bin", owner, [await usdc.getAddress(), await usdc.getAddress(), A.operator, A.revenue]);
    wrongDeployed = true;
  } catch (e) { wrongDeployed = false; }
  check("R16 constructor with MockUSDC as the 'token' REVERTS (G5 fixed)", !wrongDeployed);
  check("R16b usdcIsOfficial() is false for MockUSDC in local tests (mainnet gate must assert true)", (await access.usdcIsOfficial()) === false);

  // R17 (G7 FIXED 2026-12-29): worker == buyer is now blocked.
  // Uses a fresh wallet (donor): the main buyer already minted 60 GB this week,
  // so a $12+code mint (44 GB) would correctly exceed the 100 GB/week limit.
  const code2 = hash("54321");
  await (await access.connect(owner).registerWorker(code2, A.donor)).wait();
  await fundApprove(donor, A.donor, USDC(12));
  const buyerUsdcBefore = await usdc.balanceOf(A.donor);
  await reverts("R17 mint where worker==buyer REVERTS (G7 fixed)", access.connect(operator).mintForPayment(hash("r17"), A.donor, USDC(12), code2));
  check("R17b buyer got 0 GB and kept their USDC (no self-commission)", (await token.balanceOf(A.donor)) === GB(0) && (await usdc.balanceOf(A.donor)) === buyerUsdcBefore);
  await reverts("R17c registerWorker with worker == Access contract reverts (G7)", access.connect(owner).registerWorker(hash("54322"), await access.getAddress()));
  await reverts("R17d registerWorker with worker == token contract reverts (G7)", access.connect(owner).registerWorker(hash("54323"), await token.getAddress()));
  await reverts("R17e registerWorker with worker == owner reverts (G7)", access.connect(owner).registerWorker(hash("54324"), A.owner));
  await reverts("R17f setRevenueWallet to the Access contract reverts (G7)", access.connect(owner).setRevenueWallet(await access.getAddress()));

  // R18: zero transfer to a banned receiver now SUCCEEDS (Fix 3,
  // 2026-12-29: no clean-wallet gate — the hook check that remains is
  // the receiver weekly limit, and a 0-value send cannot breach it).
  await (await access.connect(owner).setBanned(A.victim, true)).wait();
  await (await token.connect(buyer).sendGB(A.victim, 0)).wait();
  check("R18 zero sendGB to a banned receiver succeeds (no clean-wallet gate, Fix 3)", (await token.balanceOf(A.victim)) === GB(0));
  await (await access.connect(owner).setBanned(A.victim, false)).wait();

  // R19: $3.50 is not an exact package — R89 (picked 2026-12-30)
  // removed proportional minting, so the old 11.666... GB mint is
  // now a revert that credits $0 and pulls $0 (friend stays 20 GB).
  await fundApprove(friend, A.friend, USDC(3.5));
  await reverts("R19 $3.50 mint reverts (R89: exact $3/$6/$12 only, no proportional mint)", access.connect(operator).mintForPayment(hash("r19"), A.friend, USDC(3.5), ZERO32));
  check("R19b friend still holds 20 GB after the rejected $3.50 mint (credits $0)", (await token.balanceOf(A.friend)) === GB(20));

  // R20: operator rotation is immediate — owner sets operator to attacker, attacker mints with a buyer's approval (F11 residual)
  await (await access.connect(owner).setOperator(A.attacker)).wait();
  await fundApprove(s1, A.s1, USDC(3));
  await (await access.connect(attacker).mintForPayment(hash("r20"), A.s1, USDC(3), ZERO32)).wait();
  check("R20 rotated operator (attacker) can mint with a buyer's approval — no timelock (F11 open, s1 10 + 10 = 20)", (await token.balanceOf(A.s1)) === GB(20));
  await (await access.connect(owner).setOperator(A.operator)).wait();

  console.log(`\n${passed} passed, ${failed} failed`);
  await new Promise((res) => server.close(res));
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
