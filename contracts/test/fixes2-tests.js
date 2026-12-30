// FIXES-2 tests (2026-12-29) — prove the re-audit G1/G2 fixes, plus G3/G4/G5/G7.
// Run: node test/fixes2-tests.js  (needs npm install, build/ artifacts)
// G1: wiring validates the candidate IS the Access contract for this token.
// G2: R15 is per-channel — 100 GB minted/week AND 100 GB received/week.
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
  await new Promise((res) => server.listen(8548, res));
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8548");
  const signers = await Promise.all(Array.from({ length: 12 }, (_, i) => provider.getSigner(i)));
  const [owner, operator, revenue, buyer, friend, worker, attacker, victim, s1, s2, s3, donor] = signers;
  const A = {}; for (const [k, s] of Object.entries({ owner, operator, revenue, buyer, friend, worker, attacker, victim, s1, s2, s3, donor })) A[k] = await s.getAddress();
  const deploy = async (a, b, s, args) => { const f = new ethers.ContractFactory(abi(a), bin(b), s); const c = await f.deploy(...args); await c.waitForDeployment(); return c; };
  const hash = (s) => ethers.keccak256(ethers.toUtf8Bytes(s));
  const codeHash = hash("12345");

  const usdc = await deploy("MockUSDC_sol_MockUSDC.abi", "MockUSDC_sol_MockUSDC.bin", owner, []);
  const token = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", owner, [A.owner]);
  const access = await deploy("AccessMetering_sol_AccessMetering.abi", "AccessMetering_sol_AccessMetering.bin", owner, [await usdc.getAddress(), await token.getAddress(), A.operator, A.revenue]);
  const week = await access.currentWeek();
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

  // ---- G1: wiring validation ----
  await reverts("G1a setMinter to MockUSDC reverts (not Access for this token)", token.connect(owner).setMinter(await usdc.getAddress()));
  await reverts("G1b setHook to MockUSDC reverts (not Access for this token)", token.connect(owner).setHook(await usdc.getAddress()));
  await reverts("G1c setMinter to an EOA reverts", token.connect(owner).setMinter(A.owner));
  check("G1d minter and hook still address(0) after failed wirings (not bricked)", (await token.minter()) === ethers.ZeroAddress && (await token.hook()) === ethers.ZeroAddress);
  await (await token.connect(owner).setMinter(await access.getAddress())).wait();
  await (await token.connect(owner).setHook(await access.getAddress())).wait();
  check("G1e correct wiring to the Access contract succeeds", (await token.minter()) === (await access.getAddress()) && (await token.hook()) === (await access.getAddress()));
  await reverts("G1f second setMinter reverts (one-time wiring)", token.connect(owner).setMinter(await access.getAddress()));
  await reverts("G1g second setHook reverts (one-time wiring)", token.connect(owner).setHook(await access.getAddress()));
  // Wiring to a DIFFERENT Access contract (for a different token) must also revert.
  const tokenX = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", owner, [A.owner]);
  await reverts("G1h setMinter to an Access wired to a DIFFERENT token reverts", tokenX.connect(owner).setMinter(await access.getAddress()));
  check("G1i tokenX minter still address(0) after cross-token wiring attempt", (await tokenX.minter()) === ethers.ZeroAddress);

  await (await access.connect(owner).registerWorker(codeHash, A.worker)).wait();

  // ---- G3: hook unwired fails closed (fresh pair, minter wired, hook not) ----
  const tokenU = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", owner, [A.owner]);
  const accessU = await deploy("AccessMetering_sol_AccessMetering.abi", "AccessMetering_sol_AccessMetering.bin", owner, [await usdc.getAddress(), await tokenU.getAddress(), A.operator, A.revenue]);
  await (await tokenU.connect(owner).setMinter(await accessU.getAddress())).wait();
  await (await usdc.connect(owner).mint(A.victim, USDC(3))).wait();
  await (await usdc.connect(victim).approve(await accessU.getAddress(), USDC(3))).wait();
  await reverts("G3a mint with hook unwired reverts (fail closed)", accessU.connect(operator).mintForPayment(hash("g3"), A.victim, USDC(3), ZERO32));
  check("G3b no GB minted and no record when hook is unwired", (await tokenU.balanceOf(A.victim)) === GB(0) && (await accessU.recordsLength()) === 0n);

  // ---- G2: per-channel weekly limits ----
  // s1 mints 100 GB (three exact sales $12+$12+$6, no code) in the main deployment.
  await pay100(s1, A.s1, "g2-fund");
  check("G2a s1 minted 100 GB (weeklyMinted 100, weeklyReceived 0)", (await token.balanceOf(A.s1)) === GB(100) && (await access.weeklyMinted(A.s1, week)) === GB(100) && (await access.weeklyReceived(A.s1, week)) === GB(0));
  // s1 transfers 100 GB to s2: s2's received channel fills, mint channel untouched.
  await (await token.connect(s1).sendGB(A.s2, GB(100))).wait();
  check("G2b s2 received 100 GB (weeklyReceived 100, weeklyMinted 0)", (await token.balanceOf(A.s2)) === GB(100) && (await access.weeklyReceived(A.s2, week)) === GB(100) && (await access.weeklyMinted(A.s2, week)) === GB(0));
  // s2 mints 100 GB too: 200 GB total in the week, per-channel — allowed.
  await pay100(s2, A.s2, "g2-mint");
  check("G2c s2 mints 100 GB after receiving 100 GB — 200 GB total, per-channel allowed", (await token.balanceOf(A.s2)) === GB(200) && (await access.weeklyMinted(A.s2, week)) === GB(100));
  // 101st minted GB reverts: s2 is at the 100 GB mint cap.
  await (await usdc.connect(owner).mint(A.s2, USDC(3))).wait();
  await (await usdc.connect(s2).approve(await access.getAddress(), USDC(3))).wait();
  await reverts("G2d 101st minted GB reverts (mint channel at 100 GB)", access.connect(operator).mintForPayment(hash("g2-mint2"), A.s2, USDC(3), ZERO32));
  // 101st received GB reverts: s2 is at the 100 GB received cap.
  // (self-transfer from s2, who holds 200 GB, so the revert is the
  // receiver limit, not an insufficient balance.)
  await reverts("G2e 101st received GB reverts (received channel at 100 GB)", token.connect(s2).sendGB(A.s2, GB(0.01)));
  // Unsolicited transfer does NOT block a victim's minting (F9 preserved).
  await pay100(s3, A.s3, "g2-fund3"); // s3: 100 GB minted
  await (await token.connect(s3).sendGB(A.victim, GB(100))).wait();
  check("G2f victim received 100 GB unsolicited", (await token.balanceOf(A.victim)) === GB(100));
  await pay(victim, A.victim, USDC(3), hash("g2-victim-mint"));
  check("G2g griefed victim can still mint $3 (F9 preserved under per-channel limits)", (await token.balanceOf(A.victim)) === GB(110));
  // Mint does not fill the received channel: victim minted 10 GB, can still receive 100 GB.
  // (victim already received 100 GB, so use a fresh wallet: friend receives after minting.)
  await pay100(friend, A.friend, "g2-friend-mint"); // friend: 100 GB minted
  check("G2h friend minted 100 GB, weeklyReceived still 0 (mint does not fill received channel)", (await access.weeklyReceived(A.friend, week)) === GB(0));
  await (await token.connect(s2).sendGB(A.friend, GB(1))).wait(); // s2 holds 200 GB
  check("G2i friend can still receive 1 GB after minting 100 GB (channels independent)", (await access.weeklyReceived(A.friend, week)) === GB(1) && (await token.balanceOf(A.friend)) === GB(101));

  // ---- G4: sweep ----
  await (await usdc.connect(owner).mint(A.donor, USDC(5))).wait();
  await (await usdc.connect(donor).transfer(await access.getAddress(), USDC(5))).wait();
  const revBefore = await usdc.balanceOf(A.revenue);
  await (await access.connect(owner).sweepUsdc()).wait();
  check("G4a sweepUsdc sends donated $5 to revenue, Access $0", (await usdc.balanceOf(await access.getAddress())) === 0n && (await usdc.balanceOf(A.revenue)) === revBefore + USDC(5));
  await reverts("G4b sweepUsdc with 0 balance reverts", access.connect(owner).sweepUsdc());

  // ---- G5: constructor validation ----
  let wrongTokenDeployed = false;
  try { await deploy("AccessMetering_sol_AccessMetering.abi", "AccessMetering_sol_AccessMetering.bin", owner, [await usdc.getAddress(), await usdc.getAddress(), A.operator, A.revenue]); wrongTokenDeployed = true; } catch (e) { wrongTokenDeployed = false; }
  check("G5a constructor with MockUSDC as token_ reverts (not a ReddmuleToken)", !wrongTokenDeployed);
  check("G5b usdcIsOfficial() is false for MockUSDC (mainnet gate must assert true)", (await access.usdcIsOfficial()) === false);

  // ---- G7: worker / revenue guards ----
  await reverts("G7a registerWorker with worker == Access reverts", access.connect(owner).registerWorker(hash("g7a"), await access.getAddress()));
  await reverts("G7b registerWorker with worker == token reverts", access.connect(owner).registerWorker(hash("g7b"), await token.getAddress()));
  await reverts("G7c setRevenueWallet to Access reverts", access.connect(owner).setRevenueWallet(await access.getAddress()));
  await reverts("G7d setRevenueWallet to the token reverts", access.connect(owner).setRevenueWallet(await token.getAddress()));
  const codeSelf = hash("77777");
  await (await access.connect(owner).registerWorker(codeSelf, A.donor)).wait();
  await (await usdc.connect(owner).mint(A.donor, USDC(12))).wait();
  await (await usdc.connect(donor).approve(await access.getAddress(), USDC(12))).wait();
  await reverts("G7e mint where worker == buyer reverts (no self-commission)", access.connect(operator).mintForPayment(hash("g7e"), A.donor, USDC(12), codeSelf));

  console.log(`\n${passed} passed, ${failed} failed`);
  await new Promise((res) => server.close(res));
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
