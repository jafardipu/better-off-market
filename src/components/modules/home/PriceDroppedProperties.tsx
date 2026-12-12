"use client";
import PreviewPropertyCarousel from "@/components/shared/carousels/properties-carousels";
import PropertyCardSkeleton from "@/components/skeleton/PropertyCardSkeleton";
import Empty from "@/components/ui/empty-data";
import { useGetPriceDroppedPropertiesQuery } from "@/redux/api/propertiesApi";
import { getPriceDrop } from "@/utils/priceDrop";
import type { IPropertyResponse } from "@/types";

export default function PriceDroppedProperties() {
  const { data: properties, isLoading } =
    useGetPriceDroppedPropertiesQuery(undefined);

  if (isLoading)
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3  xl:gap-6 gap-4">
        {Array.from({ length: 3 }).map((_, index) => (
          <PropertyCardSkeleton key={index} />
        ))}
      </div>
    );

  // Only listings still priced below their old price. The API list can keep a
  // listing whose price was later raised back (e.g. 1161 Compton Rd).
  const reduced: IPropertyResponse[] = (properties?.data ?? []).filter(
    (p: IPropertyResponse) => getPriceDrop(p.listingPrice, p.oldListingPrice),
  );

  if (!reduced.length) {
    return <Empty message="No Price Dropped Properties" className="mt-5" />;
  }

  return (
    <>
      <PreviewPropertyCarousel propertiesData={reduced} />
    </>
  );
}
