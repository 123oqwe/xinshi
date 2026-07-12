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

    const { name, type, config } = body as {
      name?: string;
      type?: string;
      config?: Record<string, unknown> & { field?: unknown; value?: unknown; list?: unknown };
    };

    if (!name || typeof name !== "string" || name.length < 1 || name.length > 200) {
      return NextResponse.json({ error: "name is required (1-200 chars)", code: "INVALID_NAME" }, { status: 400 });
    }

    const validTypes = ["threshold", "whitelist", "blacklist", "required_field"];
    if (!type || !validTypes.includes(type)) {
      return NextResponse.json({ error: `type must be one of: ${validTypes.join(", ")}`, code: "INVALID_TYPE" }, { status: 400 });
    }

    if (!config || typeof config !== "object") {
      return NextResponse.json({ error: "config must be an object", code: "INVALID_CONFIG" }, { status: 400 });
    }

    if (!config.field || typeof config.field !== "string") {
      return NextResponse.json({ error: "config.field is required", code: "INVALID_CONFIG_FIELD" }, { status: 400 });
    }

    // Type-specific config validation
    if (type === "threshold") {
      if (config.value === undefined || config.value === null) {
        return NextResponse.json({ error: "config.value is required for threshold rules", code: "INVALID_CONFIG_VALUE" }, { status: 400 });
      }
    }
    if (type === "whitelist" || type === "blacklist") {
      if (!Array.isArray(config.list) || !config.list.every((v: unknown) => typeof v === "string")) {
        return NextResponse.json({ error: "config.list must be a string array for whitelist/blacklist rules", code: "INVALID_CONFIG_LIST" }, { status: 400 });
      }
    }

    const rule = await prisma.rule.create({
      data: {
        orgId: org.id,
        name,
        type,
        config: JSON.stringify(config),
      },
    });

    return NextResponse.json({
      id: rule.id,
      orgId: rule.orgId,
      name: rule.name,
      type: rule.type,
      config,
      enabled: rule.enabled,
      createdAt: rule.createdAt,
    }, { status: 201 });
  } catch (err) {
    console.error("POST /api/rules error:", err);
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const org = await authenticate(request);
    if (!org) {
      return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
    }

    const rules = await prisma.rule.findMany({
      where: { orgId: org.id },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(rules.map(r => ({
      ...r,
      config: safeJsonParse(r.config, {}),
    })));
  } catch (err) {
    console.error("GET /api/rules error:", err);
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
  }
}
