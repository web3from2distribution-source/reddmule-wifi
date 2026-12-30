// ROUND-6 INDEPENDENT RE-AUDIT adversarial suite — GBToken -> ReddmuleToken rename.
// Written fresh by the round-6 auditor (did NOT do the rename).
// Proves, from scratch: the rename is complete and behavior-preserving —
// token name() = "Reddmule Token", symbol() = "RDM", decimals 18, Dust
// name/symbol unchanged, NO GBToken contract/file/ABI/bytecode remains,
// exact $3/$6/$12 minting still works with correct Dust, non-exact amounts
// still revert and credit $0, and the key prior fixes still hold (F1 pull
// model, F3 owner-never-mint + one-time wiring + G1 wiring validation,
// F4 burn caps, 0.1 GB cutoff, G2 per-channel weekly limits, transfer gate
// removed, R38 hash-reuse, R88 price locked $0.30/GB, R87 Dust rules).
// Local Ganache only, no live chain. Run: node test/round6-adversarial.js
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
function bin(file) { return fs.readFileSync(path.join(__dirname, "..", "build", file), "utf8").trim(); }
function hexOfAscii(s) { return Buffer.from(s, "utf8").toString("hex"); }
// The optimizer (200 runs) stores constant-string getter literals NOT as plain
// ASCII but bit-shifted: e.g. name() is shl(0x91, 0x2932b23236bab632902a37b5b2b7)
// where 0x2932... is "Reddmule Token" >> 1; dustSymbol() is shl(0xda,
// 0x14911554d5) where 0x14911554d5 is "RDUST" >> 2. So a bytecode search must
// accept the plain form or the >>1 / >>2 forms. (Verified against the solc
// --asm output for this exact build; the on-chain name()/symbol() calls in
// R6-1 are the ground truth.)
function encodings(s) {
  const v = BigInt("0x" + hexOfAscii(s));
  return [hexOfAscii(s), (v >> 1n).toString(16), (v >> 2n).toString(16)];
}
function binHas(bin, s) { return encodings(s).some((e) => bin.includes(e)); }

