// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const api = vi.hoisted(() => ({
  instructionApi: { getAll: vi.fn(), getByType: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/lib/api", () => api);
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/components/ui/rich-content-editor", () => ({
  RichContentEditor: ({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) => (
    <textarea aria-label={placeholder} value={value} onChange={(event) => onChange(event.target.value)} />
  ),
}));

import { InstructionList } from "../InstructionList";

const saved = [
  { id: 2, content: "Second", type: "exam", order_index: 1, is_active: true },
  { id: 1, content: "First", type: "exam", order_index: 0, is_active: true },
];

beforeEach(() => {
  vi.clearAllMocks();
  api.instructionApi.getAll.mockResolvedValue(saved);
  api.instructionApi.getByType.mockResolvedValue([]);
  api.instructionApi.update.mockResolvedValue({});
  api.instructionApi.delete.mockResolvedValue(undefined);
  api.instructionApi.create.mockImplementation(async (data: any) => ({ id: 9, ...data }));
});

describe("InstructionList", () => {
  it("loads an exam's instructions in their saved order", async () => {
    render(<InstructionList scope="exam" contextId={4} />);
    await screen.findByText("First");
    expect(api.instructionApi.getAll).toHaveBeenCalledWith("App\\Models\\Exam", 4);
    const items = screen.getAllByRole("listitem").map((li) => li.textContent);
    expect(items[0]).toContain("First");
    expect(items[1]).toContain("Second");
  });

  it("loads global instructions by type, not by an empty context", async () => {
    render(<InstructionList scope="global" />);
    await waitFor(() => expect(api.instructionApi.getByType).toHaveBeenCalledWith("global"));
    expect(api.instructionApi.getAll).not.toHaveBeenCalled();
  });

  it("adds an instruction at the end", async () => {
    render(<InstructionList scope="exam" contextId={4} />);
    await screen.findByText("First");
    fireEvent.change(screen.getByRole("textbox", { name: /Write an instruction/ }), { target: { value: "Use a pencil." } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await screen.findByText("Use a pencil.");
    expect(api.instructionApi.create).toHaveBeenCalledWith(
      expect.objectContaining({ content: "Use a pencil.", type: "exam", context_type: "App\\Models\\Exam", context_id: 4, order_index: 2 }),
    );
  });

  it("moves an instruction down and saves both positions", async () => {
    render(<InstructionList scope="exam" contextId={4} />);
    await screen.findByText("First");
    fireEvent.click(screen.getAllByRole("button", { name: "Move instruction down" })[0]);
    await waitFor(() => expect(api.instructionApi.update).toHaveBeenCalledTimes(2));
    expect(api.instructionApi.update).toHaveBeenCalledWith(1, { order_index: 1 });
    expect(api.instructionApi.update).toHaveBeenCalledWith(2, { order_index: 0 });
  });

  it("edits in place", async () => {
    render(<InstructionList scope="exam" contextId={4} />);
    await screen.findByText("First");
    fireEvent.click(screen.getAllByRole("button", { name: "Edit instruction" })[0]);
    fireEvent.change(screen.getByRole("textbox", { name: /Edit instruction/ }), { target: { value: "First, read carefully." } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText("First, read carefully.");
    expect(api.instructionApi.update).toHaveBeenCalledWith(1, { content: "First, read carefully." });
  });

  it("asks before deleting", async () => {
    render(<InstructionList scope="exam" contextId={4} />);
    await screen.findByText("First");
    fireEvent.click(screen.getAllByRole("button", { name: "Delete instruction" })[0]);
    expect(api.instructionApi.delete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(screen.queryByText("First")).not.toBeInTheDocument());
    expect(api.instructionApi.delete).toHaveBeenCalledWith(1);
  });
});
