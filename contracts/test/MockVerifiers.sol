// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// ─── ageCheck (pubSignals: uint[5]) ──────────────────────────────────────────

contract MockAgeVerifierTrue {
    function verifyProof(
        uint[2] calldata,
        uint[2][2] calldata,
        uint[2] calldata,
        uint[5] calldata
    ) external pure returns (bool) {
        return true;
    }
}

contract MockAgeVerifierFalse {
    function verifyProof(
        uint[2] calldata,
        uint[2][2] calldata,
        uint[2] calldata,
        uint[5] calldata
    ) external pure returns (bool) {
        return false;
    }
}

// ─── citizenCheck (pubSignals: uint[2]) ──────────────────────────────────────

contract MockCitizenVerifierTrue {
    function verifyProof(
        uint[2] calldata,
        uint[2][2] calldata,
        uint[2] calldata,
        uint[2] calldata
    ) external pure returns (bool) {
        return true;
    }
}

contract MockCitizenVerifierFalse {
    function verifyProof(
        uint[2] calldata,
        uint[2][2] calldata,
        uint[2] calldata,
        uint[2] calldata
    ) external pure returns (bool) {
        return false;
    }
}

// ─── memberCheck (pubSignals: uint[2]) ───────────────────────────────────────

contract MockMemberVerifierTrue {
    function verifyProof(
        uint[2] calldata,
        uint[2][2] calldata,
        uint[2] calldata,
        uint[2] calldata
    ) external pure returns (bool) {
        return true;
    }
}

contract MockMemberVerifierFalse {
    function verifyProof(
        uint[2] calldata,
        uint[2][2] calldata,
        uint[2] calldata,
        uint[2] calldata
    ) external pure returns (bool) {
        return false;
    }
}
