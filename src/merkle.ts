/**
 * src/merkle.ts
 * Off-chain oracle helper: build a Merkle tree from a GitHub points snapshot.
 */
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";
import { ethers } from "ethers";

export interface Contributor {
  address: string;
  points: number;
}

/**
 * Convert raw GitHub points into token amounts proportional to the pool,
 * then build and return a StandardMerkleTree.
 */
export function buildRewardTree(
  contributors: Contributor[],
  poolWei: bigint
): StandardMerkleTree<[string, bigint]> {
  const totalPoints = contributors.reduce((s, c) => s + c.points, 0);

  const entries: [string, bigint][] = contributors.map((c) => [
    c.address,
    (poolWei * BigInt(c.points)) / BigInt(totalPoints),
  ]);

  return StandardMerkleTree.of(entries, ["address", "uint256"]);
}

/** Convenience: return the proof for a specific address */
export function getProofForAddress(
  tree: StandardMerkleTree<[string, bigint]>,
  address: string
): { amount: bigint; proof: string[] } {
  for (const [i, [addr, amount]] of tree.entries()) {
    if (addr.toLowerCase() === address.toLowerCase()) {
      return { amount, proof: tree.getProof(i) };
    }
  }
  throw new Error(`Address ${address} not found in tree`);
}
