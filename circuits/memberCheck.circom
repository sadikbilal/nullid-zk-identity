pragma circom 2.1.0;

include "circomlib/circuits/poseidon.circom";
include "circomlib/circuits/mux1.circom";
include "credential.circom";

template MerklePathStep() {
    signal input current;
    signal input sibling;
    signal input direction; // 1: current is the left child, 0: current is the right child
    signal output next;

    direction * (1 - direction) === 0;

    component left = Mux1();
    left.c[0] <== sibling;
    left.c[1] <== current;
    left.s <== direction;

    component right = Mux1();
    right.c[0] <== current;
    right.c[1] <== sibling;
    right.s <== direction;

    component h = Poseidon(2);
    h.inputs[0] <== left.out;
    h.inputs[1] <== right.out;
    next <== h.out;
}

// Proves that the holder's membership credential is a leaf of the institution's tree.
//
// Public signals: [credentialHash, did, merkleRoot]
template MemberCheck(depth) {
    signal input memberId;
    signal input salt;
    signal input pathElements[depth];
    signal input pathIndices[depth];

    signal input did;
    signal input merkleRoot;

    signal output credentialHash;

    component commitment = CredentialCommitment(4);
    commitment.value <== memberId;
    commitment.did <== did;
    commitment.salt <== salt;
    credentialHash <== commitment.out;

    component steps[depth];
    signal nodes[depth + 1];
    nodes[0] <== commitment.out;
    for (var i = 0; i < depth; i++) {
        steps[i] = MerklePathStep();
        steps[i].current <== nodes[i];
        steps[i].sibling <== pathElements[i];
        steps[i].direction <== pathIndices[i];
        nodes[i + 1] <== steps[i].next;
    }
    nodes[depth] === merkleRoot;
}

component main {public [did, merkleRoot]} = MemberCheck(16);
