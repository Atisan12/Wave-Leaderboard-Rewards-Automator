import { expect } from "chai";
import { ethers } from "hardhat";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";

describe("WaveLeaderboardRewards", () => {
  async function setup() {
    const [admin, alice, bob, carol] = await ethers.getSigners();

    const token = await (await ethers.getContractFactory("MockERC20")).deploy();
    const rewards = await (
      await ethers.getContractFactory("WaveLeaderboardRewards")
    ).deploy(await token.getAddress());

    const pool = ethers.parseEther("1000");
    await token.transfer(await rewards.getAddress(), pool);

    const entries = [
      [alice.address, ethers.parseEther("600")],
      [bob.address,   ethers.parseEther("400")],
    ];
    const tree = StandardMerkleTree.of(entries, ["address", "uint256"]);

    return { admin, alice, bob, carol, token, rewards, tree, entries, pool };
  }

  it("allows valid claims after sprint is posted", async () => {
    const { admin, alice, rewards, tree, entries, pool } = await setup();
    await rewards.connect(admin).postSprint(1, tree.root, pool);

    const proof = tree.getProof(0);
    await expect(rewards.connect(alice).claim(1, entries[0][1], proof))
      .to.emit(rewards, "RewardClaimed")
      .withArgs(1, alice.address, entries[0][1]);
  });

  it("rejects double claims", async () => {
    const { admin, alice, rewards, tree, entries, pool } = await setup();
    await rewards.connect(admin).postSprint(1, tree.root, pool);
    const proof = tree.getProof(0);
    await rewards.connect(alice).claim(1, entries[0][1], proof);
    await expect(rewards.connect(alice).claim(1, entries[0][1], proof))
      .to.be.revertedWith("already claimed");
  });

  it("rejects invalid proofs", async () => {
    const { admin, carol, rewards, tree, pool } = await setup();
    await rewards.connect(admin).postSprint(1, tree.root, pool);
    await expect(
      rewards.connect(carol).claim(1, ethers.parseEther("600"), [])
    ).to.be.revertedWith("invalid proof");
  });

  it("rejects claims before sprint is posted", async () => {
    const { alice, rewards, tree } = await setup();
    await expect(
      rewards.connect(alice).claim(99, ethers.parseEther("600"), tree.getProof(0))
    ).to.be.revertedWith("sprint not posted");
  });
});
