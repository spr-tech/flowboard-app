import type { Metadata } from "next";

import { SITE_NAME } from "@/utilities/constants/site";
import type { BlogPost } from "./blogPost";

// A page's openGraph replaces the root layout's instead of merging with it, so these repeat.
const siteCard = { siteName: SITE_NAME, locale: "en_GB" } as const;

export const BLOG_DESCRIPTION =
  "Practical notes on planning work with a small team: Kanban boards, planning meetings and keeping a board honest.";

export const blogIndexMetadata: Metadata = {
  title: "Blog",
  description: BLOG_DESCRIPTION,
  alternates: { canonical: "/blog" },
  openGraph: { ...siteCard, type: "website", url: "/blog", title: "Blog", description: BLOG_DESCRIPTION },
};

/** A post's page title, description, single address and share card (marked as an article). */
export function postMetadata(post: BlogPost): Metadata {
  const path = `/blog/${post.slug}`;
  return {
    title: post.title,
    description: post.description,
    authors: [{ name: post.author }],
    alternates: { canonical: path },
    openGraph: {
      ...siteCard,
      type: "article",
      url: path,
      title: post.title,
      description: post.description,
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      authors: [post.author],
    },
    twitter: { card: "summary_large_image", title: post.title, description: post.description },
  };
}
