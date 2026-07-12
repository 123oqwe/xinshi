import { createHash, randomBytes } from "crypto";

/**
 * 合规电子存证方案
 *
 * 不使用 HMAC 链（web3 范式），改用：
 * 1. SHA-256 数据指纹 — 每条决策独立计算摘要，不加服务器密钥
 *    依据：《电子签名法》第十三条，数据电文可作为证据
 * 2. 服务器时间戳 — 记录接收时间
 * 3. 操作日志 — 所有操作不可删除，只能追加
 *
 * 法律依据：
 * - 《中华人民共和国电子签名法》第十三条：电子签名同时符合下列条件的，视为可靠的电子签名
 * - 《最高人民法院关于民事诉讼证据的若干规定》第十四条：电子数据包括网页、博客、手机短信、
 *   电子邮件、即时通信、用户注册信息、电子交易记录等
 * - GB/T 25064-2010《信息安全技术 公钥基础设施电子签名格式规范》
 */

export const GENESIS_HASH = "genesis";

/**
 * 计算决策数据的 SHA-256 摘要（数据指纹）
 * 不使用 HMAC/服务器密钥 — 摘要是数据本身的特征，任何人都可以用同样算法验证
 */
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
  const data = [
    prevHash,
    content.assistantId,
    content.decisionType,
    content.inputData,
    content.reasoningSummary,
    content.outputResult,
    content.timestamp,
  ].join("\n");
  return createHash("sha256").update(data).digest("hex");
}

export function generateApiKey(): string {
  return "xs_" + randomBytes(24).toString("hex");
}

/**
 * API Key 存储 — 用 SHA-256 单向哈希
 * 不加服务器密钥（HMAC），因为 API Key 本身有足够熵（192 bit）
 */
export function hashApiKey(apiKey: string): string {
  return createHash("sha256").update(apiKey).digest("hex");
}

/**
 * 验证决策记录链完整性
 * 检查：每条记录的 hash 可由其内容重新计算，且 prevHash 正确指向上一条
 */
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
