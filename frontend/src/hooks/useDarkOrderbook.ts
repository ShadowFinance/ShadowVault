import { useCallback, useState } from "react";
import { useAccount, useContract, useSendTransaction } from "@starknet-react/core";
import { CONTRACT_ADDRESSES, DARK_ORDERBOOK_ABI } from "../constants";
import { NoteStore } from "../utils/noteStore";
import { generateOrderCommitments, toHex, fromHex, generateNonce } from "../utils/crypto";
import type { DarkOrderInfo } from "../types";

export function useDarkOrderbook() {
  const { account, address } = useAccount();
  const { contract: orderbookContract } = useContract({
    abi: DARK_ORDERBOOK_ABI,
    address: CONTRACT_ADDRESSES.DARK_ORDERBOOK,
  });
  const { sendAsync } = useSendTransaction({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const placeOrder = useCallback(
    async (
      noteCommitment: string,
      side: 0 | 1,
      size: bigint,
      price: bigint
    ): Promise<{ txHash: string; orderId: number; nonce: bigint }> => {
      if (!account) throw new Error("Wallet not connected");

      setLoading(true);
      setError(null);
      try {
        const notes = NoteStore.getAllNotes();
        const note = notes.find((n) => n.commitment === noteCommitment);
        if (!note) throw new Error("Note not found");
        if (note.spent) throw new Error("Note already spent");

        const secret = fromHex(note.secret);
        const commitment = fromHex(noteCommitment);

        const { size_commitment, price_commitment, order_hash, proof_a, proof_b, proof_c, note_nullifier } =
          generateOrderCommitments(side, size, price, commitment, secret);

        const call = {
          contractAddress: CONTRACT_ADDRESSES.DARK_ORDERBOOK,
          entrypoint: "place_order",
          calldata: [
            noteCommitment,
            toHex(note_nullifier),
            toHex(order_hash),
            side.toString(),
            toHex(size_commitment),
            toHex(price_commitment),
            toHex(proof_a),
            toHex(proof_b),
            toHex(proof_c),
          ],
        };

        const result = await sendAsync([call]);
        const txHash = result.transaction_hash;

        NoteStore.markNoteSpent(toHex(note_nullifier));

        return { txHash, orderId: 0, nonce: proof_a };
      } finally {
        setLoading(false);
      }
    },
    [account, sendAsync]
  );

  const revealAndMatch = useCallback(
    async (
      buyOrderId: number,
      sellOrderId: number,
      buySize: bigint,
      buyPrice: bigint,
      buyNonce: bigint,
      sellSize: bigint,
      sellPrice: bigint,
      sellNonce: bigint
    ): Promise<string> => {
      if (!account) throw new Error("Wallet not connected");

      const call = {
        contractAddress: CONTRACT_ADDRESSES.DARK_ORDERBOOK,
        entrypoint: "reveal_and_match",
        calldata: [
          buyOrderId.toString(),
          sellOrderId.toString(),
          (buySize & 0xffffffffffffffffffffffffffffffffn).toString(),
          (buySize >> 128n).toString(),
          (buyPrice & 0xffffffffffffffffffffffffffffffffn).toString(),
          (buyPrice >> 128n).toString(),
          toHex(buyNonce),
          (sellSize & 0xffffffffffffffffffffffffffffffffn).toString(),
          (sellSize >> 128n).toString(),
          (sellPrice & 0xffffffffffffffffffffffffffffffffn).toString(),
          (sellPrice >> 128n).toString(),
          toHex(sellNonce),
        ],
      };
      const result = await sendAsync([call]);
      return result.transaction_hash;
    },
    [account, sendAsync]
  );

  const cancelOrder = useCallback(
    async (orderId: number): Promise<string> => {
      if (!account) throw new Error("Wallet not connected");

      const call = {
        contractAddress: CONTRACT_ADDRESSES.DARK_ORDERBOOK,
        entrypoint: "cancel_order",
        calldata: [orderId.toString()],
      };
      const result = await sendAsync([call]);
      return result.transaction_hash;
    },
    [account, sendAsync]
  );

  const getOrderCount = useCallback(async (): Promise<number> => {
    if (!orderbookContract) return 0;
    try {
      const count = await orderbookContract.get_order_count();
      return Number(count);
    } catch {
      return 0;
    }
  }, [orderbookContract]);

  return { placeOrder, revealAndMatch, cancelOrder, getOrderCount, loading, error };
}
