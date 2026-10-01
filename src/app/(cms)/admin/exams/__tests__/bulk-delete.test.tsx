// @vitest-environment jsdom
//
// Component tests for the bulk-select → bulk-delete flow on /admin/exams.
//
// The page is rendered whole (real table, real shared BulkSelectionBar, real
// Radix dialogs) with everything that talks to the network replaced by mocks:
// `@/lib/api`, the admin data context, next/navigation, next/dynamic, sonner
// and the auth store.
//
// Note: AdminDataTable renders BOTH the desktop table and the mobile card list
// (they are only separated by Tailwind classes, which jsdom does not apply), so
// row-level queries are always scoped to `within(table)` to avoid matching the
// duplicate card copy of each row.

import "@testing-library/jest-dom/vitest";

import { describe, it, expect, vi, beforeEach, afterEach, beforeAll } from "vitest";
import { render, screen, within, fireEvent, waitFor } from "@testing-library/react";
import AdminExamsPage from "../page";

// ─── Fixtures + mock handles (hoisted above the vi.mock factories) ──────────

const h = vi.hoisted(() => {
  const mkExam = (id: number, title: string) => ({
    id,
    exam_title: title,
    category_id: 1,
    creator_id: 1,
    is_active: true,
    total_time: 60,
    audience: "public",
    academic_year: "2018",
    // Present → the page skips its per-exam count enrichment requests.
    total_questions: 12,
  });

  return {
    exams: [
      mkExam(1, "Biology Exit Exam 2018"),
      mkExam(2, "Chemistry Exit Exam 2018"),
      mkExam(3, "Physics Exit Exam 2018"),
    ],
    categories: [
      { id: 1, name: "Real Exam", slug: "real-exam" },
      { id: 2, name: "Quiz", slug: "quiz" },
    ],

    // context
    refetch: vi.fn(),

    // navigation
    push: vi.fn(),

    // toasts
    toastSuccess: vi.fn(),
    toastError: vi.fn(),

    // exam API — the calls the bulk flow makes
    examDelete: vi.fn(),
    examUpdate: vi.fn(),
    examGetById: vi.fn(),
    examGetStatistics: vi.fn(),
    examGetAllNoPagination: vi.fn(),

    // incidental APIs the page calls on mount
    examAttemptGetByExam: vi.fn(),
    questionGetAll: vi.fn(),
    questionGetAllNoPagination: vi.fn(),
    departmentGetAll: vi.fn(),
    departmentGetAllSimple: vi.fn(),
    quizGetLeagues: vi.fn(),
    categoryGetAll: vi.fn(),
  };
});

// ─── Module mocks ───────────────────────────────────────────────────────────

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: h.push, back: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

// next/dynamic → render nothing (the recharts bucket lives in that lazy chunk).
vi.mock("next/dynamic", () => ({
  __esModule: true,
  default: () => function DynamicStub() {
    return null;
  },
}));

vi.mock("sonner", () => ({
  toast: { success: h.toastSuccess, error: h.toastError, info: vi.fn(), warning: vi.fn() },
}));

vi.mock("@/store/auth-store", () => ({
  useAuthStore: () => ({ user: { id: 7, name: "Admin", role: "admin" } }),
}));

vi.mock("@/lib/contexts/admin-data-context", () => ({
  useAdminExamsPage: () => ({
    dashboard: {
      total_exams: h.exams.length,
      total_questions: 36,
      active_exams: h.exams.length,
      total_categories: h.categories.length,
    },
    exams: h.exams,
    categories: h.categories,
    stats: {
      total: h.exams.length,
      active: h.exams.length,
      inactive: 0,
      categories: h.categories.length,
    },
    loading: { isLoading: false, isRetrying: false, retryCount: 0 },
    error: { hasError: false, message: "", canRetry: true },
    refetch: h.refetch,
  }),
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    examApi: {
      ...actual.examApi,
      delete: h.examDelete,
      update: h.examUpdate,
      getById: h.examGetById,
      getStatistics: h.examGetStatistics,
      getAllNoPagination: h.examGetAllNoPagination,
    },
    examAttemptApi: { ...actual.examAttemptApi, getByExam: h.examAttemptGetByExam },
    questionApi: {
      ...actual.questionApi,
      getAll: h.questionGetAll,
      getAllNoPagination: h.questionGetAllNoPagination,
    },
    departmentApi: {
      ...actual.departmentApi,
      getAll: h.departmentGetAll,
      getAllSimple: h.departmentGetAllSimple,
    },
    quizEngineAdminApi: { ...actual.quizEngineAdminApi, getLeagues: h.quizGetLeagues },
    categoryApi: { ...actual.categoryApi, getAll: h.categoryGetAll },
  };
});

