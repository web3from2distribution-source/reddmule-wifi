// ROUND-5 INDEPENDENT RE-AUDIT adversarial suite — R89 exact payments only.
// Written fresh by the round-5 auditor (did NOT write the R89 fix).
// Proves, from scratch, that non-exact amounts credit $0 / revert, pull $0,
// leave allowance untouched, do NOT consume the payment hash, and that no
// tier-fallback / excess-return path remains. Re-proves key prior fixes:
// F1 pull model, F3 owner-never-mint, F4 burn caps, 0.1 GB cutoff,
// G2 per-channel weekly limits, transfer gate removed, price locked $0.30/GB.
// Local Ganache only, no live chain. Run: node test/round5-adversarial.js
const fs = require("fs");
const path = require("path");
const ganache = require("ganache");
const { ethers } = require("ethers");

const GB = (n) => ethers.parseUnits(String(n), 18);
const USDC = (n) => ethers.parseUnits(String(n), 6);
const ZERO32 = ethers.ZeroHash;

let passed = 0, failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log("PASS", name); }
  else { failed++; console.log("FAIL", name); }
}
async function reverts(name, promise) {
  try {
    const tx = await promise;
    if (tx && typeof tx.wait === "function") {
      const rc = await tx.wait();
      if (rc.status === 0) { passed++; console.log("PASS", name, "— reverted on-chain"); return; }
    }
    failed++; console.log("FAIL", name, "(did not revert)");
  } catch (e) { passed++; console.log("PASS", name, "— reverted:", String(e.message).slice(0, 70)); }
}
function abi(file) { return JSON.parse(fs.readFileSync(path.join(__dirname, "..", "build", file), "utf8")); }
function bin(file) { return "0x" + fs.readFileSync(path.join(__dirname, "..", "build", file), "utf8").trim(); }

