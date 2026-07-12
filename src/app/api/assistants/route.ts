import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate } from "@/lib/auth";
import { parseJsonBody, safeJsonParse } from "@/lib/parseBody";

export async function POST(request: NextRequest) {
  try {
    const org = await authenticate(request);
    if (!org) {
      return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
    }

    const { data: body, error } = await parseJsonBody(request);
    if (error) return error;

    const { name, description, modelVersion, capabilities } = body as {
      name?: string;
      description?: string;
      modelVersion?: string;
      capabilities?: Record<string, unknown>;
    };

    if (!name || typeof name !== "string" || name.length < 1 || name.length > 200) {
      return NextResponse.json({ error: "name is required (1-200 chars)", code: "INVALID_NAME" }, { status: 400 });
    }
    if (!description || typeof description !== "string") {
      return NextResponse.json({ error: "description is required", code: "INVALID_DESC" }, { status: 400 });
    }
    if (!modelVersion || typeof modelVersion !== "string") {
      return NextResponse.json({ error: "modelVersion is required", code: "INVALID_MODEL" }, { status: 400 });
    }
    if (capabilities !== undefined) {
      if (typeof capabilities !== "object" || Array.isArray(capabilities) || capabilities === null) {
        return NextResponse.json({ error: "capabilities must be an object", code: "INVALID_CAPABILITIES" }, { status: 400 });
      }
    }

    const capsStr = capabilities ? JSON.stringify(capabilities) : "{}";

    const assistant = await prisma.aiAssistant.create({
      data: {
        orgId: org.id,
        name,
        description,
        modelVersion,
        capabilities: capsStr,
      },
    });

    return NextResponse.json({
      id: assistant.id,
      orgId: assistant.orgId,
      name: assistant.name,
      description: assistant.description,
      modelVersion: assistant.modelVersion,
      capabilities,
      creditScore: assistant.creditScore,
      status: assistant.status,
      createdAt: assistant.createdAt,
    }, { status: 201 });
  } catch (err) {
    console.error("POST /api/assistants error:", err);
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const org = await authenticate(request);
    if (!org) {
      return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
    }

    const assistants = await prisma.aiAssistant.findMany({
      where: { orgId: org.id },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(assistants.map(a => ({
      ...a,
      capabilities: safeJsonParse(a.capabilities, {}),
    })));
  } catch (err) {
    console.error("GET /api/assistants error:", err);
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
  }
}
