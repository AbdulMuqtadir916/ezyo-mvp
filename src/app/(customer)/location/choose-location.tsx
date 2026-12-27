"use client";

import { Check, MapPin } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { CARD, IconCircle } from "@/components/card";
import { PinMap } from "@/components/pin-map";
import { Button } from "@/components/ui/button";
import { pinProblem, type Pin } from "@/lib/customer/new-address";
import { pickPlace, toPin, toPlace, usePicked } from "@/lib/customer/place";
import { setWantsSearch } from "@/lib/customer/wants-search";
import { goBack } from "@/lib/go-back";
import { usePageUrl } from "@/lib/use-page-url";
import { cn } from "@/lib/utils";

/** Where to deliver, without an account. The flat comes with the order. */
export function ChooseLocation() {
  const router = useRouter();
  const { isSignedIn } = useAuth();
  const picked = usePicked();
  const map = useRef<HTMLDivElement>(null);
  /** Where the map was moved to. Until then it shows the place from before. */
  const [moved, setMoved] = useState<{ pin: Pin; area: string }>();
  const at = moved ?? (picked && { pin: toPin(picked), area: picked.area });
  const problem = at && pinProblem(at.pin);
  const isReady = at !== null && !problem;

  function choose() {
    if (!at) return;
    const { lat, lng } = at.pin;
    void pickPlace({ lat, lng, area: at.area });
    // Next.js keeps this page's state, and the map has to start at the new place next time.
    setMoved(undefined);
    if (!goBack("/location", "/address")) router.replace("/");
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <Suspense>
        <SearchHint />
      </Suspense>
      <div className={CARD}>
        <PinMap
          box={map}
          pin={at?.pin ?? null}
          onPin={(pin) => setMoved({ pin, area: "" })}
          onAddress={(area) => setMoved((old) => old && { ...old, area })}
        />
      </div>
      <section
        aria-label="Chosen place"
        aria-live="polite"
        className={cn(CARD, "flex items-center gap-3")}
      >
        <IconCircle icon={MapPin} />
        <PlaceText
          place={isReady ? toPlace({ ...at.pin, area: at.area }) : null}
          problem={problem}
        />
        {isReady ? (
          <Check aria-hidden className="size-6 shrink-0 text-fg-brand" />
        ) : null}
      </section>
      <Button size="xl" disabled={!isReady} onClick={choose}>
        {picked ? "Deliver here" : "Show shops here"}
      </Button>
      {isSignedIn ? (
        <Button asChild variant="tertiary">
          <Link href="/address">Use a saved address</Link>
        </Button>
      ) : null}
    </div>
  );
}

/** For someone who tapped the search bar of the start page. */
function SearchHint() {
  const wantsSearch = usePageUrl().search.get("for") === "search";
  useEffect(() => setWantsSearch(wantsSearch), [wantsSearch]);
  if (!wantsSearch) return null;
  return (
    <div className={CARD}>
      <p className="text-heading-sm">First choose where to deliver</p>
      <p className="text-body-md text-fg-secondary">
        Then you can search for shops and items there.
      </p>
    </div>
  );
}

type PlaceTextProps = {
  place: { label: string; address: string } | null;
  problem?: string | null;
};

function PlaceText({ place, problem }: PlaceTextProps) {
  const [title, note] = place
    ? [
        place.label,
        place.address || "You add your flat or house when you order.",
      ]
    : problem
      ? ["Almost there", problem]
      : [
          "Where should shops deliver?",
          "Search, or move the map to your place.",
        ];
  return (
    <div className="min-w-0 flex-1">
      <p className="text-heading-sm wrap-anywhere first-letter:uppercase">
        {title}
      </p>
      <p className="text-body-sm text-fg-secondary">{note}</p>
    </div>
  );
}
