import type { Metadata } from "next";

import LandingContent from "@/components/content/landing/landingContent";

// Title and description come from the root layout; this only names the page's one address.
export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function Page() {
  return <LandingContent />;
}
