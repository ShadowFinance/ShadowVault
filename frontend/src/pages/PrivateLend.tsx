import React, { useState } from "react";
import { Landmark, AlertTriangle, TrendingDown } from "lucide-react";
import { usePrivateLend } from "../hooks/usePrivateLend";
import { NoteStore } from "../utils/noteStore";
import { ASSET_IDS } from "../constants";

type Tab = "borrow" | "positions";

export default function PrivateLend() {
  const { openPosition, repayPosition, getAccruedInterest, liquidatePosition, loading, error } =
    usePrivateLend();
  const [tab, setTab] = useState<Tab>("borrow");

  // Borrow form
  const [collateralNote, setCollateralNote] = useState<string>("");
  const [collateralAmount, setCollateralAmount] = useState<string>("");
  const [borrowAmount, setBorrowAmount] = useState<string>("");
  const [borrowAsset, setBorrowAsset] = useState<"SBTC" | "USDC">("USDC");
  const [openTxHash, setOpenTxHash] = useState<string>("");

  // Repay form
  const [repayPositionId, setRepayPositionId] = useState<string>("");
  const [repayNote, setRepayNote] = useState<string>("");
  const [repayTxHash, setRepayTxHash] = useState<string>("");

  const unspentNotes = NoteStore.getUnspentNotes();
  const assetIds: Record<"SBTC" | "USDC", string> = { SBTC: ASSET_IDS.SBTC, USDC: ASSET_IDS.USDC };

  // LTV Calculator
  const ltv =
    collateralAmount && borrowAmount
      ? ((parseFloat(borrowAmount) / parseFloat(collateralAmount)) * 100).toFixed(1)
      : null;
  const ltvRisk = ltv
    ? parseFloat(ltv) > 80
      ? "red"
      : parseFloat(ltv) > 60
      ? "yellow"
      : "green"
    : null;

  const handleOpen = async () => {
    if (!collateralNote || !collateralAmount || !borrowAmount) return;
    try {
      const { txHash } = await openPosition(
        collateralNote,
        BigInt(Math.floor(parseFloat(collateralAmount) * 1e8)),
        BigInt(Math.floor(parseFloat(borrowAmount) * (borrowAsset === "USDC" ? 1e6 : 1e8))),
        assetIds[borrowAsset]
      );
      setOpenTxHash(txHash);
    } catch (e) {
      console.error(e);
    }
  };

  const handleRepay = async () => {
    if (!repayPositionId || !repayNote) return;
    try {
      const hash = await repayPosition(parseInt(repayPositionId), repayNote);
      setRepayTxHash(hash);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Landmark className="w-6 h-6 text-orange-400" />
        <h1 className="text-2xl font-bold text-white">Private Lending</h1>
        <span className="ml-auto text-xs bg-orange-900/30 text-orange-300 px-2 py-1 rounded-full border border-orange-800/30">
          🔒 Shielded Collateral
        </span>
      </div>

      <div className="flex gap-2 bg-[#1a1a2e] rounded-xl p-1 border border-gray-800">
        {(["borrow", "positions"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors capitalize ${
              tab === t
                ? "bg-orange-600/20 text-orange-300 border border-orange-800/40"
                : "text-gray-400 hover:text-gray-200"
            }`}
          >
            {t === "borrow" ? "Borrow" : "My Positions"}
          </button>
        ))}
      </div>

      {tab === "borrow" ? (
        <div className="bg-[#1a1a2e] rounded-xl border border-gray-700 p-5 space-y-5">
          <h2 className="text-lg font-semibold text-white">Open Private Position</h2>

          <div>
            <label className="block text-xs text-gray-400 mb-1">Collateral Note</label>
            <select
              value={collateralNote}
              onChange={(e) => setCollateralNote(e.target.value)}
              className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
            >
              <option value="">Select collateral note...</option>
              {unspentNotes.map((n) => (
                <option key={n.commitment} value={n.commitment}>
                  {n.commitment.slice(0, 14)}... — {n.amount} units
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Collateral Amount (sBTC)</label>
              <input
                type="number"
                value={collateralAmount}
                onChange={(e) => setCollateralAmount(e.target.value)}
                className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
                placeholder="0.1"
              />
              <div className="text-xs text-gray-600 mt-1">Hidden via ZK proof</div>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">
                Borrow Amount ({borrowAsset})
              </label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={borrowAmount}
                  onChange={(e) => setBorrowAmount(e.target.value)}
                  className="flex-1 bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
                  placeholder="1000"
                />
                <select
                  value={borrowAsset}
                  onChange={(e) => setBorrowAsset(e.target.value as "SBTC" | "USDC")}
                  className="bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none"
                >
                  <option value="USDC">USDC</option>
                  <option value="SBTC">sBTC</option>
                </select>
              </div>
            </div>
          </div>

          {/* LTV Calculator */}
          {ltv && (
            <div className={`rounded-xl p-4 border ${
              ltvRisk === "red"
                ? "bg-red-900/20 border-red-800/30"
                : ltvRisk === "yellow"
                ? "bg-yellow-900/20 border-yellow-800/30"
                : "bg-green-900/20 border-green-800/30"
            }`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-gray-300">LTV Ratio</span>
                <span className={`text-lg font-bold ${
                  ltvRisk === "red" ? "text-red-400" : ltvRisk === "yellow" ? "text-yellow-400" : "text-green-400"
                }`}>
                  {ltv}%
                </span>
              </div>
              <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    ltvRisk === "red" ? "bg-red-500" : ltvRisk === "yellow" ? "bg-yellow-500" : "bg-green-500"
                  }`}
                  style={{ width: `${Math.min(parseFloat(ltv), 100)}%` }}
                />
              </div>
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>Safe (&lt;60%)</span>
                <span>Warning (&lt;80%)</span>
                <span>Danger (&gt;80%)</span>
              </div>
              {ltvRisk === "red" && (
                <div className="flex items-center gap-1 text-red-400 text-xs mt-2">
                  <AlertTriangle className="w-3 h-3" />
                  <span>High liquidation risk! Reduce borrow amount.</span>
                </div>
              )}
            </div>
          )}

          <div className="bg-black/20 rounded-xl p-3 text-xs text-gray-500 space-y-1">
            <div className="flex justify-between">
              <span>Min Collateral Ratio</span>
              <span className="text-gray-300">150%</span>
            </div>
            <div className="flex justify-between">
              <span>Interest Rate</span>
              <span className="text-gray-300">5% APR</span>
            </div>
            <div className="flex justify-between">
              <span>Liquidation Threshold</span>
              <span className="text-gray-300">120%</span>
            </div>
          </div>

          {error && (
            <div className="text-red-400 text-sm bg-red-900/20 rounded-lg p-3">{error}</div>
          )}
          {openTxHash && (
            <div className="text-green-400 text-sm bg-green-900/20 rounded-lg p-3">
              ✅ Position opened: {openTxHash.slice(0, 20)}...
            </div>
          )}

          <button
            onClick={handleOpen}
            disabled={loading || !collateralNote || !borrowAmount || !collateralAmount}
            className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-medium transition-colors"
          >
            {loading ? "Opening..." : "Open Private Position"}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-[#1a1a2e] rounded-xl border border-gray-700 p-5 space-y-4">
            <h2 className="text-lg font-semibold text-white">Repay Position</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Position ID</label>
                <input
                  type="number"
                  value={repayPositionId}
                  onChange={(e) => setRepayPositionId(e.target.value)}
                  className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Repay Note</label>
                <select
                  value={repayNote}
                  onChange={(e) => setRepayNote(e.target.value)}
                  className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500"
                >
                  <option value="">Select repay note...</option>
                  {unspentNotes.map((n) => (
                    <option key={n.commitment} value={n.commitment}>
                      {n.commitment.slice(0, 14)}...
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {repayTxHash && (
              <div className="text-green-400 text-xs">✅ Repaid: {repayTxHash.slice(0, 20)}...</div>
            )}
            <button
              onClick={handleRepay}
              disabled={loading || !repayPositionId || !repayNote}
              className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
            >
              {loading ? "Repaying..." : "Repay Position"}
            </button>
          </div>

          <div className="bg-gray-900/40 border border-gray-800 rounded-xl p-4 text-center text-gray-500 text-sm">
            <TrendingDown className="w-6 h-6 mx-auto mb-2 opacity-30" />
            Position data stored locally. Connect to fetch on-chain state.
          </div>
        </div>
      )}
    </div>
  );
}
