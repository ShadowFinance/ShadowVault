export const STARKNET_SEPOLIA_CHAIN_ID = "0x534e5f5345504f4c4941";

export const CONTRACT_ADDRESSES = {
  NOTE_POOL: "0x0000000000000000000000000000000000000000000000000000000000000001",
  SHIELDED_SWAP: "0x0000000000000000000000000000000000000000000000000000000000000002",
  SEALED_AUCTION: "0x0000000000000000000000000000000000000000000000000000000000000003",
  PRIVATE_LEND: "0x0000000000000000000000000000000000000000000000000000000000000004",
  DARK_ORDERBOOK: "0x0000000000000000000000000000000000000000000000000000000000000005",
  SBTC_TOKEN: "0x0000000000000000000000000000000000000000000000000000000000000006",
  USDC_TOKEN: "0x0000000000000000000000000000000000000000000000000000000000000007",
} as const;

export const ASSET_IDS = {
  SBTC: "0x5342544300000000000000000000000000000000000000000000000000000000",
  USDC: "0x5553444300000000000000000000000000000000000000000000000000000000",
} as const;

export const NOTE_POOL_ABI = [
  {
    type: "function",
    name: "deposit",
    inputs: [
      { name: "commitment", type: "core::felt252" },
      { name: "asset_id", type: "core::felt252" },
      { name: "amount", type: "core::integer::u256" },
      { name: "token_address", type: "core::starknet::contract_address::ContractAddress" },
    ],
    outputs: [],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "withdraw",
    inputs: [
      { name: "nullifier_hash", type: "core::felt252" },
      { name: "recipient", type: "core::starknet::contract_address::ContractAddress" },
      { name: "amount", type: "core::integer::u256" },
      { name: "asset_id", type: "core::felt252" },
      { name: "commitment", type: "core::felt252" },
      { name: "proof_a", type: "core::felt252" },
      { name: "proof_b", type: "core::felt252" },
      { name: "proof_c", type: "core::felt252" },
    ],
    outputs: [],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "transfer_note",
    inputs: [
      { name: "spend_nullifier", type: "core::felt252" },
      { name: "new_commitment", type: "core::felt252" },
      { name: "old_commitment", type: "core::felt252" },
      { name: "proof_a", type: "core::felt252" },
      { name: "proof_b", type: "core::felt252" },
      { name: "proof_c", type: "core::felt252" },
    ],
    outputs: [],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "get_commitment_exists",
    inputs: [{ name: "commitment", type: "core::felt252" }],
    outputs: [{ type: "core::bool" }],
    state_mutability: "view",
  },
  {
    type: "function",
    name: "get_nullifier_spent",
    inputs: [{ name: "nullifier_hash", type: "core::felt252" }],
    outputs: [{ type: "core::bool" }],
    state_mutability: "view",
  },
  {
    type: "function",
    name: "get_total_shielded",
    inputs: [{ name: "asset_id", type: "core::felt252" }],
    outputs: [{ type: "core::integer::u256" }],
    state_mutability: "view",
  },
] as const;

export const SHIELDED_SWAP_ABI = [
  {
    type: "function",
    name: "add_liquidity",
    inputs: [
      { name: "amount_a", type: "core::integer::u256" },
      { name: "amount_b", type: "core::integer::u256" },
      { name: "token_a", type: "core::starknet::contract_address::ContractAddress" },
      { name: "token_b", type: "core::starknet::contract_address::ContractAddress" },
    ],
    outputs: [{ type: "core::integer::u256" }],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "shielded_swap",
    inputs: [
      { name: "input_note_commitment", type: "core::felt252" },
      { name: "input_nullifier", type: "core::felt252" },
      { name: "input_amount", type: "core::integer::u256" },
      { name: "input_asset_id", type: "core::felt252" },
      { name: "output_commitment", type: "core::felt252" },
      { name: "min_output", type: "core::integer::u256" },
      { name: "proof_a", type: "core::felt252" },
      { name: "proof_b", type: "core::felt252" },
      { name: "proof_c", type: "core::felt252" },
    ],
    outputs: [],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "get_quote",
    inputs: [
      { name: "input_amount", type: "core::integer::u256" },
      { name: "input_is_a", type: "core::bool" },
    ],
    outputs: [
      {
        type: "shadowvault::types::SwapQuote",
      },
    ],
    state_mutability: "view",
  },
  {
    type: "function",
    name: "get_reserves",
    inputs: [],
    outputs: [
      { type: "core::integer::u256" },
      { type: "core::integer::u256" },
    ],
    state_mutability: "view",
  },
  {
    type: "function",
    name: "remove_liquidity",
    inputs: [{ name: "shares", type: "core::integer::u256" }],
    outputs: [
      { type: "core::integer::u256" },
      { type: "core::integer::u256" },
    ],
    state_mutability: "external",
  },
] as const;

