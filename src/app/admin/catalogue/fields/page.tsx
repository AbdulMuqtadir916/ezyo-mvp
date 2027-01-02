import type { Metadata } from "next";
import { ItemFieldsPage } from "./fields";

export const metadata: Metadata = { title: "Fields" };

export default function FieldsPage() {
  return <ItemFieldsPage />;
}
