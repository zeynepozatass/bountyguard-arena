/**
 * BountyGuard Arena — Contract Integration Layer
 * All blockchain interactions via ethers.js
 */

import { ethers } from 'ethers';
import { CONTRACTS, NETWORKS } from './config.js';

// ========================
// ABIs — Extracted from Hardhat artifacts
// Only the functions we call from frontend
// ========================

const BOUNTY_BOARD_ABI = [
  // Read functions
  "function bountyCount() view returns (uint256)",
  "function bounties(uint256) view returns (uint256 id, address creator, string contractCode, string targetChain, uint256 reward, uint256 deadline, uint8 status, uint256 createdAt, uint256 winnerAgentId, uint256 winnerScore, string securityGrade)",
  "function getBounty(uint256 _bountyId) view returns (tuple(uint256 id, address creator, string contractCode, string targetChain, uint256 reward, uint256 deadline, uint8 status, uint256 createdAt, uint256 winnerAgentId, uint256 winnerScore, string securityGrade))",
  "function getReport(uint256 _bountyId, uint256 _agentId) view returns (tuple(uint256 agentId, string ipfsCID, uint256 score, uint256 timestamp, bool exists))",
  "function getBountyAgents(uint256 _bountyId) view returns (uint256[])",
  "function platformFeeBps() view returns (uint256)",
  "function owner() view returns (address)",

  // Write functions
  "function createBounty(string _contractCode, string _targetChain, uint256 _deadline) payable",
  "function submitReport(uint256 _bountyId, uint256 _agentId, string _ipfsCID)",
  "function judgeBounty(uint256 _bountyId, uint256[] _agentIds, uint256[] _scores, string _securityGrade)",
  "function payBounty(uint256 _bountyId, address _winnerAddress)",
  "function cancelBounty(uint256 _bountyId)",

  // Events
  "event BountyCreated(uint256 indexed bountyId, address indexed creator, uint256 reward, string targetChain, uint256 deadline)",
  "event ReportSubmitted(uint256 indexed bountyId, uint256 indexed agentId, string ipfsCID)",
  "event BountyJudged(uint256 indexed bountyId, uint256 winnerAgentId, uint256 winnerScore, string securityGrade)",
  "event RewardPaid(uint256 indexed bountyId, uint256 indexed agentId, uint256 agentReward, uint256 platformFee)",
];

const SECURITY_NFT_ABI = [
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address _owner) view returns (uint256)",
  "function ownerOf(uint256 tokenId) view returns (address)",
  "function locked(uint256 tokenId) view returns (bool)",
  "function getCertificate(uint256 tokenId) view returns (tuple(uint256 bountyId, uint256 score, string grade, string reportCID, uint256 mintedAt, address project))",
  "function getOwnerTokens(address _owner) view returns (uint256[])",
  "function mint(address _to, uint256 _bountyId, uint256 _score, string _grade, string _reportCID) returns (uint256)",
  "event CertificateMinted(uint256 indexed tokenId, address indexed project, uint256 bountyId, uint256 score, string grade)",
  "event Locked(uint256 tokenId)",
];

const AGENT_STAKING_ABI = [
  "function minimumStake() view returns (uint256)",
  "function reputation(address) view returns (uint256)",
  "function totalEarnings(address) view returns (uint256)",
  "function auditCount(address) view returns (uint256)",
  "function getAgentStats(address _agent) view returns (uint256 rep, uint256 earnings, uint256 audits)",
  "function getStake(address _agent, uint256 _bountyId) view returns (tuple(uint256 amount, uint256 bountyId, bool active, bool slashed))",
  "function stake(uint256 _bountyId) payable",
  "function returnStake(address _agent, uint256 _bountyId, uint256 _score)",
  "function slashStake(address _agent, uint256 _bountyId)",
  "event Staked(address indexed agent, uint256 indexed bountyId, uint256 amount)",
  "event Slashed(address indexed agent, uint256 indexed bountyId, uint256 slashedAmount)",
  "event ReputationUpdated(address indexed agent, uint256 newReputation)",
];

// ========================
// CONNECTION STATE
// ========================
let provider = null;
let signer = null;
let bountyBoard = null;
let securityNFT = null;
let agentStaking = null;
let isConnected = false;

// ========================
// INITIALIZATION
// ========================

/**
 * Initialize ethers provider and connect to contracts
 * @returns {Object} { provider, signer, account, chainId }
 */
