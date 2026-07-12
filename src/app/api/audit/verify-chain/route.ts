import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate } from "@/lib/auth";
import { verifyChain } from "@/lib/hashchain";

export async function GET(request: NextRequest) {
  try {
    const org = await authenticate(request);
    if (!org) {
      return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
    }

    const orgId = org.id;

    const decisions = await prisma.decision.findMany({
      where: { orgId },
      orderBy: { createdAt: "asc" },
      select: {
        hash: true,
        prevHash: true,
        assistantId: true,
        decisionType: true,
        inputData: true,
        reasoningSummary: true,
        outputResult: true,
        timestamp: true,
      },
    });

    const chainDecisions = decisions.map(d => ({
      ...d,
      timestamp: d.timestamp.toISOString(),
    }));

    const result = verifyChain(chainDecisions);

    return NextResponse.json({
      valid: result.valid,
      totalDecisions: decisions.length,
      brokenAt: result.brokenAt,
    });
  } catch (err) {
    console.error("GET /api/audit/verify-chain error:", err);
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
  }
}
