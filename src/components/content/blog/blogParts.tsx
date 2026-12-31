import type { ReactNode } from "react";

import { ButtonLink } from "@/components/ui/button/buttonLink";

/** Calendar day for display: "2026-12-30" → "30 December 2026", the same in every time zone. */
export const formatPostDate = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

export function PostSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 text-lg leading-relaxed text-fg-secondary">
      <h2 className="text-2xl font-bold tracking-[-0.02em] text-fg-primary sm:text-[28px]">{title}</h2>
      {children}
    </section>
  );
}

export function PostList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="flex list-disc flex-col gap-2.5 pl-5 marker:text-fg-muted">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ul>
  );
}

export function PostSteps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="flex list-decimal flex-col gap-2.5 pl-5 marker:font-semibold marker:text-fg-muted">
      {items.map((item, index) => (
        <li key={index}>{item}</li>
      ))}
    </ol>
  );
}

export const Strong = ({ children }: { children: ReactNode }) => (
  <strong className="font-semibold text-fg-primary">{children}</strong>
);

/** The end of every post: what to do next. */
export function PostCallToAction() {
  return (
    <aside
      aria-label="Try Flowboard"
      className="flex flex-col items-start gap-4 rounded-card-lg bg-surface-inverse p-6 text-fg-on-inverse sm:p-8"
    >
      <p className="font-heading text-2xl font-bold tracking-[-0.02em]">Try Flowboard with your team</p>
      <p className="leading-relaxed text-fg-muted-on-inverse">
        It&apos;s free. Make a project, invite your people by email, and have your first board running in a few minutes.
      </p>
      <ButtonLink href="/register" text="Create a free account" />
    </aside>
  );
}
