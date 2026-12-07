/* eslint-disable @typescript-eslint/no-explicit-any */
// Google Drive photo import for the listing form.
//
// The seller signs in with Google in a popup, picks photos in Google's own
// Picker, and we download the picked files with the Drive API so they go
// through the normal upload like any photo from the computer.
//
// Scope is drive.file: the site can read only the files the seller picks,
// never the rest of their Drive (and the scope needs no Google review).
import { envConfig } from "@/config";

const GSI_SRC = "https://accounts.google.com/gsi/client";
const GAPI_SRC = "https://apis.google.com/js/api.js";
const SCOPE = "https://www.googleapis.com/auth/drive.file";

const clientId = envConfig.googleClientId;
const apiKey = envConfig.googlePickerApiKey;
const appId = envConfig.googleProjectNumber;

export const isDrivePickerConfigured = Boolean(clientId && apiKey && appId);

declare global {
  interface Window {
    google?: any;
    gapi?: any;
  }
}

const scriptPromises = new Map<string, Promise<void>>();

function loadScript(src: string): Promise<void> {
  const cached = scriptPromises.get(src);
  if (cached) return cached;
  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromises.delete(src);
      reject(new Error("Couldn't load Google Drive. Check your connection."));
    };
    document.head.appendChild(script);
  });
  scriptPromises.set(src, promise);
  return promise;
}

let pickerLoaded: Promise<void> | null = null;

/** Load Google's scripts ahead of the click, so the sign-in popup opens
 *  straight from the click and the browser doesn't block it. */
export function preloadDrivePicker(): Promise<void> {
  if (!isDrivePickerConfigured) return Promise.resolve();
  if (!pickerLoaded) {
    pickerLoaded = Promise.all([
      loadScript(GSI_SRC),
      loadScript(GAPI_SRC).then(
        () =>
          new Promise<void>((resolve) => window.gapi.load("picker", resolve)),
      ),
    ]).then(() => undefined);
    pickerLoaded.catch(() => {
      pickerLoaded = null;
    });
  }
  return pickerLoaded;
}

let cachedToken: { value: string; expiresAt: number } | null = null;

function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return Promise.resolve(cachedToken.value);
  }
  return new Promise((resolve, reject) => {
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      callback: (response: any) => {
        if (response.error || !response.access_token) {
          reject(new Error("Google sign-in was not completed."));
          return;
        }
        cachedToken = {
          value: response.access_token,
          // Refresh a minute early.
          expiresAt: Date.now() + (Number(response.expires_in) - 60) * 1000,
        };
        resolve(response.access_token);
      },
      error_callback: () => reject(new Error("Google sign-in was closed.")),
    });
    client.requestAccessToken({ prompt: "" });
  });
}

export interface DrivePhoto {
  id: string;
  name: string;
  mimeType: string;
}

function showPicker(
  token: string,
  maxItems: number,
  onOpen?: () => void,
): Promise<DrivePhoto[]> {
  const { picker } = window.google;
  return new Promise((resolve) => {
    // One tab per place photos can live. A DocsView with setEnableDrives(true)
    // shows ONLY shared drives (Workspace team drives), so it must not be the
    // only view, or photos in the seller's own My Drive never show.
    const allPhotos = new picker.DocsView(picker.ViewId.DOCS_IMAGES)
      .setLabel("All photos")
      .setMode(picker.DocsViewMode.GRID);
    const myDrive = new picker.DocsView(picker.ViewId.DOCS_IMAGES)
      .setLabel("My Drive")
      .setIncludeFolders(true)
      .setSelectFolderEnabled(false)
      .setParent("root")
      .setMode(picker.DocsViewMode.GRID);
    const sharedWithMe = new picker.DocsView(picker.ViewId.DOCS_IMAGES)
      .setLabel("Shared with me")
      .setOwnedByMe(false)
      .setMode(picker.DocsViewMode.GRID);
    const sharedDrives = new picker.DocsView(picker.ViewId.DOCS_IMAGES)
      .setLabel("Shared drives")
      .setEnableDrives(true)
      .setIncludeFolders(true)
      .setSelectFolderEnabled(false)
      .setMode(picker.DocsViewMode.GRID);

    const builder = new picker.PickerBuilder()
      .setAppId(appId)
      .setOAuthToken(token)
      .setDeveloperKey(apiKey)
      .setTitle("Select property photos")
      .addView(allPhotos)
      .addView(myDrive)
      .addView(sharedWithMe)
      .addView(sharedDrives)
      .enableFeature(picker.Feature.MULTISELECT_ENABLED)
      .enableFeature(picker.Feature.SUPPORT_DRIVES)
      .setMaxItems(maxItems)
      .setCallback((data: any) => {
        const action = data[picker.Response.ACTION];
        if (action === picker.Action.LOADED) {
          onOpen?.();
        } else if (action === picker.Action.PICKED) {
          const docs: any[] = data[picker.Response.DOCUMENTS] ?? [];
          resolve(
            docs.map((doc) => ({
              id: doc[picker.Document.ID],
              name: doc[picker.Document.NAME],
              mimeType: doc[picker.Document.MIME_TYPE],
            })),
          );
        } else if (action === picker.Action.CANCEL) {
          resolve([]);
        }
      });

    builder.build().setVisible(true);
  });
}

/** Sign in (if needed) and let the seller pick up to `maxItems` photos. */
export async function pickDrivePhotos(
  maxItems: number,
  onOpen?: () => void,
): Promise<{
  token: string;
  photos: DrivePhoto[];
}> {
  await preloadDrivePicker();
  const token = await getAccessToken();
  const photos = await showPicker(token, maxItems, onOpen);
  return { token, photos };
}

/** Download one picked photo as a File for the normal upload. */
export async function downloadDrivePhoto(
  photo: DrivePhoto,
  token: string,
): Promise<File> {
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(photo.id)}?alt=media&supportsAllDrives=true`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (res.status === 401) cachedToken = null;
  if (!res.ok) throw new Error(`Couldn't download ${photo.name}.`);
  const blob = await res.blob();
  return new File([blob], photo.name, {
    type: photo.mimeType || blob.type,
    lastModified: Date.now(),
  });
}

// iPhone photos are often HEIC. Browsers can't show HEIC, so a HEIC photo
// would upload as a broken image.
export function isHeic(photo: { name: string; mimeType: string }) {
  return (
    /image\/hei[cf]/i.test(photo.mimeType) || /\.hei[cf]$/i.test(photo.name)
  );
}
