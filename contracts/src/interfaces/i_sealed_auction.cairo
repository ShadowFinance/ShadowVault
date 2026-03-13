use starknet::ContractAddress;
use shadowvault::types::{Auction, SealedBid};

#[starknet::interface]
pub trait ISealedAuction<TContractState> {
    fn create_auction(
        ref self: TContractState,
        asset_note_commitment: felt252,
        asset_nullifier: felt252,
        reserve_price_commitment: felt252,
        bid_duration_secs: u64,
        reveal_duration_secs: u64,
    ) -> u64;
    fn commit_bid(
        ref self: TContractState,
        auction_id: u64,
        bid_commitment: felt252,
        collateral_note: felt252,
        collateral_nullifier: felt252,
        proof_a: felt252,
        proof_b: felt252,
        proof_c: felt252,
    );
    fn reveal_bid(
        ref self: TContractState, auction_id: u64, amount: u256, nonce: felt252,
    );
    fn settle_auction(ref self: TContractState, auction_id: u64);
    fn cancel_auction(ref self: TContractState, auction_id: u64);
    fn get_auction(self: @TContractState, auction_id: u64) -> Auction;
    fn get_bid(
        self: @TContractState, auction_id: u64, bidder: ContractAddress,
    ) -> SealedBid;
    fn get_auction_count(self: @TContractState) -> u64;
}
