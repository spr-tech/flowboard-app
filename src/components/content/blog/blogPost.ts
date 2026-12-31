import type { ReactNode } from "react";

/** One article on /blog. Dates are calendar days ("2026-12-30"), shown without a time or zone. */
export type BlogPost = {
  /** The address: /blog/<slug>. Lowercase words joined by hyphens; never change it once published. */
  slug: string;
  /** The page's heading and its title in search results (about 60 characters at most). */
  title: string;
  /** The search-result and share-card text (about 150 characters). */
  description: string;
  publishedAt: string;
  /** Change it whenever the text changes in a way readers would care about. */
  updatedAt: string;
  readingMinutes: number;
  author: string;
  /** The first paragraph, shown under the title and on the blog's list. */
  intro: string;
  body: ReactNode;
};
