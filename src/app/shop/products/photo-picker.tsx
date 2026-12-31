"use client";

import { Camera, X } from "lucide-react";
import Image from "next/image";
import { useState, type ChangeEvent } from "react";
import { toPhoto, type Photo } from "@/lib/shop/photos";
import { cn } from "@/lib/utils";

type PhotoPickerProps = {
  label: string;
  max: number;
  photos: Photo[];
  error?: string;
  /** As high as an input, without a visible label. For the rows of sizes. */
  compact?: boolean;
  /** Of the saved photo, in pixels. For pictures that are always shown small. */
  longestSide?: number;
  onAdd: (photos: Photo[]) => void;
  onRemove: (id: string) => void;
};

export function PhotoPicker({
  label,
  max,
  photos,
  error,
  compact = false,
  longestSide,
  onAdd,
  onRemove,
}: PhotoPickerProps) {
  const [unreadable, setUnreadable] = useState(false);
  const free = max - photos.length;
  const size = compact ? "size-13" : "size-18";
  const message = unreadable
    ? "That photo could not be read. Try another one."
    : error;

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? [])
      .slice(0, free)
      .map((file) => toPhoto(file, longestSide));
    // Empty it, so picking the same photo again is a change too.
    event.target.value = "";
    setUnreadable(false);
    onAdd(picked);
    for (const photo of picked) {
      photo.small.catch(() => {
        onRemove(photo.id);
        setUnreadable(true);
      });
    }
  }

  return (
    <fieldset className="min-w-0">
      <legend
        className={compact ? "sr-only" : "mb-2 text-label-md text-fg-secondary"}
      >
        {label}
      </legend>
      <div className="flex flex-wrap gap-3">
        {photos.map((photo, index) => (
          <div key={photo.id} className={cn("relative", size)}>
            <Image
              src={photo.preview}
              alt={`Photo ${index + 1}`}
              fill
              unoptimized
              className="rounded-md object-cover"
            />
            <button
              type="button"
              aria-label={`Remove photo ${index + 1}`}
              onClick={() => onRemove(photo.id)}
              className="group absolute -top-2 -right-2 flex size-11 items-start justify-end outline-none"
            >
              <span className="flex size-6 items-center justify-center rounded-full border border-line-strong bg-surface-solid group-focus-visible:ring-2 group-focus-visible:ring-primary-500/40 group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-app">
                <X aria-hidden className="size-3.5" />
              </span>
            </button>
          </div>
        ))}
        {free > 0 ? (
          <label
            className={cn(
              "relative flex cursor-pointer flex-col items-center justify-center gap-1 rounded-md border-[1.5px] border-dashed border-line-strong bg-surface-1 text-label-sm text-fg-secondary has-focus-visible:border-line-primary has-aria-invalid:border-error",
              size,
            )}
          >
            <Camera aria-hidden className="size-5" />
            <span className={compact ? "sr-only" : undefined}>Add photo</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple={max > 1}
              aria-invalid={error ? true : undefined}
              onChange={pick}
              className="sr-only"
            />
          </label>
        ) : null}
      </div>
      {message ? (
        <p role="alert" className="mt-2 text-label-sm text-error">
          {message}
        </p>
      ) : null}
    </fieldset>
  );
}
