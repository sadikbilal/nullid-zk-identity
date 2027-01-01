pragma circom 2.1.0;

include "circomlib/circuits/poseidon.circom";

// Credential commitment: Poseidon(typeTag, value, did, salt).
// The issuer registers it on-chain. Every circuit recomputes it from the private
// values, so a proof only works for a value that an issuer has attested.
//
// typeTag stops a credential of one type from being used as another.
// did ties the credential to its holder, so a proof cannot be reused for another DID.
// salt must be random: without it, values such as a birth date could be guessed.
template CredentialCommitment(typeTag) {
    signal input value;
    signal input did;
    signal input salt;
    signal output out;

    component h = Poseidon(4);
    h.inputs[0] <== typeTag;
    h.inputs[1] <== value;
    h.inputs[2] <== did;
    h.inputs[3] <== salt;
    out <== h.out;
}
