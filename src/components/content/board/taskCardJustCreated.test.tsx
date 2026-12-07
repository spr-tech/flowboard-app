// A task I just created lights up briefly (useJustCreated). The mutations mark the new tasks;
// the cards are rendered after the server answered, with fake timers for the 3 seconds.
import { act, render, screen } from "@testing-library/react";
import { DndContext } from "@dnd-kit/core";
import { SortableContext } from "@dnd-kit/sortable";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { BoardTask } from "@/models/responses/boardResponses";
import { projectsService } from "@/services/projectsService";
import { tasksService } from "@/services/tasksService";
import { makeStore } from "@/stores/store";
import { boardFiltersReset } from "@/stores/uiSlice";
import { stubReducedMotion } from "@/test/matchMedia";
import { boardTask, projectDetail } from "@/test/projectFixtures";
import { jsonResponse, mockFetch } from "@/test/renderWithStore";
import { JUST_CREATED_MS } from "@/utilities/hooks/useJustCreated";
import { TaskCard } from "./taskCard";

vi.mock("@/components/ui/toast/toast", () => ({ toast: vi.fn(), dismissToast: vi.fn() }));

type Store = ReturnType<typeof makeStore>;
const scrollIntoView = vi.fn();

/** A store with the board cached; writes answer with `answer`. */
async function storeWithBoard(answer: () => Response) {
  mockFetch((request) =>
    request.method === "GET" && new URL(request.url).pathname === "/api/projects/p1"
      ? jsonResponse(200, projectDetail({ tasks: [boardTask("old")] }))
      : answer()
  );
  const store = makeStore();
  await store.dispatch(projectsService.endpoints.getProject.initiate("p1"));
  return store;
}

/** The cards, rendered once the server has answered; the highlight's 3s run on fake timers. */
function showCards(store: Store, tasks: BoardTask[]) {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  render(
    <Provider store={store}>
      <DndContext>
        <SortableContext items={tasks.map((task) => task.id)}>
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} isInDoneColumn={false} today="2026-12-07" onOpen={vi.fn()} />
          ))}
        </SortableContext>
      </DndContext>
    </Provider>
  );
}

const card = (title: string) => screen.getByRole("button", { name: new RegExp(`^${title}\.`) });
const afterHighlight = () => act(() => vi.advanceTimersByTime(JUST_CREATED_MS));

beforeEach(() => {
  scrollIntoView.mockClear();
  Element.prototype.scrollIntoView = scrollIntoView;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a task I just created", () => {
  it("fades its highlight out over 3s after a single create, scrolled into view, then looks normal", async () => {
    const created = boardTask("new", { title: "New one" });
    const store = await storeWithBoard(() => jsonResponse(201, created));
    await store.dispatch(
      tasksService.endpoints.createTask.initiate({ projectId: "p1", title: "New one", columnId: "todo" })
    );

    showCards(store, [created, boardTask("old", { title: "Old one" })]);

    expect(card("New one")).toHaveClass("animate-just-created");
    expect(card("Old one")).not.toHaveClass("animate-just-created");
    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest", inline: "nearest", behavior: "smooth" });

    act(() => vi.advanceTimersByTime(JUST_CREATED_MS - 1));
    expect(card("New one")).toHaveClass("animate-just-created");
    afterHighlight();
    expect(card("New one")).not.toHaveClass("animate-just-created");
    expect(store.getState().ui.justCreated).toEqual({ taskIds: [], scrollToId: null });
  });

  it("from quick add: highlighted but not scrolled to, so the input stays in view; scrollToNew isn't sent", async () => {
    const created = boardTask("new", { title: "New one" });
    const store = await storeWithBoard(() => jsonResponse(201, created));
    await store.dispatch(
      tasksService.endpoints.createTask.initiate({
        projectId: "p1",
        title: "New one",
        columnId: "todo",
        scrollToNew: false,
      })
    );
    const post = vi
      .mocked(fetch)
      .mock.calls.map(([r]) => r as Request)
      .find((r) => r.method === "POST");
    expect(await post?.json()).toEqual({ title: "New one", columnId: "todo" });

    showCards(store, [created]);

    expect(card("New one")).toHaveClass("animate-just-created");
    expect(scrollIntoView).not.toHaveBeenCalled();
    afterHighlight();
    expect(card("New one")).not.toHaveClass("animate-just-created");
  });

  it("highlights every card of a bulk add together, and scrolls only to the first one sent", async () => {
    const batch = [boardTask("n1", { title: "First" }), boardTask("n2", { title: "Second" })];
    const store = await storeWithBoard(() => jsonResponse(201, { tasks: batch }));
    await store.dispatch(
      tasksService.endpoints.bulkCreateTasks.initiate({
        projectId: "p1",
        tasks: batch.map((task) => ({ title: task.title, columnId: "todo" })),
      })
    );

    showCards(store, [batch[1], batch[0]]);

    expect(card("First")).toHaveClass("animate-just-created");
    expect(card("Second")).toHaveClass("animate-just-created");
    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(scrollIntoView.mock.contexts[0]).toBe(card("First"));

    afterHighlight();
    expect(card("First")).not.toHaveClass("animate-just-created");
    expect(card("Second")).not.toHaveClass("animate-just-created");
  });

  it("under reduced motion: a still highlight for 3s and an instant scroll", async () => {
    stubReducedMotion();
    const created = boardTask("new", { title: "New one" });
    const store = await storeWithBoard(() => jsonResponse(201, created));
    await store.dispatch(
      tasksService.endpoints.createTask.initiate({ projectId: "p1", title: "New one", columnId: "todo" })
    );

    showCards(store, [created]);

    expect(card("New one")).toHaveClass("just-created-static");
    expect(card("New one")).not.toHaveClass("animate-just-created");
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "nearest", inline: "nearest", behavior: "auto" });
    afterHighlight();
    expect(card("New one")).not.toHaveClass("just-created-static");
  });

  it("isn't highlighted when the create fails, or after I leave the board", async () => {
    const store = await storeWithBoard(() =>
      jsonResponse(400, { error: { code: "VALIDATION_FAILED", message: "Check the form" } })
    );
    await store.dispatch(tasksService.endpoints.createTask.initiate({ projectId: "p1", title: "", columnId: "todo" }));
    expect(store.getState().ui.justCreated.taskIds).toEqual([]);

    const created = boardTask("new", { title: "New one" });
    const ok = await storeWithBoard(() => jsonResponse(201, created));
    await ok.dispatch(
      tasksService.endpoints.createTask.initiate({ projectId: "p1", title: "New one", columnId: "todo" })
    );
    ok.dispatch(boardFiltersReset());
    showCards(ok, [created]);
    expect(card("New one")).not.toHaveClass("animate-just-created");
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
