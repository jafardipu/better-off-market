import { Archive } from "lucide-react";
import { useFormContext, useWatch } from "react-hook-form";
import { EditableCard } from "../ui/EditableCard";
import { EditableTextareaField } from "../ui/EditableTextareaField";
import type { OfferFormValues } from "@/lib/validations/offer-form";
interface PersonalPropertyEditableProps {
  originalValues: OfferFormValues;
  isEditing: boolean;
  isChanged: boolean;
  onEdit: () => void;
  onDone?: () => void;
  onCancel: () => void;
}

export function PersonalPropertyEditable({
  originalValues,
  isEditing,
  isChanged,
  onEdit,
  onDone,
  onCancel,
}: PersonalPropertyEditableProps) {
  const { control } = useFormContext<OfferFormValues>();
  const values = useWatch({ control });
  // Shown as typed, not split into pills.
  const included = values.personalPropertyIncluded?.trim();
  const removed = values.itemsToBeRemoved?.trim();

  return (
    <EditableCard
      title="Personal Property"
      icon={<Archive size={18} />}
      isEditing={isEditing}
      isChanged={isChanged}
      onEdit={onEdit}
      onDone={onDone}
      onCancel={onCancel}
      viewContent={
        <div className="flex flex-wrap justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#594139]">
              Included items
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-primary-black md:text-lg">
              {included || "None specified"}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#594139]">
              Items to be removed
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-primary-black md:text-lg">
              {removed || "None specified"}
            </p>
          </div>
        </div>
      }
      editContent={
        <div className="flex flex-col gap-5">
          <EditableTextareaField
            control={control}
            name="personalPropertyIncluded"
            label="Personal property included"
            placeholder="e.g. Refrigerator, Washer/Dryer..."
            originalValue={
              originalValues.personalPropertyIncluded?.trim() || "None specified"
            }
          />
          <EditableTextareaField
            control={control}
            name="itemsToBeRemoved"
            label="Items to be removed"
            placeholder="e.g. Broken shed, debris in basement..."
            originalValue={
              originalValues.itemsToBeRemoved?.trim() || "None specified"
            }
          />
        </div>
      }
    />
  );
}
