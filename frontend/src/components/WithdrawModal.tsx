import React, { useState } from "react";
import { X, ArrowDownToLine } from "lucide-react";
import { useNotePool } from "../hooks/useNotePool";
import { NoteStore } from "../utils/noteStore";
import { useAccount } from "@starknet-react/core";

interface Props {
  onClose: () => void;
  onSuccess?: (txHash: string) => void;
}

export default function WithdrawModal({ onClose, onSuccess }: Props) {
  const { withdraw } = useNotePool();
  const { address } = useAccount();
  const [selectedNote, setSelectedNote] = useState<string>("");
  const [recipient, setRecipient] = useState<string>(address ?? "");
  const [step, setStep] = useState<"input" | "loading" | "done">("input");
  const [txHash, setTxHash] = useState<string>("");
  const [error, setError] = useState<string>("");

  const unspentNotes = NoteStore.getUnspentNotes();

  const handleWithdraw = async () => {
    if (!selectedNote || !recipient) return;
    setStep("loading");
    setError("");
    try {
      const hash = await withdraw(selectedNote, recipient);
      setTxHash(hash);
      setStep("done");
      onSuccess?.(hash);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Withdrawal failed");
      setStep("input");
    }
  };

  const formatAmount = (amount: string, decimals = 8) => {
    const n = BigInt(amount);
    const divisor = BigInt(10 ** decimals);
    return `${n / divisor}.${(n % divisor).toString().padStart(decimals, "0").slice(0, 6)}`;
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[#1a1a2e] rounded-2xl border border-gray-700 w-full max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-700">
          <div className="flex items-center gap-2">
            <ArrowDownToLine className="w-5 h-5 text-green-400" />
            <h2 className="text-lg font-semibold text-white">Withdraw from Shield</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {step === "done" ? (
            <div className="text-center py-4">
              <div className="text-4xl mb-3">✅</div>
              <div className="text-white font-semibold mb-2">Withdrawal Successful</div>
              <div className="text-xs text-gray-400 font-mono break-all">{txHash}</div>
            </div>
          ) : step === "loading" ? (
            <div className="text-center py-8">
              <div className="w-12 h-12 border-4 border-green-400 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <div className="text-gray-300">Generating ZK spend proof...</div>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-sm text-gray-400 mb-2">Select Note</label>
                {unspentNotes.length === 0 ? (
                  <div className="text-gray-500 text-sm">No unspent notes found</div>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {unspentNotes.map((note) => (
                      <button
                        key={note.commitment}
                        onClick={() => setSelectedNote(note.commitment)}
                        className={`w-full text-left p-3 rounded-xl border transition-colors ${
                          selectedNote === note.commitment
                            ? "border-green-500 bg-green-900/20"
                            : "border-gray-700 hover:border-gray-500"
                        }`}
                      >
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-mono text-gray-400">
                            {note.commitment.slice(0, 10)}...
                          </span>
                          <span className="text-sm text-white font-medium">
                            {formatAmount(note.amount)} {note.assetId.slice(0, 4)}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-2">Recipient Address</label>
                <input
                  type="text"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="0x..."
                  className="w-full bg-black/30 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-green-500 font-mono text-sm"
                />
              </div>

              {error && (
                <div className="text-red-400 text-sm bg-red-900/20 rounded-lg p-3">{error}</div>
              )}

              <button
                onClick={handleWithdraw}
                disabled={!selectedNote || !recipient}
                className="w-full py-3 rounded-xl bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition-colors"
              >
                Withdraw
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
