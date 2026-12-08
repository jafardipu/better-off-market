import { z } from "zod";

const countiesField = z
  .array(z.string())
  .min(1, "Please select at least one county");
const propertyTypesField = z
  .array(z.string({ message: "Please select at least one property type" }))
  .min(1, "Please select at least one property type");

export const subscriptionFormSchema = z.object({
  // First name removed (client request): the confirmation email no longer
  // greets by name, so the form asks only for the email.
  email: z
    .string()
    .min(1, "Email is required")
    .email("Please enter a valid email address"),
  counties: countiesField,
  propertyTypes: propertyTypesField,
});

export type SubscriptionFormData = z.infer<typeof subscriptionFormSchema>;

// The "Manage preferences" page (link in the confirmation email) edits
// everything except the email itself.
export const subscriptionPreferencesSchema = z.object({
  counties: countiesField,
  propertyTypes: propertyTypesField,
});

export type SubscriptionPreferencesData = z.infer<
  typeof subscriptionPreferencesSchema
>;
