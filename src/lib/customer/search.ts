import { getSupabase } from "@/lib/supabase/client";
import { loadProducts } from "./browse";
import type { NearbyShop } from "./nearby-shops";
import { isOfKind, type ShopKind } from "./shop-kinds";
import { findSimilar } from "./similar";

const MOST_RESULTS = 200;
/** Similar things are less likely to be the right ones. */
const MOST_SIMILAR = 50;
/** The API does not give more at once. */
const MOST_ROWS = 1000;
/** People try a search several times, and then open a shop with it. */
const KEEP_NAMES_MS = 60 * 1000;

/** What a search can find: a shop, or a category or product that it has. */
type Named = {
  shopId: string;
  /** Only a product has one. */
  productId?: string;
  name: string;
  /** Its brand, or the kind of shop. */
  brand: string;
  /** The brand, and the categories it is in. */
  more: string;
};

/** Products of a shop, at any depth, that fit a search. When none does, similar ones. */
export async function searchProducts(shopId: string, text: string) {
  const products = (await loadNames(shopId)).filter((one) => one.productId);
  const { found, onlySimilar } = find(text, products);
  const ids = found
    .slice(0, onlySimilar ? MOST_SIMILAR : MOST_RESULTS)
    .flatMap(({ productId }) => productId ?? []);
  return { products: await loadProducts(shopId, ids), onlySimilar };
}

/**
 * The shops with a name or a kind that fits a search, and those that sell something that
 * fits, each with that thing. When there are none, those where it is similar.
 */
export async function searchShops(shops: NearbyShop[], text: string) {
  const names = await Promise.all(shops.map(({ id }) => loadNames(id)));
  const { found, onlySimilar } = find(text, [
    ...shops.map(({ id, name, category }) => ({
      shopId: id,
      name,
      brand: category,
      more: category,
      isShop: true,
    })),
    ...names.flat().map((one) => ({ ...one, isShop: false })),
  ]);
  const fitting = new Map<string, string | undefined>();
  for (const { shopId, name, isShop } of found) {
    if (!fitting.get(shopId)) fitting.set(shopId, isShop ? undefined : name);
  }
  return { found: fitting, onlySimilar };
}

/** Which of these shops sell something in a category of this kind. */
export async function findShopsWith(
  shopIds: string[],
  kind: Pick<ShopKind, "name" | "find_words">,
) {
  const names = await Promise.all(shopIds.map((id) => loadNames(id)));
  return new Set(
    names
      .flat()
      .filter(({ productId, name }) => !productId && isOfKind(name, kind))
      .map(({ shopId }) => shopId),
  );
}

/**
 * What has every typed word in its name, its brand or a category it is in, or else what is
 * similar. First what has every word in its own name.
 */
function find<T extends Named>(text: string, all: T[]) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean);
  // Nearly every category has a single letter in its name. Beside a longer word it counts,
  // like the "&" in "Fruits & Vegetables".
  const hasLongWord = words.some((word) => word.length > 1);
  const fits = (...texts: string[]) => {
    const about = texts.join("\n").toLowerCase();
    return words.every((word) => about.includes(word));
  };

  const found = all.filter(({ name, brand, more }) =>
    fits(name, hasLongWord ? more : brand),
  );
  if (found.length === 0) {
    return { found: findSimilar(text, all), onlySimilar: true };
  }
  const named = found.filter(({ name }) => fits(name));
  const others = found.filter(({ name }) => !fits(name));
  return { found: [...named, ...others], onlySimilar: false };
}

const known = new Map<string, { until: number; names: Promise<Named[]> }>();

/**
 * Everything a shop sells, and the categories with something in them, sorted by name. The
 * search looks here and not in the database: there it would check every item of every shop
 * again at each word, and be stopped when that takes too long.
 */
function loadNames(shopId: string): Promise<Named[]> {
  const before = known.get(shopId);
  if (before && Date.now() < before.until) return before.names;

  const names = loadNodes(shopId).then((nodes) => toNames(shopId, nodes));
  known.set(shopId, { until: Date.now() + KEEP_NAMES_MS, names });
  names.catch(() => known.delete(shopId));
  return names;
}

type Node = {
  id: string;
  parent_id: string | null;
  name: string;
  node_type: "category" | "product";
  is_hidden: boolean;
  /** Only for a product with a brand. */
  product_details: { brand: string } | null;
};

async function loadNodes(shopId: string) {
  const nodes: Node[] = [];
  let page: Node[];
  do {
    const request = getSupabase()
      .from("catalog_node")
      .select(
        "id, parent_id, name, node_type, is_hidden, product_details(brand)",
      )
      .eq("shop_id", shopId)
      .not("product_details.brand", "is", null)
      .order("id")
      .limit(MOST_ROWS);
    const last = nodes.at(-1);
    const { data } = await (
      last ? request.gt("id", last.id) : request
    ).throwOnError();
    page = data as unknown as Node[];
    nodes.push(...page);
  } while (page.length === MOST_ROWS);
  return nodes;
}

function toNames(shopId: string, nodes: Node[]): Named[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  /** The categories that this is in, from the top down. */
  const pathTo = ({ parent_id }: Node): Node[] => {
    const parent = parent_id && byId.get(parent_id);
    return parent ? [...pathTo(parent), parent] : [];
  };

  const products = nodes
    .filter(({ node_type }) => node_type === "product")
    .map((node) => ({ node, path: pathTo(node) }))
    // The database hides these from customers, but not from the shop's own staff.
    .filter(({ node, path }) => ![node, ...path].some((one) => one.is_hidden));
  const categories = [...new Set(products.flatMap(({ path }) => path))].map(
    (node) => ({ node, path: pathTo(node) }),
  );

  return [...categories, ...products]
    .map(({ node, path }) => {
      const brand = node.product_details?.brand ?? "";
      return {
        shopId,
        productId: node.node_type === "product" ? node.id : undefined,
        name: node.name,
        brand,
        more: [brand, ...path.map(({ name }) => name)].join(" "),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}
