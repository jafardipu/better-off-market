// Agent commission is either a dollar amount ("5000") or a percentage of the
// sale price ("3%"). It is stored as that plain text.

const PERCENT = /^\d+(\.\d+)?\s*%$/;
const DOLLARS = /^\$?\s*(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/;

/** Stored form: "$5,000" → "5000", "3 %" → "3%". Anything else is left as typed. */
export function normalizeCommission(value: string) {
  const text = value.trim();
  if (PERCENT.test(text)) return text.replace(/\s+/g, "");
  if (DOLLARS.test(text)) return text.replace(/[$,\s]/g, "");
  return text;
}

/** Display form: dollar amounts as currency ("5000" → "$5,000"), percentages as is. */
export function formatCommission(value?: string | number | null) {
  const text = normalizeCommission(value == null ? "" : String(value));
  if (!text || text.endsWith("%")) return text;

  const amount = Number(text);
  if (!Number.isFinite(amount)) return text;

  const digits = Number.isInteger(amount) ? 0 : 2;
  return amount.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
