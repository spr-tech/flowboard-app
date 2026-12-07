import type { BoardPerson, BoardTask } from "@/models/responses/boardResponses";

/** "7 Dec 2026", in the viewer's own time zone. */
const formatCreatedDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/**
 * The drawer's "Created by Sam Rivera on 7 Dec 2026" line. The creator is looked up among the
 * project's members: someone who has left (or has no name) gives "Created on 7 Dec 2026".
 */
export function createdLine(
  task: Pick<BoardTask, "createdById" | "createdAt">,
  members: Pick<BoardPerson, "id" | "name">[],
  meId: string | null
): string {
  const day = formatCreatedDay(task.createdAt);
  if (task.createdById === meId) return `Created by you on ${day}`;
  const name = members.find((member) => member.id === task.createdById)?.name;
  return name ? `Created by ${name} on ${day}` : `Created on ${day}`;
}
