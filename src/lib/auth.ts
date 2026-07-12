import { NextRequest } from "next/server";
import { prisma } from "./prisma";
import { hashApiKey } from "./hashchain";

export async function authenticate(request: NextRequest) {
  // Try Bearer token first
  let apiKey: string | undefined;
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    apiKey = authHeader.slice(7);
  }

  // Fallback to cookie (for browser sessions)
  if (!apiKey) {
    const cookieKey = request.cookies.get("xinshi_api_key")?.value;
    if (cookieKey) apiKey = cookieKey;
  }

  if (!apiKey) return null;

  const hashed = hashApiKey(apiKey);
  const org = await prisma.organization.findUnique({
    where: { apiKeyHash: hashed },
  });
  return org;
}
