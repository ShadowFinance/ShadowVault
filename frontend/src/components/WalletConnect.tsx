import React, { useState } from "react";
import { useAccount, useConnect, useDisconnect } from "@starknet-react/core";
import { Wallet, LogOut } from "lucide-react";
import { useStarknetkitConnectModal } from "starknetkit";

export default function WalletConnect() {
  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();
  const { starknetkitConnectModal } = useStarknetkitConnectModal({
    connectors: [],
  });

  const handleConnect = async () => {
    await starknetkitConnectModal();
  };

  const truncate = (addr: string) =>
    `${addr.slice(0, 6)}...${addr.slice(-4)}`;

  if (!isConnected || !address) {
    return (
      <button
        onClick={handleConnect}
        className="flex items-center gap-2 bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors"
      >
        <Wallet className="w-4 h-4" />
        Connect Wallet
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-2 bg-gray-800 rounded-lg px-3 py-2">
        <div className="w-2 h-2 rounded-full bg-green-400" />
        <span className="text-sm text-gray-200 font-mono">{truncate(address)}</span>
      </div>
      <button
        onClick={() => disconnect()}
        className="p-2 text-gray-400 hover:text-red-400 hover:bg-red-900/20 rounded-lg transition-colors"
        title="Disconnect"
      >
        <LogOut className="w-4 h-4" />
      </button>
    </div>
  );
}
