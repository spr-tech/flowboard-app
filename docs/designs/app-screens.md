# App screens: design notes and decisions

Reference files (open in a browser for layout only; they run inside the design tool, so read them for structure, spacing and copy, don't import them):
- `sidebar.dc.html`: the app sidebar (milestone 1 shell, plus the "Your projects" quick list with pinned markers)
- `sidebar-and-pinning.md`: the sidebar, pinning and recency rules (milestone 5)
- `dashboard.dc.html`: milestone 8
- `projects.dc.html`: projects list and New project dialog, milestone 5
- `board.dc.html`: board, task drawer, column menu and delete-column dialog, milestone 6
- `settings.dc.html`: account settings, milestone 9
- `landing.dc.html`: updated landing (user-facing copy, smaller type scale)

## Sidebar
- Logo, Dashboard / Projects / Settings, then "Your projects". Nothing at the bottom (the tip card is gone).
- "Your projects": colour square + name, each linking to its board. **At most 3**:
  1. My pinned projects first, oldest pin first.
  2. Remaining slots filled with the projects I opened most recently (`lastOpenedAt`, falling back to `joinedAt`). No duplicates.
  3. Pinned items show a small lime pin icon with the accessible name "Pinned".
- Hidden only when I have no projects. No loading or error states in the sidebar: it shows nothing until the list arrives.
- "Recent" means opened by me, not updated by anyone (the card's "Updated …" line uses the other meaning).

## Dashboard (milestone 8)
- Header: "Morning, <first name>." with the lime highlight on the name; summary line "You have N overdue task(s) and N due this week" ("task" for exactly 1).
- Four stat cards: Assigned to me, Due this week, Overdue (number in danger red when > 0), Completed this week (lime card). Each number has a small "task"/"tasks" beside it (secondary colour, on the number's baseline). Clicking one filters My tasks; clicking again or the chip clears it. The filter lives in the URL (`?filter=overdue`).
- Layout from lg up: three rows, a wide card and a narrow one in each (`minmax(0,1.6fr) minmax(0,1fr)`), both cards of a row the same height: My tasks | Projects, Next 7 days | Open work by priority, Completed, last 14 days | Team activity. Phones: one column in the order My tasks, Next 7 days, Open work by priority, Projects, Completed, Team activity. No card grows without limit.
- My tasks: a count pill beside the title (all my open tasks, every page). Grouped Overdue / Today / This week / Later / No due date, 6 tasks a page filled in group order (the most urgent always on page 1), with Previous / Next and "Page 1 of N"; a new stat-card filter goes back to page 1. The checkbox moves the task to its project's done column (optimistic). It shows only when `can("task.move")` allows (every task here is assigned to me, so in practice always). Completed tasks stay visible struck through until the next refetch.
- Projects: a count pill beside the title (all my projects), up to 5 rows and "View all". At-risk projects (at least one overdue task) come first, most overdue first, with an "At risk" pill (warning icon, danger text on the danger tint). Bars are lime (a darker lime, `--progress-fill`, so it shows on the pale track); the square by the name keeps the project colour.
- Next 7 days: today highlighted, one dot per task; a day's list shows up to 5 tasks, then "and N more". Open work by priority: split bar + legend.
- Completed, last 14 days: the one dark card (the sidebar's espresso). Total, "tasks", and a chip comparing this week (the last 7 days, today included) with the 7 before: "↑ N more than last week", "↓ N fewer than last week" or "Same as last week". Each day is a column of 5 dots, one lime dot per task (more than 5: all lit, the number above); the older week sits dimmed on a darker panel, labelled "Last week · N tasks" / "This week · N tasks". A lime curve joins the tops of the lit dots with hairlines under it; day letters below, "Today" last. Pointing at (or tapping) a day shows a line, a dot on the curve and "Tue 1 Dec · 1 task"; it rests on today. An sr-only list carries the 14 counts. Hand-built SVG, no chart library; fits 360px.
- Team activity: 5 at a time with Newer / Older.
- New user (no projects): one empty state only, "Create your first project".

## Projects (milestone 5)
- Under the title: "Pinned projects come first. Your first 3 pins show in the sidebar."
- Filter tabs: All / Owned by me / Shared with me (URL `?filter=`).
- Order within the active tab: pinned projects first (oldest pin first), then the rest by "updated", newest first.
- Pin toggle: 44px, top-right of every card, outside the card's link (no button inside a link). `aria-pressed`, labelled "Pin <name>" / "Unpin <name>". Pinned: lime background, filled pin. Not pinned: white, outlined pin. Any member can pin; no cap.
- Pinning is optimistic: the cached list changes straight away; if the request fails it is undone and an error toast shows.
- Toasts: "<name> pinned to your sidebar" (pins 1–3), "<name> pinned (only your first 3 pins show in the sidebar)" (pin 4 and later), "<name> unpinned".
- Card: colour tile with first letter, Owner (espresso + lime), Manager (teal) or Member (outline) badge, the description under the name (clamped to 2 lines with an ellipsis; nothing when empty), "Updated ..." line, done/total + percentage + bar, member avatars, and either "N overdue" (red chip) or the next due date.
- Dashed "New project" card at the end of the grid, plus the Create button, both open the dialog.
- New project dialog: live preview (the description shows under the name as you type, instead of "Preview"), name (required, max 60), an optional Description (3 rows, placeholder "e.g. Rebuilding the marketing site before the January launch", counter "N / 200"), 8 colours; Create is disabled until the name has text. On success: toast "<name> created" and open the new board.

## Board (milestone 6)
- Header: colour tile, name, the description as a subtitle when set (the owner sees a quiet "+ Add a description" when it's empty, which opens an inline field: Enter or blur saves, Esc cancels; members see nothing), "N tasks · N done · N members", member avatars, settings button (Invite arrives in milestone 7).
- Columns: each header has a grip handle ("Move column <name>"), for everyone; columns are dragged only by it. The owner's (and managers with manageColumns) drags change the team order; everyone else's change only their own view, shown as "Your order" with "Reset to team order" near the header (it resets cards too). Keyboard: focus the handle, Space, left/right arrows, Space (Esc cancels). Both are optimistic.
- Cards: anyone drags any card within its column; for members (and managers without "Change team task order in columns") that changes only their own view. Cards I can't move to another column show a small lock (secondary text colour, labelled "You can only move tasks assigned to you.") and snap back with that message as an error toast, by mouse or keyboard; nothing is sent. The owner sees a lime "New" badge (espresso text) on members' tasks they haven't opened.
- Members see "You've taken N of M open tasks." in secondary text next to the filters.
- Add column: the owner and managers with manageColumns; nothing for anyone else.
- Column menu: "Added by <name> · <date>" at the top; Rename for the owner and managers with manageColumns; Set as done for the owner only; Delete for the owner and managers with deleteColumns (never the done column for managers).
- Filters: priority pills (All/High/Medium/Low) and "Only my tasks" (UI slice).
- Columns are 300px; the done column shows a "Done column" badge and its cards are struck through with a green date.
- Due chips: "Nd late" in danger red, "Today" espresso, "Tomorrow", otherwise "20 Nov".
- Drop target: the column gets a dashed espresso outline and a warm background.
- Quick add at the bottom of each column: for the owner and managers who may assign, Enter adds and keeps the field open, Esc closes. Members (and managers without createAndAssign) get a small form: title, description (at least 20 characters; placeholder "What needs doing, and why? E.g. The checkout button does nothing on Safari, customers can't pay."), an optional due date with "You can't change this later" under it, and "Add task". The task is assigned to them.
- Column menu: Rename (inline), Set as done column, Delete column; on the last column, "A board needs at least one column" instead of Delete.
- Task drawer slides in from the right (460px), URL `?task=<id>`: title, column select (the keyboard alternative to dragging), assignee, priority, due date, description, notes, recent activity, Delete task. Changes save automatically. Esc or the overlay closes it.
  - Fields I can't change show as plain text (label and value), not disabled inputs. One short note at the top says what I can do: "You can view this task and add notes. Only its creator, the owner or a manager can change it." when nothing is mine to change, or, when some fields are, which ones (for example "You can move the task and add notes. Only its creator, the owner or a manager can change the details and the due date.").
  - Assignee: a picker with everyone (and Unassigned) only for the owner and managers with createAndAssign; for everyone else, the name as text, plus a full-width "Assign to me" under it on an unassigned task outside the done column (disabled with "You've taken N open tasks. …" at the take limit).
  - On phones the drawer is full width and full height, and the Column | Assignee, Priority | Due date grid becomes one column.
  - Delete task only when allowed.
  - Notes under the description, oldest first: each in a sunken cream box with the author's initials avatar, name and time; a trash button on my own notes (on every note for the owner); "Add a note" field and button.
  - The owner opening a member's new task clears its "New" badge.
- Delete-column dialog: empty column → simple confirm. With tasks → "Move them, then delete the column" (default, with a target select) or "Delete the column and its N tasks" (danger, unlocked by typing the column name). Button label follows the choice.

## Account settings (milestone 9)
- Two-column sections: title + description on the left, card on the right.
- Profile: initials avatar, name (Save enabled only when changed), read-only email with a note.
- Password: current/new/confirm with live checks, the strength meter under the new password, and one show/hide toggle; Google- or GitHub-only users see "You sign in with Google" (or GitHub) instead.
- Session: "Signed in with Google", "GitHub" or "email and password" (how this session signed in, from the session token), and Sign out (danger outline).

## Continue with Google
- Follows Google's sign-in branding: white fill, #747775 border, #1F1F1F text (tokens `--google-button-*`), the standard four-colour "G" (the one raw-hex exception, in `googleIcon.tsx`), "Continue with Google". It reads clearly on our cream.
- Above "Continue with GitHub" on sign in, sign up and the invite page (the invite page now has both, coming back to the invite). Hidden where `AUTH_GOOGLE_ID` isn't set.
- Shares the "sign-in in progress" state: clicking it shows "Opening Google…" and disables GitHub and the form.

## Email verification
- **`/verify-email`** (auth shell, deep plum panel: "One code and you're in." with a wiggling envelope; the form on the left):
  - "Confirm your email" and "We sent a 6-digit code to <email>."
  - Six boxes under "Your 6-digit code": numeric keyboard (`inputMode="numeric"`), the first with `autocomplete="one-time-code"` so phones offer the code from the email. Typing moves to the next box, Backspace on an empty box moves back, the arrow keys move between boxes, and pasting a whole code fills all six from any box. It submits by itself on the sixth digit; a "Confirm email" button does the same.
  - Under the boxes, one message line: "Wrong code. N attempts left." (the boxes clear for another try), "This code has expired. Send a new one.", "Too many attempts. Send a new code.", or "Checking your code…". Then "Can't find it? Check your spam folder." (Gmail often files our emails as spam for now.)
  - "Resend code": "Resend code in 42s" and disabled for 60 seconds after each send; after 3 codes in an hour, "You've asked for 3 codes in the last hour. You can ask again in N minutes." A new code clears the boxes. There's no "Do this later" (the verification gate). Below a divider: "Continue with Google instead" (when Google is set up; signs out first), "Use a different email" (a confirm box: "This removes the account for <email> so you can start again." with "Yes, start again" and Cancel), and "Sign out".
  - Success: toast "Email confirmed", then back to `callbackUrl` (same-site only) or the dashboard. Already verified: "Your email is confirmed" and Continue.
- **`/verify-email/link/[token]`** (same shell): "Confirm your email", "One click and your email is confirmed." and a "Confirm my email" button. Opening the page does nothing; only the click does (scanners open links). Then "Email confirmed" with "Go to Flowboard", or "This link has expired" / "This link was already used" / "This link doesn't work", each with "Send a new code".
- The old "Confirm your email to invite people" banner is gone: unverified users never reach the app shell.
- **Invite form, unverified** (the board's Invite dialog and the settings Members card share it): "Invite by email", "Confirm your email before inviting people." and an "Enter code" button instead of the email field.

## New-password fields
- Live checks: "At least 10 characters", "One special character", "Passwords match".
- "Passwords can't contain < or >" appears under the field as soon as one is typed (other errors wait until the field is left or the form submitted).
- **Strength meter** under the new-password field (sign-up, reset, change): a 3-part bar plus "Password strength: Weak / Fair / Strong", announced politely (`aria-live`). Weak fills one part in danger red, Fair two in warning amber, Strong three in success green (`--feedback-warning`, `--feedback-success`); the word is always shown, so colour is never the only signal. It guides but never blocks submitting.
- Scoring (`src/utilities/helpers/passwordStrength.ts`): length points (10–11: 1, 12–13: 2, 14–15: 3, 16–19: 4, 20+: 5), plus one per kind of character beyond the first (lowercase, uppercase, digits, symbols), minus 2 for repeats (aaa, or 4 or fewer different characters) and 1 for a simple sequence (abc, 123, qwerty, forwards or backwards). Strong from 6, Fair from 4. Always Weak while a rule fails, including containing your name or email.

## Forms while submitting
- `FormFieldset` (`src/components/ui/form/formFieldset.tsx`) wraps each form's fields; `className="contents"` keeps the form's own layout. When it unlocks with nothing focused, focus goes to the first invalid field, or back to the field that had it (quick add keeps the cursor for the next task).
- Disabled inputs stay readable: sunken background and secondary text, never faded to near-white on cream.
- `Button` takes `loadingText`; a loading button keeps full colour, with a spinner in place of its icon. Other disabled buttons fade as before.
- Sign-in and sign-up share one "sign-in in progress" state (`signInProgress.tsx`), reset when the browser restores the page from its back-forward cache.

## Privacy and terms pages
- `/privacy` and `/terms` use the landing page's colours and footer around one readable column (max 48rem), with a "Last updated" date (`LEGAL_LAST_UPDATED` in `legalPage.tsx`).
- The footer gains a "Legal" group; its section links are now `/#how`, `/#features`, `/#faq`, so they work from these pages too.
- Both are in the sitemap and allowed in robots.txt.

## Decisions that change the plan docs
1. **Project colour is stored as a key, not hex**: `vermilion | espresso | lime | blue | teal | plum | amber | rose`. The frontend maps keys to tokens and to a readable text colour. (Amends `docs/plan/03-data-model.md`: Project.colour is an enum.)
2. **New columns are inserted just before the done column**, so Done stays last.
3. **Deleting the done column moves the isDone flag** to the column the tasks were moved to, or to the last remaining column. A project always has exactly one done column.
4. **Quick-added tasks** start as MEDIUM priority, unassigned, no due date.
5. **Deleting a task** has no confirmation dialog; the toast offers Undo for about 5 seconds (soft delete in the cache, the request fires when the toast closes).
6. **Danger colour** is #B3261E (delete actions, overdue numbers, late chips). Primary hover stays a darker vermilion.
7. **Roles and badges.** Owner: espresso with lime text. Manager: teal (the project teal token, white text, 5.2:1). Member: sand (13.7:1) in settings, outline on project cards. "New": lime with espresso text (14:1). Role tokens live in `globals.css` (`--badge-manager`, `--badge-member`, `--badge-new`, each with `-fg`).
