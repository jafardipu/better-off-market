import type { IPropertyResponse } from "@/types";

type AddressParts = Pick<
  IPropertyResponse,
  "streetAddress" | "city" | "state" | "zipCode" | "county"
>;

/**
 * "8557 Fleetwood Dr, Cincinnati, OH 45249" (plus ", <county>" with
 * `withCounty`). Use it wherever a listing's address is shown or shared, never
 * a hand-built template string. Each part is trimmed, so a value saved with a
 * trailing space ("Cincinnati ") doesn't put a space before the comma.
 */
export function formatListingAddress(
  property?: Partial<AddressParts> | null,
  { withCounty = false }: { withCounty?: boolean } = {},
) {
  if (!property) return "";
  const part = (value?: string | null) => value?.trim() ?? "";
  return [
    part(property.streetAddress),
    part(property.city),
    [part(property.state), part(property.zipCode)].filter(Boolean).join(" "),
    withCounty ? part(property.county) : "",
  ]
    .filter(Boolean)
    .join(", ");
}
