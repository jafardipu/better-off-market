# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

Better Off Market is the frontend for an off-market real-estate marketplace: sellers list properties, and buyers make offers and negotiate counter-offers (agreement e-signing is disabled for now; see "Offers and messaging"). The REST API and socket server are separate backend services, so this repo contains only the frontend. Stack: Next.js 16 (App Router), React 19, Redux Toolkit / RTK Query, Tailwind CSS v4 and shadcn/ui.

## Commands

The package manager is pnpm (`pnpm-lock.yaml`; `pnpm-workspace.yaml` controls which dependencies may run build scripts).

```bash
pnpm dev                                  # dev server on http://localhost:3000 ("/" redirects to "/home")
pnpm build                                # production build
pnpm start                                # serve the production build
pnpm lint                                 # ESLint flat config (next core-web-vitals + typescript)
pnpm exec eslint src/path/to/file.tsx     # lint a single file
pnpm exec tsc --noEmit                    # type-check (see note below)
pnpm exec shadcn add <component>          # add a shadcn primitive into src/components/ui
```

- **`next build` does not catch type errors**, because `next.config.ts` sets `typescript.ignoreBuildErrors: true`. Run `tsc --noEmit` yourself to check types.
- No test framework is configured.

## Environment

`.env` is gitignored. Code reads it only through `envConfig` in `src/config/index.ts`:
- `NEXT_PUBLIC_BASE_URL`: backend REST API base URL.
- `NEXT_PUBLIC_SOCKET_URL`: socket.io server.
- `NEXT_PUBLIC_GOOGLE_MAP_KEY`: Google Maps API key. The key's project has only **Places API (New)**; Google no longer enables the legacy Places API. Use `AutocompleteSuggestion` and `Place.fetchFields` (see `location-search.tsx` and `Locationselectorforlisting.tsx`), never the legacy `Autocomplete`, `PlacesService` or `AutocompleteService`, which fail with "This page can't load Google Maps correctly". `useTravelTimeFromMe.ts` still uses the legacy `DistanceMatrixService` (it should move to the Routes API).
- `NEXT_PUBLIC_FIREBASE_VAPID_KEY`: Firebase Cloud Messaging (FCM) web push key.
- `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `NEXT_PUBLIC_GOOGLE_PICKER_API_KEY`, `NEXT_PUBLIC_GOOGLE_PROJECT_NUMBER`: Google Drive photo import on the listing form; no backend involved, photos go into the normal upload. Two ways in:
  - **Paste a link** (`src/lib/google/driveLink.ts`, `GoogleDriveLinkImport`; the main way, what the client asked for). The seller pastes a Drive folder or photo link shared as "Anyone with the link"; the photos (subfolders included) are listed and downloaded with the Drive API and the API key alone, no Google sign-in. Shown when the API key is set. The key's API restrictions must allow the **Google Drive API**, or every import fails with a setup error (logged to the console).
  - **"Choose from my Google Drive"** (`src/lib/google/drivePicker.ts`): Google Picker with the `drive.file` scope, so the site reads only the photos the seller picks. Shown only when all three are set. Needs the Google Picker API, and an OAuth web client whose authorized JavaScript origins include every site URL (localhost, staging, production). Its OAuth consent screen must be **published** ("In production"); in "Testing" only listed test users can sign in, everyone else gets "Access blocked".
  - The Google Cloud project needs the Google Drive API enabled for both.
- `NEXT_PUBLIC_SITE_URL` (optional, default `https://betteroffmarket.com`): becomes `metadataBase` in `src/app/layout.tsx`, which makes link-preview image URLs absolute. Set it on staging.

**Link previews:** the root layout's `openGraph`/`twitter` metadata sets the shared-link title. The image comes from `src/app/opengraph-image.jpg` and `twitter-image.jpg`, a 1200×630 crop of `public/banner_image.png` (that file is 7.6 MB, too large for previews). Property detail pages set their own preview in `generateMetadata`; its title is the full address from `formatListingAddress` (`src/utils/formatListingAddress.ts`: "8557 Fleetwood Dr, Cincinnati, OH 45249", each part trimmed; `{ withCounty: true }` appends the county). Use that helper wherever a listing address is shown or shared (cards, detail pages, offers, RSVPs, share dialog, link previews), never a hand-built template string: some saved listings have trailing spaces ("Cincinnati "), which put a space before the comma. The listing form's zod schema trims street, city, state, ZIP and county, so new saves are clean. iMessage caches previews per URL, so test a changed preview with a link the phone hasn't seen. Don't set `openGraph.url` in the root layout, because every page would inherit it.

