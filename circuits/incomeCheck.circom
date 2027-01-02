pragma circom 2.1.0;

include "circomlib/circuits/bitify.circom";
include "circomlib/circuits/comparators.circom";
include "credential.circom";

// Proves that the holder's monthly net income (whole TL) is at most maxIncome.
//
// Public signals: [credentialHash, did, maxIncome]
template IncomeCheck() {
    signal input income;
    signal input salt;

    signal input did;
    signal input maxIncome;

    signal output credentialHash;

    // 32 bits, up to about 4.29 billion TL. Without the range checks, a very large
    // field element could pass the comparison.
    component incomeBits = Num2Bits(32);
    incomeBits.in <== income;
    component maxBits = Num2Bits(32);
    maxBits.in <== maxIncome;

    component lte = LessEqThan(32);
    lte.in[0] <== income;
    lte.in[1] <== maxIncome;
    lte.out === 1;

    component commitment = CredentialCommitment(3);
    commitment.value <== income;
    commitment.did <== did;
    commitment.salt <== salt;
    credentialHash <== commitment.out;
}

component main {public [did, maxIncome]} = IncomeCheck();
