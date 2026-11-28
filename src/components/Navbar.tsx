"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";

const LINKS = [
  { href: "/explore", label: "Explore 48k", match: "/explore" },
  { href: "/#strategy-preview", label: "Live Preview", match: "/#strategy" },
  { href: "/ops", label: "Operator Desk", match: "/ops" },
  { href: "/d/apexflow-alex-controls", label: "Sample Deal Room", match: "/d/" },
  { href: "/c/apexflow-chem-q2", label: "Client Portal", match: "/c/" },
];

export default function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="site-header">
      <div className="container site-header-inner">
        <Link href="/" className="brand-mark">
          <span>Kollaborate</span>
          <span className="brand-mark-tag">B2B Distribution</span>
        </Link>

        <nav className="nav-links" aria-label="Primary navigation">
          {LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`nav-link ${
                item.match !== "/#strategy" && pathname?.startsWith(item.match) && (item.match !== "/" || pathname === "/")
                  ? "nav-link-active"
                  : ""
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="nav-actions">
          <Link href="/#start" className="btn btn-secondary btn-sm nav-desktop-cta">
            Represent Me
          </Link>
          <Link href="/ops" className="btn btn-primary btn-sm">
            Ops Desk
          </Link>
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
          <div className="container" style={{ display: "grid", gap: "8px", paddingTop: "10px", paddingBottom: "14px" }}>
            {LINKS.map((item) => (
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
            <Link
              href="/#start"
              className="btn btn-secondary btn-sm"
              style={{ marginTop: "6px", width: "100%" }}
              onClick={() => setMobileOpen(false)}
            >
              Represent Me / Request Shortlist
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
