use starknet::ContractAddress;
use core::poseidon::PoseidonTrait;
use core::hash::HashStateTrait;

#[starknet::interface]
pub trait IERC20<TContractState> {
    fn transfer_from(
        ref self: TContractState, sender: ContractAddress, recipient: ContractAddress, amount: u256,
    ) -> bool;
    fn transfer(ref self: TContractState, recipient: ContractAddress, amount: u256) -> bool;
    fn balance_of(self: @TContractState, account: ContractAddress) -> u256;
}

#[starknet::interface]
trait NotePoolAdminTrait<TContractState> {
    fn authorize_contract(ref self: TContractState, contract_address: ContractAddress);
    fn is_authorized(self: @TContractState, contract_address: ContractAddress) -> bool;
    fn get_note_count(self: @TContractState) -> u64;
}

#[starknet::contract]
pub mod NotePool {
    use super::IERC20Dispatcher;
    use super::IERC20DispatcherTrait;
    use starknet::{ContractAddress, get_caller_address, get_block_timestamp};
    use core::poseidon::PoseidonTrait;
    use core::hash::HashStateTrait;
    use shadowvault::types::{NoteCreated, NoteSpent};

    #[storage]
    struct Storage {
        commitments: starknet::storage::Map<felt252, bool>,
        nullifiers: starknet::storage::Map<felt252, bool>,
        note_count: u64,
        total_shielded: starknet::storage::Map<felt252, u256>,
        asset_tokens: starknet::storage::Map<felt252, ContractAddress>,
        owner: ContractAddress,
        authorized_contracts: starknet::storage::Map<ContractAddress, bool>,
    }

    #[event]
    #[derive(Drop, starknet::Event)]
    enum Event {
        NoteCreated: NoteCreated,
        NoteSpent: NoteSpent,
    }

    #[constructor]
    fn constructor(ref self: ContractState, owner: ContractAddress) {
        self.owner.write(owner);
    }

    #[abi(embed_v0)]
    impl NotePoolImpl of shadowvault::interfaces::i_note_pool::INotePool<ContractState> {
        fn deposit(
            ref self: ContractState,
            commitment: felt252,
            asset_id: felt252,
            amount: u256,
            token_address: ContractAddress,
        ) {
            assert!(!self.commitments.read(commitment), "Commitment already exists");
            assert!(amount > 0_u256, "Amount must be positive");

            let caller = get_caller_address();
            let this = starknet::get_contract_address();

            let erc20 = IERC20Dispatcher { contract_address: token_address };
            let success = erc20.transfer_from(caller, this, amount);
            assert!(success, "Token transfer failed");

            self.commitments.write(commitment, true);
            let current_count = self.note_count.read();
            self.note_count.write(current_count + 1);

            let current_shielded = self.total_shielded.read(asset_id);
            self.total_shielded.write(asset_id, current_shielded + amount);

            self.asset_tokens.write(asset_id, token_address);

            let ts = get_block_timestamp();
            self.emit(NoteCreated { commitment, asset_id, timestamp: ts });
        }

        fn withdraw(
            ref self: ContractState,
            nullifier_hash: felt252,
            recipient: ContractAddress,
            amount: u256,
            asset_id: felt252,
            commitment: felt252,
            proof_a: felt252,
            proof_b: felt252,
            proof_c: felt252,
        ) {
            assert!(self.commitments.read(commitment), "Commitment does not exist");
            assert!(!self.nullifiers.read(nullifier_hash), "Nullifier already spent");

            let valid = InternalImpl::_verify_spend_proof(@self, commitment, nullifier_hash, proof_a, proof_b, proof_c);
            assert!(valid, "Invalid spend proof");

            self.nullifiers.write(nullifier_hash, true);

            let current_shielded = self.total_shielded.read(asset_id);
            if current_shielded >= amount {
                self.total_shielded.write(asset_id, current_shielded - amount);
            }

            let token_address = self.asset_tokens.read(asset_id);
            assert!(token_address.into() != 0_felt252, "Token not registered for asset");
            let erc20 = IERC20Dispatcher { contract_address: token_address };
            let success = erc20.transfer(recipient, amount);
            assert!(success, "Token transfer failed");

            let ts = get_block_timestamp();
            self.emit(NoteSpent { nullifier_hash, timestamp: ts });
        }

