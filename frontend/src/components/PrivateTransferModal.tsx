import React, { useState } from "react";
import { X, ArrowRightLeft } from "lucide-react";
import { useNotePool } from "../hooks/useNotePool";
import { NoteStore } from "../utils/noteStore";

interface Props {
  onClose: () => void;
  onSuccess?: (txHash: string) => void;
}

export default function PrivateTransferModal({ onClose, onSuccess }: Props) {
  const { privateTransfer } = useNotePool();
  const [selectedNote, setSelectedNote] = useState<string>("");
  const [recipientPubkey, setRecipientPubkey] = useState<string>("");
  const [amount, setAmount] = useState<string>("");
  const [step, setStep] = useState<"input" | "loading" | "done">("input");
  const [txHash, setTxHash] = useState<string>("");
  const [error, setError] = useState<string>("");

  const unspentNotes = NoteStore.getUnspentNotes();

  const handleTransfer = async () => {
    if (!selectedNote || !recipientPubkey || !amount) return;
    setStep("loading");
    setError("");
    try {
      const amountBigint = BigInt(amount) * BigInt(10 ** 8);
      const hash = await privateTransfer(selectedNote, BigInt(recipientPubkey), amountBigint);
      setTxHash(hash);
      setStep("done");
      onSuccess?.(hash);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Transfer failed");
      setStep("input");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[#1a1a2e] rounded-2xl border border-gray-700 w-full max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-700">
          <div className="flex items-center gap-2">
            <ArrowRightLeft className="w-5 h-5 text-blue-400" />
            <h2 className="text-lg font-semibold text-white">Private Transfer</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {step === "done" ? (
            <div className="text-center py-4">
              <div className="text-4xl mb-3">🔒</div>
              <div className="text-white font-semibold mb-2">Transfer Complete</div>
              <div className="text-xs text-gray-400">No on-chain trace of sender, receiver, or amount</div>
              <div className="text-xs text-gray-500 font-mono mt-2 break-all">{txHash}</div>
            </div>
          ) : step === "loading" ? (
            <div className="text-center py-8">
              <div className="w-12 h-12 border-4 border-blue-400 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <div className="text-gray-300">Generating ZK transfer proof...</div>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-sm text-gray-400 mb-2">Source Note</label>
                <select
                  value={selectedNote}
                  onChange={(e) => setSelectedNote(e.target.value)}
                  className="w-full bg-black/30 border border-gray-700 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="">Select a note...</option>
                  {unspentNotes.map((n) => (
                    <option key={n.commitment} value={n.commitment}>
                      {n.commitment.slice(0, 10)}... — {(BigInt(n.amount) / BigInt(10 ** 8)).toString()} sBTC
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-2">Recipient Public Key</label>
                <input
                  type="text"
                  value={recipientPubkey}
                  onChange={(e) => setRecipientPubkey(e.target.value)}
                  placeholder="0x..."
                  className="w-full bg-black/30 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-blue-500 font-mono text-sm"
                />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-2">Amount (sBTC)</label>
                <input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.0"
                  min="0"
                  step="0.00000001"
                  className="w-full bg-black/30 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-blue-500"
                />
              </div>

              {error && (
                <div className="text-red-400 text-sm bg-red-900/20 rounded-lg p-3">{error}</div>
              )}

              <div className="bg-blue-900/20 border border-blue-800/30 rounded-xl p-3 text-xs text-blue-300">
                🔒 This transfer is fully private. No on-chain trace of sender, amount, or recipient.
              </div>

              <button
                onClick={handleTransfer}
                disabled={!selectedNote || !recipientPubkey || !amount}
                className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition-colors"
              >
                Send Privately
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
