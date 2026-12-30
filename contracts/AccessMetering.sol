// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./ReddmuleToken.sol";

/// @title Reddmule Wi-Fi Access / Metering (Contract 2 of 2, v2)
/// @author Miles (Muse) — draft for Polygon mainnet ONLY (no testnet rehearsal, user decision 2026-12-29)
/// @notice Watches the Reddmule Token, tells the WireGuard server who may
///   connect, tracks use, handles worker codes / commission splits,
///   and calls burn on Contract 1. Contract 1 renamed 2026-12-30:
///   GBToken -> ReddmuleToken, "Reddmule Wi-Fi GB" / "RMGB" ->
///   "Reddmule Token" / "RDM" — wording only, no logic change.
///   It does NOT meter bytes — the
///   off-chain daemon polls `wg show wg0 transfer` every 60 seconds
///   and reports usage here (R10, R14).
///
/// @dev HOW A SALE FLOWS — PULL MODEL (fixed 2026-12-29, audit F1/F2):
///   1. Customer APPROVES this contract to pull the USDC (MetaMask
///      approve, in the portal, for exactly the package amount).
///      No USDC moves yet, and no USDC is ever pushed to this
///      contract by the customer.
///   2. The operator daemon verifies off-chain (R37/R57): the
///      buyer wallet, the package amount (exactly $3, $6 or $12 —
///      R89, picked 2026-12-30), the worker code
///      if any, and that the buyer has approved this contract for
///      that amount. The mint transaction itself IS the payment.
///      Audit G9 (FIXED 2026-12-29, R57): the daemon must wait
///      12 CONFIRMATIONS on the mint transaction before enabling
///      the buyer's peer — a 1-confirm mint that reorgs would
///      grant access for GB that was never paid for. There is no
///      separate wait on a prior transfer (there is none in the
///      pull model); the 12-confirmation wait is on the mint tx
///      itself. See DEPLOYMENT_PLAN.md pilot flow A, step 4.
///   3. The operator (daemon wallet) calls mintForPayment with a
///      one-time payment hash (an order nonce supplied by the
///      operator — see below), buyer, USDC amount and optional
///      worker code. The contract PULLS the USDC from the buyer
///      with transferFrom, so sender + amount + token are bound
///      on-chain: minting to an attacker would pull USDC from the
///      attacker, not the buyer, and an invented hash cannot mint
///      without real USDC from the named buyer. The contract also
///      enforces: hash never used before (one hash = one credit,
///      forever — R38/R54, replay reverts), amount is exactly $3,
///      $6 or $12 (R89), buyer
///      not banned, and the 100 GB/week per-wallet mint limit
///      (including the +10% bonus) is not exceeded.
///      PAYMENT HASH NOTE: the hash is NOT a Polygon transaction
///      hash of a prior payment — there is no prior payment in
///      the pull model. It is a one-time order nonce (e.g.
///      keccak256 of order id + buyer + amount), recorded so the
///      same order can never be credited twice. Off-chain, the
///      operator must link each hash to exactly one order and
///      reconcile every mint against the portal ledger.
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
///      R87: the mint also mints Reddmule Dust at 10:1 in the same
///      transaction ($3 -> 10 GB + 1 Dust, $6 -> 20 + 2, $12 -> 40 + 4;
///      bonus GB included, rounded UP to whole Dust: $12 + code ->
///      44 GB + 5 Dust, NOT 4.4 — the bonus 4 GB carries 1 Dust,
///      rounded up from 0.4; see ReddmuleToken.dustForMint, Fix 1
///      2026-12-29).
///   6. As GB is used, the daemon calls burnForUsage. It burns at
///      most down to the 0.1 GB cutoff — the peer is disabled at
///      0.1 GB remaining (R14), not at zero. Each burn call is
///      capped at 2 GB and 100 GB/week per wallet (audit F4) — a
///      compromised operator key cannot drain a wallet in one call.
///      WHAT THE DAEMON MUST SUPPLY (usage proof): each burn must
///      come from a real `wg show wg0 transfer` poll (<= 60s
///      interval, so at 200 Mbit/s at most ~1.5 GB could have
///      been used — the 2 GB cap leaves margin and bounds abuse),
///      and every burn above 2 GB in a day must be logged and
///      alerted off-chain. A daemon-signed usage attestation
///      (signed cumulative usage + monotonic nonce, verified
///      on-chain) is NOT implemented in this version — it is a
///      documented follow-up before public launch, not a pilot
///      blocker, because the per-call / per-week caps bound the
///      damage a hot daemon key can do.
///
/// @dev TRANSFER RULES (R70 — PICKED 2026-12-29: B ALONE):
///   - Transfer BURNS attribution: a transfer carries no worker
///     code, no commission, and no locked price with it. The
///     receiving wallet needs its own code for its own future buys.
///     Commission is paid only on mint, never on transfer.
///   - Sends go ONLY through ReddmuleToken.sendGB() (R87): direct
///     transfer()/transferFrom()/approve() revert on the token, and
///     every send moves Reddmule Dust at 10:1 or reverts.
///   - The clean-wallet + receiver-limit gate from draft C was
///     REMOVED 2026-12-29 (R87 transfer-gate pick B, AUDIT.md §13
///     Fix 3): R70 as picked is B alone — B + C was wrongly recorded
///     as picked earlier and the user never picked C. There is NO
///     clean-wallet check in checkTransfer anymore: a banned wallet
///     CAN send its GB to a fresh wallet, and a banned wallet CAN
///     receive GB. That is the ACCEPTED consequence of pick B,
///     recorded in DECISIONS.md (R87) and DEPLOYMENT_PLAN.md.
///     Banning still blocks buying (mintForPayment), access
///     (isAccessAllowed), and — off-chain — the daemon will not
///     enable a banned wallet's peer; it does not seize or freeze
///     a balance, and it no longer blocks a transfer. That does not
///     stop a banned user making a new wallet and buying again
///     (R42 C accepts that in v1); it only ever stopped laundering
///     an existing balance through a transfer, and pick B removes
///     even that stop.
///   - What REMAINS in checkTransfer is ONLY the G2=A receiver
///     weekly-limit check: a wallet may receive at most 100 GB via
///     transfer per week (weeklyReceived tracker). The per-channel
///     limit (100 minted + 100 received/week, 200 total) is
///     enforced by the separate weekly trackers (weeklyMinted /
///     weeklyReceived), not by any gate — the mint limit is checked
///     in mintForPayment against weeklyMinted, the received limit
///     is checked here against weeklyReceived.
///   - Mint price is LOCKED at $0.30/GB forever in these contracts
///     (R88, picked 2026-12-29, removing the R70-mint-B price-setting
///     function per R72): PRICE_PER_GB_MICRO_USDC = 300_000, a
///     constant, with NO owner setter of any kind — no cap, no
///     timelock, no replacement lever. Changing the price later
///     means deploying a new contract. The portal packages
///     $3/$6/$12 are the price, and "$3 -> 10 GB" is always true.
///   - Operator freeze: A — NO FREEZE. No freeze function exists
///     in either contract. Banning blocks buying and access only;
///     it does not seize or freeze a balance, and since Fix 3
///     (2026-12-29) it does NOT block sending/receiving — the
///     draft-C clean-wallet transfer gate is removed (R70 B alone).
///
/// @dev TRUST NOTES — read before deploying (corrected after the
///   2026-12-29 independent audit, findings F1–F7; see AUDIT.md
///   "FIXES" section — this version still needs a fresh independent
///   re-audit before mainnet):
///   - The operator (daemon) wallet calls mintForPayment and
///     burnForUsage. It CANNOT mint without real USDC pulled from
///     the named buyer (pull model, audit F1/F2), cannot reuse a
///     payment hash, cannot mint to a banned wallet, and cannot
///     burn below the cutoff or more than 2 GB per call / 100 GB
///     per week per wallet (audit F4). It cannot move USDC except
///     through the fixed 85/15 split in mintForPayment, and cannot
///     move anyone's GB tokens. What it CAN still do (accepted,
///     bounded risk): mint to the wrong buyer IF that buyer
///     approved and funded the amount — the operator chooses the
///     buyer parameter, so a compromised daemon key could credit
///     a different approved wallet. Mitigation: daemon key is
///     least-privilege, off-chain reconciliation of every mint
///     against the portal ledger, and monitoring. A daemon-signed
///     attestation would remove this; it is a documented follow-up.
///   - The owner can rotate operator / revenue wallet, register
///     and freeze worker codes, and ban/unban wallets. None of
///     those can move escrowed USDC or GB, and banning does not
///     seize a balance — it only blocks buying and access (since
///     Fix 3, 2026-12-29, it does NOT block sending/receiving).
///     A banned wallet may still burn its own balance
///     down (audit F5) — its balance is not frozen in place.
///   - Worker code lock (R27/R28/R62): a code locks to the first
///     wallet that uses it, forever. A frozen code cannot be used
///     by a new wallet; a wallet already locked to it keeps its
///     +10% price (audit F7 — the frozen check now exempts the
///     locked wallet). An invalid / unverified payment never locks
///     a code, because locking happens inside mintForPayment only.
///   - Mint price is LOCKED at $0.30/GB forever in these contracts
///     (R88, picked 2026-12-29, per R72): PRICE_PER_GB_MICRO_USDC
///     = 300_000 micro-USDC per GB, a constant. The R70-mint-B
///     price-setting function was REMOVED 2026-12-29 — there is
///     no owner price setter of any kind, so the price can never
///     move away from the portal $3/$6/$12 packages. Changing the
///     price later means deploying a new contract. See AUDIT.md
///     §15 (round-3 finding H1, fixed).
///   - DUST (R87, picked 2026-12-29): every mint also mints
///     Reddmule Dust at 10:1 inside ReddmuleToken.mint() — $3 -> 10 GB +
///     1 Dust, $6 -> 20 + 2, $12 -> 40 + 4 (bonus GB included,
///     rounded UP to whole Dust: $12 + code -> 44 GB + 5 Dust, NOT
///     4.4 — Fix 1, 2026-12-29; see ReddmuleToken.dustForMint). Dust is a
///     second balance on the token, not a separate contract.
///     Dust as Wi-Fi is used, pick A (Fix 2, 2026-12-29): Dust
///     STAYS when GB is burned for usage — burnForUsage never
///     burns Dust. Off-chain, Dust is only spent to turn on/keep
///     on Wi-Fi: the cellular reserve spends down 10 GB -> 0.5 GB
///     (portal R48/R65), then access is halted until top-up — the
///     portal halts with exactly "not enough reddmule dust" or
///     "not enough reddmule wifi gb".
///   - DRAFT ONLY: no mainnet deployment, no wiring into the
///     portal / control panel. Mainnet only — no testnet
///     rehearsal, user decision 2026-12-29.
interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
    function balanceOf(address account) external view returns (uint256);
}

