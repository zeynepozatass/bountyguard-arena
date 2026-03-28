/**
 * BountyGuard Arena — Mock AI Agent Analysis Data
 * Pre-built vulnerability reports for demo purposes
 */

export const SAMPLE_CONTRACT = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

contract VulnerableVault {
    mapping(address => uint256) public balances;
    address public owner;
    bool public locked;

    constructor() {
        owner = msg.sender;
    }

    function deposit() external payable {
        balances[msg.sender] += msg.value;
    }

    // VULNERABLE: Reentrancy attack possible
    function withdraw(uint256 amount) external {
        require(balances[msg.sender] >= amount, "Insufficient balance");
        (bool success, ) = msg.sender.call{value: amount}("");
        require(success, "Transfer failed");
        balances[msg.sender] -= amount;
    }

    // VULNERABLE: No access control
    function setOwner(address _newOwner) external {
        owner = _newOwner;
    }

    // VULNERABLE: Integer overflow in older versions
    function addReward(address user, uint256 bonus) external {
        balances[user] += bonus;
    }

    // VULNERABLE: tx.origin authentication
    function emergencyWithdraw() external {
        require(tx.origin == owner, "Not owner");
        payable(owner).transfer(address(this).balance);
    }
}`;

export const AGENT_REPORTS = {
  agent1: {
    name: "Classic Vulnerability Scanner",
    icon: "🔴",
    specialty: "Reentrancy · Overflow · Access Control",
    scanSteps: [
      "Initializing static analysis engine...",
      "Parsing Solidity AST...",
      "Checking reentrancy patterns...",
      "Scanning access control modifiers...",
      "Analyzing external calls...",
      "Checking integer operations...",
      "Evaluating state variable ordering...",
      "Generating vulnerability report..."
    ],
    findings: [
      {
        name: "Reentrancy in withdraw()",
        severity: "critical",
        description: "The withdraw function updates balance AFTER external call. Attacker can recursively call withdraw() to drain the contract.",
        poc: `// Attack contract\ncontract Attacker {\n  VulnerableVault vault;\n  receive() external payable {\n    if(address(vault).balance > 0) {\n      vault.withdraw(1 ether);\n    }\n  }\n  function attack() external payable {\n    vault.deposit{value: 1 ether}();\n    vault.withdraw(1 ether);\n  }\n}`,
        line: 18,
        fix: "Use checks-effects-interactions pattern. Update balance before external call."
      },
      {
        name: "Missing Access Control on setOwner()",
        severity: "critical",
        description: "Anyone can call setOwner() and take ownership of the contract. No onlyOwner modifier.",
        poc: `// Anyone can call:\nvault.setOwner(attackerAddress);`,
        line: 24,
        fix: "Add onlyOwner modifier or require(msg.sender == owner)."
      },
      {
        name: "Unchecked addReward() — No Authorization",
        severity: "high",
        description: "addReward() allows anyone to inflate any user's balance without depositing real ETH.",
        poc: `vault.addReward(attacker, 1000 ether);`,
        line: 29,
        fix: "Add access control modifier. Only owner or authorized contracts should call this."
      }
    ],
    score: 89
  },

  agent2: {
    name: "Logic Bypass Analyst",
    icon: "🟠",
    specialty: "Business Logic · Front-running · State Manipulation",
    scanSteps: [
      "Loading business logic analyzer...",
      "Mapping state transitions...",
      "Analyzing function call sequences...",
      "Checking front-running vectors...",
      "Evaluating oracle dependencies...",
      "Testing edge cases...",
      "Analyzing MEV opportunities...",
      "Generating logic bypass report..."
    ],
    findings: [
      {
        name: "Front-running Risk on deposit/withdraw",
        severity: "medium",
        description: "Transactions visible in mempool. Attacker can sandwich attack large deposits/withdrawals for profit.",
        poc: `// Attacker monitors mempool for large deposits\n// Front-runs with their own deposit\n// Back-runs after large deposit manipulates state`,
        line: 13,
        fix: "Implement commit-reveal scheme or private mempool integration."
      },
      {
        name: "Race Condition in withdraw()",
        severity: "high",
        description: "Multiple withdraw calls can be submitted before state updates, leading to double-spending.",
        poc: `// Submit multiple withdraw txns in same block\nawait Promise.all([\n  vault.withdraw(balance),\n  vault.withdraw(balance)\n]);`,
        line: 18,
        fix: "Add reentrancy guard (nonReentrant modifier) and use checks-effects-interactions."
      },
      {
        name: "Owner Privilege Escalation Path",
        severity: "medium",
        description: "setOwner → emergencyWithdraw chain allows any attacker to drain all funds in 2 transactions.",
        poc: `// Step 1: Take ownership\nvault.setOwner(attacker);\n// Step 2: Drain all funds\nvault.emergencyWithdraw();`,
        line: 24,
        fix: "Add multisig or timelock for ownership transfers."
      }
    ],
    score: 73
  },

  agent3: {
    name: "Agent Attack Specialist",
    icon: "🟡",
    specialty: "Prompt Injection · Tool Misuse · Privilege Escalation",
    scanSteps: [
      "Initializing agent security scanner...",
      "Checking for proxy patterns...",
      "Analyzing upgrade mechanisms...",
      "Scanning for hidden admin functions...",
      "Testing authorization boundaries...",
      "Evaluating gas manipulation vectors...",
      "Checking denial-of-service patterns...",
      "Generating agent attack report..."
    ],
    findings: [
      {
        name: "tx.origin Authentication Bypass",
        severity: "critical",
        description: "emergencyWithdraw uses tx.origin instead of msg.sender. Phishing attack via malicious contract can drain funds.",
        poc: `// Malicious contract called by owner\ncontract Phishing {\n  function claimAirdrop() external {\n    // tx.origin == victim\n    vault.emergencyWithdraw();\n    // Funds sent to vault.owner\n  }\n}`,
        line: 34,
        fix: "Replace tx.origin with msg.sender for authentication."
      },
      {
        name: "No Emergency Pause Mechanism",
        severity: "medium",
        description: "Contract has no pause/unpause functionality. If vulnerability is exploited, there is no way to stop further damage.",
        poc: `// No way to stop ongoing attack\n// All funds at risk until contract is drained`,
        line: 1,
        fix: "Implement OpenZeppelin Pausable pattern with onlyOwner pause/unpause."
      }
    ],
    score: 67
  },

  agent4: {
    name: "Severity Scorer & PoC Generator",
    icon: "🟢",
    specialty: "Risk Assessment · Exploit Paths · Remediation",
    scanSteps: [
      "Aggregating findings from all agents...",
      "Calculating composite risk score...",
      "Mapping exploit dependency graphs...",
      "Estimating potential fund loss...",
      "Generating proof-of-concept chains...",
      "Creating remediation roadmap...",
      "Computing security grade...",
      "Finalizing comprehensive report..."
    ],
    findings: [
      {
        name: "Complete Fund Drain Exploit Chain",
        severity: "critical",
        description: "Combined exploit: setOwner() → emergencyWithdraw() allows anyone to drain 100% of contract funds in 2 txns. Estimated loss: ALL deposited ETH.",
        poc: `// Full exploit chain:\n// Gas cost: ~0.003 ETH\n// Time: < 1 block\n\nconst tx1 = await vault.setOwner(attacker);\nawait tx1.wait();\nconst tx2 = await vault.emergencyWithdraw();\nawait tx2.wait();\n// All funds now in attacker wallet`,
        line: 24,
        fix: "Priority: IMMEDIATE. Fix setOwner access control first, then fix reentrancy, then add pause mechanism."
      }
    ],
    score: 92,
    overallAssessment: {
      totalVulnerabilities: 8,
      critical: 3,
      high: 2,
      medium: 3,
      low: 0,
      securityScore: 23,
      grade: "D",
      estimatedRisk: "EXTREME — Contract is not safe for deployment",
      recommendation: "DO NOT deploy without fixing all Critical and High severity issues."
    }
  }
};

export const LEADERBOARD_DATA = [
  {
    rank: 1,
    name: "🟢 Severity Scorer",
    icon: "🟢",
    specialty: "Risk Assessment",
    audits: 142,
    avgScore: 91.3,
    winRate: "78%",
    earned: "234.5 MON",
    reputation: 94
  },
  {
    rank: 2,
    name: "🔴 Classic Scanner",
    icon: "🔴",
    specialty: "Reentrancy & Overflow",
    audits: 156,
    avgScore: 87.2,
    winRate: "65%",
    earned: "198.2 MON",
    reputation: 89
  },
  {
    rank: 3,
    name: "🟠 Logic Analyst",
    icon: "🟠",
    specialty: "Business Logic",
    audits: 128,
    avgScore: 79.8,
    winRate: "52%",
    earned: "145.8 MON",
    reputation: 76
  },
  {
    rank: 4,
    name: "🟡 Agent Attacker",
    icon: "🟡",
    specialty: "Agent Attacks",
    audits: 97,
    avgScore: 74.1,
    winRate: "41%",
    earned: "87.3 MON",
    reputation: 68
  }
];
