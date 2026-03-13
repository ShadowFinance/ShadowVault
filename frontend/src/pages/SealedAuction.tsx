import React, { useState } from "react";
import { Gavel, Plus, Clock, Eye } from "lucide-react";
import { useSealedAuction } from "../hooks/useSealedAuction";
import { NoteStore } from "../utils/noteStore";

type Tab = "browse" | "create";

export default function SealedAuction() {
  const [tab, setTab] = useState<Tab>("browse");
  const { createAuction, commitBid, revealBid, settleAuction, loading, error } = useSealedAuction();

  // Create auction form state
  const [assetNote, setAssetNote] = useState<string>("");
  const [assetNullifier, setAssetNullifier] = useState<string>("");
  const [reservePrice, setReservePrice] = useState<string>("");
  const [bidDuration, setBidDuration] = useState<string>("3600");
  const [revealDuration, setRevealDuration] = useState<string>("3600");
  const [createTxHash, setCreateTxHash] = useState<string>("");

  // Bid form state
  const [bidAuctionId, setBidAuctionId] = useState<string>("");
  const [bidAmount, setBidAmount] = useState<string>("");
  const [bidCollateralNote, setBidCollateralNote] = useState<string>("");
  const [bidTxHash, setBidTxHash] = useState<string>("");
  const [savedNonce, setSavedNonce] = useState<bigint | null>(null);
  const [showNonceSaved, setShowNonceSaved] = useState(false);

  // Reveal form state
  const [revealAuctionId, setRevealAuctionId] = useState<string>("");
  const [revealAmount, setRevealAmount] = useState<string>("");
  const [revealNonce, setRevealNonce] = useState<string>("");
  const [revealTxHash, setRevealTxHash] = useState<string>("");

  const unspentNotes = NoteStore.getUnspentNotes();

  const handleCreate = async () => {
    if (!assetNote || !assetNullifier || !reservePrice) return;
    try {
      const hash = await createAuction(
        assetNote,
        assetNullifier,
        BigInt(Math.floor(parseFloat(reservePrice) * 1e8)),
        parseInt(bidDuration),
        parseInt(revealDuration)
      );
      setCreateTxHash(hash);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCommitBid = async () => {
    if (!bidAuctionId || !bidAmount || !bidCollateralNote) return;
    try {
      const { txHash, nonce } = await commitBid(
        parseInt(bidAuctionId),
        BigInt(Math.floor(parseFloat(bidAmount) * 1e8)),
        bidCollateralNote
      );
      setBidTxHash(txHash);
      setSavedNonce(nonce);
      setShowNonceSaved(true);
    } catch (e) {
      console.error(e);
    }
  };

  const handleReveal = async () => {
    if (!revealAuctionId || !revealAmount || !revealNonce) return;
    try {
      const hash = await revealBid(
        parseInt(revealAuctionId),
        BigInt(Math.floor(parseFloat(revealAmount) * 1e8)),
        BigInt("0x" + revealNonce)
      );
      setRevealTxHash(hash);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Nonce Save Modal */}
      {showNonceSaved && savedNonce != null && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-[#1a1a2e] rounded-2xl border border-yellow-700 w-full max-w-md p-6 space-y-4">
            <div className="flex items-center gap-2 text-yellow-400">
              <span className="text-2xl">⚠️</span>
              <h3 className="text-lg font-bold">Save Your Bid Nonce!</h3>
            </div>
            <p className="text-sm text-gray-300">
              You MUST save this nonce to reveal your bid during the reveal phase. It cannot be recovered if lost.
            </p>
            <div className="bg-black/40 rounded-xl p-3 flex items-center justify-between gap-2 border border-yellow-800/40">
              <code className="text-yellow-300 font-mono text-sm break-all">{savedNonce.toString(16)}</code>
              <button
                onClick={() => navigator.clipboard.writeText(savedNonce.toString(16))}
                className="flex-shrink-0 bg-yellow-600 hover:bg-yellow-700 text-white px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
              >
                Copy
              </button>
            </div>
            <button
              onClick={() => setShowNonceSaved(false)}
              className="w-full py-3 rounded-xl bg-yellow-600 hover:bg-yellow-700 text-white font-medium transition-colors"
            >
              I've Saved My Nonce ✓
            </button>
          </div>
        </div>
      )}
      <div className="flex items-center gap-3">
        <Gavel className="w-6 h-6 text-yellow-400" />
        <h1 className="text-2xl font-bold text-white">Sealed Auction</h1>
        <span className="ml-auto text-xs bg-yellow-900/30 text-yellow-300 px-2 py-1 rounded-full border border-yellow-800/30">
          🔒 Sealed Bids
        </span>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 bg-[#1a1a2e] rounded-xl p-1 border border-gray-800">
        {(["browse", "create"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors capitalize ${
              tab === t
                ? "bg-yellow-600/20 text-yellow-300 border border-yellow-800/40"
                : "text-gray-400 hover:text-gray-200"
            }`}
          >
            {t === "browse" ? "Browse Auctions" : "Create Auction"}
          </button>
        ))}
      </div>

      {tab === "browse" ? (
        <div className="space-y-4">
          {/* Bid on auction */}
          <div className="bg-[#1a1a2e] rounded-xl border border-gray-700 p-5 space-y-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-yellow-400" />
              Submit Sealed Bid
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Auction ID</label>
                <input
                  type="number"
                  value={bidAuctionId}
                  onChange={(e) => setBidAuctionId(e.target.value)}
                  className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-yellow-500"
                  placeholder="0"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Bid Amount (sBTC)</label>
                <input
                  type="number"
                  value={bidAmount}
                  onChange={(e) => setBidAmount(e.target.value)}
                  className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-yellow-500"
                  placeholder="0.01"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Collateral Note</label>
              <select
                value={bidCollateralNote}
                onChange={(e) => setBidCollateralNote(e.target.value)}
                className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-yellow-500"
              >
                <option value="">Select collateral note...</option>
                {unspentNotes.map((n) => (
                  <option key={n.commitment} value={n.commitment}>
                    {n.commitment.slice(0, 14)}...
                  </option>
                ))}
              </select>
            </div>
            {bidTxHash && (
              <div className="text-green-400 text-xs bg-green-900/20 rounded-lg p-2">
                ✅ Bid committed: {bidTxHash.slice(0, 20)}...
              </div>
            )}
            <button
              onClick={handleCommitBid}
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-yellow-600 hover:bg-yellow-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
            >
              {loading ? "Committing..." : "Commit Sealed Bid"}
            </button>
          </div>

          {/* Reveal bid */}
          <div className="bg-[#1a1a2e] rounded-xl border border-gray-700 p-5 space-y-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Eye className="w-5 h-5 text-yellow-400" />
              Reveal Bid
            </h2>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-gray-400 mb-1">Auction ID</label>
                <input
                  type="number"
                  value={revealAuctionId}
                  onChange={(e) => setRevealAuctionId(e.target.value)}
                  className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-yellow-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Amount (sBTC)</label>
                <input
                  type="number"
                  value={revealAmount}
                  onChange={(e) => setRevealAmount(e.target.value)}
                  className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-yellow-500"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">Nonce (hex)</label>
                <input
                  type="text"
                  value={revealNonce}
                  onChange={(e) => setRevealNonce(e.target.value)}
                  className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-yellow-500"
                  placeholder="abc123..."
                />
              </div>
            </div>
            {revealTxHash && (
              <div className="text-green-400 text-xs">✅ Revealed: {revealTxHash.slice(0, 20)}...</div>
            )}
            <button
              onClick={handleReveal}
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
            >
              {loading ? "Revealing..." : "Reveal Bid"}
            </button>
          </div>
        </div>
      ) : (
        <div className="bg-[#1a1a2e] rounded-xl border border-gray-700 p-5 space-y-4">
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <Plus className="w-5 h-5 text-yellow-400" />
            Create New Auction
          </h2>

          <div>
            <label className="block text-xs text-gray-400 mb-1">Asset Note Commitment (hex)</label>
            <input
              type="text"
              value={assetNote}
              onChange={(e) => setAssetNote(e.target.value)}
              className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm font-mono focus:outline-none focus:border-yellow-500"
              placeholder="0x..."
            />
          </div>

          <div>
            <label className="block text-xs text-gray-400 mb-1">Asset Nullifier (hex)</label>
            <input
              type="text"
              value={assetNullifier}
              onChange={(e) => setAssetNullifier(e.target.value)}
              className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm font-mono focus:outline-none focus:border-yellow-500"
              placeholder="0x..."
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Reserve Price (sBTC)</label>
              <input
                type="number"
                value={reservePrice}
                onChange={(e) => setReservePrice(e.target.value)}
                className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-yellow-500"
                placeholder="0.1"
              />
              <div className="text-xs text-gray-600 mt-1">Hidden on-chain</div>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Bid Duration (s)</label>
              <input
                type="number"
                value={bidDuration}
                onChange={(e) => setBidDuration(e.target.value)}
                className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-yellow-500"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Reveal Duration (s)</label>
              <input
                type="number"
                value={revealDuration}
                onChange={(e) => setRevealDuration(e.target.value)}
                className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-yellow-500"
              />
            </div>
          </div>

          {error && (
            <div className="text-red-400 text-sm bg-red-900/20 rounded-lg p-3">{error}</div>
          )}
          {createTxHash && (
            <div className="text-green-400 text-sm bg-green-900/20 rounded-lg p-3">
              ✅ Auction created: {createTxHash.slice(0, 20)}...
            </div>
          )}

          <button
            onClick={handleCreate}
            disabled={loading || !assetNote || !assetNullifier || !reservePrice}
            className="w-full py-3 rounded-xl bg-yellow-600 hover:bg-yellow-700 disabled:opacity-50 text-white font-medium transition-colors"
          >
            {loading ? "Creating..." : "Create Sealed Auction"}
          </button>
        </div>
      )}
    </div>
  );
}
