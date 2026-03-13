import React, { useState, useEffect } from "react";
import { Repeat, AlertTriangle, Shield, ChevronDown } from "lucide-react";
import { useShieldedSwap } from "../hooks/useShieldedSwap";
import { NoteStore } from "../utils/noteStore";
import { ASSET_IDS } from "../constants";
import type { SwapQuote } from "../types";

const SLIPPAGE_OPTIONS = [0.1, 0.5, 1.0];

export default function PrivateSwap() {
  const { getQuote, shieldedSwap, loading, error } = useShieldedSwap();
  const [inputAsset, setInputAsset] = useState<"SBTC" | "USDC">("SBTC");
  const [outputAsset, setOutputAsset] = useState<"SBTC" | "USDC">("USDC");
  const [inputAmount, setInputAmount] = useState<string>("");
  const [slippage, setSlippage] = useState<number>(0.5);
  const [quote, setQuote] = useState<SwapQuote | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [txHash, setTxHash] = useState<string>("");
  const [selectedNote, setSelectedNote] = useState<string>("");

  const assetIds: Record<"SBTC" | "USDC", string> = {
    SBTC: ASSET_IDS.SBTC,
    USDC: ASSET_IDS.USDC,
  };

  const unspentNotes = NoteStore.getUnspentNotes(assetIds[inputAsset]);

  // Fetch quote when input changes
  useEffect(() => {
    if (!inputAmount || Number(inputAmount) <= 0) {
      setQuote(null);
      return;
    }
    const timeoutId = setTimeout(async () => {
      setQuoteLoading(true);
      try {
        const decimals = inputAsset === "SBTC" ? 8 : 6;
        const amountBigint = BigInt(Math.floor(parseFloat(inputAmount) * 10 ** decimals));
        const q = await getQuote(amountBigint, inputAsset === "SBTC");
        setQuote(q);
      } catch {
        setQuote(null);
      } finally {
        setQuoteLoading(false);
      }
    }, 500);
    return () => clearTimeout(timeoutId);
  }, [inputAmount, inputAsset, getQuote]);

  const swapAssets = () => {
    const tmp = inputAsset;
    setInputAsset(outputAsset);
    setOutputAsset(tmp as "SBTC" | "USDC");
    setInputAmount("");
    setQuote(null);
  };

  const handleSwap = async () => {
    if (!selectedNote || !inputAmount || !quote) return;
    try {
      const decimals = inputAsset === "SBTC" ? 8 : 6;
      const amountBigint = BigInt(Math.floor(parseFloat(inputAmount) * 10 ** decimals));
      const minOutput = (quote.amount_out * BigInt(Math.floor((1 - slippage / 100) * 10000))) / 10000n;
      const hash = await shieldedSwap(
        selectedNote,
        amountBigint,
        assetIds[inputAsset],
        assetIds[outputAsset],
        minOutput
      );
      setTxHash(hash);
    } catch (e) {
      console.error(e);
    }
  };

  const formatAmount = (n: bigint, decimals: number) => {
    const divisor = BigInt(10 ** decimals);
    const whole = n / divisor;
    const frac = (n % divisor).toString().padStart(decimals, "0").slice(0, 6);
    return `${whole}.${frac}`;
  };

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Repeat className="w-6 h-6 text-purple-400" />
        <h1 className="text-2xl font-bold text-white">Private Swap</h1>
        <span className="ml-auto text-xs bg-green-900/30 text-green-300 px-2 py-1 rounded-full border border-green-800/30">
          🔒 No on-chain trace
        </span>
      </div>

      {txHash && (
        <div className="bg-green-900/20 border border-green-800/30 rounded-xl p-4">
          <div className="text-green-400 font-medium mb-1">✅ Swap Executed</div>
          <div className="text-xs text-gray-400 font-mono break-all">{txHash}</div>
        </div>
      )}

      <div className="bg-[#1a1a2e] rounded-2xl border border-gray-700 p-5 space-y-4">
        {/* Input note selector */}
        <div>
          <label className="block text-xs text-gray-500 mb-2">From (Shielded Note)</label>
          <select
            value={selectedNote}
            onChange={(e) => setSelectedNote(e.target.value)}
            className="w-full bg-black/30 border border-gray-700 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-purple-500"
          >
            <option value="">Select a shielded note...</option>
            {unspentNotes.map((n) => (
              <option key={n.commitment} value={n.commitment}>
                {n.commitment.slice(0, 10)}... — {n.amount} units
              </option>
            ))}
          </select>
        </div>

        {/* Input amount + asset */}
        <div>
          <label className="block text-xs text-gray-500 mb-2">You pay</label>
          <div className="flex gap-3">
            <input
              type="number"
              value={inputAmount}
              onChange={(e) => setInputAmount(e.target.value)}
              placeholder="0.00"
              className="flex-1 bg-black/30 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-600 focus:outline-none focus:border-purple-500"
            />
            <div className="flex items-center gap-2 bg-black/30 border border-gray-700 rounded-xl px-4 py-3">
              <span className="text-white font-medium">{inputAsset}</span>
            </div>
          </div>
        </div>

        {/* Swap direction */}
        <div className="flex justify-center">
          <button
            onClick={swapAssets}
            className="p-2 rounded-full bg-gray-800 hover:bg-gray-700 text-purple-400 transition-colors"
          >
            <Repeat className="w-4 h-4" />
          </button>
        </div>

        {/* Output */}
        <div>
          <label className="block text-xs text-gray-500 mb-2">You receive (estimated)</label>
          <div className="flex gap-3">
            <div className="flex-1 bg-black/30 border border-gray-700 rounded-xl px-4 py-3 text-white">
              {quoteLoading ? (
                <span className="text-gray-500 text-sm">Calculating...</span>
              ) : quote ? (
                <span>{formatAmount(quote.amount_out, outputAsset === "SBTC" ? 8 : 6)}</span>
              ) : (
                <span className="text-gray-600">—</span>
              )}
            </div>
            <div className="flex items-center gap-2 bg-black/30 border border-gray-700 rounded-xl px-4 py-3">
              <span className="text-white font-medium">{outputAsset}</span>
            </div>
          </div>
        </div>

        {/* Quote details */}
        {quote && (
          <div className="bg-black/20 rounded-xl p-3 space-y-1 text-xs">
            <div className="flex justify-between text-gray-400">
              <span>Fee</span>
              <span>{quote.fee_bps / 100}%</span>
            </div>
            <div className="flex justify-between text-gray-400">
              <span>Price impact</span>
              <span className={quote.price_impact_bps > 100 ? "text-red-400" : "text-gray-300"}>
                {(quote.price_impact_bps / 100).toFixed(2)}%
              </span>
            </div>
            {quote.price_impact_bps > 100 && (
              <div className="flex items-center gap-1 text-yellow-400 mt-1">
                <AlertTriangle className="w-3 h-3" />
                <span>High price impact warning</span>
              </div>
            )}
          </div>
        )}

        {/* Slippage */}
        <div>
          <label className="block text-xs text-gray-500 mb-2">Slippage Tolerance</label>
          <div className="flex gap-2">
            {SLIPPAGE_OPTIONS.map((s) => (
              <button
                key={s}
                onClick={() => setSlippage(s)}
                className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                  slippage === s
                    ? "bg-purple-600/20 border-purple-500 text-purple-300"
                    : "border-gray-700 text-gray-400 hover:border-gray-500"
                }`}
              >
                {s}%
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="text-red-400 text-sm bg-red-900/20 rounded-lg p-3">{error}</div>
        )}

        <button
          onClick={handleSwap}
          disabled={loading || !selectedNote || !inputAmount || !quote}
          className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium transition-colors flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              Swapping...
            </>
          ) : (
            <>
              <Shield className="w-4 h-4" />
              Swap Privately
            </>
          )}
        </button>
      </div>

      {/* Privacy note */}
      <div className="bg-gray-900/40 border border-gray-800 rounded-xl p-3 text-xs text-gray-500 text-center">
        🔒 Swap executed using shielded notes. Only ZK commitment hashes appear on-chain.
      </div>
    </div>
  );
}
