import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate } from "@/lib/auth";
import { verifyChain } from "@/lib/hashchain";

/**
 * GET /api/audit/report
 * Returns a full human-readable audit report:
 * - Hash chain integrity
 * - Decision timeline (each decision with input→reasoning→output→verifications→outcome→credit impact)
 * - Assistant summary (credit score, total decisions, success/failure rate)
 */
export async function GET(request: NextRequest) {
  try {
    const org = await authenticate(request);
    if (!org) {
      return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
    }

    const orgId = org.id;

    const [decisions, assistants, chainRecords] = await Promise.all([
      prisma.decision.findMany({
        where: { orgId },
        orderBy: { createdAt: "asc" },
        include: {
          assistant: { select: { id: true, name: true } },
          verifications: {
            include: { rule: { select: { name: true, type: true } } },
          },
          creditEvents: {
            select: { delta: true, reason: true, source: true, createdAt: true },
            orderBy: { createdAt: "asc" },
          },
        },
      }),
      prisma.aiAssistant.findMany({
        where: { orgId },
        select: {
          id: true,
          name: true,
          modelVersion: true,
          creditScore: true,
          status: true,
          _count: { select: { decisions: true } },
        },
      }),
      prisma.decision.findMany({
        where: { orgId },
        orderBy: { createdAt: "asc" },
        select: {
          hash: true, prevHash: true, assistantId: true, decisionType: true,
          inputData: true, reasoningSummary: true, outputResult: true, timestamp: true,
        },
      }),
    ]);

    // Verify chain
    const chainResult = verifyChain(chainRecords.map(d => ({
      ...d, timestamp: d.timestamp.toISOString(),
    })));

    // Build decision timeline
    const timeline = decisions.map(d => ({
      id: d.id,
      timestamp: d.timestamp,
      assistantName: d.assistant.name,
      decisionType: d.decisionType,
      reasoningSummary: d.reasoningSummary,
      status: d.status,
      outcome: d.outcome,
      outcomeNote: d.outcomeNote,
      outcomeAmount: d.outcomeAmount,
      outcomeAt: d.outcomeAt,
      verifications: d.verifications.map(v => ({
        ruleName: v.rule.name,
        ruleType: v.rule.type,
        result: v.result,
        detail: v.detail,
      })),
      creditEvents: d.creditEvents.map(ce => ({
        delta: ce.delta,
        reason: ce.reason,
        source: ce.source,
      })),
      hash: d.hash.slice(0, 16) + "...",
    }));

    // Build assistant summary
    const assistantSummary = await Promise.all(assistants.map(async (a) => {
      const assistantDecisions = decisions.filter(d => d.assistantId === a.id);
      const successCount = assistantDecisions.filter(d => d.outcome === "success").length;
      const failureCount = assistantDecisions.filter(d => d.outcome === "failure").length;
      const totalOutcome = assistantDecisions.reduce((sum, d) => sum + (d.outcomeAmount || 0), 0);

      return {
        id: a.id,
        name: a.name,
        modelVersion: a.modelVersion,
        creditScore: a.creditScore,
        status: a.status,
        totalDecisions: a._count.decisions,
        successCount,
        failureCount,
        totalOutcomeAmount: totalOutcome,
      };
    }));

    // Summary stats
    const totalDecisions = decisions.length;
    const confirmedCount = decisions.filter(d => d.status === "confirmed").length;
    const successCount = decisions.filter(d => d.outcome === "success").length;
    const failureCount = decisions.filter(d => d.outcome === "failure").length;
    const totalLossAmount = decisions
      .filter(d => d.outcomeAmount && d.outcomeAmount < 0)
      .reduce((sum, d) => sum + (d.outcomeAmount || 0), 0);

    return NextResponse.json({
      organization: { id: org.id, name: org.name },
      generatedAt: new Date().toISOString(),
      chainIntegrity: {
        valid: chainResult.valid,
        totalDecisions: chainRecords.length,
        brokenAt: chainResult.brokenAt,
      },
      summary: {
        totalDecisions,
        confirmedDecisions: confirmedCount,
        successCount,
        failureCount,
        pendingOutcomeCount: totalDecisions - successCount - failureCount,
        totalLossAmount: Math.abs(totalLossAmount),
      },
      assistants: assistantSummary,
      timeline,
    });
  } catch (err) {
    console.error("GET /api/audit/report error:", err);
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
  }
}
