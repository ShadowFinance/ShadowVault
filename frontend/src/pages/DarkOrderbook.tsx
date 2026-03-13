import React, { useState } from "react";
import { BookOpen, X } from "lucide-react";
import { useDarkOrderbook } from "../hooks/useDarkOrderbook";
import { NoteStore } from "../utils/noteStore";

export default function DarkOrderbook() {
  const { placeOrder, cancelOrder, revealAndMatch, loading, error } = useDarkOrderbook();

  // Order form
  const [noteCommitment, setNoteCommitment] = useState<string>("");
  const [side, setSide] = useState<0 | 1>(0);
  const [size, setSize] = useState<string>("");
  const [price, setPrice] = useState<string>("");
  const [orderTxHash, setOrderTxHash] = useState<string>("");
  const [placedOrderId, setPlacedOrderId] = useState<number | null>(null);

  // Cancel form
  const [cancelOrderId, setCancelOrderId] = useState<string>("");
  const [cancelTxHash, setCancelTxHash] = useState<string>("");

  // Match form
  const [buyOrderId, setBuyOrderId] = useState<string>("");
  const [sellOrderId, setSellOrderId] = useState<string>("");
  const [matchTxHash, setMatchTxHash] = useState<string>("");

  const unspentNotes = NoteStore.getUnspentNotes();

  const handlePlaceOrder = async () => {
    if (!noteCommitment || !size || !price) return;
    try {
      const { txHash, orderId } = await placeOrder(
        noteCommitment,
        side,
        BigInt(Math.floor(parseFloat(size) * 1e8)),
        BigInt(Math.floor(parseFloat(price) * 1e8))
      );
      setOrderTxHash(txHash);
      setPlacedOrderId(orderId);
    } catch (e) {
      console.error(e);
    }
  };

  const handleCancel = async () => {
    if (!cancelOrderId) return;
    try {
      const hash = await cancelOrder(parseInt(cancelOrderId));
      setCancelTxHash(hash);
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <BookOpen className="w-6 h-6 text-cyan-400" />
        <h1 className="text-2xl font-bold text-white">Dark Orderbook</h1>
        <span className="ml-auto text-xs bg-cyan-900/30 text-cyan-300 px-2 py-1 rounded-full border border-cyan-800/30">
          🔒 Private CLOB
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Place Order */}
        <div className="bg-[#1a1a2e] rounded-xl border border-gray-700 p-5 space-y-4">
          <h2 className="text-lg font-semibold text-white">Place Private Order</h2>

          <div>
            <label className="block text-xs text-gray-400 mb-1">Funding Note</label>
            <select
              value={noteCommitment}
              onChange={(e) => setNoteCommitment(e.target.value)}
              className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-cyan-500"
            >
              <option value="">Select note...</option>
              {unspentNotes.map((n) => (
                <option key={n.commitment} value={n.commitment}>
                  {n.commitment.slice(0, 14)}...
                </option>
              ))}
            </select>
          </div>

          {/* Buy/Sell toggle */}
          <div>
            <label className="block text-xs text-gray-400 mb-1">Side</label>
            <div className="flex gap-2">
              <button
                onClick={() => setSide(0)}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors border ${
                  side === 0
                    ? "bg-green-600/20 border-green-500 text-green-300"
                    : "border-gray-700 text-gray-400 hover:border-gray-500"
                }`}
              >
                Buy
              </button>
              <button
                onClick={() => setSide(1)}
                className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors border ${
                  side === 1
                    ? "bg-red-600/20 border-red-500 text-red-300"
                    : "border-gray-700 text-gray-400 hover:border-gray-500"
                }`}
              >
                Sell
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Size (sBTC)</label>
              <input
                type="number"
                value={size}
                onChange={(e) => setSize(e.target.value)}
                placeholder="0.001"
                className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-cyan-500"
              />
              <div className="text-xs text-gray-600 mt-1">Committed, not revealed</div>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Price (USDC)</label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="50000"
                className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-cyan-500"
              />
              <div className="text-xs text-gray-600 mt-1">Hidden from others</div>
            </div>
          </div>

          {orderTxHash && (
            <div className="text-green-400 text-xs bg-green-900/20 rounded-lg p-2">
              ✅ Order placed: {orderTxHash.slice(0, 20)}...
            </div>
          )}

          {error && (
            <div className="text-red-400 text-xs bg-red-900/20 rounded-lg p-2">{error}</div>
          )}

          <button
            onClick={handlePlaceOrder}
            disabled={loading || !noteCommitment || !size || !price}
            className="w-full py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
          >
            {loading ? "Placing..." : `Place ${side === 0 ? "Buy" : "Sell"} Order`}
          </button>
        </div>

        {/* My Orders / Cancel */}
        <div className="space-y-4">
          <div className="bg-[#1a1a2e] rounded-xl border border-gray-700 p-5 space-y-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <X className="w-5 h-5 text-red-400" />
              Cancel Order
            </h2>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Order ID</label>
              <input
                type="number"
                value={cancelOrderId}
                onChange={(e) => setCancelOrderId(e.target.value)}
                className="w-full bg-black/30 border border-gray-700 rounded-xl px-3 py-2 text-white text-sm focus:outline-none focus:border-red-500"
                placeholder="0"
              />
            </div>
            {cancelTxHash && (
              <div className="text-green-400 text-xs">✅ Cancelled: {cancelTxHash.slice(0, 18)}...</div>
            )}
            <button
              onClick={handleCancel}
              disabled={loading || !cancelOrderId}
              className="w-full py-2 rounded-xl bg-red-600/20 hover:bg-red-600/40 border border-red-700/50 disabled:opacity-50 text-red-300 text-sm font-medium transition-colors"
            >
              Cancel Order
            </button>
          </div>

          {/* Market depth visualization */}
          <div className="bg-[#1a1a2e] rounded-xl border border-gray-700 p-4">
            <h3 className="text-sm font-semibold text-white mb-3">Order Book Depth</h3>
            <div className="text-xs text-gray-500 text-center py-4">
              <div className="mb-2">🔒 Order sizes and prices are private</div>
              <div className="grid grid-cols-2 gap-4 text-gray-600">
                <div>
                  <div className="text-green-600 font-medium mb-1">Bids exist</div>
                  <div className="space-y-1">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-2 bg-green-900/30 rounded-full" style={{ width: `${70 - i * 15}%` }} />
                    ))}
                  </div>
                </div>
                <div>
                  <div className="text-red-600 font-medium mb-1">Asks exist</div>
                  <div className="space-y-1">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="h-2 bg-red-900/30 rounded-full" style={{ width: `${60 - i * 12}%` }} />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent matches feed */}
      <div className="bg-[#1a1a2e] rounded-xl border border-gray-700 p-4">
        <h3 className="text-sm font-semibold text-white mb-3">Recent Matches</h3>
        <div className="text-xs text-gray-500 text-center py-3">
          🔒 Match hashes only — no amounts or participants revealed
        </div>
        <div className="space-y-1 font-mono text-xs text-gray-600">
          <div className="flex justify-between py-1 border-b border-gray-800">
            <span>0x4a3b...f2e1</span>
            <span className="text-purple-400">matched</span>
          </div>
          <div className="flex justify-between py-1 border-b border-gray-800">
            <span>0x9c12...8da4</span>
            <span className="text-purple-400">matched</span>
          </div>
          <div className="flex justify-between py-1">
            <span>0x3f8e...1bc7</span>
            <span className="text-purple-400">matched</span>
          </div>
        </div>
      </div>
    </div>
  );
}
