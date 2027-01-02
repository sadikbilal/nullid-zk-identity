// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IAgeVerifier {
    function verifyProof(
        uint256[2] calldata _pA,
        uint256[2][2] calldata _pB,
        uint256[2] calldata _pC,
        uint256[4] calldata _pubSignals
    ) external view returns (bool);
}

/// Citizenship, membership and income verifiers share this signature.
interface IClaimVerifier {
    function verifyProof(
        uint256[2] calldata _pA,
        uint256[2][2] calldata _pB,
        uint256[2] calldata _pC,
        uint256[3] calldata _pubSignals
    ) external view returns (bool);
}

interface INullIDRegistry {
    function recordVerification(bytes32 did, string calldata claimType) external;
}

interface ICredentialStore {
    function isValid(bytes32 poseidonHash) external view returns (bool);
}

/// @title NullIDVerifier
/// @notice Accepts a proof only if it belongs to a registered credential and to the given DID,
///         and if it was made for the thresholds stored in this contract.
contract NullIDVerifier {
    /// Thresholds a proof must use. A zero value disables that claim.
    struct Policy {
        uint256 minAge;
        uint256 requiredCountry;
        uint256 merkleRoot;
        uint256 maxIncome;
    }

    address public immutable owner;
    IAgeVerifier public immutable ageVerifier;
    IClaimVerifier public immutable citizenVerifier;
    IClaimVerifier public immutable memberVerifier;
    IClaimVerifier public immutable incomeVerifier;
    INullIDRegistry public immutable registry;
    ICredentialStore public immutable credentialStore;
    Policy public policy;

    event ProofVerified(bytes32 indexed did, string claimType);
    event PolicyUpdated(Policy policy);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    constructor(
        address _ageVerifier,
        address _citizenVerifier,
        address _memberVerifier,
        address _incomeVerifier,
        address _registry,
        address _credentialStore,
        Policy memory _policy
    ) {
        owner = msg.sender;
        ageVerifier = IAgeVerifier(_ageVerifier);
        citizenVerifier = IClaimVerifier(_citizenVerifier);
        memberVerifier = IClaimVerifier(_memberVerifier);
        incomeVerifier = IClaimVerifier(_incomeVerifier);
        registry = INullIDRegistry(_registry);
        credentialStore = ICredentialStore(_credentialStore);
        policy = _policy;
        emit PolicyUpdated(_policy);
    }

    function setPolicy(Policy calldata _policy) external onlyOwner {
        policy = _policy;
        emit PolicyUpdated(_policy);
    }

    /// @notice DID as used inside the circuits: 248 bits, so it always fits the scalar field.
    function didToField(bytes32 did) public pure returns (uint256) {
        return uint256(keccak256(abi.encodePacked(did))) >> 8;
    }

    /// @param _pubSignals [credentialHash, did, currentDate, minAge]
    function verifyAge(
        bytes32 did,
        uint256[2] calldata _pA,
        uint256[2][2] calldata _pB,
        uint256[2] calldata _pC,
        uint256[4] calldata _pubSignals
    ) external {
        _checkBinding(did, _pubSignals[0], _pubSignals[1]);
        // An earlier date only makes the check stricter, so only future dates are refused.
        require(_pubSignals[2] <= today(), "Date in the future");
        _checkPolicy(_pubSignals[3], policy.minAge);
        require(ageVerifier.verifyProof(_pA, _pB, _pC, _pubSignals), "Invalid proof");
        _record(did, "ageCheck");
    }

    /// @param _pubSignals [credentialHash, did, requiredCountry]
    function verifyCitizenship(
        bytes32 did,
        uint256[2] calldata _pA,
        uint256[2][2] calldata _pB,
        uint256[2] calldata _pC,
        uint256[3] calldata _pubSignals
    ) external {
        _checkBinding(did, _pubSignals[0], _pubSignals[1]);
        _checkPolicy(_pubSignals[2], policy.requiredCountry);
        require(citizenVerifier.verifyProof(_pA, _pB, _pC, _pubSignals), "Invalid proof");
        _record(did, "citizenCheck");
    }

    /// @param _pubSignals [credentialHash, did, merkleRoot]
    function verifyMembership(
        bytes32 did,
        uint256[2] calldata _pA,
        uint256[2][2] calldata _pB,
        uint256[2] calldata _pC,
        uint256[3] calldata _pubSignals
    ) external {
        _checkBinding(did, _pubSignals[0], _pubSignals[1]);
        _checkPolicy(_pubSignals[2], policy.merkleRoot);
        require(memberVerifier.verifyProof(_pA, _pB, _pC, _pubSignals), "Invalid proof");
        _record(did, "memberCheck");
    }

    /// @param _pubSignals [credentialHash, did, maxIncome]
    function verifyIncome(
        bytes32 did,
        uint256[2] calldata _pA,
        uint256[2][2] calldata _pB,
        uint256[2] calldata _pC,
        uint256[3] calldata _pubSignals
    ) external {
        _checkBinding(did, _pubSignals[0], _pubSignals[1]);
        _checkPolicy(_pubSignals[2], policy.maxIncome);
        require(incomeVerifier.verifyProof(_pA, _pB, _pC, _pubSignals), "Invalid proof");
        _record(did, "incomeCheck");
    }

    /// @notice Current UTC date as YYYYMMDD.
    /// @dev Days-to-date conversion by Howard Hinnant (civil_from_days), for dates after 1970.
    function today() public view returns (uint256) {
        uint256 z = block.timestamp / 1 days + 719468;
        uint256 era = z / 146097;
        uint256 doe = z - era * 146097;
        uint256 yoe = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
        uint256 doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
        uint256 mp = (5 * doy + 2) / 153;
        uint256 day = doy - (153 * mp + 2) / 5 + 1;
        uint256 month = mp < 10 ? mp + 3 : mp - 9;
        uint256 year = yoe + era * 400 + (month <= 2 ? 1 : 0);
        return year * 10000 + month * 100 + day;
    }

    function _checkBinding(bytes32 did, uint256 credentialHash, uint256 didSignal) private view {
        require(didSignal == didToField(did), "Proof is for another DID");
        require(credentialStore.isValid(bytes32(credentialHash)), "Credential invalid or revoked");
    }

    function _checkPolicy(uint256 signal, uint256 required) private pure {
        require(required != 0, "Claim disabled");
        require(signal == required, "Wrong threshold");
    }

    function _record(bytes32 did, string memory claimType) private {
        registry.recordVerification(did, claimType);
        emit ProofVerified(did, claimType);
    }
}
