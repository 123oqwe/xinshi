import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate } from "@/lib/auth";
import { parseJsonBody } from "@/lib/parseBody";

/**
 * POST /api/decisions/:id/outcome
 * Submit post-decision outcome feedback.
 * This closes the trust loop: decision was made → what actually happened?
 *
 * Body: { outcome: "success" | "failure" | "partial", note?: string, amount?: number }
 *   - success: decision led to good result (amount = savings/gain, positive)
 *   - failure: decision led to bad result (amount = loss, negative)
 *   - partial: mixed result
 *
 * Credit score impact:
 *   success: +3
 *   failure: -8
 *   partial: -1
 */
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
    const { data: body, error } = await parseJsonBody(request);
    if (error) return error;

    const { outcome, note, amount } = body as {
      outcome?: string;
      note?: string;
      amount?: number;
    };

    const validOutcomes = ["success", "failure", "partial"];
    if (!outcome || !validOutcomes.includes(outcome)) {
      return NextResponse.json(
        { error: `outcome must be one of: ${validOutcomes.join(", ")}`, code: "INVALID_OUTCOME" },
        { status: 400 }
      );
    }

    // Find decision, verify ownership
    const decision = await prisma.decision.findFirst({
      where: { id, orgId: org.id },
      include: { assistant: true },
    });

    if (!decision) {
      return NextResponse.json({ error: "Decision not found", code: "NOT_FOUND" }, { status: 404 });
    }

    if (decision.outcome) {
      return NextResponse.json(
        { error: "Outcome already submitted for this decision", code: "OUTCOME_EXISTS" },
        { status: 409 }
      );
    }

    // Update decision with outcome
    await prisma.decision.update({
      where: { id },
      data: {
        outcome,
        outcomeNote: note || null,
        outcomeAmount: typeof amount === "number" ? amount : null,
        outcomeAt: new Date(),
      },
    });

    // Update credit score based on outcome
    const outcomeDelta = outcome === "success" ? 3 : outcome === "failure" ? -8 : -1;
    const assistant = decision.assistant;
    const oldScore = assistant.creditScore;
    const newScore = Math.max(0, Math.min(100, oldScore + outcomeDelta));
    const actualDelta = newScore - oldScore;

    await prisma.creditEvent.create({
      data: {
        assistantId: assistant.id,
        decisionId: id,
        delta: actualDelta,
        reason: `Decision outcome: ${outcome}${note ? ` — ${note}` : ""}`,
        source: "outcome",
      },
    });

    await prisma.aiAssistant.update({
      where: { id: assistant.id },
      data: {
        creditScore: newScore,
        status: newScore < 50 ? "suspended" : "active",
      },
    });

    return NextResponse.json({
      decisionId: id,
      outcome,
      creditDelta: actualDelta,
      newCreditScore: newScore,
    });
  } catch (err) {
    console.error("POST /api/decisions/:id/outcome error:", err);
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
  }
}
