#!/usr/bin/env ts-node
/**
 * ShadowVault Contract Deployment Script
 * Usage: DEPLOYER_PRIVATE_KEY=0x... DEPLOYER_ADDRESS=0x... npx ts-node deploy_contracts.ts
 */

import { RpcProvider, Account, json, Contract, stark } from "starknet";
import fs from "fs";
import path from "path";

const RPC_URL = "https://starknet-sepolia.public.blastapi.io/rpc/v0_7";

async function deploy() {
  const privateKey = process.env.DEPLOYER_PRIVATE_KEY;
  const accountAddress = process.env.DEPLOYER_ADDRESS;

  if (!privateKey || !accountAddress) {
    throw new Error("DEPLOYER_PRIVATE_KEY and DEPLOYER_ADDRESS must be set");
  }

  const provider = new RpcProvider({ nodeUrl: RPC_URL });
  const account = new Account(provider, accountAddress, privateKey);

  console.log("🚀 ShadowVault Contract Deployment");
  console.log("Network:", RPC_URL);
  console.log("Deployer:", accountAddress);
  console.log("");

  const contractsDir = path.join(__dirname, "../contracts/target/dev");

  // Helper to load Sierra + CASM
  function loadContract(name: string) {
    const sierraPath = path.join(contractsDir, `shadowvault_${name}.contract_class.json`);
    const casmPath = path.join(contractsDir, `shadowvault_${name}.compiled_contract_class.json`);
    return {
      sierra: json.parse(fs.readFileSync(sierraPath, "utf-8")),
      casm: json.parse(fs.readFileSync(casmPath, "utf-8")),
    };
  }

  // Helper to declare + deploy
  async function declareAndDeploy(
    name: string,
    constructorArgs: string[]
  ): Promise<string> {
    console.log(`📦 Declaring ${name}...`);
    const { sierra, casm } = loadContract(name);

    const declareResult = await account.declare({ contract: sierra, casm });
    await provider.waitForTransaction(declareResult.transaction_hash);
    const classHash = declareResult.class_hash;
    console.log(`  Class hash: ${classHash}`);

    console.log(`🚀 Deploying ${name}...`);
    const deployResult = await account.deployContract({
      classHash,
      constructorCalldata: constructorArgs,
      salt: stark.randomAddress(),
    });
    await provider.waitForTransaction(deployResult.transaction_hash);
    const contractAddress = deployResult.contract_address;
    console.log(`  ✅ Deployed at: ${contractAddress}`);
    return contractAddress;
  }

  const addresses: Record<string, string> = {};

  // 1. Deploy NotePool
  addresses.NOTE_POOL = await declareAndDeploy("NotePool", [accountAddress]);

  // 2. Deploy ShieldedSwap
  // asset_a = 'SBTC', asset_b = 'USDC', fee_bps = 30
  const SBTC_FELT = "0x5342544300000000000000000000000000000000000000000000000000000000";
  const USDC_FELT = "0x5553444300000000000000000000000000000000000000000000000000000000";
  addresses.SHIELDED_SWAP = await declareAndDeploy("ShieldedSwap", [
    addresses.NOTE_POOL,
    SBTC_FELT,
    USDC_FELT,
    "30", // fee_bps
    "0x0", // token_a placeholder
    "0x0", // token_b placeholder
  ]);

  // 3. Deploy SealedAuction
  addresses.SEALED_AUCTION = await declareAndDeploy("SealedAuction", [addresses.NOTE_POOL]);

  // 4. Deploy PrivateLend
  addresses.PRIVATE_LEND = await declareAndDeploy("PrivateLend", [
    addresses.NOTE_POOL,
    "0x0", // oracle placeholder
    accountAddress,
  ]);

  // 5. Deploy DarkOrderbook (min_order_size = 1000 satoshis)
  addresses.DARK_ORDERBOOK = await declareAndDeploy("DarkOrderbook", [
    addresses.NOTE_POOL,
    "1000", // min_order_size u256: low (1000 satoshis)
    "0",    // min_order_size u256: high (0)
  ]);

  console.log("\n✅ All contracts deployed!");
  console.log("\nAddresses:");
  Object.entries(addresses).forEach(([k, v]) => console.log(`  ${k}: ${v}`));

  // Update frontend/src/constants.ts with deployed addresses
  const constantsPath = path.join(__dirname, "../frontend/src/constants.ts");
  let constantsContent = fs.readFileSync(constantsPath, "utf-8");

  const replacements: Record<string, string> = {
    NOTE_POOL: addresses.NOTE_POOL,
    SHIELDED_SWAP: addresses.SHIELDED_SWAP,
    SEALED_AUCTION: addresses.SEALED_AUCTION,
    PRIVATE_LEND: addresses.PRIVATE_LEND,
    DARK_ORDERBOOK: addresses.DARK_ORDERBOOK,
  };

  for (const [key, addr] of Object.entries(replacements)) {
    const pattern = new RegExp(`(${key}:\\s*")[^"]+(")`);
    constantsContent = constantsContent.replace(pattern, `$1${addr}$2`);
  }

  fs.writeFileSync(constantsPath, constantsContent);
  console.log("\n📝 Updated frontend/src/constants.ts with deployed addresses");
}

deploy().catch((e) => {
  console.error("Deployment failed:", e);
  process.exit(1);
});
