// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./GBToken.sol";

/// @title Reddmule Wi-Fi Access / Metering (Contract 2 of 2, v2)
/// @author Miles (Muse) — draft for Polygon mainnet ONLY (no testnet rehearsal, user decision 2026-12-29)
/// @notice Watches the GB Token, tells the WireGuard server who may
///   connect, tracks use, handles worker codes / commission splits,
///   and calls burn on Contract 1. It does NOT meter bytes — the
///   off-chain daemon polls `wg show wg0 transfer` every 60 seconds
///   and reports usage here (R10, R14).
///
/// @dev HOW A SALE FLOWS (on-chain part; off-chain verification first):
///   1. Customer pays USDC on Polygon to THIS contract's address
///      (the published payment address for v2). That payment is a
///      normal USDC transfer — its Polygon transaction hash is the
///      payment hash.
///   2. The operator daemon verifies that hash off-chain (R37/R57):
///      token is official Polygon USDC, amount >= package price,
///      sender is the claiming wallet, 12 confirmations. The
///      contract cannot verify a past transaction hash on-chain,
///      so this step stays off-chain — exactly like v1 verification.
///   3. The operator (daemon wallet) calls mintForPayment with that
///      hash, buyer, USDC amount and optional worker code. The
///      contract enforces: hash never used before (one hash = one
///      credit, forever — R38/R54, replay reverts), amount >= $3,
///      the USDC actually arrived in this contract, buyer is not
///      banned, and the 100 GB/week per-wallet limit is not exceeded.
///   4. The contract splits the USDC at once: 85% to the operator
///      revenue wallet, 15% to the worker (R25, no cap — R26 C).
///      With a worker code the buyer also gets +10% GB, paid for
///      by the operator out of its share (R27 B / R29 D: $12 buys
///      44 GB, worker keeps the full $1.80, operator keeps $9.00
///      after the $1.20 extra-GB cost — the extra GB is minted,
///      not bought with extra USDC).
///   5. The contract mints the GB to the buyer's wallet. The buyer
///      is now eligible for one WireGuard peer (one wallet = one
///      peer, R41) while their balance stays above the 0.1 GB
///      cutoff. The server reads isAccessAllowed(wallet) / balance.
///   6. As GB is used, the daemon calls burnForUsage. It burns at
///      most down to the 0.1 GB cutoff — the peer is disabled at
///      0.1 GB remaining (R14), not at zero.
///
/// @dev TRANSFER RULES (R70 B+C — PICKED 2026-12-29):
///   - Transfer BURNS attribution: a transfer carries no worker
///     code, no commission, and no locked price with it. The
///     receiving wallet needs its own code for its own future buys.
///     Commission is paid only on mint, never on transfer.
///   - Transfers only between clean wallets, under limits, checked
///     here at transfer time: neither side banned, and the receiver
///     would not exceed 100 GB received in the current 7-day week.
///   - A banned wallet can send GB to a fresh wallet to dodge a ban:
///     this draft BLOCKS that — a banned sender cannot transfer at
///     all, and a banned receiver cannot receive. That is the R70 C
///     check. It does not stop a banned user making a new wallet
///     and buying again (R42 C accepts that in v1); it only stops
///     laundering an existing balance through a transfer.
///
/// @dev TRUST NOTES — read before deploying:
///   - The operator (daemon) wallet calls mintForPayment and
///     burnForUsage, but it cannot mint without USDC actually in
///     this contract, cannot reuse a payment hash, cannot mint to
///     a banned wallet, and cannot burn below the cutoff. It cannot
///     move USDC except through the fixed 85/15 split in
///     mintForPayment, and cannot move anyone's GB tokens.
///   - The owner can rotate operator / revenue wallet, register
///     and freeze worker codes, and ban/unban wallets. None of
///     those can move escrowed USDC or GB, and banning does not
///     seize a balance — it only blocks sending/receiving.
///   - Worker code lock (R27/R28/R62): a code locks to the first
///     wallet that uses it, forever. A frozen code cannot be used
///     by a new wallet; a wallet already locked to it keeps its
///     +10% price. An invalid / unverified payment never locks a
///     code, because locking happens inside mintForPayment only.
///   - Mint price in this draft is FIXED at $0.30/GB (R7). Whether
///     the mint price is fixed or follows the portal price lever
///     (R72) is an open question — see DEPLOYMENT_PLAN.md.
///   - DRAFT ONLY: no independent audit, no mainnet deployment, no
///     wiring into the portal / control panel. Mainnet only — no
///     testnet rehearsal, user decision 2026-12-29.
interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}

