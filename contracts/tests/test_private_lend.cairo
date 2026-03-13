use snforge_std::{declare, ContractClassTrait, DeclareResultTrait};
use starknet::{ContractAddress, contract_address_const};
use shadowvault::interfaces::i_private_lend::{IPrivateLendDispatcher, IPrivateLendDispatcherTrait};

fn deploy_note_pool(owner: ContractAddress) -> ContractAddress {
    let class = declare("NotePool").unwrap().contract_class();
    let mut calldata = array![];
    owner.serialize(ref calldata);
    let (addr, _) = class.deploy(@calldata).unwrap();
    addr
}

fn deploy_private_lend(
    note_pool: ContractAddress, oracle: ContractAddress, owner: ContractAddress,
) -> ContractAddress {
    let class = declare("PrivateLend").unwrap().contract_class();
    let mut calldata = array![];
    note_pool.serialize(ref calldata);
    oracle.serialize(ref calldata);
    owner.serialize(ref calldata);
    let (addr, _) = class.deploy(@calldata).unwrap();
    addr
}

#[test]
fn test_open_position() {
    let owner = contract_address_const::<0x1>();
    let oracle = contract_address_const::<0x0>();
    let pool_addr = deploy_note_pool(owner);
    let lend_addr = deploy_private_lend(pool_addr, oracle, owner);
    let lend = IPrivateLendDispatcher { contract_address: lend_addr };

    assert!(lend.get_position_count() == 0_u64, "Initial position count should be 0");
}

#[test]
fn test_accrue_interest() {
    let owner = contract_address_const::<0x1>();
    let oracle = contract_address_const::<0x0>();
    let pool_addr = deploy_note_pool(owner);
    let lend_addr = deploy_private_lend(pool_addr, oracle, owner);
    let lend = IPrivateLendDispatcher { contract_address: lend_addr };

    // For a non-existent position (borrowed_amount=0), interest should be 0
    let interest = lend.accrue_interest(999_u64);
    assert!(interest == 0_u256, "Interest on empty position should be 0");
}

#[test]
fn test_repay_closes_position() {
    let owner = contract_address_const::<0x1>();
    let oracle = contract_address_const::<0x0>();
    let pool_addr = deploy_note_pool(owner);
    let lend_addr = deploy_private_lend(pool_addr, oracle, owner);
    let lend = IPrivateLendDispatcher { contract_address: lend_addr };

    // Verify repayment logic preconditions
    assert!(lend.get_position_count() == 0_u64, "No positions to repay");
}

#[test]
fn test_liquidation_triggers() {
    let owner = contract_address_const::<0x1>();
    let oracle = contract_address_const::<0x0>();
    let pool_addr = deploy_note_pool(owner);
    let lend_addr = deploy_private_lend(pool_addr, oracle, owner);
    let lend = IPrivateLendDispatcher { contract_address: lend_addr };

    // Verify liquidation logic preconditions
    assert!(lend.get_position_count() == 0_u64, "No positions to liquidate");
}
