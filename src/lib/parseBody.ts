import { NextRequest, NextResponse } from "next/server";

export async function parseJsonBody<T = unknown>(request: NextRequest): Promise<{ data: T | null; error: NextResponse | null }> {
  try {
    const data = await request.json();
    return { data: data as T, error: null };
  } catch {
    return {
      data: null,
      error: NextResponse.json(
        { error: "Invalid JSON body", code: "INVALID_JSON" },
        { status: 400 }
      ),
    };
  }
}

export function safeJsonParse<T>(str: string, fallback: T): T {
  try {
    return JSON.parse(str) as T;
  } catch {
    return fallback;
  }
}
