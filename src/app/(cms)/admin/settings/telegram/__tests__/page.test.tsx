// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import TelegramSettingsPage from "../page";

// Hoisted mocks for API and dependencies
const h = vi.hoisted(() => {
  return {
    departments: [
      {
        id: 1,
        department_id: 101,
        exam_category_id: 1,
        name: "Civil Engineering",
        chat_id: "-1001234567890",
        questions_per_day: 5,
        send_time: "09:00",
        timezone: "Africa/Addis_Ababa",
        enabled: true,
        daily_quiz_enabled: true,
        new_question_notifications_enabled: true,
        department: { id: 101, name: "Civil Engineering", code: "CE", exam_category_id: 1 },
      },
      {
        id: 2,
        department_id: 102,
        exam_category_id: 2,
        name: "Medicine & Health",
        chat_id: "-1009876543210",
        questions_per_day: 10,
        send_time: "08:00",
        timezone: "Africa/Addis_Ababa",
        enabled: false,
        daily_quiz_enabled: false,
        new_question_notifications_enabled: false,
        department: { id: 102, name: "Medicine & Health", code: "MED", exam_category_id: 2 },
      },
    ],
    categories: [
      { id: 1, name: "Undergraduate", slug: "undergrad" },
      { id: 2, name: "Postgraduate", slug: "postgrad" },
    ],
    posts: [
      {
        id: 501,
        title: "Daily Civil Engineering Quiz #42",
        department: { name: "Civil Engineering" },
        chat_id: "-1001234567890",
        status: "failed",
        created_at: "2026-10-08T10:00:00Z",
      },
    ],
    notifications: [
      {
        id: 901,
        message: "New question added to Medicine exam",
        question: { question_text: "What is the primary function of erythrocytes?" },
        department: { name: "Medicine & Health" },
        status: "failed",
        created_at: "2026-10-08T11:00:00Z",
      },
    ],
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    saveSettings: vi.fn(),
    updateSetting: vi.fn(),
    getDepartments: vi.fn(),
    updateSettings: vi.fn(),
    testConnection: vi.fn(),
    testBotToken: vi.fn(),
    getPosts: vi.fn(),
    retryPost: vi.fn(),
    getNotificationHistory: vi.fn(),
    retryNotification: vi.fn(),
    getCategories: vi.fn(),
  };
});

// Mock sonner
vi.mock("sonner", () => ({
  toast: {
    success: (msg: string) => h.toastSuccess(msg),
    error: (msg: string) => h.toastError(msg),
  },
}));

// Mock useAdminSettings
vi.mock("@/hooks/use-admin-settings", () => ({
  useAdminSettings: () => ({
    settings: {
      telegram_bot_token: "123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ",
      telegram_bot_username: "OfijanTestBot",
      telegram_default_channel_id: "-1001112223334",
      telegram_default_channel_username: "ofijan_official",
      telegram_job_market_channel_id: "-1002042007865",
      telegram_job_market_channel_username: "Globaljobs12",
    },
    saving: false,
    loading: false,
    saveSettings: h.saveSettings,
    updateSetting: h.updateSetting,
  }),
}));

// Mock telegramApi
vi.mock("@/lib/telegram-api", () => ({
  telegramApi: {
    getDepartments: (...args: any[]) => h.getDepartments(...args),
    updateSettings: (...args: any[]) => h.updateSettings(...args),
    testConnection: (...args: any[]) => h.testConnection(...args),
    testBotToken: (...args: any[]) => h.testBotToken(...args),
    getPosts: (...args: any[]) => h.getPosts(...args),
    retryPost: (...args: any[]) => h.retryPost(...args),
    getNotificationHistory: (...args: any[]) => h.getNotificationHistory(...args),
    retryNotification: (...args: any[]) => h.retryNotification(...args),
  },
}));

// Mock categoryApi
vi.mock("@/lib/api", () => ({
  categoryApi: {
    getAll: () => h.getCategories(),
  },
}));