**`public/email/` holds images the client's email signatures link to** (`/email/betteroffmarket-logo.png`, `icon-email.png`, `icon-website.png`). Never move, rename or delete them, or put `/email` behind the proxy matcher: emails already sent would show broken images.

Remote image hosts (for example the DigitalOcean Spaces upload bucket) must be listed in `images.domains` in `next.config.ts`, or `next/image` rejects them.

## Architecture

### Routing (`src/app`)
Pages are organized into route groups: `(public)`, `(auth)`, `(buyer)`, `(private)` and `(seller)`. All seller dashboard pages live under `/user/*`, and `(seller)/user/template.tsx` adds the navbar and `DashboardSidebar` to them. The group layouts only add a footer; **they do not enforce authentication**.

Where components live:
- Components used by only one route go in a `_components/` folder next to that route's `page.tsx`.
- Shared components go in `src/components/shared`.
- shadcn primitives go in `src/components/ui`.
- Loading skeletons go in `src/components/skeleton`.

### Auth and route protection
- **`src/proxy.ts` takes the place of `middleware.ts`** (this is the Next 16 convention). It allows a request through if the `betteroffmarket-access-token` cookie is present; otherwise it redirects to `/login?callbackUrl=...`.
- **Route protection is an allow-list.** Only paths in `config.matcher` are protected, so a new private route must be added there. The redirect that sends logged-in users away from auth routes (`src/lib/authRoutes.ts`) runs only on matched paths. Because the auth routes are not in the matcher, that redirect currently never fires.
- **The token is stored in two places.** `authSlice.setUser` saves it in Redux, which redux-persist writes to localStorage, and also writes the cookie. `logout` clears both. The cookie is what server-side code reads: `proxy.ts` and `getServerToken()`.
- **Token refresh** (`src/lib/auth/session.ts`). The refresh token is an httpOnly cookie on the API's domain, so only the browser can refresh; the Next server can't see that cookie.
  - `baseApi` (`credentials: "include"`): on a 401 from a request that carried a token (not an auth route), it calls `refreshSession` once and retries. Only one refresh runs at a time.
  - `proxy.ts`: an expired cookie token redirects to `/refresh-session?callbackUrl=...` (that page must stay out of the matcher), which refreshes in the browser.
  - `SessionRefresher` refreshes shortly before the JWT `exp`. `SocketProvider` reconnects with the new token.
  - A failed refresh calls `endSession`: logout, flush redux-persist, then a hard redirect to `/login?sessionExpired=1`.
- **Multi-step auth flows** (sign-up OTP, forgot password, reset password) store temporary tokens in sessionStorage under the keys `token`, `signUpToken`, `forgotPasswordToken` and `resetPasswordToken`. `baseApi` sends whichever one is set as a `token` header.

### Data fetching: two paths that share cache tags
1. **Server components use `apiGet<T>()`** from `src/lib/api/fetcher.ts`. It reads the auth token from the cookie (pass `withAuth: false` for public data) and tags the fetch with Next cache tags. It **returns `null` on any failure and never throws**, so callers must handle `null`.
2. **Client components use RTK Query.** There is one `baseApi`, and each domain file in `src/redux/api/` adds its endpoints with `baseApi.injectEndpoints`. Cache invalidation uses the tag strings in `src/redux/tagTypes.ts`. A new tag must be added to both `tagTypes` and `tagTypesList`.

The same `tagTypes` strings double as Next.js cache tags (`tagTypes.property`, `property-${id}`). RTK Query invalidation does not refresh server-rendered pages. After a client mutation that changes property data shown on server-rendered pages, also call the server action `revalidateProperties(propertyId?)` from `src/lib/actions/revalidate.ts`. It calls `updateTag` and `revalidatePath`. Status can also change where that call can't run (the admin dashboard, the mobile app, the API), so both the seller's listing page `/user/my-listings/[property-id]` (it shows the status buttons) and the public `/properties-list/[property-id]` are `force-dynamic`, and the public page fetches with `apiGet(..., { cache: "no-store" })`. Price and status must be live for every buyer the moment a seller changes them. A static/ISR listing page (`revalidate` + `generateStaticParams`) was kept by the browser's router cache for minutes and showed the old price until a hard refresh, so don't add either back.

RTK Query is set to refetch on mount, on tab focus and on reconnect (`baseApi`), because listings change in other users' sessions. A `logout` also resets the whole RTK Query cache (listener in `store.ts`), so the next user on the same tab never sees the previous user's cached data.

