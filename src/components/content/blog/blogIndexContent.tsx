import Link from "next/link";

import { PublicShell } from "@/components/content/public/publicShell";
import { formatPostDate } from "./blogParts";
import { blogPosts } from "./blogPosts";

/** /blog: every post, newest first. */
export default function BlogIndexContent() {
  return (
    <PublicShell>
      <h1 className="text-display-section leading-none font-extrabold tracking-[-0.04em]">Blog</h1>
      <p className="mt-6 text-lg leading-relaxed text-fg-secondary">
        Practical notes on planning work with a small team, from the people who make Flowboard.
      </p>
      <ul className="mt-12 flex flex-col gap-5">
        {blogPosts.map((post) => (
          <li key={post.slug}>
            <article className="relative flex flex-col gap-3 rounded-card-lg border border-line-subtle bg-surface-card p-5 transition-colors hover:border-line-strong sm:p-7">
              <p className="text-sm text-fg-muted">
                <time dateTime={post.publishedAt}>{formatPostDate(post.publishedAt)}</time> · {post.readingMinutes} min
                read
              </p>
              <h2 className="text-2xl font-bold tracking-[-0.02em] wrap-break-word">
                {/* The whole card is the link (the ::after covers it); the heading keeps it one link to read. */}
                <Link href={`/blog/${post.slug}`} className="after:absolute after:inset-0 after:rounded-card-lg">
                  {post.title}
                </Link>
              </h2>
              <p className="leading-relaxed text-fg-secondary">{post.description}</p>
            </article>
          </li>
        ))}
      </ul>
    </PublicShell>
  );
}
