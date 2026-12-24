import type { Metadata } from "next";
import { TopBar } from "@/components/top-bar";
import { Addresses } from "./addresses";

export const metadata: Metadata = { title: "Deliver to" };

export default function AddressPage() {
  return (
    <>
      <TopBar isNarrow title="Deliver to" backHref="/" />
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col">
        <Addresses />
      </main>
    </>
  );
}
