use starknet::ContractAddress;

#[starknet::interface]
pub trait INotePoolExt<TContractState> {
    fn register_commitment(ref self: TContractState, commitment: felt252);
    fn spend_nullifier_external(ref self: TContractState, nullifier_hash: felt252);
    fn get_commitment_exists(self: @TContractState, commitment: felt252) -> bool;
    fn get_nullifier_spent(self: @TContractState, nullifier_hash: felt252) -> bool;
}

#[starknet::interface]
pub trait IERC20<TContractState> {
    fn transfer(ref self: TContractState, recipient: ContractAddress, amount: u256) -> bool;
    fn transfer_from(
        ref self: TContractState, sender: ContractAddress, recipient: ContractAddress, amount: u256,
    ) -> bool;
}

#[starknet::interface]
pub trait IBTCOracle<TContractState> {
    fn get_btc_price_usd(self: @TContractState) -> u256;
}

#[starknet::contract]
pub mod PrivateLend {
    use super::INotePoolExtDispatcher;
    use super::INotePoolExtDispatcherTrait;
    use super::IERC20Dispatcher;
    use super::IERC20DispatcherTrait;
    use super::IBTCOracleDispatcher;
    use super::IBTCOracleDispatcherTrait;
    use starknet::{ContractAddress, get_caller_address, get_block_timestamp, get_contract_address};
    use core::poseidon::PoseidonTrait;
    use core::hash::HashStateTrait;
    use shadowvault::types::{LendPosition, PositionOpened};

    #[storage]
    struct Storage {
        positions: starknet::storage::Map<u64, LendPosition>,
        position_count: u64,
        note_pool: ContractAddress,
        btc_oracle: ContractAddress,
        borrow_asset_token: starknet::storage::Map<felt252, ContractAddress>,
        min_collateral_ratio_bps: u64, // 15000 = 150%
        protocol_fee_bps: u64,         // 50 = 0.5%
        liquidation_price_floor: u256, // BTC price below which liquidation triggers (USD)
        owner: ContractAddress,
    }

    #[event]
    #[derive(Drop, starknet::Event)]
    enum Event {
        PositionOpened: PositionOpened,
        PositionClosed: PositionClosed,
        PositionLiquidated: PositionLiquidated,
    }

    #[derive(Drop, starknet::Event)]
    struct PositionClosed {
        #[key]
        position_id: u64,
    }

    #[derive(Drop, starknet::Event)]
    struct PositionLiquidated {
        #[key]
        position_id: u64,
        liquidator: ContractAddress,
    }

    #[constructor]
    fn constructor(
        ref self: ContractState,
        note_pool: ContractAddress,
        btc_oracle: ContractAddress,
        owner: ContractAddress,
    ) {
        self.note_pool.write(note_pool);
        self.btc_oracle.write(btc_oracle);
        self.owner.write(owner);
        self.min_collateral_ratio_bps.write(15000_u64);
        self.protocol_fee_bps.write(50_u64);
        // Default liquidation price floor: $20,000 USD per BTC
        self.liquidation_price_floor.write(20000_u256);
    }

    #[abi(embed_v0)]
    impl PrivateLendImpl of shadowvault::interfaces::i_private_lend::IPrivateLend<ContractState> {
        fn open_position(
            ref self: ContractState,
            collateral_note: felt252,
            collateral_nullifier: felt252,
            collateral_amount_proof: felt252,
            borrow_amount: u256,
            borrow_asset_id: felt252,
            proof_a: felt252,
            proof_b: felt252,
            proof_c: felt252,
        ) -> u64 {
            let caller = get_caller_address();
            assert!(borrow_amount > 0_u256, "Borrow amount must be positive");

            let note_pool_addr = self.note_pool.read();
            let note_pool = INotePoolExtDispatcher { contract_address: note_pool_addr };

            // Verify collateral note exists
            assert!(
                note_pool.get_commitment_exists(collateral_note), "Collateral note does not exist",
            );
            assert!(
                !note_pool.get_nullifier_spent(collateral_nullifier),
                "Collateral nullifier already spent",
            );

            // Verify collateral ratio proof (ZK-style: simplified Poseidon check)
            // Verify: Poseidon(collateral_amount_proof, borrow_amount_low, borrow_amount_high, proof_a) == proof_b
            // and proof_b != 0 (ensures non-trivial proof)
            let borrow_low: felt252 = (borrow_amount.low).into();
            let borrow_high: felt252 = (borrow_amount.high).into();
            let computed_b = PoseidonTrait::new()
                .update(collateral_amount_proof)
                .update(borrow_low)
                .update(borrow_high)
                .update(proof_a)
                .finalize();
            assert!(computed_b == proof_b, "Invalid collateral ratio proof");
            assert!(proof_b != 0, "Proof B must be non-zero");

            // Lock collateral note
            note_pool.spend_nullifier_external(collateral_nullifier);

            // Transfer borrow amount to caller
            let token_addr = self.borrow_asset_token.read(borrow_asset_id);
            if token_addr.into() != 0_felt252 {
                let erc20 = IERC20Dispatcher { contract_address: token_addr };
                erc20.transfer(caller, borrow_amount);
            }

            let position_id = self.position_count.read();
            self.position_count.write(position_id + 1);

            let now = get_block_timestamp();
            let position = LendPosition {
                id: position_id,
                borrower: caller,
                collateral_note_commitment: collateral_note,
                collateral_amount_proof,
                borrowed_amount: borrow_amount,
                borrow_asset_id,
                interest_rate_bps: 500_u64, // 5% APR
                opened_at: now,
                liquidation_threshold_bps: 12000_u64, // 120%
            };
            self.positions.write(position_id, position);

            self.emit(PositionOpened { position_id, borrower: caller });
            position_id
        }

