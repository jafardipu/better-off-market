import type { Control, FieldPath, FieldValues } from "react-hook-form";
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { OriginalHint } from "./OriginalHint";
import { blockNonDigitKeys, toWholeNumberText } from "@/utils/wholeNumberInput";

interface EditableCurrencyFieldProps<T extends FieldValues> {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  /** The value being countered, shown as "Original: ..." under the input. */
  originalValue?: string;
}

export function EditableCurrencyField<T extends FieldValues>({
  control,
  name,
  label,
  originalValue,
}: EditableCurrencyFieldProps<T>) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel className="text-primary-gray font-medium">
            {label}
          </FormLabel>
          <FormControl>
            <div className="relative">
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                $
              </span>
              <Input
                {...field}
                type="text"
                inputMode="numeric"
                onKeyDown={blockNonDigitKeys}
                onChange={(e) => {
                  // Store a number so the summary formats it ($83,000) and
                  // change detection compares numbers, not "83000" vs 84000.
                  const digits = toWholeNumberText(e.target.value);
                  field.onChange(digits === "" ? "" : Number(digits));
                }}
                className="pl-7 border border-primary-border-color bg-[#F2F4F6] py-5"
              />
            </div>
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