        fn transfer_note(
            ref self: ContractState,
            spend_nullifier: felt252,
            new_commitment: felt252,
            old_commitment: felt252,
            proof_a: felt252,
            proof_b: felt252,
            proof_c: felt252,
        ) {
            assert!(self.commitments.read(old_commitment), "Old commitment does not exist");
            assert!(!self.nullifiers.read(spend_nullifier), "Nullifier already spent");
            assert!(!self.commitments.read(new_commitment), "New commitment already exists");

            let valid = InternalImpl::_verify_spend_proof(@self, old_commitment, spend_nullifier, proof_a, proof_b, proof_c);
            assert!(valid, "Invalid spend proof");

            self.nullifiers.write(spend_nullifier, true);

            self.commitments.write(new_commitment, true);
            let current_count = self.note_count.read();
            self.note_count.write(current_count + 1);

            let ts = get_block_timestamp();
            self.emit(NoteSpent { nullifier_hash: spend_nullifier, timestamp: ts });
            self.emit(NoteCreated { commitment: new_commitment, asset_id: 0, timestamp: ts });
        }

        fn register_commitment(ref self: ContractState, commitment: felt252) {
            let caller = get_caller_address();
            assert!(self.authorized_contracts.read(caller), "Not authorized");
            assert!(!self.commitments.read(commitment), "Commitment already exists");
            self.commitments.write(commitment, true);
            let current_count = self.note_count.read();
            self.note_count.write(current_count + 1);
        }

        fn spend_nullifier_external(ref self: ContractState, nullifier_hash: felt252) {
            let caller = get_caller_address();
            assert!(self.authorized_contracts.read(caller), "Not authorized");
            assert!(!self.nullifiers.read(nullifier_hash), "Nullifier already spent");
            self.nullifiers.write(nullifier_hash, true);
        }

        fn get_commitment_exists(self: @ContractState, commitment: felt252) -> bool {
            self.commitments.read(commitment)
        }

        fn get_nullifier_spent(self: @ContractState, nullifier_hash: felt252) -> bool {
            self.nullifiers.read(nullifier_hash)
        }

        fn get_total_shielded(self: @ContractState, asset_id: felt252) -> u256 {
            self.total_shielded.read(asset_id)
        }
    }

    #[abi(embed_v0)]
    impl NotePoolAdminImpl of super::NotePoolAdminTrait<ContractState> {
        fn authorize_contract(ref self: ContractState, contract_address: ContractAddress) {
            let caller = get_caller_address();
            assert!(caller == self.owner.read(), "Only owner");
            self.authorized_contracts.write(contract_address, true);
        }

        fn is_authorized(self: @ContractState, contract_address: ContractAddress) -> bool {
            self.authorized_contracts.read(contract_address)
        }

        fn get_note_count(self: @ContractState) -> u64 {
            self.note_count.read()
        }
    }

    #[generate_trait]
    impl InternalImpl of InternalTrait {
        fn _verify_spend_proof(
            self: @ContractState,
            commitment: felt252,
            nullifier_hash: felt252,
            a: felt252,
            b: felt252,
            c: felt252,
        ) -> bool {
            // Verify Poseidon(commitment, a) == b
            let b_check = PoseidonTrait::new().update(commitment).update(a).finalize();
            if b_check != b {
                return false;
            }
            // Verify Poseidon(b, c) == nullifier_hash
            let nullifier_check = PoseidonTrait::new().update(b).update(c).finalize();
            nullifier_check == nullifier_hash
        }
    }
}

