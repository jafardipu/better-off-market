"use client";
import { useMemo } from "react";
import { componentAge } from "@/utils/componentAge";
import { priceChangeFields } from "@/utils/priceDrop";
import { PropertyListingFormValues } from "@/lib/validations/property-listing.schema";
import { PropertyListingForm } from "./PropertyListingForm";
import { ZodError } from "zod";
import { zodFormErrorModification } from "@/lib/errors/zodFormErrorModification";
import { toast } from "sonner";
import {
  useCreatePropertyMutation,
  useGetSinglePropertyQuery,
  useUpdatePropertyMutation,
} from "@/redux/api/propertiesApi";
import { errorModification } from "@/lib/errors/errorModification";
import { useRouter, useSearchParams } from "next/navigation";
import SectionTitle from "@/components/shared/titles/SectionTitle";
import { revalidateProperties } from "@/lib/actions/revalidate";
import {
  COUNTY_DATA,
  type CountyType,
} from "@/components/shared/county_selector/CountySelectorForListing";

function resolveCountyType(
  county?: string,
  countyType?: string,
): CountyType | "" {
  if (countyType === "OHIO" || countyType === "KENTUCKY") return countyType;
  if (!county) return "";

  for (const [type, counties] of Object.entries(COUNTY_DATA)) {
    if (counties.includes(county)) return type as CountyType;
  }

  return "";
}

const mapPropertyToFormValues = (
  property: Record<string, any>,
): Partial<PropertyListingFormValues> => ({
  propertyType: property?.propertyType ?? "Residential",
  useType: property?.useType ?? undefined,
  useTypeOther: property?.useTypeOther ?? undefined,
  ownership: property?.ownership ?? "own",
  location: property?.location ?? { type: "Point", coordinates: [0, 0] },
  streetAddress: property?.streetAddress ?? "",
  state: property?.state ?? "",
  county: property?.county ?? "",
  countyType: resolveCountyType(property?.county, property?.countyType),
  city: property?.city ?? "",
  zipCode: property?.zipCode ?? "",
  parcelIds: property?.parcelIds ?? "",
  listingPrice: property?.listingPrice ?? 0,
  buyItNowPrice: property?.buyItNowPrice ?? undefined,
  arv: property?.arv || undefined, // 0 = never entered (older saves)
  marketingDescription: property?.marketingDescription ?? "",
  utilities: property?.utilities ?? undefined,
  specifications: withLotSizeFromUnit(property?.specifications ?? {}),
  roofMaterial: property?.roofMaterial ?? undefined,
  // An old 0 (saved for a blank age) opens blank, not "New"; saving clears it.
  roofAge: componentAge(property?.roofAge, property?.createdAt),
  heatingSystem: property?.heatingSystem ?? undefined,
  heatingAge: componentAge(property?.heatingAge, property?.createdAt),
  cooling: property?.cooling ?? undefined,
  coolingAge: componentAge(property?.coolingAge, property?.createdAt),
  waterHeating: property?.waterHeating ?? undefined,
  waterHeatingAge: componentAge(property?.waterHeatingAge, property?.createdAt),
  water: property?.water ?? undefined,
  sewer: property?.sewer ?? undefined,
  foundation: property?.foundation ?? undefined,
  otherUpdates: property?.otherUpdates ?? undefined,
  roofMaterialOther: property?.roofMaterialOther ?? undefined,
  heatingSystemOther: property?.heatingSystemOther ?? undefined,
  coolingOther: property?.coolingOther ?? undefined,
  waterHeatingOther: property?.waterHeatingOther ?? undefined,
  waterOther: property?.waterOther ?? undefined,
  sewerOther: property?.sewerOther ?? undefined,
  foundationOther: property?.foundationOther ?? undefined,
  hasHoa: property?.hasHoa ?? "no",
  hoaAmount: property?.hoaAmount ?? undefined,
  hoaFrequency: property?.hoaFrequency || undefined,
  hoaIncludes: property?.hoaIncludes ?? "",
  titleCompany: property?.titleCompany ?? undefined,
  closingDate: property?.closingDate ?? "",
  photos: Array.isArray(property?.photos) ? property.photos : [],
  documents: Array.isArray(property?.documents)
    ? property.documents.map((doc: any) => doc?.url ?? doc?.name ?? "")
    : [],
  documentNames: Array.isArray(property?.documents)
    ? property.documents.map((doc: any) => doc?.name ?? "")
    : [],
});

