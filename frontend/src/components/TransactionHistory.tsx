import React from "react";
import { Clock, ArrowUpRight, ArrowDownLeft, RefreshCw, Shuffle } from "lucide-react";
import type { TransactionRecord } from "../types";

interface Props {
  transactions: TransactionRecord[];
}

const TX_ICONS: Record<TransactionRecord["type"], React.ReactNode> = {
  deposit: <ArrowDownLeft className="w-4 h-4 text-green-400" />,
  withdraw: <ArrowUpRight className="w-4 h-4 text-red-400" />,
  transfer: <Shuffle className="w-4 h-4 text-blue-400" />,
  swap: <RefreshCw className="w-4 h-4 text-purple-400" />,
  bid: <Clock className="w-4 h-4 text-yellow-400" />,
  borrow: <ArrowDownLeft className="w-4 h-4 text-orange-400" />,
  repay: <ArrowUpRight className="w-4 h-4 text-cyan-400" />,
  order: <Clock className="w-4 h-4 text-gray-400" />,
};

export default function TransactionHistory({ transactions }: Props) {
  if (transactions.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <Clock className="w-8 h-8 mx-auto mb-2 opacity-30" />
        <div className="text-sm">No transactions yet</div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {transactions.map((tx) => (
        <div
          key={tx.txHash}
          className="flex items-center gap-3 bg-black/20 rounded-xl p-3 hover:bg-black/30 transition-colors"
        >
          <div className="w-8 h-8 rounded-full bg-gray-800 flex items-center justify-center flex-shrink-0">
            {TX_ICONS[tx.type]}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-white capitalize">{tx.type}</span>
              <span
                className={`text-xs px-1.5 py-0.5 rounded-full ${
                  tx.status === "confirmed"
                    ? "bg-green-900/40 text-green-400"
                    : tx.status === "pending"
                    ? "bg-yellow-900/40 text-yellow-400"
                    : "bg-red-900/40 text-red-400"
                }`}
              >
                {tx.status}
              </span>
            </div>
            <div className="text-xs text-gray-500 font-mono truncate mt-0.5">
              {tx.txHash.slice(0, 18)}...
            </div>
          </div>
          <div className="text-right flex-shrink-0">
            {tx.amount && (
              <div className="text-sm text-gray-300">{tx.amount}</div>
            )}
            <div className="text-xs text-gray-600">
              {new Date(tx.timestamp).toLocaleDateString()}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
