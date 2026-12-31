import Link from "next/link";

import { PublicShell } from "@/components/content/public/publicShell";
import { JsonLd } from "@/components/ui/jsonLd/jsonLd";
import { siteUrl } from "@/server/lib/siteUrl";
import { SITE_NAME } from "@/utilities/constants/site";
import type { BlogPost } from "./blogPost";
import { formatPostDate, PostCallToAction } from "./blogParts";

/** schema.org description of a post, so search engines can show it as an article with its date. */
export const blogPosting = (post: BlogPost) => {
  const url = `${siteUrl()}/blog/${post.slug}`;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    author: { "@type": "Person", name: post.author },
    publisher: { "@type": "Organization", name: SITE_NAME, url: `${siteUrl()}/` },
    mainEntityOfPage: url,
    url,
  };
};

/** /blog/[slug]: one post, then a call to action. */
export default function BlogPostContent({ post }: { post: BlogPost }) {
  const isUpdated = post.updatedAt !== post.publishedAt;

  return (
    <PublicShell>
      <nav aria-label="Breadcrumb" className="text-sm text-fg-secondary">
        <Link href="/blog" className="hover:text-fg-primary">
          ← All posts
        </Link>
      </nav>
      <article className="mt-6">
        <header>
          <h1 className="text-display-section leading-none font-extrabold tracking-[-0.04em] wrap-break-word">
            {post.title}
          </h1>
          <p className="mt-5 text-sm text-fg-muted">
            By {post.author} · <time dateTime={post.publishedAt}>{formatPostDate(post.publishedAt)}</time>
            {isUpdated && (
              <>
                {" "}
                · Updated <time dateTime={post.updatedAt}>{formatPostDate(post.updatedAt)}</time>
              </>
            )}{" "}
            · {post.readingMinutes} min read
          </p>
          <p className="mt-6 text-xl leading-relaxed text-fg-secondary">{post.intro}</p>
        </header>
        <div className="mt-12 flex flex-col gap-12">{post.body}</div>
      </article>
      <div className="mt-14">
        <PostCallToAction />
      </div>
      <JsonLd data={blogPosting(post)} />
    </PublicShell>
  );
}
