use starknet::ContractAddress;
use shadowvault::types::DarkOrder;

#[starknet::interface]
pub trait IDarkOrderbook<TContractState> {
    fn place_order(
        ref self: TContractState,
        note_commitment: felt252,
        note_nullifier: felt252,
        order_hash: felt252,
        side: u8,
        size_commitment: felt252,
        price_commitment: felt252,
        proof_a: felt252,
        proof_b: felt252,
        proof_c: felt252,
    ) -> u64;
    fn reveal_and_match(
        ref self: TContractState,
        buy_order_id: u64,
        sell_order_id: u64,
        buy_size: u256,
        buy_price: u256,
        buy_nonce: felt252,
        sell_size: u256,
        sell_price: u256,
        sell_nonce: felt252,
    );
    fn cancel_order(ref self: TContractState, order_id: u64);
    fn get_order(self: @TContractState, order_id: u64) -> DarkOrder;
    fn get_order_count(self: @TContractState) -> u64;
}
