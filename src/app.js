/**
 * BountyGuard Arena — Main Application
 * Adversarial Agent Arena: Red Phase + Blue Phase
 */

import { AGENT_POOL, selectAgents, getAgentById } from './agents/agentPool.js';
import { analyzeWithAgent, challengeFinding, checkAIHealth } from './agents/aiEngine.js';
import { LEADERBOARD_DATA, SAMPLE_CONTRACT } from './agents/mockData.js';
import * as contracts from './contracts/integration.js';

// ============ STATE ============
const state = {
  connected: false,
  account: null,
  chainId: null,
  currentPage: 'dashboard',
  selectedChain: 'monad',
  agentCount: 4,
  selectedAgents: [],
  bounties: [],
  analysisRunning: false,
  aiAvailable: false,
  contractsDeployed: false,
  // Analysis results
  redPhaseResults: {},   // agentId -> { findings, score }
  bluePhaseResults: [],  // challenge events
  agentScores: {},       // agentId -> final score
  useTopAgents: false,   // whether to auto-select top 5
};

// ============ MONAD CONFIG ============
const MONAD_TESTNET = {
  chainId: '0x279F',
  chainName: 'Monad Testnet',
  nativeCurrency: { name: 'MON', symbol: 'MON', decimals: 18 },
  rpcUrls: ['https://testnet-rpc.monad.xyz'],
  blockExplorerUrls: ['https://testnet.monadvision.com'],
};

// ============ INITIALIZATION ============
document.addEventListener('DOMContentLoaded', async () => {
  initParticles();
  initRouter();
  initWallet();
  initCreateForm();
  initAgentWorkshop();
  initLeaderboard();
  initDemoBounties();
  initTicker();
  updateStats();

  // Check AI backend
  state.aiAvailable = await checkAIHealth();
  console.log(state.aiAvailable ? '🤖 AI Backend: Connected ✅' : '⚠️ AI Backend: Offline — using mock data');

  // Try to load deployed contracts
  await tryLoadDeployedContracts();
});

async function tryLoadDeployedContracts() {
  try {
    const res = await fetch('/src/contracts/deployed.json');
    if (res.ok) {
      const deployed = await res.json();
      contracts.setContractAddresses(
        deployed.contracts.BountyBoard,
        deployed.contracts.SecurityNFT,
        deployed.contracts.AgentStaking
      );
      state.contractsDeployed = true;
    }
  } catch (e) {
    console.log('ℹ️ No deployed contracts — demo mode');
  }
}

// ============ PARTICLE BACKGROUND ============
function initParticles() {
  const canvas = document.getElementById('particleCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let particles = [];
  let mouse = { x: -1000, y: -1000 };

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);
  document.addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });

  class Particle {
    constructor() { this.reset(); }
    reset() {
      this.x = Math.random() * canvas.width;
      this.y = Math.random() * canvas.height;
      this.size = Math.random() * 1.5 + 0.3;
      this.speedX = (Math.random() - 0.5) * 0.3;
      this.speedY = (Math.random() - 0.5) * 0.3;
      this.opacity = Math.random() * 0.5 + 0.1;
      this.hue = Math.random() > 0.5 ? 168 : 255;
      this.saturation = 70 + Math.random() * 30;
    }
    update() {
      this.x += this.speedX;
      this.y += this.speedY;
      const dx = this.x - mouse.x;
      const dy = this.y - mouse.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 120) {
        const force = (120 - dist) / 120;
        this.x += (dx / dist) * force * 0.8;
        this.y += (dy / dist) * force * 0.8;
      }
      if (this.x < 0 || this.x > canvas.width) this.speedX *= -1;
      if (this.y < 0 || this.y > canvas.height) this.speedY *= -1;
    }
    draw() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fillStyle = `hsla(${this.hue}, ${this.saturation}%, 70%, ${this.opacity})`;
      ctx.fill();
    }
  }

  const count = Math.min(80, Math.floor((canvas.width * canvas.height) / 15000));
  for (let i = 0; i < count; i++) particles.push(new Particle());

  function drawConnections() {
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 150) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(123, 97, 255, ${0.06 * (1 - dist / 150)})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }
  }

  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach(p => { p.update(); p.draw(); });
    drawConnections();
    requestAnimationFrame(animate);
  }
  animate();
}

// ============ LIVE TICKER ============
function initTicker() {
  const ticker = document.getElementById('tickerContent');
  if (!ticker) return;
  ticker.innerHTML += ticker.innerHTML;
}

// ============ ROUTER ============
function initRouter() {
  document.querySelectorAll('[data-page]').forEach(link => {
    link.addEventListener('click', (e) => { e.preventDefault(); navigateTo(link.dataset.page); });
  });
  document.querySelectorAll('[data-navigate]').forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.navigate));
  });
}

