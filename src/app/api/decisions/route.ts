import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate } from "@/lib/auth";
import { computeDecisionHash, GENESIS_HASH } from "@/lib/hashchain";
import { runVerifications, updateCreditScore } from "@/lib/verify";
import { parseJsonBody } from "@/lib/parseBody";
import { rateLimit } from "@/lib/rateLimit";

export async function POST(request: NextRequest) {
  try {
    // Rate limit: 30 decisions per IP per minute
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    if (!rateLimit(`decisions:${ip}`, 30, 60_000)) {
      return NextResponse.json({ error: "Rate limit exceeded", code: "RATE_LIMITED" }, { status: 429 });
    }

    const org = await authenticate(request);
    if (!org) {
      return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
    }

    const { data: body, error } = await parseJsonBody(request);
    if (error) return error;

    const { assistantId, decisionType, inputData, reasoningSummary, outputResult } = body as {
      assistantId?: string;
      decisionType?: string;
      inputData?: Record<string, unknown>;
      reasoningSummary?: string;
      outputResult?: Record<string, unknown>;
    };

    if (!assistantId || typeof assistantId !== "string") {
      return NextResponse.json({ error: "assistantId is required", code: "INVALID_ASSISTANT" }, { status: 400 });
    }
    if (!decisionType || typeof decisionType !== "string" || decisionType.length > 100) {
      return NextResponse.json({ error: "decisionType is required (max 100 chars)", code: "INVALID_TYPE" }, { status: 400 });
    }
    if (!reasoningSummary || typeof reasoningSummary !== "string" || reasoningSummary.length > 5000) {
      return NextResponse.json({ error: "reasoningSummary is required (max 5000 chars)", code: "INVALID_REASONING" }, { status: 400 });
    }
    if (inputData !== undefined && typeof inputData !== "object") {
      return NextResponse.json({ error: "inputData must be an object", code: "INVALID_INPUT" }, { status: 400 });
    }
    if (outputResult !== undefined && typeof outputResult !== "object") {
      return NextResponse.json({ error: "outputResult must be an object", code: "INVALID_OUTPUT" }, { status: 400 });
    }

    // Verify assistant belongs to this org
    const assistant = await prisma.aiAssistant.findFirst({
      where: { id: assistantId, orgId: org.id },
    });
    if (!assistant) {
      return NextResponse.json({ error: "Assistant not found in your organization", code: "ASSISTANT_NOT_FOUND" }, { status: 404 });
    }

    if (assistant.status === "suspended") {
      return NextResponse.json({ error: "Assistant is suspended due to low credit score", code: "ASSISTANT_SUSPENDED" }, { status: 403 });
    }

    const inputStr = inputData ? JSON.stringify(inputData) : "{}";
    const outputStr = outputResult ? JSON.stringify(outputResult) : "{}";
    const now = new Date();
    const timestampStr = now.toISOString();

    // Transaction: decision creation + verification + credit score update must be atomic
    const result = await prisma.$transaction(async (tx) => {
      // Get last decision hash for chain continuity
      const lastDecision = await tx.decision.findFirst({
        where: { orgId: org.id },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      });
      const prevHash = lastDecision ? lastDecision.hash : GENESIS_HASH;

      // Compute hash
      const hash = computeDecisionHash(prevHash, {
        assistantId,
        decisionType,
        inputData: inputStr,
        reasoningSummary,
        outputResult: outputStr,
        timestamp: timestampStr,
      });

      // Create decision record
      const decision = await tx.decision.create({
        data: {
          orgId: org.id,
          assistantId,
          decisionType,
          inputData: inputStr,
          reasoningSummary,
          outputResult: outputStr,
          hash,
          prevHash,
          timestamp: now,
        },
      });

      // Run verifications against org rules
      const inputObj = inputData || {};
      const outputObj = outputResult || {};
      const { results: verificationResults, worstResult } = await runVerifications(
        tx, decision.id, org.id, inputObj, outputObj
      );

      // Update credit score
      const newCreditScore = await updateCreditScore(tx, assistantId, decision.id, worstResult);

      return {
        id: decision.id,
        hash: decision.hash,
        prevHash: decision.prevHash,
        timestamp: decision.timestamp,
        verificationResults,
        worstResult,
        newCreditScore,
      };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("POST /api/decisions error:", err);
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const org = await authenticate(request);
    if (!org) {
      return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const assistantId = searchParams.get("assistantId");
    const limit = Math.max(1, Math.min(parseInt(searchParams.get("limit") || "50", 10) || 50, 200));
    const offset = Math.max(0, parseInt(searchParams.get("offset") || "0", 10) || 0);

    const where: { orgId: string; assistantId?: string } = { orgId: org.id };
    if (assistantId) where.assistantId = assistantId;

    const decisions = await prisma.decision.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
      skip: offset,
      include: {
        verifications: { select: { result: true, detail: true } },
        assistant: { select: { name: true } },
      },
    });

    return NextResponse.json(decisions.map(d => ({
      id: d.id,
      assistantId: d.assistantId,
      assistantName: d.assistant.name,
      decisionType: d.decisionType,
      hash: d.hash,
      prevHash: d.prevHash,
      timestamp: d.timestamp,
      verifications: d.verifications,
      worstResult: d.verifications.length === 0 ? "pass" :
        d.verifications.some(v => v.result === "violation") ? "violation" :
        d.verifications.some(v => v.result === "warning") ? "warning" : "pass",
    })));
  } catch (err) {
    console.error("GET /api/decisions error:", err);
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
  }
}
