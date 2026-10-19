  // SPDX-License-Identifier: MIT
  pragma solidity ^0.8.20;

  interface IAgeVerifier {
      function verifyProof(
          uint[2] calldata _pA,
          uint[2][2] calldata _pB,
          uint[2] calldata _pC,
          uint[5] calldata _pubSignals
      ) external view returns (bool);
  }

  interface ICitizenVerifier {
      function verifyProof(
          uint[2] calldata _pA,
          uint[2][2] calldata _pB,
          uint[2] calldata _pC,
          uint[2] calldata _pubSignals
      ) external view returns (bool);
  }

  interface IMemberVerifier {
      function verifyProof(
          uint[2] calldata _pA,
          uint[2][2] calldata _pB,
          uint[2] calldata _pC,
          uint[2] calldata _pubSignals
      ) external view returns (bool);
  }

  interface IIncomeVerifier {
      function verifyProof(
          uint[2] calldata _pA,
          uint[2][2] calldata _pB,
          uint[2] calldata _pC,
          uint[2] calldata _pubSignals
      ) external view returns (bool);
  }

  interface INullIDRegistry {
      function recordVerification(bytes32 did, string calldata claimType) external;
  }

  interface ICredentialStore {
      function isValid(bytes32 poseidonHash) external view returns (bool);
  }

  contract NullIDVerifier {
      address public immutable owner;
      IAgeVerifier   public immutable ageVerifier;
      ICitizenVerifier public immutable citizenVerifier;
      IMemberVerifier  public immutable memberVerifier;
      IIncomeVerifier  public immutable incomeVerifier;
      INullIDRegistry  public immutable registry;
      ICredentialStore public immutable credentialStore;

      event ProofVerified(bytes32 indexed did, string claimType);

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
          address _credentialStore
      ) {
          owner = msg.sender;
          ageVerifier     = IAgeVerifier(_ageVerifier);
          citizenVerifier = ICitizenVerifier(_citizenVerifier);
          memberVerifier  = IMemberVerifier(_memberVerifier);
          incomeVerifier  = IIncomeVerifier(_incomeVerifier);
          registry        = INullIDRegistry(_registry);
          credentialStore = ICredentialStore(_credentialStore);
      }

      // _pubSignals: [isAdult, currentYear, currentMonth, currentDay, minAge]
      function verifyAge(
          bytes32 did,
          bytes32 credentialHash,
          uint[2] calldata _pA,
          uint[2][2] calldata _pB,
          uint[2] calldata _pC,
          uint[5] calldata _pubSignals
      ) external {
          require(credentialStore.isValid(credentialHash), "Credential invalid or revoked");
          require(ageVerifier.verifyProof(_pA, _pB, _pC, _pubSignals), "Invalid proof");
          require(_pubSignals[0] == 1, "Age check failed");
          registry.recordVerification(did, "ageCheck");
          emit ProofVerified(did, "ageCheck");
      }

      // _pubSignals: [isCitizen, requiredCountry]
      function verifyCitizenship(
          bytes32 did,
          bytes32 credentialHash,
          uint[2] calldata _pA,
          uint[2][2] calldata _pB,
          uint[2] calldata _pC,
          uint[2] calldata _pubSignals
      ) external {
          require(credentialStore.isValid(credentialHash), "Credential invalid or revoked");
          require(citizenVerifier.verifyProof(_pA, _pB, _pC, _pubSignals), "Invalid proof");
          require(_pubSignals[0] == 1, "Citizenship check failed");
          registry.recordVerification(did, "citizenCheck");
          emit ProofVerified(did, "citizenCheck");
      }

      // _pubSignals: [isMember, merkleRoot]
      function verifyMembership(
          bytes32 did,
          bytes32 credentialHash,
          uint[2] calldata _pA,
          uint[2][2] calldata _pB,
          uint[2] calldata _pC,
          uint[2] calldata _pubSignals
      ) external {
          require(credentialStore.isValid(credentialHash), "Credential invalid or revoked");
          require(memberVerifier.verifyProof(_pA, _pB, _pC, _pubSignals), "Invalid proof");
          require(_pubSignals[0] == 1, "Membership check failed");
          registry.recordVerification(did, "memberCheck");
          emit ProofVerified(did, "memberCheck");
      }

      // _pubSignals: [isEligible, maxIncome]
      function verifyIncome(
          bytes32 did,
          bytes32 credentialHash,
          uint[2] calldata _pA,
          uint[2][2] calldata _pB,
          uint[2] calldata _pC,
          uint[2] calldata _pubSignals
      ) external {
          require(credentialStore.isValid(credentialHash), "Credential invalid or revoked");
          require(incomeVerifier.verifyProof(_pA, _pB, _pC, _pubSignals), "Invalid proof");
          require(_pubSignals[0] == 1, "Income check failed");
          registry.recordVerification(did, "incomeCheck");
          emit ProofVerified(did, "incomeCheck");
      }
  }
