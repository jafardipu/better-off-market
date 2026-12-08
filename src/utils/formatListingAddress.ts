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

/**
 * The street part only. Some listings were saved with the whole address typed
 * into the street field ("123 Cedar Gate Dr, Cincinnati, OH 45249"), which
 * showed the city, state and ZIP twice. Drops every comma-separated piece
 * after the first that is the city, state, ZIP or country; keeps others, so
 * "123 Main St, Apt 4" stays whole.
 */
export function cleanStreetAddress(
  streetAddress?: string | null,
  parts: Partial<AddressParts> = {},
) {
  const [first = "", ...rest] = (streetAddress ?? "").split(",");
  return [first, ...rest.filter((piece) => !isCityStateZipPart(piece, parts))]
    .map((piece) => piece.trim())
    .filter(Boolean)
    .join(", ");
}

/** True when the street field also holds the city, state, ZIP or country. */
export function streetHasCityStateZip(
  streetAddress?: string | null,
  parts: Partial<AddressParts> = {},
) {
  const [, ...rest] = (streetAddress ?? "").split(",");
  return rest.some((piece) => piece.trim() && isCityStateZipPart(piece, parts));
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
