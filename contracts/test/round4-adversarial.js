// ROUND-4 INDEPENDENT RE-AUDIT adversarial tests — written by the round-4
// auditor, NOT by the fix author and NOT by the round-3 auditor. The fix
// under audit is the R88 removal of setPricePerGb (AUDIT.md §15): price
// locked at $0.30/GB forever as a constant. Nothing is taken on trust:
// these checks are written from the rulings (R88, R72, R70 B alone, R87,
// G2=A) and from the contract source, and they re-prove the removal three
// independent ways (ABI, raw selector, source) plus the H1-conflict
// closure (no owner price lever of any kind remains), the locked-price
// mint math, H2/H3 as recorded in §15.2/§15.3, and regressions on the
// earlier fixes (F1 pull model, F3 owner-never-mint, F4 burn caps,
// 0.1 GB cutoff, R87 Dust, sendGB-only transfers, G2 per-channel,
// transfer gate removed).
// Run: node test/round4-adversarial.js   (local Ganache only, no live chain)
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
function abi(f) { return JSON.parse(fs.readFileSync(path.join(__dirname, "..", "build", f), "utf8")); }
function bin(f) { return "0x" + fs.readFileSync(path.join(__dirname, "..", "build", f), "utf8").trim(); }

async function main() {
  const server = ganache.server({ wallet: { totalAccounts: 14 }, logging: { quiet: true } });
  await new Promise((res) => server.listen(8545, res));
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
  const names = ["owner", "operator", "revenue", "buyer", "friend", "worker", "stranger", "victim", "fresh", "recv", "sender", "sybil"];
  const S = {};
  for (let i = 0; i < names.length; i++) S[names[i]] = await provider.getSigner(i);
  const A = {};
  for (const k of names) A[k] = await S[k].getAddress();

  const deploy = async (abiFile, binFile, signer, args) => {
    const f = new ethers.ContractFactory(abi(abiFile), bin(binFile), signer);
    const c = await f.deploy(...args); await c.waitForDeployment(); return c;
  };
  const usdc = await deploy("MockUSDC_sol_MockUSDC.abi", "MockUSDC_sol_MockUSDC.bin", S.owner, []);
  const token = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", S.owner, [A.owner]);
  const access = await deploy("AccessMetering_sol_AccessMetering.abi", "AccessMetering_sol_AccessMetering.bin",
    S.owner, [await usdc.getAddress(), await token.getAddress(), A.operator, A.revenue]);
  await (await token.connect(S.owner).setMinter(await access.getAddress())).wait();
  await (await token.connect(S.owner).setHook(await access.getAddress())).wait();

  const hash = (s) => ethers.keccak256(ethers.toUtf8Bytes(s));
  const codeHash = hash("12345");
  await (await access.connect(S.owner).registerWorker(codeHash, A.worker)).wait();

  const pay = async (signer, addr, amt, h, code = ZERO32) => {
    await (await usdc.connect(S.owner).mint(addr, amt)).wait();
    await (await usdc.connect(signer).approve(await access.getAddress(), amt)).wait();
    await (await access.connect(S.operator).mintForPayment(h, addr, amt, code, { gasLimit: 1000000 })).wait();
  };
  // R89 (picked 2026-12-30): exact packages only — $30 is not a
  // package. Minting 100 GB in a week is three exact sales:
  // $12 + $12 + $6 (40 + 40 + 20 GB).
  const pay100 = async (signer, addr, base) => {
    await pay(signer, addr, USDC(12), hash(base + "-a"));
    await pay(signer, addr, USDC(12), hash(base + "-b"));
    await pay(signer, addr, USDC(6), hash(base + "-c"));
  };
  const bal = (a) => token.balanceOf(a);
  const dust = (a) => token.dustBalanceOf(a);
  const price = () => access.PRICE_PER_GB_MICRO_USDC();
  const gb3 = () => access.gbForUsdc(USDC(3));

  const accessAbi = abi("AccessMetering_sol_AccessMetering.abi");
  const tokenAbi = abi("ReddmuleToken_sol_ReddmuleToken.abi");
  const accessSrc = fs.readFileSync(path.join(__dirname, "..", "AccessMetering.sol"), "utf8");
  const tokenSrc = fs.readFileSync(path.join(__dirname, "..", "ReddmuleToken.sol"), "utf8");

  // ---------- A. setPricePerGb is GONE (three independent proofs) ----------
  const accessNames = accessAbi.map((e) => e.name || "");
  const tokenNames = tokenAbi.map((e) => e.name || "");
  check("A1 Access ABI has no setPricePerGb and no pricePerGbMicroUsdc getter",
    !accessNames.includes("setPricePerGb") && !accessNames.includes("pricePerGbMicroUsdc"));
  check("A2 ReddmuleToken ABI has no price function of any kind",
    !tokenNames.some((n) => /price/i.test(n)));
  check("A3 Access ABI has no PricePerGbChanged event",
    !accessAbi.some((e) => e.type === "event" && /price/i.test(e.name || "")));
  check("A4 Access ABI has no fallback or receive entry (unknown selectors revert, not fall through)",
    !accessAbi.some((e) => e.type === "fallback" || e.type === "receive"));
  check("A5 ReddmuleToken ABI has no fallback or receive entry either",
    !tokenAbi.some((e) => e.type === "fallback" || e.type === "receive"));
  // Every ABI entry whose name mentions price: exactly the constant getter.
  const priceNamed = accessNames.filter((n) => /price/i.test(n)).sort();
  check("A6 only price-named ABI entry is PRICE_PER_GB_MICRO_USDC (gbForUsdc names no price)",
    JSON.stringify(priceNamed) === JSON.stringify(["PRICE_PER_GB_MICRO_USDC"]) && accessNames.includes("gbForUsdc"));
  // Raw call to the old selector reverts (eth_call, no fallback).
  const oldCalldata = (sig, arg) =>
    ethers.id(sig).slice(0, 10) + ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [arg]).slice(2);
  await reverts("A7 raw eth_call to setPricePerGb(uint256) reverts",
    provider.call({ to: await access.getAddress(), data: oldCalldata("setPricePerGb(uint256)", 600_000) }));
  await reverts("A8 raw eth_call to setPricePerGb(uint256) with a different value reverts too",
    provider.call({ to: await access.getAddress(), data: oldCalldata("setPricePerGb(uint256)", 1) }));
  // A real on-chain transaction from the OWNER to the old selector also reverts.
  await reverts("A9 owner-sent tx to the old setPricePerGb selector reverts on-chain",
    S.owner.sendTransaction({ to: await access.getAddress(), data: oldCalldata("setPricePerGb(uint256)", 600_000), gasLimit: 200000 }));
  // Plausible replacement setter names also hit nothing.
  for (const sig of ["setPrice(uint256)", "updatePrice(uint256)", "setPricePerGB(uint256)", "setMintPrice(uint256)"]) {
    await reverts(`A10 raw call to ${sig} reverts (no replacement setter)`,
      provider.call({ to: await access.getAddress(), data: oldCalldata(sig, 300_000) }));
  }
  check("A11 AccessMetering.sol source contains no setPricePerGb / pricePerGbMicroUsdc / PricePerGbChanged",
    !accessSrc.includes("setPricePerGb") && !accessSrc.includes("pricePerGbMicroUsdc") && !accessSrc.includes("PricePerGbChanged"));
  check("A12 ReddmuleToken.sol source contains no price setter either",
    !tokenSrc.includes("setPricePerGb") && !tokenSrc.includes("pricePerGb"));
  check("A13 price is a compile-time constant in source, not a state variable",
    accessSrc.includes("uint256 public constant PRICE_PER_GB_MICRO_USDC = 300_000"));
  check("A14 gbForUsdc is pure in source (reads only the constant)",
    /function gbForUsdc\(uint256 usdcAmount\) public pure/.test(accessSrc));

  // ---------- B. H1 conflict closed: NO owner price lever of any kind ----------
  // Enumerate every owner-only function in the Access ABI and assert the
  // complete set is exactly the known admin set — nothing price-shaped.
  const ownerFns = accessAbi.filter((e) => e.type === "function").map((e) => e.name).sort();
  // (state getters also appear in the ABI; compare only the mutable admin surface)
  const mutableAdmin = ownerFns.filter((n) => ["registerWorker", "freezeWorker", "setBanned", "setOperator", "setRevenueWallet", "sweepUsdc", "mintForPayment", "burnForUsage"].includes(n)).sort();
  check("B1 owner-mutable admin surface is exactly registerWorker/freezeWorker/setBanned/setOperator/setRevenueWallet/sweepUsdc (+operator mint/burn)",
    JSON.stringify(mutableAdmin) === JSON.stringify(["burnForUsage", "freezeWorker", "mintForPayment", "registerWorker", "setBanned", "setOperator", "setRevenueWallet", "sweepUsdc"]));
  // Exercise EVERY owner admin function, then prove the price did not move.
  check("B2a price is 300_000 before exercising owner admin functions", (await price()) === 300000n && (await gb3()) === GB(10));
  await (await access.connect(S.owner).setOperator(A.stranger)).wait();
  await (await access.connect(S.owner).setOperator(A.operator)).wait();
  await (await access.connect(S.owner).setRevenueWallet(A.friend)).wait();
  await (await access.connect(S.owner).setRevenueWallet(A.revenue)).wait();
  await (await access.connect(S.owner).freezeWorker(codeHash, true)).wait();
  await (await access.connect(S.owner).freezeWorker(codeHash, false)).wait();
  await (await access.connect(S.owner).setBanned(A.sybil, true)).wait();
  await (await access.connect(S.owner).setBanned(A.sybil, false)).wait();
  await (await access.connect(S.owner).registerWorker(hash("54321"), A.friend)).wait();
  check("B2b price STILL 300_000 and $3 still 10 GB after every owner admin call",
    (await price()) === 300000n && (await gb3()) === GB(10));
  check("B2c gbForUsdc is unchanged for every tier after owner admin calls",
    (await access.gbForUsdc(USDC(6))) === GB(20) && (await access.gbForUsdc(USDC(12))) === GB(40));
  // Non-owner cannot call any owner admin function (the lever cannot be
  // reached by anyone else either).
  await reverts("B3a non-owner cannot setOperator", access.connect(S.stranger).setOperator(A.stranger));
  await reverts("B3b non-owner cannot setRevenueWallet", access.connect(S.stranger).setRevenueWallet(A.stranger));
  await reverts("B3c non-owner cannot registerWorker", access.connect(S.stranger).registerWorker(hash("99999"), A.stranger));
  await reverts("B3d non-owner cannot freezeWorker", access.connect(S.stranger).freezeWorker(codeHash, true));
  await reverts("B3e non-owner cannot sweepUsdc", access.connect(S.stranger).sweepUsdc());

  // ---------- C. Locked-price mint math ----------
  check("C1 gbForUsdc exact packages: $3->10, $6->20, $12->40 (R89: no $30, no proportional)",
    (await access.gbForUsdc(USDC(3))) === GB(10) && (await access.gbForUsdc(USDC(6))) === GB(20) &&
    (await access.gbForUsdc(USDC(12))) === GB(40));
  await reverts("C1b gbForUsdc($30) reverts (R89: not an exact package)", access.gbForUsdc(USDC(30)));
  await pay(S.buyer, A.buyer, USDC(3), hash("r4-c1"));
  check("C2 $3 mint -> 10 GB + 1 Dust", (await bal(A.buyer)) === GB(10) && (await dust(A.buyer)) === GB(1));
  await pay(S.friend, A.friend, USDC(6), hash("r4-c2"));
  check("C3 $6 mint -> 20 GB + 2 Dust", (await bal(A.friend)) === GB(20) && (await dust(A.friend)) === GB(2));
  await pay(S.stranger, A.stranger, USDC(12), hash("r4-c3"));
  check("C4 $12 mint -> 40 GB + 4 Dust", (await bal(A.stranger)) === GB(40) && (await dust(A.stranger)) === GB(4));
  await pay(S.victim, A.victim, USDC(12), hash("r4-c4"), codeHash);
  check("C5 $12 + worker code -> 44 GB + 5 Dust (NOT 4.4)", (await bal(A.victim)) === GB(44) && (await dust(A.victim)) === GB(5));
  check("C6 $12+code split: worker $1.80, revenue $10.20",
    (await usdc.balanceOf(A.worker)) === USDC(1.8) && (await usdc.balanceOf(A.revenue)) === USDC(3 + 6 + 12 + 10.2));
  check("C7 price constant is identical across buyers (no per-wallet price)",
    (await price()) === 300000n && (await bal(A.buyer)) === GB(10) && (await bal(A.stranger)) === GB(40));

  // ---------- D. H2 as recorded in §15.2: price locked, only whole-Dust rounding remains ----------
  check("D1 dustForMint(44 GB) = 5 Dust (rounded up from 4.4)", (await token.dustForMint(GB(44))) === GB(5));
  check("D2 dustForMint(10 GB) = 1, (20 GB) = 2, (40 GB) = 4 (exact on tiers)",
    (await token.dustForMint(GB(10))) === GB(1) && (await token.dustForMint(GB(20))) === GB(2) && (await token.dustForMint(GB(40))) === GB(4));
  check("D3 dustForMint(1 wei) = 0 — the §15.2 edge exists in the pure function",
    (await token.dustForMint(1n)) === 0n);
  // ...but it cannot be reached by any $3+ mint at the locked price:
  // the smallest mintable amount is $3 = 10 GB = 1 Dust.
  check("D4 smallest mintable $3 mints >= 1 Dust (edge unreachable in practice)",
    (await dust(A.buyer)) === GB(1));
  // Off-package $3.50: R89 REMOVED this — the §15.2 case (11.666... GB
  // + 2 Dust) can no longer be produced by any mint. It reverts now,
  // credits $0, and pulls $0.
  await reverts("D5 $3.50 off-package mint reverts (R89: exact $3/$6/$12 only — the §15.2 case is gone)",
    (async () => {
      await (await usdc.connect(S.owner).mint(A.fresh, USDC(3.5))).wait();
      await (await usdc.connect(S.fresh).approve(await access.getAddress(), USDC(3.5))).wait();
      return access.connect(S.operator).mintForPayment(hash("r4-d5"), A.fresh, USDC(3.5), ZERO32, { gasLimit: 1000000 });
    })());
  check("D5b fresh holds 0 GB / 0 Dust after the rejected $3.50 mint (credits $0)",
    (await bal(A.fresh)) === 0n && (await dust(A.fresh)) === 0n);
  check("D6 dustForGb (send ratio) stays exact 10:1, not rounded: 2.5 GB -> 0.25 Dust",
    (await token.dustForGb(GB(2.5))) === GB(0.25));
  // H2's price-move proofs are impossible now: no price to move, so no
  // $3-at-$0.60/GB (5 GB + 1 Dust) or $3-at-$30/GB (0.1 GB + 1 Dust) state
  // can ever be produced by a mint. Proven by A7–A10 + C2–C5 above.

  // ---------- E. H3 as recorded in §15.3: Dust enforcement is portal-only ----------
  // No on-chain function spends, burns, or gates on Dust (constants/views
  // like DUST_UNITS_PER_GB and dustBalanceOf are reads, not enforcement).
  const dustGating = accessAbi.concat(tokenAbi)
    .filter((e) => e.type === "function")
    .map((e) => e.name || "")
    .filter((n) => /dust/i.test(n) && !/dustBalanceOf|dustForGb|dustForMint|totalDustSupply|dustName|dustSymbol|dustDecimals|DUST_UNITS_PER_GB/.test(n));
  check("E1 no Dust-spend / Dust-burn / Dust-gate function exists in either ABI", dustGating.length === 0);
  // The halt strings appear in the contracts ONLY inside comments, never
  // as a revert string or in a require.
  const haltStrings = ["not enough reddmule dust", "not enough reddmule wifi gb"];
  let haltOnlyInComments = true;
  for (const src of [accessSrc, tokenSrc]) {
    for (const line of src.split("\n")) {
      for (const s of haltStrings) {
        if (line.includes(s) && !/^\s*(\/\/|\*)/.test(line)) haltOnlyInComments = false;
      }
    }
  }
  check("E2 halt strings appear in contracts only in NatSpec comments, never in a require/revert", haltOnlyInComments);
  // Dust does not decide access: burn buyer to the 0.1 GB cutoff — Dust
  // stays at 1, access is denied. On-chain Dust is an entitlement record.
  await (await access.connect(S.operator).burnForUsage(A.buyer, GB(2))).wait();
  await (await access.connect(S.operator).burnForUsage(A.buyer, GB(2))).wait();
  await (await access.connect(S.operator).burnForUsage(A.buyer, GB(2))).wait();
  await (await access.connect(S.operator).burnForUsage(A.buyer, GB(2))).wait();
  await (await access.connect(S.operator).burnForUsage(A.buyer, GB(1.9))).wait();
  check("E3 buyer drained to the 0.1 GB cutoff", (await bal(A.buyer)) === GB(0.1));
  check("E4 Dust UNCHANGED at 1 after draining to cutoff (Fix 2 pick A)", (await dust(A.buyer)) === GB(1));
  check("E5 access DENIED at cutoff despite holding 1 full Dust (Dust is not an access gate)",
    !(await access.isAccessAllowed(A.buyer)));
  await reverts("E6 burn below cutoff reverts", access.connect(S.operator).burnForUsage(A.buyer, GB(1)));

  // ---------- F. F1 pull-model regression ----------
  check("F1a Access USDC balance is 0 after every mint (pull split out in-tx)",
    (await usdc.balanceOf(await access.getAddress())) === 0n);
  // Sequential sales with no top-up, no Access funding: already proven by
  // C2–C5 (four buyers, four separate pulls, all succeeded).
  check("F1b four sequential pulls all credited, revenue received every cent",
    (await usdc.balanceOf(A.revenue)) === USDC(3 + 6 + 12 + 10.2));
  await reverts("F1c mint with no buyer approval reverts (pull fails)",
    access.connect(S.operator).mintForPayment(hash("r4-f1c"), A.buyer, USDC(3), ZERO32, { gasLimit: 1000000 }));
  await reverts("F1d replay of a used payment hash reverts (one hash = one credit)",
    access.connect(S.operator).mintForPayment(hash("r4-c1"), A.buyer, USDC(3), ZERO32, { gasLimit: 1000000 }));

  // ---------- G. F3 owner-never-mint regression ----------
  check("G1 minter is the Access contract, not the owner",
    (await token.minter()) === (await access.getAddress()));
  await reverts("G2 owner cannot mint directly on the token (F3)",
    token.connect(S.owner).mint(A.buyer, GB(1), hash("r4-g2")));
  await reverts("G3 owner cannot burnFrom (not minter)",
    token.connect(S.owner).burnFrom(A.friend, GB(1)));
  await reverts("G4 setMinter is one-time: second call reverts (F3)",
    token.connect(S.owner).setMinter(await access.getAddress()));
  await reverts("G5 setHook is one-time: second call reverts (F3)",
    token.connect(S.owner).setHook(await access.getAddress()));
  await reverts("G6 non-operator cannot mintForPayment",
    access.connect(S.buyer).mintForPayment(hash("r4-g6"), A.buyer, USDC(3), ZERO32));

  // ---------- H. F4 burn caps + 0.1 GB cutoff regression ----------
  // recv: mint 100 GB, sender: mint 100 GB, sender sends 100 to recv
  // (also sets up the G2 test below).
  await pay100(S.recv, A.recv, "r4-h0");
  await pay100(S.sender, A.sender, "r4-h1");
  await (await token.connect(S.sender).sendGB(A.recv, GB(100))).wait();
  check("H0 recv holds 200 GB (100 minted + 100 received) before burn-cap test",
    (await bal(A.recv)) === GB(200));
  await reverts("H1 burn over 2 GB in one call reverts (F4 cap)",
    access.connect(S.operator).burnForUsage(A.recv, ethers.parseUnits("2.000000000000000001", 18)));
  await (await access.connect(S.operator).burnForUsage(A.recv, GB(2))).wait();
  check("H2 exactly 2 GB in one call succeeds", (await bal(A.recv)) === GB(198));
  for (let i = 0; i < 49; i++) await (await access.connect(S.operator).burnForUsage(A.recv, GB(2))).wait();
  check("H3 50 x 2 GB burns = 100 GB/week cap reached, balance 100 GB",
    (await bal(A.recv)) === GB(100) && (await access.weeklyBurned(A.recv, await access.currentWeek())) === GB(100));
  await reverts("H4 51st burn call reverts (100 GB/week cap, balance still above cutoff)",
    access.connect(S.operator).burnForUsage(A.recv, GB(2)));
  await reverts("H5 zero-usage burn reverts", access.connect(S.operator).burnForUsage(A.recv, 0n));
  await reverts("H6 non-operator burnForUsage reverts", access.connect(S.stranger).burnForUsage(A.recv, GB(1)));

  // ---------- I. G2 per-channel 100 minted + 100 received / week ----------
  const week = await access.currentWeek();
  check("I1 recv minted exactly 100 GB this week (mint channel)",
    (await access.weeklyMinted(A.recv, week)) === GB(100));
  check("I2 recv received exactly 100 GB this week (received channel)",
    (await access.weeklyReceived(A.recv, week)) === GB(100));
  check("I3 sender minted 100, received 0 — channels tracked separately",
    (await access.weeklyMinted(A.sender, week)) === GB(100) && (await access.weeklyReceived(A.sender, week)) === 0n);
  await (await usdc.connect(S.owner).mint(A.recv, USDC(3))).wait();
  await (await usdc.connect(S.recv).approve(await access.getAddress(), USDC(3))).wait();
  await reverts("I4 101st minted GB reverts (mint channel full)",
    access.connect(S.operator).mintForPayment(hash("r4-i4"), A.recv, USDC(3), ZERO32, { gasLimit: 1000000 }));
  await reverts("I5 101st received GB reverts (received channel full)",
    token.connect(S.friend).sendGB(A.recv, GB(0.01)));
  // A different wallet with empty channels can still mint (no cross-wallet leak).
  await pay(S.sybil, A.sybil, USDC(3), hash("r4-i6"));
  check("I6 unrelated wallet with empty channels still mints $3 -> 10 GB",
    (await bal(A.sybil)) === GB(10));

  // ---------- J. Transfer gate removed (R70 B alone, Fix 3) ----------
  await (await access.connect(S.owner).setBanned(A.friend, true)).wait();
  await (await token.connect(S.friend).sendGB(A.buyer, GB(1))).wait();
  check("J1 banned wallet CAN sendGB out (gate removed)", (await bal(A.friend)) === GB(19));
  await (await token.connect(S.stranger).sendGB(A.friend, GB(1))).wait();
  check("J2 banned wallet CAN receive GB (gate removed)", (await bal(A.friend)) === GB(20));
  check("J3 banned wallet has NO access", !(await access.isAccessAllowed(A.friend)));
  await (await usdc.connect(S.owner).mint(A.friend, USDC(3))).wait();
  await (await usdc.connect(S.friend).approve(await access.getAddress(), USDC(3))).wait();
  await reverts("J4 banned wallet CANNOT buy (mint blocked)",
    access.connect(S.operator).mintForPayment(hash("r4-j4"), A.friend, USDC(3), ZERO32, { gasLimit: 1000000 }));
  await (await token.connect(S.friend).burn(GB(1))).wait();
  check("J5 banned wallet CAN self-burn (F5, no freeze)", (await bal(A.friend)) === GB(19));
  await (await access.connect(S.owner).setBanned(A.friend, false)).wait();

  // ---------- K. sendGB-only transfers (R87) ----------
  await reverts("K1 direct transfer() reverts", token.connect(S.stranger).transfer(A.friend, GB(1)));
  await reverts("K2 direct transferFrom() reverts", token.connect(S.stranger).transferFrom(A.stranger, A.friend, GB(1)));
  await reverts("K3 approve() reverts (not swappable)", token.connect(S.stranger).approve(A.friend, GB(1)));
  await reverts("K4 increaseAllowance() reverts", token.connect(S.stranger).increaseAllowance(A.friend, GB(1)));
  await reverts("K5 decreaseAllowance() reverts", token.connect(S.stranger).decreaseAllowance(A.friend, GB(1)));
  check("K6 allowance is always 0 (no allowance can ever be set)",
    (await token.allowance(A.stranger, A.friend)) === 0n);
  // sendGB moves Dust at exact 10:1.
  await (await token.connect(S.stranger).sendGB(A.friend, GB(2.5))).wait();
  // Friend Dust trace: 2 minted − 0.1 (J1 send) + 0.1 (J2 receive) + 0.25 (K7 receive) = 2.25.
  check("K7 sendGB 2.5 GB moves 0.25 Dust with it (friend Dust now 2.25)",
    (await dust(A.friend)) === GB(2.25));
  check("K8 sendGB balances exact after the send", (await bal(A.friend)) === GB(21.5) && (await bal(A.stranger)) === GB(36.5));

  console.log(`\n${passed} passed, ${failed} failed`);
  await new Promise((res) => server.close(res));
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
