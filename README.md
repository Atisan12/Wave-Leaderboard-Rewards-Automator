# Wave-Leaderboard Rewards Automator

Decentralized, pull-based reward distribution for Sprint leaderboards.  
At the end of each Sprint an off-chain oracle reads GitHub contribution points, builds a **Merkle tree**, and posts the root on-chain. Contributors then submit a proof to claim their share of the reward pool — no admin can redirect funds, and every payout is verifiable on-chain.

---

## Architecture

```
GitHub API
    │  (points snapshot)
    ▼
Oracle / Wave Admin  ──postSprint(sprintId, merkleRoot, pool)──▶  WaveLeaderboardRewards.sol
                                                                          │
Contributor  ──claim(sprintId, amount, proof)──────────────────────────▶ │
                                                                          │
                                                              ERC-20 transfer to contributor
```

| Layer | Description |
|---|---|
| **Smart contract** | `WaveLeaderboardRewards.sol` — stores Merkle roots, validates proofs, transfers tokens |
| **Oracle helper** | `src/merkle.ts` — converts raw points into proportional amounts and builds the tree |
| **Scripts** | `deploy.ts` · `postAndClaim.ts` — deployment and end-to-end simulation |
| **Tests** | `test/WaveLeaderboardRewards.test.ts` — happy path + edge cases |

---

## Quick Start

```bash
npm install
cp .env.example .env   # fill in RPC_URL and PRIVATE_KEY

# compile
npm run compile

# run tests (local Hardhat network)
npm test

# end-to-end simulation (local)
npm run simulate
```

---

## Core Contract

```solidity
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract WaveLeaderboardRewards is Ownable {
    IERC20 public immutable rewardToken;

    struct Sprint {
        bytes32 merkleRoot;
        uint256 totalPool;
        bool finalized;
    }

    mapping(uint256 => Sprint) public sprints;
    mapping(uint256 => mapping(address => bool)) public claimed;

    event SprintPosted(uint256 indexed sprintId, bytes32 merkleRoot, uint256 pool);
    event RewardClaimed(uint256 indexed sprintId, address indexed contributor, uint256 amount);

    constructor(address _rewardToken) Ownable(msg.sender) {
        rewardToken = IERC20(_rewardToken);
    }

    /// @notice Oracle posts the Merkle root for a completed sprint
    function postSprint(uint256 sprintId, bytes32 merkleRoot, uint256 pool)
        external onlyOwner
    {
        require(!sprints[sprintId].finalized, "already finalized");
        sprints[sprintId] = Sprint(merkleRoot, pool, true);
        emit SprintPosted(sprintId, merkleRoot, pool);
    }

    /// @notice Contributor claims their share using a Merkle proof
    function claim(uint256 sprintId, uint256 amount, bytes32[] calldata proof)
        external
    {
        Sprint storage sprint = sprints[sprintId];
        require(sprint.finalized,               "sprint not posted");
        require(!claimed[sprintId][msg.sender],  "already claimed");

        bytes32 leaf = keccak256(abi.encodePacked(msg.sender, amount));
        require(MerkleProof.verify(proof, sprint.merkleRoot, leaf), "invalid proof");

        claimed[sprintId][msg.sender] = true;
        require(rewardToken.transfer(msg.sender, amount), "transfer failed");

        emit RewardClaimed(sprintId, msg.sender, amount);
    }
}
```

---

## Off-Chain Oracle Helper

```typescript
// src/merkle.ts — build the reward tree from GitHub points
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";

export interface Contributor { address: string; points: number; }

export function buildRewardTree(contributors: Contributor[], poolWei: bigint) {
  const totalPoints = contributors.reduce((s, c) => s + c.points, 0);

  const entries: [string, bigint][] = contributors.map((c) => [
    c.address,
    (poolWei * BigInt(c.points)) / BigInt(totalPoints),
  ]);

  return StandardMerkleTree.of(entries, ["address", "uint256"]);
}
```

---

## Claim Flow (end-to-end)

```typescript
// 1. Oracle builds the tree off-chain
const tree = buildRewardTree(
  [
    { address: "0xAlice...", points: 600 },
    { address: "0xBob...",   points: 400 },
  ],
  ethers.parseEther("1000")   // total pool
);

// 2. Oracle posts the root on-chain
await rewards.postSprint(sprintId, tree.root, pool);

// 3. Contributor fetches their proof (from oracle API / IPFS) and claims
const { amount, proof } = getProofForAddress(tree, aliceAddress);
await rewards.connect(alice).claim(sprintId, amount, proof);
```

---

## Project Structure

```
.
├── contracts/
│   ├── WaveLeaderboardRewards.sol   # core distributor
│   └── MockERC20.sol                # test token
├── scripts/
│   ├── deploy.ts                    # deploy + fund
│   └── postAndClaim.ts              # oracle simulation
├── src/
│   └── merkle.ts                    # off-chain tree builder
├── test/
│   └── WaveLeaderboardRewards.test.ts
├── hardhat.config.ts
├── package.json
└── .env.example
```

---

## Deploy to Sepolia

```bash
npm run deploy:sepolia
```

Set `RPC_URL`, `PRIVATE_KEY`, and (optionally) `REWARD_TOKEN` in `.env` first.

---

## Security Notes

- The Merkle root is **append-only** per sprint — once posted it cannot be changed.
- Each `(sprintId, address)` pair can only be claimed once.
- The contract holds no admin withdrawal function; unclaimed tokens remain locked (add a sweep function with a time-lock if needed).
- Proof generation and the GitHub points snapshot should be published to IPFS so anyone can verify the root independently.

---

## License

MIT
