import type { Metadata } from "next";

/**
 * Google Search Console's HTML-tag check: the code from GOOGLE_SITE_VERIFICATION (set it on Vercel
 * Production), or nothing at all when it isn't set, so no empty tag is ever written.
 */
export function siteVerification(): Metadata["verification"] {
  const google = process.env.GOOGLE_SITE_VERIFICATION?.trim();
  return google ? { google } : undefined;
}
