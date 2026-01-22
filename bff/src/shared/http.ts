import type { HttpRequest } from "@azure/functions";

export function getBearerToken(request: HttpRequest): string | null {
  const header = request.headers.get("authorization") ?? request.headers.get("Authorization");
  if (!header) {
    return null;
  }
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

export function jsonError(status: number, message: string, detail?: string) {
  const body = detail ? { error: message, detail } : { error: message };
  return { status, jsonBody: body };
}
