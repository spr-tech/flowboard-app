# 6. Build order

Each milestone is a branch off `rebuild` (for example `rebuild-m3-auth`) and ends with a pull request into `rebuild` and a working Vercel preview.

| # | Milestone | Done when |
|---|---|---|
| 0 | Designs for every screen in `02-screens.md` | All screens designed (outside Claude Code) |
| 1 | Foundation: structure, tokens + fonts in `src/app/globals.css`, base UI (Button, Input, Dialog, Drawer, Toast), app shell | Empty shell renders in the new brand on desktop and phone |
| 2 | Database: full schema, migration, seed script | One command builds a fresh database with demo data |
| 3 | Auth: Auth.js + Prisma adapter, register, login, GitHub, middleware on all app routes, passwordChangedAt check, forgot/reset with Nodemailer + Gmail SMTP (port 587, requireTLS), rate limiting | GitHub sign-in creates a real User row; a reset email works once |
| 4 | API core + Redux base: route-handler wrapper, store, serviceConfig, setupListeners, /api/me | A component shows the user's name via RTK Query |
| 5 | Projects: service, routes, projects page, create modal, settings (General, Danger zone) | Create, rename, recolour, delete with typed confirmation |
| 6 | Board + tasks: columns, tasks, drag and drop, task drawer, column settings, delete-column dialog | Dragging is instant; a failed move snaps back with a toast; the done column sets completedAt |
| 7 | Members + invites: invite, resend, cancel, accept page (4 states), remove, leave. The invite email includes the project's description when it has one | A second account accepts an invite, sees the board, and is unassigned when removed |
| 8 | Dashboard: all sections, split endpoints, activity polling | Account B's move appears in account A's feed within about 30 s |
| 9 | Account settings | Name and password changes work |
| 10 | Polish + ship: skeletons, errors, phone pass, accessibility pass, landing/sign-in/sign-up from the designs, cutover | Live on `master` |

Throughout:
- Write Activity rows inside each service from milestone 5 onward.
- Unit-test the position calculation (between, top, bottom, empty, re-space) with Vitest.
- Cypress tests for sign up, create project, drag a card.

## Queued follow-ups
Not built yet; each is its own branch.

1. **Two-way "New" badge.** Tasks the owner or a manager creates show a small "New" to members, and member-created tasks show "New" to the owner (as now). Tracked per person and gone once that person opens the task. Needs per-member seen tracking.
2. **"Created by" in the task modal.** "Created by <name> on <date>".
3. **"Members can add tasks" project setting** (default on). Off hides the button and the server refuses. The owner and managers with "Create and assign" aren't affected, and taking from the pool still works.
4. **Add-task form.** Stays open after adding. A × button with an accessible "Close" label beside "Add task" replaces the "Esc to close" text; Escape still works.
5. **"Your view" and "Team view" for members**, instead of "Reset to team view". Switching keeps the personal order; "Clear my order" sits inside Your view. In Team view, members can move their own tasks between columns but not reorder. Covers cards and columns. The board opens in the last view used.
6. **Dashboard layout fix.** Two independent columns, `display: contents` on phones. Its own small PR.
7. **Set a password for accounts without one** (Google and GitHub), plus the forgot-password email wording for them.
8. **Guided tours** (`feature-onboarding-tour`). driver.js tours on the dashboard, board, task drawer and project settings, shown once per account and replayable from settings. See "Guided tours" in `01-product-and-flows.md`. Then: **in-app notifications** (a bell, invites accepted from it, polling first, then a push service).
9. **Search ranking** (`feature-seo`). Code only, until there's a custom domain: a canonical address on the home page, search words in the hero badge ("The Kanban board for small teams"), `WebSite` structured data, the Search Console tag from `GOOGLE_SITE_VERIFICATION`, the blog (first post: a fair Trello comparison, no logos or price claims), and a sitemap with the posts and without `/login`. With a domain later: set `APP_URL`, redirect the old address, and verify the domain in Search Console.
