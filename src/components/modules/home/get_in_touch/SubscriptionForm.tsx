"use client";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { SubscriptionFormData, subscriptionFormSchema } from "./schemas";

import { Loader2 } from "lucide-react";
import { CountySelector } from "@/components/shared/county_selector/CountySelector";
import { PropertyTypeSelector } from "@/components/shared/property_selector/PropertyTypeSelector";
import { useCreateGetInTouchMutation } from "@/redux/api/getInTouchApi";
import { toast } from "sonner";
import { errorModification } from "@/lib/errors/errorModification";
import { useAppSelector } from "@/redux/hooks";
import { formatUsPhoneInput, toE164UsPhone } from "@/utils/usPhone";

const inputClass =
  "w-full px-5 py-2.5 rounded-full bg-white text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-color";

export default function SubscriptionForm() {
  const [createGetInTouch, { isLoading }] = useCreateGetInTouchMutation();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const user: any = useAppSelector((state) => state.auth.user);
  // Prefill for logged-in users; the field stays editable.
  const defaultEmail = String(user?.email ?? "");

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
    reset,
  } = useForm<SubscriptionFormData>({
    resolver: zodResolver(subscriptionFormSchema),
    defaultValues: {
      email: defaultEmail,
      phone: "",
      counties: [],
      propertyTypes: [],
    },
  });
  // Shows "(513) 555-1234" while typing.
  const phoneField = register("phone");

  const counties = watch("counties");
  const propertyType = watch("propertyTypes") as string[] | undefined;

  const onSubmit = async ({ phone, ...data }: SubscriptionFormData) => {
    // The phone is optional: send it (as +15135551234) only when entered.
    const e164 = toE164UsPhone(phone);
    try {
      await createGetInTouch({
        ...data,
        ...(e164 ? { phone: e164 } : {}),
      }).unwrap();
      toast.success("You're subscribed!", {
        description: e164
          ? `We've emailed you a confirmation with a link to change your preferences anytime. New matches will also be texted to ${phone}.`
          : "We've emailed you a confirmation with a link to change your preferences anytime.",
      });
      reset({
        email: defaultEmail,
        phone: "",
        counties: [],
        propertyTypes: [],
      });
    } catch (error) {
      const errorMessage = errorModification(error);
      toast.error(errorMessage);
    }
  };

  return (
    <div className="max-w-125 ml-auto w-full">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
        {/* County Selection */}
        <div className="grid md:grid-cols-2 gap-2">

          <div >
            <label className="block text-sm font-medium mb-2 text-blue-100  uppercase">
              County
            </label>
            <CountySelector
              selectedCounties={counties}
              onCountiesChange={(newCounties) =>
                setValue("counties", newCounties, {
                  shouldValidate: true,
                })
              }
            />
            {errors.counties && (
              <p className="text-red-300 text-sm mt-1">
                {errors.counties.message}
              </p>
            )}
          </div>

          {/* Property Type Selection */}
          <div>
            <label className="block text-sm font-medium mb-2 text-blue-100 uppercase">
              Property Type
            </label>
            <PropertyTypeSelector
              selectedTypes={propertyType ? [...propertyType] : []}
              onTypesChange={(types) =>
                setValue("propertyTypes", types, { shouldValidate: true })
              }
            />
            {errors.propertyTypes && (
              <p className="text-red-300 text-sm mt-1">
                {errors.propertyTypes.message}
              </p>
            )}
          </div>
        </div>

        {/* Email, with the optional text-alert number to its right */}
        <div className="grid md:grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="subscribe-email"
              className="block text-sm font-medium mb-2 text-blue-100 uppercase"
            >
              Email
            </label>
            <input
              id="subscribe-email"
              type="email"
              autoComplete="email"
              placeholder="you@email.com"
              {...register("email")}
              className={inputClass}
            />
            {errors.email && (
              <p className="text-red-300 text-sm mt-1">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="subscribe-phone"
              className="block text-sm font-medium mb-2 text-blue-100 uppercase"
            >
              Text <span className="normal-case">(Optional)</span>
            </label>
            <input
              id="subscribe-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder="(000) 000-0000"
              maxLength={20}
              {...phoneField}
              onChange={(e) => {
                e.target.value = formatUsPhoneInput(e.target.value);
                phoneField.onChange(e);
              }}
              className={inputClass}
            />
            {errors.phone && (
              <p className="text-red-300 text-sm mt-1">
                {errors.phone.message}
              </p>
            )}
          </div>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading}
          className="w-full mt-6 px-8 py-2.5 rounded-full font-semibold text-black bg-white hover:bg-gray-50 transition-all disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center gap-2 cursor-pointer"
        >
          {isLoading ? (
            <span className="flex items-center gap-1">
              <Loader2 size={20} className="animate-spin" /> Subscribing
            </span>
          ) : (
            "Subscribe"
          )}
        </button>
        {/* Text-alert consent. Carriers require this wording next to the
            phone box before they approve the SMS sender (A2P 10DLC). */}
        <p className="text-xs text-blue-100 leading-relaxed">
          By entering a phone number, you agree to get automated text alerts
          from BetterOffMarket about new listings that match your preferences.
          Message frequency varies. Msg &amp; data rates may apply. Reply STOP
          to cancel, HELP for help. Consent is not a condition of purchase. See
          our{" "}
          <Link href="/privacy-policy" className="underline hover:text-white">
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link href="/terms-conditions" className="underline hover:text-white">
            Terms
          </Link>
          .
        </p>
        <p className="text-xs text-blue-100 text-center">
          Already subscribed? Use the &ldquo;Manage preferences&rdquo; link in
          your confirmation email to change or cancel your alerts.
        </p>
      </form>
    </div>
  );
}