async function main() {
  const server = ganache.server({ wallet: { totalAccounts: 16 }, logging: { quiet: true } });
  await new Promise((res) => server.listen(8547, res));
  const provider = new ethers.JsonRpcProvider("http://127.0.0.1:8547");
  const [owner, operator, revenue, b3, b6, b12, b12c, worker, victim, attacker, f6, recv, sender2, seq2, stranger, seq3] =
    await Promise.all(Array.from({ length: 16 }, (_, i) => provider.getSigner(i)));
  const A = {};
  for (const [k, s] of Object.entries({ owner, operator, revenue, b3, b6, b12, b12c, worker, victim, attacker, f6, recv, sender2, seq2, stranger, seq3 })) A[k] = await s.getAddress();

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
  const codeHash = hash("R6CODE");
  await (await access.connect(owner).registerWorker(codeHash, A.worker)).wait();

  const pay = async (signer, addr, amt, h, code = ZERO32) => {
    await (await usdc.connect(owner).mint(addr, amt)).wait();
    await (await usdc.connect(signer).approve(await access.getAddress(), amt)).wait();
    await (await access.connect(operator).mintForPayment(h, addr, amt, code)).wait();
  };

  // ---- R6-1. The rename: on-chain identity ----
  check("R6-1a name() = 'Reddmule Token'", (await token.name()) === "Reddmule Token");
  check("R6-1b symbol() = 'RDM'", (await token.symbol()) === "RDM");
  check("R6-1c decimals() = 18", (await token.decimals()) === 18n);
  check("R6-1d dustName() = 'Reddmule Dust' (unchanged)", (await token.dustName()) === "Reddmule Dust");
  check("R6-1e dustSymbol() = 'RDUST' (unchanged)", (await token.dustSymbol()) === "RDUST");
  check("R6-1f dustDecimals() = 18", (await token.dustDecimals()) === 18n);
  check("R6-1g totalSupply starts at 0, totalDustSupply starts at 0",
    (await token.totalSupply()) === 0n && (await token.totalDustSupply()) === 0n);

  // ---- R6-2. No GBToken remains: ABI, bytecode, build dir, source dir ----
  const tokenAbi = abi("ReddmuleToken_sol_ReddmuleToken.abi");
  const accessAbi = abi("AccessMetering_sol_AccessMetering.abi");
  const tokenBin = bin("ReddmuleToken_sol_ReddmuleToken.bin");
  const accessBin = bin("AccessMetering_sol_AccessMetering.bin");
  check("R6-2a no 'GBToken' string in either contract ABI",
    !JSON.stringify(tokenAbi).includes("GBToken") && !JSON.stringify(accessAbi).includes("GBToken"));
  check("R6-2b no 'RMGB' string in either contract ABI",
    !JSON.stringify(tokenAbi).includes("RMGB") && !JSON.stringify(accessAbi).includes("RMGB"));
  check("R6-2c no 'GBToken' / 'RMGB' / 'Reddmule Wi-Fi GB' in either bytecode (any optimizer encoding)",
    !binHas(tokenBin, "GBToken") && !binHas(accessBin, "GBToken") &&
    !binHas(tokenBin, "RMGB") && !binHas(accessBin, "RMGB") &&
    !binHas(tokenBin, "Reddmule Wi-Fi GB") && !binHas(accessBin, "Reddmule Wi-Fi GB"));
  check("R6-2d new revert string IS in Access bytecode ('token is not ReddmuleToken')",
    accessBin.includes(hexOfAscii("token is not ReddmuleToken")));
  check("R6-2e new ERC-20 name/symbol ARE in token bytecode (optimizer-shifted encodings)",
    binHas(tokenBin, "Reddmule Token") && binHas(tokenBin, "RDM") &&
    binHas(tokenBin, "Reddmule Dust") && binHas(tokenBin, "RDUST"));
  const buildFiles = fs.readdirSync(path.join(__dirname, "..", "build"));
  const accessSrc = fs.readFileSync(path.join(__dirname, "..", "AccessMetering.sol"), "utf8");
  const tokenSrc = fs.readFileSync(path.join(__dirname, "..", "ReddmuleToken.sol"), "utf8");
  check("R6-2f IReddmuleTokenCheck in Access source + artifact, IGBTokenCheck gone everywhere",
    accessSrc.includes("IReddmuleTokenCheck") && !accessSrc.includes("IGBTokenCheck") &&
    !tokenSrc.includes("IGBTokenCheck") &&
    fs.existsSync(path.join(__dirname, "..", "build", "AccessMetering_sol_IReddmuleTokenCheck.abi")) &&
    !buildFiles.some((f) => f.includes("IGBTokenCheck")));
  check("R6-2g no GBToken artifact in build/ (14 files, all ReddmuleToken/Access/Mock)",
    buildFiles.length === 14 && !buildFiles.some((f) => f.includes("GBToken")));
  check("R6-2h GBToken.sol file does not exist; ReddmuleToken.sol does",
    !fs.existsSync(path.join(__dirname, "..", "GBToken.sol")) &&
    fs.existsSync(path.join(__dirname, "..", "ReddmuleToken.sol")));
  check("R6-2i token contract reports its own name via ABI: 'name' is a constant string getter",
    tokenAbi.some((f) => f.type === "function" && f.name === "name" && f.stateMutability === "view"));
  check("R6-2j sendGB / dustForMint / dustForGb / mint / burnFrom all still present in token ABI",
    ["sendGB", "dustForMint", "dustForGb", "mint", "burnFrom", "burn"].every((n) =>
      tokenAbi.some((f) => f.type === "function" && f.name === n)));

  // ---- R6-3. Exact packages still mint with correct Dust (R87/R89) ----
  await pay(b3, A.b3, USDC(3), hash("r6-b3"));
  check("R6-3a $3 -> 10 GB + 1 Dust", (await token.balanceOf(A.b3)) === GB(10) && (await token.dustBalanceOf(A.b3)) === GB(1));
  await pay(b6, A.b6, USDC(6), hash("r6-b6"));
  check("R6-3b $6 -> 20 GB + 2 Dust", (await token.balanceOf(A.b6)) === GB(20) && (await token.dustBalanceOf(A.b6)) === GB(2));
  await pay(b12, A.b12, USDC(12), hash("r6-b12"));
  check("R6-3c $12 -> 40 GB + 4 Dust", (await token.balanceOf(A.b12)) === GB(40) && (await token.dustBalanceOf(A.b12)) === GB(4));
  await pay(b12c, A.b12c, USDC(12), hash("r6-b12c"), codeHash);
  check("R6-3d $12 + code -> 44 GB + 5 Dust (bonus Dust rounds UP, not 4.4)",
    (await token.balanceOf(A.b12c)) === GB(44) && (await token.dustBalanceOf(A.b12c)) === GB(5));
  check("R6-3e code sale split: worker $1.80, revenue $10.20 on the $12 code sale",
    (await usdc.balanceOf(A.worker)) === USDC(1.8) &&
    (await usdc.balanceOf(A.revenue)) === USDC(3 + 6 + 12 + 10.2));
  check("R6-3f dustForGb exact 10:1 (44 GB -> 4.4 Dust), dustForMint rounds up (44 GB -> 5 Dust)",
    (await token.dustForGb(GB(44))) === ethers.parseUnits("4.4", 18) &&
    (await token.dustForMint(GB(44))) === GB(5));
  check("R6-3g totalSupply / totalDustSupply track mints: 114 GB, 12 Dust",
    (await token.totalSupply()) === GB(114) && (await token.totalDustSupply()) === GB(12));

  // ---- R6-4. Non-exact amounts still revert, credit $0, pull $0, hash stays usable (R89) ----
  for (const amt of [11.9, 13, 3.01, 2.99]) {
    const w = ethers.Wallet.createRandom().connect(provider);
    await (await owner.sendTransaction({ to: w.address, value: ethers.parseEther("0.05") })).wait();
    const h = hash("r6-bad-" + amt);
    await (await usdc.connect(owner).mint(w.address, USDC(amt))).wait();
    await (await usdc.connect(w).approve(await access.getAddress(), USDC(amt))).wait();
    await reverts(`R6-4a $${amt} mint reverts`, access.connect(operator).mintForPayment(h, w.address, USDC(amt), ZERO32));
    check(`R6-4b $${amt}: $0 GB, $0 pulled, hash unused`,
      (await token.balanceOf(w.address)) === 0n &&
      (await usdc.balanceOf(w.address)) === USDC(amt) &&
      (await access.paymentHashUsed(h)) === false);
    await (await usdc.connect(owner).mint(w.address, USDC(12))).wait();
    await (await usdc.connect(w).approve(await access.getAddress(), USDC(12))).wait();
    await (await access.connect(operator).mintForPayment(h, w.address, USDC(12), ZERO32)).wait();
    check(`R6-4c same hash after failed $${amt} mints exact $12 -> 40 GB`,
      (await token.balanceOf(w.address)) === GB(40));
  }
  await reverts("R6-4d gbForUsdc($11.90) reverts", access.gbForUsdc(USDC(11.9)));
  await reverts("R6-4e gbForUsdc($13) reverts", access.gbForUsdc(USDC(13)));

  // ---- R6-5. Prior fixes re-proven ----
  // F3: owner never mints; wiring is one-time.
  check("R6-5a minter is Access, not owner (F3)", (await token.minter()) === (await access.getAddress()));
  check("R6-5b hook is Access (F3)", (await token.hook()) === (await access.getAddress()));
  await reverts("R6-5c owner cannot mint directly (F3)", token.connect(owner).mint(A.victim, GB(1), hash("r6-f3")));
  await reverts("R6-5d setMinter is one-time (F3)", token.connect(owner).setMinter(await access.getAddress()));
  await reverts("R6-5e setHook is one-time (F3)", token.connect(owner).setHook(await access.getAddress()));
  // G1: wiring validation — a fresh token refuses a non-Access minter/hook.
  const token2 = await deploy("ReddmuleToken_sol_ReddmuleToken.abi", "ReddmuleToken_sol_ReddmuleToken.bin", owner, [A.owner]);
  await reverts("R6-5f setMinter(MockUSDC) reverts — not Access for this token (G1)",
    token2.connect(owner).setMinter(await usdc.getAddress()));
  await reverts("R6-5g setMinter(EOA) reverts — not a contract (G1)",
    token2.connect(owner).setMinter(A.stranger));
  await reverts("R6-5h setHook(MockUSDC) reverts (G1)", token2.connect(owner).setHook(await usdc.getAddress()));
  check("R6-5i fresh token still has minter/hook address(0) after failed wiring (G1 fail-closed)",
    (await token2.minter()) === ethers.ZeroAddress && (await token2.hook()) === ethers.ZeroAddress);
  await reverts("R6-5j mint on unwired token reverts — minter is address(0) (F3)",
    token2.connect(owner).mint(A.victim, GB(1), hash("r6-unwired")));
  // F1/F2 pull model: invented hash with no funds/approval reverts; mint-to-attacker pulls from attacker.
  await reverts("R6-5k invented hash, no funds/approval reverts (F1/F2)",
    access.connect(operator).mintForPayment(hash("r6-invented"), A.seq3, USDC(12), ZERO32));
  await (await usdc.connect(owner).mint(A.attacker, USDC(0))).wait(); // attacker holds $0
  await reverts("R6-5l mint naming an unfunded buyer reverts — nothing to pull (F1)",
    access.connect(operator).mintForPayment(hash("r6-attacker"), A.attacker, USDC(12), ZERO32));
  // R38: hash reuse reverts.
  await reverts("R6-5m reuse of a used payment hash reverts (R38)",
    access.connect(operator).mintForPayment(hash("r6-b3"), A.b3, USDC(3), ZERO32));
  // R88: price locked $0.30/GB — constant, no setter anywhere.
  check("R6-5n PRICE_PER_GB_MICRO_USDC == 300000 ($0.30/GB, R88)", (await access.PRICE_PER_GB_MICRO_USDC()) === 300000n);
  check("R6-5o no price setter / setPrice in the Access ABI (R88)",
    !accessAbi.some((f) => f.type === "function" && /price/i.test(f.name) && f.name !== "PRICE_PER_GB_MICRO_USDC"));
  check("R6-5p no MIN_BUY / tier / fallback / excess function in the Access ABI (R89)",
    !accessAbi.some((f) => f.type === "function" && /MIN_BUY|tier|fallback|excess/i.test(f.name)));
  // R87: direct ERC-20 moves stay disabled; Dust moves only via sendGB.
  await reverts("R6-5q direct transfer() reverts (R87)", token.connect(b12).transfer(A.victim, GB(1)));
  await reverts("R6-5r direct transferFrom() reverts (R87)", token.connect(b12).transferFrom(A.b12, A.victim, GB(1)));
  await reverts("R6-5s direct approve() reverts (R87)", token.connect(b12).approve(A.victim, GB(1)));
  // F4 burn caps + 0.1 GB cutoff, and Dust STAYS on burn (R87 Fix 2).
  await pay(seq2, A.seq2, USDC(12), hash("r6-seq2"));
  await reverts("R6-5t burnForUsage > 2 GB in one call reverts (F4)",
    access.connect(operator).burnForUsage(A.seq2, GB(2.01)));
  const dustBefore = await token.dustBalanceOf(A.seq2);
  await (await access.connect(operator).burnForUsage(A.seq2, GB(2))).wait();
  check("R6-5u burn 2 GB leaves Dust untouched (R87 Fix 2: Dust stays on burn)",
    (await token.dustBalanceOf(A.seq2)) === dustBefore && dustBefore === GB(4));
  for (let i = 0; i < 18; i++) await (await access.connect(operator).burnForUsage(A.seq2, GB(2))).wait(); // 2 left
  await (await access.connect(operator).burnForUsage(A.seq2, GB(1.9))).wait(); // 0.1 left
  check("R6-5v burn stops at exactly the 0.1 GB cutoff", (await token.balanceOf(A.seq2)) === GB(0.1));
  check("R6-5w Dust still 4 after burning to the cutoff", (await token.dustBalanceOf(A.seq2)) === GB(4));
  await reverts("R6-5x burn at the cutoff reverts", access.connect(operator).burnForUsage(A.seq2, GB(0.5)));
  check("R6-5y isAccessAllowed false at the cutoff (0.1 GB)", (await access.isAccessAllowed(A.seq2)) === false);
  // G2 per-channel weekly limits: mint channel 100 GB/week; transfers-in do NOT fill the mint channel.
  await pay(f6, A.f6, USDC(12), hash("r6-f6a"));
  await pay(f6, A.f6, USDC(12), hash("r6-f6b")); // 80 GB minted
  await reverts("R6-5z $12 mint over 100 GB/week minted limit reverts (G2)",
    access.connect(operator).mintForPayment(hash("r6-f6c"), A.f6, USDC(12), ZERO32));
  // Receiver channel: f6 (80 GB minted) can still RECEIVE 100 GB — mints do not count as received.
  await pay(sender2, A.sender2, USDC(12), hash("r6-s2a"));
  await pay(sender2, A.sender2, USDC(12), hash("r6-s2b"));
  await pay(sender2, A.sender2, USDC(6), hash("r6-s2c")); // sender2 holds 100 GB
  await (await token.connect(sender2).sendGB(A.f6, GB(100))).wait();
  check("R6-5aa receiver with 80 GB minted can still receive 100 GB — channels independent (G2/F9)",
    (await token.balanceOf(A.f6)) === GB(180));
  await reverts("R6-5ab one more GB to a receiver at the 100 GB/week received limit reverts (G2)",
    token.connect(b3).sendGB(A.f6, GB(1)));
  // Transfer gate removed (R70 B): banned wallet CAN send and CAN receive.
  await pay(victim, A.victim, USDC(12), hash("r6-victim"));
  await (await access.connect(owner).setBanned(A.victim, true)).wait();
  await reverts("R6-5ac banned wallet cannot buy (mint reverts)",
    access.connect(operator).mintForPayment(hash("r6-victim2"), A.victim, USDC(12), ZERO32));
  check("R6-5ad banned wallet cannot access", (await access.isAccessAllowed(A.victim)) === false);
  await (await token.connect(victim).sendGB(A.attacker, GB(5))).wait();
  check("R6-5ae banned wallet CAN send GB (gate removed, R70 B)", (await token.balanceOf(A.attacker)) === GB(5));
  check("R6-5af banned send moved Dust too: victim Dust 4 -> 3.5 after sending 5 GB",
    (await token.dustBalanceOf(A.victim)) === ethers.parseUnits("3.5", 18) &&
    (await token.dustBalanceOf(A.attacker)) === ethers.parseUnits("0.5", 18));
  await (await token.connect(b3).sendGB(A.victim, GB(1))).wait();
  check("R6-5ag banned wallet CAN receive GB (gate removed, R70 B)",
    (await token.balanceOf(A.victim)) === GB(36) &&
    (await token.dustBalanceOf(A.victim)) === ethers.parseUnits("3.6", 18));
  // Dust moves with GB on send at exact 10:1.
  const dustB3Before = await token.dustBalanceOf(A.b3);
  await (await token.connect(b3).sendGB(A.stranger, GB(5))).wait();
  check("R6-5ah send 5 GB moves exactly 0.5 Dust (R87 10:1)",
    (await token.dustBalanceOf(A.b3)) === dustB3Before - ethers.parseUnits("0.5", 18) &&
    (await token.dustBalanceOf(A.stranger)) === ethers.parseUnits("0.5", 18));
  // Self-burn leaves Dust (R87 Fix 2) — victim burns own GB.
  await (await token.connect(victim).burn(GB(1))).wait();
  check("R6-5ai self-burn 1 GB leaves Dust untouched (victim Dust still 3.6)",
    (await token.dustBalanceOf(A.victim)) === ethers.parseUnits("3.6", 18) && (await token.balanceOf(A.victim)) === GB(35));

  console.log(`\n${passed} passed, ${failed} failed`);
  await new Promise((res) => server.close(res));
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
