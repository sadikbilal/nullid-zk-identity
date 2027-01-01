const path = require("path");
const snarkjs = require("snarkjs");
const { keccak256, toBeHex } = require("ethers");
const { poseidon2, poseidon4 } = require("poseidon-lite");

const ROOT = path.join(__dirname, "..");
const TREE_DEPTH = 16;

// Must match the typeTag values in circuits/*.circom.
const CREDENTIAL_TYPES = { ageCheck: 1n, citizenCheck: 2n, incomeCheck: 3n, memberCheck: 4n };

function artifacts(circuit) {
  if (!(circuit in CREDENTIAL_TYPES)) throw new Error(`Unknown circuit: ${circuit}`);
  return {
    wasm: path.join(ROOT, "build", circuit, `${circuit}_js`, `${circuit}.wasm`),
    zkey: path.join(ROOT, "keys", circuit, `${circuit}_final.zkey`),
  };
}

/** DID (bytes32 hex) as a field element. Same result as NullIDVerifier.didToField. */
function didToField(did) {
  return BigInt(keccak256(did)) >> 8n;
}

/** Commitment that the issuer registers in CredentialStore. */
function credentialCommitment(circuit, { value, did, salt }) {
  return poseidon4([CREDENTIAL_TYPES[circuit], BigInt(value), didToField(did), BigInt(salt)]);
}

/** bytes32 form of a commitment, for CredentialStore.registerCredential. */
function toBytes32(commitment) {
  return toBeHex(commitment, 32);
}

/** Build a depth-16 Poseidon tree padded with zeros. Returns the root and a path function. */
function buildMerkleTree(leaves) {
  const levels = [leaves.map(BigInt)];
  const zeros = [0n];
  for (let d = 0; d < TREE_DEPTH; d++) {
    const level = levels[d];
    const next = [];
    for (let i = 0; i < level.length; i += 2) {
      next.push(poseidon2([level[i], level[i + 1] ?? zeros[d]]));
    }
    levels.push(next);
    zeros.push(poseidon2([zeros[d], zeros[d]]));
  }
  return {
    root: levels[TREE_DEPTH][0],
    path(index) {
      const pathElements = [];
      const pathIndices = [];
      for (let d = 0; d < TREE_DEPTH; d++) {
        pathElements.push(levels[d][index ^ 1] ?? zeros[d]);
        pathIndices.push(index % 2 === 0 ? 1 : 0); // 1: this node is the left child
        index >>= 1;
      }
      return { pathElements, pathIndices };
    },
  };
}

/** Create a proof and return it in the form the Solidity verifier expects. */
async function generateProof(circuit, inputs) {
  const { wasm, zkey } = artifacts(circuit);
  const { proof, publicSignals } = await snarkjs.groth16.fullProve(inputs, wasm, zkey);
  const calldata = await snarkjs.groth16.exportSolidityCallData(proof, publicSignals);
  const [pA, pB, pC, pubSignals] = JSON.parse(`[${calldata}]`);
  return { pA, pB, pC, pubSignals, proof, publicSignals };
}

module.exports = {
  buildMerkleTree,
  credentialCommitment,
  didToField,
  generateProof,
  toBytes32,
};
