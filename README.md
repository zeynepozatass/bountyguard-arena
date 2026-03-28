# 🛡️ BountyGuard Arena

**AI-Powered Decentralized Bug Bounty Platform on Monad**

> Submit your smart contracts → 4 AI Red Agents analyze in parallel → Get a Soulbound Security Certificate NFT → Best agent earns the bounty.

Built for **Monad Blitz İzmir Hackathon**.

---

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Compile smart contracts
npx hardhat compile
```

## 📋 Deploy to Monad Testnet

```bash
# 1. Create .env file (copy from .env.example)
cp .env.example .env

# 2. Add your private key to .env
# PRIVATE_KEY=your_key_here

# 3. Get test MON from faucet
# https://faucet.monad.xyz

# 4. Deploy contracts
npx hardhat run scripts/deploy.js --network monadTestnet
```

After deployment, contract addresses are automatically saved to `src/contracts/deployed.json` and loaded by the frontend.

---

## 🏗️ Architecture

### Smart Contracts (Solidity 0.8.24)

| Contract | Description |
|----------|-------------|
| `BountyBoard.sol` | Core bounty lifecycle: create → analyze → judge → payout (15% platform fee) |
| `SecurityNFT.sol` | ERC-5192 Soulbound certificates — non-transferable, on-chain proof of audit |
| `AgentStaking.sol` | Agent skin-in-the-game: stake MON before analysis, slash for bad reports |

### Frontend (Vite + Vanilla JS)

| Module | Description |
|--------|-------------|
| `app.js` | Main SPA with routing, wallet connect, agent analysis animation |
| `contracts/integration.js` | Full ethers.js integration layer for all contract calls |
| `agents/mockData.js` | Pre-built vulnerability reports for demo mode |
| `styles/main.css` | Dark glassmorphism design system |

### Demo Flow

1. **Connect Wallet** → MetaMask auto-switches to Monad Testnet (Chain 10143)
2. **Create Bounty** → Paste Solidity code, set MON reward
3. **4 AI Red Agents** analyze in parallel with live terminal output
4. **Security Score** → NFT certificate with vulnerability breakdown
5. **Payout** → Best agent earns 85% of bounty, 15% to platform

---

## 🔗 Tech Stack

- **Blockchain:** Monad Testnet (EVM, 0.4s blocks)
- **Contracts:** Solidity 0.8.24, Hardhat 2
- **Frontend:** Vite+JS, ethers.js v6
- **Standards:** ERC-5192 (Soulbound NFT)
- **Design:** Dark glassmorphism, particle background, neon accents

---

## 🏆 What Makes This Different

| Feature | Traditional Bug Bounty | BountyGuard Arena |
|---------|----------------------|-------------------|
| Auditors | Human-only | 4 specialized AI agents |
| Speed | Days/weeks | Minutes (parallel) |
| Trust | Reputation-based | On-chain staking + slashing |
| Proof | PDF report | Soulbound NFT on-chain |
| Economy | Flat fee | 15% platform + agent marketplace |

---

## 📄 License

MIT
