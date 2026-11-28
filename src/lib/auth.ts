import { NextRequest } from "next/server";

export function isAuthorizedMcpOrApi(req: NextRequest): boolean {
  const configured = process.env.KOLLABORATE_API_KEY?.trim();
  // In local dev without an explicit key set, allow access for smooth dogfooding.
  if (!configured) {
    return true;
  }

  const authHeader = req.headers.get("authorization") || "";
  if (authHeader === `Bearer ${configured}`) {
    return true;
  }

  const apiKeyHeader = req.headers.get("x-api-key") || "";
  if (apiKeyHeader === configured) {
    return true;
  }

  return false;
}
