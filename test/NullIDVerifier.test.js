const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");
const { didToField } = require("../prover/prover");

// Contract logic with mock Groth16 verifiers. Real proofs are tested in test/e2e.
describe("NullIDVerifier", function () {
  const DID = ethers.id("did:nullid:testuser:001");
  const OTHER_DID = ethers.id("did:nullid:testuser:002");
  const CREDENTIAL = ethers.id("sample-vc-hash");
  const POLICY = { minAge: 18n, requiredCountry: 792n, merkleRoot: 999999n, maxIncome: 30000n };
  const PROOF = [[0n, 0n], [[0n, 0n], [0n, 0n]], [0n, 0n]];

  let store, registry, verifier, rejecting, stranger;

  async function deploy(name, ...args) {
    const contract = await ethers.deployContract(name, args);
    await contract.waitForDeployment();
    return contract;
  }

  async function deployVerifier(accepts) {
    const age = await deploy("MockAgeVerifier", accepts);
    const claim = await deploy("MockClaimVerifier", accepts);
    const contract = await deploy(
      "NullIDVerifier", age, claim, claim, claim, registry, store, POLICY
    );
    await registry.addVerifier(contract);
    return contract;
  }

  beforeEach(async function () {
    [, stranger] = await ethers.getSigners();
    store = await deploy("CredentialStore");
    registry = await deploy("NullIDRegistry");
    await store.registerCredential(CREDENTIAL);
    verifier = await deployVerifier(true);
    rejecting = await deployVerifier(false);
  });

  const claims = [
    { method: "verifyAge", claimType: "ageCheck", field: "minAge", signals: [20260408n, 18n] },
    { method: "verifyCitizenship", claimType: "citizenCheck", field: "requiredCountry", signals: [792n] },
    { method: "verifyMembership", claimType: "memberCheck", field: "merkleRoot", signals: [999999n] },
    { method: "verifyIncome", claimType: "incomeCheck", field: "maxIncome", signals: [30000n] },
  ];

  for (const { method, claimType, field, signals } of claims) {
    describe(method, function () {
      const publicSignals = (changes = {}) => [
        changes.credential ?? BigInt(CREDENTIAL),
        changes.did ?? didToField(DID),
        ...signals.slice(0, -1),
        changes.threshold ?? signals.at(-1),
      ];

      it("records a valid proof", async function () {
        await expect(verifier[method](DID, ...PROOF, publicSignals()))
          .to.emit(verifier, "ProofVerified")
          .withArgs(DID, claimType);
        expect(await registry.isVerified(DID, claimType)).to.equal(true);
      });

      it("rejects an invalid proof", async function () {
        await expect(
          rejecting[method](DID, ...PROOF, publicSignals())
        ).to.be.revertedWith("Invalid proof");
      });

      it("rejects a proof made for another DID", async function () {
        await expect(
          verifier[method](OTHER_DID, ...PROOF, publicSignals())
        ).to.be.revertedWith("Proof is for another DID");
      });

      it("rejects a threshold that differs from the policy", async function () {
        await expect(
          verifier[method](DID, ...PROOF, publicSignals({ threshold: 1n }))
        ).to.be.revertedWith("Wrong threshold");
      });

      it("rejects an unregistered credential", async function () {
        await expect(
          verifier[method](DID, ...PROOF, publicSignals({ credential: 123n }))
        ).to.be.revertedWith("Credential invalid or revoked");
      });

      it("rejects a revoked credential", async function () {
        await store.revokeCredential(CREDENTIAL);
        await expect(
          verifier[method](DID, ...PROOF, publicSignals())
        ).to.be.revertedWith("Credential invalid or revoked");
      });

      it("is disabled when its policy value is zero", async function () {
        await verifier.setPolicy({ ...POLICY, [field]: 0n });
        await expect(
          verifier[method](DID, ...PROOF, publicSignals({ threshold: 0n }))
        ).to.be.revertedWith("Claim disabled");
      });
    });
  }

  it("rejects an age proof dated in the future", async function () {
    const tomorrow = (await verifier.today()) + 1n;
    await expect(
      verifier.verifyAge(DID, ...PROOF, [BigInt(CREDENTIAL), didToField(DID), tomorrow, 18n])
    ).to.be.revertedWith("Date in the future");
  });

  it("lets only the owner change the policy", async function () {
    await expect(verifier.connect(stranger).setPolicy(POLICY)).to.be.revertedWith("Not owner");
  });

  it("computes the same DID field element as the prover", async function () {
    expect(await verifier.didToField(DID)).to.equal(didToField(DID));
  });

  it("computes the UTC date, including leap days and year ends", async function () {
    for (const date of ["2096-02-29", "2096-03-01", "2099-12-31", "2100-02-28", "2100-03-01"]) {
      await time.increaseTo(Date.parse(`${date}T23:59:00Z`) / 1000);
      expect(await verifier.today()).to.equal(BigInt(date.replaceAll("-", "")));
    }
  });
});