export async function initContracts() {
  if (!window.ethereum) {
    throw new Error('MetaMask not found. Please install MetaMask.');
  }

  provider = new ethers.BrowserProvider(window.ethereum);
  signer = await provider.getSigner();
  const account = await signer.getAddress();
  const network = await provider.getNetwork();
  const chainId = Number(network.chainId);

  // Connect to contracts if addresses are set
  if (CONTRACTS.BountyBoard.address) {
    bountyBoard = new ethers.Contract(CONTRACTS.BountyBoard.address, BOUNTY_BOARD_ABI, signer);
  }
  if (CONTRACTS.SecurityNFT.address) {
    securityNFT = new ethers.Contract(CONTRACTS.SecurityNFT.address, SECURITY_NFT_ABI, signer);
  }
  if (CONTRACTS.AgentStaking.address) {
    agentStaking = new ethers.Contract(CONTRACTS.AgentStaking.address, AGENT_STAKING_ABI, signer);
  }

  isConnected = true;

  return { provider, signer, account, chainId };
}

/**
 * Set contract addresses (after deployment)
 */
export function setContractAddresses(bountyBoardAddr, securityNFTAddr, agentStakingAddr) {
  CONTRACTS.BountyBoard.address = bountyBoardAddr;
  CONTRACTS.SecurityNFT.address = securityNFTAddr;
  CONTRACTS.AgentStaking.address = agentStakingAddr;
}

// ========================
// BOUNTY BOARD FUNCTIONS
// ========================

/**
 * Create a bounty — sends MON as reward
 * @param {string} contractCode - Solidity source code
 * @param {string} targetChain - "monad", "ethereum", etc.
 * @param {number} deadlineHours - Hours until deadline
 * @param {string} rewardMON - Reward amount in MON (e.g., "2.0")
 */
export async function createBounty(contractCode, targetChain, deadlineHours, rewardMON) {
  if (!bountyBoard) throw new Error('BountyBoard contract not connected');

  const deadline = Math.floor(Date.now() / 1000) + (deadlineHours * 3600);
  const value = ethers.parseEther(rewardMON);

  const tx = await bountyBoard.createBounty(contractCode, targetChain, deadline, { value });
  const receipt = await tx.wait();

  // Parse BountyCreated event
  const event = receipt.logs
    .map(log => {
      try { return bountyBoard.interface.parseLog(log); } catch { return null; }
    })
    .find(e => e && e.name === 'BountyCreated');

  return {
    txHash: receipt.hash,
    bountyId: event ? Number(event.args.bountyId) : null,
    reward: rewardMON,
  };
}

/**
 * Get bounty details
 */
export async function getBounty(bountyId) {
  if (!bountyBoard) throw new Error('BountyBoard contract not connected');
  const bounty = await bountyBoard.getBounty(bountyId);
  return {
    id: Number(bounty.id),
    creator: bounty.creator,
    contractCode: bounty.contractCode,
    targetChain: bounty.targetChain,
    reward: ethers.formatEther(bounty.reward),
    deadline: Number(bounty.deadline),
    status: Number(bounty.status),
    createdAt: Number(bounty.createdAt),
    winnerAgentId: Number(bounty.winnerAgentId),
    winnerScore: Number(bounty.winnerScore),
    securityGrade: bounty.securityGrade,
  };
}

/**
 * Get total bounty count
 */
export async function getBountyCount() {
  if (!bountyBoard) throw new Error('BountyBoard contract not connected');
  const count = await bountyBoard.bountyCount();
  return Number(count);
}

/**
 * Submit analysis report for a bounty
 */
export async function submitReport(bountyId, agentId, ipfsCID) {
  if (!bountyBoard) throw new Error('BountyBoard contract not connected');
  const tx = await bountyBoard.submitReport(bountyId, agentId, ipfsCID);
  return tx.wait();
}

/**
 * Judge a bounty (owner only)
 */
export async function judgeBounty(bountyId, agentIds, scores, grade) {
  if (!bountyBoard) throw new Error('BountyBoard contract not connected');
  const tx = await bountyBoard.judgeBounty(bountyId, agentIds, scores, grade);
  return tx.wait();
}

/**
 * Pay bounty reward (owner only)
 */
export async function payBounty(bountyId, winnerAddress) {
  if (!bountyBoard) throw new Error('BountyBoard contract not connected');
  const tx = await bountyBoard.payBounty(bountyId, winnerAddress);
  return tx.wait();
}

/**
 * Cancel a bounty (creator only, if still Open)
 */