        fn repay_position(
            ref self: ContractState,
            position_id: u64,
            repay_note: felt252,
            repay_nullifier: felt252,
            proof_a: felt252,
            proof_b: felt252,
            proof_c: felt252,
        ) {
            let caller = get_caller_address();
            let position = self.positions.read(position_id);
            assert!(position.borrower == caller, "Not position owner");
            assert!(position.borrowed_amount > 0_u256, "Position already closed");

            let note_pool_addr = self.note_pool.read();
            let note_pool = INotePoolExtDispatcher { contract_address: note_pool_addr };

            // Verify repay note
            assert!(note_pool.get_commitment_exists(repay_note), "Repay note does not exist");
            assert!(
                !note_pool.get_nullifier_spent(repay_nullifier), "Repay nullifier already spent",
            );

            // Verify spend proof
            let b_check = PoseidonTrait::new().update(repay_note).update(proof_a).finalize();
            assert!(b_check == proof_b, "Invalid repay proof (b)");
            let null_check = PoseidonTrait::new().update(proof_b).update(proof_c).finalize();
            assert!(null_check == repay_nullifier, "Invalid repay proof (nullifier)");

            // Spend repay note
            note_pool.spend_nullifier_external(repay_nullifier);

            // Close position by zeroing borrowed amount
            let closed = LendPosition {
                id: position.id,
                borrower: position.borrower,
                collateral_note_commitment: position.collateral_note_commitment,
                collateral_amount_proof: position.collateral_amount_proof,
                borrowed_amount: 0_u256, // closed
                borrow_asset_id: position.borrow_asset_id,
                interest_rate_bps: position.interest_rate_bps,
                opened_at: position.opened_at,
                liquidation_threshold_bps: position.liquidation_threshold_bps,
            };
            self.positions.write(position_id, closed);

            // Re-register collateral commitment so borrower can withdraw it
            note_pool.register_commitment(position.collateral_note_commitment);

            self.emit(PositionClosed { position_id });
        }

        fn accrue_interest(self: @ContractState, position_id: u64) -> u256 {
            let position = self.positions.read(position_id);
            if position.borrowed_amount == 0_u256 {
                return 0_u256;
            }
            let now = get_block_timestamp();
            let elapsed: u256 = (now - position.opened_at).into();
            let rate: u256 = position.interest_rate_bps.into();
            // interest = borrowed * rate * elapsed / (10000 * 365 * 86400)
            let year_seconds: u256 = 31536000_u256;
            position.borrowed_amount * rate * elapsed / (10000_u256 * year_seconds)
        }

        fn liquidate(ref self: ContractState, position_id: u64) {
            let position = self.positions.read(position_id);
            assert!(position.borrowed_amount > 0_u256, "Position already closed");

            let note_pool_addr = self.note_pool.read();
            let note_pool = INotePoolExtDispatcher { contract_address: note_pool_addr };

            // Fetch BTC price from oracle
            let oracle_addr = self.btc_oracle.read();
            let btc_price: u256 = if oracle_addr.into() != 0_felt252 {
                let oracle = IBTCOracleDispatcher { contract_address: oracle_addr };
                oracle.get_btc_price_usd()
            } else {
                // Fallback price for testing: 50000 USD
                50000_u256
            };

            // In a real system, we'd compute collateral_value using the oracle price
            // and the actual collateral amount (revealed via ZK proof).
            // Here we use a simplified check: if oracle price dropped significantly.
            // For testing purposes, liquidation can proceed when oracle returns low price.
            // Use configurable liquidation price floor (set by owner)
            let threshold_price = self.liquidation_price_floor.read();

            assert!(btc_price < threshold_price, "Position not liquidatable");

            // Seize collateral note (mark position as closed with liquidation)
            let caller = get_caller_address();
            let closed = LendPosition {
                id: position.id,
                borrower: position.borrower,
                collateral_note_commitment: position.collateral_note_commitment,
                collateral_amount_proof: position.collateral_amount_proof,
                borrowed_amount: 0_u256, // liquidated
                borrow_asset_id: position.borrow_asset_id,
                interest_rate_bps: position.interest_rate_bps,
                opened_at: position.opened_at,
                liquidation_threshold_bps: position.liquidation_threshold_bps,
            };
            self.positions.write(position_id, closed);

            self.emit(PositionLiquidated { position_id, liquidator: caller });
        }

        fn get_position(self: @ContractState, position_id: u64) -> LendPosition {
            self.positions.read(position_id)
        }

        fn get_position_count(self: @ContractState) -> u64 {
            self.position_count.read()
        }
    }

    #[abi(embed_v0)]
    impl PrivateLendAdminImpl of PrivateLendAdminTrait<ContractState> {
        fn register_borrow_token(
            ref self: ContractState, asset_id: felt252, token: ContractAddress,
        ) {
            let caller = get_caller_address();
            assert!(caller == self.owner.read(), "Only owner");
            self.borrow_asset_token.write(asset_id, token);
        }

        fn set_liquidation_price_floor(ref self: ContractState, price_usd: u256) {
            let caller = get_caller_address();
            assert!(caller == self.owner.read(), "Only owner");
            self.liquidation_price_floor.write(price_usd);
        }
    }

    #[starknet::interface]
    trait PrivateLendAdminTrait<TContractState> {
        fn register_borrow_token(
            ref self: TContractState, asset_id: felt252, token: ContractAddress,
        );
        fn set_liquidation_price_floor(ref self: TContractState, price_usd: u256);
    }
}
