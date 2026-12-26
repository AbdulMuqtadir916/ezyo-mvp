import type { Metadata } from "next";
import { Manage } from "./manage";

export const metadata: Metadata = { title: "Manage your shop" };

export default function ManagePage() {
  return <Manage />;
}
