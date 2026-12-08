import { NextFetchEvent, NextRequest, NextResponse } from "next/server";
import { clerkMiddleware } from "@clerk/nextjs/server";

const defaultClerkMiddleware = clerkMiddleware();

function hasRuntimeClerkKeys(): boolean {
  const runtimeEnv = process.env;
  const publicKeyName = ["NEXT_PUBLIC", "CLERK_PUBLISHABLE_KEY"].join("_");
  const publishableKey = (
    runtimeEnv[publicKeyName] ||
    runtimeEnv["CLERK_PUBLISHABLE_KEY"] ||
    ""
  )
    .trim()
    .replace(/^["']|["']$/g, "");
  const secretKey = (runtimeEnv["CLERK_SECRET_KEY"] || "")
    .trim()
    .replace(/^["']|["']$/g, "");
  return Boolean(publishableKey && secretKey);
}

/**
 * Next.js 16 Proxy (replaces middleware.ts).
 * Uses Clerk's standard zero-option clerkMiddleware() whenever runtime Clerk keys
 * are present (never triggering Dynamic Keys / CLERK_ENCRYPTION_KEY requirements).
 */
export default function proxy(req: NextRequest, event: NextFetchEvent) {
  if (!hasRuntimeClerkKeys()) {
    return NextResponse.next();
  }
  return defaultClerkMiddleware(req, event);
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
