"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  downloadDrivePhoto,
  isDrivePickerConfigured,
  isHeic,
  pickDrivePhotos,
  preloadDrivePicker,
} from "@/lib/google/drivePicker";

function GoogleDriveLogo() {
  return (
    <svg viewBox="0 0 87.3 78" className="size-5" aria-hidden>
      <path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da" />
      <path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z" fill="#00ac47" />
      <path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z" fill="#ea4335" />
      <path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d" />
      <path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc" />
      <path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00" />
    </svg>
  );
}

// Downloads a few photos at a time instead of all at once.
async function downloadAll<T, R>(
  items: T[],
  worker: (item: T) => Promise<R>,
  onProgress: (done: number) => void,
  concurrency = 4,
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;
  let done = 0;
  const run = async () => {
    while (next < items.length) {
      const i = next++;
      try {
        results[i] = { status: "fulfilled", value: await worker(items[i]) };
      } catch (reason) {
        results[i] = { status: "rejected", reason };
      }
      onProgress(++done);
    }
  };
  await Promise.all(Array.from({ length: concurrency }, run));
  return results;
}

export function GoogleDriveImportButton({
  room,
  onFiles,
}: {
  /** How many more photos the listing can take. */
  room: number;
  onFiles: (files: File[]) => void;
}) {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    preloadDrivePicker().catch(() => {});
  }, []);

  if (!isDrivePickerConfigured) return null;

  const handleClick = async () => {
    if (room <= 0) {
      toast.error("You've reached the maximum number of photos.");
      return;
    }
    setBusy(true);
    const toastId = toast.loading("Opening Google Drive…");
    try {
      // Hide the "Opening…" toast once the picker is on screen; it would
      // otherwise spin behind the picker the whole time the seller browses.
      const { token, photos } = await pickDrivePhotos(room, () =>
        toast.dismiss(toastId),
      );
      if (photos.length === 0) {
        toast.dismiss(toastId);
        return;
      }

      const heic = photos.filter(isHeic);
      const usable = photos.filter((p) => !isHeic(p));

      toast.loading(`Importing 0 of ${usable.length} photos…`, { id: toastId });
      const results = await downloadAll(
        usable,
        (photo) => downloadDrivePhoto(photo, token),
        (done) =>
          toast.loading(`Importing ${done} of ${usable.length} photos…`, {
            id: toastId,
          }),
      );

      const files = results.flatMap((r) =>
        r.status === "fulfilled" ? [r.value] : [],
      );
      const failed = results.length - files.length;
      if (files.length) onFiles(files);

      const problems: string[] = [];
      if (heic.length)
        problems.push(
          `${heic.length} HEIC photo${heic.length > 1 ? "s" : ""} (iPhone format) can't be shown on the website. Save ${heic.length > 1 ? "them" : "it"} as JPG and upload again.`,
        );
      if (failed)
        problems.push(
          `${failed} photo${failed > 1 ? "s" : ""} couldn't be downloaded. Please try again.`,
        );

      if (problems.length) {
        toast.warning(
          files.length
            ? `Added ${files.length} photo${files.length > 1 ? "s" : ""} from Google Drive.`
            : "No photos were added.",
          { id: toastId, description: problems.join(" "), duration: 10000 },
        );
      } else {
        toast.success(
          `Added ${files.length} photo${files.length > 1 ? "s" : ""} from Google Drive.`,
          { id: toastId },
        );
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Google Drive import failed.",
        { id: toastId },
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      onClick={handleClick}
      disabled={busy}
      className="py-5 px-5 gap-2 bg-white"
    >
      {busy ? <Loader2 className="size-5 animate-spin" /> : <GoogleDriveLogo />}
      Import from Google Drive
    </Button>
  );
}