function navigateTo(page) {
  state.currentPage = page;
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  const activeLink = document.querySelector(`.nav-link[data-page="${page}"]`);
  if (activeLink) activeLink.classList.add('active');
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const activePage = document.getElementById(`page-${page}`);
  if (activePage) activePage.classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============ WALLET ============
function initWallet() {
  const btn = document.getElementById('connectWallet');
  if (btn) btn.addEventListener('click', connectWallet);
  
  if (window.ethereum) {
    window.ethereum.on('accountsChanged', handleAccountsChanged);
    window.ethereum.on('chainChanged', () => window.location.reload());
    
    // Auto-connect if already authorized
    window.ethereum.request({ method: 'eth_accounts' })
      .then(accounts => {
        if (accounts.length > 0) {
          handleAccountsChanged(accounts);
        }
      })
      .catch(console.error);
  }
}

async function connectWallet() {
  if (state.connected) {
    showToast('Wallet is already connected! ⚡', 'info');
    return;
  }

  if (!window.ethereum) { 
    alert("MetaMask (window.ethereum) not detected!\n\nPlease make sure:\n1. Your extension is enabled for this site.\n2. You have refreshed the page (F5).\n3. In some browsers like Brave, you may need to disable shields or set default wallet.");
    showToast('MetaMask not detected. Please refresh.', 'error'); 
    return; 
  }
  
  try {
    console.log("Requesting wallet connection...");
    // 1. Request accounts (opens metamask popup)
    const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
    handleAccountsChanged(accounts);
    
    // 2. Try to switch to Monad Testnet
    try {
      await window.ethereum.request({ 
        method: 'wallet_switchEthereumChain', 
        params: [{ chainId: MONAD_TESTNET.chainId }] 
      });
    } catch (switchErr) {
      // 3. If chain is not added, add it
      if (switchErr.code === 4902) {
        await window.ethereum.request({ 
          method: 'wallet_addEthereumChain', 
          params: [MONAD_TESTNET] 
        });
      } else {
        console.error("Failed to switch chain:", switchErr);
      }
    }
    showToast('Wallet connected! ⚡', 'success');
  } catch (err) {
    console.error("Wallet connection error:", err);
    if (err.code === 4001) {
      showToast('Connection rejected by user.', 'error');
    } else {
      alert("Error trying to connect: " + err.message);
      showToast('Failed to connect wallet.', 'error');
    }
  }
}

function handleAccountsChanged(accounts) {
  if (accounts.length === 0) { state.connected = false; state.account = null; updateWalletUI(); return; }
  state.connected = true;
  state.account = accounts[0];
  updateWalletUI();
}

function updateWalletUI() {
  const btn = document.getElementById('connectWallet');
  const badge = document.getElementById('networkBadge');
  const networkName = document.getElementById('networkName');
  if (state.connected) {
    const short = `${state.account.slice(0, 6)}...${state.account.slice(-4)}`;
    btn.innerHTML = `<span class="btn-icon">✅</span> ${short}`;
    badge.classList.add('connected');
    networkName.textContent = 'Monad Testnet';
  } else {
    btn.innerHTML = `<span class="btn-icon">⚡</span> Connect Wallet`;
    badge.classList.remove('connected');
    networkName.textContent = 'Not Connected';
  }
}

// ============ CREATE BOUNTY ============
function initCreateForm() {
  // Chain selector
  document.querySelectorAll('.chain-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.chain-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.selectedChain = btn.dataset.chain;
    });
  });

  // Agent count slider
  const slider = document.getElementById('agentCount');
  const badge = document.getElementById('agentCountBadge');
  if (slider) {
    slider.addEventListener('input', () => {
      state.agentCount = parseInt(slider.value);
      badge.textContent = `${state.agentCount} agents`;
      state.useTopAgents = false; // Disable top auto-select if manual override
    });
  }

  // Top Agents Auto Select
  const btnTopAgents = document.getElementById('btnTopAgents');
  if (btnTopAgents) {
    btnTopAgents.addEventListener('click', () => {
      state.agentCount = 5;
      if (slider) slider.value = 5;
      if (badge) badge.textContent = `5 agents`;
      state.useTopAgents = true;
      showToast('🏆 Auto-Selected top 5 performing agents', 'success');
    });
  }

  // Modal handlers
  const openModal = document.getElementById('btnOpenAgentModal');
  const closeModal = document.getElementById('btnCloseAgentModal');
  const modal = document.getElementById('createAgentModal');
  const saveAgent = document.getElementById('btnSaveCustomAgent');

  if (openModal) openModal.addEventListener('click', () => modal.classList.add('show'));
  if (closeModal) closeModal.addEventListener('click', () => modal.classList.remove('show'));
  if (saveAgent) {
    saveAgent.addEventListener('click', async () => {
      const name = document.getElementById('customAgentName').value;
      const specialty = document.getElementById('customAgentSpecialty').value;
      const prompt = document.getElementById('customAgentPrompt').value;
      if (!name || !specialty || !prompt) {
        showToast('Please fill all fields', 'error'); return;
      }
      
      const newAgent = {
        id: 'custom_' + Date.now(),
        name: name,
        icon: '🤖',
        color: '#00f5d4', colorRgb: '0, 245, 212',
        specialty: specialty,
        description: 'User created custom Red Agent',
        scanSteps: ['Loading custom prompt configuration...', 'Scanning codebase...', 'Extracting findings...', 'Generating report...'],
        prompt: prompt
      };
      
      AGENT_POOL.push(newAgent);
      
      try {
        await fetch('/api/agents/custom', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newAgent)
        });
      } catch(e) { console.log('Backend sync failed, stored in-memory'); }

      showToast('Custom Agent created and added to pool!', 'success');
      modal.classList.remove('show');
    });
  }

  // Fee calculator
  const amountInput = document.getElementById('bountyAmount');
  amountInput.addEventListener('input', updateFeeBreakdown);

  // Submit
  document.getElementById('submitBounty').addEventListener('click', submitBounty);

  // Pre-fill
  document.getElementById('contractCode').value = SAMPLE_CONTRACT;
  amountInput.value = '2.0';
  updateFeeBreakdown();
}

function updateFeeBreakdown() {
  const amount = parseFloat(document.getElementById('bountyAmount').value) || 0;
  const platformFee = amount * 0.15;
  const agentReward = amount - platformFee;
  document.getElementById('feeTotal').textContent = `${amount.toFixed(2)} MON`;
  document.getElementById('feePlatform').textContent = `${platformFee.toFixed(2)} MON`;
  document.getElementById('feeAgent').textContent = `${agentReward.toFixed(2)} MON`;
}

async function submitBounty() {
  const code = document.getElementById('contractCode').value;
  const amount = parseFloat(document.getElementById('bountyAmount').value);
  if (!code.trim()) { showToast('Please paste your Solidity code', 'error'); return; }
  if (!amount || amount <= 0) { showToast('Please enter a bounty amount', 'error'); return; }

  const submitBtn = document.getElementById('submitBounty');
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<span>⏳</span> Processing...';

  // Select agents from pool
  if (state.useTopAgents) {
    // Determine Top 5 Agents based loosely on leaderboard/reputation index
    const sorted = [...AGENT_POOL].sort((a,b) => {
      const lA = LEADERBOARD_DATA.find(l => a.name.includes(l.name.split(' ')[1]) || l.name.includes(a.name.split(' ')[0]));
      const lB = LEADERBOARD_DATA.find(l => b.name.includes(l.name.split(' ')[1]) || l.name.includes(b.name.split(' ')[0]));
      const repA = lA ? lA.reputation : Math.random() * 50;
      const repB = lB ? lB.reputation : Math.random() * 50;
      return repB - repA;
    });
    state.selectedAgents = sorted.slice(0, 5);
  } else {
    state.selectedAgents = selectAgents(state.agentCount);
  }

  let onChainBountyId = null;
  let txHashRecord = null;

  // Real Web3 Integration
  if (state.contractsDeployed) {
    if (!state.connected) {
      showToast('Please connect your wallet first!', 'error');
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<span>🚀</span> Submit Bounty & Start Analysis';
      return;
    }
    
    try {
      showToast('Please confirm the transaction in MetaMask...', 'info');
      await contracts.initContracts();
      const result = await contracts.createBounty(code, state.selectedChain, 24, amount.toString());
      onChainBountyId = result.bountyId;
      txHashRecord = result.txHash;
      showToast(`Bounty created on Monad! Tx: ${result.txHash.slice(0, 10)}...`, 'success');
    } catch (e) {
      console.error(e);
      showToast(`Transaction failed.`, 'error');
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<span>🚀</span> Submit Bounty & Start Analysis';
      return;
    }
  } else {
    showToast(`Demo Bounty created! ${state.agentCount} agents selected 🎲`, 'success');
  }

  const bounty = {
    id: state.bounties.length,
    onChainId: onChainBountyId,
    txHash: txHashRecord,
    code,
    chain: state.selectedChain,
    reward: amount,
    agents: state.selectedAgents.map(a => a.id),
    agentCount: state.agentCount,
    status: 'analyzing',
    createdAt: new Date(),
  };

  state.bounties.push(bounty);

  submitBtn.disabled = false;
  submitBtn.innerHTML = '<span>🚀</span> Submit Bounty & Start Analysis';

  navigateTo('analyze');
  startAdversarialAnalysis(bounty);
}