export default function PropertyListingContainer() {
  const router = useRouter();
  const propertyId = useSearchParams().get("property");
  const { data } = useGetSinglePropertyQuery(propertyId, { skip: !propertyId });
  const [createProperty] = useCreatePropertyMutation();
  const [updateProperty] = useUpdatePropertyMutation();

  // Only hydrate from the fetched listing while editing. Cached RTK data
  // must not leak into create mode after leaving ?property=...
  const defaultValues = useMemo(
    () =>
      propertyId && data?.data
        ? mapPropertyToFormValues(data.data)
        : undefined,
    [propertyId, data?.data],
  );

  const isEditMode = Boolean(propertyId && data?.data);
  const formKey = propertyId ? `edit-${propertyId}` : "create";

  const sectionTitleData = isEditMode
    ? {
        title: "Edit Listing",
        description:
          "Update your property details to keep the listing accurate and competitive.",
      }
    : {
        title: "Create new listing",
        description:
          "Provide detailed information to attract high-quality buyers and investors.",
      };

  const handleSubmit = async (values: PropertyListingFormValues) => {
    try {
      const formData = new FormData();

      // Build ordered photo plan so create/update keep the user's drag order.
      // Existing images stay as URLs; new uploads are File slots mapped by index.
      const photoOrder: Array<
        | { type: "url"; url: string }
        | { type: "file"; index: number }
      > = [];
      const existingPhotoUrls: string[] = [];
      const uploadedPhotos: File[] = [];

      for (const photo of values.photos ?? []) {
        if (typeof photo === "string" && photo.trim()) {
          existingPhotoUrls.push(photo);
          photoOrder.push({ type: "url", url: photo });
        } else if (photo instanceof File) {
          const index = uploadedPhotos.length;
          uploadedPhotos.push(photo);
          photoOrder.push({ type: "file", index });
        }
      }

      // Each document carries the public name the seller typed (blank = use
      // the file name). Names travel in two arrays, by the same order as
      // `documents` (existing URLs) and the uploaded "documents" files.
      const uploadedDocuments: File[] = [];
      const uploadedDocumentNames: string[] = [];
      const existingDocumentUrls: string[] = [];
      const documentNames: string[] = [];
      (values.documents ?? []).forEach((doc, index) => {
        const name = values.documentNames?.[index]?.trim() ?? "";
        if (doc instanceof File) {
          uploadedDocuments.push(doc);
          uploadedDocumentNames.push(name);
        } else if (typeof doc === "string" && doc.trim()) {
          existingDocumentUrls.push(doc);
          documentNames.push(name);
        }
      });

      const {
        photos: _photos,
        documents: _documents,
        documentNames: _documentNames,
        ...rest
      } = values;
      formData.append(
        "data",
        JSON.stringify({
          ...rest,
          // Lowering the price here must record the drop like the "Update
          // Price" dialog does; without it the listing never showed as reduced.
          ...(propertyId && data?.data
            ? priceChangeFields(data.data.listingPrice, rest.listingPrice)
            : {}),
          // A blank age goes as null (JSON drops undefined), so clearing an
          // age removes the saved one. 0 means "New".
          roofAge: rest.roofAge ?? null,
          heatingAge: rest.heatingAge ?? null,
          coolingAge: rest.coolingAge ?? null,
          waterHeatingAge: rest.waterHeatingAge ?? null,
          photos: existingPhotoUrls,
          photoOrder,
          documents: existingDocumentUrls,
          documentNames,
          uploadedDocumentNames,
        }),
      );

      uploadedPhotos.forEach((file) => formData.append("photos", file));
      uploadedDocuments.forEach((file) => formData.append("documents", file));

      if (propertyId && data?.data) {
        await updateProperty({ id: propertyId, formData }).unwrap();
        toast.success("Property updated successfully.");
        await revalidateProperties(propertyId);
        router.push(`/user/my-listings/${propertyId}`);
        router.refresh();
        return true;
      }

      await createProperty(formData).unwrap();
      toast.success(
        "Property Listing request submitted successfully! Please wait for admin approval. Once approved, your listing will be live on the platform.",
      );
      await revalidateProperties();
      router.push("/user/dashboard");
      return true;
    } catch (err) {
      const errMessage = errorModification(err);
      toast.error(errMessage);
    }
  };

  const handleError = (err: ZodError) => {
    const errMessage = zodFormErrorModification(err);
    toast.error(errMessage);
  };

  return (
    <div className="space-y-4">
      <SectionTitle data={sectionTitleData} />
      <PropertyListingForm
        key={formKey}
        defaultValues={defaultValues}
        onSubmit={handleSubmit}
        onError={handleError}
        isEditMode={isEditMode}
      />
    </div>
  );
}

// Older Land listings saved the lot size in the removed free-text field
// lotSizeUnit ("5.2 Acres"). Copy its number into lotSize when lotSize is
// empty, so editing such a listing doesn't show a blank Lot Size.
function withLotSizeFromUnit(
  specifications: Record<string, string | number>,
): Record<string, string | number> {
  const { lotSize, lotSizeUnit } = specifications;
  if ((lotSize !== undefined && lotSize !== "") || !lotSizeUnit) {
    return specifications;
  }
  const acres = parseFloat(String(lotSizeUnit).replace(/,/g, ""));
  return Number.isFinite(acres)
    ? { ...specifications, lotSize: acres }
    : specifications;
}
