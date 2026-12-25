"use client";

import { X } from "lucide-react";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

/** Pixels between a menu and its button, and between a menu and the side of the window. */
const GAP = 8;
const EDGE = 16;

type SheetProps = {
  title: string;
  /** For a menu: on a wide screen it opens next to the button that was tapped. */
  beside?: Element;
  /** Take the sheet away. It is also called when the person goes to another page. */
  onClose: () => void;
  children: ReactNode;
};

/**
 * A panel over the page: from the bottom of a phone, in the middle of a wider screen.
 * Render it to open it.
 */
export function Sheet({ title, beside, onClose, children }: SheetProps) {
  const sheet = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = sheet.current;
    const page = document.documentElement;
    const { body } = document;
    // The page would jump to the side when its scroll bar goes.
    body.style.paddingRight = `${window.innerWidth - page.clientWidth}px`;
    page.style.overflow = "hidden";
    dialog?.showModal();
    // Next.js keeps a page we leave. An open sheet would then block the next page.
    return () => {
      dialog?.close();
      page.style.overflow = "";
      body.style.paddingRight = "";
    };
  }, []);

  useLayoutEffect(() => {
    const dialog = sheet.current;
    if (!dialog || !beside) return;
    const move = () => putBeside(dialog, beside);
    // It also gets higher when a message shows up in it.
    const watcher = new ResizeObserver(move);
    watcher.observe(dialog);
    window.addEventListener("resize", move);
    return () => {
      watcher.disconnect();
      window.removeEventListener("resize", move);
      dialog.removeAttribute("style");
    };
  }, [beside]);

  // A sheet can change from a list of actions into a question. Screen readers then read
  // the new title, and the button that was tapped is gone.
  useEffect(() => heading.current?.focus(), [title]);

  return (
    <dialog
      ref={sheet}
      aria-labelledby={titleId}
      // React opens it twice in development. The news of the first close then comes late.
      onClose={(event) => {
        if (!event.currentTarget.open) onClose();
      }}
      // The content fills the dialog, so this is a tap beside it.
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={cn(
        "fixed inset-x-0 top-auto bottom-0 mx-auto max-h-none w-full max-w-md rounded-t-2xl border-t border-line bg-surface-solid p-0 text-fg shadow-xl transition-[translate,opacity] duration-200 outline-none backdrop:bg-scrim motion-reduce:transition-none md:top-0 md:my-auto md:rounded-2xl md:border starting:open:translate-y-full md:starting:open:translate-y-2 md:starting:open:opacity-0",
        beside && "md:w-72 md:rounded-xl md:backdrop:bg-transparent",
      )}
    >
      <div
        className={cn(
          "flex max-h-[85dvh] flex-col gap-4 overflow-y-auto overscroll-contain px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))]",
          beside ? "md:gap-2 md:px-4 md:pt-4 md:pb-2" : "md:py-6",
        )}
      >
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          // It reaches a little over the title. relative keeps all of it tappable.
          className={cn(
            "group relative -mb-6 flex h-11 shrink-0 justify-center pt-2 outline-none md:absolute md:mb-0 md:w-11 md:items-center md:rounded-full md:pt-0 md:focus-visible:ring-2 md:focus-visible:ring-primary-500/40",
            beside
              ? "md:top-1.5 md:right-1.5"
              : "md:top-4 md:right-4 md:bg-surface-2",
          )}
        >
          <span className="h-1 w-10 rounded-full bg-line-strong group-focus-visible:ring-2 group-focus-visible:ring-primary-500/40 md:hidden" />
          <X aria-hidden className="size-5 max-md:hidden" />
        </button>
        <h2
          ref={heading}
          id={titleId}
          tabIndex={-1}
          className={cn(
            "rounded-sm text-heading-lg wrap-break-word outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 md:mr-12",
            beside && "md:mr-10 md:text-heading-sm",
          )}
        >
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}

/**
 * The buttons at the end of a question: first the way back, then the answer. A phone shows
 * the answer on top, a wider screen shows it on the right.
 */
export function SheetButtons({ children }: { children: ReactNode }) {
  return (
    <div className="mt-2 flex flex-col-reverse gap-3 md:flex-row md:*:flex-auto">
      {children}
    </div>
  );
}

/**
 * Under the button, or above it when there is no room, and ending where it ends. It never
 * leaves the window. On a phone the sheet stays at the bottom.
 */
function putBeside(dialog: HTMLDialogElement, button: Element) {
  // The list behind the menu was loaded again.
  if (!button.isConnected) return;
  if (!window.matchMedia("(min-width: 48rem)").matches) {
    dialog.removeAttribute("style");
    return;
  }
  const { top, right, bottom } = button.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = dialog;
  const inside = (at: number, size: number, room: number) =>
    Math.max(EDGE, Math.min(at, room - size - EDGE));
  const above = top - GAP - height;
  const isBelow =
    bottom + GAP + height + EDGE <= window.innerHeight || above < EDGE;
  Object.assign(dialog.style, {
    margin: "0",
    right: "auto",
    bottom: "auto",
    left: `${inside(right - width, width, window.innerWidth)}px`,
    top: `${inside(isBelow ? bottom + GAP : above, height, window.innerHeight)}px`,
  });
}
