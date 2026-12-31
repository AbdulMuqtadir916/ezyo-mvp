import type { Metadata } from "next";
import type { ReactNode } from "react";
import { CARD } from "@/components/card";
import { ListPage } from "@/components/list-page";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Privacy and terms" };

/** A new kind of data belongs in this list, with a new date at the top of the page. */
const SAVED = [
  {
    what: "Your mobile number and name",
    why: "To sign you in, and so that the shop knows who ordered",
  },
  {
    what: "Your addresses and their place on the map",
    why: "To find shops that deliver to you",
  },
  {
    what: "Your orders and how you paid",
    why: "To deliver them and show you your past orders",
  },
  {
    what: "A code for your phone, if you turn on notifications",
    why: "To tell you about your orders",
  },
  {
    what: "The shop whose link brought you to Ezyo, if there was one",
    why: "To know which shops bring customers",
  },
  {
    what: "Which pages are opened and what goes wrong, without your name",
    why: "To make the app better",
  },
  {
    what: "For shops: the shop’s details, its team and a log of changes",
    why: "To run the shop",
  },
];

/** Anyone can read it. Google's terms ask for the part about Google Maps, with both links. */
export default function PrivacyPage() {
  return (
    <ListPage title="Privacy and terms" backHref="/" backToLast>
      <div className="p-4">
        <article className={cn(CARD, "flex flex-col gap-5")}>
          <p className="text-body-sm text-fg-secondary">
            Last changed: 29 December 2026
          </p>
          <Part title="What Ezyo saves">
            <ul className="divide-y divide-line">
              {SAVED.map(({ what, why }) => (
                <li key={what} className="py-2.5">
                  <p className="text-label-lg">{what}</p>
                  <p className="text-body-sm text-fg-secondary">{why}</p>
                </li>
              ))}
            </ul>
          </Part>
          <Part title="Who sees it">
            <p>
              The shop you order from sees your name, number, address and order.
              Other shops don’t. The people who run Ezyo can see it too. A few
              companies help us run the app, for example to store the data.
            </p>
            <p className="mt-1">
              If the rider of a delivery company brings your order, that company
              gets your address and number, but not your name. It also gets the
              shop’s name, address and number.
            </p>
          </Part>
          <Part title="Your location">
            <p>
              Your phone shares it only when you tap “Use my current location”
              and allow it. Ezyo saves it only when you add it as an address.
              Until then, Ezyo uses it only to find shops near you, and Google
              gets it to find the address.
            </p>
          </Part>
          <Part title="Google">
            <p>
              The map and the address search come from Google Maps. Google gets
              what you type there and the place on the map. When you use them,
              the current{" "}
              <TextLink href="https://maps.google.com/help/terms_maps/">
                Google Maps terms
              </TextLink>{" "}
              and the{" "}
              <TextLink href="https://policies.google.com/privacy">
                Google privacy policy
              </TextLink>{" "}
              apply.
            </p>
            <p className="mt-1">
              Google also sends the code when you sign in, so it gets your
              mobile number.
            </p>
          </Part>
          <Part title="Questions">
            <p>
              Ezyo is run by Abdul Muqtadir. To see, correct or delete your
              data, write to{" "}
              <TextLink href="mailto:abdulmuq.dev@gmail.com">
                abdulmuq.dev@gmail.com
              </TextLink>
              .
            </p>
          </Part>
        </article>
      </div>
    </ListPage>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-1 text-body-md">
      <h2 className="text-heading-md">{title}</h2>
      {children}
    </section>
  );
}

function TextLink({ href, children }: { href: string; children: ReactNode }) {
  const isPage = !href.startsWith("mailto:");
  return (
    <a
      href={href}
      target={isPage ? "_blank" : undefined}
      rel="noreferrer"
      className="rounded-sm text-label-lg text-fg-brand outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
    >
      {children}
      {isPage ? <span className="sr-only"> (opens in a new tab)</span> : null}
    </a>
  );
}