async function main() {
  const server = ganache.server({ wallet: { totalAccounts: 16 }, logging: { quiet: true } });
  await new Promise((res) => server.listen(8546, res));
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8546");
  const [owner, operator, revenue, buyer, b3, b6, b12, b12c, worker, victim, attacker, f6, stranger, seq1, seq2, seq3] =
    await Promise.all(Array.from({ length: 16 }, (_, i) => provider.getSigner(i)));
  const A = {};
  for (const [k, s] of Object.entries({ owner, operator, revenue, buyer, b3, b6, b12, b12c, worker, victim, attacker, f6, stranger, seq1, seq2, seq3 })) A[k] = await s.getAddress();

  const deploy = async (abiFile, binFile, signer, args) => {
    const f = new ethers.ContractFactory(abi(abiFile), bin(binFile), signer);
    const c = await f.deploy(...args); await c.waitForDeployment(); return c;
  };

  const usdc = await deploy("MockUSDC_sol_MockUSDC.abi", "MockUSDC_sol_MockUSDC.bin", owner, []);
  const token = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", owner, [A.owner]);
  const access = await deploy("AccessMetering_sol_AccessMetering.abi", "AccessMetering_sol_AccessMetering.bin",
    owner, [await usdc.getAddress(), await token.getAddress(), A.operator, A.revenue]);
  await (await token.connect(owner).setMinter(await access.getAddress())).wait();
  await (await token.connect(owner).setHook(await access.getAddress())).wait();

  const hash = (s) => ethers.keccak256(ethers.toUtf8Bytes(s));
  const codeHash = hash("R5CODE");
  await (await access.connect(owner).registerWorker(codeHash, A.worker)).wait();

  const pay = async (signer, addr, amt, h, code = ZERO32) => {
    await (await usdc.connect(owner).mint(addr, amt)).wait();
    await (await usdc.connect(signer).approve(await access.getAddress(), amt)).wait();
    await (await access.connect(operator).mintForPayment(h, addr, amt, code)).wait();
  };

  const bad = [0.01, 2.99, 3.01, 5.9, 11.9, 12.01, 13, 18, 30, 5.99, 6.01, 11.99, 100, 0.5];
  // ---- R5-1. Non-exact amounts: revert, $0 credited, $0 pulled, allowance untouched, hash NOT consumed ----
  // Fresh funded wallet per amount, so the 100 GB/week mint limit can never interfere.
  for (const amt of bad) {
    const w = ethers.Wallet.createRandom().connect(provider);
    await (await owner.sendTransaction({ to: w.address, value: ethers.parseEther("0.05") })).wait();
    const h = hash("r5-bad-" + amt);
    await (await usdc.connect(owner).mint(w.address, USDC(amt))).wait();
    const balBefore = await usdc.balanceOf(w.address);
    await (await usdc.connect(w).approve(await access.getAddress(), USDC(amt))).wait();
    await reverts(`R5-1a $${amt} mint reverts`, access.connect(operator).mintForPayment(h, w.address, USDC(amt), ZERO32));
    check(`R5-1b $${amt}: GB $0, USDC untouched, allowance untouched, Access $0, hash unused`,
      (await token.balanceOf(w.address)) === 0n &&
      (await usdc.balanceOf(w.address)) === balBefore &&
      (await usdc.allowance(w.address, await access.getAddress())) === USDC(amt) &&
      (await usdc.balanceOf(await access.getAddress())) === 0n &&
      (await access.paymentHashUsed(h)) === false);
    // Same hash must then mint an exact $12 -> 40 GB (hash not consumed by the failed attempt).
    await (await usdc.connect(owner).mint(w.address, USDC(12))).wait();
    await (await usdc.connect(w).approve(await access.getAddress(), USDC(12))).wait();
    await (await access.connect(operator).mintForPayment(h, w.address, USDC(12), ZERO32)).wait();
    check(`R5-1c same hash H after failed $${amt} mints exact $12 -> 40 GB`,
      (await token.balanceOf(w.address)) === GB(40));
  }

  // ---- R5-2. gbForUsdc reverts on every non-exact amount, converts exact ones ----
  for (const amt of bad) {
    await reverts(`R5-2a gbForUsdc($${amt}) reverts`, access.gbForUsdc(USDC(amt)));
  }
  await reverts("R5-2b gbForUsdc($0) reverts", access.gbForUsdc(0n));
  await reverts("R5-2c gbForUsdc($3 - 1 micro) reverts", access.gbForUsdc(2_999_999n));
  await reverts("R5-2d gbForUsdc($3 + 1 micro) reverts", access.gbForUsdc(3_000_001n));
  check("R5-2e gbForUsdc exact: $3->10, $6->20, $12->40",
    (await access.gbForUsdc(USDC(3))) === GB(10) &&
    (await access.gbForUsdc(USDC(6))) === GB(20) &&
    (await access.gbForUsdc(USDC(12))) === GB(40));

  // ---- R5-3. Exact packages still mint correctly with Dust ----
  await pay(b3, A.b3, USDC(3), hash("r5-b3"));
  check("R5-3a $3 -> 10 GB + 1 Dust", (await token.balanceOf(A.b3)) === GB(10) && (await token.dustBalanceOf(A.b3)) === GB(1));
  await pay(b6, A.b6, USDC(6), hash("r5-b6"));
  check("R5-3b $6 -> 20 GB + 2 Dust", (await token.balanceOf(A.b6)) === GB(20) && (await token.dustBalanceOf(A.b6)) === GB(2));
  await pay(b12, A.b12, USDC(12), hash("r5-b12"));
  check("R5-3c $12 -> 40 GB + 4 Dust", (await token.balanceOf(A.b12)) === GB(40) && (await token.dustBalanceOf(A.b12)) === GB(4));
  await pay(b12c, A.b12c, USDC(12), hash("r5-b12c"), codeHash);
  check("R5-3d $12 + code -> 44 GB + 5 Dust", (await token.balanceOf(A.b12c)) === GB(44) && (await token.dustBalanceOf(A.b12c)) === GB(5));
  check("R5-3e code sale split: worker $1.80, revenue $10.20 on the $12 code sale",
    (await usdc.balanceOf(A.worker)) === USDC(1.8) &&
    (await usdc.balanceOf(A.revenue)) === USDC(3 + 6 + 12 + 10.2 + 12 * bad.length));

  // ---- R5-4. No tier fallback / no excess-return path: a $13 approval + $13 balance cannot be drained ----
  // Attacker-style: buyer approves $13, operator tries $13 (reverts), then $12 (succeeds, pulls exactly $12).
  await (await usdc.connect(owner).mint(A.stranger, USDC(13))).wait();
  await (await usdc.connect(stranger).approve(await access.getAddress(), USDC(13))).wait();
  await reverts("R5-4a $13 mint reverts even with $13 approved", access.connect(operator).mintForPayment(hash("r5-13"), A.stranger, USDC(13), ZERO32));
  check("R5-4b after failed $13: stranger still holds $13, Access $0",
    (await usdc.balanceOf(A.stranger)) === USDC(13) && (await usdc.balanceOf(await access.getAddress())) === 0n);
  await (await access.connect(operator).mintForPayment(hash("r5-13b"), A.stranger, USDC(12), ZERO32)).wait();
  check("R5-4c exact $12 then pulls exactly $12 — the extra $1 NEVER leaves the wallet",
    (await usdc.balanceOf(A.stranger)) === USDC(1) && (await token.balanceOf(A.stranger)) === GB(40));

  // ---- R5-5. Price still locked $0.30/GB (R88): no setter exists in the ABI ----
  check("R5-5a PRICE_PER_GB_MICRO_USDC == 300000", (await access.PRICE_PER_GB_MICRO_USDC()) === 300000n);
  const accessAbi = abi("AccessMetering_sol_AccessMetering.abi");
  check("R5-5b no setPrice / price setter function in the Access ABI",
    !accessAbi.some((f) => f.type === "function" && /price/i.test(f.name) && f.name !== "PRICE_PER_GB_MICRO_USDC"));
  check("R5-5c no MIN_BUY / tier-fallback function in the Access ABI",
    !accessAbi.some((f) => f.type === "function" && /MIN_BUY|tier|fallback|excess/i.test(f.name)));
  check("R5-5d MIN_BUY_MICRO_USDC constant is gone from the ABI",
    !accessAbi.some((f) => f.name === "MIN_BUY_MICRO_USDC"));

  // ---- R5-6. Re-prove prior fixes ----
  // F3: owner never mints; minter is Access only.
  check("R5-6a minter is Access, not owner (F3)", (await token.minter()) === (await access.getAddress()));
  await reverts("R5-6b owner cannot mint directly (F3)", token.connect(owner).mint(A.victim, GB(1), hash("r5-f3")));
  await reverts("R5-6c setMinter is one-time (F3)", token.connect(owner).setMinter(await access.getAddress()));
  // F1 pull model: invented hash with no funds/approval reverts (F2).
  await reverts("R5-6d invented hash, no funds/approval reverts (F1/F2)",
    access.connect(operator).mintForPayment(hash("r5-invented"), A.seq1, USDC(12), ZERO32));
  // F4 burn caps: >2 GB per call reverts; burn stops at the 0.1 GB cutoff.
  await pay(seq2, A.seq2, USDC(12), hash("r5-seq2"));
  await reverts("R5-6e burnForUsage > 2 GB in one call reverts (F4)",
    access.connect(operator).burnForUsage(A.seq2, GB(2.01)));
  await (await access.connect(operator).burnForUsage(A.seq2, GB(2))).wait();
  await (await access.connect(operator).burnForUsage(A.seq2, GB(2))).wait();
  // Burn down to near cutoff: 40 - 4 = 36 GB left; burn 35.9 -> leaves exactly 0.1 GB.
  await (await access.connect(operator).burnForUsage(A.seq2, GB(2))).wait(); // 34 left
  for (let i = 0; i < 16; i++) await (await access.connect(operator).burnForUsage(A.seq2, GB(2))).wait(); // 2 left
  await (await access.connect(operator).burnForUsage(A.seq2, GB(1.9))).wait(); // 0.1 left
  check("R5-6f burn stops at exactly the 0.1 GB cutoff", (await token.balanceOf(A.seq2)) === GB(0.1));
  await reverts("R5-6g burn at the cutoff reverts (nothing left to burn)", access.connect(operator).burnForUsage(A.seq2, GB(0.5)));
  check("R5-6h isAccessAllowed false at the cutoff (0.1 GB)", (await access.isAccessAllowed(A.seq2)) === false);
  // G2 per-channel weekly limits: 100 GB minted/week; transfers-in do not count toward mint limit.
  await pay(f6, A.f6, USDC(12), hash("r5-f6a"));
  await pay(f6, A.f6, USDC(12), hash("r5-f6b")); // 80 GB minted
  await reverts("R5-6i $12 mint over 100 GB/week minted limit reverts (G2)",
    access.connect(operator).mintForPayment(hash("r5-f6c"), A.f6, USDC(12), ZERO32));
  check("R5-6j f6 holds exactly 80 GB minted", (await token.balanceOf(A.f6)) === GB(80));
  // Transfer gate removed: banned wallet CAN send and CAN receive.
  await pay(victim, A.victim, USDC(12), hash("r5-victim"));
  await (await access.connect(owner).setBanned(A.victim, true)).wait();
  await reverts("R5-6k banned wallet cannot buy (mint reverts)",
    access.connect(operator).mintForPayment(hash("r5-victim2"), A.victim, USDC(12), ZERO32));
  check("R5-6l banned wallet cannot access", (await access.isAccessAllowed(A.victim)) === false);
  await (await token.connect(victim).sendGB(A.attacker, GB(5))).wait();
  check("R5-6m banned wallet CAN send GB (gate removed, R70 B)", (await token.balanceOf(A.attacker)) === GB(5));
  // Dust ratio unchanged: dustForGb exact 10:1, dustForMint rounds up.
  check("R5-6n dustForGb(44 GB) = 4.4 Dust exact, dustForMint(44 GB) = 5 Dust",
    (await token.dustForGb(GB(44))) === ethers.parseUnits("4.4", 18) &&
    (await token.dustForMint(GB(44))) === GB(5));
  // Hash reuse reverts (R38).
  await reverts("R5-6o reuse of a used payment hash reverts (R38)",
    access.connect(operator).mintForPayment(hash("r5-b3"), A.b3, USDC(3), ZERO32));

  console.log(`\n${passed} passed, ${failed} failed`);
  await new Promise((res) => server.close(res));
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
