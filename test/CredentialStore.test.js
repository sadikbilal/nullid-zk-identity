const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("CredentialStore", function () {
  let credentialStore;
  let owner, issuer, stranger;

  const FAKE_HASH  = ethers.keccak256(ethers.toUtf8Bytes("test-credential-1"));
  const FAKE_HASH2 = ethers.keccak256(ethers.toUtf8Bytes("test-credential-2"));

  beforeEach(async function () {
    [owner, issuer, stranger] = await ethers.getSigners();
    const CredentialStore = await ethers.getContractFactory("CredentialStore");
    credentialStore = await CredentialStore.deploy();
    await credentialStore.waitForDeployment();
  });

  // ─── addIssuer / removeIssuer ──────────────────────────────────────────────

  describe("addIssuer", function () {
    it("owner issuer ekleyebilmeli", async function () {
      await credentialStore.addIssuer(issuer.address);
      expect(await credentialStore.authorizedIssuers(issuer.address)).to.be.true;
    });

    it("stranger issuer ekleyememeli", async function () {
      await expect(
        credentialStore.connect(stranger).addIssuer(stranger.address)
      ).to.be.revertedWith("Not owner");
    });
  });

  describe("removeIssuer", function () {
    it("owner issuer kaldırabilmeli", async function () {
      await credentialStore.addIssuer(issuer.address);
      await credentialStore.removeIssuer(issuer.address);
      expect(await credentialStore.authorizedIssuers(issuer.address)).to.be.false;
    });

    it("stranger issuer kaldıramamalı", async function () {
      await expect(
        credentialStore.connect(stranger).removeIssuer(owner.address)
      ).to.be.revertedWith("Not owner");
    });
  });

  // ─── registerCredential ───────────────────────────────────────────────────

  describe("registerCredential", function () {
    it("yetkili issuer credential kaydedebilmeli", async function () {
      // owner constructor'da issuer olarak ekleniyor
      await expect(credentialStore.registerCredential(FAKE_HASH))
        .to.emit(credentialStore, "CredentialRegistered")
        .withArgs(FAKE_HASH);
    });

    it("yetkisiz kişi credential kaydedememeli", async function () {
      await expect(
        credentialStore.connect(stranger).registerCredential(FAKE_HASH)
      ).to.be.revertedWith("Not authorized issuer");
    });

    it("eklenen issuer da credential kaydedebilmeli", async function () {
      await credentialStore.addIssuer(issuer.address);
      await expect(credentialStore.connect(issuer).registerCredential(FAKE_HASH2))
        .to.emit(credentialStore, "CredentialRegistered")
        .withArgs(FAKE_HASH2);
    });
  });

  // ─── revokeCredential ─────────────────────────────────────────────────────

  describe("revokeCredential", function () {
    beforeEach(async function () {
      await credentialStore.registerCredential(FAKE_HASH);
    });

    it("yetkili issuer credential iptal edebilmeli", async function () {
      await expect(credentialStore.revokeCredential(FAKE_HASH))
        .to.emit(credentialStore, "CredentialRevoked")
        .withArgs(FAKE_HASH);
    });

    it("yetkisiz kişi credential iptal edememeli", async function () {
      await expect(
        credentialStore.connect(stranger).revokeCredential(FAKE_HASH)
      ).to.be.revertedWith("Not authorized issuer");
    });
  });

  // ─── isValid ──────────────────────────────────────────────────────────────

  describe("isValid", function () {
    it("kayıtlı ve iptal edilmemiş credential geçerli olmalı", async function () {
      await credentialStore.registerCredential(FAKE_HASH);
      expect(await credentialStore.isValid(FAKE_HASH)).to.be.true;
    });

    it("kayıtlı olmayan credential geçersiz olmalı", async function () {
      expect(await credentialStore.isValid(FAKE_HASH)).to.be.false;
    });

    it("iptal edilmiş credential geçersiz olmalı", async function () {
      await credentialStore.registerCredential(FAKE_HASH);
      await credentialStore.revokeCredential(FAKE_HASH);
      expect(await credentialStore.isValid(FAKE_HASH)).to.be.false;
    });
  });
});