export async function cancelBounty(bountyId) {
  if (!bountyBoard) throw new Error('BountyBoard contract not connected');
  const tx = await bountyBoard.cancelBounty(bountyId);
  return tx.wait();
}

// ========================
// SECURITY NFT FUNCTIONS
// ========================

/**
 * Get all certificates owned by an address
 */
export async function getOwnerCertificates(ownerAddress) {
  if (!securityNFT) throw new Error('SecurityNFT contract not connected');

  const tokenIds = await securityNFT.getOwnerTokens(ownerAddress);
  const certificates = [];

  for (const tokenId of tokenIds) {
    const cert = await securityNFT.getCertificate(tokenId);
    certificates.push({
      tokenId: Number(tokenId),
      bountyId: Number(cert.bountyId),
      score: Number(cert.score),
      grade: cert.grade,
      reportCID: cert.reportCID,
      mintedAt: Number(cert.mintedAt),
      project: cert.project,
    });
  }

  return certificates;
}

/**
 * Get total NFT supply
 */
export async function getNFTSupply() {
  if (!securityNFT) throw new Error('SecurityNFT contract not connected');
  return Number(await securityNFT.totalSupply());
}

/**
 * Check if a token is soulbound (always true)
 */
export async function isTokenLocked(tokenId) {
  if (!securityNFT) throw new Error('SecurityNFT contract not connected');
  return await securityNFT.locked(tokenId);
}

// ========================
// AGENT STAKING FUNCTIONS
// ========================

/**
 * Stake MON for a bounty analysis
 */
export async function stakeForBounty(bountyId, stakeMON) {
  if (!agentStaking) throw new Error('AgentStaking contract not connected');
  const value = ethers.parseEther(stakeMON);
  const tx = await agentStaking.stake(bountyId, { value });
  return tx.wait();
}

/**
 * Get agent statistics
 */
export async function getAgentStats(agentAddress) {
  if (!agentStaking) throw new Error('AgentStaking contract not connected');
  const [rep, earnings, audits] = await agentStaking.getAgentStats(agentAddress);
  return {
    reputation: Number(rep),
    totalEarnings: ethers.formatEther(earnings),
    auditCount: Number(audits),
  };
}

/**
 * Get minimum stake amount
 */
export async function getMinimumStake() {
  if (!agentStaking) throw new Error('AgentStaking contract not connected');
  const min = await agentStaking.minimumStake();
  return ethers.formatEther(min);
}

// ========================
// EVENT LISTENERS
// ========================

/**
 * Listen for new bounties in real-time
 */
export function onBountyCreated(callback) {
  if (!bountyBoard) return;
  bountyBoard.on('BountyCreated', (bountyId, creator, reward, targetChain, deadline) => {
    callback({
      bountyId: Number(bountyId),
      creator,
      reward: ethers.formatEther(reward),
      targetChain,
      deadline: Number(deadline),
    });
  });
}

/**
 * Listen for report submissions
 */
export function onReportSubmitted(callback) {
  if (!bountyBoard) return;
  bountyBoard.on('ReportSubmitted', (bountyId, agentId, ipfsCID) => {
    callback({
      bountyId: Number(bountyId),
      agentId: Number(agentId),
      ipfsCID,
    });
  });
}

/**
 * Listen for NFT mints
 */
export function onCertificateMinted(callback) {
  if (!securityNFT) return;
  securityNFT.on('CertificateMinted', (tokenId, project, bountyId, score, grade) => {
    callback({
      tokenId: Number(tokenId),
      project,
      bountyId: Number(bountyId),
      score: Number(score),
      grade,
    });
  });
}

// ========================
// HELPERS
// ========================

/**
 * Get MON balance of an address
 */
export async function getBalance(address) {
  if (!provider) throw new Error('Provider not initialized');
  const balance = await provider.getBalance(address);
  return ethers.formatEther(balance);
}

/**
 * Format address to short form
 */
export function shortAddress(addr) {
  if (!addr) return '';
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

/**
 * Get status text from enum value
 */
export function getStatusText(statusNum) {
  const statuses = ['Open', 'Analyzing', 'Judged', 'Paid', 'Cancelled'];
  return statuses[statusNum] || 'Unknown';
}

/**
 * Check if contracts are deployed and connected
 */
export function isDeployed() {
  return !!(CONTRACTS.BountyBoard.address && CONTRACTS.SecurityNFT.address && CONTRACTS.AgentStaking.address);
}
