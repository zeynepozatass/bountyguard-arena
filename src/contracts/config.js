/**
 * BountyGuard Arena — Contract Configuration
 * Deployed contract addresses and ABI references
 */

// ========================
// CONTRACT ADDRESSES
// Update these after deploying to Monad Testnet
// ========================
export const CONTRACTS = {
  BountyBoard: {
    address: null, // Set after deployment
    abi: null,     // Set at runtime
  },
  SecurityNFT: {
    address: null,
    abi: null,
  },
  AgentStaking: {
    address: null,
    abi: null,
  },
};

// ========================
// NETWORK CONFIG
// ========================
export const NETWORKS = {
  monadTestnet: {
    chainId: 10143,
    chainIdHex: '0x279F',
    name: 'Monad Testnet',
    rpcUrl: 'https://testnet-rpc.monad.xyz',
    explorer: 'https://testnet.monadvision.com',
    currency: { name: 'MON', symbol: 'MON', decimals: 18 },
  },
};

// ========================
// APP CONSTANTS
// ========================
export const PLATFORM_FEE_BPS = 1500; // 15%
export const MIN_STAKE = '0.1'; // 0.1 MON
export const AGENT_COUNT = 4;
