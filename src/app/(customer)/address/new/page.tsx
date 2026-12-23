import type { Metadata } from "next";
import { TopBar } from "@/components/top-bar";
import { NewAddress } from "./new-address";

export const metadata: Metadata = { title: "Add address" };

export default function NewAddressPage() {
  return (
    <>
      <TopBar title="Add address" backHref="/address" />
      <main className="flex flex-1 flex-col">
        <NewAddress />
      </main>
    </>
  );
}
