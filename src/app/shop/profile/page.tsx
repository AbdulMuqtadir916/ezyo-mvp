import type { Metadata } from "next";
import { ShopProfile } from "./shop-profile";

export const metadata: Metadata = { title: "Profile" };

export default function ShopProfilePage() {
  return <ShopProfile />;
}
