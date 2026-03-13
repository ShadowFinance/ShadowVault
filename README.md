# ShadowVault — Bitcoin Privacy Protocol on Starknet

> **All-in-one ZK-powered Bitcoin privacy protocol built natively on Starknet**
> _Hackathon submission for PL_Genesis Starknet Privacy Bounty_

---

## Overview

ShadowVault is a production-grade, unified Bitcoin privacy protocol on Starknet that combines five critical DeFi primitives under a single zero-knowledge note-commitment scheme:

| Module | Description |
|--------|-------------|
| 🔄 **Private Swap** | ZK shielded constant-product AMM (x·y=k) |
| 🔒 **Sealed Auction** | Commit-reveal sealed-bid auctions with hidden prices |
| 🏦 **Private Lending** | BTC-collateralized borrowing with shielded LTV proofs |
| 📖 **Dark Orderbook** | Private CLOB with ZK order matching |
| 🛡 **Shielded Wallet** | Note-based balance management and private payments |

---

## Architecture

### Note-Commitment Scheme

ShadowVault uses a Zcash Sapling-inspired note-commitment + nullifier scheme implemented in Cairo. Every deposit creates an encrypted on-chain commitment:

```
commitment = Poseidon(secret, amount_low, amount_high, asset_id, owner_pubkey)
nullifier  = Poseidon(secret, nullifier_key)
```

When spending a note, the prover reveals only the nullifier (to prevent double-spending) and provides a STARK proof that they know the preimage without revealing amount, sender, or receiver. All five product modules share **one nullifier registry** and **one Cairo circuit library** (`contracts/src/crypto/`).

### ZK Proof Verification

The on-chain spend proof verifier (`NotePool._verify_spend_proof`) implements a simplified Poseidon-based verification:
1. `Poseidon(commitment, proof_a) == proof_b`
2. `Poseidon(proof_b, proof_c) == nullifier_hash`

In production, this would be replaced by a call to a full STARK verifier contract, verified against a trusted setup. See `docs/ZK_DESIGN.md` for the full circuit design.

---

## Features

### 🔄 Private Swap (ShieldedSwap)
- Constant-product AMM (x·y=k) with configurable fees
- Input note consumed, output note created — no on-chain amount trace
- Real-time quotes with price impact calculation
- Slippage protection (min_output guard)

### 🔒 Sealed Auction (SealedAuction)
- Commit-reveal scheme: bids hidden until reveal phase
- Bid commitment = `Poseidon(amount_low, amount_high, nonce, bidder_address)`
- Collateral locked via note nullifiers
- Reserve price is also committed (hidden seller floor)

### 🏦 Private Lending (PrivateLend)
- BTC collateral locked via shielded notes
- Collateral ratio proven without revealing actual amount (ZK proof)
- Interest accrual: `borrowed * rate * elapsed / (10000 * 365 * 86400)`
- Liquidation based on oracle price feeds
- 5% APR, 150% min collateral ratio, 120% liquidation threshold

### 📖 Dark Orderbook (DarkOrderbook)
- Orders stored as ZK commitments (size, price hidden)
- Order hash = `Poseidon(side, size_commitment, price_commitment, nonce)`
- Reveal-and-match: both sides reveal simultaneously; verified on-chain
- Fill condition: `buy_price >= sell_price`

### 🛡 Shielded Wallet
- Local encrypted note storage (AES-GCM, PBKDF2)
- Balance computed from unspent notes
- One-click deposit, withdraw, private transfer

---

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Smart Contracts | Cairo 2.x (Starknet) |
| ZK Hash Function | Poseidon (Cairo built-in) |
| Frontend | React 18 + TypeScript + Vite |
| Styling | TailwindCSS |
| Wallet | StarknetKit + starknet.js v6 |
| BTC Token | sBTC mock ERC20 on Sepolia |
| Testing | Starknet Foundry (snforge) |
| Deployment | Starknet Sepolia testnet |

---

## Prerequisites

- [Scarb](https://docs.swmansion.com/scarb/) 2.6+
- [Starknet Foundry](https://foundry-rs.github.io/starknet-foundry/) (snforge)
- Node.js 20+
- npm 10+

---

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/ShadowFinance/ShadowVault.git
cd ShadowVault
```

### 2. Build Cairo contracts

```bash
scarb build
```

### 3. Run tests

```bash
snforge test
```

### 4. Install frontend dependencies

```bash
cd frontend
npm install
npm run dev
```

---

## Deployment

Set environment variables:

```bash
export DEPLOYER_PRIVATE_KEY=0x...
export DEPLOYER_ADDRESS=0x...
```

Run the full deployment:

```bash
bash scripts/deploy.sh
```

This will:
1. Build Cairo contracts with Scarb
2. Run snforge tests
3. Declare + deploy all 5 contracts to Starknet Sepolia
4. Update `frontend/src/constants.ts` with deployed addresses
5. Build the frontend

---

## Development

### Contract Development

```bash
# Build
scarb build

# Test
snforge test

# Test specific file
snforge test --test-contract NotePool
```

### Frontend Development

```bash
cd frontend
npm run dev       # Start dev server
npm run build     # Production build
npm run typecheck # TypeScript check
```

---

## Demo Walkthrough

### 1. Shielded Wallet
1. Connect wallet (ArgentX or Braavos) via top-right button
2. Navigate to **Dashboard**
3. Click **Deposit** → select sBTC → enter amount → confirm
4. Your shielded balance updates immediately (from local note store)

### 2. Private Swap
1. Navigate to **Private Swap**
2. Select your shielded sBTC note
3. Enter amount and select USDC output
4. Review quote and price impact
5. Click **Swap Privately** — only commitment hashes appear on-chain

### 3. Sealed Auction
1. Navigate to **Sealed Auction** → **Create** tab
2. Select an asset note, set hidden reserve price, configure durations
3. Bidders go to **Browse** tab, enter auction ID + collateral note + bid amount
4. After bid deadline, reveal bids with saved nonce
5. Settle auction — highest revealed bid wins

### 4. Private Lending
1. Navigate to **Private Lend** → **Borrow** tab
2. Select collateral note (sBTC)
3. Enter collateral amount (used for ZK proof, not revealed on-chain)
4. Enter borrow amount — LTV gauge updates in real-time
5. Confirm — collateral locked, borrowed assets transferred to wallet

### 5. Dark Orderbook
1. Navigate to **Dark Orderbook**
2. Select funding note, choose Buy/Sell, enter size and price (all private)
3. Click **Place Order** — committed to chain with no readable size/price
4. Counter-party places matching order
5. Anyone can call reveal_and_match to settle crossing orders

---

## Security Notes

- **Simplified proofs**: The on-chain verifier uses a Poseidon-based simplified proof for hackathon purposes. In production, replace with a full STARK verifier contract.
- **Note secrets**: Stored encrypted in localStorage (AES-GCM). In production, use hardware wallet derivation.
- **Oracle**: PrivateLend uses a mock oracle. In production, integrate Pragma or Chainlink.

---

## Team

_[Team information to be filled in for hackathon submission]_

---

## License

MIT License — Copyright © 2024 ShadowFinance
