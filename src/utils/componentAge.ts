// Ages of a listing's major components (roof, heating, cooling, water
// heating), in whole years. 0 means "New"; missing/null means the seller
// didn't give one, and the listing shows nothing.
//
// Before the age counter (with its "New" step) went live, the listing form
// saved a BLANK age as 0. Those 0s mean "not entered", not "New": the client
// checked that none of the listings created before the counter launched chose
// New. So a 0 on a listing created before AGE_COUNTER_LAUNCH counts as blank,
// both on the listing page and when the seller edits the listing (saving then
// clears the bad 0). Once the backend has removed those old 0s (one-off
// migration), this cutoff no longer matters, but it is safe to keep.
export const AGE_COUNTER_LAUNCH = "2026-12-12T00:00:00.000Z";

/** The age to show or edit: a whole number of years (0 = New), or undefined. */
export function componentAge(
  age: unknown,
  createdAt?: string | null,
): number | undefined {
  if (age === null || age === undefined || age === "") return undefined;
  const years = Number(age);
  if (!Number.isFinite(years) || years < 0) return undefined;
  const createdBeforeCounter =
    !createdAt || new Date(createdAt) < new Date(AGE_COUNTER_LAUNCH);
  if (years === 0 && createdBeforeCounter) return undefined;
  return years;
}

/** "New", "1 year old", "12 years old", or undefined (show nothing). */
export function componentAgeLabel(
  age: unknown,
  createdAt?: string | null,
): string | undefined {
  const years = componentAge(age, createdAt);
  if (years === undefined) return undefined;
  if (years === 0) return "New";
  return `${years} ${years === 1 ? "year" : "years"} old`;
}
