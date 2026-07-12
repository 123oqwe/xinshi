import { createHmac, randomBytes } from "crypto";

const CHAIN_SECRET = process.env.CHAIN_SECRET || randomBytes(32).toString("hex");

export const GENESIS_HASH = "genesis";

export function computeDecisionHash(
  prevHash: string,
  content: {
    assistantId: string;
    decisionType: string;
    inputData: string;
    reasoningSummary: string;
    outputResult: string;
    timestamp: string;
  }
): string {
  // Deterministic field order — no JSON.stringify key-order dependency
  const data = [
    prevHash,
    content.assistantId,
    content.decisionType,
    content.inputData,
    content.reasoningSummary,
    content.outputResult,
    content.timestamp,
  ].join("\n");
  return createHmac("sha256", CHAIN_SECRET).update(data).digest("hex");
}

export function generateApiKey(): string {
  return "xs_" + randomBytes(24).toString("hex");
}

export function hashApiKey(apiKey: string): string {
  const secret = process.env.API_KEY_HMAC_SECRET || CHAIN_SECRET;
  return createHmac("sha256", secret).update(apiKey).digest("hex");
}

export function verifyChain(
  decisions: Array<{
    hash: string;
    prevHash: string;
    assistantId: string;
    decisionType: string;
    inputData: string;
    reasoningSummary: string;
    outputResult: string;
    timestamp: string;
  }>
): { valid: boolean; brokenAt: number | null } {
  for (let i = 0; i < decisions.length; i++) {
    const d = decisions[i];
    const expectedPrev = i === 0 ? GENESIS_HASH : decisions[i - 1].hash;
    if (d.prevHash !== expectedPrev) {
      return { valid: false, brokenAt: i };
    }
    const recomputed = computeDecisionHash(d.prevHash, {
      assistantId: d.assistantId,
      decisionType: d.decisionType,
      inputData: d.inputData,
      reasoningSummary: d.reasoningSummary,
      outputResult: d.outputResult,
      timestamp: d.timestamp,
    });
    if (recomputed !== d.hash) {
      return { valid: false, brokenAt: i };
    }
  }
  return { valid: true, brokenAt: null };
}
