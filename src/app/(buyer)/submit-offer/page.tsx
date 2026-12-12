import Navbar from "@/components/shared/navbar/Navbar";
import OfferFormContainer from "./_components/OfferFormContainer";

export const metadata = {
  title: "Submit Offer",
};

export default function SubmitOfferPage() {
  return (
    <div>
      <Navbar className="pt-10" />
      <OfferFormContainer />
    </div>
  );
}
