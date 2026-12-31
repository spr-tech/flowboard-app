# 2. Screens

Every screen has designed loading (skeleton), empty and error (with retry) states, and works on a phone.

## Public
1. Landing `/` (designed)
2. Sign in `/login` (designed)
3. Sign up `/register` (designed)
4. Forgot password `/forgot-password`: email field, then "check your inbox"
5. Reset password `/reset-password/[token]`: new + confirm with live checks; expired and used states
6. Accept invite `/invite/[token]`: valid, expired, already used, signed in as a different email
7. Blog `/blog`: every post, newest first (title, date, reading time, description). Shares a small header (logo, Blog, Sign in) and the landing footer with `/privacy` and `/terms`.
8. Blog post `/blog/[slug]`: title, author, dates, the post, then "Create a free account". Posts are files in `src/components/content/blog/posts/`, listed in `blogPosts.ts`; each is built ahead of time, and any other slug is a 404. Each has its own title, description, canonical address, share card and `BlogPosting` structured data, and appears in the sitemap.

## App (sidebar: Dashboard, Projects, Settings · top bar: Create button, user menu)
7. Dashboard `/dashboard`
   - Summary line ("You have 2 overdue tasks and 5 due this week")
   - Stat cards: assigned to me, due this week, overdue, completed this week (each filters the list)
   - My tasks grouped: Overdue, Today, This week, Later, No due date; a checkbox moves a task to its done column
   - Project progress rows: progress bar, avatars, next deadline
   - Completed per day, last 14 days (bar chart)
   - My open work by priority (split bar)
   - Next 7 days strip with a dot per task
   - Team activity feed
   - New user: one empty state, "Create your first project"
8. Projects `/projects`: grid of project cards (colour, progress, avatars); "New project" modal
9. Board `/projects/[projectId]`: header (name, avatars, "Add tasks in bulk" (owner, managers with createAndAssign), Invite, settings), columns, "+ Add task", "Add column" (owner)
   - "Add tasks in bulk" dialog (a bottom sheet on phones): Paste step (text box, "Read as …" line) → Check step ("Set all" bar, one card per task: title, description, then column, priority, assignee, due date in 4 columns on desktop and 2 on phones; amber notes for guesses and duplicates) → "Create N tasks". Styled native selects and date inputs, so phones get their own pickers. "Discard N pasted tasks?" on close
10. Task drawer: `?task=<taskId>` on the board URL; title, description, priority, assignee, due date, column, delete
11. Project settings `/projects/[projectId]/settings`: General · Columns · Members (list, invite, remove, pending invites with resend and cancel) · Danger zone
12. Account settings `/settings`: name, change password (email users), "Replay tours", sign out
13. Not found and error pages

Guided tours (see `01-product-and-flows.md`) run on the dashboard, the board, the task drawer and project settings. Each step points at an element marked `data-tour="<name>"`.

Removed from the current app: the "Team" and "Workspace" sidebar items, search, the notifications bell, Google sign-in buttons.
