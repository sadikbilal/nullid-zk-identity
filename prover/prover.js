  const snarkjs = require("snarkjs");                                                                                        
  const path    = require("path");

  const ROOT = path.join(__dirname, "..");

  const CIRCUITS = {
    ageCheck: {
      wasm: path.join(ROOT, "build/ageCheck/ageCheck_js/ageCheck.wasm"),
      zkey: path.join(ROOT, "keys/ageCheck/ageCheck_final.zkey"),                                                            
    },
    citizenCheck: {                                                                                                          
      wasm: path.join(ROOT, "build/citizenCheck/citizenCheck_js/citizenCheck.wasm"),
      zkey: path.join(ROOT, "keys/citizenCheck/citizenCheck_final.zkey"),
    },
    memberCheck: {
      wasm: path.join(ROOT, "build/memberCheck/memberCheck_js/memberCheck.wasm"),
      zkey: path.join(ROOT, "keys/memberCheck/memberCheck_final.zkey"),
    },
    incomeCheck: {
      wasm: path.join(ROOT, "build/incomeCheck/incomeCheck_js/incomeCheck.wasm"),
      zkey: path.join(ROOT, "keys/incomeCheck/incomeCheck_final.zkey"),
    },
  };

  async function generateProof(circuitName, inputs) {
    if (!CIRCUITS[circuitName]) throw new Error(`Unknown circuit: ${circuitName}`);

    const { wasm, zkey } = CIRCUITS[circuitName];
    const { proof, publicSignals } = await snarkjs.groth16.fullProve(inputs, wasm, zkey);

    // Solidity calldata formatına çevir
    const raw = await snarkjs.groth16.exportSolidityCallData(proof, publicSignals);
    const [pA, pB, pC, pubSignals] = JSON.parse("[" + raw + "]");

    // proof: snarkjs raw format (pi_a, pi_b, pi_c) — verifier session submit için
    return { pA, pB, pC, pubSignals, proof, publicSignals };
  }

  module.exports = { generateProof };     