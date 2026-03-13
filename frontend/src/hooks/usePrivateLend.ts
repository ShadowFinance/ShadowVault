import { useCallback, useState } from "react";
import { useAccount, useContract, useSendTransaction } from "@starknet-react/core";
import { CONTRACT_ADDRESSES, PRIVATE_LEND_ABI } from "../constants";
import { NoteStore } from "../utils/noteStore";
import { generateCollateralProof, generateSpendProof, toHex, fromHex } from "../utils/crypto";
import type { LendPositionInfo } from "../types";

export function usePrivateLend() {
  const { account, address } = useAccount();
  const { contract: lendContract } = useContract({
    abi: PRIVATE_LEND_ABI,
    address: CONTRACT_ADDRESSES.PRIVATE_LEND,
  });
  const { sendAsync } = useSendTransaction({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openPosition = useCallback(
    async (
      collateralNoteCommitment: string,
      collateralAmount: bigint,
      borrowAmount: bigint,
      borrowAssetId: string
    ): Promise<{ txHash: string; positionId: number }> => {
      if (!account) throw new Error("Wallet not connected");

      setLoading(true);
      setError(null);
      try {
        const notes = NoteStore.getAllNotes();
        const collNote = notes.find((n) => n.commitment === collateralNoteCommitment);
        if (!collNote) throw new Error("Collateral note not found");

        const secret = fromHex(collNote.secret);
        const { proof_a: collatProofA, proof_b: collatProofB, proof_c: collatProofC, nullifier_hash } =
          generateSpendProof(fromHex(collateralNoteCommitment), secret);

        const { collateral_amount_proof, proof_a, proof_b, proof_c } = generateCollateralProof(
          collateralAmount,
          borrowAmount
        );

        const call = {
          contractAddress: CONTRACT_ADDRESSES.PRIVATE_LEND,
          entrypoint: "open_position",
          calldata: [
            collateralNoteCommitment,
            toHex(nullifier_hash),
            toHex(collateral_amount_proof),
            (borrowAmount & 0xffffffffffffffffffffffffffffffffn).toString(),
            (borrowAmount >> 128n).toString(),
            borrowAssetId,
            toHex(proof_a),
            toHex(proof_b),
            toHex(proof_c),
          ],
        };

        const result = await sendAsync([call]);
        const txHash = result.transaction_hash;

        // Mark collateral note as locked
        NoteStore.markNoteSpent(toHex(nullifier_hash));

        return { txHash, positionId: 0 };
      } finally {
        setLoading(false);
      }
    },
    [account, sendAsync]
  );

  const repayPosition = useCallback(
    async (positionId: number, repayNoteCommitment: string): Promise<string> => {
      if (!account) throw new Error("Wallet not connected");

      setLoading(true);
      setError(null);
      try {
        const notes = NoteStore.getAllNotes();
        const repayNote = notes.find((n) => n.commitment === repayNoteCommitment);
        if (!repayNote) throw new Error("Repay note not found");

        const secret = fromHex(repayNote.secret);
        const { proof_a, proof_b, proof_c, nullifier_hash } = generateSpendProof(
          fromHex(repayNoteCommitment),
          secret
        );

        const call = {
          contractAddress: CONTRACT_ADDRESSES.PRIVATE_LEND,
          entrypoint: "repay_position",
          calldata: [
            positionId.toString(),
            repayNoteCommitment,
            toHex(nullifier_hash),
            toHex(proof_a),
            toHex(proof_b),
            toHex(proof_c),
          ],
        };
        const result = await sendAsync([call]);
        NoteStore.markNoteSpent(toHex(nullifier_hash));
        return result.transaction_hash;
      } finally {
        setLoading(false);
      }
    },
    [account, sendAsync]
  );

  const getAccruedInterest = useCallback(
    async (positionId: number): Promise<bigint> => {
      if (!lendContract) return 0n;
      try {
        const interest = await lendContract.accrue_interest(positionId);
        return BigInt(interest.toString());
      } catch {
        return 0n;
      }
    },
    [lendContract]
  );

  const liquidatePosition = useCallback(
    async (positionId: number): Promise<string> => {
      if (!account) throw new Error("Wallet not connected");

      const call = {
        contractAddress: CONTRACT_ADDRESSES.PRIVATE_LEND,
        entrypoint: "liquidate",
        calldata: [positionId.toString()],
      };
      const result = await sendAsync([call]);
      return result.transaction_hash;
    },
    [account, sendAsync]
  );

  const getPositionCount = useCallback(async (): Promise<number> => {
    if (!lendContract) return 0;
    try {
      const count = await lendContract.get_position_count();
      return Number(count);
    } catch {
      return 0;
    }
  }, [lendContract]);

  return {
    openPosition,
    repayPosition,
    getAccruedInterest,
    liquidatePosition,
    getPositionCount,
    loading,
    error,
  };
}
