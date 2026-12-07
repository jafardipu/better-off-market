import type { Metadata } from "next";
import HeroBanner from "@/components/shared/hero_banner/HeroBanner";
import Container from "@/components/shared/container/Container";
import ManageSubscription from "./_components/ManageSubscription";

// Reached from the "Manage preferences" link in the subscription emails.
// The token in the link identifies the subscription, so no login is needed.
export const metadata: Metadata = {
  title: "Subscription Preferences",
  robots: { index: false, follow: false },
};

export default async function SubscriptionPreferencesPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const bannerData = {
    title: "Property alert preferences",
    description:
      "Choose the counties and property types you want new-listing emails for.",
    className: "min-h-[40vh]",
  };

  return (
    <div className="space-y-12 pb-16">
      <HeroBanner data={bannerData} />
      <Container className="max-w-2xl">
        <ManageSubscription token={token} />
      </Container>
    </div>
  );
}
