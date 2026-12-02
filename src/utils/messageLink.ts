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
