import { useFormContext } from "react-hook-form";
import { MessageSquareText } from "lucide-react";
import { type OfferFormValues } from "@/lib/validations/offer-form";
import { SummaryCard } from "@/app/(buyer)/review-offer/_components/SummaryCard";
import { EditableTextareaField } from "../ui/EditableTextareaField";

interface NoteEditableProps {
  originalValues: OfferFormValues & { lastActionBy?: "buyer" | "seller" };
}

/**
 * The other party's note, read-only (a personal message, so it isn't
 * editable), and below it the counter-offering party's own note, always open.
 * The seller counters a buyer's offer (lastActionBy "buyer"): reads the
 * Note to Seller, writes a Note to Buyer. The buyer counters: the reverse.
 */
export function NoteEditable({ originalValues }: NoteEditableProps) {
  const { control } = useFormContext<OfferFormValues>();
  const sellerIsCountering = originalValues.lastActionBy === "buyer";

  const received = sellerIsCountering
    ? { label: "Note to Seller", text: originalValues.notesToSeller }
    : { label: "Note to Buyer", text: originalValues.notesToBuyer };
  const own = sellerIsCountering
    ? { name: "notesToBuyer" as const, label: "Note to Buyer", to: "buyer" }
    : { name: "notesToSeller" as const, label: "Note to Seller", to: "seller" };

  return (
    <>
      <SummaryCard
        title={received.label}
        icon={<MessageSquareText color="#00214C" size={18} />}
      >
        {received.text?.trim() ? (
          <p className="whitespace-pre-wrap rounded-lg bg-[#F2F4F6] p-3 italic leading-relaxed text-[#594139]">
            &ldquo;{received.text.trim()}&rdquo;
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">No note.</p>
        )}
      </SummaryCard>

      <SummaryCard
        title={own.label}
        icon={<MessageSquareText color="#00214C" size={18} />}
      >
        <EditableTextareaField
          control={control}
          name={own.name}
          label={`Your note to the ${own.to} (optional)`}
          placeholder={`Write a note to the ${own.to}...`}
          className="min-h-24"
        />
      </SummaryCard>
    </>
  );
}
