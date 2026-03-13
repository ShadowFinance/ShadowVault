// ShadowVault shared TypeScript types

export interface StoredNote {
  commitment: string;       // hex felt252
  nullifierHash: string;    // hex felt252
  secret: string;           // hex - sensitive
  nullifierKey: string;     // hex - sensitive
  amount: string;           // bigint as string
  assetId: string;          // hex felt252
  spent: boolean;
  timestamp: number;
  txHash?: string;
}

export interface NoteSecret {
  secret: bigint;
  nullifierKey: bigint;
}

export interface SpendProof {
  proof_a: bigint;
  proof_b: bigint;
  proof_c: bigint;
}

export interface CollateralProof {
  collateral_amount_proof: bigint;
  proof_a: bigint;
  proof_b: bigint;
  proof_c: bigint;
}

export interface SwapQuote {
  amount_in: bigint;
  amount_out: bigint;
  price_impact_bps: number;
  fee_bps: number;
}

export interface AuctionInfo {
  id: bigint;
  seller: string;
  asset_note_commitment: string;
  reserve_price_commitment: string;
  bid_deadline: number;
  reveal_deadline: number;
  settled: boolean;
  winner: string;
  winning_amount: bigint;
}

export interface LendPositionInfo {
  id: bigint;
  borrower: string;
  collateral_note_commitment: string;
  collateral_amount_proof: string;
  borrowed_amount: bigint;
  borrow_asset_id: string;
  interest_rate_bps: number;
  opened_at: number;
  liquidation_threshold_bps: number;
}

export interface DarkOrderInfo {
  id: bigint;
  trader: string;
  note_commitment: string;
  order_hash: string;
  side: number;
  size_commitment: string;
  price_commitment: string;
  filled: boolean;
  cancelled: boolean;
  created_at: number;
}

export type AssetId = "SBTC" | "USDC";

export interface TransactionRecord {
  type: "deposit" | "withdraw" | "transfer" | "swap" | "bid" | "borrow" | "repay" | "order";
  txHash: string;
  timestamp: number;
  assetId: string;
  amount?: string;
  status: "pending" | "confirmed" | "failed";
}