/// @notice Minimal view of the ReddmuleToken, used ONLY to validate the
/// constructor (audit G5): a candidate token_ must be a ReddmuleToken —
/// it must expose owner(). A contract with no owner() (e.g.
/// MockUSDC) reverts the constructor, so a wrong-token deployment
/// fails loudly at deploy time instead of opaquely at first mint.
interface IReddmuleTokenCheck {
    function owner() external view returns (address);
}

contract AccessMetering is ITransferHook {
    // Kinds in the append-only ledger (R53): 0 mint, 1 transfer, 2 burn.
    uint8 public constant KIND_MINT = 0;
    uint8 public constant KIND_TRANSFER = 1;
    uint8 public constant KIND_BURN = 2;

    /// @notice Mint price, micro-USDC per GB — LOCKED at $0.30/GB
    /// forever (R88, picked 2026-12-29, per R72). A constant, not
    /// a state variable: there is NO owner price setter of any
    /// kind (the setter was removed 2026-12-29 — see AUDIT.md
    /// §15, round-3 finding H1). Changing the price later means
    /// deploying a new contract.
    uint256 public constant PRICE_PER_GB_MICRO_USDC = 300_000;
    /// @notice Exact package amounts (R89, picked 2026-12-30): the
    /// ONLY USDC amounts mintForPayment accepts — $3, $6, $12,
    /// direct on the cent. Any other amount reverts and credits $0.
    /// Supersedes R59's tier-fallback rule ($11.90 -> $6 package +
    /// $5.90 back, $13 -> $12 package + $1 back): there is no
    /// fallback tier and no excess to refund — in the pull model
    /// the mint only pulls the exact package amount, so excess
    /// USDC never leaves the customer's wallet. (R59's
    /// MIN_BUY_MICRO_USDC >= $3 minimum is removed: ">= $3" is
    /// no longer the rule, exactness is.)
    uint256 public constant PACKAGE_3_MICRO_USDC = 3_000_000;
    uint256 public constant PACKAGE_6_MICRO_USDC = 6_000_000;
    uint256 public constant PACKAGE_12_MICRO_USDC = 12_000_000;
    /// @notice Commission: 15% of revenue, no cap (R25 A, R26 C).
    uint256 public constant COMMISSION_BPS = 1500;
    /// @notice Worker-code bonus GB: +10% on every package (R27 B, R29 D).
    uint256 public constant BONUS_BPS = 1000;
    /// @notice Peer is cut off at 0.1 GB remaining (R14). Burns stop here.
    uint256 public constant CUTOFF_GB = 1e17; // 0.1 GB in 18-decimal units
    /// @notice 100 GB per wallet per week (R15).
    uint256 public constant WEEKLY_LIMIT_GB = 100e18;
    uint256 public constant WEEK = 7 days;
    /// @notice Max metered burn in one burnForUsage call (audit F4).
    /// At 200 Mbit/s a 60-second metering interval can move at most
    /// ~1.5 GB, so 2 GB leaves margin and bounds a compromised
    /// operator key to 2 GB per call.
    uint256 public constant MAX_BURN_PER_CALL_GB = 2e18;
    /// @notice Max metered burn per wallet per week (audit F4).
    uint256 public constant MAX_BURN_PER_WEEK_GB = 100e18;
    /// @notice Official Polygon USDC, chain 137 (mainnet only).
    /// Audit G5 (FIXED 2026-12-29): the mainnet deployment MUST
    /// use this address — see usdcIsOfficial() and the blocking
    /// deployment-plan gate. Local tests use MockUSDC, so the
    /// constructor cannot hard-require it (that would break every
    /// local test); instead the deployment plan asserts
    /// usdcIsOfficial() == true on-chain before any wiring.
    address public constant OFFICIAL_USDC = 0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359;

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
        bytes32 refHash; // payment hash for mint, zero otherwise (see ReddmuleToken)
        uint64 timestamp;
    }

    IERC20 public immutable usdc;
    ReddmuleToken public immutable token;
    address public immutable owner;

    /// @notice Daemon / server wallet: verifies payments off-chain and
    /// calls mintForPayment / burnForUsage. Rotatable by the owner.
    address public operator;
    /// @notice Where the operator's 85% (or 100%) of each sale goes.
    address public revenueWallet;

    /// @notice One hash = one credit, forever (R38/R54). True once a
    /// payment hash has been credited; a second use reverts. In the
    /// pull model (audit F1/F2) the hash is a one-time order nonce,
    /// not a Polygon transaction hash of a prior payment.
    mapping(bytes32 => bool) public paymentHashUsed;
    /// @notice Banned wallets: cannot buy and cannot access. A banned
    /// wallet CAN send and CAN receive GB (Fix 3, 2026-12-29: the
    /// draft-C clean-wallet transfer gate is removed, R70 B alone —
    /// a ban no longer blocks a transfer). A banned wallet may still
    /// burn its own balance down (F5).
    mapping(address => bool) public banned;
    /// @notice Worker codes, keyed by keccak256 of the 5-digit code.
    mapping(bytes32 => WorkerCode) public workerCodes;
    /// @notice GB received via TRANSFER per wallet per 7-day week
    /// (transfers-in ONLY — mints do NOT count here). Used for the
    /// transfer-receiver limit. Audit G2 — CONFIRMED 2026-12-29
    /// (G2=A, picked by the user): R15 is per-channel — 100 GB
    /// minted/week (weeklyMinted) AND 100 GB received via transfer/
    /// week (this mapping), 200 GB total max. Mints no longer add
    /// to this mapping, so the two channels are independent and an
    /// unsolicited transfer still cannot block a victim's minting
    /// (audit F9). CONFIRMED, do not change.
    mapping(address => mapping(uint256 => uint256)) public weeklyReceived;
    /// @notice GB minted per wallet per 7-day week (mint only, audit
    /// F9). The mint weekly limit is checked against THIS, not
    /// weeklyReceived, so an unsolicited transfer cannot fill a
    /// victim's mint limit and block their purchase.
    mapping(address => mapping(uint256 => uint256)) public weeklyMinted;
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
    /// 0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359 (chain 137, mainnet only).
    /// No test token — mainnet deployment only, user decision 2026-12-29.
    /// @param token_ Deployed ReddmuleToken address.
    /// @param operator_ Daemon/server wallet.
    /// @param revenueWallet_ Operator revenue wallet.
    constructor(address usdcToken, address token_, address operator_, address revenueWallet_) {
        require(usdcToken != address(0), "usdc is zero address");
        require(token_ != address(0), "token is zero address");
        // Audit F15: usdc and token must be contracts, not EOAs or
        // wrong addresses — a wrong address is not caught otherwise.
        require(usdcToken.code.length > 0, "usdc is not a contract");
        require(token_.code.length > 0, "token is not a contract");
        // Audit G5 (FIXED 2026-12-29): token_ must be a ReddmuleToken —
        // it must expose owner(). Deploying with MockUSDC (or any
        // non-ReddmuleToken contract) as token_ reverts here, loudly, at
        // deploy time. usdcToken must not be the token, this
        // contract, or the operator/revenue wallets. The official-
        // USDC check itself is usdcIsOfficial() + the blocking
        // deployment-plan gate (hard-requiring it here would break
        // local tests, which use MockUSDC by design).
        require(usdcToken != token_, "usdc is the token");
        require(usdcToken != address(this), "usdc is this contract");
        require(token_ != address(this), "token is this contract");
        require(IReddmuleTokenCheck(token_).owner() != address(0), "token is not ReddmuleToken");
        require(operator_ != address(0), "operator is zero address");
        require(revenueWallet_ != address(0), "revenue wallet is zero address");
        usdc = IERC20(usdcToken);
        token = ReddmuleToken(token_);
        owner = msg.sender;
        operator = operator_;
        revenueWallet = revenueWallet_;
    }

    /// @notice True only if the USDC in this deployment is the
    /// official Polygon USDC (chain 137). Audit G5: the deployment
    /// plan MUST assert this is true on-chain before wiring on
    /// mainnet. False in local tests (MockUSDC) — expected there.
    function usdcIsOfficial() public view returns (bool) {
        return address(usdc) == OFFICIAL_USDC;
    }

    // ------------------------------------------------------------------
    // Pricing views (R88: price LOCKED at $0.30/GB forever, constant)
    // ------------------------------------------------------------------

    /// @notice GB minted for a USDC amount at the LOCKED $0.30/GB
    /// mint price, before bonus. $3 -> 10 GB, $6 -> 20 GB,
    /// $12 -> 40 GB — always, because the price cannot change.
    /// Pure: the price is a compile-time constant (R88).
    /// R89 (picked 2026-12-30): EXACT PACKAGES ONLY — this
    /// reverts for any amount that is not exactly $3, $6 or $12.
    /// There is no proportional minting ($3.50 -> 11.666 GB no
    /// longer exists) and no tier fallback ($11.90 no longer
    /// credits the $6 package). The exactness check lives here
    /// so every mint path that converts USDC to GB inherits it;
    /// mintForPayment checks it again before pulling USDC.
    function gbForUsdc(uint256 usdcAmount) public pure returns (uint256) {
        require(isExactPackageAmount(usdcAmount), "not an exact package amount ($3/$6/$12 only)");
        return (usdcAmount * 1e18) / PRICE_PER_GB_MICRO_USDC;
    }

    /// @notice True only for the exact package amounts $3, $6,
    /// $12 (R89). Anything else — $2.99, $3.01, $5.90, $11.90,
    /// $12.01, $13, $30 — returns false and reverts in
    /// mintForPayment / gbForUsdc, crediting $0 and pulling $0.
    function isExactPackageAmount(uint256 usdcAmount) public pure returns (bool) {
        return usdcAmount == PACKAGE_3_MICRO_USDC ||
            usdcAmount == PACKAGE_6_MICRO_USDC ||
            usdcAmount == PACKAGE_12_MICRO_USDC;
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

    /// @notice Credit GB for a USDC payment — PULL MODEL (audit F1/F2).
    /// Called by the operator AFTER off-chain verification (R37/R57):
    /// buyer wallet, package amount exactly $3, $6 or $12 (R89), worker code if any, and
    /// that the buyer has approved this contract for that amount.
    /// The contract PULLS the USDC from the buyer with transferFrom,
    /// so sender + amount + token are bound on-chain. An invented
    /// hash cannot mint (no USDC is pulled without the buyer's
    /// approval and balance), and minting "to an attacker" pulls
    /// USDC from that attacker, not from the real buyer.
    /// @param paymentHash One-time order nonce (e.g. keccak256 of
    /// order id + buyer + amount). NOT a Polygon transaction hash
    /// of a prior payment — there is no prior payment in the pull
    /// model. One hash = one credit, forever — reuse reverts.
    /// @param buyer Wallet to mint GB to AND to pull USDC from
    /// (must have approved this contract for usdcAmount).
    /// @param usdcAmount Micro-USDC to pull (6 decimals).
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
        // R89 (picked 2026-12-30): EXACT PACKAGES ONLY. $3, $6 or
        // $12, direct on the cent — nothing more, nothing less.
        // Any other amount reverts here, before any USDC is pulled
        // and before the payment hash is consumed, so a failed
        // attempt credits $0, pulls $0, and the hash stays usable
        // for a later exact-amount attempt. Supersedes R59's
        // tier fallback ($11.90 -> $6 package + $5.90 back, $13 ->
        // $12 package + $1 back): no fallback tier, no excess to
        // refund, no manual send-back by the operator.
        require(isExactPackageAmount(usdcAmount), "not an exact package amount ($3/$6/$12 only)");

        uint256 gbAmount = gbForUsdc(usdcAmount);
        require(gbAmount > 0, "GB amount is zero");
        uint256 week = currentWeek();

        // Worker code: lock, bonus, commission. No code = regular price.
        // Bonus is computed BEFORE the weekly check (audit F6): the
        // limit applies to the total minted, bonus included.
        address worker = address(0);
        uint256 workerCommission = 0;
        uint256 bonusGb = 0;
        if (codeHash != bytes32(0)) {
            WorkerCode storage code = workerCodes[codeHash];
            require(code.exists, "unknown worker code");
            // Audit F7: a frozen code blocks NEW wallets only — the
            // wallet already locked to it keeps its +10% price (R62).
            require(!code.frozen || code.lockedWallet == buyer, "worker code is frozen");
            require(
                code.lockedWallet == address(0) || code.lockedWallet == buyer,
                "code locked to another wallet"
            );
            worker = code.worker;
            workerCommission = (usdcAmount * COMMISSION_BPS) / 10000; // 15%
            bonusGb = (gbAmount * BONUS_BPS) / 10000; // +10% GB, operator pays
        }

        // Audit G7 (FIXED 2026-12-29): the worker must not be the
        // buyer — otherwise the buyer pays their own $1.80
        // commission back to themselves on their own purchase.
        require(worker != buyer, "worker cannot be the buyer");

        uint256 totalGb = gbAmount + bonusGb;
        // Audit F6 + F9: the mint weekly limit is checked against
        // weeklyMinted (mints only), including the bonus, so a
        // $30+code mint cannot create 110 GB against a 100 GB limit
        // and an unsolicited transfer cannot fill a victim's limit.
        require(
            weeklyMinted[buyer][week] + totalGb <= WEEKLY_LIMIT_GB,
            "100 GB/week limit"
        );

        // Effects before interactions (all state changes happen
        // before any external call, so a failed pull reverts the
        // whole transaction including the code lock — a failed
        // payment never locks a code, R62).
        paymentHashUsed[paymentHash] = true;
        weeklyMinted[buyer][week] += totalGb;
        // Audit G2 (FIXED 2026-12-29): a mint does NOT add to
        // weeklyReceived — that mapping is transfers-in only
        // (per-channel R15: 100 minted/week AND 100 received/week).
        if (codeHash != bytes32(0)) {
            workerCodes[codeHash].lockedWallet = buyer;
        }

        // Pull the payment from the buyer (audit F1/F2). This is the
        // on-chain payment: it reverts if the buyer never approved
        // this contract, approved too little, or holds too little.
        _safeTransferFrom(buyer, usdcAmount);

        // Split the USDC at once: 85% operator / 15% worker, or 100%
        // operator with no code. The bonus GB costs the operator
        // $0.30/GB at the locked mint price, in minted value, not extra USDC (R29 D).
        if (worker != address(0) && workerCommission > 0) {
            _safeTransfer(worker, workerCommission);
            _safeTransfer(revenueWallet, usdcAmount - workerCommission);
        } else {
            _safeTransfer(revenueWallet, usdcAmount);
        }

        token.mint(buyer, totalGb, paymentHash);
        emit PaymentCredited(paymentHash, buyer, usdcAmount, totalGb, worker, workerCommission);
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
    /// Audit F4 caps: a single call may burn at most 2 GB, and at
    /// most 100 GB per wallet per week. At 200 Mbit/s a 60-second
    /// poll can move at most ~1.5 GB, so a legitimate daemon call
    /// never hits the 2 GB cap — a call that does is either a bug
    /// or a compromised operator key, and it is bounded to 2 GB.
    /// The daemon must supply usage from a real `wg show wg0
    /// transfer` poll (see the sale-flow note above); a signed
    /// usage attestation is a documented follow-up, not in this
    /// version. Works for banned wallets too (F5): banning blocks
    /// buying/access, it does not freeze the balance, so usage
    /// already consumed can still be burned down. R87 Fix 2
    /// (pick A, 2026-12-29): burning GB for usage does NOT burn
    /// Dust — Dust stays (dustBalanceOf untouched); the 10 GB ->
    /// 0.5 GB Dust spend-down is the off-chain cellular-reserve
    /// cycle (portal R48/R65), not a burn here.
    function burnForUsage(address wallet, uint256 gbUsed) external onlyOperator nonReentrant {
        require(wallet != address(0), "wallet is zero address");
        require(gbUsed > 0, "usage is zero");
        require(gbUsed <= MAX_BURN_PER_CALL_GB, "burn exceeds 2 GB per call");
        uint256 balance = token.balanceOf(wallet);
        require(balance > CUTOFF_GB, "balance at or below cutoff");
        uint256 burnable = balance - CUTOFF_GB;
        uint256 toBurn = gbUsed > burnable ? burnable : gbUsed;
        uint256 week = currentWeek();
        require(
            weeklyBurned[wallet][week] + toBurn <= MAX_BURN_PER_WEEK_GB,
            "burn exceeds 100 GB per week"
        );
        weeklyBurned[wallet][week] += toBurn;
        token.burnFrom(wallet, toBurn);
        emit UsageBurned(wallet, toBurn, token.balanceOf(wallet));
    }

    // ------------------------------------------------------------------
    // Transfer hook (ITransferHook) — called by ReddmuleToken
    // ------------------------------------------------------------------

    /// @notice Checked before every mint / transfer / burn. Transfer
    /// (kind 1) checks ONLY the G2=A receiver weekly limit (100 GB
    /// received/week via the weeklyReceived tracker). There is NO
    /// clean-wallet check here anymore (Fix 3, 2026-12-29: the
    /// draft-C transfer gate is REMOVED, R70 B alone — a banned
    /// wallet CAN send and CAN receive; that is the accepted
    /// consequence of pick B, recorded in DECISIONS.md R87).
    /// Attribution is NOT carried: the hook records the transfer,
    /// and nothing else follows the GB (R70 B).
    function checkTransfer(address, address to, uint256 amount, uint8 kind) external view override onlyToken {
        if (kind == KIND_TRANSFER) {
            // Fix 3 (2026-12-29): NO banned-sender / banned-receiver
            // check — the draft-C clean-wallet gate is removed.
            // The G2=A received-channel limit REMAINS, enforced by
            // the weeklyReceived tracker (not by any gate).
            require(
                weeklyReceived[to][currentWeek()] + amount <= WEEKLY_LIMIT_GB,
                "receiver 100 GB/week limit"
            );
        } else if (kind == KIND_MINT) {
            require(!banned[to], "receiver is banned");
        } else if (kind == KIND_BURN) {
            // Audit F5: a burn destroys the wallet's own GB — it
            // does not move it anywhere. Blocking it would make a
            // banned balance unburnable and unusable, i.e. de facto
            // frozen, contradicting R70 "no freeze / balance not
            // seized". So burns are NOT blocked for banned wallets:
            // a banned wallet may burn its own balance down, and
            // burnForUsage may burn usage already consumed.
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
    /// Audit G7 (FIXED 2026-12-29): the worker must be a real
    /// payout wallet — not this contract, the token, the USDC
    /// token, or the owner (commission to any of those would be
    /// stranded or paid back to the operator). The worker==buyer
    /// case is also blocked at mint time (see mintForPayment).
    function registerWorker(bytes32 codeHash, address worker) external onlyOwner {
        require(codeHash != bytes32(0), "code hash is zero");
        require(worker != address(0), "worker is zero address");
        require(worker != address(this), "worker is this contract");
        require(worker != address(token), "worker is the token");
        require(worker != address(usdc), "worker is the USDC token");
        require(worker != owner, "worker is the owner");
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

    /// @notice Ban / unban a wallet. Blocks buying and access. Does
    /// NOT block sending or receiving GB (Fix 3, 2026-12-29: the
    /// draft-C clean-wallet transfer gate is removed, R70 B alone).
    /// Does NOT seize or freeze the balance itself:
    /// a banned wallet may still burn its own balance down (F5),
    /// and metered usage already consumed may still be burned.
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
    /// Audit G7 (FIXED 2026-12-29): same guard as registerWorker —
    /// the revenue wallet must be a real payout wallet, not this
    /// contract, the token, or the USDC token (sales to any of
    /// those would strand USDC — see G4/sweepUsdc).
    function setRevenueWallet(address revenueWallet_) external onlyOwner {
        require(revenueWallet_ != address(0), "revenue wallet is zero address");
        require(revenueWallet_ != address(this), "revenue is this contract");
        require(revenueWallet_ != address(token), "revenue is the token");
        require(revenueWallet_ != address(usdc), "revenue is the USDC token");
        revenueWallet = revenueWallet_;
        emit RevenueWalletChanged(revenueWallet_);
    }

    /// @notice Sweep USDC stranded in this contract to the revenue
    /// wallet. Audit G4 (FIXED 2026-12-29): a correct mint leaves
    /// a 0 USDC balance (the pull is split out in the same
    /// transaction), so any balance here is accidental — a
    /// donation, a misdirected payment, or a misconfigured payout
    /// address. Owner-only, to the revenue wallet only, with an
    /// event. It cannot move GB, and it cannot move USDC that is
    /// part of an in-flight mint (there is none between txs).
    event UsdcSwept(uint256 amount);

    function sweepUsdc() external onlyOwner nonReentrant {
        uint256 amount = usdc.balanceOf(address(this));
        require(amount > 0, "no stranded USDC");
        _safeTransfer(revenueWallet, amount);
        emit UsdcSwept(amount);
    }

    // ------------------------------------------------------------------
    // Safe ERC-20 helpers (tolerate tokens that return no bool)
    // ------------------------------------------------------------------

    function _safeTransfer(address to, uint256 amount) private {
        (bool ok, bytes memory data) =
            address(usdc).call(abi.encodeWithSelector(IERC20.transfer.selector, to, amount));
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "USDC transfer failed");
    }

    /// @notice Pull USDC from a buyer who approved this contract
    /// (audit F1/F2 pull model). Tolerates tokens returning no bool.
    function _safeTransferFrom(address from, uint256 amount) private {
        (bool ok, bytes memory data) = address(usdc).call(
            abi.encodeWithSelector(IERC20.transferFrom.selector, from, address(this), amount)
        );
        require(ok && (data.length == 0 || abi.decode(data, (bool))), "USDC pull failed");
    }
}
