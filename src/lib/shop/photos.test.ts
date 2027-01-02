import { createClient } from "@supabase/supabase-js";
import { beforeEach, expect, it, vi } from "vitest";
import { deleteUnusedPhotos } from "./photos";

const server = {
  items: [] as { image_urls: string[] }[],
  sizes: [] as { image_url: string }[],
  categories: [] as { image_url: string }[],
  down: false,
  deleted: [] as string[],
};
const supabase = createClient("http://supabase.test", "key", {
  accessToken: async () => null,
  global: {
    fetch: async (url, init) => {
      const { pathname } = new URL(String(url));
      if (init?.method === "DELETE") {
        server.deleted.push(...JSON.parse(String(init.body)).prefixes);
        return Response.json([]);
      }
      if (server.down)
        return Response.json({ message: "Down" }, { status: 500 });
      const table = pathname.split("/").at(-1);
      return Response.json(
        table === "size_variant"
          ? server.sizes
          : table === "shop_category"
            ? server.categories
            : server.items,
      );
    },
  },
});
vi.mock("@/lib/supabase/client", () => ({ getSupabase: () => supabase }));

beforeEach(() => {
  Object.assign(server, {
    items: [],
    sizes: [],
    categories: [],
    down: false,
    deleted: [],
  });
});

it("deletes only the photos that nothing uses", async () => {
  server.items = [{ image_urls: ["shop/copy.jpg", "shop/other.jpg"] }];
  server.sizes = [{ image_url: "shop/size.jpg" }];
  server.categories = [{ image_url: "ezyo/bakery.jpg" }];
  await deleteUnusedPhotos([
    ...["shop/copy.jpg", "shop/size.jpg", "ezyo/bakery.jpg"],
    "shop/old.jpg",
  ]);
  expect(server.deleted).toEqual(["shop/old.jpg"]);
});

it("deletes nothing when it can't see what is in use", async () => {
  server.down = true;
  await deleteUnusedPhotos(["shop/copy.jpg"]);
  expect(server.deleted).toEqual([]);
});
