import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate } from "@/lib/auth";
import { verifyChain } from "@/lib/hashchain";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ orgId: string }> }
) {
  try {
    const org = await authenticate(request);
    if (!org) {
      return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
    }

    // Ignore path param orgId; use authenticated org.id for security
    const orgId = org.id;

    const [decisions, assistants, verifications, totalDecisions] = await Promise.all([
      prisma.decision.findMany({
        where: { orgId },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 10,
        include: {
          verifications: { select: { result: true } },
          assistant: { select: { name: true } },
        },
      }),
      prisma.aiAssistant.findMany({
        where: { orgId },
        orderBy: { creditScore: "desc" },
        select: { id: true, name: true, creditScore: true, status: true },
      }),
      prisma.verification.findMany({
        where: { decision: { orgId } },
        select: { result: true },
      }),
      prisma.decision.count({ where: { orgId } }),
    ]);

    const passCount = verifications.filter(v => v.result === "pass").length;
    const warningCount = verifications.filter(v => v.result === "warning").length;
    const violationCount = verifications.filter(v => v.result === "violation").length;
    const totalVerifications = verifications.length;
    const passRate = totalVerifications > 0 ? (passCount / totalVerifications) * 100 : 100;

    // Chain integrity: verify only the most recent 1000 decisions for performance.
    // For orgs with >1000 decisions, the first record's prevHash won't link to
    // GENESIS_HASH (expected); full verification is available via /api/audit/verify-chain.
    const recentForChain = await prisma.decision.findMany({
      where: { orgId },
      orderBy: { createdAt: "desc" },
      take: 1000,
      select: {
        hash: true, prevHash: true, assistantId: true, decisionType: true,
        inputData: true, reasoningSummary: true, outputResult: true, timestamp: true,
      },
    });
    const chainInput = recentForChain.reverse().map(d => ({
      ...d,
      timestamp: d.timestamp.toISOString(),
    }));
    const rawChainResult = verifyChain(chainInput);
    const chainValid = rawChainResult.valid ||
      (totalDecisions > chainInput.length && rawChainResult.brokenAt === 0);
    const chainBrokenAt = chainValid ? null : rawChainResult.brokenAt;

    const recentDecisions = decisions.map(d => {
      const vResults = d.verifications.map(v => v.result);
      const worst = vResults.includes("violation") ? "violation" :
        vResults.includes("warning") ? "warning" : "pass";
      return {
        id: d.id,
        assistantName: d.assistant.name,
        decisionType: d.decisionType,
        hash: d.hash,
        timestamp: d.timestamp,
        worstResult: worst,
      };
    });

    return NextResponse.json({
      totalDecisions,
      passCount,
      warningCount,
      violationCount,
      passRate: Math.round(passRate * 10) / 10,
      assistants,
      chainValid,
      chainBrokenAt,
      recentDecisions,
    });
  } catch (err) {
    console.error("GET /api/dashboard/[orgId] error:", err);
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
  }
}
