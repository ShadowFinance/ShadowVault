import React, { useState } from "react";
import { X, Shield, AlertTriangle } from "lucide-react";
import { useNotePool } from "../hooks/useNotePool";
import { CONTRACT_ADDRESSES, ASSET_IDS } from "../constants";

interface Props {
  onClose: () => void;
  onSuccess?: (txHash: string) => void;
}

const ASSETS = [
  { id: ASSET_IDS.SBTC, symbol: "sBTC", token: CONTRACT_ADDRESSES.SBTC_TOKEN, decimals: 8 },
  { id: ASSET_IDS.USDC, symbol: "USDC", token: CONTRACT_ADDRESSES.USDC_TOKEN, decimals: 6 },
];

export default function DepositModal({ onClose, onSuccess }: Props) {
  const { deposit } = useNotePool();
  const [selectedAsset, setSelectedAsset] = useState(ASSETS[0]);
  const [amount, setAmount] = useState("");
  const [step, setStep] = useState<"input" | "confirm" | "loading" | "done">("input");
  const [txHash, setTxHash] = useState<string>("");
  const [error, setError] = useState<string>("");

  const amountBigint = (): bigint => {
    if (!amount) return 0n;
    const [whole, frac = ""] = amount.split(".");
    const fracPadded = frac.padEnd(selectedAsset.decimals, "0").slice(0, selectedAsset.decimals);
    return BigInt(whole) * BigInt(10 ** selectedAsset.decimals) + BigInt(fracPadded || "0");
  };

  const handleConfirm = async () => {
    setStep("loading");
    setError("");
    try {
      const hash = await deposit(amountBigint(), selectedAsset.id, selectedAsset.token);
      setTxHash(hash);
      setStep("done");
      onSuccess?.(hash);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Transaction failed");
      setStep("confirm");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[#1a1a2e] rounded-2xl border border-gray-700 w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-700">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-purple-400" />
            <h2 className="text-lg font-semibold text-white">Deposit to Shield</h2>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {step === "done" ? (
            <div className="text-center py-4">
              <div className="text-4xl mb-3">✅</div>
              <div className="text-white font-semibold mb-2">Deposit Successful</div>
              <div className="text-xs text-gray-400 font-mono break-all">{txHash}</div>
            </div>
          ) : step === "loading" ? (
            <div className="text-center py-8">
              <div className="w-12 h-12 border-4 border-purple-400 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <div className="text-gray-300">Generating ZK commitment...</div>
            </div>
          ) : step === "confirm" ? (
            <div className="space-y-4">
              <div className="bg-black/30 rounded-xl p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Asset</span>
                  <span className="text-white">{selectedAsset.symbol}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-400">Amount</span>
                  <span className="text-white">{amount}</span>
                </div>
              </div>
              <div className="bg-yellow-900/20 border border-yellow-800/30 rounded-xl p-3 flex gap-2">
                <AlertTriangle className="w-4 h-4 text-yellow-400 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-yellow-300">
                  Save your note secret securely. You need it to withdraw or transfer.
                  ShadowVault cannot recover lost notes.
                </p>
              </div>
              {error && (
                <div className="text-red-400 text-sm bg-red-900/20 rounded-lg p-3">{error}</div>
              )}
              <div className="flex gap-3">
                <button
                  onClick={() => setStep("input")}
                  className="flex-1 py-3 rounded-xl border border-gray-600 text-gray-300 hover:bg-gray-700 transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={handleConfirm}
                  className="flex-1 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-medium transition-colors"
                >
                  Confirm Deposit
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Asset selector */}
              <div>
                <label className="block text-sm text-gray-400 mb-2">Asset</label>
                <div className="flex gap-2">
                  {ASSETS.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => setSelectedAsset(a)}
                      className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors border ${
                        selectedAsset.id === a.id
                          ? "bg-purple-600/20 border-purple-500 text-purple-300"
                          : "border-gray-700 text-gray-400 hover:border-gray-500"
                      }`}
                    >
                      {a.symbol}
                    </button>
                  ))}
                </div>
              </div>

              {/* Amount */}
              <div>
                <label className="block text-sm text-gray-400 mb-2">Amount</label>
                <div className="relative">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-black/30 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-purple-500 pr-16"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 text-sm">
                    {selectedAsset.symbol}
                  </span>
                </div>
              </div>

              <button
                onClick={() => setStep("confirm")}
                disabled={!amount || Number(amount) <= 0}
                className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition-colors"
              >
                Review Deposit
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
