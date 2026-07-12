import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateApiKey, hashApiKey } from "@/lib/hashchain";
import { parseJsonBody } from "@/lib/parseBody";
import { rateLimit } from "@/lib/rateLimit";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest) {
  try {
    // Rate limit: 5 registrations per IP per minute
    const ip = request.headers.get("x-forwarded-for") || "unknown";
    if (!rateLimit(`org-register:${ip}`, 5, 60_000)) {
      return NextResponse.json({ error: "Rate limit exceeded", code: "RATE_LIMITED" }, { status: 429 });
    }

    const { data: body, error } = await parseJsonBody(request);
    if (error) return error;

    const { name, industry, contactEmail } = body as {
      name?: string;
      industry?: string;
      contactEmail?: string;
    };

    if (!name || typeof name !== "string" || name.length < 2 || name.length > 200) {
      return NextResponse.json({ error: "name must be 2-200 characters", code: "INVALID_NAME" }, { status: 400 });
    }
    if (!industry || typeof industry !== "string" || industry.length > 100) {
      return NextResponse.json({ error: "industry is required (max 100 chars)", code: "INVALID_INDUSTRY" }, { status: 400 });
    }
    if (!contactEmail || typeof contactEmail !== "string" || !EMAIL_REGEX.test(contactEmail)) {
      return NextResponse.json({ error: "valid contactEmail is required", code: "INVALID_EMAIL" }, { status: 400 });
    }

    const apiKey = generateApiKey();
    const apiKeyHash = hashApiKey(apiKey);

    const org = await prisma.organization.create({
      data: { name, industry, contactEmail, apiKeyHash },
    });

    // Auto-create demo data so the user sees value immediately
    try {
      const { seedDemoData } = await import("@/lib/seed");
      await seedDemoData(org.id);
    } catch (e) {
      console.error("Seed demo data failed:", e);
    }

    const response = NextResponse.json({ id: org.id, name: org.name, apiKey }, { status: 201 });
    response.cookies.set("xinshi_api_key", apiKey, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 31536000,
      path: "/",
    });
    return response;
  } catch (err) {
    console.error("POST /api/organizations error:", err);
    return NextResponse.json({ error: "Internal server error", code: "INTERNAL" }, { status: 500 });
  }
}
