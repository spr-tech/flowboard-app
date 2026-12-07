// Vercel Cron calls our cron routes with "Authorization: Bearer <CRON_SECRET>". Anything else is
// refused, and so is every call while CRON_SECRET isn't set, so a missing secret never leaves the
// route open. The comparison takes the same time however much of the secret matches.
import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value: string) => createHash("sha256").update(value).digest();

export function isCronAuthorised(header: string | null, secret = process.env.CRON_SECRET): boolean {
  if (!secret || !header) return false;
  return timingSafeEqual(digest(header), digest(`Bearer ${secret}`));
}
