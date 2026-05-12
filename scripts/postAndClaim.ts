import { ethers } from "hardhat";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";

/**
 * Simulates the oracle step: build a Merkle tree from GitHub points,
 * post the root on-chain, then let each contributor claim.
 */
async function main() {
  const [admin, alice, bob] = await ethers.getSigners();

  // --- 1. Deploy ---
  const token = await (await ethers.getContractFactory("MockERC20")).deploy();
  const rewards = await (
    await ethers.getContractFactory("WaveLeaderboardRewards")
  ).deploy(await token.getAddress());

  const pool = ethers.parseEther("1000");
  await token.transfer(await rewards.getAddress(), pool);

  // --- 2. Build Merkle tree (oracle off-chain step) ---
  const leaderboard = [
    [alice.address, ethers.parseEther("600")],
    [bob.address,   ethers.parseEther("400")],
  ];
  const tree = StandardMerkleTree.of(leaderboard, ["address", "uint256"]);
  console.log("Merkle root:", tree.root);

  // --- 3. Post sprint ---
  await rewards.connect(admin).postSprint(1, tree.root, pool);

  // --- 4. Contributors claim ---
  for (const [i, [addr, amount]] of leaderboard.entries()) {
    const proof = tree.getProof(i);
    const signer = addr === alice.address ? alice : bob;
    await rewards.connect(signer).claim(1, amount, proof);
    console.log(`${signer.address} claimed ${ethers.formatEther(amount as bigint)} tokens`);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
