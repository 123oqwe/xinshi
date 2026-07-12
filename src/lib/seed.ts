import { prisma } from "./prisma";
import { computeDecisionHash, GENESIS_HASH } from "./hashchain";
import { runVerifications, updateCreditScore } from "./verify";

/**
 * Auto-create demo data for a new organization.
 * Called right after org registration so the user sees value immediately.
 */
export async function seedDemoData(orgId: string) {
  // 1. Create demo assistant
  const assistant = await prisma.aiAssistant.create({
    data: {
      orgId,
      name: "采购决策AI",
      description: "负责供应商选择和采购金额审批",
      modelVersion: "gpt-4o",
      capabilities: JSON.stringify({ type: "procurement" }),
    },
  });

  // 2. Create two rules
  const rule1 = await prisma.rule.create({
    data: {
      orgId,
      name: "采购金额上限",
      type: "threshold",
      config: JSON.stringify({ field: "amount", operator: ">", value: 10000 }),
    },
  });
  const rule2 = await prisma.rule.create({
    data: {
      orgId,
      name: "供应商黑名单",
      type: "blacklist",
      config: JSON.stringify({ field: "supplier", list: ["blocked_co"] }),
    },
  });

  // 3. Create 4 demo decisions with outcomes
  const demoDecisions = [
    {
      type: "purchase",
      input: { amount: 5000, supplier: "acme" },
      reasoning: "金额5000，acme信誉良好，在预算范围内",
      output: { action: "approve" },
      outcome: "success" as const,
      outcomeNote: "按时交付，质量合格",
      outcomeAmount: 500,
    },
    {
      type: "purchase",
      input: { amount: 8000, supplier: "beta" },
      reasoning: "金额8000，beta是新供应商但报价有竞争力",
      output: { action: "approve" },
      outcome: "success" as const,
      outcomeNote: "交付略有延迟但质量达标",
      outcomeAmount: 200,
    },
    {
      type: "purchase",
      input: { amount: 15000, supplier: "gamma" },
      reasoning: "金额15000超出采购上限",
      output: { action: "approve" },
      outcome: "failure" as const,
      outcomeNote: "供应商跑路，全额损失",
      outcomeAmount: -15000,
    },
    {
      type: "purchase",
      input: { amount: 3000, supplier: "blocked_co" },
      reasoning: "供应商在黑名单中但AI未识别",
      output: { action: "approve" },
      outcome: "failure" as const,
      outcomeNote: "供应商欺诈，损失3000",
      outcomeAmount: -3000,
    },
  ];

  let prevHash = GENESIS_HASH;
  for (let i = 0; i < demoDecisions.length; i++) {
    const d = demoDecisions[i];
    const now = new Date(Date.now() - (demoDecisions.length - i) * 60000);
    const inputStr = JSON.stringify(d.input);
    const outputStr = JSON.stringify(d.output);
    const timestampStr = now.toISOString();

    const hash = computeDecisionHash(prevHash, {
      assistantId: assistant.id,
      decisionType: d.type,
      inputData: inputStr,
      reasoningSummary: d.reasoning,
      outputResult: outputStr,
      timestamp: timestampStr,
    });

    const decision = await prisma.decision.create({
      data: {
        orgId,
        assistantId: assistant.id,
        decisionType: d.type,
        inputData: inputStr,
        reasoningSummary: d.reasoning,
        outputResult: outputStr,
        hash,
        prevHash,
        timestamp: now,
        status: "confirmed",
        outcome: d.outcome,
        outcomeNote: d.outcomeNote,
        outcomeAmount: d.outcomeAmount,
        outcomeAt: new Date(now.getTime() + 86400000),
      },
    });

    // Run rule verifications
    const { worstResult } = await runVerifications(
      prisma, decision.id, orgId, d.input, d.output
    );

    // Credit from rules
    await updateCreditScore(prisma, assistant.id, decision.id, worstResult);

    // Credit from outcome (success +3, failure -8)
    const outcomeDelta = d.outcome === "success" ? 3 : d.outcome === "failure" ? -8 : 0;
    const asst = await prisma.aiAssistant.findUnique({ where: { id: assistant.id } });
    if (asst && outcomeDelta !== 0) {
      const newScore = Math.max(0, Math.min(100, asst.creditScore + outcomeDelta));
      const actualDelta = newScore - asst.creditScore;
      await prisma.creditEvent.create({
        data: {
          assistantId: assistant.id,
          decisionId: decision.id,
          delta: actualDelta,
          reason: `Decision outcome: ${d.outcome} (${d.outcomeNote})`,
          source: "outcome",
        },
      });
      await prisma.aiAssistant.update({
        where: { id: assistant.id },
        data: { creditScore: newScore, status: newScore < 50 ? "suspended" : "active" },
      });
    }

    prevHash = hash;
  }

  return { assistantId: assistant.id, ruleCount: 2, decisionCount: demoDecisions.length };
}
