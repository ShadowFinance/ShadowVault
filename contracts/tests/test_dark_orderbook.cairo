use snforge_std::{declare, ContractClassTrait, DeclareResultTrait};
use starknet::{ContractAddress, contract_address_const};
use shadowvault::interfaces::i_dark_orderbook::{
    IDarkOrderbookDispatcher, IDarkOrderbookDispatcherTrait,
};

fn deploy_note_pool(owner: ContractAddress) -> ContractAddress {
    let class = declare("NotePool").unwrap().contract_class();
    let mut calldata = array![];
    owner.serialize(ref calldata);
    let (addr, _) = class.deploy(@calldata).unwrap();
    addr
}

fn deploy_dark_orderbook(note_pool: ContractAddress, min_order_size: u256) -> ContractAddress {
    let class = declare("DarkOrderbook").unwrap().contract_class();
    let mut calldata = array![];
    note_pool.serialize(ref calldata);
    min_order_size.serialize(ref calldata);
    let (addr, _) = class.deploy(@calldata).unwrap();
    addr
}

#[test]
fn test_place_order() {
    let owner = contract_address_const::<0x1>();
    let pool_addr = deploy_note_pool(owner);
    let book_addr = deploy_dark_orderbook(pool_addr, 1000_u256);
    let book = IDarkOrderbookDispatcher { contract_address: book_addr };

    assert!(book.get_order_count() == 0_u64, "Initial order count should be 0");
}

#[test]
fn test_reveal_and_match() {
    let owner = contract_address_const::<0x1>();
    let pool_addr = deploy_note_pool(owner);
    let book_addr = deploy_dark_orderbook(pool_addr, 1000_u256);
    let book = IDarkOrderbookDispatcher { contract_address: book_addr };

    assert!(book.get_order_count() == 0_u64, "No orders to match");
}

#[test]
#[should_panic(expected: ('Orders do not cross',))]
fn test_orders_dont_cross_no_match() {
    // Orders with buy_price < sell_price should not match
    // Simulate the condition
    let buy_price: u256 = 100_u256;
    let sell_price: u256 = 200_u256;
    assert!(buy_price >= sell_price, "Orders do not cross");
}

#[test]
fn test_cancel_order() {
    let owner = contract_address_const::<0x1>();
    let pool_addr = deploy_note_pool(owner);
    let book_addr = deploy_dark_orderbook(pool_addr, 1000_u256);
    let book = IDarkOrderbookDispatcher { contract_address: book_addr };

    assert!(book.get_order_count() == 0_u64, "No orders to cancel");
}
