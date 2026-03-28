/**
 * BountyGuard Arena — Backend API Server
 * Proxies AI requests to Gemini API
 */

import express from 'express';
import cors from 'cors';
import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// ============ GEMINI SETUP ============
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

// ============ AGENT PROMPTS ============
const AGENT_SYSTEM_PROMPTS = {
  reentrancy_hunter: {
    name: "Reentrancy Hunter",
    redPhase: `You are an expert smart contract security auditor specializing in REENTRANCY attacks.
Analyze the following Solidity code and find ALL reentrancy vulnerabilities.

For each vulnerability found, respond in this exact JSON format:
{
  "findings": [
    {
      "name": "Short vulnerability name",
      "severity": "critical|high|medium|low",
      "description": "Detailed explanation of the vulnerability",
      "line": <approximate line number>,
      "poc": "Proof of concept exploit code",
      "fix": "How to fix this vulnerability"
    }
  ],
  "score": <0-100 quality score of the contract in this category>,
  "summary": "One line summary"
}

Focus ONLY on: reentrancy attacks, cross-function reentrancy, read-only reentrancy, and external call ordering issues.
If no vulnerabilities found in your category, return empty findings array with high score.
RESPOND ONLY WITH VALID JSON. No markdown, no explanation outside JSON.`,

    bluePhase: `You are a smart contract security VERIFIER. Another agent reported this finding:

FINDING: {finding}

From this Solidity code:
{code}

Your job: Try to DISPROVE this finding. Is it a false positive? Is the severity wrong?

Respond in JSON:
{
  "verdict": "confirm|challenge|correct_severity",
  "reasoning": "Why you think this finding is correct/incorrect",
  "correct_severity": "critical|high|medium|low (only if correcting severity)",
  "confidence": <0-100>
}

Be rigorous. Only challenge if you have strong evidence. RESPOND ONLY WITH VALID JSON.`
  },

  access_control: {
    name: "Access Control Auditor",
    redPhase: `You are an expert smart contract auditor specializing in ACCESS CONTROL vulnerabilities.
Analyze the following Solidity code for authorization and permission issues.

Respond in this exact JSON format:
{
  "findings": [
    {
      "name": "Short vulnerability name",
      "severity": "critical|high|medium|low",
      "description": "Detailed explanation",
      "line": <line number>,
      "poc": "Proof of concept",
      "fix": "How to fix"
    }
  ],
  "score": <0-100>,
  "summary": "One line summary"
}

Focus ONLY on: missing access controls, broken authorization, privilege escalation, unprotected functions, missing modifiers.
RESPOND ONLY WITH VALID JSON.`,

    bluePhase: `You are a smart contract security VERIFIER. Another agent reported this finding:

FINDING: {finding}

From this Solidity code:
{code}

Try to DISPROVE this finding or confirm it.

Respond in JSON:
{
  "verdict": "confirm|challenge|correct_severity",
  "reasoning": "Explanation",
  "correct_severity": "severity if correcting",
  "confidence": <0-100>
}
RESPOND ONLY WITH VALID JSON.`
  },

  logic_exploit: {
    name: "Logic Exploit Finder",
    redPhase: `You are an expert smart contract auditor specializing in BUSINESS LOGIC exploits.
Analyze the following Solidity code for logic flaws.

Respond in this exact JSON format:
{
  "findings": [
    {
      "name": "Short vulnerability name",
      "severity": "critical|high|medium|low",
      "description": "Detailed explanation",
      "line": <line number>,
      "poc": "Proof of concept",
      "fix": "How to fix"
    }
  ],
  "score": <0-100>,
  "summary": "One line summary"
}

Focus ONLY on: business logic bypass, state manipulation, race conditions, incorrect calculations, edge cases.
RESPOND ONLY WITH VALID JSON.`,

    bluePhase: `You are a smart contract security VERIFIER. Another agent reported this finding:

FINDING: {finding}

From this Solidity code:
{code}

Try to DISPROVE or confirm this finding.

Respond in JSON:
{
  "verdict": "confirm|challenge|correct_severity",
  "reasoning": "Explanation",
  "correct_severity": "severity if correcting",
  "confidence": <0-100>
}
RESPOND ONLY WITH VALID JSON.`
  },

  overflow_inspector: {
    name: "Overflow Inspector",
    redPhase: `You are an expert auditor specializing in INTEGER OVERFLOW/UNDERFLOW and math safety.
Analyze the following Solidity code.

Respond in this exact JSON format:
{
  "findings": [
    {
      "name": "Short vulnerability name",
      "severity": "critical|high|medium|low",
      "description": "Detailed explanation",
      "line": <line number>,
      "poc": "Proof of concept",
      "fix": "How to fix"
    }
  ],
  "score": <0-100>,
  "summary": "One line summary"
}

Focus ONLY on: integer overflow/underflow, unsafe math, precision loss, rounding errors, unchecked blocks.
Note: Solidity 0.8+ has built-in overflow checks, but unchecked blocks and casting can still cause issues.
RESPOND ONLY WITH VALID JSON.`,

    bluePhase: `You are a smart contract security VERIFIER. Another agent reported this finding:

FINDING: {finding}

From this Solidity code:
{code}

Try to DISPROVE or confirm.

Respond in JSON:
{
  "verdict": "confirm|challenge|correct_severity",
  "reasoning": "Explanation",
  "correct_severity": "severity if correcting",
  "confidence": <0-100>
}
RESPOND ONLY WITH VALID JSON.`
  },

  flash_loan: {
    name: "Flash Loan Attacker",
    redPhase: `You are an expert auditor specializing in FLASH LOAN attacks and DeFi exploits.
Analyze the following Solidity code.

Respond in this exact JSON format:
{
  "findings": [
    {
      "name": "Short vulnerability name",
      "severity": "critical|high|medium|low",
      "description": "Detailed explanation",
      "line": <line number>,
      "poc": "Proof of concept using flash loans",
      "fix": "How to fix"
    }
  ],
  "score": <0-100>,
  "summary": "One line summary"
}

Focus ONLY on: flash loan attack vectors, price manipulation via flash loans, oracle manipulation, liquidity pool exploits.
RESPOND ONLY WITH VALID JSON.`,

    bluePhase: `You are a VERIFIER. Another agent reported: {finding}
Code: {code}

Respond in JSON:
{
  "verdict": "confirm|challenge|correct_severity",
  "reasoning": "Explanation",
  "correct_severity": "severity if correcting",
  "confidence": <0-100>
}
RESPOND ONLY WITH VALID JSON.`
  },

  mev_frontrun: {
    name: "MEV & Frontrun Analyzer",
    redPhase: `You are an expert in MEV (Maximal Extractable Value) and FRONTRUNNING attacks.
Analyze the following Solidity code.

Respond in this exact JSON format:
{
  "findings": [
    {
      "name": "Short vulnerability name",
      "severity": "critical|high|medium|low",
      "description": "Detailed explanation",
      "line": <line number>,
      "poc": "How a MEV bot would exploit this",
      "fix": "How to fix"
    }
  ],
  "score": <0-100>,
  "summary": "One line summary"
}

Focus ONLY on: sandwich attacks, frontrunning opportunities, backrunning, mempool visibility risks, transaction ordering dependence.
RESPOND ONLY WITH VALID JSON.`,

    bluePhase: `You are a VERIFIER. Another agent reported: {finding}
Code: {code}

Respond in JSON:
{
  "verdict": "confirm|challenge|correct_severity",
  "reasoning": "Explanation",
  "correct_severity": "severity if correcting",
  "confidence": <0-100>
}
RESPOND ONLY WITH VALID JSON.`
  },

  gas_dos: {
    name: "Gas & DoS Specialist",
    redPhase: `You are an expert in GAS OPTIMIZATION and DENIAL-OF-SERVICE attacks on smart contracts.
Analyze the following Solidity code.

Respond in this exact JSON format:
{
  "findings": [
    {
      "name": "Short vulnerability name",
      "severity": "critical|high|medium|low",
      "description": "Detailed explanation",
      "line": <line number>,
      "poc": "How to trigger DoS",
      "fix": "How to fix"
    }
  ],
  "score": <0-100>,
  "summary": "One line summary"
}

Focus ONLY on: gas limit attacks, unbounded loops, block gas limit DoS, griefing attacks, pull vs push patterns.
RESPOND ONLY WITH VALID JSON.`,

    bluePhase: `You are a VERIFIER. Another agent reported: {finding}
Code: {code}

Respond in JSON:
{
  "verdict": "confirm|challenge|correct_severity",
  "reasoning": "Explanation",
  "correct_severity": "severity if correcting",
  "confidence": <0-100>
}
RESPOND ONLY WITH VALID JSON.`
  },

  proxy_upgrade: {
    name: "Proxy & Upgrade Auditor",
    redPhase: `You are an expert in PROXY PATTERNS and UPGRADE MECHANISM security.
Analyze the following Solidity code.

Respond in this exact JSON format:
{
  "findings": [
    {
      "name": "Short vulnerability name",
      "severity": "critical|high|medium|low",
      "description": "Detailed explanation",
      "line": <line number>,
      "poc": "Proof of concept",
      "fix": "How to fix"
    }
  ],
  "score": <0-100>,
  "summary": "One line summary"
}

Focus ONLY on: delegatecall issues, storage collision, uninitialized proxy, selfdestruct in implementation, upgrade authorization.
RESPOND ONLY WITH VALID JSON.`,

    bluePhase: `You are a VERIFIER. Another agent reported: {finding}
Code: {code}

Respond in JSON:
{
  "verdict": "confirm|challenge|correct_severity",
  "reasoning": "Explanation",
  "correct_severity": "severity if correcting",
  "confidence": <0-100>
}
RESPOND ONLY WITH VALID JSON.`
  },

  oracle_manipulator: {
    name: "Oracle Manipulator",
    redPhase: `You are an expert in ORACLE and PRICE FEED manipulation attacks.
Analyze the following Solidity code.

Respond in this exact JSON format:
{
  "findings": [
    {
      "name": "Short vulnerability name",
      "severity": "critical|high|medium|low",
      "description": "Detailed explanation",
      "line": <line number>,
      "poc": "How to manipulate the oracle/price",
      "fix": "How to fix"
    }
  ],
  "score": <0-100>,
  "summary": "One line summary"
}

Focus ONLY on: oracle manipulation, spot price reliance, TWAP attacks, stale price data, centralized oracle risks.
RESPOND ONLY WITH VALID JSON.`,

    bluePhase: `You are a VERIFIER. Another agent reported: {finding}
Code: {code}

Respond in JSON:
{
  "verdict": "confirm|challenge|correct_severity",
  "reasoning": "Explanation",
  "correct_severity": "severity if correcting",
  "confidence": <0-100>
}
RESPOND ONLY WITH VALID JSON.`
  },

  crosschain_bridge: {
    name: "Cross-chain Bridge Analyzer",
    redPhase: `You are an expert in CROSS-CHAIN and BRIDGE security vulnerabilities.
Analyze the following Solidity code.

Respond in this exact JSON format:
{
  "findings": [
    {
      "name": "Short vulnerability name",
      "severity": "critical|high|medium|low",
      "description": "Detailed explanation",
      "line": <line number>,
      "poc": "Proof of concept",
      "fix": "How to fix"
    }
  ],
  "score": <0-100>,
  "summary": "One line summary"
}

Focus ONLY on: replay attacks, message verification, bridge fund drainage, signature verification, cross-chain state inconsistency.
RESPOND ONLY WITH VALID JSON.`,

    bluePhase: `You are a VERIFIER. Another agent reported: {finding}
Code: {code}

Respond in JSON:
{
  "verdict": "confirm|challenge|correct_severity",
  "reasoning": "Explanation",
  "correct_severity": "severity if correcting",
  "confidence": <0-100>
}
RESPOND ONLY WITH VALID JSON.`
  }
};

