import React, { useEffect, useState } from "react";
import { Shield, RefreshCw } from "lucide-react";
import { NoteStore } from "../utils/noteStore";

interface Props {
  assetId: string;
  symbol: string;
  decimals: number;
}

function formatBalance(raw: bigint, decimals: number): string {
  if (raw === 0n) return "0.000000";
  const divisor = BigInt(10 ** decimals);
  const whole = raw / divisor;
  const frac = raw % divisor;
  const fracStr = frac.toString().padStart(decimals, "0").slice(0, 6);
  return `${whole}.${fracStr}`;
}

export default function ShieldedBalance({ assetId, symbol, decimals }: Props) {
  const [balance, setBalance] = useState<bigint>(0n);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = () => {
    setRefreshing(true);
    const b = NoteStore.getTotalBalance(assetId);
    setBalance(b);
    setTimeout(() => setRefreshing(false), 600);
  };

  useEffect(() => {
    refresh();
    // Refresh every 30 seconds
    const interval = setInterval(refresh, 30_000);
    return () => clearInterval(interval);
  }, [assetId]);

  return (
    <div className="bg-[#1a1a2e] rounded-xl p-4 border border-gray-800">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-purple-400" />
          <span className="text-xs text-purple-300 font-medium">🛡 Shielded</span>
        </div>
        <button
          onClick={refresh}
          className="text-gray-500 hover:text-gray-300 transition-colors"
          title="Refresh balance"
        >
          <RefreshCw className={`w-3 h-3 ${refreshing ? "animate-spin" : ""}`} />
        </button>
      </div>
      <div className="text-2xl font-bold text-white font-mono">
        {formatBalance(balance, decimals)}
      </div>
      <div className="text-sm text-gray-400 mt-1">{symbol}</div>
    </div>
  );
}
