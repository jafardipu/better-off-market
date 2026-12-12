import Navbar from "@/components/shared/navbar/Navbar";
import Container from "@/components/shared/container/Container";
import SavePropertyContainer from "./_components/SavePropertyContainer";

export const metadata = {
  title: "Save Properties",
};

export default function SavePropertiesPage() {
  return (
    <div className="space-y-8">
      <Navbar className="pt-10" />
      <Container>
        <SavePropertyContainer />
      </Container>
    </div>
  );
}
