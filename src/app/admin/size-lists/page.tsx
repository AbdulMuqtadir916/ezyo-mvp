import type { Metadata } from "next";
import { SizeLists } from "./size-lists";

export const metadata: Metadata = { title: "Size lists" };

export default function SizeListsPage() {
  return <SizeLists />;
}
