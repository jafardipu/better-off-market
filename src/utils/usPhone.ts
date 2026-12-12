// US phone numbers for text alerts. The input shows "(513) 555-1234" while
// typing; the API gets and returns E.164 ("+15135551234"), which is what SMS
// providers expect.

/** The 10 national digits, with a leading country code 1 dropped. */
export function usPhoneDigits(value: string | null | undefined): string {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits.length === 11 && digits.startsWith("1")
    ? digits.slice(1)
    : digits;
}

/** Formats as the user types: "513" → "(513", "5135551" → "(513) 555-1". */
export function formatUsPhoneInput(value: string): string {
  const raw = String(value ?? "");
  let digits = raw.replace(/\D/g, "");
  // A pasted or autofilled "+1 513…" / "1-513…" keeps only the 10 digits.
  if (digits.startsWith("1") && (digits.length === 11 || /^\s*\+/.test(raw))) {
    digits = digits.slice(1);
  }
  digits = digits.slice(0, 10);
  if (!digits) return "";
  if (digits.length < 4) return `(${digits}`;
  if (digits.length < 7) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

/** A real US number: 10 digits, area code and exchange not starting with 0 or 1. */
export function isValidUsPhone(value: string | null | undefined): boolean {
  return /^[2-9]\d{2}[2-9]\d{6}$/.test(usPhoneDigits(value));
}

/** "+15135551234", or undefined when the box is empty or invalid. */
export function toE164UsPhone(value: string | null | undefined): string | undefined {
  return isValidUsPhone(value) ? `+1${usPhoneDigits(value)}` : undefined;
}
