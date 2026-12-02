import type { Control, FieldPath, FieldValues } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { OriginalHint } from "./OriginalHint";

interface EditableTextareaFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  /** The value being countered, shown as "Original: ..." under the input. */
  originalValue?: string;
}

export function EditableTextareaField<T extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  disabled,
  className,
  originalValue,
}: EditableTextareaFieldProps<T>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel className="text-[#594139] font-semibold">
            {label}
          </FormLabel>
          <FormControl>
            <Textarea
              {...field}
              disabled={disabled}
              placeholder={placeholder}
              className={cn(
                "min-h-10.5 resize-none   border border-primary-border-color bg-[#F2F4F6]",
                className,
              )}
            />
          </FormControl>
          {originalValue !== undefined ? (
            <OriginalHint value={originalValue} />
          ) : null}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}