describe("TelegramSettingsPage Component & End-to-End Flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.getCategories.mockResolvedValue(h.categories);
    h.getDepartments.mockResolvedValue({
      data: h.departments,
      meta: { total: 2, last_page: 1, current_page: 1 },
    });
    h.getPosts.mockResolvedValue(h.posts);
    h.getNotificationHistory.mockResolvedValue(h.notifications);
    h.testBotToken.mockResolvedValue({
      ok: true,
      bot: { username: "OfijanTestBot", first_name: "Ofijan Bot" },
    });
    h.testConnection.mockResolvedValue({ ok: true, success: true });
    h.updateSettings.mockResolvedValue({ ok: true });
    h.retryNotification.mockResolvedValue({ ok: true });
    h.retryPost.mockResolvedValue({ ok: true });
  });

  it("renders page header, metrics, and global bot settings", async () => {
    render(<TelegramSettingsPage />);

    expect(screen.getByText("Telegram Settings & Automation")).toBeInTheDocument();
    expect(screen.getByText("Save Settings")).toBeInTheDocument();

    // Verify global bot settings are populated
    await waitFor(() => {
      expect(screen.getByDisplayValue("OfijanTestBot")).toBeInTheDocument();
      expect(screen.getByDisplayValue("123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ")).toBeInTheDocument();
    });

    // Check metric cards
    expect(screen.getByText("Bot Connection")).toBeInTheDocument();
    expect(screen.getByText("Department Targets")).toBeInTheDocument();
  });

  it("filters departments by exam category tab correctly", async () => {
    render(<TelegramSettingsPage />);

    const deptTable = await screen.findByTestId("departments-table");
    await waitFor(() => {
      expect(within(deptTable).getByText("Civil Engineering")).toBeInTheDocument();
      expect(within(deptTable).getByText("Medicine & Health")).toBeInTheDocument();
    });

    // Click "Undergraduate" tab (id: 1) -> should only show Civil Engineering
    const undergradTab = await screen.findByRole("tab", { name: "Undergraduate" });
    undergradTab.focus();
    fireEvent.keyDown(undergradTab, { key: "Enter" });
    fireEvent.click(undergradTab);

    await waitFor(() => {
      expect(within(deptTable).getByText("Civil Engineering")).toBeInTheDocument();
      expect(within(deptTable).queryByText("Medicine & Health")).not.toBeInTheDocument();
    });

    // Click "Postgraduate" tab (id: 2) -> should only show Medicine & Health
    const postgradTab = await screen.findByRole("tab", { name: "Postgraduate" });
    postgradTab.focus();
    fireEvent.keyDown(postgradTab, { key: "Enter" });
    fireEvent.click(postgradTab);

    await waitFor(() => {
      expect(within(deptTable).queryByText("Civil Engineering")).not.toBeInTheDocument();
      expect(within(deptTable).getByText("Medicine & Health")).toBeInTheDocument();
    });

    // Click "All Categories" tab -> should show both again
    const allTab = await screen.findByRole("tab", { name: "All Categories" });
    allTab.focus();
    fireEvent.keyDown(allTab, { key: "Enter" });
    fireEvent.click(allTab);

    await waitFor(() => {
      expect(within(deptTable).getByText("Civil Engineering")).toBeInTheDocument();
      expect(within(deptTable).getByText("Medicine & Health")).toBeInTheDocument();
    });
  });

  it("toggles bot token visibility when clicking eye button", async () => {
    render(<TelegramSettingsPage />);

    const tokenInput = screen.getByDisplayValue("123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ");
    expect(tokenInput).toHaveAttribute("type", "password");

    const toggleBtn = screen.getByLabelText("Show bot token");
    fireEvent.click(toggleBtn);

    expect(tokenInput).toHaveAttribute("type", "text");

    const hideBtn = screen.getByLabelText("Hide bot token");
    fireEvent.click(hideBtn);

    expect(tokenInput).toHaveAttribute("type", "password");
  });

  it("performs bot handshake test and shows verification result", async () => {
    render(<TelegramSettingsPage />);

    const testBotBtn = screen.getByText("Test Bot Handshake");
    fireEvent.click(testBotBtn);

    await waitFor(() => {
      expect(h.testBotToken).toHaveBeenCalledWith("123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ");
      expect(h.toastSuccess).toHaveBeenCalledWith("✅ Connected to @OfijanTestBot");
    });
  });

  it("renders departments in table and supports searching", async () => {
    render(<TelegramSettingsPage />);

    const deptTable = await screen.findByTestId("departments-table");
    await waitFor(() => {
      expect(within(deptTable).getByText("Civil Engineering")).toBeInTheDocument();
      expect(within(deptTable).getByText("Medicine & Health")).toBeInTheDocument();
    });

    // Filter by search query
    const searchInput = screen.getByPlaceholderText("Search departments or chat IDs...");
    fireEvent.change(searchInput, { target: { value: "Civil" } });

    expect(within(deptTable).getByText("Civil Engineering")).toBeInTheDocument();
    expect(within(deptTable).queryByText("Medicine & Health")).not.toBeInTheDocument();
  });

  it("tests department connection when clicking Test button", async () => {
    render(<TelegramSettingsPage />);

    const deptTable = await screen.findByTestId("departments-table");
    await waitFor(() => {
      expect(within(deptTable).getByText("Civil Engineering")).toBeInTheDocument();
    });

    const testButtons = within(deptTable).getAllByRole("button", { name: /test/i });
    // Click the department row test button
    fireEvent.click(testButtons[0]);

    await waitFor(() => {
      expect(h.testConnection).toHaveBeenCalledWith(
        expect.anything(),
        "123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ"
      );
      expect(h.toastSuccess).toHaveBeenCalledWith(expect.stringContaining("✅ Test passed for"));
    });
  });

  it("opens edit dialog, edits form fields, and saves department settings", async () => {
    render(<TelegramSettingsPage />);

    const deptTable = await screen.findByTestId("departments-table");
    await waitFor(() => {
      expect(within(deptTable).getByText("Civil Engineering")).toBeInTheDocument();
    });

    // Click Edit on Civil Engineering
    const editButtons = within(deptTable).getAllByRole("button", { name: /edit/i });
    fireEvent.click(editButtons[0]);

    await waitFor(() => {
      expect(screen.getByText("Edit Telegram Department Settings")).toBeInTheDocument();
    });

    // Change chat ID
    const chatIdInput = screen.getByPlaceholderText("e.g. -1001234567890 or @channel_handle");
    fireEvent.change(chatIdInput, { target: { value: "-10099998888" } });

    // Click Save Department
    const saveDeptBtn = screen.getByRole("button", { name: /save department/i });
    fireEvent.click(saveDeptBtn);

    await waitFor(() => {
      expect(h.updateSettings).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ chat_id: "-10099998888" })
      );
      expect(h.toastSuccess).toHaveBeenCalledWith("Department Telegram settings updated successfully");
    });
  });

  it("retries failed notifications and quiz posts", async () => {
    render(<TelegramSettingsPage />);

    // Notification retry
    const notifsTable = await screen.findByTestId("notifications-table");
    await waitFor(() => {
      expect(within(notifsTable).getByText("What is the primary function of erythrocytes?")).toBeInTheDocument();
    });

    const notifRetryBtn = within(notifsTable).getByRole("button", { name: /retry/i });
    fireEvent.click(notifRetryBtn);

    await waitFor(() => {
      expect(h.retryNotification).toHaveBeenCalledWith(901);
      expect(h.toastSuccess).toHaveBeenCalledWith("Notification retry queued successfully");
    });

    // Switch to Channel Quiz Posts tab
    const postsTab = screen.getByRole("tab", { name: /channel quiz posts/i });
    postsTab.focus();
    fireEvent.keyDown(postsTab, { key: "Enter" });
    fireEvent.click(postsTab);

    const postsTable = await screen.findByTestId("posts-table");
    await waitFor(() => {
      expect(within(postsTable).getByText("Daily Civil Engineering Quiz #42")).toBeInTheDocument();
    });

    const postRetryBtn = within(postsTable).getByRole("button", { name: /retry/i });
    fireEvent.click(postRetryBtn);

    await waitFor(() => {
      expect(h.retryPost).toHaveBeenCalledWith(501);
      expect(h.toastSuccess).toHaveBeenCalledWith("Post retry queued successfully");
    });
  });
});
