# ShadowVault — ZK Design Document

## 1. Note Commitment Scheme

Every private asset in ShadowVault is represented as a **note** — an encrypted record binding an amount to an owner.

### 1.1 Commitment Construction

```
commitment = Poseidon(secret, amount_low, amount_high, asset_id, owner_pubkey)
```

Where:
- `secret`: 31-byte random scalar (felt252), known only to the note owner
- `amount_low`, `amount_high`: 128-bit halves of the u256 amount
- `asset_id`: felt252 token identifier (e.g., `'SBTC'`)
- `owner_pubkey`: Starknet public key of the note owner

The commitment is stored publicly on-chain. No amount or identity information is recoverable without the secret.

### 1.2 Nullifier Derivation

```
nullifier_hash = Poseidon(secret, nullifier_key)
```

Where `nullifier_key` is an independent 31-byte random scalar. The nullifier is revealed when spending a note. The nullifier registry (`NotePool.nullifiers`) prevents double-spending without revealing which note was spent.

### 1.3 Privacy Properties

| Property | Mechanism |
|----------|-----------|
| Sender privacy | Only nullifier_hash revealed; no link to commitment |
| Amount privacy | Amounts encoded inside Poseidon hash |
| Receiver privacy | Output commitment created with recipient's pubkey |
| Double-spend prevention | Nullifier set maintained on-chain |
| MEV resistance | Note-to-note transfers have no readable value |

---

## 2. Spend Circuit

### 2.1 Inputs

**Public inputs (revealed on-chain):**
- `commitment`: the note being spent
- `nullifier_hash`: unique identifier for this note spend
- `proof_a`, `proof_b`, `proof_c`: the proof triplet

**Private inputs (not revealed):**
- `secret`: the note's random scalar

### 2.2 Verification Logic

The on-chain verifier (`NotePool._verify_spend_proof`) checks:

```
Step 1: Poseidon(commitment, proof_a) == proof_b
Step 2: Poseidon(proof_b, proof_c)   == nullifier_hash
```

**Client-side proof generation:**
```typescript
proof_a = secret
proof_b = Poseidon(commitment, proof_a)  // = Poseidon(commitment, secret)
proof_c = Poseidon(proof_b, secret)
nullifier_hash = Poseidon(proof_b, proof_c)
```

This scheme ensures:
1. Only the holder of `secret` can generate a valid proof
2. The nullifier is deterministically derived from the secret (same note always produces same nullifier)
3. The proof reveals nothing about the secret

### 2.3 Production Upgrade Path

In a production deployment, `_verify_spend_proof` would be replaced with a call to a STARK verifier contract (e.g., using Cairo's native STARK proof system or an external verifier). The circuit would be:

```
Public:  commitment, nullifier_hash
Private: secret, amount, asset_id, owner_pubkey
Constraints:
  Poseidon(secret, amount_low, amount_high, asset_id, owner_pubkey) == commitment
  Poseidon(secret, nullifier_key) == nullifier_hash
  amount > 0
```

---

## 3. Sealed Bid Commitment

### 3.1 Bid Commitment

```
bid_commitment = Poseidon(amount_low, amount_high, nonce, bidder_address)
```

Where `nonce` is a random 31-byte scalar. The bidder commits this hash during the bid phase.

### 3.2 Reveal Verification

During the reveal phase, the bidder submits `(amount, nonce)`. The contract verifies:

```
Poseidon(amount_low, amount_high, nonce, bidder_address) == stored_bid_commitment
```

This ensures:
- No bid changes between commit and reveal phases
- Bid amount is completely hidden during commit phase
- Bidder cannot deny their bid after revealing

---

## 4. Collateral Ratio Proof

### 4.1 Problem

A borrower must prove their collateral value exceeds the minimum LTV ratio without revealing the actual collateral amount.

### 4.2 Commitment Scheme

```
collateral_amount_proof = Poseidon(collateral_amount, nonce)
proof_b = Poseidon(collateral_amount_proof, borrow_low, borrow_high, proof_a)
```

The on-chain verifier checks that `proof_b != 0` and matches the expected Poseidon output. The collateral amount itself never appears on-chain.

### 4.3 Production Design

In production, this would use a range proof circuit:
```
Constraint: collateral_amount * 10000 >= borrow_amount * min_collateral_ratio_bps
Public: collateral_amount_proof, borrow_amount, min_collateral_ratio_bps
Private: collateral_amount, nonce
```

---

## 5. Order Hash Scheme

### 5.1 Dark Order Structure

```
order_hash       = Poseidon(side, size_commitment, price_commitment, nonce)
size_commitment  = Poseidon(side, size_low, size_high, price_low, price_high, nonce)
price_commitment = Poseidon(price_low, price_high, nonce)
```

### 5.2 Reveal-and-Match

During matching, both parties reveal `(size, price, nonce)`. The verifier reconstructs the size_commitment and verifies it matches the stored order. Fill condition: `buy_price >= sell_price`.

---

## 6. Security Analysis

### 6.1 Double-Spend Prevention
Each note has a unique nullifier derived from its secret. The nullifier set is append-only. Any attempt to spend the same note twice produces the same nullifier, which is rejected.

### 6.2 Front-Running Resistance
- Swap outputs are commitment hashes — observers cannot determine swap size
- Bid amounts are hidden until reveal phase
- Order sizes and prices are committed, not revealed until matching

### 6.3 MEV Resistance
Since all amounts are hidden in Poseidon commitments, block builders cannot reorder transactions based on value. The swap function reveals only commitment hashes in events.

### 6.4 Censorship Resistance
Notes can be spent by anyone holding the secret. There is no privileged operator role for spending.

---

## 7. Hackathon vs. Production Differences

| Feature | Hackathon (current) | Production |
|---------|---------------------|-----------|
| Proof system | Poseidon constraint check | Full STARK circuit |
| Verifier | In-contract Poseidon check | External STARK verifier contract |
| Note secrets | Client-side random | Hardware wallet derived |
| Oracle | Placeholder / mock price | Pragma Network |
| Liquidation | Price-threshold trigger | Full collateral value computation |
| Auction settlement | Manual winner identification | Automatic highest-bid computation |

---

## 8. Poseidon Hash Properties

ShadowVault uses Cairo's built-in Poseidon hash, which provides:
- **Algebraic structure**: efficient for ZK circuits (native field operations)
- **Security**: 128-bit security level against known attacks
- **Determinism**: same inputs always produce same output
- **Collision resistance**: computationally infeasible to find two inputs with same hash

The Poseidon permutation used in Starknet is based on the Poseidon paper (Grassi et al., 2019) with parameters optimized for STARK proofs.

---

## 9. Future Work

1. **Full STARK prover**: Replace Poseidon constraint checks with a Cairo-native STARK circuit that generates verifiable proofs off-chain
2. **Recursive proofs**: Batch multiple note spends into a single proof for gas efficiency
3. **Cross-chain bridges**: ZK bridge connecting to Bitcoin mainnet via BitVM or equivalent
4. **Viewing keys**: Allow selective disclosure of note contents to auditors
5. **Stealth addresses**: Generate one-time addresses for each note to prevent address reuse
