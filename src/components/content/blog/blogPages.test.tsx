import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { stubScreenWidth, PHONE_WIDTH } from "@/test/matchMedia";
import type { BlogPost } from "./blogPost";
import BlogIndexContent from "./blogIndexContent";
import { blogIndexMetadata, postMetadata } from "./blogMetadata";
import BlogPostContent, { blogPosting } from "./blogPostContent";
import { formatPostDate } from "./blogParts";
import { blogPosts, findPost } from "./blogPosts";

// The footer reveals itself with an animation that asks matchMedia; jsdom has none.
beforeEach(() => {
  stubScreenWidth(PHONE_WIDTH);
  vi.stubEnv("APP_URL", "https://flowboard.example");
});
afterEach(() => vi.unstubAllEnvs());

const post = findPost("simple-trello-alternative-for-small-teams") as BlogPost;
const updated: BlogPost = { ...post, slug: "updated", publishedAt: "2026-12-01", updatedAt: "2026-12-20" };

describe("/blog", () => {
  it("lists every post as a link to its page, with its date and reading time", () => {
    render(<BlogIndexContent />);

    expect(screen.getByRole("heading", { level: 1, name: "Blog" })).toBeInTheDocument();
    const items = within(screen.getAllByRole("list")[0]).getAllByRole("listitem");
    expect(items).toHaveLength(blogPosts.length);
    expect(within(items[0]).getByRole("link", { name: post.title })).toHaveAttribute("href", `/blog/${post.slug}`);
    expect(within(items[0]).getByText(formatPostDate(post.publishedAt))).toHaveAttribute("dateTime", post.publishedAt);
    expect(within(items[0]).getByText(/5 min read/)).toBeInTheDocument();
  });

  it("has its own title, description and address", () => {
    expect(blogIndexMetadata).toMatchObject({ title: "Blog", alternates: { canonical: "/blog" } });
  });
});

describe("/blog/[slug]", () => {
  it("shows the post: title, author and date, its sections, the trademark note and a sign-up link", () => {
    render(<BlogPostContent post={post} />);

    expect(screen.getByRole("heading", { level: 1, name: post.title })).toBeInTheDocument();
    expect(screen.getByText(/By Muizz Jamiu/)).toBeInTheDocument();
    expect(screen.queryByText(/Updated/)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "What Flowboard doesn't do" })).toBeInTheDocument();
    expect(screen.getByText(/Trello is a trademark of Atlassian/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Create a free account" })).toHaveAttribute("href", "/register");
    expect(screen.getByRole("link", { name: "← All posts" })).toHaveAttribute("href", "/blog");
  });

  it("says when a post was updated after it was published", () => {
    render(<BlogPostContent post={updated} />);
    expect(screen.getByText("20 December 2026")).toHaveAttribute("dateTime", "2026-12-20");
  });

  it("describes the post to search engines as a BlogPosting at its own address", () => {
    const { container } = render(<BlogPostContent post={post} />);
    const script = container.querySelector('script[type="application/ld+json"]');
    expect(JSON.parse(script?.textContent ?? "")).toEqual(blogPosting(post));
    expect(blogPosting(post)).toMatchObject({
      "@type": "BlogPosting",
      headline: post.title,
      datePublished: post.publishedAt,
      dateModified: post.updatedAt,
      author: { "@type": "Person", name: "Muizz Jamiu" },
      url: `https://flowboard.example/blog/${post.slug}`,
    });
  });

  it("has its own title, description, address and an article share card", () => {
    expect(postMetadata(post)).toMatchObject({
      title: post.title,
      description: post.description,
      alternates: { canonical: `/blog/${post.slug}` },
      openGraph: { type: "article", siteName: "Flowboard", publishedTime: post.publishedAt },
    });
  });
});

describe("formatPostDate", () => {
  it("shows the calendar day itself, whatever the time zone", () => {
    expect(formatPostDate("2026-12-30")).toBe("30 December 2026");
    expect(formatPostDate("2027-01-01")).toBe("1 January 2027");
  });
});
