use starknet::ContractAddress;

#[starknet::interface]
pub trait IERC20<TContractState> {
    fn transfer_from(
        ref self: TContractState, sender: ContractAddress, recipient: ContractAddress, amount: u256,
    ) -> bool;
    fn transfer(ref self: TContractState, recipient: ContractAddress, amount: u256) -> bool;
    fn balance_of(self: @TContractState, account: ContractAddress) -> u256;
}

#[starknet::interface]
pub trait INotePoolExt<TContractState> {
    fn register_commitment(ref self: TContractState, commitment: felt252);
    fn spend_nullifier_external(ref self: TContractState, nullifier_hash: felt252);
    fn get_commitment_exists(self: @TContractState, commitment: felt252) -> bool;
    fn get_nullifier_spent(self: @TContractState, nullifier_hash: felt252) -> bool;
}

#[starknet::contract]
pub mod ShieldedSwap {
    use super::IERC20Dispatcher;
    use super::IERC20DispatcherTrait;
    use super::INotePoolExtDispatcher;
    use super::INotePoolExtDispatcherTrait;
    use starknet::{ContractAddress, get_caller_address, get_contract_address};
    use core::poseidon::PoseidonTrait;
    use core::hash::HashStateTrait;
    use shadowvault::types::SwapQuote;

    #[storage]
    struct Storage {
        pool_reserve_a: u256,
        pool_reserve_b: u256,
        asset_a_id: felt252,
        asset_b_id: felt252,
        token_a: ContractAddress,
        token_b: ContractAddress,
        fee_bps: u64,
        note_pool: ContractAddress,
        total_lp_shares: u256,
        lp_shares: starknet::storage::Map<ContractAddress, u256>,
    }

    #[event]
    #[derive(Drop, starknet::Event)]
    enum Event {
        ShieldedSwapExecuted: ShieldedSwapExecuted,
        LiquidityAdded: LiquidityAdded,
        LiquidityRemoved: LiquidityRemoved,
    }

    #[derive(Drop, starknet::Event)]
    struct ShieldedSwapExecuted {
        #[key]
        input_commitment: felt252,
        #[key]
        output_commitment: felt252,
    }

    #[derive(Drop, starknet::Event)]
    struct LiquidityAdded {
        provider: ContractAddress,
        shares_minted: u256,
    }

    #[derive(Drop, starknet::Event)]
    struct LiquidityRemoved {
        provider: ContractAddress,
        shares_burned: u256,
    }

    #[constructor]
    fn constructor(
        ref self: ContractState,
        note_pool: ContractAddress,
        asset_a: felt252,
        asset_b: felt252,
        fee_bps: u64,
        token_a: ContractAddress,
        token_b: ContractAddress,
    ) {
        self.note_pool.write(note_pool);
        self.asset_a_id.write(asset_a);
        self.asset_b_id.write(asset_b);
        self.fee_bps.write(fee_bps);
        self.token_a.write(token_a);
        self.token_b.write(token_b);
    }

    #[abi(embed_v0)]
    impl ShieldedSwapImpl of shadowvault::interfaces::i_shielded_swap::IShieldedSwap<ContractState> {
        fn add_liquidity(
            ref self: ContractState,
            amount_a: u256,
            amount_b: u256,
            token_a: ContractAddress,
            token_b: ContractAddress,
        ) -> u256 {
            assert!(amount_a > 0_u256, "Amount A must be positive");
            assert!(amount_b > 0_u256, "Amount B must be positive");

            let caller = get_caller_address();
            let this = get_contract_address();

            // Transfer tokens from caller
            let erc20_a = IERC20Dispatcher { contract_address: token_a };
            let erc20_b = IERC20Dispatcher { contract_address: token_b };
            let ok_a = erc20_a.transfer_from(caller, this, amount_a);
            assert!(ok_a, "Transfer A failed");
            let ok_b = erc20_b.transfer_from(caller, this, amount_b);
            assert!(ok_b, "Transfer B failed");

            let total_shares = self.total_lp_shares.read();
            let shares: u256 = if total_shares == 0_u256 {
                // First deposit: shares = sqrt(amount_a * amount_b)
                _sqrt(amount_a * amount_b)
            } else {
                let reserve_a = self.pool_reserve_a.read();
                let reserve_b = self.pool_reserve_b.read();
                // Proportional: min of the two ratios
                let shares_a = amount_a * total_shares / reserve_a;
                let shares_b = amount_b * total_shares / reserve_b;
                if shares_a < shares_b {
                    shares_a
                } else {
                    shares_b
                }
            };

            assert!(shares > 0_u256, "Zero shares minted");

            // Update reserves
            let reserve_a = self.pool_reserve_a.read();
            let reserve_b = self.pool_reserve_b.read();
            self.pool_reserve_a.write(reserve_a + amount_a);
            self.pool_reserve_b.write(reserve_b + amount_b);

            // Mint LP shares
            let caller_shares = self.lp_shares.read(caller);
            self.lp_shares.write(caller, caller_shares + shares);
            self.total_lp_shares.write(total_shares + shares);

            self.emit(LiquidityAdded { provider: caller, shares_minted: shares });
            shares
        }

