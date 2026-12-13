import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import { BLOG_POSTS, getBlogPost } from "@/content/blog-posts";

export function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({ slug: post.slug }));
}

export default async function BlogArticlePage(context: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await context.params;
  const post = getBlogPost(slug);

  if (!post) {
    notFound();
  }

  return (
    <div>
      <Navbar />
      <main
        className="container-narrow"
        style={{ paddingTop: "44px", paddingBottom: "88px", display: "grid", gap: "28px" }}
      >
        <div>
          <Link
            href="/blog"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "13px",
              color: "var(--ink-muted)",
              marginBottom: "18px",
            }}
          >
            <ArrowLeft size={14} /> All Field Notes
          </Link>

          <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
            <span className="kicker">{post.kicker}</span>
            <span className="font-mono" style={{ fontSize: "11.5px", color: "var(--ink-muted)" }}>
              {post.publishedAt} · {post.readTime} · {post.author}
            </span>
          </div>

          <h1 style={{ fontSize: "clamp(30px, 4vw, 44px)", lineHeight: 1.12, marginTop: "10px" }}>
            {post.title}
          </h1>
          <p className="lead-copy" style={{ marginTop: "14px" }}>
            {post.excerpt}
          </p>
        </div>

        <hr className="divider" />

        <article style={{ display: "grid", gap: "26px" }}>
          {post.sections.map((section) => (
            <section key={section.heading} style={{ display: "grid", gap: "12px" }}>
              <h2 style={{ fontSize: "25px", lineHeight: 1.25 }}>{section.heading}</h2>
              {section.paragraphs.map((p, idx) => (
                <p
                  key={idx}
                  style={{
                    margin: 0,
                    fontSize: "16px",
                    lineHeight: 1.72,
                    color: "var(--ink-secondary)",
                  }}
                >
                  {p}
                </p>
              ))}
              {section.callout && (
                <div
                  className="sheet-subtle"
                  style={{
                    padding: "16px 20px",
                    borderLeft: "3px solid var(--accent-forest)",
                    fontSize: "14.5px",
                    color: "var(--ink-primary)",
                    fontWeight: 500,
                  }}
                >
                  {section.callout}
                </div>
              )}
            </section>
          ))}
        </article>

        <section
          className="sheet"
          style={{
            padding: "24px 26px",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "16px",
          }}
        >
          <div style={{ maxWidth: "460px" }}>
            <span className="kicker">Next Step</span>
            <h3 style={{ fontSize: "22px", marginTop: "4px" }}>
              Generate your B2B voice shortlist &amp; pitch brief
            </h3>
            <p style={{ margin: "6px 0 0", fontSize: "13.5px", color: "var(--ink-secondary)" }}>
              Tell us what you sell and who buys it—we’ll audit niche YouTube channels in your
              vertical and send a verified shortlist with verbatim viewer buying signals.
            </p>
          </div>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
            <Link href="/#start" className="btn btn-primary btn-sm">
              Request Verified Shortlist <ArrowRight size={13} />
            </Link>
            <Link href="/#strategy-preview" className="btn btn-secondary btn-sm">
              Preview Strategy
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
