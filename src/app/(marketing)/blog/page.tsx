import BlogIndexContent from "@/components/content/blog/blogIndexContent";
import { blogIndexMetadata } from "@/components/content/blog/blogMetadata";

export const metadata = blogIndexMetadata;

export default function Page() {
  return <BlogIndexContent />;
}
