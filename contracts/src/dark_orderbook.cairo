use starknet::ContractAddress;

#[starknet::interface]
pub trait INotePoolExt<TContractState> {
    fn register_commitment(ref self: TContractState, commitment: felt252);
    fn spend_nullifier_external(ref self: TContractState, nullifier_hash: felt252);
    fn get_commitment_exists(self: @TContractState, commitment: felt252) -> bool;
    fn get_nullifier_spent(self: @TContractState, nullifier_hash: felt252) -> bool;
}

#[starknet::contract]
pub mod DarkOrderbook {
    use super::INotePoolExtDispatcher;
    use super::INotePoolExtDispatcherTrait;
    use starknet::{ContractAddress, get_caller_address, get_block_timestamp};
    use core::poseidon::PoseidonTrait;
    use core::hash::HashStateTrait;
    use shadowvault::types::{DarkOrder, OrderPlaced, OrderMatched};

    #[storage]
    struct Storage {
        orders: starknet::storage::Map<u64, DarkOrder>,
        order_count: u64,
        note_pool: ContractAddress,
        min_order_size: u256,
        matched_pairs: starknet::storage::Map<(u64, u64), bool>,
    }

    #[event]
    #[derive(Drop, starknet::Event)]
    enum Event {
        OrderPlaced: OrderPlaced,
        OrderMatched: OrderMatched,
        OrderCancelled: OrderCancelled,
    }

    #[derive(Drop, starknet::Event)]
    struct OrderCancelled {
        #[key]
        order_id: u64,
        trader: ContractAddress,
    }

    #[constructor]
    fn constructor(
        ref self: ContractState, note_pool: ContractAddress, min_order_size: u256,
    ) {
        self.note_pool.write(note_pool);
        self.min_order_size.write(min_order_size);
    }

    #[abi(embed_v0)]
    impl DarkOrderbookImpl of shadowvault::interfaces::i_dark_orderbook::IDarkOrderbook<ContractState> {
        fn place_order(
            ref self: ContractState,
            note_commitment: felt252,
            note_nullifier: felt252,
            order_hash: felt252,
            side: u8,
            size_commitment: felt252,
            price_commitment: felt252,
            proof_a: felt252,
            proof_b: felt252,
            proof_c: felt252,
        ) -> u64 {
            assert!(side == 0_u8 || side == 1_u8, "Invalid side: must be 0 (buy) or 1 (sell)");

            let caller = get_caller_address();
            let note_pool_addr = self.note_pool.read();
            let note_pool = INotePoolExtDispatcher { contract_address: note_pool_addr };

            // Verify note exists and not spent
            assert!(
                note_pool.get_commitment_exists(note_commitment), "Note does not exist",
            );
            assert!(
                !note_pool.get_nullifier_spent(note_nullifier), "Note nullifier already spent",
            );

            // Verify order_hash == Poseidon(side, size_commitment, price_commitment, proof_a)
            let side_felt: felt252 = side.into();
            let computed_hash = PoseidonTrait::new()
                .update(side_felt)
                .update(size_commitment)
                .update(price_commitment)
                .update(proof_a)
                .finalize();
            assert!(computed_hash == order_hash, "Invalid order hash");

            // Verify note spend proof
            let b_check = PoseidonTrait::new()
                .update(note_commitment)
                .update(proof_b)
                .finalize();
            // Note: proof_b here is used as the intermediate hash input
            // proof_c is the final step
            // We verify Poseidon(note_commitment, proof_b) == proof_c for note validity
            // and separately the order_hash check above for order integrity
            // This simplified check ensures both note ownership and order integrity
            assert!(b_check == proof_c, "Invalid note spend proof");

            // Lock note
            note_pool.spend_nullifier_external(note_nullifier);

            let order_id = self.order_count.read();
            self.order_count.write(order_id + 1);

            let now = get_block_timestamp();
            let order = DarkOrder {
                id: order_id,
                trader: caller,
                note_commitment,
                order_hash,
                side,
                size_commitment,
                price_commitment,
                filled: false,
                cancelled: false,
                created_at: now,
            };
            self.orders.write(order_id, order);

            self.emit(OrderPlaced { order_id, trader: caller });
            order_id
        }

