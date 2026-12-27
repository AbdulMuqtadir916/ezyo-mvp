import type { ReactNode } from "react";
import { TopBar } from "@/components/top-bar";
import { cn } from "@/lib/utils";

type ListPageProps = {
  title: string;
  isCentered?: boolean;
  backHref?: string;
  /** Back leads to the page the person came from. */
  backToLast?: boolean;
  /** Right side of the top bar, for example the button to add something. */
  trailing?: ReactNode;
  children: ReactNode;
};

/** A page of text, lists or a form: white cards on grey, in one column. */
export function ListPage(props: ListPageProps) {
  return <Page isNarrow {...props} />;
}

/** The same for cards that are beside each other on a wide screen. */
export function WidePage(props: ListPageProps) {
  return <Page {...props} />;
}

function Page({
  isNarrow = false,
  children,
  ...bar
}: ListPageProps & { isNarrow?: boolean }) {
  return (
    <>
      <TopBar isNarrow={isNarrow} {...bar} />
      <main className="flex flex-1 flex-col bg-app-alt">
        <div
          className={cn(
            "mx-auto flex w-full max-w-6xl flex-1 flex-col",
            isNarrow && "max-w-2xl",
          )}
        >
          {children}
        </div>
      </main>
    </>
  );
}
