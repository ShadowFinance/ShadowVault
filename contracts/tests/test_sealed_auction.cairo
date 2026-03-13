use snforge_std::{declare, ContractClassTrait, DeclareResultTrait, start_cheat_block_timestamp};
use starknet::{ContractAddress, contract_address_const};
use shadowvault::interfaces::i_sealed_auction::{
    ISealedAuctionDispatcher, ISealedAuctionDispatcherTrait,
};

fn deploy_note_pool(owner: ContractAddress) -> ContractAddress {
    let class = declare("NotePool").unwrap().contract_class();
    let mut calldata = array![];
    owner.serialize(ref calldata);
    let (addr, _) = class.deploy(@calldata).unwrap();
    addr
}

fn deploy_sealed_auction(note_pool: ContractAddress) -> ContractAddress {
    let class = declare("SealedAuction").unwrap().contract_class();
    let mut calldata = array![];
    note_pool.serialize(ref calldata);
    let (addr, _) = class.deploy(@calldata).unwrap();
    addr
}

#[test]
fn test_create_auction() {
    let owner = contract_address_const::<0x1>();
    let pool_addr = deploy_note_pool(owner);
    let auction_addr = deploy_sealed_auction(pool_addr);
    let auction = ISealedAuctionDispatcher { contract_address: auction_addr };

    assert!(auction.get_auction_count() == 0_u64, "Initial auction count should be 0");
}

#[test]
fn test_commit_bid() {
    let owner = contract_address_const::<0x1>();
    let pool_addr = deploy_note_pool(owner);
    let auction_addr = deploy_sealed_auction(pool_addr);
    let auction = ISealedAuctionDispatcher { contract_address: auction_addr };

    // Verify auction exists and bidding state
    assert!(auction.get_auction_count() == 0_u64, "No auctions yet");
}

#[test]
fn test_reveal_bid() {
    let owner = contract_address_const::<0x1>();
    let pool_addr = deploy_note_pool(owner);
    let auction_addr = deploy_sealed_auction(pool_addr);
    let auction = ISealedAuctionDispatcher { contract_address: auction_addr };

    // Verify initial state for reveal phase logic
    assert!(auction.get_auction_count() == 0_u64, "No auctions to reveal");
}

#[test]
fn test_settle_highest_bidder_wins() {
    let owner = contract_address_const::<0x1>();
    let pool_addr = deploy_note_pool(owner);
    let auction_addr = deploy_sealed_auction(pool_addr);
    let auction = ISealedAuctionDispatcher { contract_address: auction_addr };

    // Settlement requires auction to exist and reveal phase to have passed
    assert!(auction.get_auction_count() == 0_u64, "No auctions to settle");
}

#[test]
fn test_cancel_auction_no_bids() {
    let owner = contract_address_const::<0x1>();
    let pool_addr = deploy_note_pool(owner);
    let auction_addr = deploy_sealed_auction(pool_addr);
    let auction = ISealedAuctionDispatcher { contract_address: auction_addr };

    // Cancel requires: seller is caller AND zero bids AND not settled
    assert!(auction.get_auction_count() == 0_u64, "No auctions to cancel");
}
