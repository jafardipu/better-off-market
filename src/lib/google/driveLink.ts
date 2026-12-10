// Import listing photos from a pasted Google Drive link (folder or photo).
//
// No Google sign-in: the link must be shared as "Anyone with the link", and
// the files are read with the Drive API using the site's API key
// (NEXT_PUBLIC_GOOGLE_PICKER_API_KEY). That key needs the Google Drive API
// allowed in its API restrictions, and the Google Cloud project needs the
// Drive API enabled. A link that isn't public answers 404, which we explain.
import { envConfig } from "@/config";
import type { DrivePhoto } from "./drivePicker";

const apiKey = envConfig.googlePickerApiKey;
const API = "https://www.googleapis.com/drive/v3/files";
const FOLDER_MIME = "application/vnd.google-apps.folder";
const MAX_FOLDERS = 25; // subfolders searched per import

export const isDriveLinkImportConfigured = Boolean(apiKey);

export interface PublicDrivePhoto extends DrivePhoto {
  resourceKey?: string;
}

interface DriveRef {
  id: string;
  resourceKey?: string;
  kind: "folder" | "file" | "unknown";
}

/** An error whose message can be shown to the seller as is. */
export class DriveLinkError extends Error {}

const NOT_SHARED =
  "We couldn't open that Google Drive link. In Google Drive, click Share, set General access to “Anyone with the link”, then paste the link again.";

/**
 * Finds the Drive folder and file ids in pasted text (one or more links).
 * Handles drive.google.com/drive/folders/<id>, /file/d/<id>, open?id=<id>
 * and uc?id=<id>, with an optional resourcekey.
 */
export function parseDriveLinks(text: string): {
  refs: DriveRef[];
  unsupported: string[];
} {
  const refs: DriveRef[] = [];
  const unsupported: string[] = [];
  const seen = new Set<string>();
  for (const token of text.split(/[\s,]+/).filter(Boolean)) {
    const resourceKey = token.match(/[?&]resourcekey=([\w-]+)/i)?.[1];
    const folder = token.match(/\/folders\/([\w-]{10,})/)?.[1];
    const file = token.match(/\/file\/d\/([\w-]{10,})/)?.[1];
    const id =
      folder ?? file ?? token.match(/[?&]id=([\w-]{10,})/)?.[1] ?? undefined;
    if (id && /(^|\.)google\.com/.test(safeHost(token))) {
      if (!seen.has(id)) {
        seen.add(id);
        refs.push({
          id,
          resourceKey,
          kind: folder ? "folder" : file ? "file" : "unknown",
        });
      }
    } else if (/^https?:\/\//i.test(token)) {
      unsupported.push(token);
    }
  }
  return { refs, unsupported };
}