// ============ ADVERSARIAL ANALYSIS ============
async function startAdversarialAnalysis(bounty) {
  if (state.analysisRunning) return;
  state.analysisRunning = true;

  // Reset state
  state.redPhaseResults = {};
  state.bluePhaseResults = [];
  state.agentScores = {};

  // Build dynamic agent grid
  buildAgentGrid(state.selectedAgents);

  // Reset phase indicator
  setPhase('red');

  // Hide results
  document.getElementById('analysisResults').classList.add('hidden');
  document.getElementById('bluePhaseSection').classList.add('hidden');

  // ===== RED PHASE =====
  showToast('🔴 Red Phase: Agents attacking your code...', 'info');

  const redPromises = state.selectedAgents.map((agent, i) => {
    return runRedPhase(agent, i, bounty.code);
  });

  await Promise.all(redPromises);

  // ===== BLUE PHASE =====
  await sleep(800);
  setPhase('blue');
  showToast('🔵 Blue Phase: Agents challenging each other...', 'info');
  document.getElementById('bluePhaseSection').classList.remove('hidden');

  await runBluePhase(bounty.code);

  // ===== RESULTS =====
  await sleep(500);
  setPhase('result');
  showResults(bounty);
  state.analysisRunning = false;
}

function buildAgentGrid(agents) {
  const grid = document.getElementById('agentsGrid');
  grid.innerHTML = '';

  // Dynamic grid columns based on agent count
  if (agents.length <= 4) {
    grid.style.gridTemplateColumns = 'repeat(2, 1fr)';
  } else {
    grid.style.gridTemplateColumns = 'repeat(3, 1fr)';
  }

  agents.forEach((agent, i) => {
    const card = document.createElement('div');
    card.className = 'agent-card';
    card.dataset.agent = agent.id;
    card.style.setProperty('--agent-color', agent.color);
    card.style.setProperty('--agent-rgb', agent.colorRgb);
    card.innerHTML = `
      <div class="agent-header">
        <div class="agent-avatar" style="background: rgba(${agent.colorRgb}, 0.1); border: 1px solid rgba(${agent.colorRgb}, 0.3);">
          ${agent.icon}
        </div>
        <div class="agent-info">
          <h3>${agent.name}</h3>
          <span class="agent-specialty">${agent.specialty}</span>
        </div>
        <div class="agent-status" id="status-${agent.id}">
          <span class="status-dot waiting"></span>
          <span>Waiting</span>
        </div>
      </div>
      <div class="agent-progress">
        <div class="progress-bar">
          <div class="progress-fill" id="progress-${agent.id}" style="width: 0%; background: ${agent.color};"></div>
        </div>
      </div>
      <div class="agent-terminal" id="terminal-${agent.id}"></div>
      <div class="agent-findings" id="findings-${agent.id}"></div>
    `;
    grid.appendChild(card);
  });
}

async function runRedPhase(agent, index, code) {
  const progressEl = document.getElementById(`progress-${agent.id}`);
  const findingsEl = document.getElementById(`findings-${agent.id}`);
  const terminalEl = document.getElementById(`terminal-${agent.id}`);
  const card = document.querySelector(`.agent-card[data-agent="${agent.id}"]`);

  updateAgentStatus(agent.id, 'scanning', 'Scanning...');
  card.classList.add('scanning');
  if (terminalEl) terminalEl.classList.add('active');

  // Animate terminal steps
  const totalSteps = agent.scanSteps.length;
  for (let i = 0; i < totalSteps; i++) {
    await sleep(300 + Math.random() * 500);
    const progress = ((i + 1) / totalSteps) * (state.aiAvailable ? 40 : 80);
    progressEl.style.width = `${progress}%`;
    if (terminalEl) {
      const line = document.createElement('div');
      line.className = 'terminal-line';
      line.innerHTML = `<span class="term-prefix">❯</span> ${agent.scanSteps[i]}`;
      terminalEl.appendChild(line);
      terminalEl.scrollTop = terminalEl.scrollHeight;
    }
  }

  // Call real AI or use mock
  let result;
  if (state.aiAvailable) {
    // Show "Calling AI..." in terminal
    if (terminalEl) {
      const aiLine = document.createElement('div');
      aiLine.className = 'terminal-line ai-line';
      aiLine.innerHTML = `<span class="term-prefix">🤖</span> Querying Gemini AI for ${agent.name}...`;
      terminalEl.appendChild(aiLine);
      terminalEl.scrollTop = terminalEl.scrollHeight;
    }
    progressEl.style.width = '60%';

    result = await analyzeWithAgent(agent.id, code);

    progressEl.style.width = '90%';
    if (terminalEl) {
      const doneLine = document.createElement('div');
      doneLine.className = 'terminal-line ai-line';
      doneLine.innerHTML = `<span class="term-prefix">✅</span> AI analysis complete — ${result.findings?.length || 0} findings`;
      terminalEl.appendChild(doneLine);
      terminalEl.scrollTop = terminalEl.scrollHeight;
    }
  } else {
    // Mock fallback - generate varied mock results
    await sleep(500 + Math.random() * 1000);
    result = generateMockResult(agent);
  }

  // Calculate simulated finding time (speed) to be used for First-to-Mint logic
  result.findingTime = Math.floor(Math.random() * 4000) + 500;
  if (!result.findings || result.findings.length === 0) {
    result.findingTime = Infinity; // Infinity means didn't find anything
  }

  // Store result
  state.redPhaseResults[agent.id] = result;

  // Show findings
  progressEl.style.width = '100%';
  if (result.findings && result.findings.length > 0) {
    for (const finding of result.findings) {
      await sleep(200);
      const el = document.createElement('div');
      el.className = 'finding-item';
      el.innerHTML = `
        <span class="finding-severity ${finding.severity}">${finding.severity}</span>
        <span>${finding.name}</span>
      `;
      findingsEl.appendChild(el);
    }
  } else {
    const el = document.createElement('div');
    el.className = 'finding-item no-findings';
    el.innerHTML = `<span>✅ No vulnerabilities found in this category</span>`;
    findingsEl.appendChild(el);
  }

  card.classList.remove('scanning');
  card.classList.add('complete');
  updateAgentStatus(agent.id, 'complete', `Score: ${result.score || 50}/100`);
}

