import Link from "next/link";
import { MapPin } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MessagePropertyInfo } from "./types";

/**
 * The listing a message is about: just its address, small and regular weight
 * so it doesn't overpower the message. Links to the listing.
 */
export default function PropertyReference({
  property,
  className,
  asLink = true,
}: {
  property: MessagePropertyInfo;
  className?: string;
  asLink?: boolean;
}) {
  const classes = cn(
    "flex items-start gap-1 text-xs font-normal leading-snug",
    className,
  );
  const content = (
    <>
      <MapPin className="mt-px size-3 shrink-0" aria-hidden />
      <span className="min-w-0 wrap-break-word">{property.address}</span>
    </>
  );

  return asLink ? (
    <Link
      href={`/properties-list/${property._id}`}
      className={cn(classes, "hover:underline")}
    >
      {content}
    </Link>
  ) : (
    <span className={classes}>{content}</span>
  );
}
