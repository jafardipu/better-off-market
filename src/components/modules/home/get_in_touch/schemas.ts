import { z } from "zod";
import { isValidUsPhone } from "@/utils/usPhone";

const countiesField = z
  .array(z.string())
  .min(1, "Please select at least one county");
const propertyTypesField = z
  .array(z.string({ message: "Please select at least one property type" }))
  .min(1, "Please select at least one property type");
// Optional US number for text alerts, as typed ("(513) 555-1234"). The form
// sends it to the API as E.164 ("+15135551234").
const phoneField = z
  .string()
  .trim()
  .refine(
    (v) => !v || isValidUsPhone(v),
    "Please enter a valid 10-digit US phone number",
  );

export const subscriptionFormSchema = z.object({
  // First name removed (client request): the confirmation email no longer
  // greets by name, so the form asks only for the email.
  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email address"),
  phone: phoneField,
  counties: countiesField,
  propertyTypes: propertyTypesField,
});

export type SubscriptionFormData = z.infer<typeof subscriptionFormSchema>;

// The "Manage preferences" page (link in the confirmation email) edits
// everything except the email itself. Clearing the phone stops text alerts.
export const subscriptionPreferencesSchema = z.object({
  phone: phoneField,
  counties: countiesField,
  propertyTypes: propertyTypesField,
});

export type SubscriptionPreferencesData = z.infer<
  typeof subscriptionPreferencesSchema
>;
