"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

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
import { CompletedChart, NextSevenDays, OpenWorkByPriority } from "./statsSections";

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
        {/* The sections' places, in the same two columns, so nothing jumps when they arrive. */}
        <DashboardColumns
          left={[
            <Skeleton key="tasks" className="h-96 rounded-card-lg" />,
            <Skeleton key="done" className="h-56 rounded-card-lg" />,
          ]}
          right={[
            <Skeleton key="projects" className="h-40 rounded-card-lg" />,
            <Skeleton key="week" className="h-36 rounded-card-lg" />,
            <Skeleton key="priority" className="h-32 rounded-card-lg" />,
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
        <Button text="Create your first project" startIcon={<Plus aria-hidden />} onClick={openNewProject} />
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Greeting summary={summary} hour={new Date().getHours()} />
      <StatCards summary={summary} filter={filter} onFilter={setFilter} />
      <DashboardColumns
        left={[
          <MyTasksSection key="tasks" day={day} filter={filter} onClearFilter={() => setFilter("all")} />,
          <CompletedChart key="done" day={day} />,
        ]}
        right={[
          <ProjectProgress key="projects" day={day} />,
          <NextSevenDays key="week" day={day} />,
          <OpenWorkByPriority key="priority" day={day} />,
          <TeamActivity key="activity" meId={me?.id ?? null} />,
        ]}
      />
    </div>
  );
}

/**
 * Where each card sits on a phone (one column): My tasks, Next 7 days, Open work by priority,
 * Projects, Completed, Team activity. Indexes: left column first, then right.
 */
const PHONE_ORDER = ["order-1", "order-5", "order-4", "order-2", "order-3", "order-6"] as const;

/**
 * Two columns from lg up, each stacking its own cards at their own heights: a short card on one
 * side never leaves a gap under it (the old layout shared grid rows between the two sides). Below
 * lg the column wrappers are display: contents, so every card joins one list in PHONE_ORDER.
 */
function DashboardColumns({ left, right }: { left: ReactNode[]; right: ReactNode[] }) {
  const cell = (node: ReactNode, index: number) => (
    <div key={index} className={cn("min-w-0 lg:order-none", PHONE_ORDER[index])}>
      {node}
    </div>
  );
  return (
    <div className="flex min-w-0 flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-start">
      <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">{left.map((node, i) => cell(node, i))}</div>
      <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-5">
        {right.map((node, i) => cell(node, left.length + i))}
      </div>
    </div>
  );
}
