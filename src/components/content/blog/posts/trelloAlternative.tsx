import type { BlogPost } from "../blogPost";
import { PostList, PostSection, PostSteps, Strong } from "../blogParts";

/**
 * Fair and checkable: nothing about Trello's prices, limits or plans (they change, and we can't
 * keep them right), no logo or screenshots, and the trademark line at the end. Everything said
 * about Flowboard is something the app does today.
 */
export const trelloAlternative: BlogPost = {
  slug: "simple-trello-alternative-for-small-teams",
  title: "A simple Trello alternative for small teams",
  description:
    "When Trello is the right tool, what a team of 2 to 10 actually needs from a Kanban board, and how Flowboard keeps it simple.",
  publishedAt: "2026-12-30",
  updatedAt: "2026-12-30",
  readingMinutes: 5,
  author: "Muizz Jamiu",
  intro:
    "Trello made the Kanban board famous: lists, cards, drag and drop. For a small team, though, a board that can do almost anything can turn into a board nobody trusts. Here is what a team of two to ten people really needs, and how Flowboard does it without the extra setup.",
  body: (
    <>
      <PostSection title="When Trello is the right choice">
        <p>
          Trello is a flexible, well-known tool, and it&apos;s a good fit for plenty of teams. If you want to connect
          your board to lots of other apps, build automation rules, or use the same tool for your shopping list, your
          side projects and your company, its flexibility is the point.
        </p>
        <p>
          That flexibility has a cost for small teams. Every board ends up set up a little differently, cards collect
          labels and checklists that mean different things to different people, and nobody is quite sure which column
          means finished. The board stops being the place the team looks to know what&apos;s going on.
        </p>
      </PostSection>

      <PostSection title="What a small team actually needs from a board">
        <p>
          Teams of two to ten people tend to ask the same few questions every day. A good board answers them at a
          glance:
        </p>
        <PostList
          items={[
            <>
              <Strong>What&apos;s finished?</Strong> One column the whole team agrees means done.
            </>,
            <>
              <Strong>Who is doing what?</Strong> One person per task, visible on the card.
            </>,
            <>
              <Strong>What matters most?</Strong> A priority everyone reads the same way, and due dates that stand out
              when they slip.
            </>,
            <>
              <Strong>What changed?</Strong> A history of moves and edits, so nobody has to ask in a chat.
            </>,
            <>
              <Strong>Who can change the board?</Strong> Clear roles, so a new teammate can&apos;t delete a column by
              accident.
            </>,
          ]}
        />
      </PostSection>

      <PostSection title="How Flowboard keeps it simple">
        <p>
          Flowboard is a Kanban workspace built only for small teams, and it answers those questions out of the box.
        </p>
        <PostList
          items={[
            <>
              <Strong>A done column on every board.</Strong> New projects start with To do, In progress and Done. You
              can add, rename and reorder columns, and choose which one counts as done. Finished tasks count towards
              each project&apos;s progress on the dashboard.
            </>,
            <>
              <Strong>Tasks with just enough detail.</Strong> A title, a description, one assignee, a priority (low,
              medium or high) and an optional due date. Late tasks are marked on their cards.
            </>,
            <>
              <Strong>Drag and drop that sticks.</Strong> Move cards between columns or reorder them inside one, on
              desktop or on your phone.
            </>,
            <>
              <Strong>Notes and history on every task.</Strong> Leave a note for the team, and see who moved or changed
              a task and when.
            </>,
            <>
              <Strong>Owners, managers and members.</Strong> The owner decides what managers may do. Members can pick up
              unassigned work with &ldquo;Assign to me&rdquo;, up to a limit the owner sets, so nobody hoards tasks.
            </>,
            <>
              <Strong>Invites by email.</Strong> Send an invite, and your teammate joins the project from the link.
            </>,
            <>
              <Strong>A dashboard for your day.</Strong> Your tasks, what&apos;s due in the next seven days, open work
              by priority, each project&apos;s progress and recent team activity, in one place.
            </>,
          ]}
        />
        <p>
          It&apos;s free, it works in any modern browser, and you can sign in with your email or GitHub. A short guided
          tour shows new teammates around the first time they open each screen.
        </p>
      </PostSection>

      <PostSection title="What Flowboard doesn't do">
        <p>
          Being simple means leaving things out. Flowboard has no add-ons, no automation rules and no import from other
          tools. If your team relies on those, a more flexible tool will suit you better. If you mostly need everyone to
          see the same board and trust it, the short list above is the whole job.
        </p>
      </PostSection>

      <PostSection title="Moving your team over in an afternoon">
        <PostSteps
          items={[
            <>
              <Strong>Start with what&apos;s live.</Strong> Create a project and add only the tasks your team is working
              on now or will start soon. Old, finished cards can stay where they are.
            </>,
            <>
              <Strong>Agree on your columns.</Strong> Keep To do, In progress and Done, or add one step your team really
              uses, such as Review. Fewer columns are easier to keep honest.
            </>,
            <>
              <Strong>Add tasks in bulk.</Strong> Paste one task per line to fill a column quickly, then set an assignee
              and priority on the ones that need it.
            </>,
            <>
              <Strong>Invite the team and set roles.</Strong> Invite everyone by email, and make one or two people
              managers if you want help running the board.
            </>,
            <>
              <Strong>Use it for one week.</Strong> Run your next planning meeting from the board. If a task isn&apos;t
              on the board, it isn&apos;t happening.
            </>,
          ]}
        />
      </PostSection>

      <p className="text-sm leading-relaxed text-fg-muted">
        Trello is a trademark of Atlassian. Flowboard isn&apos;t affiliated with, endorsed by or sponsored by Atlassian.
      </p>
    </>
  ),
};
