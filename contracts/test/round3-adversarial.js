// ROUND-3 INDEPENDENT RE-AUDIT adversarial tests — written by the round-3
// auditor, NOT by the fix author. Do not trust the fix author's suites:
// these checks are written from the rulings (R70 B alone, R72, R87,
// R88, G2=A) and from the contract source, and they assert behaviour the
// author suites do not cover (locked-price + Dust interaction,
// calendar-week boundary, Dust-invariant stress, cross-token wiring,
// gate-removal + weekly-limit interplay, sweep, self-transfer).
// Run: node test/round3-adversarial.js   (local Ganache only, no live chain)
const fs = require("fs");
const path = require("path");
const ganache = require("ganache");
const { ethers } = require("ethers");

const GB = (n) => ethers.parseUnits(String(n), 18);
const USDC = (n) => ethers.parseUnits(String(n), 6);
const ZERO32 = ethers.ZeroHash;
const WEEK = 7 * 24 * 3600;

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
  const names = ["owner","operator","revenue","buyer","friend","worker","stranger","victim","fresh","recv","sender2","sybil","attacker","bystander"];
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

  // pay(): buyer funds + approves, operator mints. Explicit gas limit:
  // the round-2 re-audit (§10.6) hit an ethers/Ganache estimation artifact
  // on retry-after-failure mints; an explicit limit sidesteps the harness.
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
  // Dust invariant claimed in ReddmuleToken header: dust >= floor(balance/10)
  const invariantHolds = async (addr) => {
    const b = await bal(addr); const d = await dust(addr);
    return d >= b / 10n;
  };

  // ---------- S. Send gate: direct ERC-20 disabled, sendGB only ----------
  await reverts("S1 direct transfer() reverts", token.connect(S.buyer).transfer(A.friend, GB(1)));
  await reverts("S2 direct transferFrom() reverts", token.connect(S.buyer).transferFrom(A.buyer, A.friend, GB(1)));
  await reverts("S3a approve() reverts", token.connect(S.buyer).approve(A.friend, GB(1)));
  await reverts("S3b increaseAllowance() reverts", token.connect(S.buyer).increaseAllowance(A.friend, GB(1)));
  await reverts("S3c decreaseAllowance() reverts", token.connect(S.buyer).decreaseAllowance(A.friend, GB(1)));
  check("S4 allowance is always 0", (await token.allowance(A.buyer, A.friend)) === 0n);

  // ---------- D. Dust minting incl. 44+5 ----------
  await pay(S.buyer, A.buyer, USDC(3), hash("r3-d1"));
  check("D1a $3 -> 10 GB + 1 Dust", (await bal(A.buyer)) === GB(10) && (await dust(A.buyer)) === GB(1));
  await pay(S.friend, A.friend, USDC(6), hash("r3-d2"));
  check("D1b $6 -> 20 GB + 2 Dust", (await bal(A.friend)) === GB(20) && (await dust(A.friend)) === GB(2));
  await pay(S.stranger, A.stranger, USDC(12), hash("r3-d3"));
  check("D1c $12 -> 40 GB + 4 Dust", (await bal(A.stranger)) === GB(40) && (await dust(A.stranger)) === GB(4));
  await pay(S.victim, A.victim, USDC(12), hash("r3-d4"), codeHash);
  check("D1d $12+code -> 44 GB + 5 Dust (NOT 4.4)", (await bal(A.victim)) === GB(44) && (await dust(A.victim)) === GB(5));
  check("D2a dustForMint(44 GB) = 5 Dust", (await token.dustForMint(GB(44))) === GB(5));
  check("D2b dustForMint(40 GB) = 4 Dust", (await token.dustForMint(GB(40))) === GB(4));
  check("D2c dustForMint(11.666.. GB) = 2 Dust (rounds up)", (await token.dustForMint(ethers.parseUnits("11.666666666666666666", 18))) === GB(2));
  check("D2d dustForMint(5 GB) = 1 Dust (0.5 rounds up)", (await token.dustForMint(GB(5))) === GB(1));
  check("D2e dustForMint(0.1 GB) = 1 Dust (0.01 rounds up)", (await token.dustForMint(GB(0.1))) === GB(1));
  check("D2f dustForMint(1 wei GB) = 0 Dust (exact-zero stays zero)", (await token.dustForMint(1n)) === 0n);
  check("D2g dustForGb(44 GB) = 4.4 Dust (sends stay exact 10:1)", (await token.dustForGb(GB(44))) === ethers.parseUnits("4.4", 18));

  // ---------- S (cont). sendGB moves Dust at exact ratio ----------
  await (await token.connect(S.friend).sendGB(A.recv, GB(10))).wait();
  check("S5 sendGB 10 GB moves exactly 1 Dust", (await bal(A.recv)) === GB(10) && (await dust(A.recv)) === GB(1)
    && (await bal(A.friend)) === GB(10) && (await dust(A.friend)) === GB(1));
  await (await token.connect(S.victim).sendGB(A.recv, GB(44))).wait();
  check("S6 full 44 GB send: sender keeps 0.6 Dust, receiver gets 4.4",
    (await bal(A.victim)) === 0n && (await dust(A.victim)) === ethers.parseUnits("0.6", 18)
    && (await bal(A.recv)) === GB(54) && (await dust(A.recv)) === ethers.parseUnits("5.4", 18));
  await reverts("S7 sendGB to zero address reverts", token.connect(S.buyer).sendGB(ethers.ZeroAddress, GB(1)));
  await reverts("S8 sendGB exceeding balance reverts", token.connect(S.buyer).sendGB(A.friend, GB(11)));
  await (await token.connect(S.buyer).sendGB(A.friend, 0n)).wait();
  check("S9 zero sendGB is a no-op success", (await bal(A.buyer)) === GB(10));
  // Dust invariant after fractional sends + a burn
  await (await token.connect(S.stranger).sendGB(A.recv, ethers.parseUnits("13.37", 18))).wait();
  await (await token.connect(S.stranger).burn(ethers.parseUnits("0.5", 18))).wait();
  check("D3a invariant holds for stranger after fractional send + self-burn", await invariantHolds(A.stranger));
  check("D3b invariant holds for recv after fractional receives", await invariantHolds(A.recv));
  check("D3c invariant holds for victim (0 GB, 0.6 Dust)", await invariantHolds(A.victim));
  check("D3d invariant holds for buyer", await invariantHolds(A.buyer));
  // D4 Dust stays on burn-for-usage (drain buyer to cutoff via operator)
  const dustBefore = await dust(A.buyer);
  for (let i = 0; i < 5; i++) await (await access.connect(S.operator).burnForUsage(A.buyer, GB(2))).wait();
  // buyer had 10 GB; 5x2 = 10 -> capped at burnable 9.9, last call burns 1.9
  check("D4a buyer drained to exactly 0.1 GB cutoff", (await bal(A.buyer)) === GB(0.1));
  check("D4b Dust UNCHANGED after burn-for-usage drain (Fix 2, pick A)", (await dust(A.buyer)) === dustBefore);
  check("D4c access false at exactly 0.1 GB", (await access.isAccessAllowed(A.buyer)) === false);
  await reverts("D4d burnForUsage at cutoff reverts", access.connect(S.operator).burnForUsage(A.buyer, GB(0.5)));
  // self-burn also leaves Dust
  const dStranger = await dust(A.stranger);
  await (await token.connect(S.stranger).burn(GB(1))).wait();
  check("D4e self-burn leaves Dust untouched", (await dust(A.stranger)) === dStranger);

  // ---------- G. Gate removal (Fix 3) + weekly limits still enforced ----------
  // banned buyer: victim currently holds 0 GB + 0.6 Dust; give victim fresh GB via a new mint first
  await pay(S.victim, A.victim, USDC(3), hash("r3-g0"));
  check("G0 victim re-funded to 10 GB (0.6 + 1 = 1.6 Dust)", (await bal(A.victim)) === GB(10) && (await dust(A.victim)) === ethers.parseUnits("1.6", 18));
  await (await access.connect(S.owner).setBanned(A.victim, true)).wait();
  await (await token.connect(S.victim).sendGB(A.fresh, GB(10))).wait();
  check("G1 BANNED wallet CAN sendGB its full balance to a fresh wallet (gate removed)",
    (await bal(A.fresh)) === GB(10) && (await bal(A.victim)) === 0n);
  check("G1b Dust moved with the banned send (1.6 - 1.0 = 0.6 left)", (await dust(A.victim)) === ethers.parseUnits("0.6", 18) && (await dust(A.fresh)) === GB(1));
  await (await token.connect(S.stranger).sendGB(A.victim, GB(1))).wait();
  check("G2 BANNED wallet CAN receive GB (gate removed)", (await bal(A.victim)) === GB(1));
  check("G2b banned wallet has NO access despite holding GB", (await access.isAccessAllowed(A.victim)) === false);
  await reverts("G3 banned wallet still BLOCKED from buying", (async () => {
    await (await usdc.connect(S.owner).mint(A.victim, USDC(3))).wait();
    await (await usdc.connect(S.victim).approve(await access.getAddress(), USDC(3))).wait();
    return access.connect(S.operator).mintForPayment(hash("r3-g3"), A.victim, USDC(3), ZERO32, { gasLimit: 1000000 });
  })());
  // hash NOT consumed by the failed mint: unban, retry same hash, succeeds
  await (await access.connect(S.owner).setBanned(A.victim, false)).wait();
  await (await access.connect(S.operator).mintForPayment(hash("r3-g3"), A.victim, USDC(3), ZERO32, { gasLimit: 1000000 })).wait();
  check("G3b failed (banned) mint did NOT consume the hash — retry after unban succeeds, victim 1 + 10 = 11 GB",
    (await bal(A.victim)) === GB(11));

  // Receiver weekly limit STILL enforced (this is NOT the removed gate)
  // fresh holds 10 received; top recv up: recv already received 10+44+13.37 = 67.37 GB this week.
  // Stranger only holds 24.13 GB, so fund them with $12+$6 (60 GB) first, then send 32.63 more -> 100.00.
  await pay(S.stranger, A.stranger, USDC(12), hash("r3-g6-fund-a"));
  await pay(S.stranger, A.stranger, USDC(6), hash("r3-g6-fund-b"));
  await (await token.connect(S.stranger).sendGB(A.recv, ethers.parseUnits("32.63", 18))).wait();
  check("G6a recv at exactly 100 GB received this week",
    (await access.weeklyReceived(A.recv, await access.currentWeek())) === GB(100));
  await reverts("G6b 101st received GB reverts (G2=A receiver limit REMAINS)",
    token.connect(S.stranger).sendGB(A.recv, GB(1)));
  await (await token.connect(S.stranger).sendGB(A.recv, 0n)).wait();
  check("G6c zero sendGB to an at-limit receiver SUCCEEDS (limit is inclusive: 100 + 0 <= 100)",
    (await bal(A.recv)) === ethers.parseUnits("100", 18));
  // Per-channel: recv received 100 but minted 0 -> can still mint 100
  await pay100(S.recv, A.recv, "r3-g7");
  check("G7 victim-of-transfer can still mint 100 GB (per-channel, F9 fixed)",
    (await access.weeklyMinted(A.recv, await access.currentWeek())) === GB(100));
  check("G7b mint did NOT add to weeklyReceived", (await access.weeklyReceived(A.recv, await access.currentWeek())) === GB(100));
  await reverts("G8 101st minted GB reverts", (async () => {
    await (await usdc.connect(S.owner).mint(A.recv, USDC(3))).wait();
    await (await usdc.connect(S.recv).approve(await access.getAddress(), USDC(3))).wait();
    return access.connect(S.operator).mintForPayment(hash("r3-g8"), A.recv, USDC(3), ZERO32, { gasLimit: 1000000 });
  })());
  check("G8b transfer-in did NOT add to weeklyMinted (recv minted = 100, not 200)",
    (await access.weeklyMinted(A.recv, await access.currentWeek())) === GB(100));

  // ---------- P. Price LOCKED at $0.30/GB forever (R88, picked 2026-12-29,
  // per R72) — the R70-mint-B price-setting function is REMOVED. H1 fixed. ----------
  check("P1 locked price is 300000 micro-USDC/GB ($0.30/GB)", (await access.PRICE_PER_GB_MICRO_USDC()) === 300000n);
  check("P1b gbForUsdc tiers at the locked price: $3 -> 10 GB, $6 -> 20 GB, $12 -> 40 GB", (await access.gbForUsdc(USDC(3))) === GB(10) && (await access.gbForUsdc(USDC(6))) === GB(20) && (await access.gbForUsdc(USDC(12))) === GB(40));
  const accessAbiNames = abi("AccessMetering_sol_AccessMetering.abi").map((e) => e.name || "");
  check("P2 no price setter in the ABI: no setPricePerGb, no pricePerGbMicroUsdc getter; PRICE_PER_GB_MICRO_USDC constant present", !accessAbiNames.includes("setPricePerGb") && !accessAbiNames.includes("pricePerGbMicroUsdc") && accessAbiNames.includes("PRICE_PER_GB_MICRO_USDC"));
  const oldSelector = ethers.id("setPricePerGb(uint256)").slice(0, 10);
  const oldCalldata = oldSelector + ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [600_000]).slice(2);
  await reverts("P3 raw call to the removed setPricePerGb selector reverts (no fallback)", provider.call({ to: await access.getAddress(), data: oldCalldata }));
  await pay(S.sender2, A.sender2, USDC(3), hash("r3-p2"));
  check("P4 $3 at the locked price mints 10 GB + 1 Dust (Dust:GB stays 10:1 on-package — no price move can invert it)", (await bal(A.sender2)) === GB(10) && (await dust(A.sender2)) === GB(1));
  await pay(S.sybil, A.sybil, USDC(3), hash("r3-p4"));
  check("P5 $3 mints 10 GB + 1 Dust for a second wallet too (price cannot differ per wallet)", (await bal(A.sybil)) === GB(10) && (await dust(A.sybil)) === GB(1));
  await pay(S.bystander, A.bystander, USDC(3), hash("r3-p5"));
  check("P6 $3 -> 10 GB + 1 Dust again; past mints unaffected (sender2 and sybil still 10 GB)",
    (await bal(A.bystander)) === GB(10) && (await bal(A.sender2)) === GB(10) && (await bal(A.sybil)) === GB(10));

  // ---------- B. Burn caps / cutoff ----------
  // recv balance: 54 + 13.37 + 32.63 received + 100 minted = 200 GB; burn 50 x 2 GB = 100 GB/week
  check("B0 recv balance is 200 GB before burn-cap test", (await bal(A.recv)) === GB(200));
  for (let i = 0; i < 50; i++) await (await access.connect(S.operator).burnForUsage(A.recv, GB(2))).wait();
  check("B2a 50 x 2 GB burns = 100 GB/week, balance now 100 GB",
    (await bal(A.recv)) === GB(100) && (await access.weeklyBurned(A.recv, await access.currentWeek())) === GB(100));
  await reverts("B2b 51st burn call reverts (100 GB/week cap, balance still above cutoff)",
    access.connect(S.operator).burnForUsage(A.recv, GB(2)));
  await reverts("B1 burnForUsage over 2 GB in one call reverts",
    access.connect(S.operator).burnForUsage(A.fresh, ethers.parseUnits("2.000000000000000001", 18)));
  await (await access.connect(S.operator).burnForUsage(A.fresh, GB(2))).wait();
  check("B1b exactly 2 GB in one call succeeds", (await bal(A.fresh)) === GB(8));
  await reverts("B4a owner cannot call token.burnFrom (not minter)", token.connect(S.owner).burnFrom(A.fresh, GB(1)));
  await reverts("B4b operator cannot call token.burnFrom (not minter)", token.connect(S.operator).burnFrom(A.fresh, GB(1)));
  await reverts("B5a non-operator burnForUsage reverts", access.connect(S.stranger).burnForUsage(A.fresh, GB(1)));
  await reverts("B5b zero-usage burn reverts", access.connect(S.operator).burnForUsage(A.fresh, 0n));

  // ---------- R. Replay / double-spend / pull binding ----------
  await reverts("R1 same payment hash twice reverts", (async () => {
    await (await usdc.connect(S.owner).mint(A.bystander, USDC(3))).wait();
    await (await usdc.connect(S.bystander).approve(await access.getAddress(), USDC(3))).wait();
    return access.connect(S.operator).mintForPayment(hash("r3-p5"), A.bystander, USDC(3), ZERO32, { gasLimit: 1000000 });
  })());
  // failed mint (no approval) does not consume hash; retry succeeds
  await reverts("R2a mint with no approval reverts (pull fails)", access.connect(S.operator).mintForPayment(hash("r3-r2"), A.attacker, USDC(3), ZERO32, { gasLimit: 1000000 }));
  await pay(S.attacker, A.attacker, USDC(3), hash("r3-r2"));
  check("R2b same hash retries successfully after failed pull (hash not consumed), attacker exactly 10 GB",
    (await bal(A.attacker)) === GB(10));
  // operator names a different buyer than the approver: pull is from the NAMED buyer
  await (await usdc.connect(S.owner).mint(A.bystander, USDC(3))).wait();
  await (await usdc.connect(S.bystander).approve(await access.getAddress(), USDC(3))).wait();
  await reverts("R4 mint naming a non-approving buyer reverts (pull binds to named buyer)",
    access.connect(S.operator).mintForPayment(hash("r3-r4"), A.attacker, USDC(3), ZERO32, { gasLimit: 1000000 }));
  // double-spend: send the same GB twice
  await (await token.connect(S.attacker).sendGB(A.fresh, GB(6))).wait();
  await reverts("R5 second send of the same GB reverts (balance already moved)",
    token.connect(S.attacker).sendGB(A.fresh, GB(6)));
  check("R5b attacker kept 4 GB, fresh gained exactly 6", (await bal(A.attacker)) === GB(4) && (await bal(A.fresh)) === GB(14));
  // F2 residual: invented nonce + real approval still mints (operator-chosen buyer)
  await pay(S.bystander, A.bystander, USDC(3), hash("invented-" + Date.now()));
  check("R3 F2-residual: invented nonce + buyer approval mints (operator trust remains)",
    (await bal(A.bystander)) === GB(20));

  // ---------- O. Owner can never mint / wiring validation ----------
  await reverts("O1 owner cannot mint directly (not minter)", token.connect(S.owner).mint(A.fresh, GB(1), hash("r3-o1")));
  await reverts("O2a setMinter second call reverts (one-time)", token.connect(S.owner).setMinter(await access.getAddress()));
  await reverts("O2b setHook second call reverts (one-time)", token.connect(S.owner).setHook(await access.getAddress()));
  // cross-token wiring: deploy a second token + access, try to wire token1 to access2
  const token2 = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", S.owner, [A.owner]);
  const access2 = await deploy("AccessMetering_sol_AccessMetering.abi", "AccessMetering_sol_AccessMetering.bin",
    S.owner, [await usdc.getAddress(), await token2.getAddress(), A.operator, A.revenue]);
  await reverts("O2c setMinter to Access wired to a DIFFERENT token reverts (G1)",
    token2.connect(S.owner).setMinter(await access.getAddress()));
  await reverts("O2d setMinter to MockUSDC reverts (no token())",
    token2.connect(S.owner).setMinter(await usdc.getAddress()));
  await reverts("O3a setHook to an EOA reverts", token2.connect(S.owner).setHook(A.attacker));
  await (await token2.connect(S.owner).setMinter(await access2.getAddress())).wait();
  await (await token2.connect(S.owner).setHook(await access2.getAddress())).wait();
  check("O3b correct wiring of token2 still works after failed attempts", (await token2.minter()) === (await access2.getAddress()));
  // sweep: strand USDC in Access, sweep it; non-owner cannot; zero balance reverts
  await (await usdc.connect(S.owner).mint(await access.getAddress(), USDC(5))).wait();
  await reverts("O4a non-owner sweepUsdc reverts", access.connect(S.operator).sweepUsdc());
  const revBefore = await usdc.balanceOf(A.revenue);
  await (await access.connect(S.owner).sweepUsdc()).wait();
  check("O4b owner sweep moves stranded $5 to revenue wallet", (await usdc.balanceOf(A.revenue)) === revBefore + USDC(5));
  check("O4c sweep leaves GB/Dust untouched (recv 100 GB + 20 Dust: 10 received Dust + 10 minted Dust)",
    (await bal(A.recv)) === GB(100) && (await dust(A.recv)) === GB(20));
  await reverts("O4d sweep on zero balance reverts", access.connect(S.owner).sweepUsdc());

  // ---------- C. Commission ----------
  // fresh worker code for a clean commission check
  const code2 = hash("54321");
  await (await access.connect(S.owner).registerWorker(code2, A.worker)).wait();
  const wBefore = await usdc.balanceOf(A.worker);
  const rBefore = await usdc.balanceOf(A.revenue);
  await pay(S.fresh, A.fresh, USDC(12), hash("r3-c1"), code2);
  check("C1 $12+code: worker +$1.80, revenue +$10.20",
    (await usdc.balanceOf(A.worker)) === wBefore + USDC(1.8) &&
    (await usdc.balanceOf(A.revenue)) === rBefore + USDC(10.2));
  check("C1b fresh gained 44 GB ($12 -> 40 + 4 bonus)", (await bal(A.fresh)) === GB(14 + 44));
  await reverts("C3a worker==buyer mint reverts", (async () => {
    const code3 = hash("99999");
    await (await access.connect(S.owner).registerWorker(code3, A.worker)).wait();
    await (await usdc.connect(S.owner).mint(A.worker, USDC(3))).wait();
    await (await usdc.connect(S.worker).approve(await access.getAddress(), USDC(3))).wait();
    return access.connect(S.operator).mintForPayment(hash("r3-c3"), A.worker, USDC(3), code3, { gasLimit: 1000000 });
  })());
  // frozen code: locked wallet keeps +10%, new wallet blocked
  await (await access.connect(S.owner).freezeWorker(code2, true)).wait();
  await pay(S.fresh, A.fresh, USDC(3), hash("r3-c4"), code2);
  check("C3b frozen code still works for the LOCKED wallet (R62): +11 GB ($3 -> 10 + 1 bonus)", (await bal(A.fresh)) === GB(14 + 44 + 11));
  await reverts("C3c frozen code blocks a NEW wallet", (async () => {
    await (await usdc.connect(S.owner).mint(A.bystander, USDC(3))).wait();
    await (await usdc.connect(S.bystander).approve(await access.getAddress(), USDC(3))).wait();
    return access.connect(S.operator).mintForPayment(hash("r3-c3c"), A.bystander, USDC(3), code2, { gasLimit: 1000000 });
  })());

  // ---------- W. Calendar-week boundary (F8, still open) ----------
  // sender2 minted 10 GB this week (week W). Advance >7 days: same wallet can mint again.
  const weekBefore = await access.currentWeek();
  await provider.send("evm_increaseTime", [WEEK + 1]);
  await provider.send("evm_mine", []);
  const weekAfter = await access.currentWeek();
  check("W1 time travel moved to a later calendar week", weekAfter > weekBefore);
  await pay(S.sender2, A.sender2, USDC(3), hash("r3-w1"));
  check("W2 calendar-week: sender2 held 10 GB, mints 10 more in the new week = 20 GB (F8 open)",
    (await bal(A.sender2)) === GB(20)
    && (await access.weeklyMinted(A.sender2, weekAfter)) === GB(10));

  // ---------- G6. Self-transfer inflates weeklyReceived (informational) ----------
  const wrBefore = await access.weeklyReceived(A.fresh, await access.currentWeek());
  await (await token.connect(S.fresh).sendGB(A.fresh, GB(1))).wait();
  check("G6 self-transfer adds to own weeklyReceived (informational, self-grief only)",
    (await access.weeklyReceived(A.fresh, await access.currentWeek())) === wrBefore + GB(1));

  // ---------- Final invariants ----------
  check("Z1 totalSupply equals sum of all tested balances (no GB created/destroyed off-ledger)",
    (await token.totalSupply()) === (await bal(A.buyer)) + (await bal(A.friend)) + (await bal(A.stranger))
      + (await bal(A.victim)) + (await bal(A.fresh)) + (await bal(A.recv)) + (await bal(A.sender2))
      + (await bal(A.sybil)) + (await bal(A.bystander)) + (await bal(A.attacker)));
  const allAddrs = [A.buyer, A.friend, A.stranger, A.victim, A.fresh, A.recv, A.sender2, A.sybil, A.bystander, A.attacker];
  let invOk = true;
  for (const a of allAddrs) if (!(await invariantHolds(a))) invOk = false;
  check("Z2 Dust invariant (dust >= floor(balance/10)) holds for EVERY wallet at end of run", invOk);
  check("Z3 no freeze function exists in either ABI",
    !abi("ReddmuleToken_sol_ReddmuleToken.abi").some((e) => e.name && /freeze/i.test(e.name) && e.type === "function")
    && !abi("AccessMetering_sol_AccessMetering.abi").some((e) => e.name === "freeze" || e.name === "freezeBalance"));
  check("Z4 official USDC constant is the corrected 40-hex address",
    (await access.OFFICIAL_USDC()) === "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359");
  check("Z5 Access USDC balance is 0 after all mints (pull split out in-tx)",
    (await usdc.balanceOf(await access.getAddress())) === 0n);

  console.log(`\n${passed} passed, ${failed} failed`);
  await server.close();
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