**List pages driven by the URL** (Browse List filters, sort, pagination) change it with `useUpdateSearchParams`. Call it from the event handler, never inside a `setState(prev => ...)` updater: React may run the updater while rendering, and about 15% of filter clicks then changed the URL but kept the old list and count. The hook also re-renders every 500 ms while a navigation is pending, because Next 16.2.9 sometimes doesn't show a finished one until something re-renders; keep that unless a Next upgrade is shown to fix it. Browse List's count and page numbers come from the API's `meta.total`, and a page past the last one redirects to a lower page.

Key lists of records by `_id`, never by index. Cards contain client components with state (`ImageWithFallback`, `FavoriteIcon`), and an index key carries that state over to a different property when a filter, sort or page changes the list.

Response types are `IApiResponse<T>` (`{ data, meta }`, for paginated lists) and `IApiSingleDataResponse<T>`, both in `src/types/api-response.ts`. To show an API error in a toast (sonner), use `errorModification(error)` from `src/lib/errors/`; it pulls the backend's error message out of the response. For react-hook-form or zod errors, use `zodFormErrorModification`.

### Client state and providers
- **Redux store** (`src/redux/store.ts`):
  - `baseApi`: the RTK Query cache.
  - `auth`: persisted to localStorage.
  - `offerDraft`: persisted, except `supportingDocuments`, which is excluded because `File` objects can't be serialized. This slice carries offer form values from `/submit-offer` to `/review-offer`.
- Use `useAppDispatch` and `useAppSelector` from `src/redux/hooks.ts`.
- **Provider order** in `src/lib/provider/Provider.tsx`: Redux → PersistGate → `FirebaseProvider` → `SocketProvider` → `TooltipProvider`.
  - `FirebaseProvider` registers `public/firebase-messaging-sw.js` for push notifications. While the app is open, it turns incoming messages into toasts and invalidates the `Notifications` tag. When a user is logged in, it saves the device's FCM push token to their profile.
  - `SocketProvider` (`src/context/SocketContextApi.tsx`) opens a socket.io connection only when an auth token exists. Components access it with `useSocket()`.

### Website visit counts
`PageViewTracker` (`src/lib/analytics/`, mounted in the root layout) sends `POST /page-views` `{ page }` each time a page is opened; the admin dashboard's Analytics tab shows the counts. Query-string changes (filters, paging) don't count. It sends a page key, never the URL, because some paths hold private tokens. The backend accepts only the keys in `PageKey`, so add a new key there first; unlisted pages count as `other`. A localhost site pointed at the live API isn't counted. This is separate from a listing's own `totalViews` (`/properties/increase-views/:id`).

### Offers and messaging
- **Contracts and e-signing are disabled for now (attorney advice). Old code is commented out, not deleted**, and marked `OLD FLOW (contracts / e-signing)`. New code is marked `NEW FLOW`. Follow the same convention when touching this flow.
  - `/sign-agreement-contact` and `/agreement/[offerId]` return 404, with the old page kept in comments.
  - Accepting an offer:
    - The seller gets `MarkUnderContractDialog`, opened with `offerId`. It holds the contract details plus a required "how did the buyer first contact you" question and a certification checkbox.
    - On the offer page, the dialog's `prefill` fills buyer name, closing date and title company from the offer; the seller can edit them. A closing date already in the past is left blank, because the field doesn't allow past dates. The dialog is keyed by `history.length`, so a new round refreshes the prefill. My Listings opens it without prefill.
    - The buyer gets `AgreementReachedDialog`.
    - The backend sends the notifications. A seller arriving from one lands on `/user/offers-received/<id>?contractDetails=1`, which auto-opens the dialog.
- **One open offer per listing.** `useOpenOfferOnProperty` (`GET /offers/my-offers?property=<id>`) finds the buyer's pending, countered or accepted offer.
  - The listing's "Submit an offer" button and the `/submit-offer` page both show `ExistingOfferDialog` instead of the form. It offers View my offer, and Withdraw when the API allows it.
- **Withdraw** (`canWithdrawOffer` in `src/utils/canWithdrawOffer.ts`): the offer is pending or countered, and the party made the latest move.
  - The buyer withdraws on My Offers; the seller withdraws their counter on Offers Received (`offered-card.tsx`). Both offer detail pages also show Withdraw in their action bar (the container passes `onWithdraw` only when allowed).
  - Withdrawing sets the whole offer to `withdrawn`, and the API notifies the other party. The API allows `pending` and `countered`.
  - The API also rejects a second open offer on submit.
