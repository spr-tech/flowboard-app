// The guided tours (docs/plan/01-product-and-flows.md, "Guided tours"). The names are saved in
// User.toursSeen, so renaming one makes everyone see that tour again.
export const TourName = {
  Dashboard: "dashboard",
  Board: "board",
  Task: "task",
  ProjectSettings: "projectSettings",
} as const;

export type TourName = (typeof TourName)[keyof typeof TourName];

export const TOUR_NAMES = Object.values(TourName) as [TourName, ...TourName[]];

export function isTourName(value: string): value is TourName {
  return (TOUR_NAMES as string[]).includes(value);
}
