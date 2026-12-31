import type { BlogPost } from "./blogPost";
import { trelloAlternative } from "./posts/trelloAlternative";

/** Every published post. Add a new one here; the list, its page, the sitemap and metadata follow. */
const ALL_POSTS: BlogPost[] = [trelloAlternative];

/** Newest first. */
export const blogPosts: BlogPost[] = [...ALL_POSTS].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));

export const findPost = (slug: string): BlogPost | undefined => blogPosts.find((post) => post.slug === slug);
