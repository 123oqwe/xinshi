import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate } from "@/lib/auth";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const org = await authenticate(request);
    if (!org) {
      return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
    }

    const { id } = await params;

    const assistant = await prisma.aiAssistant.findFirst({
      where: { id, orgId: org.id },
    });

    if (!assistant) {
      return NextResponse.json({ error: "Assistant not found", code: "NOT_FOUND" }, { status: 404 });
    }

    if (assistant.status !== "suspended") {
      return NextResponse.json({ error: "Assistant is not suspended", code: "NOT_SUSPENDED" }, { status: 400 });
    }

    const oldScore = assistant.creditScore;
    const updated = await prisma.aiAssistant.update({
      where: { id },
      data: { status: "active", creditScore: 60 },
    });

    // Find the last decision to attach the credit event to
    const lastDecision = await prisma.decision.findFirst({
      where: { assistantId: id },
      orderBy: { createdAt: "desc" },
    });

    if (lastDecision) {
      await prisma.creditEvent.create({
        data: {
          assistantId: id,
          decisionId: lastDecision.id,
          delta: 60 - oldScore,
          reason: "Manual reactivation by organization admin",
        },
      });
    }

    return NextResponse.json({
      id: updated.id,
      name: updated.name,
      creditScore: updated.creditScore,
      status: updated.status,
      message: "Assistant reactivated. Credit score reset to 60.",
    });
  } catch (err) {
    console.error("[assistants/reactivate] Unhandled error:", err);
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
  }
}
