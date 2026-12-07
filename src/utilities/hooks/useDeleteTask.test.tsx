import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { toast, type ToastOptions } from "@/components/ui/toast/toast";
import { projectsService } from "@/services/projectsService";
import { makeStore } from "@/stores/store";
import { boardTask, projectDetail } from "@/test/projectFixtures";
import { jsonResponse, mockFetch } from "@/test/renderWithStore";
import { useDeleteTask } from "./useDeleteTask";

vi.mock("@/components/ui/toast/toast", () => ({ toast: vi.fn(), dismissToast: vi.fn() }));

const task = boardTask("a", { title: "Fix login", position: 3000 });
const board = projectDetail({ tasks: [task, boardTask("b")] });

type Answers = { delete?: () => Response; restore?: () => Response };

async function setup(answers: Answers = {}) {
  const fetchMock = mockFetch((request) => {
    if (request.method === "DELETE") return (answers.delete ?? (() => jsonResponse(200, { id: "a" })))();
    if (request.url.endsWith("/restore")) return (answers.restore ?? (() => jsonResponse(200, task)))();
    return jsonResponse(200, board);
  });
  const store = makeStore();
  await store.dispatch(projectsService.endpoints.getProject.initiate("p1"));
  const wrapper = ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;
  const { result } = renderHook(() => useDeleteTask("p1"), { wrapper });
  const calls = (match: (request: Request) => boolean) =>
    fetchMock.mock.calls.filter(([request]) => match(request as Request)).length;
  const cached = () =>
    projectsService.endpoints.getProject
      .select("p1")(store.getState())
      .data?.tasks.map((t) => t.id);
  return { result, calls, cached };
}

const lastToast = () => vi.mocked(toast).mock.calls.at(-1)?.[0] as ToastOptions | undefined;

describe("useDeleteTask", () => {
  beforeEach(() => vi.mocked(toast).mockClear());

  it("sends the delete at once, removes the card, then offers Undo for 5 seconds", async () => {
    const { result, calls, cached } = await setup();
    act(() => result.current({ id: "a", title: "Fix login" }));

    expect(cached()).toEqual(["b"]);
    await waitFor(() => expect(lastToast()).toMatchObject({ message: "Task deleted", duration: 5000 }));
    expect(lastToast()?.action?.label).toBe("Undo");
    expect(calls((r) => r.method === "DELETE" && r.url.endsWith("/api/tasks/a"))).toBe(1);
  });

  it("Undo asks the server to restore the task and puts it back on the board", async () => {
    const { result, calls, cached } = await setup();
    act(() => result.current({ id: "a", title: "Fix login" }));
    await waitFor(() => expect(lastToast()).toBeDefined());

    act(() => lastToast()?.action?.onClick());

    await waitFor(() => expect(cached()).toEqual(expect.arrayContaining(["a", "b"])));
    expect(calls((r) => r.method === "POST" && r.url.endsWith("/api/tasks/a/restore"))).toBe(1);
  });

  it("puts the card back, with no Undo toast, when the server refuses the delete", async () => {
    const { result, cached } = await setup({
      delete: () => jsonResponse(403, { error: { code: "TASK_FORBIDDEN", message: "No." } }),
    });
    act(() => result.current({ id: "a", title: "Fix login" }));

    await waitFor(() => expect(cached()).toEqual(["a", "b"]));
    expect(vi.mocked(toast).mock.calls.some(([options]) => options.message === "Task deleted")).toBe(false);
  });

  it("leaves the card off the board when Undo is refused (too late)", async () => {
    const { result, cached } = await setup({
      restore: () => jsonResponse(409, { error: { code: "UNDO_EXPIRED", message: "Too late." } }),
    });
    act(() => result.current({ id: "a", title: "Fix login" }));
    await waitFor(() => expect(lastToast()?.message).toBe("Task deleted"));

    await act(async () => lastToast()?.action?.onClick());

    await waitFor(() => expect(cached()).toEqual(["b"]));
  });
});
