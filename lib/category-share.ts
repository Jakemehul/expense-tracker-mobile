/** A category's share of its own side: expenses vs total expense, income vs total income. */
export function categoryShares(
  amount: number,
  type: "income" | "expense",
  totalIncome: number,
  totalExpense: number
): number {
  const total = type === "income" ? totalIncome : totalExpense;
  return total > 0 ? (amount / total) * 100 : 0;
}
