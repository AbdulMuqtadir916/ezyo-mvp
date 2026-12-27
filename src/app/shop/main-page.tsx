import type { ReactNode } from "react";
import { TopBar } from "@/components/top-bar";

type MainPageProps = {
  title: string;
  /** Which shop it is. */
  subtitle?: string;
  backHref?: string;
  children: ReactNode;
};

/** The first screen of the shop, with a navy top like Home's. */
export function MainPage({
  title,
  subtitle,
  backHref,
  children,
}: MainPageProps) {
  return (
    <>
      {/* "contents" lets the bar stay at the top while the whole page scrolls. */}
      <div className="theme-navy contents">
        <TopBar
          title={title}
          subtitle={
            subtitle && <span className="block truncate">{subtitle}</span>
          }
          backHref={backHref}
        />
        <div className="-mt-px bg-app pb-7" />
      </div>
      <main className="relative -mt-7 flex flex-1 flex-col rounded-t-2xl bg-app-alt pt-3">
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col">
          {children}
        </div>
      </main>
    </>
  );
}
