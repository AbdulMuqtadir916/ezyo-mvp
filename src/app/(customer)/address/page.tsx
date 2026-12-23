import type { Metadata } from "next";
import { TopBar } from "@/components/top-bar";
import { Addresses } from "./addresses";

export const metadata: Metadata = { title: "Deliver to" };

export default function AddressPage() {
  return (
    <>
      <TopBar title="Deliver to" backHref="/" />
      <main className="flex flex-1 flex-col">
        <Addresses />
      </main>
    </>
  );
}
