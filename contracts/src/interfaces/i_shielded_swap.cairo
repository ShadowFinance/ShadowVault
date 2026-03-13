use starknet::ContractAddress;
use shadowvault::types::SwapQuote;

#[starknet::interface]
pub trait IShieldedSwap<TContractState> {
    fn add_liquidity(
        ref self: TContractState,
        amount_a: u256,
        amount_b: u256,
        token_a: ContractAddress,
        token_b: ContractAddress,
    ) -> u256;
    fn shielded_swap(
        ref self: TContractState,
        input_note_commitment: felt252,
        input_nullifier: felt252,
        input_amount: u256,
        input_asset_id: felt252,
        output_commitment: felt252,
        min_output: u256,
        proof_a: felt252,
        proof_b: felt252,
        proof_c: felt252,
    );
    fn remove_liquidity(ref self: TContractState, shares: u256) -> (u256, u256);
    fn get_quote(self: @TContractState, input_amount: u256, input_is_a: bool) -> SwapQuote;
    fn get_reserves(self: @TContractState) -> (u256, u256);
    fn get_lp_shares(self: @TContractState, account: ContractAddress) -> u256;
}