async function runBluePhase(code) {
  const challengeLog = document.getElementById('challengeLog');
  challengeLog.innerHTML = '';

  // Collect all findings from all agents
  const allFindings = [];
  for (const [agentId, result] of Object.entries(state.redPhaseResults)) {
    if (result.findings) {
      result.findings.forEach(f => {
        allFindings.push({ ...f, sourceAgent: agentId });
      });
    }
  }

  if (allFindings.length === 0) {
    const noChallenge = document.createElement('div');
    noChallenge.className = 'challenge-entry';
    noChallenge.innerHTML = `<span class="challenge-icon">✅</span> No findings to challenge — contract appears clean.`;
    challengeLog.appendChild(noChallenge);
    return;
  }

  // Each agent challenges random findings from OTHER agents
  for (const agent of state.selectedAgents) {
    const otherFindings = allFindings.filter(f => f.sourceAgent !== agent.id);
    if (otherFindings.length === 0) continue;

    // Pick 1-2 findings to challenge
    const shuffled = [...otherFindings].sort(() => Math.random() - 0.5);
    const toChallenge = shuffled.slice(0, Math.min(2, shuffled.length));

    for (const finding of toChallenge) {
      const sourceAgent = getAgentById(finding.sourceAgent);

      // Show "challenging..." entry
      const entry = document.createElement('div');
      entry.className = 'challenge-entry challenging';
      entry.innerHTML = `
        <div class="challenge-header">
          <span class="challenge-icon">${agent.icon}</span>
          <strong>${agent.name}</strong>
          <span class="challenge-arrow">⚔️→</span>
          <span class="challenge-icon">${sourceAgent?.icon || '?'}</span>
          <strong>${sourceAgent?.name || 'Unknown'}</strong>
        </div>
        <div class="challenge-finding">
          <span class="finding-severity ${finding.severity}">${finding.severity}</span>
          "${finding.name}"
        </div>
        <div class="challenge-status">Analyzing...</div>
      `;
      challengeLog.appendChild(entry);
      challengeLog.scrollTop = challengeLog.scrollHeight;

      await sleep(400);

      // Call AI or mock
      let challengeResult;
      if (state.aiAvailable) {
        challengeResult = await challengeFinding(agent.id, finding, code);
      } else {
        await sleep(500 + Math.random() * 800);
        challengeResult = generateMockChallenge(agent, finding);
      }

      // Update entry with result
      const verdictClass = challengeResult.verdict === 'challenge' ? 'verdict-challenge'
        : challengeResult.verdict === 'correct_severity' ? 'verdict-correct'
        : 'verdict-confirm';
      const verdictIcon = challengeResult.verdict === 'challenge' ? '❌'
        : challengeResult.verdict === 'correct_severity' ? '✏️'
        : '✅';
      const verdictText = challengeResult.verdict === 'challenge' ? 'CHALLENGED — False Positive!'
        : challengeResult.verdict === 'correct_severity' ? `CORRECTED — Should be ${challengeResult.correct_severity}`
        : 'CONFIRMED — Finding is valid';

      entry.classList.remove('challenging');
      entry.classList.add(verdictClass);
      entry.querySelector('.challenge-status').innerHTML = `
        <span class="verdict-badge ${verdictClass}">${verdictIcon} ${verdictText}</span>
        <p class="challenge-reasoning">${challengeResult.reasoning || ''}</p>
        <span class="challenge-confidence">Confidence: ${challengeResult.confidence || 50}%</span>
      `;

      state.bluePhaseResults.push({
        challenger: agent.id,
        target: finding.sourceAgent,
        finding: finding.name,
        ...challengeResult,
      });

      await sleep(300);
    }
  }
}

function setPhase(phase) {
  const phases = ['red', 'blue', 'result'];
  const phaseEls = {
    red: document.getElementById('phaseRed'),
    blue: document.getElementById('phaseBlue'),
    result: document.getElementById('phaseResult'),
  };

  phases.forEach(p => {
    phaseEls[p]?.classList.remove('active', 'completed');
  });

  const currentIndex = phases.indexOf(phase);
  phases.forEach((p, i) => {
    if (i < currentIndex) phaseEls[p]?.classList.add('completed');
    if (i === currentIndex) phaseEls[p]?.classList.add('active');
  });

  // Animate connectors
  const connector1 = document.getElementById('phaseConnectorLine');
  const connector2 = document.getElementById('phaseConnectorLine2');
  if (connector1) connector1.style.width = currentIndex >= 1 ? '100%' : '0%';
  if (connector2) connector2.style.width = currentIndex >= 2 ? '100%' : '0%';
}

function updateAgentStatus(agentId, status, text) {
  const statusEl = document.getElementById(`status-${agentId}`);
  if (!statusEl) return;
  statusEl.innerHTML = `<span class="status-dot ${status}"></span><span>${text}</span>`;
}

