import { getSupabase } from "@/lib/supabase/client";

const LONGEST_SIDE = 1000;

const bucket = () => getSupabase().storage.from("catalogue-images");

/** The web address of a saved photo: an item only keeps the path. */
export function photoUrl(path: string): string {
  return bucket().getPublicUrl(path).data.publicUrl;
}

export type Photo = {
  id: string;
  /** For showing it on this phone. */
  preview: string;
  /** For the upload. Fails when the file turns out not to be a photo. */
  small: Promise<Blob>;
};

/** Starts making the photo smaller, without keeping anyone waiting. */
export function toPhoto(file: File): Photo {
  return {
    id: crypto.randomUUID(),
    preview: URL.createObjectURL(file),
    small: makeSmaller(file),
  };
}

/** The storage takes 2 MB at most, and customers use mobile data. */
async function makeSmaller(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot draw a photo");
  // JPEG, because Safari cannot write WebP. JPEG would turn see-through parts black.
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise<Blob | null>((done) =>
    canvas.toBlob(done, "image/jpeg", 0.8),
  );
  if (!blob) throw new Error("This browser cannot save a photo");
  return blob;
}

// Trying again after a failed save does not upload the same photo twice.
const uploaded = new WeakMap<Photo, string>();

/** Uploads a photo and returns its path, which the item keeps. */
export async function uploadPhoto(
  shopId: string,
  photo: Photo,
): Promise<string> {
  const known = uploaded.get(photo);
  if (known) return known;

  const path = `${shopId}/${photo.id}.jpg`;
  const { error } = await bucket().upload(path, await photo.small, {
    contentType: "image/jpeg",
    cacheControl: "31536000",
  });
  // 409: it did arrive earlier, only the answer got lost.
  if (error && !("statusCode" in error && error.statusCode === "409")) {
    throw error;
  }

  uploaded.set(photo, path);
  return path;
}
