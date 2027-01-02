// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/// Test doubles that accept or reject every proof.
contract MockAgeVerifier {
    bool private immutable result;

    constructor(bool _result) {
        result = _result;
    }

    function verifyProof(
        uint256[2] calldata,
        uint256[2][2] calldata,
        uint256[2] calldata,
        uint256[4] calldata
    ) external view returns (bool) {
        return result;
    }
}

contract MockClaimVerifier {
    bool private immutable result;

    constructor(bool _result) {
        result = _result;
    }

    function verifyProof(
        uint256[2] calldata,
        uint256[2][2] calldata,
        uint256[2] calldata,
        uint256[3] calldata
    ) external view returns (bool) {
        return result;
    }
}
