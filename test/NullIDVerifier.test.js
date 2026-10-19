const { expect } = require("chai");
const { ethers } = require("hardhat");

// ─── Yardımcı: sahte geçerli calldata oluşturucu ──────────────────────────
function fakeProof() {
  const pA = [0n, 0n];
  const pB = [[0n, 0n], [0n, 0n]];
  const pC = [0n, 0n];
  return { pA, pB, pC };
}

describe("NullIDVerifier — Entegrasyon Testleri", function () {
  let ageVerifierTrue, ageVerifierFalse;
  let citizenVerifierTrue, citizenVerifierFalse;
  let memberVerifierTrue, memberVerifierFalse;
  let registry, credentialStore;
  let nullidVerifier, nullidVerifierFail;
  let owner, stranger;

  const USER_DID       = ethers.keccak256(ethers.toUtf8Bytes("did:nullid:testuser:001"));
  const CRED_HASH      = ethers.keccak256(ethers.toUtf8Bytes("sample-vc-hash"));
  const UNKNOWN_HASH   = ethers.keccak256(ethers.toUtf8Bytes("unknown-vc-hash"));

  // Sahte pubSignals — boyutlar kontrata göre ayarlandı
  const agePubSignals     = [1n, 2026n, 4n, 8n, 18n];   // isAdult=1, year, month, day, minAge
  const citizenPubSignals = [1n, 792n];                  // isCitizen=1, TR kodu
  const memberPubSignals  = [1n, 999999n];               // isMember=1, merkleRoot

  // Başarısız senaryolar (isAdult=0)
  const agePubSignalsFail    = [0n, 2026n, 4n, 8n, 18n];
  const citizenPubSignalsFail = [0n, 792n];
  const memberPubSignalsFail  = [0n, 999999n];

  async function deployMockVerifier(name) {
    const factory = await ethers.getContractFactory(name);
    const c = await factory.deploy();
    await c.waitForDeployment();
    return c;
  }

  beforeEach(async function () {
    [owner, stranger] = await ethers.getSigners();

    // Mock verifier çiftleri — her tip için true/false
    ageVerifierTrue     = await deployMockVerifier("MockAgeVerifierTrue");
    ageVerifierFalse    = await deployMockVerifier("MockAgeVerifierFalse");
    citizenVerifierTrue = await deployMockVerifier("MockCitizenVerifierTrue");
    citizenVerifierFalse= await deployMockVerifier("MockCitizenVerifierFalse");
    memberVerifierTrue  = await deployMockVerifier("MockMemberVerifierTrue");
    memberVerifierFalse = await deployMockVerifier("MockMemberVerifierFalse");

    // CredentialStore
    const CredentialStore = await ethers.getContractFactory("CredentialStore");
    credentialStore = await CredentialStore.deploy();
    await credentialStore.waitForDeployment();
    await credentialStore.registerCredential(CRED_HASH);

    // NullIDRegistry
    const NullIDRegistry = await ethers.getContractFactory("NullIDRegistry");
    registry = await NullIDRegistry.deploy();
    await registry.waitForDeployment();

    // NullIDVerifier — geçerli verifier'larla
    const NullIDVerifier = await ethers.getContractFactory("NullIDVerifier");
    nullidVerifier = await NullIDVerifier.deploy(
      await ageVerifierTrue.getAddress(),
      await citizenVerifierTrue.getAddress(),
      await memberVerifierTrue.getAddress(),
      await citizenVerifierTrue.getAddress(), // income verifier mock (same uint[2] signature)
      await registry.getAddress(),
      await credentialStore.getAddress()
    );
    await nullidVerifier.waitForDeployment();
    // Registry'e yetki ver
    await registry.addVerifier(await nullidVerifier.getAddress());

    // NullIDVerifier — başarısız verifier'larla (geçersiz kanıt simülasyonu)
    nullidVerifierFail = await NullIDVerifier.deploy(
      await ageVerifierFalse.getAddress(),
      await citizenVerifierFalse.getAddress(),
      await memberVerifierFalse.getAddress(),
      await citizenVerifierTrue.getAddress(), // income verifier mock (same uint[2] signature)
      await registry.getAddress(),
      await credentialStore.getAddress()
    );
    await nullidVerifierFail.waitForDeployment();
    await registry.addVerifier(await nullidVerifierFail.getAddress());
  });

  // ─── verifyAge ────────────────────────────────────────────────────────────

  describe("verifyAge", function () {
    const { pA, pB, pC } = fakeProof();

    it("geçerli ageCheck kanıtı kabul edilmeli ve kayıt oluşturulmalı", async function () {
      await expect(
        nullidVerifier.verifyAge(USER_DID, CRED_HASH, pA, pB, pC, agePubSignals)
      )
        .to.emit(nullidVerifier, "ProofVerified")
        .withArgs(USER_DID, "ageCheck");

      expect(await registry.isVerified(USER_DID, "ageCheck")).to.be.true;
    });

    it("geçersiz kanıt reddedilmeli", async function () {
      await expect(
        nullidVerifierFail.verifyAge(USER_DID, CRED_HASH, pA, pB, pC, agePubSignals)
      ).to.be.revertedWith("Invalid proof");
    });

    it("isAdult=0 (küçük yaş) reddedilmeli", async function () {
      await expect(
        nullidVerifier.verifyAge(USER_DID, CRED_HASH, pA, pB, pC, agePubSignalsFail)
      ).to.be.revertedWith("Age check failed");
    });

    it("iptal edilmiş credential reddedilmeli", async function () {
      await credentialStore.revokeCredential(CRED_HASH);
      await expect(
        nullidVerifier.verifyAge(USER_DID, CRED_HASH, pA, pB, pC, agePubSignals)
      ).to.be.revertedWith("Credential invalid or revoked");
    });

    it("kayıtlı olmayan credential reddedilmeli", async function () {
      await expect(
        nullidVerifier.verifyAge(USER_DID, UNKNOWN_HASH, pA, pB, pC, agePubSignals)
      ).to.be.revertedWith("Credential invalid or revoked");
    });
  });

  // ─── verifyCitizenship ────────────────────────────────────────────────────

  describe("verifyCitizenship", function () {
    const { pA, pB, pC } = fakeProof();

    it("geçerli citizenCheck kanıtı kabul edilmeli", async function () {
      await expect(
        nullidVerifier.verifyCitizenship(USER_DID, CRED_HASH, pA, pB, pC, citizenPubSignals)
      )
        .to.emit(nullidVerifier, "ProofVerified")
        .withArgs(USER_DID, "citizenCheck");

      expect(await registry.isVerified(USER_DID, "citizenCheck")).to.be.true;
    });

    it("geçersiz kanıt reddedilmeli", async function () {
      await expect(
        nullidVerifierFail.verifyCitizenship(USER_DID, CRED_HASH, pA, pB, pC, citizenPubSignals)
      ).to.be.revertedWith("Invalid proof");
    });

    it("isCitizen=0 reddedilmeli", async function () {
      await expect(
        nullidVerifier.verifyCitizenship(USER_DID, CRED_HASH, pA, pB, pC, citizenPubSignalsFail)
      ).to.be.revertedWith("Citizenship check failed");
    });

    it("iptal edilmiş credential reddedilmeli", async function () {
      await credentialStore.revokeCredential(CRED_HASH);
      await expect(
        nullidVerifier.verifyCitizenship(USER_DID, CRED_HASH, pA, pB, pC, citizenPubSignals)
      ).to.be.revertedWith("Credential invalid or revoked");
    });
  });

  // ─── verifyMembership ─────────────────────────────────────────────────────

  describe("verifyMembership", function () {
    const { pA, pB, pC } = fakeProof();

    it("geçerli memberCheck kanıtı kabul edilmeli", async function () {
      await expect(
        nullidVerifier.verifyMembership(USER_DID, CRED_HASH, pA, pB, pC, memberPubSignals)
      )
        .to.emit(nullidVerifier, "ProofVerified")
        .withArgs(USER_DID, "memberCheck");

      expect(await registry.isVerified(USER_DID, "memberCheck")).to.be.true;
    });

    it("geçersiz kanıt reddedilmeli", async function () {
      await expect(
        nullidVerifierFail.verifyMembership(USER_DID, CRED_HASH, pA, pB, pC, memberPubSignals)
      ).to.be.revertedWith("Invalid proof");
    });

    it("isMember=0 reddedilmeli", async function () {
      await expect(
        nullidVerifier.verifyMembership(USER_DID, CRED_HASH, pA, pB, pC, memberPubSignalsFail)
      ).to.be.revertedWith("Membership check failed");
    });

    it("iptal edilmiş credential reddedilmeli", async function () {
      await credentialStore.revokeCredential(CRED_HASH);
      await expect(
        nullidVerifier.verifyMembership(USER_DID, CRED_HASH, pA, pB, pC, memberPubSignals)
      ).to.be.revertedWith("Credential invalid or revoked");
    });
  });

  // ─── Çoklu doğrulama (aynı DID, farklı claimType) ───────────────────────

  describe("Çoklu doğrulama", function () {
    const { pA, pB, pC } = fakeProof();

    it("aynı DID için hem age hem citizen doğrulanabilmeli", async function () {
      await nullidVerifier.verifyAge(USER_DID, CRED_HASH, pA, pB, pC, agePubSignals);
      await nullidVerifier.verifyCitizenship(USER_DID, CRED_HASH, pA, pB, pC, citizenPubSignals);

      expect(await registry.isVerified(USER_DID, "ageCheck")).to.be.true;
      expect(await registry.isVerified(USER_DID, "citizenCheck")).to.be.true;
      expect(await registry.isVerified(USER_DID, "memberCheck")).to.be.false;
    });
  });
});
