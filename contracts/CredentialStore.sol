  // SPDX-License-Identifier: MIT
  pragma solidity ^0.8.20;                                                                                                   
  
  contract CredentialStore {                                                                                                 
      address public immutable owner;
      mapping(address => bool) public authorizedIssuers;
      mapping(bytes32 => bool) private registered;                                                                           
      mapping(bytes32 => bool) private revoked;
                                                                                                                             
      event CredentialRegistered(bytes32 indexed poseidonHash);
      event CredentialRevoked(bytes32 indexed poseidonHash);                                                                 
                                                                                                                             
      modifier onlyOwner() {
          require(msg.sender == owner, "Not owner");                                                                         
          _;      
      }

      modifier onlyIssuer() {                                                                                                
          require(authorizedIssuers[msg.sender], "Not authorized issuer");
          _;                                                                                                                 
      }           

      constructor() {
          owner = msg.sender;
          authorizedIssuers[msg.sender] = true;                                                                              
      }
                                                                                                                             
      function addIssuer(address issuer) external onlyOwner {
          authorizedIssuers[issuer] = true;
      }                                                                                                                      
  
      function removeIssuer(address issuer) external onlyOwner {                                                             
          authorizedIssuers[issuer] = false;
      }

      function registerCredential(bytes32 poseidonHash) external onlyIssuer {                                                
          registered[poseidonHash] = true;
          emit CredentialRegistered(poseidonHash);                                                                           
      }           

      function revokeCredential(bytes32 poseidonHash) external onlyIssuer {
          revoked[poseidonHash] = true;
          emit CredentialRevoked(poseidonHash);                                                                              
      }
                                                                                                                             
      function isValid(bytes32 poseidonHash) external view returns (bool) {
          return registered[poseidonHash] && !revoked[poseidonHash];
      }                                                                                                                      
  }