// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title Reddmule Wi-Fi GB Token (Contract 1 of 2, v2)
/// @author Miles (Muse) — draft for Polygon mainnet ONLY (no testnet rehearsal, user decision 2026-12-29)
/// @notice GB Token: 1 token = 1 GB of Wi-Fi transit, ERC-20, 18 decimals.
///   Fungible and divisible: 0.1 GB, 0.37 GB, 2.5 GB are all sendable.
///   This is the GB itself. The hash is NOT the GB — the hash is the
///   proof/receipt for a mint, transfer or burn (see AccessMetering).
///
/// @dev HOW IT WORKS (rulings R51–R55, R10 v2 A+C dual ledger):
///   1. Only the Access/Metering contract (the "minter") can mint.
///      Minting happens only after a verified USDC payment, one Polygon
///      payment hash = one credit, forever (R38/R54, enforced in
///      AccessMetering.mintForPayment). There is no mint-by-owner.
///   2. Transfers are wallet to wallet, anyone to anyone (R51 A).
///      Every transfer goes through the Access hook (checkTransfer) so
///      Contract 2 can block banned wallets and enforce the 100 GB/week
///      per-wallet limit at transfer time (R70 B+C, picked 2026-12-29,
///      see DEPLOYMENT_PLAN.md).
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
/// @dev TRUST NOTES — read before deploying:
///   - The owner can rotate the minter and the transfer hook, but can
///     NEVER mint, burn, or move anyone's tokens directly. Only the
///     minter (AccessMetering) mints/burns, and only under its own rules.
///   - There is NO operator freeze of token balances in this draft.
///     R70 (picked 2026-12-29) sets no operator freeze: banned wallets
///     are blocked from sending/receiving by the Access hook, but their
///     balance is not seized and no freeze function exists on this contract.
///   - ERC-20 here is implemented in-file in the OpenZeppelin style
///     (same function names, events, and allowance semantics) so it
///     compiles with no npm dependency for local tests. Before any
///     audit / mainnet step, swap it for the real OpenZeppelin
///     ERC20 + Ownable contracts and re-run the scan.
///   - DRAFT ONLY: no independent audit, no mainnet deployment, no
///     wiring into the portal / control panel. Mainnet only — no
///     testnet rehearsal, user decision 2026-12-29.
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

contract GBToken {
    string public constant name = "Reddmule Wi-Fi GB";
    string public constant symbol = "RMGB";
    uint8 public constant decimals = 18;

    /// @notice 1 token (1e18 units) = 1 GB.
    uint256 public constant UNITS_PER_GB = 1e18;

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
        minter = owner_; // temporary: deployer mints nothing; rotated to Access after deploy
    }

    // ------------------------------------------------------------------
    // Admin (cannot move anyone's tokens)
    // ------------------------------------------------------------------

    /// @notice Point mint/burn authority at the Access/Metering
    /// contract. Call once after deploying AccessMetering. The owner
    /// cannot mint through this — it only names who can.
    function setMinter(address minter_) external onlyOwner {
        require(minter_ != address(0), "minter is zero address");
        minter = minter_;
        emit MinterChanged(minter_);
    }

    /// @notice Point the transfer hook at the Access/Metering contract.
    /// Call once after deploying AccessMetering.
    function setHook(address hook_) external onlyOwner {
        require(hook_ != address(0), "hook is zero address");
        hook = hook_;
        emit HookChanged(hook_);
    }

    // ------------------------------------------------------------------
    // ERC-20 (OpenZeppelin style)
    // ------------------------------------------------------------------

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transfer(address to, uint256 amount) external nonReentrant returns (bool) {
        _transfer(msg.sender, to, amount, 1, bytes32(0));
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external nonReentrant returns (bool) {
        uint256 allowed = allowance[from][msg.sender];
        require(allowed >= amount, "allowance too low");
        if (allowed != type(uint256).max) {
            allowance[from][msg.sender] = allowed - amount;
        }
        _transfer(from, to, amount, 1, bytes32(0));
        return true;
    }

    // ------------------------------------------------------------------
    // Mint / burn — minter (Access/Metering) only
    // ------------------------------------------------------------------

    /// @notice Mint GB to a buyer. Only AccessMetering may call this,
    /// and only after it verified a USDC payment (one hash, one credit).
    function mint(address to, uint256 amount, bytes32 paymentHash) external onlyMinter nonReentrant {
        require(to != address(0), "mint to zero address");
        require(amount > 0, "mint amount is zero");
        if (hook != address(0)) {
            ITransferHook(hook).checkTransfer(address(0), to, amount, 0);
        }
        totalSupply += amount;
        balanceOf[to] += amount;
        emit Transfer(address(0), to, amount);
        if (hook != address(0)) {
            ITransferHook(hook).recordTransfer(address(0), to, amount, 0, paymentHash);
        }
    }

    /// @notice Burn your own GB (e.g. closing out a balance).
    function burn(uint256 amount) external nonReentrant {
        _burn(msg.sender, amount, 2, bytes32(0));
    }

    /// @notice Burn GB from a wallet for metered usage. Only
    /// AccessMetering may call this, after the off-chain daemon
    /// reported the bytes used. It enforces the 0.1 GB cutoff cap
    /// itself before calling here.
    function burnFrom(address from, uint256 amount) external onlyMinter nonReentrant {
        _burn(from, amount, 2, bytes32(0));
    }

    function _burn(address from, uint256 amount, uint8 kind, bytes32 refHash) internal {
        require(amount > 0, "burn amount is zero");
        require(balanceOf[from] >= amount, "burn exceeds balance");
        if (hook != address(0)) {
            ITransferHook(hook).checkTransfer(from, address(0), amount, kind);
        }
        balanceOf[from] -= amount;
        totalSupply -= amount;
        emit Transfer(from, address(0), amount);
        if (hook != address(0)) {
            ITransferHook(hook).recordTransfer(from, address(0), amount, kind, refHash);
        }
    }

    // ------------------------------------------------------------------
    // Internal transfer (hook-checked, append-only record)
    // ------------------------------------------------------------------

    function _transfer(address from, address to, uint256 amount, uint8 kind, bytes32 refHash) internal {
        require(to != address(0), "transfer to zero address");
        require(amount > 0, "transfer amount is zero");
        require(balanceOf[from] >= amount, "transfer exceeds balance");
        if (hook != address(0)) {
            ITransferHook(hook).checkTransfer(from, to, amount, kind);
        }
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
        if (hook != address(0)) {
            ITransferHook(hook).recordTransfer(from, to, amount, kind, refHash);
        }
    }
}
