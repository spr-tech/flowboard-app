// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import robots from "./robots";
import sitemap from "./sitemap";
import { findPost } from "@/components/content/blog/blogPosts";

beforeEach(() => vi.stubEnv("APP_URL", "https://flowboard.example"));

describe("robots.txt", () => {
  it("allows the public pages and keeps crawlers out of the app, token pages and API", () => {
    const { rules } = robots();
    expect(rules).toMatchObject({ userAgent: "*", allow: ["/", "/blog", "/login", "/register", "/privacy", "/terms"] });
    const { disallow } = rules as { disallow: string[] };
    for (const path of [
      "/dashboard",
      "/projects",
      "/settings",
      "/invite",
      "/reset-password",
      "/forgot-password",
      "/api",
    ]) {
      expect(disallow).toContain(path);
    }
  });

  it("points at the sitemap on the site's own address", () => {
    expect(robots().sitemap).toBe("https://flowboard.example/sitemap.xml");
  });
});

describe("sitemap.xml", () => {
  it("lists the public pages worth finding, and every blog post, but not sign-in", () => {
    expect(sitemap().map((entry) => entry.url)).toEqual([
      "https://flowboard.example/",
      "https://flowboard.example/blog",
      "https://flowboard.example/blog/simple-trello-alternative-for-small-teams",
      "https://flowboard.example/register",
      "https://flowboard.example/privacy",
      "https://flowboard.example/terms",
    ]);
  });

  it("gives each post the day it last changed", () => {
    const post = sitemap().find((entry) => entry.url.endsWith("/simple-trello-alternative-for-small-teams"));
    expect(post?.lastModified).toBe(findPost("simple-trello-alternative-for-small-teams")?.updatedAt);
  });
});
