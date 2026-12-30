// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Reddmule Token (Contract 1 of 2, v2)
/// @author Miles (Muse) — draft for Polygon mainnet ONLY (no testnet rehearsal, user decision 2026-12-29)
/// @notice Reddmule Token: 1 token = 1 GB of Wi-Fi transit, 18 decimals.
///   Renamed 2026-12-30 from GBToken ("Reddmule Wi-Fi GB" / "RMGB") to
///   ReddmuleToken ("Reddmule Token" / "RDM") — wording only, no logic
///   change (price, Dust, caps unchanged). See AUDIT.md §20.
///   Fungible and divisible: 0.1 GB, 0.37 GB, 2.5 GB are all sendable.
///   This is the GB itself. The hash is NOT the GB — the hash is the
///   proof/receipt for a mint, transfer or burn (see AccessMetering).
///
/// @dev R87 REDDMULE DUST (picked 2026-12-29): a second balance lives
///   on THIS contract — Reddmule Dust, 0.1 Dust per 1 GB of Wi-Fi GB
///   (10:1, hardcoded). Dust is a second token balance representing
///   entitlement to cell data, NOT actual cellular bytes inside a
///   token (a token cannot carry radio/internet data; the actual cell
///   data lives off-chain — Citrus eSIM / server reserve). Dust is
///   minted together with GB at purchase, in the same transaction:
///   $3 -> 10 GB + 1 Dust, $6 -> 20 GB + 2 Dust, $12 -> 40 GB + 4 Dust
///   (mint() below mints Dust with dustForMint(): exact 10:1, rounded
///   UP to whole Dust — the bonus GB carries Dust too, so $12 + code
///   -> 44 GB + 5 Dust, NOT 4.4: the bonus 4 GB carries 1 Dust,
///   rounded up from 0.4. Dust is minted in whole units only; the
///   only fractional-Dust mint possible is the bonus case (44 GB ->
///   5 Dust) — R89 (picked 2026-12-30) removed off-package mints,
///   so a $3.50 -> 11.666 GB mint no longer exists. Sends still move
///   Dust at the exact 10:1 ratio via dustForGb() — only the MINT
///   rounds up.)
///   Dust moves automatically with GB on every send, at the same
///   10:1 ratio — a send reverts if the sender lacks the Dust for it.
///   Dust is sendable but NOT swappable or withdrawable: there is no
///   DEX swap, no approve to another contract, and no cash-out for
///   USDC — the only ways Dust (or GB) leaves a wallet are a
///   contract-approved send (sendGB) or burn-for-usage. Direct
///   ERC-20 transfer()/transferFrom()/approve() are DISABLED and
///   revert (R87: "direct transfer disabled"). The community token
///   is called Reddmule Dust — "Kick" was considered and rejected.
///   Dust is NOT burned when GB is burned for usage (burn/burnFrom
///   leave dustBalance untouched); Dust only moves on mint and send.
///   NOTE (2026-12-29): with only mint/send/burn as the GB paths,
///   dustBalance is always >= floor(balanceOf / 10), so the
///   insufficient-Dust revert in a send is currently unreachable
///   through any public function — it is a guard for a future
///   Dust-spend path (e.g. cell-data redemption burning Dust),
///   which does not exist yet and needs its own ruling before
///   being added. See test/r70-r87-tests.js.
///   CONFLICT (flagged, not resolved): R87 requires Dust to be
///   shown so it can be sent; R64 says show only the Wi-Fi balance
///   and keep cell data hidden. Dust must be shown to be sent.
///   R87 + re-audit required before mainnet (see DEPLOYMENT_PLAN.md).
///
/// @dev HOW IT WORKS (rulings R51–R55, R10 v2 A+C dual ledger):
///   1. Only the Access/Metering contract (the "minter") can mint.
///      Minting happens only after a verified USDC payment, one Polygon
///      payment hash = one credit, forever (R38/R54, enforced in
///      AccessMetering.mintForPayment). There is no mint-by-owner.
///      Minting also mints Reddmule Dust at 10:1 (R87, see above).
///   2. Transfers are wallet to wallet, anyone to anyone (R51 A),
///      BUT ONLY through sendGB() on this contract (R87): direct
///      transfer()/transferFrom() revert. Every send goes through
///      the Access hook (checkTransfer) so Contract 2 can block
///      banned wallets and enforce the 100 GB/week per-wallet
///      received limit (G2=A, per-channel, picked 2026-12-29),
///      AND moves Dust at 10:1 or reverts.
///   2b. R70 — PICKED 2026-12-29: B ALONE. Transfer burns
///      attribution: a send carries no worker code, no commission,
///      and no locked price with it. The receiving wallet needs its
///      own code for its own future buys. (Correction: B + C was
///      wrongly recorded as picked earlier on 2026-12-29; the user
///      never picked B + C. The real pick is B alone, mint price B,
///      operator freeze A.) The clean-wallet + receiver-limit gate
///      from draft C was REMOVED 2026-12-29 (R87 transfer-gate pick
///      B, AUDIT.md §13 Fix 3): there is NO clean-wallet check —
///      a banned wallet CAN send its GB to a fresh wallet, and a
///      banned wallet CAN receive. That is the accepted consequence
///      of pick B, recorded in DECISIONS.md (R87) and
///      DEPLOYMENT_PLAN.md. What REMAINS in the Access hook
///      (checkTransfer) is ONLY the G2=A receiver weekly-limit check
///      (100 GB received/week, enforced by the weeklyReceived
///      tracker) — the per-channel limit is enforced by the weekly
///      trackers, not by any gate. Mint price was once settable in
///      AccessMetering (R70 mint B), but R88 (picked 2026-12-29)
///      removed the price setter entirely: price is locked at
///      $0.30/GB forever, no price setter exists.
///      Operator freeze: A — no freeze; no freeze function exists.
///   3. A hash is never broken (R53 A). A token transfer does not split
///      a hash: it creates a new, whole Polygon transaction hash for that
///      exact transfer and amount. The original mint hash stays whole in
///      history. The record is append-only — mint, transfer, burn, each
///      with its own hash, in order, forever. On-chain, that record is
///      the chain itself plus AccessMetering's ledger (events + records).
///   4. An old hash cannot spend GB (R54 A). Copying an old receipt
///      creates no new GB: access is granted only on the CURRENT token
///      balance in the wallet, checked by AccessMetering.isAccessAllowed,
///      never on an old hash. A hash with no token/balance behind it
///      spends nothing. Replay of a payment hash is rejected in
///      AccessMetering (one hash = one credit, forever).
///   5. Metering stays OFF-CHAIN (R10, R14). This contract does not
///      meter bytes. The 60-second daemon reports usage and
///      AccessMetering.burnForUsage burns the used GB. This contract
///      only holds balances and enforces the 0.1 GB cutoff via the
///      minter's burn cap (see AccessMetering).
///
/// @dev TRUST NOTES — read before deploying (corrected after the
///   2026-12-29 independent audit, findings F3/F10/F13):
///   - The owner can NEVER mint, burn, or move anyone's tokens
///     directly. `minter` starts at address(0) in the constructor —
///     the owner is NOT the initial minter — and `setMinter` /
///     `setHook` are ONE-TIME wiring calls: each can be called only
///     once, only to a contract address (code-length check), and
///     never again after that. There is no rotation back to the
///     owner or to anyone else. Verify the Access address before
///     wiring; a wrong wiring bricks minting and cannot be undone
///     (the contracts are immutable, no proxy).
///   - Only the minter (AccessMetering) mints/burns, and only under
///     its own rules. `burnFrom` enforces the 0.1 GB cutoff here in
///     the token (a minter can never burn a wallet below 0.1 GB);
///     a wallet's own `burn()` may burn to zero to close out.
///   - There is NO operator freeze of token balances in this draft.
///     R70 (picked 2026-12-29: B alone, mint B, freeze A) sets no
///     operator freeze: banned wallets are blocked from buying and
///     from access, but their balance is not seized and no freeze
///     function exists on this contract. Since Fix 3 (2026-12-29)
///     a banned wallet CAN send and CAN receive GB — the draft-C
///     clean-wallet transfer gate is removed (R70 B alone); only
///     the G2=A receiver weekly limit remains in the hook. A banned
///     wallet may still burn its own balance down (self-burn is not
///     blocked by the hook) — see AccessMetering. No freeze function
///     exists anywhere in either contract — verified by grep,
///     2026-12-29.
///   - ERC-20 here is implemented in-file in the OpenZeppelin style
///     (same function names, events, and allowance semantics) so it
///     compiles with no npm dependency for local tests. Before any
///     audit / mainnet step, swap it for the real OpenZeppelin
///     ERC20 + Ownable contracts and re-run the scan.
///   - FIXED 2026-12-29 (audit F1–F4): see AUDIT.md "FIXES" section.
///     This version still needs a fresh independent re-audit before
///     mainnet — the audit does not cover code written after it.
///   - DRAFT ONLY: no mainnet deployment, no wiring into the portal
///     / control panel. Mainnet only — no testnet rehearsal, user
///     decision 2026-12-29.
interface ITransferHook {
    /// @notice Checked before every mint (kind 0), transfer (kind 1)
    /// and burn (kind 2). Reverts to block the movement.
    function checkTransfer(address from, address to, uint256 amount, uint8 kind) external view;

