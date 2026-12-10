// Price drops. A listing shows as reduced (green "↓ $X" badge, struck-through
// old price, home page "Price Drops") when `oldListingPrice` is above
// `listingPrice`. The seller can change the price in two places, the
// "Update Price" dialog and the full Edit Listing form, and both must send
// `priceChangeFields`, or the drop is never recorded.

/** How much the price dropped, or null when there is no drop to show. */
export function getPriceDrop(
  listingPrice?: number | string | null,
  oldListingPrice?: number | string | null,
): number | null {
  const now = Number(listingPrice);
  const before = Number(oldListingPrice);
  if (!Number.isFinite(now) || !Number.isFinite(before)) return null;
  if (now <= 0 || before <= now) return null;
  return before - now;
}

/**
 * Extra fields to save with a price change. A lower price records the price it
 * replaces as `oldListingPrice`, so the listing shows as a price drop. A raise
 * or an unchanged price sends nothing extra; `getPriceDrop` then hides a drop
 * the new price no longer is below.
 */
export function priceChangeFields(
  previousPrice?: number | string | null,
  newPrice?: number | string | null,
): { oldListingPrice?: number } {
  const before = Number(previousPrice);
  const now = Number(newPrice);
  if (!Number.isFinite(before) || !Number.isFinite(now)) return {};
  return before > 0 && now > 0 && now < before
    ? { oldListingPrice: before }
    : {};
}