contract AccessMetering is ITransferHook {
    // Kinds in the append-only ledger (R53): 0 mint, 1 transfer, 2 burn.
    uint8 public constant KIND_MINT = 0;
    uint8 public constant KIND_TRANSFER = 1;
    uint8 public constant KIND_BURN = 2;

    /// @notice Fixed mint price, micro-USDC per GB: $0.30/GB (R7).
    /// R70 picked 2026-12-29 (fixed $0.30/GB). OPEN (R72): does it
    /// follow the portal price lever, or stay fixed?
    uint256 public constant PRICE_PER_GB_MICRO_USDC = 300_000;
    /// @notice Smallest mintable payment: $3 = 10 GB (R58 draft: >= package price).
    uint256 public constant MIN_BUY_MICRO_USDC = 3_000_000;
    /// @notice Commission: 15% of revenue, no cap (R25 A, R26 C).
    uint256 public constant COMMISSION_BPS = 1500;
    /// @notice Worker-code bonus GB: +10% on every package (R27 B, R29 D).
    uint256 public constant BONUS_BPS = 1000;
    /// @notice Peer is cut off at 0.1 GB remaining (R14). Burns stop here.
    uint256 public constant CUTOFF_GB = 1e17; // 0.1 GB in 18-decimal units
    /// @notice 100 GB per wallet per week (R15).
    uint256 public constant WEEKLY_LIMIT_GB = 100e18;
    uint256 public constant WEEK = 7 days;

    struct WorkerCode {
        address worker;
        address lockedWallet; // first wallet to use it, forever; zero = unused
        bool frozen;
        bool exists;
    }

    struct GBRecord {
        uint8 kind; // 0 mint, 1 transfer, 2 burn
        address from;
        address to;
        uint256 amount; // GB, 18 decimals
        bytes32 refHash; // payment hash for mint, zero otherwise (see GBToken)
        uint64 timestamp;
    }

    IERC20 public immutable usdc;
    GBToken public immutable token;
    address public immutable owner;

    /// @notice Daemon / server wallet: verifies payments off-chain and
    /// calls mintForPayment / burnForUsage. Rotatable by the owner.
    address public operator;
    /// @notice Where the operator's 85% (or 100%) of each sale goes.
    address public revenueWallet;

    /// @notice One hash = one credit, forever (R38/R54). True once a
    /// payment hash has been credited; a second use reverts.
    mapping(bytes32 => bool) public paymentHashUsed;
    /// @notice USDC that has already been credited, so mintForPayment
    /// can prove the new payment actually arrived in this contract.
    uint256 public usdcCredited;
    /// @notice Banned wallets: cannot buy, send, or receive GB.
    mapping(address => bool) public banned;
    /// @notice Worker codes, keyed by keccak256 of the 5-digit code.
    mapping(bytes32 => WorkerCode) public workerCodes;
    /// @notice GB received per wallet per 7-day week (mint + transfer in).
    mapping(address => mapping(uint256 => uint256)) public weeklyReceived;
    /// @notice GB burned per wallet per 7-day week (metered usage).
    mapping(address => mapping(uint256 => uint256)) public weeklyBurned;

    /// @notice Append-only record, mint/transfer/burn in order, forever (R53).
    GBRecord[] public records;

    uint256 private _lock = 1;

    event PaymentCredited(
        bytes32 indexed paymentHash,
        address indexed buyer,
        uint256 usdcAmount,
        uint256 gbMinted,
        address indexed worker,
        uint256 workerCommission
    );
    event UsageBurned(address indexed wallet, uint256 gbBurned, uint256 gbRemaining);
    event RecordAppended(uint256 indexed index, uint8 kind, address indexed from, address indexed to, uint256 amount, bytes32 refHash);
    event WorkerRegistered(bytes32 indexed codeHash, address indexed worker);
    event WorkerFrozen(bytes32 indexed codeHash, bool frozen);
    event WalletBanned(address indexed wallet, bool banned);
    event OperatorChanged(address indexed operator);
    event RevenueWalletChanged(address indexed revenueWallet);

    modifier onlyOwner() {
        require(msg.sender == owner, "not owner");
        _;
    }

    modifier onlyOperator() {
        require(msg.sender == operator, "not operator");
        _;
    }

    modifier onlyToken() {
        require(msg.sender == address(token), "not token");
        _;
    }

    modifier nonReentrant() {
        require(_lock == 1, "reentrant");
        _lock = 2;
        _;
        _lock = 1;
    }

    /// @param usdcToken Official Polygon USDC
    /// 0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359F4 (chain 137, mainnet only).
    /// No test token — mainnet deployment only, user decision 2026-12-29.
    /// @param token_ Deployed GBToken address.
    /// @param operator_ Daemon/server wallet.
    /// @param revenueWallet_ Operator revenue wallet.
    constructor(address usdcToken, address token_, address operator_, address revenueWallet_) {
        require(usdcToken != address(0), "usdc is zero address");
        require(token_ != address(0), "token is zero address");
        require(operator_ != address(0), "operator is zero address");
        require(revenueWallet_ != address(0), "revenue wallet is zero address");
        usdc = IERC20(usdcToken);
        token = GBToken(token_);
        owner = msg.sender;
        operator = operator_;
        revenueWallet = revenueWallet_;
    }

    // ------------------------------------------------------------------
    // Pricing views (fixed $0.30/GB in this draft — R70 picked B+C 2026-12-29; R72 open)
    // ------------------------------------------------------------------

    /// @notice GB minted for a USDC amount at $0.30/GB, before bonus.
    /// $3 -> 10 GB, $6 -> 20 GB, $12 -> 40 GB.
    function gbForUsdc(uint256 usdcAmount) public pure returns (uint256) {
        return (usdcAmount * 1e18) / PRICE_PER_GB_MICRO_USDC;
    }

    function currentWeek() public view returns (uint256) {
        return block.timestamp / WEEK;
    }

    /// @notice Can this wallet connect right now? Balance above the
    /// 0.1 GB cutoff, not banned. The WireGuard server reads this
    /// (off-chain) before letting a peer in. One wallet = one peer.
    function isAccessAllowed(address wallet) external view returns (bool) {
        if (banned[wallet]) return false;
        return token.balanceOf(wallet) > CUTOFF_GB;
    }

    function recordsLength() external view returns (uint256) {
        return records.length;
    }

    // ------------------------------------------------------------------
    // Mint on verified payment — the only mint path
    // ------------------------------------------------------------------

    /// @notice Credit GB for a verified USDC payment. Called by the
    /// operator AFTER off-chain verification (R37/R57): official
    /// USDC, amount >= package price, sender is the buyer, recipient
    /// is this contract, 12 confirmations. The contract enforces
    /// what it can on-chain: hash unused, amount >= $3, USDC
    /// actually in this contract, buyer not banned, weekly limit.
    /// @param paymentHash The Polygon transaction hash of the USDC
    /// payment. One hash = one credit, forever — reuse reverts.
    /// @param buyer Wallet to mint GB to (must be the payment sender).
    /// @param usdcAmount Micro-USDC actually received (6 decimals).
    /// @param codeHash keccak256 of the 5-digit worker code, or
    /// bytes32(0) for no code / regular price.
    function mintForPayment(bytes32 paymentHash, address buyer, uint256 usdcAmount, bytes32 codeHash)
        external
        onlyOperator
        nonReentrant
    {
        require(paymentHash != bytes32(0), "payment hash is zero");
        require(!paymentHashUsed[paymentHash], "payment hash already used");
        require(buyer != address(0), "buyer is zero address");
        require(!banned[buyer], "buyer is banned");
        require(usdcAmount >= MIN_BUY_MICRO_USDC, "below $3 minimum");
        // The USDC must actually be in this contract, beyond what has
        // already been credited. A fake hash, or a hash for a payment
        // to someone else, cannot pass this check.
        require(
            usdc.balanceOf(address(this)) >= usdcCredited + usdcAmount,
            "USDC not received"
        );

        uint256 gbAmount = gbForUsdc(usdcAmount);
        require(gbAmount > 0, "GB amount is zero");
        uint256 week = currentWeek();
        require(
            weeklyReceived[buyer][week] + gbAmount <= WEEKLY_LIMIT_GB,
            "100 GB/week limit"
        );

        // Worker code: lock, bonus, commission. No code = regular price.
        address worker = address(0);
        uint256 workerCommission = 0;
        uint256 bonusGb = 0;
        if (codeHash != bytes32(0)) {
            WorkerCode storage code = workerCodes[codeHash];
            require(code.exists, "unknown worker code");
            require(!code.frozen, "worker code is frozen");
            require(
                code.lockedWallet == address(0) || code.lockedWallet == buyer,
                "code locked to another wallet"
            );
            // Lock on first verified use only — an unverified payment
            // never reaches here, so it can never lock a code (R62).
            code.lockedWallet = buyer;
            worker = code.worker;
            workerCommission = (usdcAmount * COMMISSION_BPS) / 10000; // 15%
            bonusGb = (gbAmount * BONUS_BPS) / 10000; // +10% GB, operator pays
        }

        // Effects before interactions.
        paymentHashUsed[paymentHash] = true;
        usdcCredited += usdcAmount;
        weeklyReceived[buyer][week] += gbAmount + bonusGb;

        // Split the USDC at once: 85% operator / 15% worker, or 100%
        // operator with no code. The bonus GB costs the operator
        // $0.30/GB in minted value, not extra USDC (R29 D).
        if (worker != address(0) && workerCommission > 0) {
            _safeTransfer(worker, workerCommission);
            _safeTransfer(revenueWallet, usdcAmount - workerCommission);
        } else {
            _safeTransfer(revenueWallet, usdcAmount);
        }

        token.mint(buyer, gbAmount + bonusGb, paymentHash);
        emit PaymentCredited(paymentHash, buyer, usdcAmount, gbAmount + bonusGb, worker, workerCommission);
    }

    // ------------------------------------------------------------------
    // Metered burn — daemon reports usage, contract burns it
    // ------------------------------------------------------------------

    /// @notice Burn metered usage for a wallet. Called by the
    /// operator/daemon after the 60-second poll. Burns at most down
    /// to the 0.1 GB cutoff: if the wallet has 0.5 GB and 0.45 GB
    /// was used, only 0.4 GB burns and the peer is disabled at
    /// 0.1 GB remaining. Reverts if the balance is already at or
    /// below the cutoff — there is nothing left to burn for use.
    function burnForUsage(address wallet, uint256 gbUsed) external onlyOperator nonReentrant {
        require(wallet != address(0), "wallet is zero address");
        require(gbUsed > 0, "usage is zero");
        uint256 balance = token.balanceOf(wallet);
        require(balance > CUTOFF_GB, "balance at or below cutoff");
        uint256 burnable = balance - CUTOFF_GB;
        uint256 toBurn = gbUsed > burnable ? burnable : gbUsed;
        weeklyBurned[wallet][currentWeek()] += toBurn;
        token.burnFrom(wallet, toBurn);
        emit UsageBurned(wallet, toBurn, token.balanceOf(wallet));
    }

    // ------------------------------------------------------------------
    // Transfer hook (ITransferHook) — called by GBToken
    // ------------------------------------------------------------------

    /// @notice Checked before every mint / transfer / burn. Transfer
    /// (kind 1) is the R70 C gate: both sides clean, receiver under
    /// the 100 GB/week limit. Attribution is NOT carried: the hook
    /// records the transfer, and nothing else follows the GB (R70 B).
    function checkTransfer(address from, address to, uint256 amount, uint8 kind) external view override onlyToken {
        if (kind == KIND_TRANSFER) {
            require(!banned[from], "sender is banned");
            require(!banned[to], "receiver is banned");
            require(
                weeklyReceived[to][currentWeek()] + amount <= WEEKLY_LIMIT_GB,
                "receiver 100 GB/week limit"
            );
        } else if (kind == KIND_MINT) {
            require(!banned[to], "receiver is banned");
        } else if (kind == KIND_BURN) {
            require(!banned[from], "wallet is banned");
        }
    }

    /// @notice Appends the mint / transfer / burn record, in order,
    /// forever (R53). For a transfer/burn the receipt is the Polygon
    /// transaction hash of this transaction (refHash is zero); for a
    /// mint refHash is the payment hash. Transfer attribution is
    /// deliberately NOT recorded here — it is burned (R70 B).
    function recordTransfer(address from, address to, uint256 amount, uint8 kind, bytes32 refHash)
        external
        override
        onlyToken
    {
        if (kind == KIND_TRANSFER) {
            weeklyReceived[to][currentWeek()] += amount;
        }
        records.push(
            GBRecord({
                kind: kind,
                from: from,
                to: to,
                amount: amount,
                refHash: refHash,
                timestamp: uint64(block.timestamp)
            })
        );
        emit RecordAppended(records.length - 1, kind, from, to, amount, refHash);
    }

    // ------------------------------------------------------------------
    // Admin (cannot move USDC or GB)
    // ------------------------------------------------------------------

    /// @notice Register a 5-digit worker code. codeHash is
    /// keccak256 of the code string. Invite-only: admin creates it (R31 A).
    function registerWorker(bytes32 codeHash, address worker) external onlyOwner {
        require(codeHash != bytes32(0), "code hash is zero");
        require(worker != address(0), "worker is zero address");
        require(!workerCodes[codeHash].exists, "code already exists");
        workerCodes[codeHash] = WorkerCode({worker: worker, lockedWallet: address(0), frozen: false, exists: true});
        emit WorkerRegistered(codeHash, worker);
    }

    /// @notice Freeze a worker code. A new wallet cannot use it; a
    /// wallet already locked to it keeps its +10% price (R62).
    function freezeWorker(bytes32 codeHash, bool frozen) external onlyOwner {
        require(workerCodes[codeHash].exists, "unknown worker code");
        workerCodes[codeHash].frozen = frozen;
        emit WorkerFrozen(codeHash, frozen);
    }

    /// @notice Ban / unban a wallet. Blocks buying, sending, and
    /// receiving. Does NOT seize or freeze the balance itself.
    function setBanned(address wallet, bool banned_) external onlyOwner {
        require(wallet != address(0), "wallet is zero address");
        banned[wallet] = banned_;
        emit WalletBanned(wallet, banned_);
    }

    /// @notice Rotate the daemon/operator wallet (e.g. a compromised
    /// server key is revoked at once). Takes effect immediately.
    function setOperator(address operator_) external onlyOwner {
        require(operator_ != address(0), "operator is zero address");
        operator = operator_;
        emit OperatorChanged(operator_);
    }

    /// @notice Rotate the revenue wallet. Affects only sales after
    /// the rotation; USDC already split out cannot be redirected.
    function setRevenueWallet(address revenueWallet_) external onlyOwner {
        require(revenueWallet_ != address(0), "revenue wallet is zero address");
        revenueWallet = revenueWallet_;
        emit RevenueWalletChanged(revenueWallet_);
    }

    // ------------------------------------------------------------------
    // Safe ERC-20 helpers (tolerate tokens that return no bool)
    // ------------------------------------------------------------------

    function _safeTransfer(address to, uint256 amount) private {
        (bool ok, bytes memory data) =
            address(usdc).call(abi.encodeWithSelector(IERC20.transfer.selector, to, amount));
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "USDC transfer failed");
    }
}
