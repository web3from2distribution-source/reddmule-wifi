// R89 exact-payments tests — Ruling 89 (picked 2026-12-30).
// Code accepts $3, $6, $12 exactly — nothing more, nothing less,
// direct on the cent. Any other amount credits $0. Supersedes R59's
// tier-fallback rule ($11.90 -> $6 package + $5.90 back, $13 -> $12
// package + $1 back): no fallback tier, no excess to refund, no
// manual send-back — in the pull model the mint only pulls the exact
// package amount, so excess USDC never leaves the customer's wallet.
// Local Ganache only, no live chain. Run: node test/r89-exact-payments.js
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
  const server = ganache.server({ wallet: { totalAccounts: 14 }, logging: { quiet: true } });
  await new Promise((res) => server.listen(8545, res));
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
  const [owner, operator, revenue, buyer, b3, b6, b12, b12c, b6c, b3c, worker] =
    await Promise.all(Array.from({ length: 11 }, (_, i) => provider.getSigner(i)));
  const A = {};
  for (const [k, s] of Object.entries({ owner, operator, revenue, buyer, b3, b6, b12, b12c, b6c, b3c, worker })) A[k] = await s.getAddress();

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
  const codeHash = hash("12345");
  await (await access.connect(owner).registerWorker(codeHash, A.worker)).wait();
  // One code per buyer below — a code locks to the first wallet that
  // uses it (R27/R62), so the three code sales need three codes.
  const codeHash2 = hash("54321");
  const codeHash3 = hash("99999");
  await (await access.connect(owner).registerWorker(codeHash2, A.worker)).wait();
  await (await access.connect(owner).registerWorker(codeHash3, A.worker)).wait();

  const pay = async (buyerSigner, buyerAddr, amt, h, code = ZERO32) => {
    await (await usdc.connect(owner).mint(buyerAddr, amt)).wait();
    await (await usdc.connect(buyerSigner).approve(await access.getAddress(), amt)).wait();
    await (await access.connect(operator).mintForPayment(h, buyerAddr, amt, code)).wait();
  };

  // ---- 1. Exact-package constants and view ----
  check("R89a package constants are exactly $3/$6/$12 in micro-USDC",
    (await access.PACKAGE_3_MICRO_USDC()) === 3_000_000n &&
    (await access.PACKAGE_6_MICRO_USDC()) === 6_000_000n &&
    (await access.PACKAGE_12_MICRO_USDC()) === 12_000_000n);
  check("R89b isExactPackageAmount is true ONLY for $3/$6/$12",
    (await access.isExactPackageAmount(USDC(3))) === true &&
    (await access.isExactPackageAmount(USDC(6))) === true &&
    (await access.isExactPackageAmount(USDC(12))) === true);
  check("R89c isExactPackageAmount is false for every non-package amount",
    (await access.isExactPackageAmount(0n)) === false &&
    (await access.isExactPackageAmount(USDC(0.01))) === false &&
    (await access.isExactPackageAmount(USDC(2.99))) === false &&
    (await access.isExactPackageAmount(USDC(3.01))) === false &&
    (await access.isExactPackageAmount(USDC(5.9))) === false &&
    (await access.isExactPackageAmount(USDC(11.9))) === false &&
    (await access.isExactPackageAmount(USDC(12.01))) === false &&
    (await access.isExactPackageAmount(USDC(13))) === false &&
    (await access.isExactPackageAmount(USDC(30))) === false);
  check("R89d one micro-USDC off is NOT exact ($3 +/- 0.000001)",
    (await access.isExactPackageAmount(3_000_001n)) === false &&
    (await access.isExactPackageAmount(2_999_999n)) === false &&
    (await access.isExactPackageAmount(12_000_001n)) === false);

  // ---- 2. gbForUsdc: exact packages convert, anything else reverts ----
  check("R89e gbForUsdc exact: $3->10, $6->20, $12->40 GB",
    (await access.gbForUsdc(USDC(3))) === GB(10) &&
    (await access.gbForUsdc(USDC(6))) === GB(20) &&
    (await access.gbForUsdc(USDC(12))) === GB(40));
  await reverts("R89f gbForUsdc($11.90) reverts — no tier fallback", access.gbForUsdc(USDC(11.9)));
  await reverts("R89g gbForUsdc($13) reverts — no overpay tier", access.gbForUsdc(USDC(13)));
  await reverts("R89h gbForUsdc($3.50) reverts — no proportional mint", access.gbForUsdc(USDC(3.5)));
  await reverts("R89i gbForUsdc($30) reverts — no bulk amount", access.gbForUsdc(USDC(30)));

  // ---- 3. Every non-exact mint attempt reverts, credits $0, pulls $0 ----
  // Amounts: under, over, between tiers, one cent off, bulk. The buyer
  // is funded + approved for the full amount each time, so the revert
  // can only be the exactness check — not a missing approval/balance.
  const nonExact = [0.01, 2.99, 3.01, 5.9, 5.99, 6.01, 11.9, 11.99, 12.01, 13, 18, 30];
  for (const amt of nonExact) {
    const usdcBefore = await usdc.balanceOf(A.buyer);
    await (await usdc.connect(owner).mint(A.buyer, USDC(amt))).wait();
    await (await usdc.connect(buyer).approve(await access.getAddress(), USDC(amt))).wait();
    await reverts(`R89j $${amt} mint reverts (exact $3/$6/$12 only)`,
      access.connect(operator).mintForPayment(hash("r89-" + amt), A.buyer, USDC(amt), ZERO32));
    check(`R89k $${amt}: credits $0, pulls $0, allowance untouched, Access holds $0`,
      (await token.balanceOf(A.buyer)) === 0n &&
      (await usdc.balanceOf(A.buyer)) === usdcBefore + USDC(amt) &&
      (await usdc.allowance(A.buyer, await access.getAddress())) === USDC(amt) &&
      (await usdc.balanceOf(await access.getAddress())) === 0n);
  }

  // $0: no funding needed — exactness rejects it before anything else.
  await reverts("R89l $0 mint reverts (not an exact package)", access.connect(operator).mintForPayment(hash("r89-zero"), A.buyer, 0n, ZERO32));
  check("R89m $0 attempt minted nothing and pulled nothing", (await token.balanceOf(A.buyer)) === 0n);

  // ---- 4. A failed (non-exact) attempt does NOT consume the payment hash ----
  await reverts("R89n $11.90 with hash H reverts (R59 tier fallback is gone)",
    access.connect(operator).mintForPayment(hash("r89-reuse"), A.buyer, USDC(11.9), ZERO32));
  await pay(buyer, A.buyer, USDC(12), hash("r89-reuse"));
  check("R89o same hash H then succeeds for an exact $12 mint (40 GB — hash not consumed by the failed attempt)",
    (await token.balanceOf(A.buyer)) === GB(40));

  // ---- 5. Exact packages still mint correctly, Dust unchanged ----
  await pay(b3, A.b3, USDC(3), hash("r89-b3"));
  check("R89p $3 -> 10 GB + 1 Dust", (await token.balanceOf(A.b3)) === GB(10) && (await token.dustBalanceOf(A.b3)) === GB(1));
  await pay(b6, A.b6, USDC(6), hash("r89-b6"));
  check("R89q $6 -> 20 GB + 2 Dust", (await token.balanceOf(A.b6)) === GB(20) && (await token.dustBalanceOf(A.b6)) === GB(2));
  await pay(b12, A.b12, USDC(12), hash("r89-b12"));
  check("R89r $12 -> 40 GB + 4 Dust", (await token.balanceOf(A.b12)) === GB(40) && (await token.dustBalanceOf(A.b12)) === GB(4));
  await pay(b12c, A.b12c, USDC(12), hash("r89-b12c"), codeHash);
  check("R89s $12 + code -> 44 GB + 5 Dust (NOT 4.4)", (await token.balanceOf(A.b12c)) === GB(44) && (await token.dustBalanceOf(A.b12c)) === GB(5));
  await pay(b6c, A.b6c, USDC(6), hash("r89-b6c"), codeHash2);
  check("R89t $6 + code -> 22 GB + 3 Dust (2.2 rounded UP to whole Dust)", (await token.balanceOf(A.b6c)) === GB(22) && (await token.dustBalanceOf(A.b6c)) === GB(3));
  await pay(b3c, A.b3c, USDC(3), hash("r89-b3c"), codeHash3);
  check("R89u $3 + code -> 11 GB + 2 Dust (1.1 rounded UP to whole Dust)", (await token.balanceOf(A.b3c)) === GB(11) && (await token.dustBalanceOf(A.b3c)) === GB(2));

  // ---- 6. Splits unchanged: 85/15, worker keeps full commission ----
  // Revenue: $12 (reuse mint) + $3 + $6 + $12 + $10.20 + $5.10 + $2.55 = $50.85.
  // Worker: $1.80 + $0.90 + $0.45 = $3.15. Access holds $0 throughout.
  check("R89v revenue received every cent of the exact sales ($50.85)",
    (await usdc.balanceOf(A.revenue)) === USDC(50.85));
  check("R89w worker kept the full 15% on every code sale ($3.15)",
    (await usdc.balanceOf(A.worker)) === USDC(3.15));
  check("R89x Access USDC balance is $0 after all exact sales (pull split out in-tx)",
    (await usdc.balanceOf(await access.getAddress())) === 0n);
  check("R89y price still locked at $0.30/GB (R88 untouched)",
    (await access.PRICE_PER_GB_MICRO_USDC()) === 300000n);

  console.log(`\n${passed} passed, ${failed} failed`);
  await new Promise((res) => server.close(res));
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