// ============ RESULTS ============
function showResults(bounty) {
  const resultsEl = document.getElementById('analysisResults');
  resultsEl.classList.remove('hidden');

  // Calculate scores
  calculateFinalScores();

  // Count vulnerabilities
  let totalFindings = { critical: 0, high: 0, medium: 0, low: 0 };
  let validFindings = 0;
  const challengedFindings = new Set(
    state.bluePhaseResults
      .filter(c => c.verdict === 'challenge')
      .map(c => c.finding)
  );

  for (const [agentId, result] of Object.entries(state.redPhaseResults)) {
    if (result.findings) {
      result.findings.forEach(f => {
        // Check if challenged (false positive)
        if (!challengedFindings.has(f.name)) {
          // Check if severity was corrected
          const correction = state.bluePhaseResults.find(
            c => c.finding === f.name && c.verdict === 'correct_severity'
          );
          const severity = correction ? correction.correct_severity : f.severity;
          if (totalFindings[severity] !== undefined) {
            totalFindings[severity]++;
          }
          validFindings++;
        }
      });
    }
  }

  const totalVulns = totalFindings.critical + totalFindings.high + totalFindings.medium + totalFindings.low;
  const successfulChallenges = state.bluePhaseResults.filter(c => c.verdict === 'challenge').length;

  // Security score (higher = safer)
  const score = Math.max(0, Math.min(100,
    100 - (totalFindings.critical * 25) - (totalFindings.high * 15)
    - (totalFindings.medium * 8) - (totalFindings.low * 3)
  ));

  const grade = score >= 90 ? 'A+' : score >= 80 ? 'A' : score >= 70 ? 'B+'
    : score >= 60 ? 'B' : score >= 50 ? 'C' : score >= 35 ? 'D' : 'F';

  // Animate score circle
  const circumference = 2 * Math.PI * 54;
  const scoreCircle = document.getElementById('scoreCircle');
  const offset = circumference - (score / 100) * circumference;
  setTimeout(() => {
    scoreCircle.style.strokeDashoffset = offset;
    scoreCircle.style.transition = 'stroke-dashoffset 1.5s ease';
  }, 100);

  animateNumber('scoreText', 0, score, 1500);
  document.getElementById('scoreGrade').textContent = grade;
  document.getElementById('nftCritical').textContent = totalFindings.critical;
  document.getElementById('nftHigh').textContent = totalFindings.high;
  document.getElementById('nftMedium').textContent = totalFindings.medium;
  document.getElementById('nftLow').textContent = totalFindings.low;
  document.getElementById('nftChallenges').textContent = successfulChallenges;

  // Build reward breakdown
  buildRewardTable(bounty);

  // Mint NFT button
  const mintBtn = document.getElementById('mintNFT');
  const newMintBtn = mintBtn.cloneNode(true);
  mintBtn.parentNode.replaceChild(newMintBtn, mintBtn);
  
  newMintBtn.addEventListener('click', async () => {
    if (state.contractsDeployed && bounty.onChainId !== null && state.connected) {
      try {
        newMintBtn.disabled = true;
        newMintBtn.innerHTML = '<span>⏳</span> Confirming on Monad...';
        
        await contracts.initContracts();
        
        const numericAgentIds = state.selectedAgents.map((a, i) => parseInt(a.id.replace(/\\D/g, '') || (i + 1)));
        const numericScores = state.selectedAgents.map(a => Math.floor(state.agentScores[a.id].total || 50));
        
        showToast('Submitting AI judgment to blockchain...', 'info');
        await contracts.judgeBounty(bounty.onChainId, numericAgentIds, numericScores, grade);
        
        showToast('Distributing rewards & Minting NFT...', 'info');
        // Pay out to the creator's address for demo purposes
        await contracts.payBounty(bounty.onChainId, state.account);

        showToast('🛡️ Security Certificate NFT minted! (Soulbound)', 'success');
        newMintBtn.innerHTML = '<span>✅</span> Certificate Minted On-Chain!';
      } catch (e) {
        console.error("Minting Error:", e);
        showToast(`Transaction failed. See console.`, 'error');
        newMintBtn.disabled = false;
        newMintBtn.innerHTML = '<span>🛡️</span> Mint Security Certificate NFT';
      }
    } else {
      showToast('🛡️ Demo Security Certificate NFT minted! (Off-chain)', 'success');
      newMintBtn.disabled = true;
      newMintBtn.innerHTML = '<span>✅</span> Certificate Minted!';
    }
  });

  resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  updateStats();
}

function calculateFinalScores() {
  state.agentScores = {};

  // Base score from Red Phase findings
  for (const agent of state.selectedAgents) {
    const result = state.redPhaseResults[agent.id];
    let score = 5; // Base reward for computation/gas costs

    if (result && result.findings) {
      result.findings.forEach(f => {
        const severityPoints = { critical: 15, high: 10, medium: 6, low: 3 };
        score += severityPoints[f.severity] || 3;
      });
    }

    state.agentScores[agent.id] = { base: score, bonus: 0, penalty: 0, total: score };
  }

  // Blue Phase adjustments
  for (const challenge of state.bluePhaseResults) {
    if (challenge.verdict === 'challenge' && challenge.confidence > 60) {
      // Successful challenge: challenger gets bonus, target gets penalty
      if (state.agentScores[challenge.challenger]) {
        state.agentScores[challenge.challenger].bonus += 5;
        state.agentScores[challenge.challenger].total += 5;
      }
      if (state.agentScores[challenge.target]) {
        state.agentScores[challenge.target].penalty += 8;
        state.agentScores[challenge.target].total -= 8;
      }
    } else if (challenge.verdict === 'confirm') {
      // Confirmed: both agents get small bonus
      if (state.agentScores[challenge.target]) {
        state.agentScores[challenge.target].bonus += 2;
        state.agentScores[challenge.target].total += 2;
      }
    }
  }

  // Ensure no negative scores or missing findingTime
  for (const id of Object.keys(state.agentScores)) {
    state.agentScores[id].total = Math.max(0, state.agentScores[id].total);
    state.agentScores[id].findingTime = state.redPhaseResults[id] ? (state.redPhaseResults[id].findingTime || Infinity) : Infinity;
    state.agentScores[id].isWinner = false;
  }
  
  // FIRST-TO-MINT & TIME-BASED BONUS LOGIC
  // Goal: whoever mints first (fastest findingTime) gets the main prize.
  // Others who also found something get time-based bonuses.
  const validFinders = state.selectedAgents.filter(a => state.agentScores[a.id].findingTime !== Infinity);
  
  // Sort by findingTime ascending (fastest first)
  validFinders.sort((a,b) => state.agentScores[a.id].findingTime - state.agentScores[b.id].findingTime);
  
  if (validFinders.length > 0) {
    const mainWinner = validFinders[0];
    state.agentScores[mainWinner.id].isWinner = true;
    state.agentScores[mainWinner.id].total += 40; // Base score boost for being First
    // The others get bonus points based on how quickly they followed
    for (let i = 1; i < validFinders.length; i++) {
        const timeBonus = Math.max(5, 25 - (i * 8)); // 17, 9, 5...
        state.agentScores[validFinders[i].id].bonus += timeBonus;
        state.agentScores[validFinders[i].id].total += timeBonus;
    }
  }
}

