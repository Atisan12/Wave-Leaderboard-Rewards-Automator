import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();

  const Token = await ethers.getContractFactory("MockERC20");
  const token = await Token.deploy();
  await token.waitForDeployment();
  console.log("MockERC20 deployed:", await token.getAddress());

  const Rewards = await ethers.getContractFactory("WaveLeaderboardRewards");
  const rewards = await Rewards.deploy(await token.getAddress());
  await rewards.waitForDeployment();
  console.log("WaveLeaderboardRewards deployed:", await rewards.getAddress());

  // Fund the contract with 10 000 tokens
  const pool = ethers.parseEther("10000");
  await token.transfer(await rewards.getAddress(), pool);
  console.log("Contract funded with", ethers.formatEther(pool), "tokens");
}

main().catch((e) => { console.error(e); process.exit(1); });
