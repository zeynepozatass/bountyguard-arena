/**
 * BountyGuard Arena — Deployment Script
 * Deploys all 3 contracts and connects them
 */

import pkg from "hardhat";
const { ethers } = pkg;
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const [deployer] = await ethers.getSigners();
  const balance = await ethers.provider.getBalance(deployer.address);

  console.log("═══════════════════════════════════════════");
  console.log("  🛡️  BountyGuard Arena — Deployment");
  console.log("═══════════════════════════════════════════");
  console.log(`  Deployer:  ${deployer.address}`);
  console.log(`  Balance:   ${ethers.formatEther(balance)} MON`);
  console.log("───────────────────────────────────────────");

  // 1. Deploy SecurityNFT
  console.log("\n📋 Deploying SecurityNFT...");
  const SecurityNFT = await ethers.getContractFactory("SecurityNFT");
  const securityNFT = await SecurityNFT.deploy();
  await securityNFT.waitForDeployment();
  const nftAddress = await securityNFT.getAddress();
  console.log(`   ✅ SecurityNFT:    ${nftAddress}`);

  // 2. Deploy BountyBoard (needs platformWallet + securityNFT address)
  console.log("\n📋 Deploying BountyBoard...");
  const BountyBoard = await ethers.getContractFactory("BountyBoard");
  const bountyBoard = await BountyBoard.deploy(deployer.address, nftAddress);
  await bountyBoard.waitForDeployment();
  const boardAddress = await bountyBoard.getAddress();
  console.log(`   ✅ BountyBoard:   ${boardAddress}`);

  // 3. Deploy AgentStaking
  console.log("\n📋 Deploying AgentStaking...");
  const AgentStaking = await ethers.getContractFactory("AgentStaking");
  const agentStaking = await AgentStaking.deploy();
  await agentStaking.waitForDeployment();
  const stakingAddress = await agentStaking.getAddress();
  console.log(`   ✅ AgentStaking:  ${stakingAddress}`);

  // 4. Connect contracts
  console.log("\n🔗 Connecting contracts...");

  // SecurityNFT needs to know BountyBoard
  await securityNFT.setBountyBoard(boardAddress);
  console.log("   ✅ SecurityNFT → BountyBoard connected");

  // AgentStaking needs to know BountyBoard
  await agentStaking.setBountyBoard(boardAddress);
  console.log("   ✅ AgentStaking → BountyBoard connected");

  // 5. Save deployed addresses for frontend
  const deploymentInfo = {
    network: "monadTestnet",
    chainId: 10143,
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
    contracts: {
      BountyBoard: boardAddress,
      SecurityNFT: nftAddress,
      AgentStaking: stakingAddress,
    },
  };

  // Write to /src/contracts/deployed.json
  const deployedPath = path.join(__dirname, "..", "src", "contracts", "deployed.json");
  fs.writeFileSync(deployedPath, JSON.stringify(deploymentInfo, null, 2));
  console.log(`\n📄 Deployment info saved to: src/contracts/deployed.json`);

  // Summary
  console.log("\n═══════════════════════════════════════════");
  console.log("  ✅ ALL CONTRACTS DEPLOYED SUCCESSFULLY");
  console.log("═══════════════════════════════════════════");
  console.log(`  BountyBoard:   ${boardAddress}`);
  console.log(`  SecurityNFT:   ${nftAddress}`);
  console.log(`  AgentStaking:  ${stakingAddress}`);
  console.log("═══════════════════════════════════════════");
  console.log("\n  Next: Run 'npm run dev' → Connect wallet → Create bounty!\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
