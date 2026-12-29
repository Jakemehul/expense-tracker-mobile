/** Parse a typed amount ("1,500", "99.50"). Returns null unless it is a real number above 0. */
export function parseAmount(input: string): number | null {
  const text = input.trim();
  // plain digits, or correctly grouped commas (1,500 / 1,00,000), with optional decimals
  if (!/^((\d{1,3}(,\d{2,3})*|\d+)(\.\d*)?|\.\d+)$/.test(text)) return null;
  const value = Number(text.replace(/,/g, ""));
  return Number.isFinite(value) && value > 0 ? value : null;
}
