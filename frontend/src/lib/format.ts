/** INR & compact Indian numbering formatters. */

export function formatINR(amount: number | null | undefined): string {
  if (amount == null || !Number.isFinite(amount)) return "—";
  if (amount >= 1e7) {
    return `₹${(amount / 1e7).toFixed(2)} Cr`;
  }
  return `₹${(amount / 1e5).toFixed(1)} Lac`;
}

export function formatNumber(val: number | null | undefined, digits = 0): string {
  if (val == null || !Number.isFinite(val)) return "—";
  return val.toLocaleString("en-IN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export function formatSqft(val: number | null | undefined): string {
  if (val == null || !Number.isFinite(val)) return "—";
  return `${Math.round(val).toLocaleString("en-IN")} sq.ft.`;
}
