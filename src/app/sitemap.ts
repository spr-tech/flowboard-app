import type { MetadataRoute } from "next";

import { blogPosts } from "@/components/content/blog/blogPosts";
import { siteUrl } from "@/server/lib/siteUrl";

/**
 * /sitemap.xml: the public pages worth finding in search, and every blog post with the day it
 * last changed. Sign-in isn't listed: it's a thin page (still crawlable, see robots.ts).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return [
    { url: `${base}/`, changeFrequency: "monthly", priority: 1 },
    { url: `${base}/blog`, changeFrequency: "weekly", priority: 0.7 },
    ...blogPosts.map((post) => ({
      url: `${base}/blog/${post.slug}`,
      lastModified: post.updatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    { url: `${base}/register`, changeFrequency: "yearly", priority: 0.5 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
