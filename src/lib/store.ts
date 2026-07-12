const ORG_ID_KEY = "xinshi_org_id";
const API_KEY_KEY = "xinshi_api_key";

export function getOrgId(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ORG_ID_KEY);
}

export function setOrgId(id: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(ORG_ID_KEY, id);
}

export function getApiKey(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(API_KEY_KEY);
}

export function setApiKey(key: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(API_KEY_KEY, key);
}

export function clearAuth(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(ORG_ID_KEY);
  localStorage.removeItem(API_KEY_KEY);
}

/** Authenticated fetch wrapper — adds Bearer token if available. */
export async function apiFetch(
  url: string,
  options: RequestInit = {}
): Promise<Response> {
  const apiKey = getApiKey();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((options.headers as Record<string, string>) || {}),
  };
  if (apiKey) {
    headers["Authorization"] = `Bearer ${apiKey}`;
  }
  return fetch(url, { ...options, headers });
}
