import type { ReactNode } from "react";
import { TopBar } from "@/components/top-bar";

type ListPageProps = {
  title: string;
  backHref?: string;
  children: ReactNode;
};

/** A customer page of text, lists or a form: white cards in one column on grey. */
export function ListPage({ title, backHref, children }: ListPageProps) {
  return (
    <>
      <TopBar isNarrow title={title} backHref={backHref} />
      <main className="flex flex-1 flex-col bg-app-alt">
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col">
          {children}
        </div>
      </main>
    </>
  );
}