function safeHost(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

function resourceKeyHeader(refs: { id: string; resourceKey?: string }[]) {
  const keys = refs
    .filter((r) => r.resourceKey)
    .map((r) => `${r.id}/${r.resourceKey}`);
  return keys.length
    ? { "X-Goog-Drive-Resource-Keys": keys.join(",") }
    : undefined;
}

async function driveFetch(url: string, headers?: Record<string, string>) {
  let res: Response;
  try {
    res = await fetch(url, { headers });
  } catch {
    throw new DriveLinkError(
      "Couldn't reach Google Drive. Check your connection and try again.",
    );
  }
  if (res.ok) return res;
  if (res.status === 404) throw new DriveLinkError(NOT_SHARED);
  // 403 is either the link's owner blocking downloads, a rate limit, or the
  // API key not being allowed to use the Drive API (a setup problem).
  const body = await res.json().catch(() => null);
  // Google puts the useful reason in different places: errors[].reason
  // ("forbidden"), error.status ("PERMISSION_DENIED") or details[].reason
  // ("ACCESS_DENIED", "API_KEY_SERVICE_BLOCKED"…). Check them all.
  const reason = [
    body?.error?.status,
    ...(body?.error?.errors ?? []).map((e: { reason?: string }) => e?.reason),
    ...(body?.error?.details ?? []).map((d: { reason?: string }) => d?.reason),
  ]
    .filter(Boolean)
    .join(" ");
  console.error("Google Drive link import failed", res.status, body);
  if (/accessNotConfigured|SERVICE_DISABLED|ACCESS_DENIED|API_KEY_|keyInvalid|ipRefererBlocked|PERMISSION_DENIED/i.test(reason)) {
    throw new DriveLinkError(
      "Google Drive import isn't available right now. Please download the photos and upload them instead.",
    );
  }
  if (/rateLimit|userRateLimit|quota/i.test(reason)) {
    throw new DriveLinkError(
      "Google Drive is busy right now. Please try again in a minute.",
    );
  }
  throw new DriveLinkError(NOT_SHARED);
}

const isImage = (mimeType?: string) => /^image\//.test(mimeType ?? "");

async function getMeta(ref: DriveRef) {
  const params = new URLSearchParams({
    key: apiKey ?? "",
    fields: "id,name,mimeType,resourceKey",
    supportsAllDrives: "true",
  });
  const res = await driveFetch(
    `${API}/${encodeURIComponent(ref.id)}?${params}`,
    resourceKeyHeader([ref]),
  );
  return (await res.json()) as {
    id: string;
    name: string;
    mimeType: string;
    resourceKey?: string;
  };
}

/** Photos in a folder and its subfolders, in Drive's natural name order. */
async function listFolder(
  folder: DriveRef,
  max: number,
): Promise<PublicDrivePhoto[]> {
  const photos: PublicDrivePhoto[] = [];
  const queue: DriveRef[] = [folder];
  let searched = 0;
  while (queue.length && photos.length < max && searched < MAX_FOLDERS) {
    const current = queue.shift()!;
    searched++;
    let pageToken: string | undefined;
    do {
      const params = new URLSearchParams({
        key: apiKey ?? "",
        q: `'${current.id}' in parents and trashed = false`,
        fields: "nextPageToken,files(id,name,mimeType,resourceKey)",
        orderBy: "folder,name_natural",
        pageSize: "1000",
        supportsAllDrives: "true",
        includeItemsFromAllDrives: "true",
      });
      if (pageToken) params.set("pageToken", pageToken);
      const res = await driveFetch(
        `${API}?${params}`,
        resourceKeyHeader([current]),
      );
      const page = (await res.json()) as {
        nextPageToken?: string;
        files?: {
          id: string;
          name: string;
          mimeType: string;
          resourceKey?: string;
        }[];
      };
      for (const f of page.files ?? []) {
        if (f.mimeType === FOLDER_MIME) {
          queue.push({ id: f.id, resourceKey: f.resourceKey, kind: "folder" });
        } else if (isImage(f.mimeType) && photos.length < max) {
          photos.push(f);
        }
      }
      pageToken = page.nextPageToken;
    } while (pageToken && photos.length < max);
  }
  return photos;
}

/**
 * The photos behind the pasted link(s), up to `max`. `hasMore` says the links
 * held more photos than that, so the caller can tell the seller.
 */
export async function findPhotosFromDriveLinks(
  text: string,
  max: number,
): Promise<{
  photos: PublicDrivePhoto[];
  hasMore: boolean;
  skippedNonPhotos: number;
}> {
  const { refs, unsupported } = parseDriveLinks(text);
  if (!refs.length) {
    throw new DriveLinkError(
      unsupported.some((u) => /photos\.(app\.goo\.gl|google\.com)/i.test(u))
        ? "Google Photos links can't be imported. Put the photos in a Google Drive folder and paste that folder's link."
        : "That doesn't look like a Google Drive link. Paste a link to a Drive folder or photo (it starts with https://drive.google.com/).",
    );
  }

  // Look for one more than fits, to know whether some were left out.
  const limit = max + 1;
  const photos: PublicDrivePhoto[] = [];
  let skippedNonPhotos = 0;
  for (const ref of refs) {
    if (photos.length >= limit) break;
    if (ref.kind === "folder") {
      photos.push(...(await listFolder(ref, limit - photos.length)));
      continue;
    }
    const meta = await getMeta(ref);
    const resourceKey = meta.resourceKey ?? ref.resourceKey;
    if (meta.mimeType === FOLDER_MIME) {
      photos.push(
        ...(await listFolder(
          { id: meta.id, resourceKey, kind: "folder" },
          limit - photos.length,
        )),
      );
    } else if (isImage(meta.mimeType)) {
      photos.push({ ...meta, resourceKey });
    } else {
      skippedNonPhotos++;
    }
  }
  return {
    photos: photos.slice(0, max),
    hasMore: photos.length > max,
    skippedNonPhotos,
  };
}

/** Download one photo from a public link as a File for the normal upload. */
export async function downloadPublicDrivePhoto(
  photo: PublicDrivePhoto,
): Promise<File> {
  const params = new URLSearchParams({
    key: apiKey ?? "",
    alt: "media",
    supportsAllDrives: "true",
  });
  const res = await driveFetch(
    `${API}/${encodeURIComponent(photo.id)}?${params}`,
    resourceKeyHeader([photo]),
  );
  const blob = await res.blob();
  return new File([blob], photo.name, {
    type: photo.mimeType || blob.type,
    lastModified: Date.now(),
  });
}
