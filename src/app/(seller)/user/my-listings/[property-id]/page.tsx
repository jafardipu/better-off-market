import { IApiSingleDataResponse } from "@/types/api-response";
import ListingPropertyDetails from "./_components/ListingPropertyDetails";
import { IPropertyResponse } from "@/types";
import { tagTypes } from "@/redux/tagTypes";
import { apiGet } from "@/lib/api/fetcher";
import { Metadata } from "next";
import { formatListingAddress } from "@/utils/formatListingAddress";
import Empty from "@/components/ui/empty-data";

interface PageProps {
  params: Promise<{ "property-id": string }>;
}

// The seller manages the listing's status here, so always render the live
// listing. A cached copy went stale whenever the status changed outside this
// page (accepting an offer, the admin, the mobile app), showing "Active" and
// "Mark Under Contract" on a listing that was already Under Contract.
export const dynamic = "force-dynamic";

async function getProperty(propertyId: string) {
  return apiGet<IApiSingleDataResponse<IPropertyResponse>>(
    `/properties/${propertyId}`,
    {
      withAuth: false,
      tags: [tagTypes.property, `property-${propertyId}`],
    },
  );
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { "property-id": propertyId } = await params;
  const property = await getProperty(propertyId);

  if (!property?.data) {
    return {
      title: "Property Not Found",
      description: "This property could not be found on Better Off Market.",
    };
  }

  const { marketingDescription, listingPrice, photos } = property.data;

  const metaTitle = formatListingAddress(property.data) || "Property listing";
  const metaDescription =
    marketingDescription?.slice(0, 160) ||
    (listingPrice
      ? `${metaTitle} — $${Number(listingPrice).toLocaleString("en-US")} on Better Off Market`
      : `${metaTitle} on Better Off Market`);

  return {
    title: metaTitle,
    description: metaDescription,
    openGraph: {
      title: metaTitle,
      description: metaDescription,
      images: photos?.[0] ? [{ url: photos[0], width: 1200, height: 630 }] : [],
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title: metaTitle,
      description: metaDescription,
      images: photos?.[0] ? [photos[0]] : [],
    },
  };
}
export default async function PropertyDetailsPage({ params }: PageProps) {
  const { "property-id": propertyId } = await params;
  const property = await getProperty(propertyId);

  return (
    <div>
      {!property?.data && (
        <Empty message="Property not found" className="mt-16" />
      )}
      {property?.data && <ListingPropertyDetails property={property?.data} />}
    </div>
  );
}