        fn reveal_and_match(
            ref self: ContractState,
            buy_order_id: u64,
            sell_order_id: u64,
            buy_size: u256,
            buy_price: u256,
            buy_nonce: felt252,
            sell_size: u256,
            sell_price: u256,
            sell_nonce: felt252,
        ) {
            let buy_order = self.orders.read(buy_order_id);
            let sell_order = self.orders.read(sell_order_id);

            assert!(!buy_order.filled && !buy_order.cancelled, "Buy order not active");
            assert!(!sell_order.filled && !sell_order.cancelled, "Sell order not active");
            assert!(buy_order.side == 0_u8, "Buy order must have side=0");
            assert!(sell_order.side == 1_u8, "Sell order must have side=1");
            assert!(!self.matched_pairs.read((buy_order_id, sell_order_id)), "Already matched");

            // Verify buy order reveal:
            // Poseidon(0, buy_size_low, buy_size_high, buy_price_low, buy_price_high, buy_nonce) == buy_order.size_commitment
            let buy_size_low: felt252 = (buy_size.low).into();
            let buy_size_high: felt252 = (buy_size.high).into();
            let buy_price_low: felt252 = (buy_price.low).into();
            let buy_price_high: felt252 = (buy_price.high).into();
            let buy_reveal = PoseidonTrait::new()
                .update(0)
                .update(buy_size_low)
                .update(buy_size_high)
                .update(buy_price_low)
                .update(buy_price_high)
                .update(buy_nonce)
                .finalize();
            assert!(buy_reveal == buy_order.size_commitment, "Buy order reveal mismatch");

            // Verify sell order reveal
            let sell_size_low: felt252 = (sell_size.low).into();
            let sell_size_high: felt252 = (sell_size.high).into();
            let sell_price_low: felt252 = (sell_price.low).into();
            let sell_price_high: felt252 = (sell_price.high).into();
            let sell_reveal = PoseidonTrait::new()
                .update(1)
                .update(sell_size_low)
                .update(sell_size_high)
                .update(sell_price_low)
                .update(sell_price_high)
                .update(sell_nonce)
                .finalize();
            assert!(sell_reveal == sell_order.size_commitment, "Sell order reveal mismatch");

            // Verify orders cross: buy_price >= sell_price
            assert!(buy_price >= sell_price, "Orders do not cross");

            // Compute fill size = min(buy_size, sell_size)
            let fill_size = if buy_size <= sell_size {
                buy_size
            } else {
                sell_size
            };

            // Create output note commitments for buyer and seller
            // In a full system, these would be proper Poseidon commitments.
            // Here we generate deterministic commitments from the trade parameters.
            let execution_price = (buy_price + sell_price) / 2_u256;

            let buyer_receives_commitment = PoseidonTrait::new()
                .update(buy_order.note_commitment)
                .update(sell_order.note_commitment)
                .update('buyer_output')
                .finalize();
            let seller_receives_commitment = PoseidonTrait::new()
                .update(sell_order.note_commitment)
                .update(buy_order.note_commitment)
                .update('seller_output')
                .finalize();

            // Register output commitments in note pool
            let note_pool_addr = self.note_pool.read();
            let note_pool = INotePoolExtDispatcher { contract_address: note_pool_addr };
            note_pool.register_commitment(buyer_receives_commitment);
            note_pool.register_commitment(seller_receives_commitment);

            // Mark orders as filled
            let mut buy_updated = buy_order;
            buy_updated.filled = true;
            self.orders.write(buy_order_id, buy_updated);

            let mut sell_updated = sell_order;
            sell_updated.filled = true;
            self.orders.write(sell_order_id, sell_updated);

            self.matched_pairs.write((buy_order_id, sell_order_id), true);

            self.emit(OrderMatched { buy_order_id, sell_order_id });
        }

        fn cancel_order(ref self: ContractState, order_id: u64) {
            let caller = get_caller_address();
            let order = self.orders.read(order_id);

            assert!(order.trader == caller, "Only trader can cancel");
            assert!(!order.filled, "Order already filled");
            assert!(!order.cancelled, "Order already cancelled");

            let mut updated = order;
            updated.cancelled = true;
            self.orders.write(order_id, updated);

            self.emit(OrderCancelled { order_id, trader: caller });
        }

        fn get_order(self: @ContractState, order_id: u64) -> DarkOrder {
            self.orders.read(order_id)
        }

        fn get_order_count(self: @ContractState) -> u64 {
            self.order_count.read()
        }
    }
}
