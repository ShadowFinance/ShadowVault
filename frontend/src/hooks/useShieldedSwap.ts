import { useCallback, useState } from "react";
import { useAccount, useContract, useSendTransaction } from "@starknet-react/core";
import { CONTRACT_ADDRESSES, SHIELDED_SWAP_ABI } from "../constants";
import { NoteStore } from "../utils/noteStore";
import {
  computeCommitment,
  generateNoteSecret,
  generateSpendProof,
  toHex,
  fromHex,
} from "../utils/crypto";
import type { SwapQuote, StoredNote } from "../types";

export function useShieldedSwap() {
  const { account, address } = useAccount();
  const { contract: swapContract } = useContract({
    abi: SHIELDED_SWAP_ABI,
    address: CONTRACT_ADDRESSES.SHIELDED_SWAP,
  });
  const { sendAsync } = useSendTransaction({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const getQuote = useCallback(
    async (inputAmount: bigint, inputIsA: boolean): Promise<SwapQuote | null> => {
      if (!swapContract) return null;
      try {
        const rawResult = await swapContract.get_quote(
          { low: (inputAmount & 0xffffffffffffffffffffffffffffffffn).toString(), high: (inputAmount >> 128n).toString() },
          inputIsA
        );
        const result = rawResult as { amount_in: unknown; amount_out: unknown; price_impact_bps: unknown; fee_bps: unknown };
        return {
          amount_in: BigInt(String(result.amount_in)),
          amount_out: BigInt(String(result.amount_out)),
          price_impact_bps: Number(result.price_impact_bps),
          fee_bps: Number(result.fee_bps),
        };
      } catch (e) {
        return null;
      }
    },
    [swapContract]
  );

  const shieldedSwap = useCallback(
    async (
      inputNoteCommitment: string,
      inputAmount: bigint,
      inputAssetId: string,
      outputAssetId: string,
      minOutput: bigint
    ): Promise<string> => {
      if (!account || !address) throw new Error("Wallet not connected");

      setLoading(true);
      setError(null);
      try {
        // Load input note
        const notes = NoteStore.getAllNotes();
        const note = notes.find((n) => n.commitment === inputNoteCommitment);
        if (!note) throw new Error("Note not found");
        if (note.spent) throw new Error("Note already spent");

        const secret = fromHex(note.secret);
        const commitment = fromHex(note.commitment);

        // Generate spend proof
        const { proof_a, proof_b, proof_c, nullifier_hash } = generateSpendProof(
          commitment,
          secret
        );

        // Generate output note commitment
        const newNoteSecret = generateNoteSecret();
        const outputCommitment = computeCommitment(
          newNoteSecret.secret,
          minOutput,
          fromHex(outputAssetId),
          fromHex(address)
        );

        const call = {
          contractAddress: CONTRACT_ADDRESSES.SHIELDED_SWAP,
          entrypoint: "shielded_swap",
          calldata: [
            inputNoteCommitment,
            toHex(nullifier_hash),
            (inputAmount & 0xffffffffffffffffffffffffffffffffn).toString(),
            (inputAmount >> 128n).toString(),
            inputAssetId,
            toHex(outputCommitment),
            (minOutput & 0xffffffffffffffffffffffffffffffffn).toString(),
            (minOutput >> 128n).toString(),
            toHex(proof_a),
            toHex(proof_b),
            toHex(proof_c),
          ],
        };

        const result = await sendAsync([call]);
        const txHash = result.transaction_hash;

        // Mark input note spent
        NoteStore.markNoteSpent(toHex(nullifier_hash));

        // Store output note
        const { nullifier_hash: newNullifier } = generateSpendProof(
          outputCommitment,
          newNoteSecret.secret
        );
        const outNote: StoredNote = {
          commitment: toHex(outputCommitment),
          nullifierHash: toHex(newNullifier),
          secret: toHex(newNoteSecret.secret),
          nullifierKey: toHex(newNoteSecret.nullifierKey),
          amount: minOutput.toString(),
          assetId: outputAssetId,
          spent: false,
          timestamp: Date.now(),
          txHash,
        };
        NoteStore.addNote(outNote);

        return txHash;
      } finally {
        setLoading(false);
      }
    },
    [account, address, sendAsync]
  );

  const addLiquidity = useCallback(
    async (
      amountA: bigint,
      amountB: bigint,
      tokenA: string,
      tokenB: string
    ): Promise<string> => {
      if (!account) throw new Error("Wallet not connected");

      const approveA = {
        contractAddress: tokenA,
        entrypoint: "approve",
        calldata: [
          CONTRACT_ADDRESSES.SHIELDED_SWAP,
          (amountA & 0xffffffffffffffffffffffffffffffffn).toString(),
          (amountA >> 128n).toString(),
        ],
      };
      const approveB = {
        contractAddress: tokenB,
        entrypoint: "approve",
        calldata: [
          CONTRACT_ADDRESSES.SHIELDED_SWAP,
          (amountB & 0xffffffffffffffffffffffffffffffffn).toString(),
          (amountB >> 128n).toString(),
        ],
      };
      const addLiqCall = {
        contractAddress: CONTRACT_ADDRESSES.SHIELDED_SWAP,
        entrypoint: "add_liquidity",
        calldata: [
          (amountA & 0xffffffffffffffffffffffffffffffffn).toString(),
          (amountA >> 128n).toString(),
          (amountB & 0xffffffffffffffffffffffffffffffffn).toString(),
          (amountB >> 128n).toString(),
          tokenA,
          tokenB,
        ],
      };
      const result = await sendAsync([approveA, approveB, addLiqCall]);
      return result.transaction_hash;
    },
    [account, sendAsync]
  );

  return { getQuote, shieldedSwap, addLiquidity, loading, error };
}
