/// Pedersen commitment utilities for ShadowVault
/// In Cairo/Starknet, Pedersen hash is a built-in operation.
/// We wrap it here for consistency.

use core::pedersen::PedersenTrait;
use core::hash::HashStateTrait;

/// Compute Pedersen hash of two field elements
pub fn pedersen_hash(a: felt252, b: felt252) -> felt252 {
    PedersenTrait::new(a).update(b).finalize()
}

/// Compute a commitment: Pedersen(value, blinding_factor)
/// Used as a hiding commitment scheme
pub fn compute_pedersen_commitment(value: felt252, blinding_factor: felt252) -> felt252 {
    pedersen_hash(value, blinding_factor)
}

/// Verify a Pedersen commitment: check that Pedersen(value, blinding) == commitment
pub fn verify_pedersen_commitment(
    commitment: felt252, value: felt252, blinding_factor: felt252,
) -> bool {
    compute_pedersen_commitment(value, blinding_factor) == commitment
}
