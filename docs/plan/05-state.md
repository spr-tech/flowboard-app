# 5. State (RTK Query + Redux)

| Kind of state | Home |
|---|---|
| Server data | RTK Query cache |
| Shareable/bookmarkable (open task, filters) | URL |
| UI only (menus, the open dialog, board filters, deletes in their Undo window) | `src/stores/uiSlice.ts` |
| Form input | React Hook Form |
| Who is signed in | Auth.js session |

## Setup (built in milestone 4)
- `src/stores/store.ts`: `makeStore()`, never a module-level store. On the server one module is shared by every request, so a single store could hold one user's data while rendering another's page. `combineSlices(uiSlice, baseApi)` plus the API middleware.
- `src/stores/storeProvider.tsx`: client component in the root layout (the auth screens use the store too, and they're outside the `(app)` group). One store per browser tab via a lazy `useState(makeStore)`; the Redux docs use `useRef`, but React's lint rules forbid reading a ref during render, and the lazy initialiser also runs once. Calls `setupListeners(store.dispatch)` in an effect and returns its cleanup, which is what makes `refetchOnFocus` / `refetchOnReconnect` work.
- `src/stores/hooks.ts`: `useAppDispatch`, `useAppSelector`, typed once.
- `src/configs/serviceConfig.ts`: the one `createApi` (`reducerPath: "api"`, base URL `/api`, all tag types, `refetchOnFocus: true`, `refetchOnReconnect: true`, default `keepUnusedDataFor: 60`). One API, because tags can only invalidate queries in the same API.
- `src/configs/baseQuery.ts`: `createBaseQuery()` wraps `fetchBaseQuery` (see "Errors" below). Kept apart from `serviceConfig.ts` so it can be tested by calling it directly with a mocked `fetch`.
- `src/services/<area>Service.ts`: `baseApi.injectEndpoints` per area: account, auth, then projects, board, tasks, members/invites, dashboard. Each URL is built from one `controller` constant. Components call the service's own hook (`useMe()`, `useResetTokenState()`) when an endpoint has subscription settings, so those settings apply everywhere.

## Errors
Every failed request becomes one `AppError` (`src/models/responses/apiError.ts`): `{ status: number | "NETWORK", code, message, fields? }`.
- Our error body → copied across. No answer (offline, timeout) → `NETWORK_ERROR` with "We couldn't reach Flowboard…". Anything else (a hosting error page that isn't JSON) → `UNKNOWN_ERROR`.
- `.unwrap()` throws the `AppError`, so forms check `error.code` and `error.fields` directly (`applyApiError`, `isAppError` in `src/utilities/helpers/applyApiError.ts`).

**Toasts:** the base query shows the error toast, with the server's own message and the id `error:<code>` (three failing requests show one toast). Components never catch-and-toast. No toast when:
- the error has `fields`: it's about form fields, so the form shows it;
- the status is 401: the page is about to change (below);
- the endpoint sets `extraOptions: { toast: false }`: its screen shows every failure inline. All auth endpoints do this.

**401:** a full page load (not a client navigation) to `/auth/session-ended?callbackUrl=<current page>`, once, however many requests fail together. That route clears the dead cookie with `signOut` (otherwise middleware would bounce `/login` back to `/dashboard`) and goes to `/login?reason=signed-out&callbackUrl=…`, keeping only same-site paths. The full load also empties the cache, so nothing from the ended session stays on screen. There's no token refresh: Auth.js renews the cookie by itself while the user is active, so a 401 means the session really is over.

## Tag types
`Project`, `Board`, `Member`, `Invite`, `Dashboard`, `Activity`, `Me`: an `as const` object in `src/utilities/enums/apiTags.ts` (no TypeScript enum), all registered in `createApi`.

A query *provides* tags; a mutation *invalidates* them; RTK Query refetches every query that provided an invalidated tag. When writing a mutation, list every query that could now be out of date.

| Mutation | Invalidates |
|---|---|
| Create / delete project | Project list, Dashboard (delete also Activity; never the deleted project's own tag, which would refetch into a 404) |
| Rename / recolour project | Project list, Dashboard; the response is written straight into that project's cache entry |
| Leave project | Project list, Dashboard, Activity, Member |
| Pin / unpin | nothing: optimistic (below) |
| Open a project (getProject) | not a mutation: its fresh `me.lastOpenedAt` is copied into the cached list, so the sidebar's recents update without a refetch |
| Add / edit / delete task | the returned task is written into the board (getProject) cache; then Project list, Dashboard, Activity |
| Move task | optimistic (below), then Project list, Dashboard, Activity |
| Column changes | that project (the board refetches: a done-column switch or a delete also changes tasks), Project list, Dashboard, Activity |
| Invite / cancel / resend | that project's Invite list |
| Remove member / leave | Member, Board, Project list, Activity |
| Rename me (settings) | Me |
| Mark a tour seen / replay tours | nothing: the returned me is written straight into the Me cache |

## Cache settings
In `src/utilities/constants/cacheTimes.ts` as `CACHE.<kind>`. RTK Query accepts `keepUnusedDataFor` per endpoint, but the refetch options only API-wide or per subscription (the options given to a `use…Query` hook). So each entry has an `endpoint` part (spread into the endpoint definition) and a `subscription` part (passed by the service's hook).

| Data | refetchOnMountOrArgChange (s) | keepUnusedDataFor (s) | Polling |
|---|---|---|---|
| Board | 30 | 120 | none |
| Dashboard sections | 30 | 120 | none |
| Activity | 30 | 120 | 30 s, `skipPollingIfUnfocused: true` (`ACTIVITY_POLLING`) |
| Projects list | 60 | 300 | none |
| Members / invites | 60 | 300 | none |
| Me | off, and no refetch on focus either | 600 | none |
| Reset-link check (`verifyResetToken`) | every mount, not on focus | 0 (never reused: a link's state changes once used) | none |

- `keepUnusedDataFor`: how long data stays cached after the last component using it unmounts.
- `refetchOnMountOrArgChange`: when a component mounts and cached data is older than this, refetch in the background while the cached data shows.

## Optimistic updates (only three, plus delete with Undo)
- **Move task:** in `onQueryStarted`, `updateQueryData` on the board (the getProject entry) to move the card instantly, with a temporary position from its cached neighbours (only for ordering in the cache; never sent) and a guessed completedAt → `await queryFulfilled` → on success, write the server's task (position, completedAt) into the cache → on failure, `patch.undo()`; the base query shows why.
- **Tick a task done on the dashboard:** same pattern.
- **Pin / unpin a project (milestone 5):** same pattern, applied to every cached copy of the project list (it is cached per `?today=`) and to the project itself if cached. On success the server's membership replaces the guess, so the server's clock decides pin order. The success toast waits for the server; a failure only shows the base query's error toast.

Everything else waits for the server, with a loading state on the button.

**Delete task with Undo** (`src/utilities/hooks/useDeleteTask.ts`): the task's id goes into `uiSlice.pendingDeleteTaskIds` and a toast offers Undo for 5 seconds. The board and drawer hide pending ids, so a refetch during the window can't bring the task back. Undo removes the id; the toast closing otherwise sends the DELETE, and the id is removed when it finishes (the task leaves the cache) or fails (it comes back, with the error toast). Leaving the board sends waiting deletes at once; `pagehide` sends them with `fetch(..., { keepalive: true })`.

## Dialogs
One typed slot, `uiSlice.openDialog` (`{ kind: "newProject" }`, `{ kind: "deleteColumn", columnId }`, …), rather than a boolean per dialog: one dialog at a time and everything serializable. Radix does the focus trap, Escape and overlay. No modal library: it would add a dependency and keep promises or components in state. The task drawer is not in the slot; it lives in the URL (`?task=<id>`) because it's shareable.

## Testing the data layer
- `src/test/renderWithStore.tsx`: `renderWithStore(ui)` (a fresh store per test, so no cached query leaks), `mockFetch(handler)` and `jsonResponse(status, body)`.
- The test setup resolves relative `Request` URLs against the page address, as a browser does, so tests use the real `/api` base URL.
