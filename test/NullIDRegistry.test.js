const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("NullIDRegistry", function () {
  let registry;
  let owner, verifier, stranger;

  const USER_DID   = ethers.keccak256(ethers.toUtf8Bytes("did:nullid:testuser:001"));
  const USER_DID2  = ethers.keccak256(ethers.toUtf8Bytes("did:nullid:testuser:002"));

  beforeEach(async function () {
    [owner, verifier, stranger] = await ethers.getSigners();
    const NullIDRegistry = await ethers.getContractFactory("NullIDRegistry");
    registry = await NullIDRegistry.deploy();
    await registry.waitForDeployment();
  });

  // ─── addVerifier / removeVerifier ─────────────────────────────────────────

  describe("addVerifier", function () {
    it("owner verifier ekleyebilmeli", async function () {
      await registry.addVerifier(verifier.address);
      expect(await registry.authorizedVerifiers(verifier.address)).to.be.true;
    });

    it("stranger verifier ekleyememeli", async function () {
      await expect(
        registry.connect(stranger).addVerifier(verifier.address)
      ).to.be.revertedWith("Not owner");
    });
  });

  describe("removeVerifier", function () {
    it("owner verifier kaldırabilmeli", async function () {
      await registry.addVerifier(verifier.address);
      await registry.removeVerifier(verifier.address);
      expect(await registry.authorizedVerifiers(verifier.address)).to.be.false;
    });

    it("stranger verifier kaldıramamalı", async function () {
      await expect(
        registry.connect(stranger).removeVerifier(verifier.address)
      ).to.be.revertedWith("Not owner");
    });
  });

  // ─── recordVerification ───────────────────────────────────────────────────

  describe("recordVerification", function () {
    beforeEach(async function () {
      await registry.addVerifier(verifier.address);
    });

    it("yetkili verifier doğrulama kaydı ekleyebilmeli", async function () {
      const tx = await registry.connect(verifier).recordVerification(USER_DID, "ageCheck");
      const receipt = await tx.wait();
      // Event emit kontrol
      await expect(tx)
        .to.emit(registry, "VerificationRecorded")
        .withArgs(USER_DID, "ageCheck", receipt.logs[0].args[2]);
    });

    it("yetkisiz stranger doğrulama ekleyememeli", async function () {
      await expect(
        registry.connect(stranger).recordVerification(USER_DID, "ageCheck")
      ).to.be.revertedWith("Not authorized verifier");
    });

    it("owner (verifier değilse) doğrulama ekleyememeli", async function () {
      await expect(
        registry.recordVerification(USER_DID, "ageCheck")
      ).to.be.revertedWith("Not authorized verifier");
    });
  });

  // ─── isVerified ───────────────────────────────────────────────────────────

  describe("isVerified", function () {
    beforeEach(async function () {
      await registry.addVerifier(verifier.address);
    });

    it("kayıtlı doğrulama true döndürmeli", async function () {
      await registry.connect(verifier).recordVerification(USER_DID, "ageCheck");
      expect(await registry.isVerified(USER_DID, "ageCheck")).to.be.true;
    });

    it("kaydedilmemiş doğrulama false döndürmeli", async function () {
      expect(await registry.isVerified(USER_DID, "ageCheck")).to.be.false;
    });

    it("farklı claimType false döndürmeli", async function () {
      await registry.connect(verifier).recordVerification(USER_DID, "ageCheck");
      expect(await registry.isVerified(USER_DID, "citizenCheck")).to.be.false;
    });

    it("farklı DID false döndürmeli", async function () {
      await registry.connect(verifier).recordVerification(USER_DID, "ageCheck");
      expect(await registry.isVerified(USER_DID2, "ageCheck")).to.be.false;
    });
  });

  // ─── getVerificationTime ──────────────────────────────────────────────────

  describe("getVerificationTime", function () {
    it("doğrulama zamanı block.timestamp civarında olmalı", async function () {
      await registry.addVerifier(verifier.address);
      const tx = await registry.connect(verifier).recordVerification(USER_DID, "citizenCheck");
      const receipt = await tx.wait();
      const block = await ethers.provider.getBlock(receipt.blockNumber);

      const ts = await registry.getVerificationTime(USER_DID, "citizenCheck");
      expect(ts).to.equal(block.timestamp);
    });

    it("kaydedilmemiş DID için 0 döndürmeli", async function () {
      const ts = await registry.getVerificationTime(USER_DID, "ageCheck");
      expect(ts).to.equal(0);
    });
  });
});