// ─── Helpers ────────────────────────────────────────────────────────────────

/** jsdom does not apply Tailwind, so `hidden sm:block` renders — scope to the table. */
function desktopTable() {
  return screen.getByRole("table");
}

function rowCheckbox(id: number) {
  return within(desktopTable()).getByRole("checkbox", { name: `Select exam ${id}` });
}

function selectAllOnPage() {
  fireEvent.click(
    within(desktopTable()).getByRole("checkbox", { name: "Select all exams on this page" })
  );
}

async function openDeleteDialog() {
  fireEvent.click(await screen.findByRole("button", { name: /Delete selected/ }));
  return await screen.findByText(/Delete \d+ exam\(s\)\?/);
}

// ─── Setup ──────────────────────────────────────────────────────────────────

beforeAll(() => {
  // Not implemented by jsdom; Radix can call it while moving focus.
  Element.prototype.scrollIntoView = vi.fn();
});

beforeEach(() => {
  vi.clearAllMocks();

  // Default resolutions for every API the page touches on mount.
  h.examDelete.mockResolvedValue(undefined);
  h.examUpdate.mockResolvedValue({});
  h.examGetById.mockResolvedValue({ total_questions: 12 });
  h.examGetStatistics.mockResolvedValue({ total: h.exams.length, active: h.exams.length });
  h.examGetAllNoPagination.mockResolvedValue(h.exams);
  h.examAttemptGetByExam.mockResolvedValue([]);
  h.questionGetAll.mockResolvedValue([]);
  h.questionGetAllNoPagination.mockResolvedValue([]);
  h.departmentGetAllSimple.mockResolvedValue([{ id: 11, name: "Computer Science" }]);
  h.departmentGetAll.mockResolvedValue([{ id: 11, name: "Computer Science" }]);
  h.quizGetLeagues.mockResolvedValue([]);
  h.categoryGetAll.mockResolvedValue(h.categories);
});

afterEach(() => {
  localStorage.clear();
});

/** Render and wait until the table (and its mount effects) have settled. */
async function renderExamsPage() {
  render(<AdminExamsPage />);
  await screen.findByRole("table");
  // Mount effects (counts, stats, attempts, leagues, departments) settle here.
  await waitFor(() => expect(h.departmentGetAllSimple).toHaveBeenCalled());
  h.refetch.mockClear();
  return screen;
}

// ─── Bulk select ────────────────────────────────────────────────────────────

describe("exams table — bulk select", () => {
  it("shows no bulk bar until something is selected", async () => {
    await renderExamsPage();

    expect(screen.queryByText(/\d+ exam\(s\) selected/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Delete selected/ })).toBeNull();
  });

  it("select-all selects every exam on the page", async () => {
    await renderExamsPage();

    selectAllOnPage();

    expect(await screen.findByText("3 exam(s) selected")).toBeInTheDocument();
    expect(rowCheckbox(1)).toBeChecked();
    expect(rowCheckbox(2)).toBeChecked();
    expect(rowCheckbox(3)).toBeChecked();
    expect(screen.getByRole("button", { name: /Delete selected/ })).toBeInTheDocument();
  });

  it("selecting one row selects only that exam", async () => {
    await renderExamsPage();

    fireEvent.click(rowCheckbox(2));

    expect(await screen.findByText("1 exam(s) selected")).toBeInTheDocument();
    expect(rowCheckbox(2)).toBeChecked();
    expect(rowCheckbox(1)).not.toBeChecked();
    expect(rowCheckbox(3)).not.toBeChecked();
  });

  it("clearing the selection hides the bulk bar again", async () => {
    await renderExamsPage();

    selectAllOnPage();
    await screen.findByText("3 exam(s) selected");

    fireEvent.click(screen.getByRole("button", { name: "Clear" }));

    await waitFor(() =>
      expect(screen.queryByText("3 exam(s) selected")).toBeNull()
    );
    expect(screen.queryByRole("button", { name: /Delete selected/ })).toBeNull();
  });
});

