import { useGetMyOffersQuery } from "@/redux/api/offerApi";
import type { IOffer } from "@/types";

/** Statuses that block a new offer on the same property. */
const OPEN_OFFER_STATUSES = ["pending", "countered", "accepted"];

/**
 * The logged-in buyer's open offer on a property, if any. A buyer can't have
 * two offers on one listing (the API also rejects it on submit); rejected and
 * withdrawn offers don't count. Pass null to skip, e.g. when logged out.
 */
export function useOpenOfferOnProperty(propertyId: string | null | undefined) {
  const { data, isFetching } = useGetMyOffersQuery(
    { property: propertyId, limit: 20 },
    { skip: !propertyId },
  );

  // Ignore cached data while it refreshes: right after a withdraw the cache
  // still lists the withdrawn offer as pending.
  const offers: IOffer[] = isFetching ? [] : (data?.data ?? []);
  const openOffer =
    offers.find((offer) => OPEN_OFFER_STATUSES.includes(offer.status)) ?? null;

  return { openOffer, isFetching: Boolean(propertyId) && isFetching };
}
