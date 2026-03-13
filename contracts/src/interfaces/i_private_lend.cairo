use starknet::ContractAddress;
use shadowvault::types::LendPosition;

#[starknet::interface]
pub trait IPrivateLend<TContractState> {
    fn open_position(
        ref self: TContractState,
        collateral_note: felt252,
        collateral_nullifier: felt252,
        collateral_amount_proof: felt252,
        borrow_amount: u256,
        borrow_asset_id: felt252,
        proof_a: felt252,
        proof_b: felt252,
        proof_c: felt252,
    ) -> u64;
    fn repay_position(
        ref self: TContractState,
        position_id: u64,
        repay_note: felt252,
        repay_nullifier: felt252,
        proof_a: felt252,
        proof_b: felt252,
        proof_c: felt252,
    );
    fn accrue_interest(self: @TContractState, position_id: u64) -> u256;
    fn liquidate(ref self: TContractState, position_id: u64);
    fn get_position(self: @TContractState, position_id: u64) -> LendPosition;
    fn get_position_count(self: @TContractState) -> u64;
}
