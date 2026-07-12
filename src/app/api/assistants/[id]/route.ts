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
    const assistant = await prisma.aiAssistant.findFirst({
      where: { id, orgId: org.id },
      include: {
        creditEvents: {
          orderBy: { createdAt: "desc" },
          take: 20,
          select: { id: true, delta: true, reason: true, createdAt: true },
        },
        decisions: {
          orderBy: { createdAt: "desc" },
          take: 10,
          include: {
            verifications: {
              select: { result: true, detail: true },
            },
          },
        },
      },
    });

    if (!assistant) {
      return NextResponse.json({ error: "Assistant not found", code: "NOT_FOUND" }, { status: 404 });
    }

    return NextResponse.json({
      ...assistant,
      capabilities: safeJsonParse(assistant.capabilities, {}),
    });
  } catch (err) {
    console.error("GET /api/assistants/[id] error:", err);
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
  }
}
