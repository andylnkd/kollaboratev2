import { NextRequest, NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";

export type AppRole = "operator" | "brand" | "creator";
export type AppPlan = "free" | "pilot" | "pro";

export interface ViewerContext {
  clerkConfigured: boolean;
  isAuthenticated: boolean;
  userId: string | null;
  email: string | null;
  name: string | null;
  role: AppRole;
  plan: AppPlan;
  isOperator: boolean;
  isPaid: boolean;
}

function cleanEnv(value: string | undefined): string {
  if (!value) return "";
  return value.trim().replace(/^["']|["']$/g, "");
}

/**
 * Reads the Clerk publishable key strictly at runtime (dynamic key lookup prevents
 * Next.js/Turbopack from statically inlining an empty string during Docker CI builds).
 */
export function getClerkPublishableKey(): string {
  const runtimeEnv = process.env;
  const publicKeyName = ["NEXT_PUBLIC", "CLERK_PUBLISHABLE_KEY"].join("_");
  const fromNextPublic = cleanEnv(runtimeEnv[publicKeyName]);
  if (fromNextPublic) return fromNextPublic;
  return cleanEnv(runtimeEnv["CLERK_PUBLISHABLE_KEY"]);
}

export function getClerkSecretKey(): string {
  return cleanEnv(process.env["CLERK_SECRET_KEY"]);
}

export function isClerkConfigured(): boolean {
  const pub = getClerkPublishableKey();
  const sec = getClerkSecretKey();
  return (
    /^pk_(live|test)_[A-Za-z0-9+/=_-]{10,}$/.test(pub) &&
    /^sk_(live|test)_[A-Za-z0-9+/=_-]{10,}$/.test(sec)
  );
}

export function getOperatorEmails(): string[] {
  const raw = cleanEnv(process.env["OPERATOR_EMAILS"]);
  if (!raw) return [];
  return raw
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

function isLocalOpsBypassEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    cleanEnv(process.env["ALLOW_LOCAL_OPS_BYPASS"]) === "true"
  );
}

/**
 * Resolves the current Clerk session, role (operator | brand | creator),
 * and subscription plan (free | pilot | pro).
 */
export async function getCurrentViewer(): Promise<ViewerContext> {
  const clerkConfigured = isClerkConfigured();

  if (!clerkConfigured) {
    if (isLocalOpsBypassEnabled()) {
      return {
        clerkConfigured: false,
        isAuthenticated: true,
        userId: "local_operator",
        email: "operator@localhost",
        name: "Local Operator",
        role: "operator",
        plan: "pro",
        isOperator: true,
        isPaid: true,
      };
    }

    return {
      clerkConfigured: false,
      isAuthenticated: false,
      userId: null,
      email: null,
      name: null,
      role: "brand",
      plan: "free",
      isOperator: false,
      isPaid: false,
    };
  }

  try {
    const session = await auth();
    if (!session.userId) {
      return {
        clerkConfigured: true,
        isAuthenticated: false,
        userId: null,
        email: null,
        name: null,
        role: "brand",
        plan: "free",
        isOperator: false,
        isPaid: false,
      };
    }

    const user = await currentUser();
    const email =
      user?.primaryEmailAddress?.emailAddress?.toLowerCase() ||
      user?.emailAddresses?.[0]?.emailAddress?.toLowerCase() ||
      null;
    const name =
      [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
      user?.username ||
      email ||
      "Member";

    const meta = (user?.publicMetadata || {}) as Record<string, unknown>;
    const operatorEmails = getOperatorEmails();
    const isOperator =
      meta.role === "operator" || Boolean(email && operatorEmails.includes(email));

    const role: AppRole = isOperator
      ? "operator"
      : meta.role === "creator"
        ? "creator"
        : "brand";

    const rawPlan = meta.plan;
    const plan: AppPlan = isOperator
      ? "pro"
      : rawPlan === "pro" || rawPlan === "pilot"
        ? rawPlan
        : "free";

    return {
      clerkConfigured: true,
      isAuthenticated: true,
      userId: session.userId,
      email,
      name,
      role,
      plan,
      isOperator,
      isPaid: isOperator || plan === "pilot" || plan === "pro",
    };
  } catch (err) {
    console.error("[AUTH_VIEWER_ERROR]", err);
    return {
      clerkConfigured,
      isAuthenticated: false,
      userId: null,
      email: null,
      name: null,
      role: "brand",
      plan: "free",
      isOperator: false,
      isPaid: false,
    };
  }
}

/**
 * Server Component guard for /ops and /ops/* routes.
 * Fails closed whenever Clerk is not configured or the signed-in user is not an operator.
 */
export async function requireOperatorPage(currentPath = "/ops"): Promise<ViewerContext> {
  const viewer = await getCurrentViewer();

  if (!viewer.clerkConfigured && !viewer.isOperator) {
    redirect("/sign-in?reason=clerk_setup");
  }

  if (!viewer.isAuthenticated) {
    redirect(`/sign-in?redirect_url=${encodeURIComponent(currentPath)}`);
  }

  if (!viewer.isOperator) {
    redirect("/app?notice=operator_only");
  }

  return viewer;
}

/**
 * Server Component guard for /app (Brand SaaS Workspace).
 */
export async function requireCustomerPage(currentPath = "/app"): Promise<ViewerContext> {
  const viewer = await getCurrentViewer();

  if (!viewer.clerkConfigured && !viewer.isAuthenticated) {
    redirect("/sign-in?reason=clerk_setup");
  }

  if (!viewer.isAuthenticated) {
    redirect(`/sign-in?redirect_url=${encodeURIComponent(currentPath)}`);
  }

  return viewer;
}

/**
 * Strict Bearer / x-api-key check for MCP and automated harnesses.
 * Fails closed in production if KOLLABORATE_API_KEY is unset.
 */
export function hasValidApiKey(req: NextRequest): boolean {
  const configured = cleanEnv(process.env["KOLLABORATE_API_KEY"]);
  if (!configured) {
    return false;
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

export function isAuthorizedMcpOrApi(req: NextRequest): boolean {
  const configured = cleanEnv(process.env["KOLLABORATE_API_KEY"]);
  if (!configured) {
    return process.env.NODE_ENV !== "production";
  }
  return hasValidApiKey(req);
}

/**
 * API route guard for Operator endpoints (/api/campaigns, /api/deals, /api/voices/audit).
 * Permits either a valid Bearer KOLLABORATE_API_KEY or an authenticated Clerk operator.
 */
export async function requireOperatorApi(
  req: NextRequest
): Promise<{ ok: true; viewer: ViewerContext | null } | { ok: false; response: NextResponse }> {
  if (hasValidApiKey(req)) {
    return { ok: true, viewer: null };
  }

  const viewer = await getCurrentViewer();
  if (viewer.isOperator) {
    return { ok: true, viewer };
  }

  if (!viewer.isAuthenticated) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Authentication required. Sign in as an operator." },
        { status: 401 }
      ),
    };
  }

  return {
    ok: false,
    response: NextResponse.json(
      { error: "Operator access required for this endpoint." },
      { status: 403 }
    ),
  };
}

/**
 * API route guard for authenticated Customer/Member endpoints (e.g., /api/explore/ping).
 */
export async function requireSignedInApi(
  req: NextRequest
): Promise<{ ok: true; viewer: ViewerContext | null } | { ok: false; response: NextResponse }> {
  if (hasValidApiKey(req)) {
    return { ok: true, viewer: null };
  }

  const viewer = await getCurrentViewer();
  if (viewer.isAuthenticated) {
    return { ok: true, viewer };
  }

  return {
    ok: false,
    response: NextResponse.json(
      { error: "Sign in to access full company search and live site verification." },
      { status: 401 }
    ),
  };
}
