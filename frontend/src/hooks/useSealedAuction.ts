import { useCallback, useState } from "react";
import { useAccount, useContract, useSendTransaction } from "@starknet-react/core";
import { CONTRACT_ADDRESSES, SEALED_AUCTION_ABI } from "../constants";
import { NoteStore } from "../utils/noteStore";
import {
  generateNoteSecret,
  generateBidCommitment,
  generateNonce,
  generateSpendProof,
  toHex,
  fromHex,
} from "../utils/crypto";
import type { AuctionInfo } from "../types";

export function useSealedAuction() {
  const { account, address } = useAccount();
  const { contract: auctionContract } = useContract({
    abi: SEALED_AUCTION_ABI,
    address: CONTRACT_ADDRESSES.SEALED_AUCTION,
  });
  const { sendAsync } = useSendTransaction({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const createAuction = useCallback(
    async (
      assetNoteCommitment: string,
      assetNullifier: string,
      reservePrice: bigint,
      bidDurationSecs: number,
      revealDurationSecs: number
    ): Promise<string> => {
      if (!account || !address) throw new Error("Wallet not connected");

      setLoading(true);
      setError(null);
      try {
        // Compute reserve price commitment: Poseidon(reserve, nonce)
        const reserveNonce = generateNonce();
        const { poseidonHashMany } = await import("@scure/starknet");
        const reserveCommitment = poseidonHashMany([reservePrice, reserveNonce]);

        const call = {
          contractAddress: CONTRACT_ADDRESSES.SEALED_AUCTION,
          entrypoint: "create_auction",
          calldata: [
            assetNoteCommitment,
            assetNullifier,
            toHex(reserveCommitment),
            bidDurationSecs.toString(),
            revealDurationSecs.toString(),
          ],
        };
        const result = await sendAsync([call]);
        return result.transaction_hash;
      } finally {
        setLoading(false);
      }
    },
    [account, address, sendAsync]
  );

  const commitBid = useCallback(
    async (
      auctionId: number,
      bidAmount: bigint,
      collateralNoteCommitment: string
    ): Promise<{ txHash: string; nonce: bigint }> => {
      if (!account || !address) throw new Error("Wallet not connected");

      setLoading(true);
      setError(null);
      try {
        const nonce = generateNonce();
        const bidderAddress = fromHex(address);
        const bidCommitment = generateBidCommitment(bidAmount, nonce, bidderAddress);

        // Get collateral note from store
        const notes = NoteStore.getAllNotes();
        const collNote = notes.find((n) => n.commitment === collateralNoteCommitment);
        if (!collNote) throw new Error("Collateral note not found");

        const secret = fromHex(collNote.secret);
        const { proof_a, proof_b, proof_c, nullifier_hash } = generateSpendProof(
          fromHex(collateralNoteCommitment),
          secret
        );

        const call = {
          contractAddress: CONTRACT_ADDRESSES.SEALED_AUCTION,
          entrypoint: "commit_bid",
          calldata: [
            auctionId.toString(),
            toHex(bidCommitment),
            collateralNoteCommitment,
            toHex(nullifier_hash),
            toHex(proof_a),
            toHex(proof_b),
            toHex(proof_c),
          ],
        };
        const result = await sendAsync([call]);

        // Mark collateral as locked
        NoteStore.markNoteSpent(toHex(nullifier_hash));

        return { txHash: result.transaction_hash, nonce };
      } finally {
        setLoading(false);
      }
    },
    [account, address, sendAsync]
  );

  const revealBid = useCallback(
    async (auctionId: number, amount: bigint, nonce: bigint): Promise<string> => {
      if (!account) throw new Error("Wallet not connected");

      const call = {
        contractAddress: CONTRACT_ADDRESSES.SEALED_AUCTION,
        entrypoint: "reveal_bid",
        calldata: [
          auctionId.toString(),
          (amount & 0xffffffffffffffffffffffffffffffffn).toString(),
          (amount >> 128n).toString(),
          toHex(nonce),
        ],
      };
      const result = await sendAsync([call]);
      return result.transaction_hash;
    },
    [account, sendAsync]
  );

  const settleAuction = useCallback(
    async (auctionId: number): Promise<string> => {
      if (!account) throw new Error("Wallet not connected");

      const call = {
        contractAddress: CONTRACT_ADDRESSES.SEALED_AUCTION,
        entrypoint: "settle_auction",
        calldata: [auctionId.toString()],
      };
      const result = await sendAsync([call]);
      return result.transaction_hash;
    },
    [account, sendAsync]
  );

  const getAuctionCount = useCallback(async (): Promise<number> => {
    if (!auctionContract) return 0;
    try {
      const count = await auctionContract.get_auction_count();
      return Number(count);
    } catch {
      return 0;
    }
  }, [auctionContract]);

  return { createAuction, commitBid, revealBid, settleAuction, getAuctionCount, loading, error };
}
