"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import { PageTour } from "@/components/content/onboarding/pageTour";
import { Button } from "@/components/ui/button/button";
import { Skeleton, SkeletonScreen } from "@/components/ui/skeleton/skeleton";
import { useMe } from "@/services/accountService";
import { useDashboardDay, useDashboardSummary } from "@/services/dashboardService";
import { useAppDispatch } from "@/stores/hooks";
import { dialogClosed, dialogOpened } from "@/stores/uiSlice";
import { cn } from "@/utilities/helpers/cn";
import type { DashboardFilter } from "@/utilities/helpers/dashboardFilter";
import { Greeting } from "./greeting";
import { MyTasksSection } from "./myTasksSection";
import { ProjectProgress, TeamActivity } from "./projectsAndActivity";
import { StatCards } from "./statCards";
import { CompletedChart } from "./completedChart";
import { NextSevenDays, OpenWorkByPriority } from "./statsSections";

/**
 * /dashboard (docs/designs/app-screens.md, "Dashboard"). The summary decides the page: no
 * projects → only "Create your first project"; otherwise every section, each loading on its own.
 * The stat-card filter lives in the URL (?filter=).
 */
export default function DashboardContent({ filter }: { filter: DashboardFilter }) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const day = useDashboardDay();
  const { data: summary, isLoading, isError, refetch } = useDashboardSummary(day);
  const { data: me } = useMe();
  const setFilter = (next: DashboardFilter) =>
    router.replace(next === "all" ? "/dashboard" : `/dashboard?filter=${next}`, { scroll: false });

  // A dialog left open (say, by the browser's back button) mustn't reopen on the next visit.
  useEffect(() => () => void dispatch(dialogClosed()), [dispatch]);

  // Shown at once (no delay): the page is never blank while it loads (fix-dashboard-and-projects).
  if (isLoading) {
    return (
      <SkeletonScreen label="Loading your dashboard" className="flex flex-col gap-6">
        <Skeleton className="h-12 w-72 max-w-full" />
        <Skeleton className="h-4 w-80 max-w-full" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((card) => (
            <Skeleton key={card} className="h-32 rounded-card-lg" />
          ))}
        </div>
        {/* The sections' places, in the same rows, so nothing jumps when they arrive. */}
        <DashboardRows
          cards={[
            <Skeleton key="tasks" className="h-96 rounded-card-lg" />,
            <Skeleton key="projects" className="h-96 rounded-card-lg" />,
            <Skeleton key="week" className="h-44 rounded-card-lg" />,
            <Skeleton key="priority" className="h-44 rounded-card-lg" />,
            <Skeleton key="done" className="h-72 rounded-card-lg" />,
            <Skeleton key="activity" className="h-72 rounded-card-lg" />,
          ]}
        />
      </SkeletonScreen>
    );
  }
  if (!summary) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-fg-secondary">{isError ? "We couldn't load your dashboard." : ""}</p>
        <Button text="Try again" variant="secondary" onClick={() => void refetch()} />
      </div>
    );
  }

  const openNewProject = () => dispatch(dialogOpened({ kind: "newProject" }));

  if (summary.projectCount === 0) {
    return (
      <section className="flex flex-col items-center gap-4 rounded-card-lg border-2 border-dashed border-line-strong px-6 py-20 text-center">
        <h1 className="text-display-section leading-none font-extrabold tracking-tighter">
          Welcome to Flowboard{summary.firstName ? `, ${summary.firstName}` : ""}.
        </h1>
        <p className="max-w-md text-fg-secondary">
          Start with a project. You&apos;ll get a board with To do, In progress and Done, ready for your first task.
        </p>
        <span data-tour="create-first-project" className="inline-flex">
          <Button text="Create your first project" startIcon={<Plus aria-hidden />} onClick={openNewProject} />
        </span>
        <PageTour name="dashboard" />
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Greeting summary={summary} hour={new Date().getHours()} />
      <div data-tour="stat-cards">
        <StatCards summary={summary} filter={filter} onFilter={setFilter} />
      </div>
      <DashboardRows
        cards={[
          <MyTasksSection key="tasks" day={day} filter={filter} onClearFilter={() => setFilter("all")} />,
          <ProjectProgress key="projects" day={day} />,
          <NextSevenDays key="week" day={day} />,
          <OpenWorkByPriority key="priority" day={day} />,
          <CompletedChart key="done" day={day} />,
          <TeamActivity key="activity" meId={me?.id ?? null} />,
        ]}
      />
      <PageTour name="dashboard" />
    </div>
  );
}

/**
 * Where each card sits on a phone (one column), by its place in DashboardRows: My tasks, Next 7
 * days, Open work by priority, Projects, Completed, Team activity.
 */
const PHONE_ORDER = ["order-1", "order-4", "order-2", "order-3", "order-5", "order-6"] as const;

/** The dashboard tour's markers, by the card's place in DashboardRows. */
const TOUR_MARKERS = ["my-tasks", "project-progress", undefined, undefined, undefined, "team-activity"] as const;

/**
 * Three rows from lg up, each a wide card and a narrow one: My tasks | Projects, Next 7 days | Open
 * work by priority, Completed | Team activity. The grid stretches both cells of a row and each
 * card fills its cell, so a row's two cards are the same height. Below lg it's one column in
 * PHONE_ORDER.
 */
function DashboardRows({ cards }: { cards: ReactNode[] }) {
  return (
    <div className="flex min-w-0 flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      {cards.map((card, index) => (
        <div key={index} data-tour={TOUR_MARKERS[index]} className={cn("min-w-0 lg:order-none", PHONE_ORDER[index])}>
          {card}
        </div>
      ))}
    </div>
  );
}
