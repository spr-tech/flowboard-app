import { describe, expect, it } from "vitest";

import { makeStore } from "./store";
import {
  boardFiltersReset,
  boardPriorityFilterChanged,
  dialogClosed,
  justCreatedCleared,
  justCreatedScrolled,
  selectIsJustCreated,
  selectShouldScrollTo,
  tasksJustCreated,
  dialogOpened,
  landingMenuClosed,
  landingMenuToggled,
  mobileMenuClosed,
  mobileMenuOpened,
  onlyMyTasksToggled,
  selectBoardPriorityFilter,
  selectIsLandingMenuOpen,
  selectIsMobileMenuOpen,
  selectOnlyMyTasks,
  selectOpenDialog,
  uiSlice,
} from "./uiSlice";

describe("uiSlice", () => {
  it("starts with every menu and dialog closed, no filters and nothing pending", () => {
    expect(uiSlice.getInitialState()).toEqual({
      isMobileMenuOpen: false,
      isLandingMenuOpen: false,
      openDialog: null,
      boardPriorityFilter: "all",
      onlyMyTasks: false,
      justCreated: { taskIds: [], scrollToId: null },
    });
  });

  it("opens one dialog at a time and closes it", () => {
    const store = makeStore();

    store.dispatch(dialogOpened({ kind: "newProject" }));
    expect(selectOpenDialog(store.getState())).toEqual({ kind: "newProject" });

    store.dispatch(dialogOpened({ kind: "deleteColumn", columnId: "c1" }));
    expect(selectOpenDialog(store.getState())).toEqual({ kind: "deleteColumn", columnId: "c1" });

    store.dispatch(dialogClosed());
    expect(selectOpenDialog(store.getState())).toBeNull();
  });

  it("sets the board filters and resets them together", () => {
    const store = makeStore();

    store.dispatch(boardPriorityFilterChanged("HIGH"));
    store.dispatch(onlyMyTasksToggled());
    expect(selectBoardPriorityFilter(store.getState())).toBe("HIGH");
    expect(selectOnlyMyTasks(store.getState())).toBe(true);

    store.dispatch(boardFiltersReset());
    expect(selectBoardPriorityFilter(store.getState())).toBe("all");
    expect(selectOnlyMyTasks(store.getState())).toBe(false);
  });

  it("opens and closes the mobile menu", () => {
    const opened = uiSlice.reducer(undefined, mobileMenuOpened());
    expect(opened.isMobileMenuOpen).toBe(true);

    expect(uiSlice.reducer(opened, mobileMenuClosed()).isMobileMenuOpen).toBe(false);
  });

  it("toggles and closes the landing menu, separately from the app's drawer", () => {
    const store = makeStore();

    store.dispatch(landingMenuToggled());
    expect(selectIsLandingMenuOpen(store.getState())).toBe(true);
    expect(selectIsMobileMenuOpen(store.getState())).toBe(false);

    store.dispatch(landingMenuToggled());
    expect(selectIsLandingMenuOpen(store.getState())).toBe(false);

    store.dispatch(landingMenuToggled());
    store.dispatch(landingMenuClosed());
    expect(selectIsLandingMenuOpen(store.getState())).toBe(false);
  });

  it("gives every store its own state", () => {
    const first = makeStore();
    const second = makeStore();

    first.dispatch(mobileMenuOpened());

    expect(selectIsMobileMenuOpen(second.getState())).toBe(false);
  });
});

describe("justCreated (the brief highlight on tasks I just created)", () => {
  it("marks the new tasks, scrolls to the first, and clears each one on its own", () => {
    const store = makeStore();
    store.dispatch(tasksJustCreated({ taskIds: ["a", "b"] }));
    expect(selectIsJustCreated(store.getState(), "a")).toBe(true);
    expect(selectIsJustCreated(store.getState(), "b")).toBe(true);
    expect(selectShouldScrollTo(store.getState(), "a")).toBe(true);
    expect(selectShouldScrollTo(store.getState(), "b")).toBe(false);

    store.dispatch(justCreatedScrolled());
    expect(selectShouldScrollTo(store.getState(), "a")).toBe(false);

    store.dispatch(justCreatedCleared("a"));
    expect(selectIsJustCreated(store.getState(), "a")).toBe(false);
    expect(selectIsJustCreated(store.getState(), "b")).toBe(true);
  });

  it("highlights without scrolling when asked not to scroll (quick add)", () => {
    const store = makeStore();
    store.dispatch(tasksJustCreated({ taskIds: ["a"], scroll: false }));
    expect(selectIsJustCreated(store.getState(), "a")).toBe(true);
    expect(store.getState().ui.justCreated.scrollToId).toBeNull();
  });

  it("replaces the last create's tasks, and is forgotten when the board is left", () => {
    const store = makeStore();
    store.dispatch(tasksJustCreated({ taskIds: ["a"] }));
    store.dispatch(tasksJustCreated({ taskIds: ["c"] }));
    expect(selectIsJustCreated(store.getState(), "a")).toBe(false);
    expect(selectShouldScrollTo(store.getState(), "c")).toBe(true);

    store.dispatch(boardFiltersReset());
    expect(store.getState().ui.justCreated).toEqual({ taskIds: [], scrollToId: null });
  });
});
