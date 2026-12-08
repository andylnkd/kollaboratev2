"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { Menu, Shield, X } from "lucide-react";

export interface NavbarViewerProps {
  clerkConfigured: boolean;
  isAuthenticated: boolean;
  isOperator: boolean;
  name: string | null;
  plan: "free" | "pilot" | "pro";
}

export default function NavbarClient({ viewer }: { viewer: NavbarViewerProps }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks: Array<{ href: string; label: string; match: string }> = [
    { href: "/explore", label: "Explore 48k", match: "/explore" },
    { href: "/blog", label: "Blog", match: "/blog" },
    { href: "/#how-it-works", label: "How It Works", match: "/#how-it-works" },
  ];

  if (viewer.isAuthenticated) {
    navLinks.unshift({ href: "/app", label: "Workspace", match: "/app" });
  }

  if (viewer.isOperator) {
    navLinks.push({ href: "/ops", label: "Operator Desk", match: "/ops" });
  }

  return (
    <header className="site-header">
      <div className="container site-header-inner">
        <Link href="/" className="brand-mark">
          <span>Kollaborate</span>
          <span className="brand-mark-tag">B2B Distribution</span>
        </Link>

        <nav className="nav-links" aria-label="Primary navigation">
          {navLinks.map((item) => {
            const isActive =
              !item.match.startsWith("/#") &&
              Boolean(pathname?.startsWith(item.match)) &&
              (item.match !== "/" || pathname === "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link ${isActive ? "nav-link-active" : ""}`}
                style={
                  item.href === "/ops"
                    ? {
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        color: isActive ? "var(--accent-forest)" : "var(--ink-primary)",
                      }
                    : undefined
                }
              >
                {item.href === "/ops" && <Shield size={13} color="#14532D" />}
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="nav-actions">
          {viewer.isAuthenticated ? (
            <>
              {viewer.isOperator ? (
                <Link href="/ops" className="btn btn-primary btn-sm nav-desktop-cta">
                  Operator Desk
                </Link>
              ) : (
                <Link href="/app" className="btn btn-secondary btn-sm nav-desktop-cta">
                  Workspace
                </Link>
              )}
              {viewer.clerkConfigured ? (
                <UserButton />
              ) : (
                <span className="badge badge-verified" style={{ fontSize: "11px" }}>
                  {viewer.name || "Operator"}
                </span>
              )}
            </>
          ) : (
            <>
              <Link href="/#start" className="btn btn-ghost btn-sm nav-desktop-cta">
                Represent Me
              </Link>
              <Link href="/sign-in" className="btn btn-secondary btn-sm nav-desktop-cta">
                Sign In
              </Link>
              <Link href="/sign-up" className="btn btn-primary btn-sm">
                Start Free
              </Link>
            </>
          )}

          <button
            type="button"
            className="btn btn-ghost btn-sm nav-mobile-toggle"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="mobile-drawer">
          <div
            className="container"
            style={{ display: "grid", gap: "8px", paddingTop: "10px", paddingBottom: "14px" }}
          >
            {navLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="nav-link"
                style={{ padding: "8px 0", borderBottom: "1px solid var(--border-hairline)" }}
                onClick={() => setMobileOpen(false)}
              >
                {item.label}
              </Link>
            ))}

            {viewer.isAuthenticated ? (
              <Link
                href={viewer.isOperator ? "/ops" : "/app"}
                className="btn btn-primary btn-sm"
                style={{ marginTop: "6px", width: "100%" }}
                onClick={() => setMobileOpen(false)}
              >
                {viewer.isOperator ? "Open Operator Desk" : "Open Client Workspace"}
              </Link>
            ) : (
              <div style={{ display: "grid", gap: "8px", marginTop: "6px" }}>
                <Link
                  href="/sign-in"
                  className="btn btn-secondary btn-sm"
                  style={{ width: "100%" }}
                  onClick={() => setMobileOpen(false)}
                >
                  Sign In
                </Link>
                <Link
                  href="/sign-up"
                  className="btn btn-primary btn-sm"
                  style={{ width: "100%" }}
                  onClick={() => setMobileOpen(false)}
                >
                  Create Free Brand Account
                </Link>
                <Link
                  href="/#start"
                  className="btn btn-ghost btn-sm"
                  style={{ width: "100%" }}
                  onClick={() => setMobileOpen(false)}
                >
                  Creator? Apply for Represent Me
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
