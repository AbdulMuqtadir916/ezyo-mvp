import * as Sentry from "@sentry/nextjs";
import { getSupabase } from "@/lib/supabase/client";
import { describeError } from "@/lib/supabase/describe-error";

/** In pixels. A picture that is always small on the screen needs less. */
const LONGEST_SIDE = 1000;

const bucket = () => getSupabase().storage.from("catalogue-images");

/** The web address of a saved photo: an item only keeps the path. */
export function photoUrl(path: string): string {
  return bucket().getPublicUrl(path).data.publicUrl;
}

type PickedPhoto = {
  id: string;
  /** For showing it on this phone. */
  preview: string;
  /** For the upload. Fails when the file turns out not to be a photo. */
  small: Promise<Blob>;
};

type SavedPhoto = { id: string; preview: string; path: string };

/** A photo in a form: just picked on this phone, or saved with an item earlier. */
export type Photo = PickedPhoto | SavedPhoto;

export function savedPhoto(path: string): SavedPhoto {
  return { id: path, preview: photoUrl(path), path };
}

/** Starts making the photo smaller, without keeping anyone waiting. */
export function toPhoto(file: File, longestSide = LONGEST_SIDE): PickedPhoto {
  return {
    id: crypto.randomUUID(),
    preview: URL.createObjectURL(file),
    small: makeSmaller(file, longestSide),
  };
}

/** The storage takes 2 MB at most, and customers use mobile data. */
async function makeSmaller(file: File, longestSide: number): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, longestSide / Math.max(image.width, image.height));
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

/** Uploads a photo, unless it is saved already, and returns its path for the item. */
export async function uploadPhoto(
  /** The id of the shop, or "ezyo" for a picture of Ezyo itself. */
  owner: string,
  photo: Photo,
  /** Inside the folder of the owner, such as "upi/". */
  folder = "",
): Promise<string> {
  if ("path" in photo) return photo.path;
  const known = uploaded.get(photo);
  if (known) return known;

  const path = `${owner}/${folder}${photo.id}.jpg`;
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

/**
 * Deletes the files that no item uses any more, after an item changed or was deleted. A
 * copy of a product shares its photos. Nobody has to wait for this: when it fails, a file
 * stays behind and that is all.
 */
export async function deleteUnusedPhotos(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  try {
    const [items, sizes, categories, lists, waiting] = await Promise.all([
      getSupabase()
        .from("catalog_node")
        .select("image_urls")
        .overlaps("image_urls", paths)
        .throwOnError(),
      getSupabase()
        .from("size_variant")
        .select("image_url")
        .in("image_url", paths)
        .throwOnError(),
      getSupabase()
        .from("shop_category")
        .select("image_url")
        .in("image_url", paths)
        .throwOnError(),
      getSupabase()
        .from("list_node")
        .select("image_urls")
        .overlaps("image_urls", paths)
        .throwOnError(),
      getSupabase()
        .from("waiting_item")
        .select("image_urls")
        .overlaps("image_urls", paths)
        .throwOnError(),
    ]);
    const used = [
      ...[...items.data, ...lists.data, ...waiting.data].flatMap(
        (item) => item.image_urls as string[],
      ),
      ...sizes.data.map((size) => size.image_url as string),
      ...categories.data.map((category) => category.image_url as string),
    ];
    const unused = paths.filter((path) => !used.includes(path));
    if (unused.length === 0) return;
    const { error } = await bucket().remove(unused);
    if (error) throw error;
  } catch (error) {
    if (describeError(error).unexpected) Sentry.captureException(error);
  }
}
