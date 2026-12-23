"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";

type SheetProps = {
  title: string;
  /** Take the sheet away. It is also called when the person goes to another page. */
  onClose: () => void;
  /** The sheet stays while something in it is saving, so nobody misses how that ends. */
  busy?: boolean;
  children: ReactNode;
};

/**
 * A panel from the bottom of the screen, over the page. Render it to open it.
 * Red is hard to read on its blue, so messages (role="alert") get the navy of the page
 * behind them. Give a destructive button bg-app for the same reason.
 */
export function Sheet({ title, onClose, busy = false, children }: SheetProps) {
  const sheet = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = sheet.current;
    const page = document.documentElement;
    dialog?.showModal();
    page.style.overflow = "hidden";
    // Next.js keeps a page we leave. An open sheet would then block the next page.
    return () => {
      dialog?.close();
      page.style.overflow = "";
    };
  }, []);

  // A sheet can change from a list of actions into a question. Screen readers then read
  // the new title, and the button that was tapped is gone.
  useEffect(() => heading.current?.focus(), [title]);

  function close() {
    if (!busy) onClose();
  }

  return (
    <dialog
      ref={sheet}
      aria-labelledby={titleId}
      // Escape, or the Back button of the phone. A second press still closes it.
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      // React opens it twice in development. The news of the first close then comes late.
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
      // The content fills the dialog, so this is a tap beside it.
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="fixed inset-x-0 top-auto bottom-0 mx-auto max-h-none w-full max-w-md rounded-t-2xl border-t border-line bg-surface-solid p-0 text-fg shadow-xl transition-transform duration-200 outline-none backdrop:bg-scrim motion-reduce:transition-none starting:open:translate-y-full"
    >
      <div className="flex max-h-[85dvh] flex-col gap-4 overflow-y-auto overscroll-contain px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] [&_[role=alert]]:rounded-md [&_[role=alert]]:bg-app [&_[role=alert]]:px-3 [&_[role=alert]]:py-2">
        <button
          type="button"
          aria-label="Close"
          onClick={close}
          // It reaches a little over the title. relative keeps all of it tappable.
          className="group relative -mb-6 flex h-11 shrink-0 justify-center pt-2 outline-none"
        >
          <span className="h-1 w-10 rounded-full bg-line-strong group-focus-visible:ring-2 group-focus-visible:ring-primary-500/40" />
        </button>
        <h2
          ref={heading}
          id={titleId}
          tabIndex={-1}
          className="rounded-sm text-heading-lg wrap-break-word outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
        >
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
