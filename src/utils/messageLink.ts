import type { IPropertyResponse } from "@/types";

type AddressParts = Pick<
  IPropertyResponse,
  "streetAddress" | "city" | "state" | "zipCode"
>;

/** "123 Main St, Cincinnati, OH 45202" */
export function formatListingAddress(property?: Partial<AddressParts> | null) {
  if (!property) return "";
  return [
    property.streetAddress,
    property.city,
    [property.state, property.zipCode].filter(Boolean).join(" "),
  ]
    .filter(Boolean)
    .join(", ");
}

/**
 * Link to a conversation with `userId`. With `property`, the first message
 * sent from that page carries the listing's address, so the seller knows
 * which property it's about. Existing threads opened without it stay plain.
 */
export function messageHref(
  userId: string,
  property?: { _id?: string; address?: string } | null,
) {
  const params = new URLSearchParams({ user: userId });
  if (property?._id && property.address) {
    params.set("property", property._id);
    params.set("address", property.address);
  }
  return `/message?${params.toString()}`;
}
