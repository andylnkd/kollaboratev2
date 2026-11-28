"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Navbar() {
  const pathname = usePathname();

  return (
    <header className="site-header">
      <div className="container site-header-inner">
        <Link href="/" className="brand-mark">
          <span>Kollaborate</span>
          <span className="brand-mark-tag">B2B Distribution</span>
        </Link>

        <nav className="nav-links" aria-label="Primary navigation">
          <Link
            href="/#how-it-works"
            className={`nav-link ${pathname === "/" ? "nav-link-active" : ""}`}
          >
            How It Works
          </Link>
          <Link href="/#strategy-preview" className="nav-link">
            Live Preview
          </Link>
          <Link
            href="/ops"
            className={`nav-link ${pathname?.startsWith("/ops") ? "nav-link-active" : ""}`}
          >
            Operator Desk
          </Link>
          <Link
            href="/d/apexflow-alex-controls"
            className={`nav-link ${pathname?.startsWith("/d/") ? "nav-link-active" : ""}`}
          >
            Sample Deal Room
          </Link>
          <Link
            href="/c/apexflow-chem-q2"
            className={`nav-link ${pathname?.startsWith("/c/") ? "nav-link-active" : ""}`}
          >
            Client Portal
          </Link>
        </nav>

        <div className="nav-actions">
          <Link href="/#start" className="btn btn-secondary btn-sm">
            Represent Me
          </Link>
          <Link href="/ops" className="btn btn-primary btn-sm">
            Open Ops Desk
          </Link>
        </div>
      </div>
    </header>
  );
}
