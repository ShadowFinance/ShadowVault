import { poseidonHashMany } from "@scure/starknet";
import type { SpendProof } from "../types";

/**
 * Builds a valid spend proof triplet for the on-chain verifier.
 *
 * On-chain checks:
 *   1. Poseidon(commitment, proof_a) == proof_b
 *   2. Poseidon(proof_b, proof_c) == nullifier_hash
 *
 * We derive the nullifier_hash from the proof rather than pre-computing it,
 * ensuring full consistency.
 */
export function buildSpendProof(
  commitment: bigint,
  secret: bigint
): SpendProof & { derivedNullifier: bigint } {
  const proof_a = secret;
  const proof_b = poseidonHashMany([commitment, proof_a]);
  const proof_c = poseidonHashMany([proof_b, secret]);
  const derivedNullifier = poseidonHashMany([proof_b, proof_c]);
  return { proof_a, proof_b, proof_c, derivedNullifier };
}

/**
 * Verify a spend proof locally (mirrors on-chain logic).
 */
export function verifySpendProof(
  commitment: bigint,
  nullifierHash: bigint,
  proof_a: bigint,
  proof_b: bigint,
  proof_c: bigint
): boolean {
  const bCheck = poseidonHashMany([commitment, proof_a]);
  if (bCheck !== proof_b) return false;
  const nullCheck = poseidonHashMany([proof_b, proof_c]);
  return nullCheck === nullifierHash;
}

/**
 * Serialize a bigint proof value to a hex felt252 string for contract calls.
 */
export function proofToHex(n: bigint): string {
  return "0x" + n.toString(16);
}

/**
 * Serialize a u256 bigint to { low, high } for Starknet contract calls.
 */
export function toU256(amount: bigint): { low: bigint; high: bigint } {
  return {
    low: amount & 0xffffffffffffffffffffffffffffffffn,
    high: amount >> 128n,
  };
}
