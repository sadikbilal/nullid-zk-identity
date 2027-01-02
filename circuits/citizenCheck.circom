pragma circom 2.1.0;

include "credential.circom";

// Proves that the holder's credential is for requiredCountry.
//
// Public signals: [credentialHash, did, requiredCountry]
template CitizenCheck() {
    signal input salt;

    signal input did;
    signal input requiredCountry;

    signal output credentialHash;

    // Using requiredCountry as the committed value is the equality check: a credential
    // for another country has a different hash.
    component commitment = CredentialCommitment(2);
    commitment.value <== requiredCountry;
    commitment.did <== did;
    commitment.salt <== salt;
    credentialHash <== commitment.out;
}

component main {public [did, requiredCountry]} = CitizenCheck();
