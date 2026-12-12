import FAQS from "@/components/modules/home/faqs/FAQS";
import { GetInTouch } from "@/components/modules/home/get_in_touch/GetInTouch";
import HeroBanner from "@/components/shared/hero_banner/HeroBanner";

export const metadata = {
    title: "FAQs",
};

export default function page() {
  const bannerData = {
    title: "Frequently asked questions",
    description: "Everything you need to know before getting started.",
    className: "min-h-[50vh]",
    dataClassName: "md:grid-cols-1 text-center gap-y-4",
  };
  return (
    <div className="space-y-16">
      <HeroBanner data={bannerData} />
      <FAQS />
      <GetInTouch />
    </div>
  );
}
