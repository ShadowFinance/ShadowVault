use starknet::ContractAddress;

// A shielded note representing a private balance
#[derive(Drop, Serde, starknet::Store, Copy, Clone)]
pub struct Note {
    pub commitment: felt252,      // Poseidon(secret, amount, asset_id, owner_pubkey)
    pub nullifier_hash: felt252,  // Poseidon(secret, nullifier_key) - revealed on spend
    pub amount: u256,             // encrypted; only owner knows via secret
    pub asset_id: felt252,        // token identifier (sBTC = 'SBTC')
    pub timestamp: u64,
}

// Pool state
#[derive(Drop, Serde, starknet::Store)]
pub struct PoolState {
    pub total_notes: u64,
    pub total_shielded_btc: u256,
    pub nullifier_set_root: felt252,
}

// Sealed auction bid
#[derive(Drop, Serde, starknet::Store)]
pub struct SealedBid {
    pub bidder: ContractAddress,
    pub commitment: felt252,       // Poseidon(amount, nonce, bidder_address)
    pub revealed: bool,
    pub revealed_amount: u256,
    pub revealed_nonce: felt252,
}

// Auction
#[derive(Drop, Serde, starknet::Store)]
pub struct Auction {
    pub id: u64,
    pub seller: ContractAddress,
    pub asset_note_commitment: felt252,
    pub reserve_price_commitment: felt252, // hidden reserve
    pub bid_deadline: u64,
    pub reveal_deadline: u64,
    pub settled: bool,
    pub winner: ContractAddress,
    pub winning_amount: u256,
}

// Private lending position
#[derive(Drop, Serde, starknet::Store)]
pub struct LendPosition {
    pub id: u64,
    pub borrower: ContractAddress,
    pub collateral_note_commitment: felt252,
    pub collateral_amount_proof: felt252,   // ZK proof of collateral >= min_ltv
    pub borrowed_amount: u256,
    pub borrow_asset_id: felt252,
    pub interest_rate_bps: u64,             // basis points
    pub opened_at: u64,
    pub liquidation_threshold_bps: u64,
}

// Dark orderbook order
#[derive(Drop, Serde, starknet::Store)]
pub struct DarkOrder {
    pub id: u64,
    pub trader: ContractAddress,
    pub note_commitment: felt252,           // note funding this order
    pub order_hash: felt252,                // Poseidon(side, amount, price, nonce) - private
    pub side: u8,                           // 0=buy 1=sell
    pub size_commitment: felt252,           // hidden size
    pub price_commitment: felt252,          // hidden price
    pub filled: bool,
    pub cancelled: bool,
    pub created_at: u64,
}

// Shielded swap quote
#[derive(Drop, Serde)]
pub struct SwapQuote {
    pub amount_in: u256,
    pub amount_out: u256,
    pub price_impact_bps: u64,
    pub fee_bps: u64,
}

// Events
#[derive(Drop, starknet::Event)]
pub struct NoteCreated {
    #[key]
    pub commitment: felt252,
    pub asset_id: felt252,
    pub timestamp: u64,
}

#[derive(Drop, starknet::Event)]
pub struct NoteSpent {
    #[key]
    pub nullifier_hash: felt252,
    pub timestamp: u64,
}

#[derive(Drop, starknet::Event)]
pub struct AuctionCreated {
    #[key]
    pub auction_id: u64,
    pub seller: ContractAddress,
    pub bid_deadline: u64,
}

#[derive(Drop, starknet::Event)]
pub struct BidCommitted {
    #[key]
    pub auction_id: u64,
    pub bidder: ContractAddress,
}

#[derive(Drop, starknet::Event)]
pub struct AuctionSettled {
    #[key]
    pub auction_id: u64,
    pub winner: ContractAddress,
}

#[derive(Drop, starknet::Event)]
pub struct PositionOpened {
    #[key]
    pub position_id: u64,
    pub borrower: ContractAddress,
}

#[derive(Drop, starknet::Event)]
pub struct OrderPlaced {
    #[key]
    pub order_id: u64,
    pub trader: ContractAddress,
}

#[derive(Drop, starknet::Event)]
pub struct OrderMatched {
    #[key]
    pub buy_order_id: u64,
    #[key]
    pub sell_order_id: u64,
}