export const SEALED_AUCTION_ABI = [
  {
    type: "function",
    name: "create_auction",
    inputs: [
      { name: "asset_note_commitment", type: "core::felt252" },
      { name: "asset_nullifier", type: "core::felt252" },
      { name: "reserve_price_commitment", type: "core::felt252" },
      { name: "bid_duration_secs", type: "core::integer::u64" },
      { name: "reveal_duration_secs", type: "core::integer::u64" },
    ],
    outputs: [{ type: "core::integer::u64" }],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "commit_bid",
    inputs: [
      { name: "auction_id", type: "core::integer::u64" },
      { name: "bid_commitment", type: "core::felt252" },
      { name: "collateral_note", type: "core::felt252" },
      { name: "collateral_nullifier", type: "core::felt252" },
      { name: "proof_a", type: "core::felt252" },
      { name: "proof_b", type: "core::felt252" },
      { name: "proof_c", type: "core::felt252" },
    ],
    outputs: [],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "reveal_bid",
    inputs: [
      { name: "auction_id", type: "core::integer::u64" },
      { name: "amount", type: "core::integer::u256" },
      { name: "nonce", type: "core::felt252" },
    ],
    outputs: [],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "settle_auction",
    inputs: [{ name: "auction_id", type: "core::integer::u64" }],
    outputs: [],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "get_auction_count",
    inputs: [],
    outputs: [{ type: "core::integer::u64" }],
    state_mutability: "view",
  },
] as const;

export const PRIVATE_LEND_ABI = [
  {
    type: "function",
    name: "open_position",
    inputs: [
      { name: "collateral_note", type: "core::felt252" },
      { name: "collateral_nullifier", type: "core::felt252" },
      { name: "collateral_amount_proof", type: "core::felt252" },
      { name: "borrow_amount", type: "core::integer::u256" },
      { name: "borrow_asset_id", type: "core::felt252" },
      { name: "proof_a", type: "core::felt252" },
      { name: "proof_b", type: "core::felt252" },
      { name: "proof_c", type: "core::felt252" },
    ],
    outputs: [{ type: "core::integer::u64" }],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "repay_position",
    inputs: [
      { name: "position_id", type: "core::integer::u64" },
      { name: "repay_note", type: "core::felt252" },
      { name: "repay_nullifier", type: "core::felt252" },
      { name: "proof_a", type: "core::felt252" },
      { name: "proof_b", type: "core::felt252" },
      { name: "proof_c", type: "core::felt252" },
    ],
    outputs: [],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "accrue_interest",
    inputs: [{ name: "position_id", type: "core::integer::u64" }],
    outputs: [{ type: "core::integer::u256" }],
    state_mutability: "view",
  },
  {
    type: "function",
    name: "liquidate",
    inputs: [{ name: "position_id", type: "core::integer::u64" }],
    outputs: [],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "get_position_count",
    inputs: [],
    outputs: [{ type: "core::integer::u64" }],
    state_mutability: "view",
  },
] as const;

export const DARK_ORDERBOOK_ABI = [
  {
    type: "function",
    name: "place_order",
    inputs: [
      { name: "note_commitment", type: "core::felt252" },
      { name: "note_nullifier", type: "core::felt252" },
      { name: "order_hash", type: "core::felt252" },
      { name: "side", type: "core::integer::u8" },
      { name: "size_commitment", type: "core::felt252" },
      { name: "price_commitment", type: "core::felt252" },
      { name: "proof_a", type: "core::felt252" },
      { name: "proof_b", type: "core::felt252" },
      { name: "proof_c", type: "core::felt252" },
    ],
    outputs: [{ type: "core::integer::u64" }],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "reveal_and_match",
    inputs: [
      { name: "buy_order_id", type: "core::integer::u64" },
      { name: "sell_order_id", type: "core::integer::u64" },
      { name: "buy_size", type: "core::integer::u256" },
      { name: "buy_price", type: "core::integer::u256" },
      { name: "buy_nonce", type: "core::felt252" },
      { name: "sell_size", type: "core::integer::u256" },
      { name: "sell_price", type: "core::integer::u256" },
      { name: "sell_nonce", type: "core::felt252" },
    ],
    outputs: [],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "cancel_order",
    inputs: [{ name: "order_id", type: "core::integer::u64" }],
    outputs: [],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "get_order_count",
    inputs: [],
    outputs: [{ type: "core::integer::u64" }],
    state_mutability: "view",
  },
] as const;

export const ERC20_ABI = [
  {
    type: "function",
    name: "approve",
    inputs: [
      { name: "spender", type: "core::starknet::contract_address::ContractAddress" },
      { name: "amount", type: "core::integer::u256" },
    ],
    outputs: [{ type: "core::bool" }],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "transfer",
    inputs: [
      { name: "recipient", type: "core::starknet::contract_address::ContractAddress" },
      { name: "amount", type: "core::integer::u256" },
    ],
    outputs: [{ type: "core::bool" }],
    state_mutability: "external",
  },
  {
    type: "function",
    name: "balance_of",
    inputs: [{ name: "account", type: "core::starknet::contract_address::ContractAddress" }],
    outputs: [{ type: "core::integer::u256" }],
    state_mutability: "view",
  },
] as const;
