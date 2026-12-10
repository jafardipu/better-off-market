import type { IPropertyResponse } from "@/types";

type AddressParts = Pick<
  IPropertyResponse,
  "streetAddress" | "city" | "state" | "zipCode" | "county"
>;

const norm = (value?: string | null) =>
  (value ?? "").trim().replace(/\.$/, "").toLowerCase();

/**
 * True when a comma-separated piece of a street address is really the city,
 * state, ZIP or country ("Cincinnati", "OH", "OH 45249", "45249", "USA").
 */
function isCityStateZipPart(
  piece: string,
  { city, state, zipCode }: Partial<AddressParts>,
) {
  const p = norm(piece);
  if (!p) return true;
  if (p === norm(city) || p === norm(state) || p === norm(zipCode)) return true;
  if (p === "usa" || p === "us" || p === "united states") return true;
  // "OH 45249", "Ohio 45249-1234", "45249"
  if (/^([a-z .]+ )?\d{5}(-\d{4})?$/.test(p)) return true;
  // A two-letter state on its own: "OH"
  if (/^[a-z]{2}$/.test(p)) return true;
  // "Cincinnati OH 45249" (no comma between city and state)
  if (norm(city) && p.startsWith(norm(city) + " ") &&
      /\d{5}(-\d{4})?$/.test(p)) return true;
  return false;
}

/** `text` without `word` at its end (whole words, any case), or null. */
function withoutTrailing(text: string, word?: string | null) {
  const w = norm(word);
  if (!w) return null;
  const t = text.trimEnd();
  if (t.length <= w.length || t.toLowerCase().slice(-w.length - 1) !== ` ${w}`)
    return null;
  return t.slice(0, -w.length - 1).trimEnd();
}

/**
 * The street part only. Some listings were saved with the whole address typed
 * into the street field, which showed the city, state and ZIP twice:
 *   "2901 Flemming Rd, Middletown, OH 45042"
 *   "9227 Cedar Gate Dr Loveland, OH 45140"   (no comma before the city)
 *   "9227 Cedar Gate Dr Loveland OH 45140"    (no commas at all)
 * Drops every comma-separated piece after the first that is the city, state,
 * ZIP or country, then the listing's own ZIP, state and city from the end of
 * the street. The city is only cut when a state or ZIP was found too, so a
 * street that ends in the city's name ("10 Loveland") stays. Other pieces stay,
 * so "123 Main St, Apt 4" is kept whole.
 */
export function cleanStreetAddress(
  streetAddress?: string | null,
  parts: Partial<AddressParts> = {},
) {
  const [first = "", ...rest] = (streetAddress ?? "").split(",");
  const kept = rest.filter((piece) => !isCityStateZipPart(piece, parts));
  let street = first.trim();
  let pasted = kept.length < rest.filter((p) => p.trim()).length;

  const noZip = withoutTrailing(street, parts.zipCode);
  if (noZip) [street, pasted] = [noZip, true];
  if (pasted) {
    const noState = withoutTrailing(street, parts.state);
    if (noState) street = noState;
    const noCity = withoutTrailing(street, parts.city);
    if (noCity) street = noCity;
  }

  return [street, ...kept]
    .map((piece) => piece.trim())
    .filter(Boolean)
    .join(", ");
}

/** True when the street field also holds the city, state, ZIP or country. */
export function streetHasCityStateZip(
  streetAddress?: string | null,
  parts: Partial<AddressParts> = {},
) {
  const squash = (s: string) => s.replace(/[\s,]+/g, "").toLowerCase();
  return (
    squash(cleanStreetAddress(streetAddress, parts)) !==
    squash(streetAddress ?? "")
  );
}

/**
 * "8557 Fleetwood Dr, Cincinnati, OH 45249" (plus ", <county>" with
 * `withCounty`). Use it wherever a listing's address is shown or shared, never
 * a hand-built template string. Each part is trimmed, so a value saved with a
 * trailing space ("Cincinnati ") doesn't put a space before the comma, and a
 * street field that also holds the city/state/ZIP is cut back to the street
 * (cleanStreetAddress), so they never show twice.
 */
export function formatListingAddress(
  property?: Partial<AddressParts> | null,
  { withCounty = false }: { withCounty?: boolean } = {},
) {
  if (!property) return "";
  const part = (value?: string | null) => value?.trim() ?? "";
  return [
    cleanStreetAddress(property.streetAddress, property),
    part(property.city),
    [part(property.state), part(property.zipCode)].filter(Boolean).join(" "),
    withCounty ? part(property.county) : "",
  ]
    .filter(Boolean)
    .join(", ");
}
