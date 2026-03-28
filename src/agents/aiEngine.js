/**
 * BountyGuard Arena — AI Engine
 * Handles Red Phase (attack) and Blue Phase (cross-validation) API calls
 */

const API_BASE = '/api';

/**
 * Red Phase: Agent analyzes Solidity code for vulnerabilities
 * @param {string} agentType - Agent ID from pool
 * @param {string} code - Solidity source code
 * @returns {Object} { findings, score, summary }
 */
export async function analyzeWithAgent(agentType, code) {
  try {
    const res = await fetch(`${API_BASE}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agentType, code }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${res.status}`);
    }

    return await res.json();
  } catch (err) {
    console.error(`AI Analysis failed for ${agentType}:`, err.message);
    // Return fallback
    return {
      agent: agentType,
      findings: [],
      score: 50,
      summary: `Analysis failed: ${err.message}`,
      error: true,
    };
  }
}

/**
 * Blue Phase: Agent challenges another agent's finding
 * @param {string} challengerType - Challenger agent ID
 * @param {Object} finding - The finding to challenge
 * @param {string} code - Original Solidity code
 * @returns {Object} { verdict, reasoning, confidence }
 */
export async function challengeFinding(challengerType, finding, code) {
  try {
    const res = await fetch(`${API_BASE}/challenge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ challengerType, finding, code }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `HTTP ${res.status}`);
    }

    return await res.json();
  } catch (err) {
    console.error(`Challenge failed:`, err.message);
    return {
      verdict: 'confirm',
      reasoning: `Challenge failed: ${err.message}`,
      confidence: 50,
      error: true,
    };
  }
}

/**
 * Check if AI backend is available
 */
export async function checkAIHealth() {
  try {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) return false;
    const data = await res.json();
    return data.status === 'ok' && data.aiConfigured;
  } catch {
    return false;
  }
}