function buildRewardTable(bounty) {
  const container = document.getElementById('rewardTable');
  container.innerHTML = '';

  const totalPool = bounty.reward * 0.85; // After 15% platform fee

  // Sort agents prioritizing Winner, then total score
  const sorted = state.selectedAgents
    .map(a => ({ ...a, ...state.agentScores[a.id] }))
    .sort((a, b) => {
      if (a.isWinner) return -1;
      if (b.isWinner) return 1;
      return (b.total || 0) - (a.total || 0);
    });
    
  // Fixed Split Algorithm: 60% for First-to-Mint Winner, 40% for other finders
  const hasWinner = sorted.length > 0 && sorted[0].isWinner;
  const runnersUp = sorted.filter(x => !x.isWinner && x.findingTime !== Infinity);
  const runnerUpSum = runnersUp.reduce((sum, x) => sum + x.total, 0) || 1;

  sorted.forEach((agent, i) => {
    let rewardAmt = 0;
    if (hasWinner) {
      if (agent.isWinner) {
        rewardAmt = runnersUp.length > 0 ? totalPool * 0.60 : totalPool;
      } else if (agent.findingTime !== Infinity) {
        rewardAmt = (totalPool * 0.40) * (agent.total / runnerUpSum);
      }
    } else {
      // No one found anything fallback
      const totalScore = sorted.reduce((sum, s) => sum + s.total, 0) || 1;
      rewardAmt = totalPool * ((agent.total || 0) / totalScore);
    }
    
    const reward = rewardAmt.toFixed(2);
    const row = document.createElement('div');
    row.className = 'reward-row';
    if (agent.isWinner) row.classList.add('winner');

    row.innerHTML = `
      <div class="reward-rank">${agent.isWinner ? '🏆' : `#${i + 1}`}</div>
      <div class="reward-agent" style="display:flex; align-items:center; gap:0.5rem;">
        <span class="reward-icon">${agent.icon}</span>
        <div style="display:flex; flex-direction:column; line-height:1.2;">
           <span>${agent.name} ${agent.isWinner ? '<span class="winner-badge">FIRST TO MINT</span>' : ''} ${!agent.isWinner && agent.findingTime !== Infinity ? '<span class="bonus-badge">Time Bonus</span>' : ''}</span>
           <span style="font-size:0.75rem; color:var(--text-muted);">${agent.findingTime !== Infinity ? `Found in ${(agent.findingTime/1000).toFixed(1)}s` : 'No valid findings'}</span>
        </div>
      </div>
      <div class="reward-scores">
        <span class="score-base" title="Base findings score">🔴 ${agent.base || 0}</span>
        <span class="score-bonus" title="Blue phase & Time bonuses">🔵 +${agent.bonus || 0}</span>
        <span class="score-penalty" title="Penalties">${agent.penalty ? `⚠️ -${agent.penalty}` : ''}</span>
      </div>
      <div class="reward-total-score">${agent.total || 0} pts</div>
      <div class="reward-amount" style="font-weight:bold; color:${agent.isWinner ? '#ffcc33' : 'var(--accent-cyan)'}">${reward} MON</div>
    `;
    container.appendChild(row);
  });

  // Platform fee row
  const feeRow = document.createElement('div');
  feeRow.className = 'reward-row platform-row';
  feeRow.innerHTML = `
    <div class="reward-rank">🏛️</div>
    <div class="reward-agent"><span>Platform Fee (15%)</span></div>
    <div class="reward-scores"></div>
    <div class="reward-total-score"></div>
    <div class="reward-amount">${(bounty.reward * 0.15).toFixed(2)} MON</div>
  `;
  container.appendChild(feeRow);
}

// ============ MOCK DATA GENERATORS ============
function generateMockResult(agent) {
  const possibleFindings = {
    reentrancy_hunter: [
      { name: 'Reentrancy in withdraw()', severity: 'critical', description: 'State update after external call', line: 18, poc: 'vault.withdraw() recursion', fix: 'Checks-effects-interactions' },
      { name: 'Cross-function reentrancy risk', severity: 'high', description: 'Multiple functions share state', line: 25, poc: 'Call deposit during withdraw callback', fix: 'Reentrancy guard' },
    ],
    access_control: [
      { name: 'Missing onlyOwner on setOwner()', severity: 'critical', description: 'Anyone can take ownership', line: 24, poc: 'vault.setOwner(attacker)', fix: 'Add onlyOwner modifier' },
      { name: 'Unprotected addReward()', severity: 'high', description: 'Anyone can inflate balances', line: 29, poc: 'vault.addReward(attacker, 1e18)', fix: 'Add access control' },
    ],
    logic_exploit: [
      { name: 'Owner takeover + drain chain', severity: 'critical', description: 'setOwner → emergencyWithdraw = full drain', line: 24, poc: '2 txns to drain all funds', fix: 'Timelock for ownership + fix setOwner' },
      { name: 'State manipulation via addReward', severity: 'medium', description: 'Artificial balance inflation', line: 29, poc: 'Inflate then withdraw', fix: 'Restrict addReward caller' },
    ],
    overflow_inspector: [
      { name: 'Potential precision loss in fee calc', severity: 'low', description: 'Division before multiplication', line: 15, poc: 'Rounding error with small amounts', fix: 'Multiply first then divide' },
    ],
    flash_loan: [
      { name: 'Flash loan manipulation possible', severity: 'medium', description: 'Balance manipulation via deposits', line: 13, poc: 'Flash deposit/withdraw', fix: 'Add flash loan guard' },
    ],
    mev_frontrun: [
      { name: 'Front-running on deposit/withdraw', severity: 'medium', description: 'Transactions visible in mempool', line: 13, poc: 'Sandwich attack on deposits', fix: 'Commit-reveal scheme' },
    ],
    gas_dos: [
      { name: 'DoS via emergencyWithdraw', severity: 'medium', description: 'Transfer failure blocks function', line: 34, poc: 'Revert in receive()', fix: 'Pull payment pattern' },
    ],
    proxy_upgrade: [
      { name: 'No proxy pattern detected', severity: 'low', description: 'Contract is not upgradeable', line: 1, poc: 'N/A', fix: 'Consider upgradeable proxy for future' },
    ],
    oracle_manipulator: [
      { name: 'No oracle dependency found', severity: 'low', description: 'Contract does not use price feeds', line: 1, poc: 'N/A', fix: 'N/A for this contract' },
    ],
    crosschain_bridge: [
      { name: 'No cross-chain logic detected', severity: 'low', description: 'Single-chain contract', line: 1, poc: 'N/A', fix: 'N/A for this contract' },
    ],
  };

  const agentFindings = possibleFindings[agent.id] || [];
  // Randomly include some findings
  const selected = agentFindings.filter(() => Math.random() > 0.2);

  return {
    findings: selected,
    score: 50 + Math.floor(Math.random() * 40),
    summary: `Found ${selected.length} potential vulnerabilities`,
  };
}

function generateMockChallenge(agent, finding) {
  const rand = Math.random();
  if (rand < 0.2) {
    return {
      verdict: 'challenge',
      reasoning: `After careful analysis, this finding appears to be a false positive. The contract's Solidity 0.8+ checks prevent this specific attack vector.`,
      confidence: 60 + Math.floor(Math.random() * 30),
    };
  } else if (rand < 0.35) {
    const severities = ['low', 'medium', 'high'];
    const newSev = severities[Math.floor(Math.random() * severities.length)];
    return {
      verdict: 'correct_severity',
      reasoning: `The vulnerability exists but the severity should be ${newSev}. The actual exploitability is limited.`,
      correct_severity: newSev,
      confidence: 55 + Math.floor(Math.random() * 30),
    };
  } else {
    return {
      verdict: 'confirm',
      reasoning: `Verified. This vulnerability is legitimate and the severity assessment is accurate.`,
      confidence: 70 + Math.floor(Math.random() * 25),
    };
  }
}

