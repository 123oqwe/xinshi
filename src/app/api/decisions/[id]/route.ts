import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate } from "@/lib/auth";
import { safeJsonParse } from "@/lib/parseBody";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const org = await authenticate(request);
    if (!org) {
      return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
    }

    const { id } = await params;
    const decision = await prisma.decision.findFirst({
      where: { id, orgId: org.id },
      include: {
        verifications: {
          include: { rule: { select: { name: true, type: true } } },
        },
        creditEvents: {
          select: { id: true, delta: true, reason: true, createdAt: true },
        },
        assistant: {
          select: { id: true, name: true, creditScore: true, status: true },
        },
      },
    });

    if (!decision) {
      return NextResponse.json({ error: "Decision not found", code: "NOT_FOUND" }, { status: 404 });
    }

    return NextResponse.json({
      id: decision.id,
      orgId: decision.orgId,
      assistant: decision.assistant,
      decisionType: decision.decisionType,
      inputData: safeJsonParse(decision.inputData, {}),
      reasoningSummary: decision.reasoningSummary,
      outputResult: safeJsonParse(decision.outputResult, {}),
      hash: decision.hash,
      prevHash: decision.prevHash,
      timestamp: decision.timestamp,
      createdAt: decision.createdAt,
      verifications: decision.verifications,
      creditEvents: decision.creditEvents,
    });
  } catch (err) {
    console.error("GET /api/decisions/[id] error:", err);
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
  }
}
