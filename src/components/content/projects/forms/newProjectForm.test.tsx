import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { jsonResponse, mockFetch, renderWithStore } from "@/test/renderWithStore";
import { NewProjectForm } from "./newProjectForm";

vi.mock("@/components/ui/toast/toast", () => ({ toast: vi.fn() }));

describe("NewProjectForm", () => {
  it("keeps Create disabled until the name has text, and previews it", async () => {
    renderWithStore(<NewProjectForm onCreated={vi.fn()} onCancel={vi.fn()} />);
    const create = screen.getByRole("button", { name: "Create project" });
    expect(create).toBeDisabled();

    await userEvent.type(screen.getByLabelText("Project name"), "   ");
    expect(create).toBeDisabled();

    await userEvent.type(screen.getByLabelText("Project name"), "Launch");
    expect(create).toBeEnabled();
    expect(screen.getByText("Launch")).toBeInTheDocument();
  });

  it("posts the name and chosen colour, then hands back the new project", async () => {
    const created = { id: "p1", name: "Launch", colour: "teal" };
    const fetchMock = mockFetch((request) =>
      request.method === "POST" ? jsonResponse(201, created) : jsonResponse(200, [])
    );
    const onCreated = vi.fn();
    renderWithStore(<NewProjectForm onCreated={onCreated} onCancel={vi.fn()} />);

    await userEvent.type(screen.getByLabelText("Project name"), "  Launch ");
    await userEvent.click(screen.getByRole("radio", { name: "Teal" }));
    await userEvent.click(screen.getByRole("button", { name: "Create project" }));

    await vi.waitFor(() => expect(onCreated).toHaveBeenCalledWith(created));
    const request = fetchMock.mock.calls.map(([r]) => r as Request).find((r) => r.method === "POST") as Request;
    expect(request).toBeDefined();
    // No description typed: sent as null (the schema turns empty into null).
    expect(await request.json()).toEqual({ name: "Launch", colour: "teal", description: null });
  });

  it("previews the description under the name as it is typed, with a counter", async () => {
    renderWithStore(<NewProjectForm onCreated={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByText("Preview")).toBeInTheDocument();
    expect(screen.getByLabelText("Description")).toHaveAttribute(
      "placeholder",
      "e.g. Rebuilding the marketing site before the January launch"
    );

    await userEvent.type(screen.getByLabelText("Description"), "For the launch");

    // In the preview card (the textarea holds the same text).
    expect(screen.getByText("For the launch", { selector: "span" })).toBeInTheDocument();
    expect(screen.queryByText("Preview")).not.toBeInTheDocument();
    expect(screen.getByText("14 / 200")).toBeInTheDocument();
  });

  it("sends the trimmed description", async () => {
    const fetchMock = mockFetch((request) =>
      request.method === "POST" ? jsonResponse(201, { id: "p1", name: "Launch" }) : jsonResponse(200, [])
    );
    renderWithStore(<NewProjectForm onCreated={vi.fn()} onCancel={vi.fn()} />);

    await userEvent.type(screen.getByLabelText("Project name"), "Launch");
    await userEvent.type(screen.getByLabelText("Description"), "  For the launch  ");
    await userEvent.click(screen.getByRole("button", { name: "Create project" }));

    const post = () => fetchMock.mock.calls.map(([r]) => r as Request).find((r) => r.method === "POST");
    await vi.waitFor(() => expect(post()).toBeDefined());
    expect(await post()?.json()).toMatchObject({ description: "For the launch" });
  });

  it("shows a server field error on the field", async () => {
    mockFetch(() =>
      jsonResponse(400, {
        error: { code: "VALIDATION_FAILED", message: "Check the form", fields: { name: "That name is taken" } },
      })
    );
    renderWithStore(<NewProjectForm onCreated={vi.fn()} onCancel={vi.fn()} />);

    await userEvent.type(screen.getByLabelText("Project name"), "Launch");
    await userEvent.click(screen.getByRole("button", { name: "Create project" }));

    expect(await screen.findByText("That name is taken")).toBeInTheDocument();
  });

  it("starts on Vermilion and offers all 8 colours", () => {
    renderWithStore(<NewProjectForm onCreated={vi.fn()} onCancel={vi.fn()} />);

    expect(screen.getAllByRole("radio")).toHaveLength(8);
    expect(screen.getByRole("radio", { name: "Vermilion" })).toBeChecked();
  });
  it("warns, without blocking, when I already have a project with that name", async () => {
    mockFetch(() => jsonResponse(200, [{ id: "p9", name: "Bug test" }]));
    renderWithStore(<NewProjectForm onCreated={vi.fn()} onCancel={vi.fn()} />);

    await userEvent.type(screen.getByLabelText("Project name"), "bug  TEST");

    expect(await screen.findByText("You already have a project called Bug test.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Create project" })).toBeEnabled();
  });
});
