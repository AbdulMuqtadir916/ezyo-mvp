import { expect, test, vi } from "vitest";
import { saveSettings } from "./delivery-settings";
import { deleteUnusedPhotos, type Photo } from "./photos";

vi.mock("./photos", () => ({
  savedPhoto: (path: string) => ({ id: path, preview: path, path }),
  uploadPhoto: async (shopId: string, photo: Photo, folder: string) =>
    "path" in photo ? photo.path : `${shopId}/${folder}${photo.id}.jpg`,
  deleteUnusedPhotos: vi.fn(),
}));
vi.mock("@/lib/supabase/client", () => {
  const query = {
    from: () => query,
    update: () => query,
    eq: () => query,
    select: () => query,
    single: () => query,
    throwOnError: async () => ({ data: { id: "shop" } }),
  };
  return { getSupabase: () => query };
});

const picked = (id: string): Photo => ({
  id,
  preview: "",
  small: Promise.resolve(new Blob()),
});
const settings = {} as Parameters<typeof saveSettings>[1];

test("a QR code that is replaced in the same visit is deleted", async () => {
  const first = await saveSettings("shop", settings, picked("one"), null);
  expect(deleteUnusedPhotos).not.toHaveBeenCalled();

  const second = await saveSettings("shop", settings, picked("two"), first);
  expect(deleteUnusedPhotos).toHaveBeenLastCalledWith(["shop/upi/one.jpg"]);

  expect(await saveSettings("shop", settings, null, second)).toBeNull();
  expect(deleteUnusedPhotos).toHaveBeenLastCalledWith(["shop/upi/two.jpg"]);
});

test("a QR code that stays is not deleted", async () => {
  vi.mocked(deleteUnusedPhotos).mockClear();
  const photo = picked("one");
  const saved = await saveSettings("shop", settings, photo, null);
  await saveSettings("shop", settings, photo, saved);
  expect(deleteUnusedPhotos).not.toHaveBeenCalled();
});
