import type { IOffer, OfferParty } from "@/types";

/**
 * True when `party` can withdraw the terms on the table: the offer is still
 * open (pending or countered) and `party` made the latest move. A buyer
 * withdraws their offer or counter; a seller withdraws their counter.
 * Mirrors the API's PATCH /offers/:id/withdraw rules.
 */
export function canWithdrawOffer(
  offer: Pick<IOffer, "status" | "lastActionBy">,
  party: OfferParty,
) {
  return (
    (offer.status === "pending" || offer.status === "countered") &&
    offer.lastActionBy === party
  );
}
