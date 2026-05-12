// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/// @title WaveLeaderboardRewards
/// @notice Pull-based Merkle reward distributor for Sprint leaderboard payouts
contract WaveLeaderboardRewards is Ownable {
    IERC20 public immutable rewardToken;

    struct Sprint {
        bytes32 merkleRoot;
        uint256 totalPool;
        bool finalized;
    }

    mapping(uint256 => Sprint) public sprints;
    // sprintId => contributor => claimed
    mapping(uint256 => mapping(address => bool)) public claimed;

    event SprintPosted(uint256 indexed sprintId, bytes32 merkleRoot, uint256 pool);
    event RewardClaimed(uint256 indexed sprintId, address indexed contributor, uint256 amount);

    constructor(address _rewardToken) Ownable(msg.sender) {
        rewardToken = IERC20(_rewardToken);
    }

    /// @notice Oracle/admin posts the Merkle root for a completed sprint
    function postSprint(uint256 sprintId, bytes32 merkleRoot, uint256 pool) external onlyOwner {
        require(!sprints[sprintId].finalized, "already finalized");
        sprints[sprintId] = Sprint(merkleRoot, pool, true);
        emit SprintPosted(sprintId, merkleRoot, pool);
    }

    /// @notice Contributor claims their share using a Merkle proof
    /// @param sprintId  The sprint identifier
    /// @param amount    Reward amount encoded in the leaf
    /// @param proof     Merkle proof path
    function claim(uint256 sprintId, uint256 amount, bytes32[] calldata proof) external {
        Sprint storage sprint = sprints[sprintId];
        require(sprint.finalized, "sprint not posted");
        require(!claimed[sprintId][msg.sender], "already claimed");

        bytes32 leaf = keccak256(abi.encodePacked(msg.sender, amount));
        require(MerkleProof.verify(proof, sprint.merkleRoot, leaf), "invalid proof");

        claimed[sprintId][msg.sender] = true;
        require(rewardToken.transfer(msg.sender, amount), "transfer failed");

        emit RewardClaimed(sprintId, msg.sender, amount);
    }
}
