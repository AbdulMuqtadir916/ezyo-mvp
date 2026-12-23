import type { Metadata } from "next";
import { ShopHome } from "./shop-home";

export const metadata: Metadata = { title: "My shop" };

export default function ShopPage() {
  return <ShopHome />;
}
