# ShadowVault — Architecture Overview

## System Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        STARKNET CHAIN                            │
│                                                                   │
│  ┌─────────────┐    ┌──────────────┐    ┌───────────────────┐   │
│  │  NotePool   │◄───│ShieldedSwap  │    │  SealedAuction    │   │
│  │             │    │              │    │                   │   │
│  │ commitments │    │ x*y=k AMM    │    │ commit-reveal     │   │
│  │ nullifiers  │    │ fee: 30bps   │    │ sealed bids       │   │
│  │             │◄───│              │◄───│                   │   │
│  └─────────────┘    └──────────────┘    └───────────────────┘   │
│         ▲                                                         │
│         │                                                         │
│  ┌──────┴──────┐    ┌──────────────┐                            │
│  │PrivateLend  │    │DarkOrderbook │                            │
│  │             │    │              │                            │
│  │ collateral  │    │ private CLOB │                            │
│  │ ZK LTV      │    │ ZK matching  │                            │
│  │ liquidation │◄───│              │                            │
│  └─────────────┘    └──────────────┘                            │
└─────────────────────────────────────────────────────────────────┘
                              ▲
                              │ starknet.js v6
┌─────────────────────────────────────────────────────────────────┐
│                        FRONTEND (React 18)                        │
│                                                                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────┐   │
│  │Dashboard │  │PrivSwap  │  │ Auction  │  │  PrivLend    │   │
│  │          │  │          │  │          │  │              │   │
│  │shielded  │  │realtime  │  │browse+   │  │borrow+       │   │
│  │balances  │  │quotes    │  │create    │  │positions     │   │
│  └──────────┘  └──────────┘  └──────────┘  └──────────────┘   │
│                                                                   │
│  ┌──────────────────────────────────────────────────────────┐   │
│  │                     Core Libraries                         │   │
│  │  crypto.ts (Poseidon)  │  noteStore.ts (AES-GCM)         │   │
│  │  proofHelpers.ts       │  hooks/ (5 contract hooks)       │   │
│  └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

## Contract Interactions

### NotePool (Core Registry)
- Central commitment and nullifier store
- All other contracts call `register_commitment` and `spend_nullifier_external`
- Contracts must be authorized by owner before interaction

### ShieldedSwap
1. Calls `NotePool.spend_nullifier_external(input_nullifier)` to consume input note
2. Calls `NotePool.register_commitment(output_commitment)` to create output note
3. No token movement needed — reserves held in ShieldedSwap contract

### SealedAuction
1. Verifies asset note exists in NotePool at auction creation
2. Locks collateral notes via `spend_nullifier_external` at bid time
3. Asset and payment settlement via NotePool commitment manipulation

### PrivateLend
1. Locks collateral via `spend_nullifier_external` at position open
2. Returns collateral via `register_commitment` at position close
3. Uses oracle for liquidation price checks

### DarkOrderbook
1. Locks funding note via `spend_nullifier_external` at order placement
2. Creates output commitments via `register_commitment` at match settlement

## Data Flow: Private Swap

```
User (browser)
  │
  ├─ 1. Load unspent note from localStorage
  ├─ 2. Generate spend proof: {proof_a, proof_b, proof_c, nullifier_hash}
  ├─ 3. Generate new output commitment
  │
  └─► ShieldedSwap.shielded_swap(...)
        │
        ├─ Verify proof: Poseidon(commitment, a)==b && Poseidon(b,c)==nullifier
        ├─ Check note exists in NotePool
        ├─ Compute AMM output: y = Y*x_fee / (X + x_fee)
        ├─ Assert output >= min_output (slippage)
        ├─ Update reserves
        ├─ NotePool.spend_nullifier_external(nullifier)
        └─ NotePool.register_commitment(output_commitment)
```

## Storage Layout

### NotePool Storage
```
commitments: Map<felt252 → bool>       // Commitment exists?
nullifiers:  Map<felt252 → bool>       // Nullifier spent?
note_count:  u64                       // Total notes created
total_shielded: Map<felt252 → u256>    // Total per asset
asset_tokens:   Map<felt252 → ContractAddress>  // asset_id → ERC20
authorized_contracts: Map<ContractAddress → bool>
```

### ShieldedSwap Storage
```
pool_reserve_a: u256
pool_reserve_b: u256
asset_a_id, asset_b_id: felt252
token_a, token_b: ContractAddress
fee_bps: u64  (30 = 0.3%)
total_lp_shares: u256
lp_shares: Map<ContractAddress → u256>
```

## Security Model

1. **Note ownership**: Proven via Poseidon preimage knowledge
2. **No admin risk**: NotePool has no upgrade mechanism (simplicity)
3. **Authorized contracts**: Only whitelisted contracts can register commitments
4. **Nullifier uniqueness**: Nullifier is deterministic from secret — cannot be forged
5. **Proof soundness**: Simplified Poseidon checks prevent arbitrary commitment creation
