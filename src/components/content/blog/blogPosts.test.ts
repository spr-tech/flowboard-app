import { describe, expect, it } from "vitest";

import { blogPosts, findPost } from "./blogPosts";

describe("blog posts", () => {
  it("have unique, address-safe slugs", () => {
    const slugs = blogPosts.map((post) => post.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("have real calendar days, updated on or after publishing", () => {
    for (const post of blogPosts) {
      for (const day of [post.publishedAt, post.updatedAt]) {
        expect(day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10)).toBe(day);
      }
      expect(post.updatedAt >= post.publishedAt).toBe(true);
    }
  });

  it("keep titles and descriptions to what search results show", () => {
    for (const post of blogPosts) {
      expect(post.title.length).toBeLessThanOrEqual(60);
      expect(post.description.length).toBeLessThanOrEqual(160);
    }
  });

  it("are listed newest first", () => {
    const days = blogPosts.map((post) => post.publishedAt);
    expect(days).toEqual([...days].sort().reverse());
  });

  it("finds a post by its slug, and nothing for an unknown one", () => {
    expect(findPost("simple-trello-alternative-for-small-teams")?.title).toBe(
      "A simple Trello alternative for small teams"
    );
    expect(findPost("no-such-post")).toBeUndefined();
  });
});
