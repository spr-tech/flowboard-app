// The database half of byPosition (src/utilities/helpers/position.ts): every query that lists
// tasks or columns in their team order sorts by position, then createdAt, then id, so ties come
// back in the same order every time, and the same order the browser uses.
import type { Prisma } from "@/lib/generated/prisma";

type PositionOrder = [
  { position: Prisma.SortOrder },
  { createdAt: Prisma.SortOrder },
  { id: Prisma.SortOrder },
];

/** `orderBy` for tasks or columns: top to bottom ("asc") or bottom first ("desc"). */
export const positionOrder = (direction: Prisma.SortOrder = "asc"): PositionOrder => [
  { position: direction },
  { createdAt: direction },
  { id: direction },
];
