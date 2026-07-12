import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { authenticate } from "@/lib/auth";
import { parseJsonBody } from "@/lib/parseBody";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const org = await authenticate(request);
    if (!org) {
      return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
    }

    const { id } = await params;
    const rule = await prisma.rule.findFirst({
      where: { id, orgId: org.id },
    });
    if (!rule) {
      return NextResponse.json({ error: "Rule not found", code: "NOT_FOUND" }, { status: 404 });
    }

    const { data: body, error } = await parseJsonBody(request);
    if (error) return error;

    const { enabled, name } = body as { enabled?: boolean; name?: string };

    const data: { enabled?: boolean; name?: string } = {};
    if (typeof enabled === "boolean") data.enabled = enabled;
    if (typeof name === "string" && name.length >= 1 && name.length <= 200) data.name = name;

    const updated = await prisma.rule.update({
      where: { id },
      data,
    });

    return NextResponse.json(updated);
  } catch (err) {
    console.error("PATCH /api/rules/[id] error:", err);
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const org = await authenticate(request);
    if (!org) {
      return NextResponse.json({ error: "Unauthorized", code: "UNAUTHORIZED" }, { status: 401 });
    }

    const { id } = await params;
    const rule = await prisma.rule.findFirst({
      where: { id, orgId: org.id },
    });
    if (!rule) {
      return NextResponse.json({ error: "Rule not found", code: "NOT_FOUND" }, { status: 404 });
    }

    await prisma.rule.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("DELETE /api/rules/[id] error:", err);
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
  }
}