    /// @notice Called after the balances move, to append the record.
    /// refHash is the payment hash for a mint, bytes32(0) otherwise —
    /// for a transfer/burn the receipt is the Polygon transaction hash
    /// of the transaction that emitted the Transfer event.
    function recordTransfer(address from, address to, uint256 amount, uint8 kind, bytes32 refHash) external;
}

/// @notice Minimal view of the Access/Metering contract, used ONLY to
/// validate wiring (audit G1): a candidate minter/hook must be an
/// Access contract whose token() is THIS token. Any other contract
/// (e.g. MockUSDC) has no token() and the call reverts, so wiring
/// fails safely with minter/hook still address(0) — never bricked.
interface IAccessTokenCheck {
    function token() external view returns (address);
}

contract ReddmuleToken {
    /// @notice ERC-20 name/symbol. Renamed 2026-12-30: was
    /// "Reddmule Wi-Fi GB" / "RMGB", now "Reddmule Token" / "RDM".
    string public constant name = "Reddmule Token";
    string public constant symbol = "RDM";
    uint8 public constant decimals = 18;

    /// @notice 1 token (1e18 units) = 1 GB.
    uint256 public constant UNITS_PER_GB = 1e18;

    /// @notice 0.1 GB cutoff (R14). A minter burn (`burnFrom`) may
    /// never take a wallet below this balance (audit F3). A wallet's
    /// own `burn()` may burn to zero to close out.
    uint256 public constant CUTOFF_GB = 1e17;

    /// @notice Reddmule Dust (R87): 1 Dust = 1e18 dust units.
    /// 0.1 Dust is minted per 1 GB of Wi-Fi GB, i.e. dust units per
    /// GB unit = 1e17 (dustForGb(gbAmount) = gbAmount / 10).
    string public constant dustName = "Reddmule Dust";
    string public constant dustSymbol = "RDUST";
    uint8 public constant dustDecimals = 18;
    uint256 public constant DUST_UNITS_PER_GB = 1e17;
    /// @notice Dust balances, 18-decimal units (1 Dust = 1e18).
    mapping(address => uint256) public dustBalanceOf;
    /// @notice Total Dust ever minted minus Dust burned (Dust is
    /// never burned today — no Dust burn path exists — so this only
    /// grows on mint; see the R87 note in the file header).
    uint256 public totalDustSupply;

    address public immutable owner;
    /// @notice Only this address may mint or burn-for-usage. Set to the
    /// Access/Metering contract after deployment (see DEPLOYMENT_PLAN.md).
    address public minter;
    /// @notice Transfer hook, set to the Access/Metering contract.
    address public hook;

    uint256 public totalSupply;
    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    uint256 private _lock = 1;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);
    /// @notice Emitted when Dust moves (mint, send). Dust has no
    /// ERC-20 Transfer event of its own — it is a second balance on
    /// this contract, not a separate token contract (R87).
    event DustTransfer(address indexed from, address indexed to, uint256 value);
    event MinterChanged(address indexed minter);
    event HookChanged(address indexed hook);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    modifier onlyMinter() {
        require(msg.sender == minter, "not minter");
        _;
    }

    modifier nonReentrant() {
        require(_lock == 1, "reentrant");
        _lock = 2;
        _;
        _lock = 1;
    }

    /// @param owner_ Deployer / operator wallet. Immutable; there is no
    /// ownership transfer function (same house style as the escrow).
    constructor(address owner_) {
        require(owner_ != address(0), "owner is zero address");
        owner = owner_;
        // Audit F3: minter starts at address(0), NOT the owner.
        // Nobody can mint until the one-time wiring below names
        // the Access/Metering contract. The owner can never mint.
        minter = address(0);
    }

    // ------------------------------------------------------------------
    // Admin (cannot move anyone's tokens)
    // ------------------------------------------------------------------

    /// @notice Point mint/burn authority at the Access/Metering
    /// contract. ONE-TIME ONLY (audit F3/F10): callable once, only
    /// to a contract address, never rotatable afterwards. Verify
    /// the Access address before calling — a wrong wiring cannot
    /// be undone. The owner cannot mint through this — it only
    /// names who can.
    /// Audit G1 (FIXED 2026-12-29): the candidate must be an Access
    /// contract wired to THIS token — `token()` must return
    /// address(this). Wiring to any other contract (e.g. MockUSDC)
    /// reverts here, with minter still address(0), so a wrong
    /// address can never brick minting.
    function setMinter(address minter_) external onlyOwner {
        require(minter == address(0), "minter already wired");
        require(minter_ != address(0), "minter is zero address");
        require(minter_.code.length > 0, "minter is not a contract");
        require(IAccessTokenCheck(minter_).token() == address(this), "minter is not Access for this token");
        minter = minter_;
        emit MinterChanged(minter_);
    }

    /// @notice Point the transfer hook at the Access/Metering contract.
    /// ONE-TIME ONLY (audit F3/F10): callable once, only to a
    /// contract address, never rotatable afterwards.
    /// Audit G1 (FIXED 2026-12-29): same validation as setMinter —
    /// the candidate's token() must be address(this).
    function setHook(address hook_) external onlyOwner {
        require(hook == address(0), "hook already wired");
        require(hook_ != address(0), "hook is zero address");
        require(hook_.code.length > 0, "hook is not a contract");
        require(IAccessTokenCheck(hook_).token() == address(this), "hook is not Access for this token");
        hook = hook_;
        emit HookChanged(hook_);
    }

    // ------------------------------------------------------------------
    // ERC-20 surface — DIRECT TRANSFERS DISABLED (R87)
    // ------------------------------------------------------------------
    // R87: sends happen ONLY through sendGB() on this contract, so
    // the 10:1 Dust ratio cannot be broken. Direct transfer(),
    // transferFrom() and approve() (plus increase/decreaseAllowance)
    // all REVERT — there is no way to move GB (or Dust) to a DEX, a
    // wrapper, or any other contract, and no way to approve one to
    // spend GB. GB/Dust are sendable but NOT swappable or
    // withdrawable: no swap, no approve-to-another-contract, no
    // cash-out for USDC (no such function exists anywhere in either
    // contract). The only ways GB/Dust leave a wallet are a
    // contract-approved sendGB() or burn-for-usage (burn/burnFrom,
    // which leave Dust untouched — see the R87 header note).
    // `allowance` below stays as a read-only view (always 0, since
    // no allowance can ever be set); `transfer`/`transferFrom`/
    // `approve` keep their ERC-20 signatures so routers and wallets
    // fail loudly with a revert instead of silently succeeding.

    function approve(address /*spender*/, uint256 /*amount*/) external pure returns (bool) {
        revert("direct GB approve disabled (R87): not swappable");
    }

    /// @notice Increase an allowance — DISABLED (R87, see approve).
    function increaseAllowance(address /*spender*/, uint256 /*addedValue*/) external pure returns (bool) {
        revert("direct GB approve disabled (R87): not swappable");
    }

    /// @notice Decrease an allowance — DISABLED (R87, see approve).
    function decreaseAllowance(address /*spender*/, uint256 /*subtractedValue*/) external pure returns (bool) {
        revert("direct GB approve disabled (R87): not swappable");
    }

    function transfer(address /*to*/, uint256 /*amount*/) external pure returns (bool) {
        revert("direct GB transfer disabled (R87): use sendGB");
    }

    function transferFrom(address /*from*/, address /*to*/, uint256 /*amount*/) external pure returns (bool) {
        revert("direct GB transfer disabled (R87): use sendGB");
    }

    /// @notice Dust minted for a GB amount at the hardcoded 10:1
    /// ratio (R87): 10 GB -> 1 Dust, 20 GB -> 2 Dust, 40 GB -> 4 Dust.
    /// Integer division truncates (at most 1 dust-unit below the
    /// exact ratio — negligible, same truncation note as F17).
    /// Used for SENDS only: sendGB moves Dust at this exact ratio.
    function dustForGb(uint256 gbAmount) public pure returns (uint256) {
        return gbAmount / 10;
    }

    /// @notice Dust minted for a GB amount at PURCHASE (R87, Fix 1,
    /// picked 2026-12-29): exact 10:1, rounded UP to whole Dust.
    /// $3 -> 10 GB + 1 Dust, $6 -> 20 + 2, $12 -> 40 + 4, and
    /// $12 + code -> 44 GB + 5 Dust, NOT 4.4: the bonus 4 GB carries
    /// 1 Dust, rounded up from 0.4. This is NOT a strict 10:1 on
    /// the bonus — the bonus Dust is rounded up to a whole Dust,
    /// deliberately ("just give the 5 instead of 4.4", user
    /// 2026-12-29). Dust is minted in whole units only; under R89
    /// (picked 2026-12-30) only exact $3/$6/$12 packages mint, so
    /// the bonus case (44 GB -> 5 Dust) is the only fractional-Dust
    /// mint left — a $3.50 -> 11.666 GB mint no longer exists.
    /// Sends do NOT use this — sendGB moves Dust at the exact ratio via
    /// dustForGb(), so a wallet that minted 44 GB + 5 Dust keeps
    /// 0.6 Dust after sending its full 44 GB balance.
    function dustForMint(uint256 gbAmount) public pure returns (uint256) {
        uint256 dustAmount = gbAmount / 10;
        if (dustAmount % 1e18 != 0) {
            dustAmount = ((dustAmount / 1e18) + 1) * 1e18;
        }
        return dustAmount;
    }

    /// @notice THE send function (R87, R51 A, R70 B). Send GB to
    /// another wallet: moves GB and Dust together at 10:1, or
    /// reverts if the sender lacks the Dust. Hook-checked for the
    /// receiver 100 GB/week received channel only (G2=A) — there
    /// is NO clean-wallet check (Fix 3, 2026-12-29: the draft-C
    /// gate is removed, R70 B alone, so a banned wallet CAN send
    /// and CAN receive; see the file header). Recorded, exactly
    /// as a transfer was before R87.
    /// Attribution does NOT follow the GB (R70 B): the receiver
    /// needs its own code for its own future buys. A zero-amount
    /// send is a no-op that still runs the hook check (same edge as
    /// old F13/G8: a zero send to a receiver at the 100 GB/week
    /// received limit reverts).
    function sendGB(address to, uint256 gbAmount) external nonReentrant returns (bool) {
        _transfer(msg.sender, to, gbAmount, 1, bytes32(0));
        return true;
    }

    // ------------------------------------------------------------------
    // Mint / burn — minter (Access/Metering) only
    // ------------------------------------------------------------------

    /// @notice Mint GB to a buyer. Only AccessMetering may call this,
    /// and only after it verified a USDC payment (one hash, one credit).
    /// R87: mints Reddmule Dust TOGETHER with the GB, in the same
    /// transaction, with dustForMint() (exact 10:1, rounded UP to
    /// whole Dust): $3 -> 10 GB + 1 Dust, $6 -> 20 GB + 2 Dust,
    /// $12 -> 40 GB + 4 Dust, $12 + code -> 44 GB + 5 Dust (NOT 4.4 —
    /// the bonus 4 GB carries 1 Dust, rounded up from 0.4; see
    /// dustForMint). Dust as Wi-Fi is used, pick A (R87, Fix 2,
    /// 2026-12-29): Dust STAYS when GB is burned for usage — this
    /// mint is the only place Dust is created, and burn/burnFrom
    /// never touch dustBalanceOf. Off-chain, Dust is only spent to
    /// turn on/keep on Wi-Fi: the cellular reserve spends down
    /// 10 GB -> 0.5 GB (portal R48/R65), then access is halted
    /// until top-up — the portal halts with exactly "not enough
    /// reddmule dust" or "not enough reddmule wifi gb".
    function mint(address to, uint256 amount, bytes32 paymentHash) external onlyMinter nonReentrant {
        require(to != address(0), "mint to zero address");
        require(amount > 0, "mint amount is zero");
        // Audit G3 (FIXED 2026-12-29): fail closed if the hook is
        // not wired — a mint with no hook would leave no ledger
        // record and no receiver weekly-limit check. A half-wired
        // deployment must revert here, not silently mint ungated.
        require(hook != address(0), "hook not wired");
        ITransferHook(hook).checkTransfer(address(0), to, amount, 0);
        totalSupply += amount;
        balanceOf[to] += amount;
        emit Transfer(address(0), to, amount);
        // R87: Dust minted together with the GB, same transaction,
        // rounded UP to whole Dust (dustForMint, Fix 1): 44 GB -> 5 Dust.
        uint256 dustAmount = dustForMint(amount);
        totalDustSupply += dustAmount;
        dustBalanceOf[to] += dustAmount;
        emit DustTransfer(address(0), to, dustAmount);
        ITransferHook(hook).recordTransfer(address(0), to, amount, 0, paymentHash);
    }

    /// @notice Burn your own GB (e.g. closing out a balance).
    /// R87, Fix 2 (pick A, 2026-12-29): burning GB does NOT burn
    /// Dust — Dust stays with the wallet (it only moves on mint and
    /// sendGB). A wallet that burns GB down keeps its Dust, which it
    /// can use on a later send once it holds GB again. The 10 GB ->
    /// 0.5 GB Dust spend-down is the off-chain cellular-reserve
    /// cycle (portal R48/R65), not a burn here.
    function burn(uint256 amount) external nonReentrant {
        _burn(msg.sender, amount, 2, bytes32(0));
    }

    /// @notice Burn GB from a wallet for metered usage. Only
    /// AccessMetering may call this, after the off-chain daemon
    /// reported the bytes used. Enforces the 0.1 GB cutoff HERE
    /// in the token (audit F3): a minter can never burn a wallet
    /// below 0.1 GB, even if AccessMetering's own cap were bypassed.
    /// Reverts instead of capping — AccessMetering caps first.
    function burnFrom(address from, uint256 amount) external onlyMinter nonReentrant {
        require(balanceOf[from] >= amount, "burn exceeds balance");
        require(balanceOf[from] - amount >= CUTOFF_GB, "burn below 0.1 GB cutoff");
        _burn(from, amount, 2, bytes32(0));
    }

    function _burn(address from, uint256 amount, uint8 kind, bytes32 refHash) internal {
        require(amount > 0, "burn amount is zero");
        require(balanceOf[from] >= amount, "burn exceeds balance");
        // Audit G3 (FIXED 2026-12-29): fail closed if the hook is
        // not wired — a burn with no hook would leave no record.
        require(hook != address(0), "hook not wired");
        ITransferHook(hook).checkTransfer(from, address(0), amount, kind);
        balanceOf[from] -= amount;
        totalSupply -= amount;
        emit Transfer(from, address(0), amount);
        ITransferHook(hook).recordTransfer(from, address(0), amount, kind, refHash);
    }

    // ------------------------------------------------------------------
    // Internal transfer (hook-checked, append-only record)
    // ------------------------------------------------------------------

    function _transfer(address from, address to, uint256 amount, uint8 kind, bytes32 refHash) internal {
        require(to != address(0), "transfer to zero address");
        // Audit F13: a zero-amount transfer is a standard ERC-20
        // no-op (emits Transfer, moves nothing) — allowed, so
        // wallets/routers that send 0-value transfers do not revert.
        require(balanceOf[from] >= amount, "transfer exceeds balance");
        // R87: Dust moves with the GB at 10:1, or the send reverts.
        // dustForGb(amount) is checked BEFORE any balance moves.
        // (Currently unreachable through mint/send/burn alone — see
        // the R87 header note — but enforced here as the guard.)
        uint256 dustAmount = dustForGb(amount);
        require(dustBalanceOf[from] >= dustAmount, "insufficient Reddmule Dust for send (R87 10:1)");
        // Audit G3 (FIXED 2026-12-29): fail closed if the hook is
        // not wired — a transfer with no hook would bypass the
        // receiver weekly-limit check (G2=A). Revert instead.
        // (The draft-C clean-wallet gate was REMOVED 2026-12-29,
        // Fix 3: a banned wallet CAN send — only the received-channel
        // limit remains in the hook.)
        require(hook != address(0), "hook not wired");
        ITransferHook(hook).checkTransfer(from, to, amount, kind);
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
        if (dustAmount > 0) {
            dustBalanceOf[from] -= dustAmount;
            dustBalanceOf[to] += dustAmount;
            emit DustTransfer(from, to, dustAmount);
        }
        ITransferHook(hook).recordTransfer(from, to, amount, kind, refHash);
    }
}
