import React, { useState } from "react";
import { Shield, TrendingUp, ArrowDownToLine, ArrowUpFromLine, ArrowRightLeft } from "lucide-react";
import ShieldedBalance from "../components/ShieldedBalance";
import DepositModal from "../components/DepositModal";
import WithdrawModal from "../components/WithdrawModal";
import PrivateTransferModal from "../components/PrivateTransferModal";
import TransactionHistory from "../components/TransactionHistory";
import { ASSET_IDS } from "../constants";
import type { TransactionRecord } from "../types";

export default function Dashboard() {
  const [showDeposit, setShowDeposit] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [showTransfer, setShowTransfer] = useState(false);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);

  const addTx = (type: TransactionRecord["type"], txHash: string) => {
    setTransactions((prev) => [
      { type, txHash, timestamp: Date.now(), assetId: ASSET_IDS.SBTC, status: "confirmed" },
      ...prev.slice(0, 19),
    ]);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Shield className="w-8 h-8 text-purple-400" />
        <div>
          <h1 className="text-2xl font-bold text-white">Shielded Wallet</h1>
          <p className="text-gray-400 text-sm">Your private Bitcoin balances</p>
        </div>
        <span className="ml-auto bg-purple-900/30 text-purple-300 text-xs px-3 py-1 rounded-full border border-purple-800/40">
          🛡 Shielded
        </span>
      </div>

      {/* Balance cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <ShieldedBalance assetId={ASSET_IDS.SBTC} symbol="sBTC" decimals={8} />
        <ShieldedBalance assetId={ASSET_IDS.USDC} symbol="USDC" decimals={6} />
      </div>

      {/* Action buttons */}
      <div className="grid grid-cols-3 gap-3">
        <button
          onClick={() => setShowDeposit(true)}
          className="flex flex-col items-center gap-2 bg-[#1a1a2e] hover:bg-[#222240] border border-gray-700 hover:border-purple-600 rounded-xl p-4 transition-colors"
        >
          <div className="w-10 h-10 rounded-full bg-purple-900/40 flex items-center justify-center">
            <ArrowDownToLine className="w-5 h-5 text-purple-400" />
          </div>
          <span className="text-sm font-medium text-gray-300">Deposit</span>
          <span className="text-xs text-gray-500">Shield assets</span>
        </button>

        <button
          onClick={() => setShowWithdraw(true)}
          className="flex flex-col items-center gap-2 bg-[#1a1a2e] hover:bg-[#222240] border border-gray-700 hover:border-green-600 rounded-xl p-4 transition-colors"
        >
          <div className="w-10 h-10 rounded-full bg-green-900/40 flex items-center justify-center">
            <ArrowUpFromLine className="w-5 h-5 text-green-400" />
          </div>
          <span className="text-sm font-medium text-gray-300">Withdraw</span>
          <span className="text-xs text-gray-500">Unshield assets</span>
        </button>

        <button
          onClick={() => setShowTransfer(true)}
          className="flex flex-col items-center gap-2 bg-[#1a1a2e] hover:bg-[#222240] border border-gray-700 hover:border-blue-600 rounded-xl p-4 transition-colors"
        >
          <div className="w-10 h-10 rounded-full bg-blue-900/40 flex items-center justify-center">
            <ArrowRightLeft className="w-5 h-5 text-blue-400" />
          </div>
          <span className="text-sm font-medium text-gray-300">Transfer</span>
          <span className="text-xs text-gray-500">Private send</span>
        </button>
      </div>

      {/* Privacy feature highlight */}
      <div className="bg-gradient-to-r from-purple-900/20 to-blue-900/20 border border-purple-800/30 rounded-xl p-4">
        <div className="flex items-start gap-3">
          <TrendingUp className="w-5 h-5 text-purple-400 flex-shrink-0 mt-0.5" />
          <div>
            <div className="text-sm font-semibold text-purple-300 mb-1">
              Zero-Knowledge Privacy Guarantees
            </div>
            <div className="text-xs text-gray-400 space-y-1">
              <p>• No on-chain link between deposits and withdrawals</p>
              <p>• Amount shielded — only you know your balance</p>
              <p>• Nullifier scheme prevents double-spending</p>
              <p>• All 5 protocol modules share one unified note pool</p>
            </div>
          </div>
        </div>
      </div>

      {/* Transaction History */}
      <div>
        <h2 className="text-lg font-semibold text-white mb-3">Recent Transactions</h2>
        <div className="bg-[#1a1a2e] rounded-xl border border-gray-800 p-4">
          <TransactionHistory transactions={transactions} />
        </div>
      </div>

      {/* Modals */}
      {showDeposit && (
        <DepositModal
          onClose={() => setShowDeposit(false)}
          onSuccess={(hash) => {
            setShowDeposit(false);
            addTx("deposit", hash);
          }}
        />
      )}
      {showWithdraw && (
        <WithdrawModal
          onClose={() => setShowWithdraw(false)}
          onSuccess={(hash) => {
            setShowWithdraw(false);
            addTx("withdraw", hash);
          }}
        />
      )}
      {showTransfer && (
        <PrivateTransferModal
          onClose={() => setShowTransfer(false)}
          onSuccess={(hash) => {
            setShowTransfer(false);
            addTx("transfer", hash);
          }}
        />
      )}
    </div>
  );
}
