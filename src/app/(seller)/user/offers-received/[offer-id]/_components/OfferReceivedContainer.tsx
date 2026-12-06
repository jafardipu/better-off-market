"use client";
import { formatListingAddress } from "@/utils/formatListingAddress";
import {
  useAcceptOfferMutation,
  useGetSingleOfferQuery,
  useRejectOfferMutation,
  useWithdrawOfferMutation,
} from "@/redux/api/offerApi";
import { canWithdrawOffer } from "@/utils/canWithdrawOffer";
import { OffersReceived } from "./offers-received";
import { useParams, useSearchParams } from "next/navigation";
import {
  getOfferRounds,
  mapTermsToConsolidatedOfferData,
} from "./offers-received/utils.offer-received";
import Empty from "@/components/ui/empty-data";
import { useState } from "react";
import { AppDialog } from "@/components/shared/dialog/AppDialog";
import { errorModification } from "@/lib/errors/errorModification";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import OffersDetailsPageSkeleton from "@/components/skeleton/OffersDetailsPageSkeleton";
import { MarkUnderContractDialog } from "@/app/(seller)/user/my-listings/[property-id]/_components/MarkUnderContractDialog";
import { revalidateProperties } from "@/lib/actions/revalidate";

export default function OfferReceivedContainer() {
  const params = useParams();
  const offerId = params["offer-id"] as string;
  const router = useRouter();
  const [rejectOffer] = useRejectOfferMutation();
  const [acceptOffer] = useAcceptOfferMutation();
  const [openRejectModal, setOpenRejectModal] = useState(false);
  const [openAcceptModal, setOpenAcceptModal] = useState(false);
  const [withdrawOffer] = useWithdrawOfferMutation();
  const [openWithdrawModal, setOpenWithdrawModal] = useState(false);
  // Offer round shown in the details; null follows the latest round.
  const [selectedRound, setSelectedRound] = useState<number | null>(null);

  // NEW FLOW: contract-details pop-up. It opens after the seller accepts, from
  // the "Submit Contract Details" button, or automatically when the seller
  // arrives from the "buyer accepted your offer" notification (?contractDetails=1).
  const [openContractModal, setOpenContractModal] = useState(false);
  const [contractAutoOpenDismissed, setContractAutoOpenDismissed] =
    useState(false);
  const cameFromNotification =
    useSearchParams().get("contractDetails") === "1";

  const { data, isLoading } = useGetSingleOfferQuery(offerId, {
    skip: !offerId,
  });

  const offer = data?.data;

  // Opening by hand doesn't wait for the status: right after accepting, the
  // offer is still being refetched and may not read "accepted" yet.
  const isContractModalOpen =
    !offer?.isContractDetailsSubmitted &&
    (openContractModal ||
      (cameFromNotification &&
        offer?.status === "accepted" &&
        !contractAutoOpenDismissed));

  const handleContractModalChange = (open: boolean) => {
    setOpenContractModal(open);
    if (!open) setContractAutoOpenDismissed(true);
  };

  if (isLoading) {
    return <OffersDetailsPageSkeleton />;
  }

  if (!offer) return <Empty message="Offer not found" className="mt-16" />;

  const {
    buyer,
    property,
    history,
    currentTerms,
    lastActionBy,
    supportingDocuments,
  } = offer;

  const buyerName = buyer?.name;
  // Just the address (street, city, state ZIP): no property type or county.
  const propertyLabel = formatListingAddress(property);
  const offersSubmittedCount = history.length;

  const rounds = getOfferRounds(history, currentTerms, lastActionBy);
  const latestIndex = rounds.length - 1;
  const selectedIndex = Math.min(selectedRound ?? latestIndex, latestIndex);
  const selectedOfferData = mapTermsToConsolidatedOfferData(
    rounds[selectedIndex].terms,
    supportingDocuments,
  );
  const previousOfferData =
    selectedIndex > 0
      ? mapTermsToConsolidatedOfferData(rounds[selectedIndex - 1].terms)
      : undefined;
  const handleSelectRound = (index: number) =>
    setSelectedRound(index === latestIndex ? null : index);

  const handleAcceptOffer = async () => {
    toast.loading("Accepting offer...", { id: "accept" });
    try {
      await acceptOffer(offerId).unwrap();
      toast.success("Offer accepted successfully!", { id: "accept" });
      // OLD FLOW (contracts / e-signing) — disabled for now on attorney advice.
      // router.push(`/sign-agreement-contact?offerId=${offerId}&actionBy=seller`);

      // NEW FLOW: show the seller the contract-details pop-up. The backend
      // sends the buyer the "You've Reached an Agreement" notification.
      setOpenAcceptModal(false);
      setOpenContractModal(true);
    } catch (error) {
      const errorMessage = errorModification(error);
      toast.error(errorMessage, { id: "accept" });
    }
  };

  const handleRejectOffer = async () => {
    setOpenRejectModal(false);
    toast.loading("Rejecting offer...", { id: "reject" });
    try {
      await rejectOffer(offerId).unwrap();
      toast.success("Offer rejected successfully!", { id: "reject" });
      router.push("/user/offers-received");
    } catch (error) {
      setOpenRejectModal(false);
      const errorMessage = errorModification(error);
      toast.error(errorMessage, { id: "reject" });
    }
  };

  // The seller withdraws their own counter offer; the page then shows "Withdrawn".
  const handleWithdrawOffer = async () => {
    setOpenWithdrawModal(false);
    toast.loading("Withdrawing counter offer...", { id: "withdraw" });
    try {
      await withdrawOffer(offerId).unwrap();
      toast.success("Counter offer withdrawn successfully!", { id: "withdraw" });
    } catch (error) {
      toast.error(errorModification(error), { id: "withdraw" });
    }
  };

  return (
    <>
      <OffersReceived
        offerId={offerId}
        property={property}
        buyerName={buyerName}
        buyerId={buyer?._id}
        propertyId={property?._id}
        propertyLabel={propertyLabel}
        offersSubmittedCount={offersSubmittedCount}
        rounds={rounds}
        selectedRoundIndex={selectedIndex}
        onSelectRound={handleSelectRound}
        offer={selectedOfferData}
        previousOffer={previousOfferData}
        lastActionBy={lastActionBy}
        status={offer.status}
        isSellerAddedAuthorizedSigner={offer?.isSellerAddedAuthorizedSigner}
        isContractDetailsSubmitted={offer?.isContractDetailsSubmitted}
        onSubmitContractDetails={() => setOpenContractModal(true)}
        onAcceptOffer={() => setOpenAcceptModal(true)}
        onReject={() => setOpenRejectModal(true)}
        onWithdraw={
          canWithdrawOffer(offer, "seller")
            ? () => setOpenWithdrawModal(true)
            : undefined
        }
      />
      <AppDialog
        open={openWithdrawModal}
        onOpenChange={setOpenWithdrawModal}
        title="Withdraw Counter Offer"
        description="You are about to withdraw your counter offer. This ends the negotiation on this offer. Are you sure you want to continue?"
        actions={[
          {
            label: "Cancel",
            variant: "outline",
            onClick: () => setOpenWithdrawModal(false),
          },
          {
            label: "Confirm",
            onClick: () => handleWithdrawOffer(),
          },
        ]}
      />
      <MarkUnderContractDialog
        // A new round (counter offer) means new terms to prefill from.
        key={history.length}
        propertyId={property?._id}
        offerId={offerId}
        prefill={{
          buyerName: buyer?.name,
          closingDate: currentTerms?.closingDate,
          titleCompany: currentTerms?.titleCompany,
        }}
        currentStatus={property?.status}
        open={isContractModalOpen}
        onOpenChange={handleContractModalChange}
        onUpdated={() => revalidateProperties(property?._id)}
      />
      <AppDialog
        open={openRejectModal}
        onOpenChange={setOpenRejectModal}
        title="Reject offer"
        description="Are you sure you want to reject this offer?"
        actions={[
          {
            label: "Cancel",
            variant: "outline",
            onClick: () => setOpenRejectModal(false),
          },
          {
            label: "Confirm",
            onClick: () => handleRejectOffer(),
          },
        ]}
      />
      <AppDialog
        open={openAcceptModal}
        onOpenChange={setOpenAcceptModal}
        title="Accept offer"
        // OLD FLOW (contracts / e-signing) — disabled for now on attorney advice.
        // description="Are you sure you want to accept this offer and proceed to agreement?"
        description="Are you sure you want to accept this offer?"
        actions={[
          {
            label: "Cancel",
            variant: "outline",
            onClick: () => setOpenAcceptModal(false),
          },
          {
            label: "Confirm",
            onClick: () => handleAcceptOffer(),
          },
        ]}
      />
    </>
  );
}