        fn shielded_swap(
            ref self: ContractState,
            input_note_commitment: felt252,
            input_nullifier: felt252,
            input_amount: u256,
            input_asset_id: felt252,
            output_commitment: felt252,
            min_output: u256,
            proof_a: felt252,
            proof_b: felt252,
            proof_c: felt252,
        ) {
            // Verify spend proof on input note
            let b_check = PoseidonTrait::new()
                .update(input_note_commitment)
                .update(proof_a)
                .finalize();
            assert!(b_check == proof_b, "Invalid spend proof (b)");
            let null_check = PoseidonTrait::new().update(proof_b).update(proof_c).finalize();
            assert!(null_check == input_nullifier, "Invalid spend proof (nullifier)");

            // Verify note exists and nullifier not spent
            let note_pool_addr = self.note_pool.read();
            let note_pool = INotePoolExtDispatcher { contract_address: note_pool_addr };
            assert!(
                note_pool.get_commitment_exists(input_note_commitment),
                "Input note does not exist",
            );
            assert!(
                !note_pool.get_nullifier_spent(input_nullifier), "Input nullifier already spent",
            );

            // Determine swap direction
            let asset_a = self.asset_a_id.read();
            let input_is_a = input_asset_id == asset_a;

            // Compute AMM output with fee
            let fee_bps: u256 = self.fee_bps.read().into();
            let input_after_fee = input_amount * (10000_u256 - fee_bps) / 10000_u256;

            let (reserve_in, reserve_out) = if input_is_a {
                (self.pool_reserve_a.read(), self.pool_reserve_b.read())
            } else {
                (self.pool_reserve_b.read(), self.pool_reserve_a.read())
            };

            assert!(reserve_in > 0_u256 && reserve_out > 0_u256, "Insufficient liquidity");

            let output = reserve_out * input_after_fee / (reserve_in + input_after_fee);
            assert!(output >= min_output, "Slippage limit exceeded");

            // Update reserves
            if input_is_a {
                self.pool_reserve_a.write(reserve_in + input_amount);
                self.pool_reserve_b.write(reserve_out - output);
            } else {
                self.pool_reserve_b.write(reserve_in + input_amount);
                self.pool_reserve_a.write(reserve_out - output);
            }

            // Mark input nullifier as spent
            note_pool.spend_nullifier_external(input_nullifier);

            // Register output commitment
            note_pool.register_commitment(output_commitment);

            self
                .emit(
                    ShieldedSwapExecuted {
                        input_commitment: input_note_commitment,
                        output_commitment,
                    },
                );
        }

        fn remove_liquidity(ref self: ContractState, shares: u256) -> (u256, u256) {
            assert!(shares > 0_u256, "Shares must be positive");
            let caller = get_caller_address();
            let caller_shares = self.lp_shares.read(caller);
            assert!(caller_shares >= shares, "Insufficient LP shares");

            let total_shares = self.total_lp_shares.read();
            let reserve_a = self.pool_reserve_a.read();
            let reserve_b = self.pool_reserve_b.read();

            let amount_a = shares * reserve_a / total_shares;
            let amount_b = shares * reserve_b / total_shares;

            // Burn shares
            self.lp_shares.write(caller, caller_shares - shares);
            self.total_lp_shares.write(total_shares - shares);
            self.pool_reserve_a.write(reserve_a - amount_a);
            self.pool_reserve_b.write(reserve_b - amount_b);

            // Transfer tokens back
            let token_a_addr = self.token_a.read();
            let token_b_addr = self.token_b.read();
            let erc20_a = IERC20Dispatcher { contract_address: token_a_addr };
            let erc20_b = IERC20Dispatcher { contract_address: token_b_addr };
            erc20_a.transfer(caller, amount_a);
            erc20_b.transfer(caller, amount_b);

            self.emit(LiquidityRemoved { provider: caller, shares_burned: shares });
            (amount_a, amount_b)
        }

        fn get_quote(self: @ContractState, input_amount: u256, input_is_a: bool) -> SwapQuote {
            let fee_bps: u64 = self.fee_bps.read();
            let fee_bps_u256: u256 = fee_bps.into();
            let input_after_fee = input_amount * (10000_u256 - fee_bps_u256) / 10000_u256;

            let (reserve_in, reserve_out) = if input_is_a {
                (self.pool_reserve_a.read(), self.pool_reserve_b.read())
            } else {
                (self.pool_reserve_b.read(), self.pool_reserve_a.read())
            };

            if reserve_in == 0_u256 || reserve_out == 0_u256 {
                return SwapQuote {
                    amount_in: input_amount,
                    amount_out: 0_u256,
                    price_impact_bps: 10000_u64,
                    fee_bps,
                };
            }

            let amount_out = reserve_out * input_after_fee / (reserve_in + input_after_fee);

            // Price impact = (ideal_price - actual_price) / ideal_price in bps
            // ideal_price = reserve_out / reserve_in
            // actual = amount_out / input_amount
            // impact = (reserve_out * input - reserve_in * amount_out) / (reserve_out * input) * 10000
            let ideal = reserve_out * input_amount;
            let actual = reserve_in * amount_out;
            let price_impact_bps: u64 = if ideal > actual {
                let diff = ideal - actual;
                let bps_u256 = diff * 10000_u256 / ideal;
                // Clamp to u64
                if bps_u256 > 10000_u256 {
                    10000_u64
                } else {
                    bps_u256.try_into().unwrap_or(10000_u64)
                }
            } else {
                0_u64
            };

            SwapQuote { amount_in: input_amount, amount_out, price_impact_bps, fee_bps }
        }

        fn get_reserves(self: @ContractState) -> (u256, u256) {
            (self.pool_reserve_a.read(), self.pool_reserve_b.read())
        }

        fn get_lp_shares(self: @ContractState, account: ContractAddress) -> u256 {
            self.lp_shares.read(account)
        }
    }

    /// Integer square root using Newton's method
    fn _sqrt(n: u256) -> u256 {
        if n == 0_u256 {
            return 0_u256;
        }
        let mut x = n;
        let mut y = (x + 1_u256) / 2_u256;
        loop {
            if y >= x {
                break x;
            }
            x = y;
            y = (x + n / x) / 2_u256;
        }
    }
}
