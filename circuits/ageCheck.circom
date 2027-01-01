pragma circom 2.1.0;

include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/comparators.circom";
include "credential.circom";

// Proves that the holder is at least minAge years old on currentDate.
// Dates are integers in YYYYMMDD form, so adding minAge * 10000 moves a date
// forward by minAge years and month and day are compared as well.
//
// Public signals: [credentialHash, did, currentDate, minAge]
template AgeCheck() {
    signal input birthDate;
    signal input salt;

    signal input did;
    signal input currentDate;
    signal input minAge;

    signal output credentialHash;

    // The comparator is only sound for inputs in range.
    component birthBits = Num2Bits(27);
    birthBits.in <== birthDate;
    component currentBits = Num2Bits(27);
    currentBits.in <== currentDate;
    component ageBits = Num2Bits(8);
    ageBits.in <== minAge;

    component lte = LessEqThan(28);
    lte.in[0] <== birthDate + minAge * 10000;
    lte.in[1] <== currentDate;
    lte.out === 1;

    component commitment = CredentialCommitment(1);
    commitment.value <== birthDate;
    commitment.did <== did;
    commitment.salt <== salt;
    credentialHash <== commitment.out;
}

component main {public [did, currentDate, minAge]} = AgeCheck();
