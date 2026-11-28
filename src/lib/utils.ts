import crypto from "crypto";

export function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

export function makeToken(prefix: string, slugHint?: string): string {
  const clean = (slugHint || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  const rand = crypto.randomBytes(4).toString("hex");
  return clean ? `${clean}-${rand}` : `${prefix}-${rand}`;
}

export function makeTrackingCode(hint: string): string {
  const clean = hint
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 14);
  const rand = crypto.randomBytes(2).toString("hex");
  return clean ? `${clean}-${rand}` : `k-${rand}`;
}

export function sha256(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

export function generateOtp(): string {
  return String(crypto.randomInt(100000, 999999));
}

export function formatCurrency(cents: number): string {
  const dollars = cents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: dollars % 1 === 0 ? 0 : 2,
  }).format(dollars);
}

export function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

export function daysBetween(fromIso: string | Date, toDate = new Date()): number {
  const from = typeof fromIso === "string" ? new Date(fromIso) : fromIso;
  const diffMs = toDate.getTime() - from.getTime();
  return Math.floor(diffMs / 86_400_000);
}

export function isLikelyBotUserAgent(ua: string | null): boolean {
  if (!ua) return true;
  const lower = ua.toLowerCase();
  return /bot|crawl|spider|slurp|facebookexternalhit|linkedinbot|twitterbot|slackbot|whatsapp|preview|headless|curl|wget|python-requests|go-http-client/.test(
    lower
  );
}

export function getAppUrl(reqOrigin?: string): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  }
  if (reqOrigin) {
    return reqOrigin.replace(/\/+$/, "");
  }
  return "http://localhost:3000";
}

export function extractYouTubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url.trim());
    if (parsed.hostname.includes("youtu.be")) {
      return parsed.pathname.replace(/^\//, "").split("/")[0] || null;
    }
    const v = parsed.searchParams.get("v");
    if (v) return v;
    const match = parsed.pathname.match(/\/(?:shorts|embed|live)\/([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
}

export function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}
