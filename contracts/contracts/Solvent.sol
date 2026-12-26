// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import { FHE, ebool, euint64, euint128, externalEuint64 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaBscConfig } from "@fhevm/solidity/config/ZamaConfig.sol";
import { MockUSD } from "./MockUSD.sol";

/// Shows whether an exchange's reserve covers what it owes, without publishing any balance or the total.
contract Solvent is ZamaBscConfig {
    enum Status {
        Unverified,
        Solvent,
        Insolvent
    }

    struct Entry {
        uint64 version;
        euint64 balance;
    }

    struct Attestation {
        uint64 version;
        uint64 time;
        uint128 reserve;
        bool solvent;
    }

    /// The running total is one chain of FHE operations, capped per transaction by the protocol.
    uint256 public constant MAX_BATCH = 8;

    address public immutable operator;
    MockUSD public immutable token;

    /// Grows on every change to the books or the reserve.
    uint64 public version;
    /// Public. Only the operator's deposits and withdrawals move it; tokens sent directly are ignored.
    uint128 public reserve;
    /// Encrypted "total <= reserve" for the current version.
    ebool public pendingResult;

    /// euint128 over euint64 entries, so no entry can wrap the total around.
    euint128 private _total;
    address[] private _customers;
    mapping(address => Entry[]) private _entries;
    Attestation[] private _attestations;

    event BalanceSet(address indexed customer, uint64 indexed version);
    event CheckRequested(uint64 indexed version, uint128 reserve, ebool result);
    event Attested(uint64 indexed version, uint128 reserve, bool solvent);

    error NotOperator();
    error BadBatch();
    error NothingToAttest();

    modifier onlyOperator() {
        if (msg.sender != operator) revert NotOperator();
        _;
    }

    constructor(MockUSD token_) {
        operator = msg.sender;
        token = token_;
    }

    function setBalances(
        address[] calldata customers,
        externalEuint64[] calldata values,
        bytes calldata inputProof
    ) external onlyOperator {
        uint256 n = customers.length;
        if (n == 0 || n > MAX_BATCH || n != values.length) revert BadBatch();

        uint64 next = version + 1;
        euint128 total = _total;
        for (uint256 i; i < n; ++i) {
            address customer = customers[i];
            euint64 value = FHE.fromExternal(values[i], inputProof);
            Entry[] storage history = _entries[customer];
            uint256 length = history.length;
            if (length == 0) _customers.push(customer);
            else total = FHE.sub(total, history[length - 1].balance);
            total = FHE.add(total, value);
            history.push(Entry(next, value));
            FHE.allowThis(value);
            FHE.allow(value, customer);
            emit BalanceSet(customer, next);
        }
        FHE.allowThis(total);
        _total = total;
        _requestCheck(next);
    }

    function depositReserve(uint128 amount) external onlyOperator {
        reserve += amount;
        require(token.transferFrom(msg.sender, address(this), amount));
        _requestCheck(version + 1);
    }

    function withdrawReserve(uint128 amount) external onlyOperator {
        reserve -= amount;
        require(token.transfer(msg.sender, amount));
        _requestCheck(version + 1);
    }

    /// Anyone may publish the answer. The KMS proof is tied to the pending handle, so an old or forged one fails.
    function finalize(bool solvent, bytes calldata decryptionProof) external {
        if (version == 0 || _isAttested()) revert NothingToAttest();
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = ebool.unwrap(pendingResult);
        FHE.checkSignatures(handles, abi.encode(solvent), decryptionProof);
        _attestations.push(Attestation(version, uint64(block.timestamp), reserve, solvent));
        emit Attested(version, reserve, solvent);
    }

    /// Never green without a proof for the current books and reserve.
    function status() external view returns (Status) {
        if (!_isAttested()) return Status.Unverified;
        return _attestations[_attestations.length - 1].solvent ? Status.Solvent : Status.Insolvent;
    }

    function historyOf(address customer) external view returns (Entry[] memory) {
        return _entries[customer];
    }

    function customers() external view returns (address[] memory) {
        return _customers;
    }

    function attestations() external view returns (Attestation[] memory) {
        return _attestations;
    }

    function _isAttested() private view returns (bool) {
        uint256 length = _attestations.length;
        return length != 0 && _attestations[length - 1].version == version;
    }

    function _requestCheck(uint64 next) private {
        version = next;
        ebool result = FHE.le(_total, reserve);
        FHE.allowThis(result);
        FHE.makePubliclyDecryptable(result);
        pendingResult = result;
        emit CheckRequested(next, reserve, result);
    }
}
