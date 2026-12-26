import type { Metadata } from "next";
import { WidePage } from "@/components/list-page";
import { Overview } from "./overview";

export const metadata: Metadata = { title: "Admin" };

export default function AdminPage() {
  return (
    <WidePage title="Dashboard">
      <Overview />
    </WidePage>
  );
}