// ============ LEADERBOARD ============
function initLeaderboard() {
  const tbody = document.getElementById('leaderboardBody');
  const leaderboardData = AGENT_POOL.map((agent, i) => ({
    rank: i + 1,
    icon: agent.icon,
    name: agent.name,
    specialty: agent.specialty,
    audits: 100 + Math.floor(Math.random() * 80),
    avgScore: (70 + Math.random() * 25).toFixed(1),
    winRate: `${40 + Math.floor(Math.random() * 40)}%`,
    earned: `${(50 + Math.random() * 200).toFixed(1)} MON`,
    reputation: 55 + Math.floor(Math.random() * 40),
  })).sort((a, b) => parseFloat(b.avgScore) - parseFloat(a.avgScore));

  leaderboardData.forEach((agent, i) => {
    agent.rank = i + 1;
    const rankClass = agent.rank <= 3 ? `rank-${agent.rank}` : '';
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><span class="rank-badge ${rankClass}">${agent.rank <= 3 ? ['🥇','🥈','🥉'][agent.rank-1] : agent.rank}</span></td>
      <td>
        <div class="agent-name-cell">
          <span>${agent.icon}</span>
          <strong>${agent.name}</strong>
        </div>
      </td>
      <td style="color: var(--text-muted); font-size: 0.8rem;">${agent.specialty}</td>
      <td>${agent.audits}</td>
      <td><strong>${agent.avgScore}</strong></td>
      <td style="color: var(--accent-green);">${agent.winRate}</td>
      <td style="color: var(--accent-cyan); font-weight: 600;">${agent.earned}</td>
      <td>
        <div class="reputation-bar">
          <div class="rep-fill" style="width: ${agent.reputation}px; max-width: 80px;"></div>
          <span style="font-size: 0.8rem; color: var(--text-muted);">${agent.reputation}</span>
        </div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// ============ DEMO BOUNTIES ============
function initDemoBounties() {
  const demoBounties = [
    { id: 0, title: 'VulnerableVault.sol', chain: 'monad', reward: 5.0, status: 'paid', agents: 4, score: 23, grade: 'D' },
    { id: 1, title: 'TokenSwap.sol', chain: 'ethereum', reward: 3.5, status: 'judged', agents: 5, score: 71, grade: 'B+' },
    { id: 2, title: 'NFTMarket.sol', chain: 'base', reward: 2.0, status: 'analyzing', agents: 3, score: null, grade: null },
    { id: 3, title: 'StakingPool.sol', chain: 'monad', reward: 8.0, status: 'open', agents: 6, score: null, grade: null },
    { id: 4, title: 'BridgeRelay.sol', chain: 'arbitrum', reward: 12.0, status: 'open', agents: 4, score: null, grade: null },
    { id: 5, title: 'Governance.sol', chain: 'monad', reward: 4.5, status: 'judged', agents: 5, score: 85, grade: 'A' },
  ];

  const grid = document.getElementById('recentBounties');
  grid.innerHTML = '';

  demoBounties.forEach((b, index) => {
    const chainIcons = { monad: '🟣', ethereum: '🔷', base: '🔵', arbitrum: '🔶' };
    const card = document.createElement('div');
    card.className = 'bounty-card';
    card.style.animationDelay = `${index * 0.1}s`;
    card.innerHTML = `
      <div class="bounty-card-header">
        <span class="bounty-card-title">${b.title}</span>
        <span class="bounty-status ${b.status}">${b.status}</span>
      </div>
      <div class="bounty-card-chain">${chainIcons[b.chain] || '🟣'} ${b.chain.charAt(0).toUpperCase() + b.chain.slice(1)}</div>
      <div class="bounty-card-reward">${b.reward} MON</div>
      <div class="bounty-card-footer">
        <span>${b.agents} Agents</span>
        <span>${b.score !== null ? `Score: ${b.score}/100 (${b.grade})` : 'Pending'}</span>
      </div>
    `;
    card.addEventListener('click', () => {
      navigateTo('analyze');
      if (b.status === 'open' || b.status === 'analyzing') {
        state.selectedAgents = selectAgents(b.agents);
        startAdversarialAnalysis({ reward: b.reward, code: SAMPLE_CONTRACT });
      }
    });
    grid.appendChild(card);
  });
}

// ============ STATS ============
function updateStats() {
  animateNumber('statTotalBounties', 0, 47, 1000);
  animateNumber('statVulnsFound', 0, 183, 1200);
  animateNumber('statChallenges', 0, 64, 1100);
  setTimeout(() => {
    document.getElementById('statPaidOut').textContent = '124.7 MON';
  }, 500);
}

// ============ AGENT WORKSHOP ============
function initAgentWorkshop() {
  renderAgentPool();

  // Color picker
  let selectedColor = '#00f5d4';
  let selectedRgb = '0, 245, 212';
  document.querySelectorAll('.color-swatch').forEach(swatch => {
    swatch.addEventListener('click', () => {
      document.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
      swatch.classList.add('active');
      selectedColor = swatch.dataset.color;
      selectedRgb = swatch.dataset.rgb;
      // Update preview
      const previewAvatar = document.querySelector('#agentPreviewCard .agent-avatar');
      if (previewAvatar) {
        previewAvatar.style.background = `rgba(${selectedRgb}, 0.1)`;
        previewAvatar.style.borderColor = `rgba(${selectedRgb}, 0.3)`;
      }
    });
  });

  // Live preview
  const nameInput = document.getElementById('pageAgentName');
  const specInput = document.getElementById('pageAgentSpecialty');
  if (nameInput) {
    nameInput.addEventListener('input', () => {
      const preview = document.getElementById('previewName');
      if (preview) preview.textContent = nameInput.value || 'Your Agent Name';
    });
  }
  if (specInput) {
    specInput.addEventListener('input', () => {
      const preview = document.getElementById('previewSpecialty');
      if (preview) preview.textContent = specInput.value || 'Specialty will appear here';
    });
  }

  // Quick templates
  const TEMPLATES = {
    reentrancy: {
      name: 'Custom Reentrancy Expert',
      specialty: 'Reentrancy · Cross-function Attacks',
      prompt: `You are an expert smart contract auditor specialized in reentrancy attacks.\nAnalyze the contract for:\n- Classic reentrancy (external calls before state updates)\n- Cross-function reentrancy\n- Read-only reentrancy\n- Cross-contract reentrancy via callbacks\nProvide findings with severity (critical/high/medium/low).`
    },
    access: {
      name: 'Custom Access Control Specialist',
      specialty: 'Authorization · Role Management',
      prompt: `You are an expert smart contract auditor specialized in access control.\nAnalyze the contract for:\n- Missing access modifiers on sensitive functions\n- Incorrect onlyOwner patterns\n- Role-based access bypass\n- Privilege escalation paths\nProvide findings with severity (critical/high/medium/low).`
    },
    defi: {
      name: 'Custom DeFi Auditor',
      specialty: 'DeFi Protocols · Token Economics',
      prompt: `You are an expert DeFi security auditor.\nAnalyze the contract for:\n- Flash loan attack vectors\n- Price oracle manipulation\n- Sandwich/MEV vulnerabilities\n- Token approval exploits\n- Liquidity pool draining\nProvide findings with severity (critical/high/medium/low).`
    }
  };

  document.querySelectorAll('.template-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const template = TEMPLATES[btn.dataset.template];
      if (!template) return;
      if (nameInput) nameInput.value = template.name;
      if (specInput) specInput.value = template.specialty;
      const promptInput = document.getElementById('pageAgentPrompt');
      if (promptInput) promptInput.value = template.prompt;
      // Trigger preview updates
      nameInput?.dispatchEvent(new Event('input'));
      specInput?.dispatchEvent(new Event('input'));
      showToast(`Template loaded: ${template.name}`, 'info');
    });
  });

  // Create agent from page form
  const createBtn = document.getElementById('btnPageCreateAgent');
  if (createBtn) {
    createBtn.addEventListener('click', async () => {
      const name = document.getElementById('pageAgentName')?.value;
      const specialty = document.getElementById('pageAgentSpecialty')?.value;
      const prompt = document.getElementById('pageAgentPrompt')?.value;
      if (!name || !specialty || !prompt) {
        showToast('Please fill in all fields', 'error');
        return;
      }

      const newAgent = {
        id: 'custom_' + Date.now(),
        name,
        icon: '🤖',
        color: selectedColor,
        colorRgb: selectedRgb,
        specialty,
        description: 'User created custom Red Agent',
        scanSteps: [
          'Loading custom prompt configuration...',
          'Scanning codebase with custom strategy...',
          'Extracting targeted findings...',
          'Generating detailed report...'
        ],
        prompt,
        custom: true
      };

      AGENT_POOL.push(newAgent);

      try {
        await fetch('/api/agents/custom', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newAgent)
        });
      } catch (e) { console.log('Backend sync skipped'); }

      showToast(`🤖 Agent "${name}" deployed to pool!`, 'success');
      renderAgentPool();

      // Scroll to see the new agent
      setTimeout(() => {
        const newCard = document.querySelector('.pool-agent-card.just-added');
        if (newCard) newCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 100);

      // Clear form
      document.getElementById('pageAgentName').value = '';
      document.getElementById('pageAgentSpecialty').value = '';
      document.getElementById('pageAgentPrompt').value = '';
      const previewName = document.getElementById('previewName');
      const previewSpec = document.getElementById('previewSpecialty');
      if (previewName) previewName.textContent = 'Your Agent Name';
      if (previewSpec) previewSpec.textContent = 'Specialty will appear here';
    });
  }
}

