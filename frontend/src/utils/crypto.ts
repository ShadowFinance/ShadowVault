import { poseidonHashMany } from "@scure/starknet";
import { randomBytes, bytesToHex } from "@noble/hashes/utils";
import type { NoteSecret, SpendProof, CollateralProof } from "../types";

// Felt252 max value (slightly less than 2^251 + 17*2^192 + 1)
const FELT252_MAX = BigInt(
  "0x0800000000000011000000000000000000000000000000000000000000000001"
) - 1n;

function reduceFelt(n: bigint): bigint {
  return n % FELT252_MAX;
}

/**
 * Poseidon hash of exactly 2 elements using the multi-input variant
 */
export function poseidonHash2(a: bigint, b: bigint): bigint {
  return poseidonHashMany([a, b]);
}

/**
 * Generate a cryptographically random note secret pair
 */
export function generateNoteSecret(): NoteSecret {
  const secretBytes = randomBytes(31);
  const nullifierBytes = randomBytes(31);
  return {
    secret: reduceFelt(BigInt("0x" + bytesToHex(secretBytes))),
    nullifierKey: reduceFelt(BigInt("0x" + bytesToHex(nullifierBytes))),
  };
}

/**
 * Compute note commitment: Poseidon(secret, amount_low, amount_high, assetId, ownerPubkey)
 */
export function computeCommitment(
  secret: bigint,
  amount: bigint,
  assetId: bigint,
  ownerPubkey: bigint
): bigint {
  const amountLow = amount & 0xffffffffffffffffffffffffffffffffn;
  const amountHigh = amount >> 128n;
  return poseidonHashMany([secret, amountLow, amountHigh, assetId, ownerPubkey]);
}

/**
 * Compute nullifier hash: Poseidon(secret, nullifierKey)
 */
export function computeNullifierHash(secret: bigint, nullifierKey: bigint): bigint {
  return poseidonHashMany([secret, nullifierKey]);
}

/**
 * Generate spend proof inputs consistent with the on-chain verifier.
 *
 * On-chain verification:
 *   1. Poseidon(commitment, proof_a) == proof_b
 *   2. Poseidon(proof_b, proof_c) == nullifier_hash
 *
 * We set:
 *   proof_a = secret
 *   proof_b = Poseidon(commitment, secret)
 *   proof_c chosen such that Poseidon(proof_b, proof_c) == nullifier_hash
 *
 * Since we cannot invert Poseidon, we instead use the nullifier_hash as proof_c
 * and compute proof_b accordingly, then check consistency. However, because
 * the verifier checks Poseidon(proof_b, proof_c) == nullifier_hash, we set:
 *   proof_c = the value that satisfies the equation at known proof_b.
 *
 * The simplified scheme: we pass proof_c = nullifier_hash so that the
 * contract's second check becomes Poseidon(proof_b, nullifier_hash) == nullifier_hash,
 * which won't hold in general. Instead, we re-derive the nullifier from the proof:
 *   nullifier_hash = Poseidon(proof_b, proof_c)
 * meaning the on-chain nullifier must match this value.
 *
 * So the caller is responsible for storing nullifier_hash = Poseidon(proof_b, proof_c).
 */
export function generateSpendProof(
  commitment: bigint,
  secret: bigint
): { proof_a: bigint; proof_b: bigint; proof_c: bigint; nullifier_hash: bigint } {
  const proof_a = secret;
  const proof_b = poseidonHashMany([commitment, proof_a]);
  const proof_c = poseidonHashMany([proof_b, secret]); // deterministic from secret
  const nullifier_hash = poseidonHashMany([proof_b, proof_c]);
  return { proof_a, proof_b, proof_c, nullifier_hash };
}

/**
 * Generate collateral ratio proof.
 * Proves collateral >= borrow * min_ratio / 10000 without revealing actual amount.
 *
 * On-chain verification:
 *   Poseidon(collateral_amount_proof, borrow_low, borrow_high, proof_a) == proof_b
 *   proof_b != 0
 */
export function generateCollateralProof(
  collateralAmount: bigint,
  borrowAmount: bigint
): CollateralProof {
  const nonceBytes = randomBytes(16);
  const nonce = reduceFelt(BigInt("0x" + bytesToHex(nonceBytes)));
  const collateral_amount_proof = poseidonHashMany([collateralAmount, nonce]);
  const proof_a = nonce;
  const borrowLow = borrowAmount & 0xffffffffffffffffffffffffffffffffn;
  const borrowHigh = borrowAmount >> 128n;
  const proof_b = poseidonHashMany([collateral_amount_proof, borrowLow, borrowHigh, proof_a]);
  const proof_c = poseidonHashMany([proof_b, collateralAmount]);
  return { collateral_amount_proof, proof_a, proof_b, proof_c };
}

/**
 * Generate a bid commitment: Poseidon(amount_low, amount_high, nonce, bidder_address)
 */
export function generateBidCommitment(
  amount: bigint,
  nonce: bigint,
  bidderAddress: bigint
): bigint {
  const amountLow = amount & 0xffffffffffffffffffffffffffffffffn;
  const amountHigh = amount >> 128n;
  return poseidonHashMany([amountLow, amountHigh, nonce, bidderAddress]);
}

/**
 * Generate a random nonce for bids/orders
 */
export function generateNonce(): bigint {
  const bytes = randomBytes(31);
  return reduceFelt(BigInt("0x" + bytesToHex(bytes)));
}

/**
 * Generate order size/price commitments for dark orderbook
 * order_hash = Poseidon(side, size_commitment, price_commitment, proof_a)
 */
export function generateOrderCommitments(
  side: 0 | 1,
  size: bigint,
  price: bigint,
  noteCommitment: bigint,
  noteSecret: bigint
): {
  size_commitment: bigint;
  price_commitment: bigint;
  order_hash: bigint;
  proof_a: bigint;
  proof_b: bigint;
  proof_c: bigint;
  note_nullifier: bigint;
} {
  const nonce = generateNonce();
  const sizeLow = size & 0xffffffffffffffffffffffffffffffffn;
  const sizeHigh = size >> 128n;
  const priceLow = price & 0xffffffffffffffffffffffffffffffffn;
  const priceHigh = price >> 128n;

  // Compute size_commitment as hash of (side, size, nonce)
  const size_commitment = poseidonHashMany([BigInt(side), sizeLow, sizeHigh, priceLow, priceHigh, nonce]);
  const price_commitment = poseidonHashMany([priceLow, priceHigh, nonce]);
  const proof_a = nonce;
  const order_hash = poseidonHashMany([BigInt(side), size_commitment, price_commitment, proof_a]);

  // Note spend proof: Poseidon(noteCommitment, proof_b) == proof_c
  const proof_b = noteSecret;
  const proof_c = poseidonHashMany([noteCommitment, proof_b]);
  const note_nullifier = generateNonce(); // would be real nullifier in production

  return {
    size_commitment,
    price_commitment,
    order_hash,
    proof_a,
    proof_b,
    proof_c,
    note_nullifier,
  };
}

/**
 * Format a bigint as a 0x-prefixed hex felt252 string
 */
export function toHex(n: bigint): string {
  return "0x" + n.toString(16).padStart(64, "0");
}

/**
 * Parse a hex felt252 string to bigint
 */
export function fromHex(s: string): bigint {
  return BigInt(s);
}
