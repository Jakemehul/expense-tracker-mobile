import type { Budget } from "./types";

/** Add a budget, or update the existing one for that category. */
export function upsertBudget(budgets: Budget[], categoryId: string, limit: number, id: string, now: Date): Budget[] {
  if (budgets.some((b) => b.categoryId === categoryId)) {
    return budgets.map((b) => (b.categoryId === categoryId ? { ...b, limit, updatedAt: now } : b));
  }
  return [...budgets, { id, categoryId, limit, createdAt: now, updatedAt: now }];
}

/** Clean up duplicates saved by older versions: the newest entry per category wins. */
export function dedupeBudgets(budgets: Budget[]): Budget[] {
  return Array.from(new Map(budgets.map((b) => [b.categoryId, b])).values());
}
