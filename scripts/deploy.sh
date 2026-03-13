#!/bin/bash
set -e

echo "🔧 ShadowVault Deployment Script"
echo "=================================="

# Check dependencies
command -v scarb >/dev/null 2>&1 || { echo "❌ scarb not found. Install from https://docs.swmansion.com/scarb/"; exit 1; }
command -v node >/dev/null 2>&1 || { echo "❌ node not found. Install Node.js 20+"; exit 1; }

# Check env vars
if [ -z "$DEPLOYER_PRIVATE_KEY" ] || [ -z "$DEPLOYER_ADDRESS" ]; then
    echo "❌ Set DEPLOYER_PRIVATE_KEY and DEPLOYER_ADDRESS environment variables"
    exit 1
fi

echo ""
echo "📦 Step 1: Build Cairo contracts"
scarb build

echo ""
echo "🧪 Step 2: Run tests"
snforge test || { echo "⚠️  Some tests failed, continuing..."; }

echo ""
echo "🚀 Step 3: Deploy contracts to Starknet Sepolia"
cd scripts
npm install --silent 2>/dev/null || true
npx ts-node deploy_contracts.ts

echo ""
echo "🎨 Step 4: Build frontend"
cd ../frontend
npm install --silent
npm run build

echo ""
echo "✅ Deployment complete!"
echo "   Frontend build: frontend/dist/"
echo "   Contract addresses updated in: frontend/src/constants.ts"
