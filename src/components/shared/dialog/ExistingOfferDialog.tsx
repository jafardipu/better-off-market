"use client";

import Link from "next/link";
import { toast } from "sonner";
import { AppDialog } from "./AppDialog";
import { Button } from "@/components/ui/button";
import { useWithdrawOfferMutation } from "@/redux/api/offerApi";
import { errorModification } from "@/lib/errors/errorModification";
import type { IOffer } from "@/types";
import { canWithdrawOffer } from "@/utils/canWithdrawOffer";

const MESSAGE_BY_STATUS: Record<string, string> = {
  pending:
    "Your current offer on this listing is Pending Review. You can't submit multiple offers on the same listing. If you would like to submit a new offer, you will need to withdraw your current one first.",
  // The buyer's own counter is awaiting the seller, so they can withdraw it.
  countered:
    "Your counter offer on this listing is awaiting the seller's response. You can't submit multiple offers on the same listing. If you would like to submit a new offer, you will need to withdraw your current one first.",
  // The seller's counter is awaiting the buyer.
  counteredBySeller:
    "The seller has sent you a counter offer on this listing. You can't submit multiple offers on the same listing. Open your offer to respond to the counter offer.",
  accepted:
    "Your offer on this listing has been accepted, so you can't submit another offer on it.",
};

interface ExistingOfferDialogProps {
  offer: IOffer | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Runs after the offer is withdrawn, e.g. to continue to the offer form. */
  onWithdrawn: () => void;
}

/** Shown instead of the offer form when the buyer already has an open offer on the listing. */
export function ExistingOfferDialog({
  offer,
  open,
  onOpenChange,
  onWithdrawn,
}: ExistingOfferDialogProps) {
  const [withdrawOffer, { isLoading: withdrawing }] =
    useWithdrawOfferMutation();

  if (!offer) return null;

  const canWithdraw = canWithdrawOffer(offer, "buyer");
  const messageKey =
    offer.status === "countered" && offer.lastActionBy === "seller"
      ? "counteredBySeller"
      : offer.status;

  const handleWithdraw = async () => {
    toast.loading("Withdrawing offer...", { id: "withdraw-existing-offer" });
    try {
      await withdrawOffer(offer._id).unwrap();
      toast.success("Offer withdrawn. You can now submit a new offer.", {
        id: "withdraw-existing-offer",
      });
      onWithdrawn();
    } catch (error) {
      toast.error(errorModification(error), { id: "withdraw-existing-offer" });
    }
  };

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title="You already have an offer on this listing"
      description={MESSAGE_BY_STATUS[messageKey] ?? MESSAGE_BY_STATUS.pending}
    >
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          variant="outline"
          size="lg"
          className="cursor-pointer rounded-md border-primary-color/40 px-5"
          onClick={() => onOpenChange(false)}
        >
          Close
        </Button>
        <Button
          asChild
          variant="outline"
          size="lg"
          className="rounded-md border-primary-color/40 px-5"
        >
          <Link href={`/review-sent-offer?offer=${offer._id}`}>
            View my offer
          </Link>
        </Button>
        {canWithdraw ? (
          <Button
            size="lg"
            disabled={withdrawing}
            onClick={handleWithdraw}
            className="cursor-pointer rounded-md bg-primary-color px-5 text-white hover:bg-primary-color/90"
          >
            {withdrawing ? "Withdrawing…" : "Withdraw offer"}
          </Button>
        ) : null}
      </div>
    </AppDialog>
  );
}
