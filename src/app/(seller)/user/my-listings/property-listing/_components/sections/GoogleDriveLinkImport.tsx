"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DriveLinkError,
  downloadPublicDrivePhoto,
  findPhotosFromDriveLinks,
} from "@/lib/google/driveLink";
import { GoogleDriveLogo, importDrivePhotos } from "./GoogleDriveImportButton";

// Paste a Google Drive folder or photo link; its photos are added to the
// upload. No Google sign-in: the link must be shared "Anyone with the link".
export function GoogleDriveLinkImport({
  room,
  onFiles,
}: {
  /** How many more photos the listing can take. */
  room: number;
  onFiles: (files: File[]) => void;
}) {
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);

  const handleImport = async () => {
    if (!link.trim()) {
      toast.error("Paste a Google Drive folder or photo link first.");
      return;
    }
    if (room <= 0) {
      toast.error("You've reached the maximum number of photos.");
      return;
    }
    setBusy(true);
    const toastId = toast.loading("Finding photos in Google Drive…");
    try {
      const { photos, hasMore, skippedNonPhotos } =
        await findPhotosFromDriveLinks(link, room);
      if (!photos.length) {
        toast.error("No photos found at that link.", {
          id: toastId,
          description:
            "Make sure the folder holds the photos (JPG or PNG) and is shared as “Anyone with the link”.",
          duration: 10000,
        });
        return;
      }
      const notes: string[] = [];
      if (hasMore)
        notes.push(
          `The link has more photos than this listing has room for; only the first ${photos.length} were added.`,
        );
      if (skippedNonPhotos)
        notes.push(
          `${skippedNonPhotos} link${skippedNonPhotos > 1 ? "s weren't photos" : " wasn't a photo"} and ${skippedNonPhotos > 1 ? "were" : "was"} skipped.`,
        );
      const added = await importDrivePhotos({
        photos,
        download: downloadPublicDrivePhoto,
        onFiles,
        toastId,
        notes,
      });
      if (added) setLink("");
    } catch (error) {
      toast.error(
        error instanceof DriveLinkError
          ? error.message
          : "Google Drive import failed. Please try again.",
        { id: toastId, duration: 10000 },
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-xl">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
            <GoogleDriveLogo />
          </span>
          <Input
            type="url"
            inputMode="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => {
              // Enter would submit the whole listing form.
              if (e.key === "Enter") {
                e.preventDefault();
                if (!busy) handleImport();
              }
            }}
            disabled={busy}
            placeholder="Paste a Google Drive folder or photo link"
            aria-label="Google Drive link"
            className="h-10.5 bg-white pl-10"
          />
        </div>
        <Button
          type="button"
          onClick={handleImport}
          disabled={busy}
          className="h-10.5 px-5 bg-primary-color"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : null}
          {busy ? "Importing…" : "Import Photos"}
        </Button>
      </div>
      <p className="mt-1.5 text-xs text-[#737686]">
        In Google Drive, click Share and set General access to “Anyone with the
        link”, then copy the link and paste it here. All photos in the folder
        are added.
      </p>
    </div>
  );
}
