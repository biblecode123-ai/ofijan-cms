// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const api = vi.hoisted(() => ({
  exportDepartment: vi.fn(),
  validate: vi.fn(),
  apply: vi.fn(),
  batches: vi.fn(),
  revert: vi.fn(),
}));

vi.mock("@/lib/api", () => ({ questionMappingApi: api }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

import { DepartmentCurriculumMappingDialog } from "../DepartmentCurriculumMappingDialog";

const report = {
  ok: true,
  file_errors: [],
  summary: { total: 3, will_update: 1, unchanged: 1, skipped: 0, errors: 1 },
  rows: [
    { row: 3, question_id: 999, status: "error", message: "Question not found in this department." },
    {
      row: 1,
      question_id: 11,
      status: "will_update",
      message: null,
      current: { course_id: null, chapter_id: null, topic_id: null, sub_topic_id: null },
      new: { course_id: 10, chapter_id: 100, topic_id: 1000, sub_topic_id: null },
      confidence: "high",
      note: null,
    },
    { row: 2, question_id: 12, status: "unchanged", message: "Already mapped this way." },
  ],
  rows_truncated: false,
};

function upload() {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File([JSON.stringify({ questions: [] })], "dept-12-mapped.json", { type: "application/json" });
  fireEvent.change(input, { target: { files: [file] } });
  return file;
}

describe("DepartmentCurriculumMappingDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.batches.mockResolvedValue([]);
    api.validate.mockResolvedValue(report);
    api.apply.mockResolvedValue({ ...report, batch_id: 7, summary: { ...report.summary, updated: 1 } });
    vi.spyOn(window, "confirm").mockReturnValue(true);
  });

  it("checks an uploaded file and shows errors first, without saving anything", async () => {
    render(<DepartmentCurriculumMappingDialog department={{ id: 12, name: "Accounting" }} open onOpenChange={() => {}} />);
    const file = upload();

    await waitFor(() => expect(api.validate).toHaveBeenCalledWith(12, file));
    expect(await screen.findByText("Question not found in this department.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Apply 1 update/ })).toBeEnabled();
    expect(api.apply).not.toHaveBeenCalled();
  });

  it("applies after confirmation and shows the batch for undo", async () => {
    const onApplied = vi.fn();
    render(<DepartmentCurriculumMappingDialog department={{ id: 12, name: "Accounting" }} open onOpenChange={() => {}} onApplied={onApplied} />);
    const file = upload();

    fireEvent.click(await screen.findByRole("button", { name: /Apply 1 update/ }));

    await waitFor(() => expect(api.apply).toHaveBeenCalledWith(12, file));
    expect(await screen.findByText(/Saved as batch #7/)).toBeInTheDocument();
    expect(onApplied).toHaveBeenCalled();
    expect(api.batches).toHaveBeenCalledTimes(2); // on open + after apply
  });

  it("does not apply when the confirmation is cancelled", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    render(<DepartmentCurriculumMappingDialog department={{ id: 12, name: "Accounting" }} open onOpenChange={() => {}} />);
    upload();

    fireEvent.click(await screen.findByRole("button", { name: /Apply 1 update/ }));
    expect(api.apply).not.toHaveBeenCalled();
  });

  it("shows file-level problems (e.g. wrong department) and offers no Apply", async () => {
    api.validate.mockRejectedValue(new Error("This file is for department 13, not department 12."));
    render(<DepartmentCurriculumMappingDialog department={{ id: 12, name: "Accounting" }} open onOpenChange={() => {}} />);
    upload();

    expect(await screen.findByText("This file is for department 13, not department 12.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Apply/ })).not.toBeInTheDocument();
  });

  it("undoes an applied batch from the history", async () => {
    api.batches.mockResolvedValue([
      { id: 5, department_id: 12, source: "api", file_name: "a.json", status: "applied", total_rows: 3, updated_count: 2, unchanged_count: 1, skipped_count: 0, error_count: 0, created_at: "2026-12-13T10:00:00Z", reverted_at: null },
    ]);
    api.revert.mockResolvedValue({ ok: true, reverted: 2, conflicts: [], already: 0 });
    render(<DepartmentCurriculumMappingDialog department={{ id: 12, name: "Accounting" }} open onOpenChange={() => {}} />);

    fireEvent.click(await screen.findByRole("button", { name: /Undo/ }));
    await waitFor(() => expect(api.revert).toHaveBeenCalledWith(5));
  });
});
