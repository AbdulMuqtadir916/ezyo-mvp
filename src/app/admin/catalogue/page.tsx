import type { Metadata } from "next";
import { ShopCategories } from "./categories";

export const metadata: Metadata = { title: "Shop categories" };

export default function ShopCategoriesPage() {
  return <ShopCategories />;
}
