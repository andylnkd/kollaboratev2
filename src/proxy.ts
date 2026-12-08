import { NextFetchEvent, NextRequest, NextResponse } from "next/server";
import { clerkMiddleware } from "@clerk/nextjs/server";

const clerkHandler = clerkMiddleware();

function hasClerkKeys(): boolean {
  const pub = (
    process.env["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY"] ||
    process.env["CLERK_PUBLISHABLE_KEY"] ||
    ""
  )
    .trim()
    .replace(/^["']|["']$/g, "");
  const sec = (process.env["CLERK_SECRET_KEY"] || "").trim().replace(/^["']|["']$/g, "");
  return Boolean(pub && sec);
}

/**
 * Next.js 16 Proxy (replaces middleware.ts).
 * Attaches Clerk session context across pages and API routes whenever Clerk keys
 * are configured, while leaving route-level authorization close to each page/API.
 */
export default function proxy(req: NextRequest, event: NextFetchEvent) {
  if (!hasClerkKeys()) {
    return NextResponse.next();
  }
  return clerkHandler(req, event);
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
