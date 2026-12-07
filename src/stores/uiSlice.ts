// Client-only UI state: things the server doesn't know and the URL doesn't need to share.
// Server data never goes here (it lives in the RTK Query cache); shareable state goes in the URL.
import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

/**
 * The one dialog that's open, if any. A typed slot rather than a boolean per dialog: one dialog
 * at a time, everything serializable, and a new dialog is one more line here. Radix does the
 * focus trap, Escape and overlay; this only says which dialog is showing. (The task drawer lives
 * in the URL instead, because it's shareable.)
 */
export type OpenDialog =
  | { kind: "newProject" }
  | { kind: "deleteProject" }
  | { kind: "leaveProject" }
  | { kind: "deleteColumn"; columnId: string }
  | { kind: "invite" }
  | { kind: "bulkTasks" }
  | { kind: "signOut" };

export type BoardPriorityFilter = "all" | "HIGH" | "MEDIUM" | "LOW";

export type UiState = {
  /** The phone-sized navigation drawer (the sidebar is always visible on md and up). */
  isMobileMenuOpen: boolean;
  /** The landing page's phone menu (under md). Separate from the app shell's drawer. */
  isLandingMenuOpen: boolean;
  openDialog: OpenDialog | null;
  /** Board filters: reset when the board is left, so another project never opens filtered. */
  boardPriorityFilter: BoardPriorityFilter;
  onlyMyTasks: boolean;
  /**
   * Tasks I just created, highlighted briefly on the board (each card clears itself after 3s).
   * Never stored or sent: a reload shows nothing. scrollToId: the card to bring into view.
   */
  justCreated: { taskIds: string[]; scrollToId: string | null };
};

const initialState: UiState = {
  isMobileMenuOpen: false,
  isLandingMenuOpen: false,
  openDialog: null,
  boardPriorityFilter: "all",
  onlyMyTasks: false,
  justCreated: { taskIds: [], scrollToId: null },
};

export const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    // Redux Toolkit lets reducers "mutate" the draft; it produces a new object for us (Immer).
    mobileMenuOpened(state) {
      state.isMobileMenuOpen = true;
    },
    mobileMenuClosed(state) {
      state.isMobileMenuOpen = false;
    },
    landingMenuToggled(state) {
      state.isLandingMenuOpen = !state.isLandingMenuOpen;
    },
    landingMenuClosed(state) {
      state.isLandingMenuOpen = false;
    },
    dialogOpened(state, action: PayloadAction<OpenDialog>) {
      state.openDialog = action.payload;
    },
    dialogClosed(state) {
      state.openDialog = null;
    },
    boardPriorityFilterChanged(state, action: PayloadAction<BoardPriorityFilter>) {
      state.boardPriorityFilter = action.payload;
    },
    onlyMyTasksToggled(state) {
      state.onlyMyTasks = !state.onlyMyTasks;
    },
    boardFiltersReset(state) {
      state.boardPriorityFilter = "all";
      state.onlyMyTasks = false;
      // Leaving the board ends the highlight too, so coming back never replays it.
      state.justCreated = initialState.justCreated;
    },
    /**
     * I just created these tasks (in order): highlight them all, and scroll to the first unless
     * `scroll` is false (quick add, whose input stays open at the bottom of the column).
     */
    tasksJustCreated(state, action: PayloadAction<{ taskIds: string[]; scroll?: boolean }>) {
      const { taskIds, scroll = true } = action.payload;
      state.justCreated = { taskIds, scrollToId: scroll ? (taskIds[0] ?? null) : null };
    },
    justCreatedScrolled(state) {
      state.justCreated.scrollToId = null;
    },
    /** A card's highlight is over. */
    justCreatedCleared(state, action: PayloadAction<string>) {
      state.justCreated.taskIds = state.justCreated.taskIds.filter((id) => id !== action.payload);
      if (state.justCreated.scrollToId === action.payload) state.justCreated.scrollToId = null;
    },
  },
  selectors: {
    selectIsMobileMenuOpen: (state) => state.isMobileMenuOpen,
    selectIsLandingMenuOpen: (state) => state.isLandingMenuOpen,
    selectOpenDialog: (state) => state.openDialog,
    selectBoardPriorityFilter: (state) => state.boardPriorityFilter,
    selectOnlyMyTasks: (state) => state.onlyMyTasks,
    selectIsJustCreated: (state, taskId: string) => state.justCreated.taskIds.includes(taskId),
    selectShouldScrollTo: (state, taskId: string) => state.justCreated.scrollToId === taskId,
  },
});

export const {
  mobileMenuOpened,
  mobileMenuClosed,
  landingMenuToggled,
  landingMenuClosed,
  dialogOpened,
  dialogClosed,
  boardPriorityFilterChanged,
  onlyMyTasksToggled,
  boardFiltersReset,
  tasksJustCreated,
  justCreatedScrolled,
  justCreatedCleared,
} = uiSlice.actions;
export const {
  selectIsMobileMenuOpen,
  selectIsLandingMenuOpen,
  selectOpenDialog,
  selectBoardPriorityFilter,
  selectOnlyMyTasks,
  selectIsJustCreated,
  selectShouldScrollTo,
} = uiSlice.selectors;
