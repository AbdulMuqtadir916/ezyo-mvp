import { Store } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Logo } from "@/components/logo";
import { ShoppingSwitch } from "@/components/shopping-switch";
import { TopBar } from "@/components/top-bar";

export default function HomePage() {
  return (
    <>
      <TopBar title={<Logo />} />
      <ShoppingSwitch current="/" />
      <main className="flex flex-1 flex-col">
        <EmptyState
          icon={Store}
          title="Shops are coming soon"
          subtitle="Shops near you will show up here."
        />
      </main>
    </>
  );
}