// ─── Bulk delete ────────────────────────────────────────────────────────────

describe("exams table — bulk delete", () => {
  it("asks for confirmation and deletes nothing until confirmed", async () => {
    await renderExamsPage();
    selectAllOnPage();

    const dialog = await openDeleteDialog();
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent("3 exam(s)");
    expect(h.examDelete).not.toHaveBeenCalled();

    // Cancel → nothing deleted, selection intact.
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(screen.queryByText(/Delete 3 exam\(s\)\?/)).toBeNull()
    );
    expect(h.examDelete).not.toHaveBeenCalled();
    expect(screen.getByText("3 exam(s) selected")).toBeInTheDocument();
  });

  it("deletes every selected exam, refreshes and clears the selection", async () => {
    await renderExamsPage();
    selectAllOnPage();
    await openDeleteDialog();

    fireEvent.click(screen.getByRole("button", { name: /Delete 3 exam\(s\)/ }));

    await waitFor(() => expect(h.examDelete).toHaveBeenCalledTimes(3));
    expect(h.examDelete.mock.calls.map((c) => c[0]).sort()).toEqual([1, 2, 3]);

    await waitFor(() => expect(h.toastSuccess).toHaveBeenCalledWith("Deleted 3 exam(s)"));
    expect(h.toastError).not.toHaveBeenCalled();
    expect(h.refetch).toHaveBeenCalledTimes(1);

    // Selection is released so the bar (and its delete button) disappear.
    await waitFor(() =>
      expect(screen.queryByText("3 exam(s) selected")).toBeNull()
    );
    expect(screen.queryByRole("button", { name: /Delete selected/ })).toBeNull();
  });

  it("deletes a single selected exam", async () => {
    await renderExamsPage();
    fireEvent.click(rowCheckbox(3));
    await openDeleteDialog();

    fireEvent.click(screen.getByRole("button", { name: /Delete 1 exam\(s\)/ }));

    await waitFor(() => expect(h.examDelete).toHaveBeenCalledTimes(1));
    expect(h.examDelete).toHaveBeenCalledWith(3);
    expect(h.toastSuccess).toHaveBeenCalledWith("Deleted 1 exam(s)");
  });

  it("shows a busy state and blocks re-submission while deletes are in flight", async () => {
    const pending: Array<() => void> = [];
    h.examDelete.mockImplementation(
      () => new Promise<void>((resolve) => pending.push(resolve))
    );

    await renderExamsPage();
    selectAllOnPage();
    await openDeleteDialog();
    fireEvent.click(screen.getByRole("button", { name: /Delete 3 exam\(s\)/ }));

    // The bar's button flips to a spinner label while the requests run.
    const busyButton = await screen.findByRole("button", { name: /Deleting/ });
    expect(busyButton).toBeDisabled();

    // Re-submitting while in flight is a no-op: still exactly one round of calls.
    fireEvent.click(busyButton);
    expect(h.examDelete).toHaveBeenCalledTimes(3);

    pending.forEach((resolve) => resolve());

    await waitFor(() => expect(h.toastSuccess).toHaveBeenCalledWith("Deleted 3 exam(s)"));
  });

  it("reports partial failures instead of swallowing them", async () => {
    h.examDelete.mockImplementation((id: number) =>
      id === 2 ? Promise.reject(new Error("exam is locked")) : Promise.resolve(undefined)
    );

    await renderExamsPage();
    selectAllOnPage();
    await openDeleteDialog();
    fireEvent.click(screen.getByRole("button", { name: /Delete 3 exam\(s\)/ }));

    await waitFor(() => expect(h.examDelete).toHaveBeenCalledTimes(3));
    await waitFor(() => expect(h.toastError).toHaveBeenCalledWith("Failed to delete 1 exam(s)"));
    expect(h.toastSuccess).toHaveBeenCalledWith("Deleted 2 exam(s)");
    expect(h.refetch).toHaveBeenCalledTimes(1);
  });

  it("does not delete anything when nothing is selected", async () => {
    await renderExamsPage();

    // No bar → no delete affordance at all.
    expect(screen.queryByRole("button", { name: /Delete selected/ })).toBeNull();
    expect(h.examDelete).not.toHaveBeenCalled();
  });
});
