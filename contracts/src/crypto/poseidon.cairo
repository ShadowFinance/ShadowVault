use core::poseidon::PoseidonTrait;
use core::poseidon::poseidon_hash_span;
use core::hash::HashStateTrait;

/// Compute Poseidon hash of two field elements
pub fn poseidon_hash_2(a: felt252, b: felt252) -> felt252 {
    PoseidonTrait::new().update(a).update(b).finalize()
}

/// Compute Poseidon hash of three field elements
pub fn poseidon_hash_3(a: felt252, b: felt252, c: felt252) -> felt252 {
    PoseidonTrait::new().update(a).update(b).update(c).finalize()
}

/// Compute Poseidon hash of four field elements
pub fn poseidon_hash_4(a: felt252, b: felt252, c: felt252, d: felt252) -> felt252 {
    PoseidonTrait::new().update(a).update(b).update(c).update(d).finalize()
}

/// Compute Poseidon hash over an array of field elements
pub fn poseidon_hash_many(inputs: Span<felt252>) -> felt252 {
    poseidon_hash_span(inputs)
}

/// Compute a note commitment: Poseidon(secret, amount_low, amount_high, asset_id, owner_pubkey)
pub fn compute_note_commitment(
    secret: felt252,
    amount_low: felt252,
    amount_high: felt252,
    asset_id: felt252,
    owner_pubkey: felt252,
) -> felt252 {
    PoseidonTrait::new()
        .update(secret)
        .update(amount_low)
        .update(amount_high)
        .update(asset_id)
        .update(owner_pubkey)
        .finalize()
}

/// Compute a nullifier hash: Poseidon(secret, nullifier_key)
pub fn compute_nullifier_hash(secret: felt252, nullifier_key: felt252) -> felt252 {
    poseidon_hash_2(secret, nullifier_key)
}
