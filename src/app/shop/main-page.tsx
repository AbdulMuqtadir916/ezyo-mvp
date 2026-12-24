import type { ReactNode } from "react";
import { ShoppingSwitch } from "@/components/shopping-switch";
import { TopBar } from "@/components/top-bar";

type MainPageProps = { title: string; backHref?: string; children: ReactNode };

/** The first screen of the shop. Its navy top is like Home's: the switch goes between them. */
export function MainPage({ title, backHref, children }: MainPageProps) {
  return (
    <>
      {/* "contents" lets the bar stay at the top while the whole page scrolls. */}
      <div className="theme-navy contents">
        <TopBar title={title} backHref={backHref} />
        <div className="-mt-px bg-app pt-1 pb-7">
          <div className="mx-auto max-w-6xl">
            <div className="md:max-w-md">
              <ShoppingSwitch current="/shop" />
            </div>
          </div>
        </div>
      </div>
      <main className="relative -mt-7 flex flex-1 flex-col rounded-t-2xl bg-app-alt pt-3">
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col">
          {children}
        </div>
      </main>
    </>
  );
}
