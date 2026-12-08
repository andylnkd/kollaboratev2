import { NextFetchEvent, NextMiddleware, NextRequest, NextResponse } from "next/server";
import { clerkMiddleware } from "@clerk/nextjs/server";

let cachedHandler: NextMiddleware | null = null;

function readRuntimeClerkKeys(): { publishableKey: string; secretKey: string } {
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
  return { publishableKey, secretKey };
}

/**
 * Next.js 16 Proxy (replaces middleware.ts).
 * Lazily passes runtime Clerk keys from Docker .env so CI builds never need
 * NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY baked in at build time.
 */
export default function proxy(req: NextRequest, event: NextFetchEvent) {
  const { publishableKey, secretKey } = readRuntimeClerkKeys();
  if (!publishableKey || !secretKey) {
    return NextResponse.next();
  }
  if (!cachedHandler) {
    cachedHandler = clerkMiddleware(() => {}, { publishableKey, secretKey });
  }
  return cachedHandler(req, event);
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
