"use client";
import { useState } from "react";
import { toast } from "sonner";
import OfferedCard from "@/components/shared/card/offered-card";
import PaginationSection from "@/components/shared/pagination/PaginationSection";
import OfferedCardSkeleton from "@/components/skeleton/OfferedCardSkeleton";
import Empty from "@/components/ui/empty-data";
import { AppDialog } from "@/components/shared/dialog/AppDialog";
import { useWithdrawOfferMutation } from "@/redux/api/offerApi";
import { errorModification } from "@/lib/errors/errorModification";
import { IOffer } from "@/types";
import { IApiResponse } from "@/types/api-response";

export default function OfferList({
  data,
  limit,
  page,
  loading,
}: {
  data: IApiResponse<IOffer[]>;
  limit: number;
  page: number;
  loading: boolean;
}) {
  const [withdrawId, setWithdrawId] = useState<string | null>(null);
  const [withdrawOffer, { isLoading: withdrawing }] =
    useWithdrawOfferMutation();

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: limit }).map((_, index) => (
          <OfferedCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (!data?.meta?.total)
    return <Empty message="No offers found" className="mt-16" />;

  const OffersData = data?.data || [];

  // The seller withdraws their own counter offer, as a buyer withdraws an offer.
  const handleWithdraw = async () => {
    if (!withdrawId) return;
    toast.loading("Withdrawing counter offer...", { id: "withdraw" });
    try {
      await withdrawOffer(withdrawId).unwrap();
      toast.success("Counter offer withdrawn successfully!", { id: "withdraw" });
      setWithdrawId(null);
    } catch (error) {
      toast.error(errorModification(error), { id: "withdraw" });
    }
  };

  return (
    <>
      <div className="w-full   space-y-4 md:mt-0 mt-10">
        {OffersData?.map((offer) => (
          <OfferedCard key={offer?._id} data={offer} onWithdraw={setWithdrawId} />
        ))}
      </div>
      <PaginationSection
        total={data?.meta?.total}
        current={page}
        pageSize={limit}
      />

      <AppDialog
        open={Boolean(withdrawId)}
        onOpenChange={(open) => {
          if (!open) setWithdrawId(null);
        }}
        title="Withdraw Counter Offer"
        description="You are about to withdraw your counter offer. This ends the negotiation on this offer. Are you sure you want to continue?"
        actions={[
          {
            label: "Cancel",
            variant: "outline",
            onClick: () => setWithdrawId(null),
          },
          {
            label: withdrawing ? "Withdrawing..." : "Confirm",
            disabled: withdrawing,
            onClick: () => handleWithdraw(),
          },
        ]}
      />
    </>
  );
}