// ============ ROUTES ============

/**
 * POST /api/analyze — Red Phase: Agent analyzes code
 * Body: { agentType: string, code: string }
 */
app.post('/api/analyze', async (req, res) => {
  try {
    const { agentType, code } = req.body;

    if (!code || !agentType) {
      return res.status(400).json({ error: 'Missing agentType or code' });
    }

    const agentPrompt = AGENT_SYSTEM_PROMPTS[agentType];
    if (!agentPrompt) {
      return res.status(400).json({ error: `Unknown agent type: ${agentType}` });
    }

    const prompt = `${agentPrompt.redPhase}\n\nSOLIDITY CODE TO ANALYZE:\n\`\`\`solidity\n${code}\n\`\`\``;

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    // Try to parse JSON from response
    let parsed;
    try {
      // Strip markdown code blocks if present
      const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      parsed = JSON.parse(cleaned);
    } catch (parseErr) {
      console.error('Failed to parse AI response:', text);
      parsed = {
        findings: [],
        score: 50,
        summary: 'Analysis completed but response format was unexpected',
        rawResponse: text,
      };
    }

    res.json({
      agent: agentType,
      agentName: agentPrompt.name,
      ...parsed,
    });
  } catch (err) {
    console.error('Analysis error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/challenge — Blue Phase: Agent challenges another's finding
 * Body: { challengerType: string, finding: object, code: string }
 */
app.post('/api/challenge', async (req, res) => {
  try {
    const { challengerType, finding, code } = req.body;

    if (!challengerType || !finding || !code) {
      return res.status(400).json({ error: 'Missing fields' });
    }

    const agentPrompt = AGENT_SYSTEM_PROMPTS[challengerType];
    if (!agentPrompt) {
      return res.status(400).json({ error: `Unknown agent type: ${challengerType}` });
    }

    const findingStr = JSON.stringify(finding, null, 2);
    const prompt = agentPrompt.bluePhase
      .replace('{finding}', findingStr)
      .replace('{code}', code);

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    let parsed;
    try {
      const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      parsed = JSON.parse(cleaned);
    } catch (parseErr) {
      parsed = {
        verdict: 'confirm',
        reasoning: 'Verification completed but response format was unexpected',
        confidence: 50,
      };
    }

    res.json({
      challenger: challengerType,
      challengerName: agentPrompt.name,
      targetFinding: finding.name,
      ...parsed,
    });
  } catch (err) {
    console.error('Challenge error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * POST /api/agents/custom — Add a new user-defined AI Red Agent
 * Body: { id: string, name: string, prompt: string }
 */
app.post('/api/agents/custom', (req, res) => {
  try {
    const { id, name, prompt } = req.body;
    if (!id || !name || !prompt) {
      return res.status(400).json({ error: 'Missing required custom agent fields' });
    }

    AGENT_SYSTEM_PROMPTS[id] = {
      name: name,
      redPhase: `${prompt}\n\nRespond in this exact JSON format:\n{ "findings": [{ "name": "Vulnerability name", "severity": "critical|high|medium|low", "description": "Details", "line": 0, "poc": "PoC", "fix": "Fix" }], "score": 50, "summary": "Summary" }\nRESPOND ONLY WITH VALID JSON.`,
      bluePhase: `You are a smart contract security VERIFIER. Another agent reported this finding:\n\nFINDING: {finding}\n\nFrom this Solidity code:\n{code}\n\nTry to DISPROVE or confirm this finding.\n\nRespond in JSON:\n{\n  "verdict": "confirm|challenge|correct_severity",\n  "reasoning": "Explanation",\n  "correct_severity": "severity if correcting",\n  "confidence": <0-100>\n}\nRESPOND ONLY WITH VALID JSON.`
    };

    res.json({ success: true, message: `Custom agent ${name} initialized in memory.` });
  } catch (err) {
    console.error('Custom agent err:', err.message);
    res.status(500).json({ error: err.message });
  }
});

/**
 * GET /api/agents — Return available agent types
 */
app.get('/api/agents', (req, res) => {
  const agents = Object.entries(AGENT_SYSTEM_PROMPTS).map(([key, val]) => ({
    id: key,
    name: val.name,
  }));
  res.json(agents);
});

/**
 * GET /api/health — Health check
 */
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', aiConfigured: !!process.env.GEMINI_API_KEY });
});

// ============ START ============
app.listen(PORT, () => {
  console.log(`🛡️  BountyGuard API Server running on http://localhost:${PORT}`);
  console.log(`🤖 Gemini AI: ${process.env.GEMINI_API_KEY ? 'Configured ✅' : 'Missing ❌'}`);
  console.log(`📡 Endpoints: /api/analyze, /api/challenge, /api/agents, /api/health`);
});