function renderAgentPool() {
  const grid = document.getElementById('agentPoolGrid');
  const countBadge = document.getElementById('agentPoolCount');
  if (!grid) return;

  grid.innerHTML = '';
  if (countBadge) countBadge.textContent = `${AGENT_POOL.length} agents`;

  AGENT_POOL.forEach((agent, i) => {
    const isCustom = agent.custom || agent.id.startsWith('custom_');
    const card = document.createElement('div');
    card.className = `pool-agent-card${isCustom ? ' custom-agent-card' : ''}`;
    card.style.setProperty('--agent-card-color', agent.color);

    // Mark the most recently added custom agent
    if (isCustom && i === AGENT_POOL.length - 1) {
      card.classList.add('just-added');
    }

    card.innerHTML = `
      <div class="pool-agent-header">
        <div class="pool-agent-icon" style="background: rgba(${agent.colorRgb}, 0.1); border: 1px solid rgba(${agent.colorRgb}, 0.3);">
          ${agent.icon}
        </div>
        <div>
          <div class="pool-agent-name">${agent.name}</div>
          <div class="pool-agent-specialty">${agent.specialty}</div>
        </div>
      </div>
      <div class="pool-agent-tags">
        ${isCustom ? '<span class="pool-agent-tag custom-tag">Custom</span>' : '<span class="pool-agent-tag">Built-in</span>'}
        <span class="pool-agent-tag">Red Agent</span>
      </div>
    `;

    grid.appendChild(card);
  });
}

// ============ UTILITIES ============
function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

function animateNumber(elementId, start, end, duration) {
  const el = document.getElementById(elementId);
  if (!el) return;
  const startTime = performance.now();
  function update(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(start + (end - start) * eased);
    if (progress < 1) requestAnimationFrame(update);
  }
  requestAnimationFrame(update);
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span> ${message}`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(30px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}
