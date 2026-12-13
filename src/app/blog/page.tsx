import Link from "next/link";
import { ArrowRight, BookOpen } from "lucide-react";
import Navbar from "@/components/Navbar";
import { BLOG_POSTS } from "@/content/blog-posts";

export const metadata = {
  title: "Field Notes & B2B Distribution Research — Kollaborate",
  description:
    "Playbooks, benchmarks, and field notes on B2B YouTube sponsorships, audience buyer-density verification, and technical distribution.",
};

export default function BlogIndexPage() {
  return (
    <div>
      <Navbar />
      <main
        className="container-narrow"
        style={{ paddingTop: "52px", paddingBottom: "88px", display: "grid", gap: "32px" }}
      >
        <header style={{ display: "grid", gap: "10px" }}>
          <span className="kicker">Kollaborate Field Notes</span>
          <h1 style={{ fontSize: "42px", lineHeight: 1.1 }}>
            Research on verified B2B distribution
          </h1>
          <p className="lead-copy" style={{ margin: 0 }}>
            Practical notes on auditing niche YouTube buyer density, pricing high-LTV B2B
            sponsorships, and building repeatable distribution without agency retainer bloat.
          </p>
        </header>

        <div style={{ display: "grid", gap: "18px" }}>
          {BLOG_POSTS.map((post) => (
            <article
              key={post.slug}
              className="sheet"
              style={{ padding: "26px 28px", display: "grid", gap: "10px" }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <span className="kicker">{post.kicker}</span>
                <span className="font-mono" style={{ fontSize: "11.5px", color: "var(--ink-muted)" }}>
                  {post.publishedAt} · {post.readTime}
                </span>
              </div>

              <Link href={`/blog/${post.slug}`}>
                <h2 style={{ fontSize: "26px", lineHeight: 1.2 }}>{post.title}</h2>
              </Link>

              <p style={{ margin: 0, color: "var(--ink-secondary)", fontSize: "14.5px" }}>
                {post.excerpt}
              </p>

              <div style={{ paddingTop: "6px" }}>
                <Link
                  href={`/blog/${post.slug}`}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    fontSize: "13.5px",
                    fontWeight: 600,
                    color: "var(--accent-forest)",
                  }}
                >
                  <BookOpen size={14} /> Read article <ArrowRight size={13} />
                </Link>
              </div>
            </article>
          ))}
        </div>

        <section
          className="sheet-subtle"
          style={{
            padding: "24px 26px",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "16px",
          }}
        >
          <div>
            <span className="kicker">Try It Live</span>
            <h3 style={{ fontSize: "22px", marginTop: "4px" }}>
              Want to see how Kollaborate maps your B2B niche?
            </h3>
          </div>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Link href="/#strategy-preview" className="btn btn-secondary btn-sm">
              Preview Your Strategy
            </Link>
            <Link href="/#start" className="btn btn-primary btn-sm">
              Get a Verified Shortlist <ArrowRight size={13} />
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
