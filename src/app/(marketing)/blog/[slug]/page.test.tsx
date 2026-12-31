import { describe, expect, it, vi } from "vitest";

import { blogPosts } from "@/components/content/blog/blogPosts";
import Page, { dynamicParams, generateMetadata, generateStaticParams } from "./page";

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const params = (slug: string) => ({ params: Promise.resolve({ slug }) });

describe("/blog/[slug] route", () => {
  it("builds every post ahead of time and nothing else", () => {
    expect(generateStaticParams()).toEqual(blogPosts.map((post) => ({ slug: post.slug })));
    expect(dynamicParams).toBe(false);
  });

  it("gives a post its own metadata", async () => {
    const metadata = await generateMetadata(params("simple-trello-alternative-for-small-teams"));
    expect(metadata.alternates?.canonical).toBe("/blog/simple-trello-alternative-for-small-teams");
  });

  it("is a 404 for an unknown slug", async () => {
    expect(await generateMetadata(params("no-such-post"))).toEqual({});
    await expect(Page(params("no-such-post"))).rejects.toThrow("NEXT_NOT_FOUND");
  });
});
