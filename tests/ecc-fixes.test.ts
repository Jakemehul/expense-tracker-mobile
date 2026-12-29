import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { parseAmount } from "../lib/amount";
import { localDateKey } from "../lib/date-key";
import { upsertBudget } from "../lib/budget-utils";
import { categoryShares } from "../lib/category-share";
import { getWeekStart, getWeekStartTimestamp } from "../lib/weekly-alert-service";
import { ExportService } from "../lib/export-service";
import { syncDailyReminder, DAILY_REMINDER_ID } from "../lib/daily-reminder-scheduler";

vi.mock("react-native", () => ({ Platform: { OS: "android" } }));
vi.mock("expo-file-system/legacy", () => ({}));
vi.mock("expo-sharing", () => ({}));
vi.mock("expo-print", () => ({}));
vi.mock("@react-native-async-storage/async-storage", () => ({
  default: { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() },
}));
vi.mock("expo-notifications", () => ({
  SchedulableTriggerInputTypes: { DAILY: "daily" },
  AndroidImportance: { DEFAULT: 3 },
  setNotificationChannelAsync: vi.fn(),
  getPermissionsAsync: vi.fn(async () => ({ granted: true })),
  requestPermissionsAsync: vi.fn(async () => ({ granted: true })),
  cancelScheduledNotificationAsync: vi.fn(),
  scheduleNotificationAsync: vi.fn(),
}));

afterEach(() => vi.useRealTimers());

describe("amounts", () => {
  it("reads Indian-style commas correctly", () => {
    expect(parseAmount("1,500")).toBe(1500);
    expect(parseAmount("1,00,000.50")).toBe(100000.5);
    expect(parseAmount(" 250 ")).toBe(250);
  });
  it("rejects junk, zero and negatives", () => {
    for (const bad of ["", ".", "0", "-5", "abc", "12abc", "1e999"]) expect(parseAmount(bad)).toBeNull();
  });
});

describe("week boundaries", () => {
  it("starts the week at Monday midnight, whatever the current time", () => {
    const start = getWeekStart(new Date(2026, 11, 30, 18, 45));
    expect([start.getDate(), start.getHours(), start.getMinutes()]).toEqual([28, 0, 0]);
  });
  it("gives the same id all week, so the alert is not repeated", () => {
    expect(getWeekStartTimestamp(new Date(2026, 11, 28, 9, 0, 0, 1))).toBe(
      getWeekStartTimestamp(new Date(2026, 11, 31, 22, 10))
    );
  });
  it("uses the local calendar date just after midnight", () => {
    expect(localDateKey(new Date(2026, 11, 28, 0, 30))).toBe("2026-12-28");
  });
});

describe("budgets and percentages", () => {
  const now = new Date();
  it("keeps one budget per category", () => {
    const first = upsertBudget([], "food", 1000, "a", now);
    const second = upsertBudget(first, "food", 2000, "b", now);
    expect(second).toHaveLength(1);
    expect(second[0]).toMatchObject({ id: "a", limit: 2000 });
  });
  it("measures expense share against expenses only", () => {
    expect(categoryShares(5000, "expense", 50000, 5000)).toBe(100);
    expect(categoryShares(50000, "income", 50000, 5000)).toBe(100);
  });
});

describe("CSV export", () => {
  const tx: any = { date: new Date(2026, 11, 28), type: "expense", category: "food", amount: 10, description: "line one\nline two" };
  it("quotes line breaks", () => {
    expect(ExportService.generateTransactionsCsv([tx])).toContain('"line one\nline two"');
  });
  it("shows category names instead of ids", () => {
    const cats: any = [{ id: "food", name: "Food" }];
    expect(ExportService.generateTransactionsCsv([tx], cats)).toContain(",Food,");
    expect(ExportService.generateCategorySpendingCsv([tx], cats)).toContain("\nFood,");
  });
});

describe("daily reminder", () => {
  beforeEach(() => vi.clearAllMocks());
  it("schedules a real notification when enabled", async () => {
    vi.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify({ enabled: true, time: "21:30" }));
    expect(await syncDailyReminder()).toBe(true);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({ identifier: DAILY_REMINDER_ID, trigger: expect.objectContaining({ type: "daily", hour: 21, minute: 30 }) })
    );
  });
  it("cancels it when disabled", async () => {
    vi.mocked(AsyncStorage.getItem).mockResolvedValue(JSON.stringify({ enabled: false, time: "21:30" }));
    await syncDailyReminder();
    expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(DAILY_REMINDER_ID);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});
