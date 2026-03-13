import { useCallback } from "react";
import { useAccount, useContract, useSendTransaction } from "@starknet-react/core";
import { CONTRACT_ADDRESSES, NOTE_POOL_ABI, ERC20_ABI } from "../constants";
import { NoteStore } from "../utils/noteStore";
import {
  computeCommitment,
  generateNoteSecret,
  generateSpendProof,
  toHex,
  fromHex,
} from "../utils/crypto";
import type { StoredNote } from "../types";

export function useNotePool() {
  const { account, address } = useAccount();
  const { contract: notePoolContract } = useContract({
    abi: NOTE_POOL_ABI,
    address: CONTRACT_ADDRESSES.NOTE_POOL,
  });
  const { sendAsync } = useSendTransaction({});

  const deposit = useCallback(
    async (amount: bigint, assetId: string, tokenAddress: string): Promise<string> => {
      if (!account || !address) throw new Error("Wallet not connected");

      // 1. Generate note secret
      const noteSecret = generateNoteSecret();

      // 2. Compute commitment
      const ownerPubkey = fromHex(address);
      const commitment = computeCommitment(
        noteSecret.secret,
        amount,
        fromHex(assetId),
        ownerPubkey
      );

      // 3. Approve token spend
      const approveCall = {
        contractAddress: tokenAddress,
        entrypoint: "approve",
        calldata: [
          CONTRACT_ADDRESSES.NOTE_POOL,
          // u256: low, high
          (amount & 0xffffffffffffffffffffffffffffffffn).toString(),
          (amount >> 128n).toString(),
        ],
      };

      // 4. Deposit call
      const depositCall = {
        contractAddress: CONTRACT_ADDRESSES.NOTE_POOL,
        entrypoint: "deposit",
        calldata: [
          toHex(commitment),
          assetId,
          (amount & 0xffffffffffffffffffffffffffffffffn).toString(),
          (amount >> 128n).toString(),
          tokenAddress,
        ],
      };

      const result = await sendAsync([approveCall, depositCall]);
      const txHash = result.transaction_hash;

      // 5. Compute nullifier for storage
      const { nullifier_hash } = generateSpendProof(commitment, noteSecret.secret);

      // 6. Store note in NoteStore
      const storedNote: StoredNote = {
        commitment: toHex(commitment),
        nullifierHash: toHex(nullifier_hash),
        secret: toHex(noteSecret.secret),
        nullifierKey: toHex(noteSecret.nullifierKey),
        amount: amount.toString(),
        assetId,
        spent: false,
        timestamp: Date.now(),
        txHash,
      };
      NoteStore.addNote(storedNote);

      return txHash;
    },
    [account, address, sendAsync]
  );

  const withdraw = useCallback(
    async (noteCommitment: string, recipient: string): Promise<string> => {
      if (!account) throw new Error("Wallet not connected");

      // 1. Load note from NoteStore
      const notes = NoteStore.getAllNotes();
      const note = notes.find((n) => n.commitment === noteCommitment);
      if (!note) throw new Error("Note not found in local store");
      if (note.spent) throw new Error("Note already spent");

      // 2. Generate spend proof
      const secret = fromHex(note.secret);
      const commitment = fromHex(note.commitment);
      const { proof_a, proof_b, proof_c, nullifier_hash } = generateSpendProof(
        commitment,
        secret
      );
      const amount = BigInt(note.amount);

      // 3. Call contract.withdraw
      const call = {
        contractAddress: CONTRACT_ADDRESSES.NOTE_POOL,
        entrypoint: "withdraw",
        calldata: [
          toHex(nullifier_hash),
          recipient,
          (amount & 0xffffffffffffffffffffffffffffffffn).toString(),
          (amount >> 128n).toString(),
          note.assetId,
          noteCommitment,
          toHex(proof_a),
          toHex(proof_b),
          toHex(proof_c),
        ],
      };
      const result = await sendAsync([call]);
      const txHash = result.transaction_hash;

      // 4. Mark note spent in NoteStore
      NoteStore.markNoteSpent(toHex(nullifier_hash));

      return txHash;
    },
    [account, sendAsync]
  );

  const privateTransfer = useCallback(
    async (
      noteCommitment: string,
      recipientPubkey: bigint,
      amount: bigint
    ): Promise<string> => {
      if (!account) throw new Error("Wallet not connected");

      // Load source note
      const notes = NoteStore.getAllNotes();
      const note = notes.find((n) => n.commitment === noteCommitment);
      if (!note) throw new Error("Note not found");
      if (note.spent) throw new Error("Note already spent");

      const secret = fromHex(note.secret);
      const oldCommitment = fromHex(note.commitment);

      // Generate spend proof for old note
      const { proof_a, proof_b, proof_c, nullifier_hash } = generateSpendProof(
        oldCommitment,
        secret
      );

      // Generate new note for recipient
      const newNoteSecret = generateNoteSecret();
      const newCommitment = computeCommitment(
        newNoteSecret.secret,
        amount,
        fromHex(note.assetId),
        recipientPubkey
      );

      const call = {
        contractAddress: CONTRACT_ADDRESSES.NOTE_POOL,
        entrypoint: "transfer_note",
        calldata: [
          toHex(nullifier_hash),
          toHex(newCommitment),
          noteCommitment,
          toHex(proof_a),
          toHex(proof_b),
          toHex(proof_c),
        ],
      };
      const result = await sendAsync([call]);
      const txHash = result.transaction_hash;

      // Mark old note spent
      NoteStore.markNoteSpent(toHex(nullifier_hash));

      return txHash;
    },
    [account, sendAsync]
  );

  const getShieldedBalance = useCallback(
    (assetId: string): bigint => {
      return NoteStore.getTotalBalance(assetId);
    },
    []
  );

  return { deposit, withdraw, privateTransfer, getShieldedBalance };
}
