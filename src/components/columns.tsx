import type { ReactNode } from "react";
import { BottomBar } from "@/components/bottom-bar";

type ColumnsProps = {
  children: ReactNode;
  /** The total and what belongs to it. Beside the rest on a wide screen. */
  summary: ReactNode;
  /** Right above the button, so nobody has to scroll to see why it does not work. */
  message?: ReactNode;
  /** What goes in the BottomBar. On a wide screen it is under the summary. */
  button: ReactNode;
};

/** A page that ends in a total and a next step, such as a cart or an order. */
export function Columns({ children, summary, message, button }: ColumnsProps) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col lg:grid lg:max-w-6xl lg:flex-none lg:grid-cols-[1fr_24rem] lg:items-start">
      <div className="flex min-w-0 flex-col gap-4 p-4">{children}</div>
      {/* "contents" keeps the button at the bottom of the whole page on a phone. */}
      <div className="contents lg:sticky lg:top-35 lg:block">
        <div className="flex flex-col gap-4 px-4 pb-4 lg:pt-4 lg:pb-0">
          {summary}
        </div>
        <BottomBar className="lg:static">
          {message ? <div className="theme-light mb-3">{message}</div> : null}
          {button}
        </BottomBar>
      </div>
    </div>
  );
}
