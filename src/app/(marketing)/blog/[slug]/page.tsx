import type { Metadata } from "next";
import { notFound } from "next/navigation";

import BlogPostContent from "@/components/content/blog/blogPostContent";
import { postMetadata } from "@/components/content/blog/blogMetadata";
import { blogPosts, findPost } from "@/components/content/blog/blogPosts";

type Props = { params: Promise<{ slug: string }> };

// Every post is built ahead of time; any other slug is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return blogPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = findPost((await params).slug);
  return post ? postMetadata(post) : {};
}

export default async function Page({ params }: Props) {
  const post = findPost((await params).slug);
  if (!post) notFound();
  return <BlogPostContent post={post} />;
}
