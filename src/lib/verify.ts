import { PrismaClient } from "../generated/prisma/client";

type TxOrPrisma = PrismaClient | Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

export type VerificationResult = "pass" | "warning" | "violation";

export interface RuleConfig {
  field: string;
  operator?: ">" | "<" | ">=" | "<=" | "==" | "!=";
  value?: number | string;
  list?: string[];
}

function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  const parts = path.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (current && typeof current === "object" && part in current) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return current;
}

// Deep merge so nested fields from inputData are not overwritten by outputResult
function deepMerge(input: Record<string, unknown>, output: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = { ...input };
  for (const key of Object.keys(output)) {
    const outVal = output[key];
    const inVal = result[key];
    if (inVal && typeof inVal === "object" && !Array.isArray(inVal) && outVal && typeof outVal === "object" && !Array.isArray(outVal)) {
      result[key] = deepMerge(inVal as Record<string, unknown>, outVal as Record<string, unknown>);
    } else {
      result[key] = outVal;
    }
  }
  return result;
}

export function evaluateRule(
  ruleType: string,
  config: RuleConfig,
  inputData: Record<string, unknown>,
  outputResult: Record<string, unknown>
): { result: VerificationResult; detail: string } {
  const source = deepMerge(inputData, outputResult);
  const fieldValue = getNestedValue(source, config.field);

  switch (ruleType) {
    case "threshold": {
      if (fieldValue === undefined || fieldValue === null) {
        return { result: "warning", detail: `Field "${config.field}" is missing` };
      }
      const numValue = Number(fieldValue);
      if (isNaN(numValue)) {
        return { result: "warning", detail: `Field "${config.field}" is not a number` };
      }
      const threshold = Number(config.value);
      if (isNaN(threshold)) {
        return { result: "warning", detail: `Threshold value is not a number` };
      }
      const op = config.operator || ">";
      let exceeded = false;
      switch (op) {
        case ">": exceeded = numValue > threshold; break;
        case "<": exceeded = numValue < threshold; break;
        case ">=": exceeded = numValue >= threshold; break;
        case "<=": exceeded = numValue <= threshold; break;
        case "==": exceeded = numValue === threshold; break;
        case "!=": exceeded = numValue !== threshold; break;
      }
      if (exceeded) {
        return { result: "violation", detail: `${config.field}=${numValue} ${op} ${threshold}` };
      }
      return { result: "pass", detail: `${config.field}=${numValue} within threshold` };
    }

    case "whitelist": {
      if (fieldValue === undefined || fieldValue === null) {
        return { result: "warning", detail: `Field "${config.field}" is missing` };
      }
      const list = Array.isArray(config.list) ? config.list : [];
      if (!list.includes(String(fieldValue))) {
        return { result: "violation", detail: `${config.field}="${fieldValue}" not in whitelist` };
      }
      return { result: "pass", detail: `${config.field}="${fieldValue}" in whitelist` };
    }

    case "blacklist": {
      if (fieldValue === undefined || fieldValue === null) {
        return { result: "pass", detail: `Field "${config.field}" is missing, no blacklist match` };
      }
      const list = Array.isArray(config.list) ? config.list : [];
      if (list.includes(String(fieldValue))) {
        return { result: "violation", detail: `${config.field}="${fieldValue}" in blacklist` };
      }
      return { result: "pass", detail: `${config.field}="${fieldValue}" not in blacklist` };
    }

    case "required_field": {
      if (fieldValue === undefined || fieldValue === null || fieldValue === "") {
        return { result: "violation", detail: `Required field "${config.field}" is missing` };
      }
      return { result: "pass", detail: `Required field "${config.field}" present` };
    }

    default:
      return { result: "warning", detail: `Unknown rule type: ${ruleType}` };
  }
}

export async function runVerifications(
  tx: TxOrPrisma,
  decisionId: string,
  orgId: string,
  inputData: Record<string, unknown>,
  outputResult: Record<string, unknown>
): Promise<{ results: Array<{ ruleId: string; result: VerificationResult; detail: string }>; worstResult: VerificationResult }> {
  const rules = await tx.rule.findMany({
    where: { orgId, enabled: true },
  });

  const results: Array<{ ruleId: string; result: VerificationResult; detail: string }> = [];
  let worstResult: VerificationResult = "pass";

  for (const rule of rules) {
    let config: RuleConfig;
    try {
      config = JSON.parse(rule.config);
    } catch {
      results.push({ ruleId: rule.id, result: "warning", detail: "Invalid rule config JSON" });
      if (worstResult !== "violation") worstResult = "warning";
      continue;
    }

    const { result, detail } = evaluateRule(rule.type, config, inputData, outputResult);

    await tx.verification.create({
      data: {
        decisionId,
        ruleId: rule.id,
        result,
        detail,
      },
    });

    results.push({ ruleId: rule.id, result, detail });

    if (result === "violation") worstResult = "violation";
    else if (result === "warning" && worstResult !== "violation") worstResult = "warning";
  }

  return { results, worstResult };
}

export function creditDeltaForResult(result: VerificationResult): number {
  switch (result) {
    case "pass": return 1;
    case "warning": return -2;
    case "violation": return -10;
  }
}

export async function updateCreditScore(
  tx: TxOrPrisma,
  assistantId: string,
  decisionId: string,
  worstResult: VerificationResult
): Promise<number> {
  const delta = creditDeltaForResult(worstResult);
  const reason = `Decision verification: ${worstResult}`;

  const assistant = await tx.aiAssistant.findUnique({
    where: { id: assistantId },
  });

  if (!assistant) return 70;

  const oldScore = assistant.creditScore;
  const newScore = Math.max(0, Math.min(100, oldScore + delta));
  const actualDelta = newScore - oldScore;
  const newStatus = newScore < 50 ? "suspended" : "active";

  await tx.creditEvent.create({
    data: {
      assistantId,
      decisionId,
      delta: actualDelta,
      reason,
    },
  });

  await tx.aiAssistant.update({
    where: { id: assistantId },
    data: { creditScore: newScore, status: newStatus },
  });

  return newScore;
}
