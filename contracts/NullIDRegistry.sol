  // SPDX-License-Identifier: MIT
  pragma solidity ^0.8.20;

  contract NullIDRegistry {
      address public immutable owner;
      mapping(address => bool) public authorizedVerifiers;                                                                   
  
      // did => claimType => timestamp (0 = dogrulanmamis)                                                                   
      mapping(bytes32 => mapping(string => uint256)) private verifications;
                                                                                                                             
      event VerificationRecorded(bytes32 indexed did, string claimType, uint256 timestamp);
                                                                                                                             
      modifier onlyOwner() {
          require(msg.sender == owner, "Not owner");
          _;
      }

      modifier onlyVerifier() {                                                                                              
          require(authorizedVerifiers[msg.sender], "Not authorized verifier");
          _;                                                                                                                 
      }           

      constructor() {
          owner = msg.sender;
      }

      function addVerifier(address verifier) external onlyOwner {                                                            
          authorizedVerifiers[verifier] = true;
      }                                                                                                                      
                  
      function removeVerifier(address verifier) external onlyOwner {
          authorizedVerifiers[verifier] = false;
      }

      function recordVerification(bytes32 did, string calldata claimType) external onlyVerifier {                            
          verifications[did][claimType] = block.timestamp;
          emit VerificationRecorded(did, claimType, block.timestamp);                                                        
      }           

      function isVerified(bytes32 did, string calldata claimType) external view returns (bool) {                             
          return verifications[did][claimType] > 0;
      }                                                                                                                      
                  
      function getVerificationTime(bytes32 did, string calldata claimType) external view returns (uint256) {                 
          return verifications[did][claimType];
      }                                                                                                                      
  }    