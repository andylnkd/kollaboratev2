import { NextFetchEvent, NextRequest, NextResponse } from "next/server";
import { clerkMiddleware } from "@clerk/nextjs/server";

const defaultClerkMiddleware = clerkMiddleware();

function hasValidRuntimeClerkKeys(): boolean {
  const runtimeEnv = process.env;
  const publicKeyName = ["NEXT_PUBLIC", "CLERK_PUBLISHABLE_KEY"].join("_");
  const publishableKey = (
    runtimeEnv[publicKeyName] ||
    runtimeEnv["CLERK_PUBLISHABLE_KEY"] ||
    ""
  ).trim();
  const secretKey = (runtimeEnv["CLERK_SECRET_KEY"] || "").trim();
  return (
    /^pk_(live|test)_[A-Za-z0-9+/=_-]{10,}$/.test(publishableKey) &&
    /^sk_(live|test)_[A-Za-z0-9+/=_-]{10,}$/.test(secretKey)
  );
}

/**
 * Next.js 16 Proxy (replaces middleware.ts).
 * Validates runtime Clerk keys before delegating to Clerk middleware and fails
 * safely instead of crashing public routes if a key is missing or malformed.
 */
export default async function proxy(req: NextRequest, event: NextFetchEvent) {
  if (!hasValidRuntimeClerkKeys()) {
    return NextResponse.next();
  }
  try {
    return await defaultClerkMiddleware(req, event);
  } catch (err) {
    console.error("[CLERK_PROXY_ERROR]", err);
    return NextResponse.next();
  }
}

export const config = {
  matcher: [
    // Skip Next.js internals and static assets unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
    // Always run for Clerk frontend API routes
    "/__clerk/(.*)",
  ],
};
