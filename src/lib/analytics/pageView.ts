// Website visit counts (admin dashboard → Analytics tab). Every page open adds
// one visit to one of these keys. The backend accepts only this list, so a new
// key must be added there first.
import { envConfig } from "@/config";
import { REFRESH_SESSION_PATH } from "@/lib/auth/authUtils";

export type PageKey =
  | "home"
  | "browse_list"
  | "browse_map"
  | "my_offers"
  | "faq"
  | "about_us"
  | "contact_us"
  | "listing" // any /properties-list/<id> page
  | "other"; // every other page, so the total covers the whole website

const PAGE_KEYS: Record<string, PageKey> = {
  "/home": "home",
  "/properties-list": "browse_list",
  "/properties-map": "browse_map",
  "/my-offer": "my_offers",
  "/user/my-offers": "my_offers", // the same list inside the dashboard
  "/faqs": "faq",
  "/about-us": "about_us",
  "/contact-us": "contact_us",
};

/** The page a path counts toward, or null for paths that aren't a page visit. */
export function getPageKey(pathname: string): PageKey | null {
  const path = pathname.replace(/\/+$/, "") || "/";
  // Both only pass the visitor on to another page, which counts itself.
  if (path === "/" || path === REFRESH_SESSION_PATH) return null;
  if (Object.hasOwn(PAGE_KEYS, path)) return PAGE_KEYS[path];
  return /^\/properties-list\/[^/]+$/.test(path) ? "listing" : "other";
}

const isLocalHost = (hostname: string) =>
  /^(localhost|127\.0\.0\.1|10\.[\d.]+|192\.168\.[\d.]+)$/.test(hostname);

// A developer's localhost pointed at the live API must not add to the client's
// numbers. With a local API it does count, so the feature can be tested.
function isLocalSiteOnLiveApi(baseUrl: string) {
  return (
    isLocalHost(window.location.hostname) &&
    !isLocalHost(new URL(baseUrl, window.location.href).hostname)
  );
}

/**
 * Sends only the page key, never the URL: some paths hold private tokens
 * (/subscription-preferences/<token>). Counting must never disturb the
 * visitor, so failures are ignored.
 */
export function sendPageView(pathname: string): void {
  const page = getPageKey(pathname);
  const { baseUrl } = envConfig;
  if (!page || !baseUrl || isLocalSiteOnLiveApi(baseUrl)) return;

  fetch(`${baseUrl}/page-views`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page }),
    credentials: "omit",
    keepalive: true, // still sent if the visitor leaves right away
  }).catch(() => {});
}
