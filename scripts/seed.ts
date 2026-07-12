#!/usr/bin/env npx tsx
/**
 * 信石种子数据脚本
 * 用法: npx tsx scripts/seed.ts
 */
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import path from "path";
import { computeDecisionHash, GENESIS_HASH, generateApiKey, hashApiKey } from "../src/lib/hashchain";

const dbPath = path.join(process.cwd(), "prisma", "dev.db");
const adapter = new PrismaBetterSqlite3({ url: dbPath });
const prisma = new PrismaClient({ adapter });

async function main() {
  await prisma.creditEvent.deleteMany({});
  await prisma.verification.deleteMany({});
  await prisma.decision.deleteMany({});
  await prisma.rule.deleteMany({});
  await prisma.aiAssistant.deleteMany({});
  await prisma.organization.deleteMany({});
  console.log("Cleared old data");

  const apiKey = generateApiKey();
  const org = await prisma.organization.create({
    data: { name: "Demo Tech", industry: "AI", contactEmail: "demo@xinshi.ai", apiKeyHash: hashApiKey(apiKey) },
  });
  console.log("Org:", org.id, "Key:", apiKey);

  const asst = await prisma.aiAssistant.create({
    data: { orgId: org.id, name: "Procurement AI", description: "Supplier selection", modelVersion: "gpt-4o", capabilities: '{"type":"procurement"}' },
  });

  const r1 = await prisma.rule.create({ data: { orgId: org.id, name: "Amount Limit", type: "threshold", config: '{"field":"amount","operator":">","value":10000}' } });
  const r2 = await prisma.rule.create({ data: { orgId: org.id, name: "Blacklist", type: "blacklist", config: '{"field":"supplier","list":["blocked_co"]}' } });

  const decisions = [
    { amount: 5000, supplier: "acme", reasoning: "acme good", action: "approve" },
    { amount: 8000, supplier: "beta", reasoning: "beta new", action: "approve" },
    { amount: 15000, supplier: "gamma", reasoning: "over limit", action: "approve" },
    { amount: 3000, supplier: "blocked_co", reasoning: "blacklisted", action: "reject" },
  ];

  let prevHash = GENESIS_HASH;
  for (let i = 0; i < decisions.length; i++) {
    const d = decisions[i];
    const now = new Date(Date.now() + i * 1000);
    const inputStr = JSON.stringify({ amount: d.amount, supplier: d.supplier });
    const outputStr = JSON.stringify({ action: d.action });
    const hash = computeDecisionHash(prevHash, { assistantId: asst.id, decisionType: "purchase", inputData: inputStr, reasoningSummary: d.reasoning, outputResult: outputStr, timestamp: now.toISOString() });
    const dec = await prisma.decision.create({ data: { orgId: org.id, assistantId: asst.id, decisionType: "purchase", inputData: inputStr, reasoningSummary: d.reasoning, outputResult: outputStr, hash, prevHash, timestamp: now } });

    let worst = "pass";
    for (const rule of [r1, r2]) {
      const cfg = JSON.parse(rule.config);
      let result = "pass", detail = "";
      if (rule.type === "threshold") { result = d.amount > cfg.value ? "violation" : "pass"; detail = `amount=${d.amount} ${result === "violation" ? ">" : "<="} ${cfg.value}`; }
      else if (rule.type === "blacklist") { result = cfg.list.includes(d.supplier) ? "violation" : "pass"; detail = `${d.supplier} ${result === "violation" ? "in" : "not in"} blacklist`; }
      await prisma.verification.create({ data: { decisionId: dec.id, ruleId: rule.id, result, detail } });
      if (result === "violation") worst = "violation";
    }

    const delta = worst === "pass" ? 1 : -10;
    const oldScore = asst.creditScore;
    const newScore = Math.max(0, Math.min(100, oldScore + delta));
    await prisma.creditEvent.create({ data: { assistantId: asst.id, decisionId: dec.id, delta: newScore - oldScore, reason: `Verification: ${worst}` } });
    asst.creditScore = newScore;
    await prisma.aiAssistant.update({ where: { id: asst.id }, data: { creditScore: newScore, status: newScore < 50 ? "suspended" : "active" } });
    prevHash = hash;
  }

  console.log("Seed complete. Final score:", asst.creditScore);
  console.log("ORG_ID=" + org.id);
  console.log("API_KEY=" + apiKey);
  console.log("ASST_ID=" + asst.id);
}

main().catch(console.error).finally(() => prisma.$disconnect());
