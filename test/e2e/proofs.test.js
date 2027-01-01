const { expect } = require("chai");
const { ethers } = require("hardhat");
const {
  buildMerkleTree,
  credentialCommitment,
  didToField,
  generateProof,
  toBytes32,
} = require("../../prover/prover");

// Real circuits, real proofs and the generated Solidity verifiers.
// Needs the output of scripts/build.sh.
describe("End to end with real proofs", function () {
  this.timeout(120000);

  const DID = ethers.id("did:nullid:alice");
  const ATTACKER_DID = ethers.id("did:nullid:mallory");
  const SALT = 1234567890123456789n;
  const TODAY = 20260408n;

  const commit = (circuit, value, did = DID) =>
    credentialCommitment(circuit, { value, did, salt: SALT });
  const args = (p) => [p.pA, p.pB, p.pC, p.pubSignals];

  const members = [commit("memberCheck", 7n), commit("memberCheck", 8n), commit("memberCheck", 42n)];
  const tree = buildMerkleTree(members);

  const inputs = {
    age: (birthDate, did = DID) => ({
      birthDate, salt: SALT, did: didToField(did), currentDate: TODAY, minAge: 18n,
    }),
    citizen: (requiredCountry) => ({ salt: SALT, did: didToField(DID), requiredCountry }),
    income: (income) => ({ income, salt: SALT, did: didToField(DID), maxIncome: 30000n }),
    member: (memberId, index) => ({
      memberId, salt: SALT, did: didToField(DID), merkleRoot: tree.root, ...tree.path(index),
    }),
  };

  let store, registry, verifier;

  beforeEach(async function () {
    store = await ethers.deployContract("CredentialStore");
    registry = await ethers.deployContract("NullIDRegistry");
    verifier = await ethers.deployContract("NullIDVerifier", [
      await ethers.deployContract("AgeCheckVerifier"),
      await ethers.deployContract("CitizenCheckVerifier"),
      await ethers.deployContract("MemberCheckVerifier"),
      await ethers.deployContract("IncomeCheckVerifier"),
      registry,
      store,
      { minAge: 18n, requiredCountry: 792n, merkleRoot: tree.root, maxIncome: 30000n },
    ]);
    await registry.addVerifier(verifier);
    for (const commitment of [
      commit("ageCheck", 20000115n),
      commit("citizenCheck", 792n),
      commit("incomeCheck", 25000n),
      members[2],
    ]) {
      await store.registerCredential(toBytes32(commitment));
    }
  });

  it("accepts all four claims of an honest holder", async function () {
    const age = await generateProof("ageCheck", inputs.age(20000115n));
    await verifier.verifyAge(DID, ...args(age));
    const citizen = await generateProof("citizenCheck", inputs.citizen(792n));
    await verifier.verifyCitizenship(DID, ...args(citizen));
    const income = await generateProof("incomeCheck", inputs.income(25000n));
    await verifier.verifyIncome(DID, ...args(income));
    const member = await generateProof("memberCheck", inputs.member(42n, 2));
    await verifier.verifyMembership(DID, ...args(member));

    for (const claim of ["ageCheck", "citizenCheck", "incomeCheck", "memberCheck"]) {
      expect(await registry.isVerified(DID, claim)).to.equal(true);
    }
  });

  it("rejects an invented birth date, because no issuer registered it", async function () {
    const proof = await generateProof("ageCheck", inputs.age(19800101n));
    await expect(verifier.verifyAge(DID, ...args(proof))).to.be.revertedWith(
      "Credential invalid or revoked"
    );
  });

  it("rejects a proof copied to another DID", async function () {
    const proof = await generateProof("ageCheck", inputs.age(20000115n));
    await expect(verifier.verifyAge(ATTACKER_DID, ...args(proof))).to.be.revertedWith(
      "Proof is for another DID"
    );
    const forged = [...proof.pubSignals];
    forged[1] = didToField(ATTACKER_DID);
    await expect(
      verifier.verifyAge(ATTACKER_DID, proof.pA, proof.pB, proof.pC, forged)
    ).to.be.revertedWith("Invalid proof");
  });

  it("checks age to the day", async function () {
    await generateProof("ageCheck", inputs.age(20080408n)); // turns 18 today
    await expect(generateProof("ageCheck", inputs.age(20080409n))).to.be.rejected;
  });

  it("cannot prove a false statement", async function () {
    await expect(generateProof("incomeCheck", inputs.income(30001n))).to.be.rejected;
    await expect(generateProof("incomeCheck", inputs.income(-1n))).to.be.rejected;
    await expect(generateProof("memberCheck", inputs.member(43n, 2))).to.be.rejected;
  });

  it("does not accept a credential of another type", async function () {
    await store.registerCredential(toBytes32(commit("incomeCheck", 20000115n)));
    await store.revokeCredential(toBytes32(commit("ageCheck", 20000115n)));
    const proof = await generateProof("ageCheck", inputs.age(20000115n));
    await expect(verifier.verifyAge(DID, ...args(proof))).to.be.revertedWith(
      "Credential invalid or revoked"
    );
  });
});
