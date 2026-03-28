/**
 * BountyGuard Arena — Agent Pool
 * 10 specialized Red Agents with distinct attack vectors
 */

export const AGENT_POOL = [
  {
    id: 'reentrancy_hunter',
    name: 'Reentrancy Hunter',
    icon: '🔴',
    color: '#ef4444',
    colorRgb: '239, 68, 68',
    specialty: 'Reentrancy · External Call Safety',
    description: 'Hunts for reentrancy vulnerabilities and unsafe external calls',
    scanSteps: [
      'Initializing reentrancy detection engine...',
      'Parsing contract call graph...',
      'Tracing external call sequences...',
      'Checking state updates after calls...',
      'Testing cross-function reentrancy...',
      'Analyzing callback patterns...',
      'Generating reentrancy report...',
    ],
  },
  {
    id: 'access_control',
    name: 'Access Control Auditor',
    icon: '🟠',
    color: '#fb923c',
    colorRgb: '251, 146, 60',
    specialty: 'Authorization · Privilege Escalation',
    description: 'Finds missing access controls and permission flaws',
    scanSteps: [
      'Loading access control analyzer...',
      'Mapping function visibility...',
      'Scanning modifier usage...',
      'Checking owner patterns...',
      'Testing privilege escalation paths...',
      'Analyzing role-based access...',
      'Generating access control report...',
    ],
  },
  {
    id: 'logic_exploit',
    name: 'Logic Exploit Finder',
    icon: '🟡',
    color: '#facc15',
    colorRgb: '250, 204, 21',
    specialty: 'Business Logic · State Manipulation',
    description: 'Discovers business logic flaws and state manipulation attacks',
    scanSteps: [
      'Initializing logic analyzer...',
      'Mapping state transitions...',
      'Analyzing function call sequences...',
      'Testing edge case scenarios...',
      'Checking invariant violations...',
      'Simulating attack sequences...',
      'Generating logic exploit report...',
    ],
  },
  {
    id: 'overflow_inspector',
    name: 'Overflow Inspector',
    icon: '🟢',
    color: '#22c55e',
    colorRgb: '34, 197, 94',
    specialty: 'Integer Overflow · Math Safety',
    description: 'Detects integer overflow/underflow and math precision issues',
    scanSteps: [
      'Loading math safety analyzer...',
      'Scanning arithmetic operations...',
      'Checking unchecked blocks...',
      'Testing type casting safety...',
      'Analyzing precision loss...',
      'Evaluating rounding errors...',
      'Generating overflow report...',
    ],
  },
  {
    id: 'flash_loan',
    name: 'Flash Loan Attacker',
    icon: '🔵',
    color: '#3b82f6',
    colorRgb: '59, 130, 246',
    specialty: 'Flash Loan · Price Manipulation',
    description: 'Simulates flash loan attacks and price manipulation vectors',
    scanSteps: [
      'Initializing flash loan simulator...',
      'Analyzing token flow patterns...',
      'Checking price dependencies...',
      'Testing multi-protocol interactions...',
      'Simulating flash loan attack chain...',
      'Estimating potential fund drainage...',
      'Generating flash loan report...',
    ],
  },
  {
    id: 'mev_frontrun',
    name: 'MEV & Frontrun Analyzer',
    icon: '🟣',
    color: '#a855f7',
    colorRgb: '168, 85, 247',
    specialty: 'Sandwich Attack · Transaction Ordering',
    description: 'Identifies MEV extraction opportunities and frontrunning risks',
    scanSteps: [
      'Loading MEV analysis engine...',
      'Scanning mempool-visible operations...',
      'Identifying sandwich attack vectors...',
      'Checking transaction ordering dependence...',
      'Analyzing slippage vulnerabilities...',
      'Testing commit-reveal patterns...',
      'Generating MEV report...',
    ],
  },
  {
    id: 'gas_dos',
    name: 'Gas & DoS Specialist',
    icon: '⚪',
    color: '#94a3b8',
    colorRgb: '148, 163, 184',
    specialty: 'Gas Limit · Denial of Service',
    description: 'Finds gas limit attacks and denial-of-service vulnerabilities',
    scanSteps: [
      'Initializing gas analysis...',
      'Scanning loop patterns...',
      'Checking array iterations...',
      'Testing gas limit edge cases...',
      'Analyzing blocking patterns...',
      'Estimating gas consumption peaks...',
      'Generating DoS report...',
    ],
  },
  {
    id: 'proxy_upgrade',
    name: 'Proxy & Upgrade Auditor',
    icon: '🟤',
    color: '#a16207',
    colorRgb: '161, 98, 7',
    specialty: 'Delegatecall · Storage Collision',
    description: 'Audits proxy patterns and upgrade mechanism safety',
    scanSteps: [
      'Loading proxy pattern detector...',
      'Analyzing delegatecall usage...',
      'Checking storage layout...',
      'Testing initialization patterns...',
      'Scanning upgrade authorization...',
      'Verifying implementation integrity...',
      'Generating proxy audit report...',
    ],
  },
  {
    id: 'oracle_manipulator',
    name: 'Oracle Manipulator',
    icon: '🔶',
    color: '#f97316',
    colorRgb: '249, 115, 22',
    specialty: 'Price Feed · TWAP Attack',
    description: 'Tests oracle manipulation and price feed attack vectors',
    scanSteps: [
      'Initializing oracle analysis...',
      'Scanning price feed sources...',
      'Testing spot price reliance...',
      'Simulating TWAP manipulation...',
      'Checking oracle freshness...',
      'Analyzing multi-source verification...',
      'Generating oracle report...',
    ],
  },
  {
    id: 'crosschain_bridge',
    name: 'Cross-chain Analyzer',
    icon: '🔷',
    color: '#06b6d4',
    colorRgb: '6, 182, 212',
    specialty: 'Bridge Security · Replay Attack',
    description: 'Analyzes cross-chain vulnerabilities and bridge exploits',
    scanSteps: [
      'Loading bridge security scanner...',
      'Analyzing message verification...',
      'Checking replay protection...',
      'Testing signature validation...',
      'Scanning cross-chain state sync...',
      'Evaluating bridge fund safety...',
      'Generating bridge report...',
    ],
  },
];

/**
 * Select agents based on count needed
 * @param {number} count - How many agents to select (3-6)
 * @returns {Array} Selected agents
 */
export function selectAgents(count = 4) {
  const clamped = Math.max(3, Math.min(6, count));
  const shuffled = [...AGENT_POOL].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, clamped);
}

/**
 * Get agent by ID
 */
export function getAgentById(id) {
  return AGENT_POOL.find(a => a.id === id);
}
