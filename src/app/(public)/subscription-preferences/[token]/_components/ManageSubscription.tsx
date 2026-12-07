"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { Loader2, MailCheck, MailX } from "lucide-react";
import { CountySelector } from "@/components/shared/county_selector/CountySelector";
import { PropertyTypeSelector } from "@/components/shared/property_selector/PropertyTypeSelector";
import {
  SubscriptionPreferencesData,
  subscriptionPreferencesSchema,
} from "@/components/modules/home/get_in_touch/schemas";
import {
  useGetSubscriptionByTokenQuery,
  useUnsubscribeByTokenMutation,
  useUpdateSubscriptionByTokenMutation,
} from "@/redux/api/getInTouchApi";
import { errorModification } from "@/lib/errors/errorModification";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const labelClass =
  "block text-sm font-semibold mb-2 text-[#1F2937] uppercase tracking-wider";
const inputClass =
  "w-full px-5 py-2.5 rounded-full bg-white text-gray-900 border border-gray-300 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-color/30";

function StatusCard({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[#E0E3E5] bg-white p-8 text-center space-y-3">
      <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#F2F4F6]">
        {icon}
      </div>
      <h2 className="text-xl font-semibold text-primary-black">{title}</h2>
      <div className="text-primary-gray">{children}</div>
    </div>
  );
}

export default function ManageSubscription({ token }: { token: string }) {
  const { data, isLoading, isError } = useGetSubscriptionByTokenQuery(token);
  const [updateSubscription, { isLoading: isSaving }] =
    useUpdateSubscriptionByTokenMutation();
  const [unsubscribe, { isLoading: isUnsubscribing }] =
    useUnsubscribeByTokenMutation();
  const [unsubscribed, setUnsubscribed] = useState(false);

  const subscription = data?.data;

  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
    watch,
    setValue,
    reset,
  } = useForm<SubscriptionPreferencesData>({
    resolver: zodResolver(subscriptionPreferencesSchema),
    defaultValues: { firstName: "", counties: [], propertyTypes: [] },
  });

  // Fill the form once the saved preferences arrive.
  useEffect(() => {
    if (!subscription) return;
    reset({
      firstName: subscription.firstName ?? "",
      counties: subscription.counties ?? [],
      propertyTypes: subscription.propertyTypes ?? [],
    });
  }, [subscription, reset]);

  const counties = watch("counties");
  const propertyTypes = watch("propertyTypes");

  const onSubmit = async (values: SubscriptionPreferencesData) => {
    try {
      await updateSubscription({ token, data: values }).unwrap();
      reset(values);
      toast.success("Your preferences are saved.");
    } catch (error) {
      toast.error(errorModification(error));
    }
  };

  const onUnsubscribe = async () => {
    try {
      await unsubscribe(token).unwrap();
      setUnsubscribed(true);
    } catch (error) {
      toast.error(errorModification(error));
    }
  };

  if (unsubscribed) {
    return (
      <StatusCard
        icon={<MailX className="size-6 text-primary-color" />}
        title="You're unsubscribed"
      >
        <p>
          You won&apos;t get any more property alert emails. You can subscribe
          again anytime from the{" "}
          <Link href="/home" className="text-primary-color underline">
            BetterOffMarket home page
          </Link>
          .
        </p>
      </StatusCard>
    );
  }

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-[#E0E3E5] bg-white p-8 space-y-6">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="space-y-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-11 w-full rounded-full" />
          </div>
        ))}
      </div>
    );
  }

  if (isError || !subscription) {
    return (
      <StatusCard
        icon={<MailX className="size-6 text-primary-color" />}
        title="This link isn't valid"
      >
        <p>
          The link may be out of date, or this subscription was cancelled. To
          start getting alerts again, subscribe from the{" "}
          <Link href="/home" className="text-primary-color underline">
            BetterOffMarket home page
          </Link>
          .
        </p>
      </StatusCard>
    );
  }

  return (
    <div className="rounded-2xl border border-[#E0E3E5] bg-white p-6 md:p-8">
      <div className="mb-6 flex items-start gap-3">
        <MailCheck className="mt-0.5 size-5 shrink-0 text-primary-color" />
        <p className="text-primary-gray">
          Alerts are sent to{" "}
          <span className="font-semibold text-primary-black">
            {subscription.email}
          </span>
          .
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <div>
          <label className={labelClass}>First Name</label>
          <input
            type="text"
            autoComplete="given-name"
            {...register("firstName")}
            className={inputClass}
          />
          {errors.firstName && (
            <p className="text-red-500 text-sm mt-1">
              {errors.firstName.message}
            </p>
          )}
        </div>

        <div>
          <label className={labelClass}>Counties</label>
          <CountySelector
            selectedCounties={counties}
            onCountiesChange={(next) =>
              setValue("counties", next, {
                shouldValidate: true,
                shouldDirty: true,
              })
            }
          />
          {errors.counties && (
            <p className="text-red-500 text-sm mt-1">
              {errors.counties.message}
            </p>
          )}
        </div>

        <div>
          <label className={labelClass}>Property Types</label>
          <PropertyTypeSelector
            selectedTypes={propertyTypes ? [...propertyTypes] : []}
            onTypesChange={(next) =>
              setValue("propertyTypes", next, {
                shouldValidate: true,
                shouldDirty: true,
              })
            }
          />
          {errors.propertyTypes && (
            <p className="text-red-500 text-sm mt-1">
              {errors.propertyTypes.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSaving || !isDirty}
          className="w-full rounded-full bg-primary-color px-6 py-3 font-semibold text-white transition-colors hover:bg-[#011939] disabled:cursor-not-allowed disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
        >
          {isSaving ? (
            <>
              <Loader2 className="size-5 animate-spin" /> Saving
            </>
          ) : (
            "Save preferences"
          )}
        </button>
      </form>

      <div className="mt-6 border-t border-[#E0E3E5] pt-5 text-center">
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button
              type="button"
              className="text-sm font-medium text-primary-gray underline hover:text-primary-black cursor-pointer"
            >
              Unsubscribe from all property alerts
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Unsubscribe from property alerts?</AlertDialogTitle>
              <AlertDialogDescription>
                You&apos;ll stop getting emails about new listings. You can
                subscribe again anytime.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep my alerts</AlertDialogCancel>
              <AlertDialogAction
                onClick={onUnsubscribe}
                disabled={isUnsubscribing}
              >
                Unsubscribe
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </div>
  );
}
