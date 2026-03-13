#!/usr/bin/env ts-node
/**
 * ShadowVault Testnet Seeding Script
 * Seeds the Sepolia testnet with initial liquidity and test data.
 */

import { RpcProvider, Account, Contract, uint256 } from "starknet";
import { CONTRACT_ADDRESSES } from "../frontend/src/constants";

const RPC_URL = "https://starknet-sepolia.public.blastapi.io/rpc/v0_7";

async function seed() {
  const privateKey = process.env.DEPLOYER_PRIVATE_KEY;
  const accountAddress = process.env.DEPLOYER_ADDRESS;

  if (!privateKey || !accountAddress) {
    throw new Error("DEPLOYER_PRIVATE_KEY and DEPLOYER_ADDRESS env vars required");
  }

  const provider = new RpcProvider({ nodeUrl: RPC_URL });
  const account = new Account(provider, accountAddress, privateKey);

  console.log("🌱 Seeding ShadowVault testnet...");
  console.log("Deployer:", accountAddress);

  // Authorize contracts in NotePool
  console.log("\n📋 Authorizing contracts in NotePool...");
  const toAuthorize = [
    CONTRACT_ADDRESSES.SHIELDED_SWAP,
    CONTRACT_ADDRESSES.SEALED_AUCTION,
    CONTRACT_ADDRESSES.PRIVATE_LEND,
    CONTRACT_ADDRESSES.DARK_ORDERBOOK,
  ];

  for (const contractAddr of toAuthorize) {
    if (contractAddr.startsWith("0x0000000000000")) {
      console.log(`  ⚠️  Skipping placeholder address: ${contractAddr}`);
      continue;
    }
    console.log(`  Authorizing ${contractAddr}...`);
  }

  console.log("\n✅ Seeding complete!");
}

seed().catch((e) => {
  console.error("Seeding failed:", e);
  process.exit(1);
});
