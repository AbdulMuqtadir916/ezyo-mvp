import { Logo } from "@/components/logo";
import { ShoppingSwitch } from "@/components/shopping-switch";
import { TopBar } from "@/components/top-bar";
import { Home } from "./home";

export default function HomePage() {
  return (
    <>
      <TopBar title={<Logo />} />
      <ShoppingSwitch current="/" />
      <main className="flex flex-1 flex-col">
        <Home />
      </main>
    </>
  );
}
