import Link from "next/link";
import type { ReactNode } from "react";

import { LandingFooter } from "@/components/content/landing/landingFooter";
import { Logo } from "@/components/ui/logo/logo";

const headerLink = "text-[15px] font-semibold text-fg-link hover:text-fg-link-hover";

/**
 * The public pages other than the landing page (the blog, privacy, terms): the landing page's
 * colours, a small header (logo, Blog, Sign in) and the landing footer around a readable column.
 */
export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface-page text-fg-primary">
      <header className="px-4 py-6 sm:px-6">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
          <Link href="/" className="rounded-lg" aria-label="Flowboard home">
            <Logo />
          </Link>
          <nav aria-label="Site" className="flex items-center gap-5">
            <Link href="/blog" className={headerLink}>
              Blog
            </Link>
            <Link href="/login" className={headerLink}>
              Sign in
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1 px-4 pt-6 pb-20 sm:px-6">
        <div className="mx-auto max-w-3xl">{children}</div>
      </main>
      <LandingFooter />
    </div>
  );
}