- **Offer detail pages** (seller `/user/offers-received/[offer-id]`, buyer `/review-sent-offer`):
  - The top row has one clickable card per negotiation round, built by `getOfferRounds` (from `history`; the latest round uses `currentTerms`). The latest round is selected by default.
  - The details below show the selected round. Each term that changed from the round before shows the old value struck through.
  - Both pages render the terms with the shared `OfferTermsSections`. `SummaryField` and `ContingencyItem` take an optional `previousValue`.
- **Counter-offer editor** (`/send-counter-offer`):
  - Each section's read-only view must show every field its edit form has; the client checks this.
  - A section in edit mode has a "Done" button, which keeps the edits, and a "Discard changes" link, which restores the values from before that edit. The section's snapshot is cleared when the edit ends. It used to be a red "✕ Cancel", which looks like close but silently reverted the price.
  - `EditableCurrencyField` stores a number (or "" while empty), not the typed text.
  - Every field in edit mode shows "Original: <value being countered>" below it (`OriginalHint`). The `Editable*Field` components take `originalValue`; pass it for every new field.
  - Notes (`NoteEditable`): the other party's note is read-only, and the counter-offering party writes their own in an always-open box below it. When the seller counters, they read the "Note to Seller" and write a "Note to Buyer"; when the buyer counters, the reverse.
- **Listing address on a message:** build every buyer→seller **Message Seller** link with `messageHref(userId, { _id, address })` from `src/utils/messageLink.ts`. That covers the listing page, the buyer's offer page and the negotiation story. The `?property=&address=` params make the next message carry `propertyInfo`; the params are cleared after that send, so later messages in the thread stay plain. `PropertyReference` shows the address only, as a subtle line with a pin icon, at the top of the bubble.
- **Chat runs over socket.io, not REST.**
  - Read request replies from the emit's ack callback, using `socket.timeout(...)`, and show a retry state on timeout; see `message/_components/chatSocket.ts`.
  - The backend sends pushed events such as `chat_list` and `message` to one stored socket per user, so they can miss a tab. Don't rely on them alone for request/response.
  - Sending: the message shows at once with a `tmp_` id. The `send_message` ack returns the saved message, which replaces exactly that entry; on timeout or error the bubble shows "Not sent. Retry". The `new-message::<chatId>` echo is matched by `_id` or by content (`addIncoming`), never by order. Order matching let one message's echo overwrite another's bubble, and the echo never arrives for a new chat's first message.

### Forms and styling
- **Forms** use react-hook-form with zod v4 schemas (in `src/lib/validations/`) and shadcn `Form` components.
  - The property listing form is split into section components under `user/my-listings/property-listing/_components/sections`, with field rules in `config/property-type.config.ts`.
  - The counter-offer editor tracks which sections the user has changed with the `useEditableSections` hook.
  - Money and day fields in the offer forms accept whole numbers only. They use `type="text" inputMode="numeric"` with `blockNonDigitKeys` and `toWholeNumberText` from `src/utils/wholeNumberInput.ts`; submit-offer's `CurrencyFormField` has its own copy of the same logic.
  - **Price drops** (`src/utils/priceDrop.ts`): a listing shows as reduced (card badge, struck-through price, listing page, home "Price Drops") only when `oldListingPrice` is saved above `listingPrice`. The seller changes the price in two places, the dashboard "Update Price" dialog and the full Edit Listing form, and both must send `priceChangeFields(previous, next)`; the Edit Listing form once didn't, so drops made there were never recorded. Show a drop with `getPriceDrop`, never `oldListingPrice &&` (a later raise must hide it).
  - **Subscribe form** (`components/modules/home/get_in_touch`, also on the "Manage preferences" page): an optional "Text" phone for text alerts. `src/utils/usPhone.ts` shows "(513) 555-1234" while typing and the API gets E.164 ("+15135551234"); the subscribe form sends `phone` only when entered, the manage page only when changed (`null` removes it). The consent wording next to the box ("Msg & data rates may apply. Reply STOP…") is required by US carriers to approve the SMS sender (A2P 10DLC); don't remove or shorten it. The backend sends the texts.
  - Agent commission is free text: a dollar amount or a percentage. The schema accepts "$5,000", "5,000" or "3 %" and stores "5000" or "3%" (`normalizeCommission`). Display it with `formatCommission` from `src/utils/formatCommission.ts` ("$5,000" / "3%").
- **Tailwind v4 is configured in CSS**; there is no `tailwind.config`. Brand colors (`primary-color`, `primary-gray` and others) are defined in `@theme` in `src/app/globals.css`.
- shadcn uses the `radix-nova` style, and class names are merged with `cn` from `@/lib/utils`.
- The path alias `@/*` maps to `src/*`.
