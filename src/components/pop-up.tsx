import { X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { IconCircle } from "@/components/card";
import { Button } from "@/components/ui/button";

/**
 * The place for them: above the tabs, or above the BottomBar, which says how high it is. It
 * goes up to the top of the screen, and scrolls when large text needs more than that. The
 * space around the pop-ups is for their shadows, and lets taps through to the page.
 */
export function PopUps({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 bottom-[max(4.75rem+env(safe-area-inset-bottom),var(--bottom-bar,0px))] z-30 -mb-14 flex flex-col items-center gap-3 overflow-y-auto px-4 pt-4 pb-14 *:pointer-events-auto *:w-full *:max-w-sm *:first:mt-auto empty:hidden md:bottom-[max(1.5rem,var(--bottom-bar,0px))] md:items-end md:px-6">
      {children}
    </div>
  );
}

type PopUpProps = {
  icon: LucideIcon;
  title: string;
  text?: string;
  /** More under the text. */
  children?: ReactNode;
  button: string;
  href: string;
  onOpen?: () => void;
  onClose: () => void;
};

/** News on top of any page. A tap anywhere on it opens what it is about. */
export function PopUp(props: PopUpProps) {
  const { icon, title, text, children, button, href, onOpen, onClose } = props;
  return (
    <div
      role="alert"
      className="relative rounded-xl border border-primary-500 bg-app p-4 shadow-xl has-[a:focus-visible]:ring-2 has-[a:focus-visible]:ring-primary-500/40 motion-safe:animate-pop-up"
    >
      <div className="flex items-start gap-3">
        <IconCircle icon={icon} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="text-heading-sm">{title}</p>
          {text ? (
            <p className="text-body-md whitespace-pre-line text-fg-secondary">
              {text}
            </p>
          ) : null}
          {children}
        </div>
        <button
          type="button"
          // Two of them can be open.
          aria-label={`Close: ${title}`}
          onClick={onClose}
          className="relative z-10 -mt-2 -mr-2 flex size-11 shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
        >
          <X aria-hidden className="size-5" />
        </button>
      </div>
      {/* The link lies over the whole box, and the close button over the link. */}
      <Button
        asChild
        size="md"
        // The keyboard's ring is around the whole box, which is what it opens.
        className="static mt-3 w-full after:absolute after:inset-0 focus-visible:ring-0 focus-visible:ring-offset-0"
      >
        <Link href={href} onClick={onOpen}>
          {button}
        </Link>
      </Button>
    </div>
  );
}
