import { redirect } from "next/navigation";
import { tagTypes } from "@/redux/tagTypes";
import { apiGet } from "@/lib/api/fetcher";
import { buildQueryString } from "@/lib/api/buildQueryString";
import { IPropertyResponse } from "@/types";
import { IApiResponse } from "@/types/api-response";
import Empty from "@/components/ui/empty-data";
import { PropertiesSortBar } from "./PropertiesSortBar";
import { PropertyCard } from "@/components/shared/card/property-card";
import PaginationSection from "@/components/shared/pagination/PaginationSection";

export type SearchParams = {
  [key: string]: string | string[] | number | undefined;
};

const PAGE_SIZE = 9;

export default async function ListedProperties({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const page = Math.max(1, Math.floor(Number(searchParams?.page)) || 1);
  const result = await apiGet<IApiResponse<IPropertyResponse[]>>(
    "/properties/web-content",
    {
      params: { ...searchParams, page, limit: PAGE_SIZE },
      tags: [tagTypes.property],
    },
  );

  const properties = result?.data || [];
  const metaData = result?.meta;

  // Past the last page (an old link, or listings were removed since): go to the
  // last page that can have listings instead of showing an empty grid. Always a
  // lower page, so it can't loop even if the API's total is too high.
  if (metaData?.total && !properties.length && page > 1) {
    const lastPage = Math.ceil(metaData.total / PAGE_SIZE);
    redirect(
      `/properties-list${buildQueryString({ ...searchParams, page: Math.min(page - 1, lastPage) })}`,
    );
  }

  return (
    <div>
      {!metaData?.total && (
        <Empty message="No properties found" className="mt-16" />
      )}
      {metaData?.total ? (
        <>
          <PropertiesSortBar total={metaData?.total} />
          <div className=" grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3  gap-4">
            {properties?.map((property) => (
              <PropertyCard key={property._id} {...property} className="xl:h-56" />
            ))}
          </div>
          <PaginationSection
            total={result?.meta?.total as number}
            current={page}
            pageSize={PAGE_SIZE}
          />
        </>
      ) : null}
    </div>
  );
}
