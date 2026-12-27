"use client";

import * as Sentry from "@sentry/nextjs";
import { LoaderCircle, LocateFixed, MapPin } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { GoogleMapsName } from "@/components/google-maps-name";
import { Button } from "@/components/ui/button";
import { SearchBar } from "@/components/ui/search-bar";
import { Skeleton } from "@/components/ui/skeleton";
import { pinProblem, type Pin } from "@/lib/customer/new-address";
import { locate } from "@/lib/locate";
import {
  addressAt,
  findPlace,
  searchPlaces,
  type Suggestion,
} from "@/lib/places";
import { useGoogleMap } from "@/lib/use-google-map";
import { useLoad } from "@/lib/use-load";
import { useSettled } from "@/lib/use-settled";
import { cn } from "@/lib/utils";

// Hyderabad, where the pilot is.
const START: Pin = { lat: 17.385, lng: 78.4867, zoom: 12 };
/** The address is looked up once the map has been still for this long. */
const STILL_MS = 700;

type PinMapProps = {
  /** The map itself, so the form can move the focus to it. */
  box: RefObject<HTMLDivElement | null>;
  pin: Pin | null;
  onPin: (pin: Pin) => void;
  /** The street and area at the pin. Empty as soon as the pin moves, until they are found. */
  onAddress?: (address: string) => void;
  error?: string;
};

/** The pin stays in the middle and the map moves under it: easier with a thumb than dragging a pin. */
export function PinMap({ box, pin, onPin, onAddress, error }: PinMapProps) {
  const lookup = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Only the newest place counts: an answer can come late. */
  const newest = useRef<Pin | null>(null);
  /** Ends the wait for a place: a result that was tapped, or where the phone is. */
  const stopWaiting = useRef(() => {});
  const messageId = useId();
  const [locating, setLocating] = useState(false);
  const [problem, setProblem] = useState<string>();
  const { status, goTo } = useGoogleMap(box, {
    start: () => pin ?? START,
    onMoved: moved,
  });
  const hasMap = status !== "failed";

  useEffect(
    () => () => {
      clearTimeout(lookup.current);
      newest.current = null;
      stopWaiting.current();
    },
    [],
  );

  function moved(to: Pin) {
    stopWaiting.current();
    setProblem(undefined);
    onPin(to);
    clearTimeout(lookup.current);
    newest.current = to;
    // The street of the last place is wrong here, also when the look-up fails.
    onAddress?.("");
    if (!onAddress || pinProblem(to)) return;
    lookup.current = setTimeout(() => {
      addressAt(to).then(
        (address) => {
          if (address && newest.current === to) onAddress(address);
        },
        // The person can type it, so this is no reason for a message.
        () => {},
      );
    }, STILL_MS);
  }

  /** Also works when there is no map. */
  function show(to: Pin) {
    goTo(to);
    moved(to);
  }

  /** The place, or undefined when the person goes on to another one before it comes. */
  function ifStillWanted<T>(place: Promise<T>) {
    stopWaiting.current();
    return new Promise<T | undefined>((resolve, reject) => {
      // Only the first of these two counts.
      stopWaiting.current = () => resolve(undefined);
      place.then(resolve, reject);
    });
  }

  async function showMyLocation() {
    setLocating(true);
    setProblem(undefined);
    try {
      const here = await ifStillWanted(locate());
      if (here) show({ ...here, zoom: 18 });
    } catch (reason) {
      const { message } = reason as Error;
      setProblem(hasMap ? `${message} Move the map instead.` : message);
    } finally {
      setLocating(false);
    }
  }

  async function choose({ id }: Suggestion) {
    const place = await ifStillWanted(findPlace(id));
    if (!place) return false;
    const { address, ...to } = place;
    show(to);
    if (address) {
      // The place that was chosen says more than the nearest street.
      clearTimeout(lookup.current);
      onAddress?.(address);
    }
    return true;
  }

  // Without a map, nobody can do what the form says about the pin.
  const message = problem ?? (hasMap ? error : undefined);

  return (
    <div className="flex flex-col gap-3">
      {hasMap ? (
        <PlaceSearch map={box} near={pin ?? START} onChoose={choose} />
      ) : null}
      <Button
        variant="secondary"
        loading={locating}
        onClick={() => void showMyLocation()}
      >
        <LocateFixed aria-hidden />
        Use my current location
      </Button>
      {hasMap ? (
        // isolate: Google uses high z-indexes, which would cover the top bar.
        <div
          // A place that comes late does not pull the map away under a finger.
          onPointerDownCapture={() => stopWaiting.current()}
          className="relative isolate h-72 overflow-hidden rounded-lg border border-line has-focus-visible:ring-2 has-focus-visible:ring-primary-500/40"
        >
          <div
            ref={box}
            role="region"
            tabIndex={-1}
            aria-busy={status === "loading"}
            aria-describedby={message ? messageId : undefined}
            aria-label="Map. Move it until the pin is on your building."
            className="size-full bg-surface-1 outline-none"
          />
          {status === "ready" ? <PinInTheMiddle /> : <MapLoading />}
        </div>
      ) : (
        <div
          ref={box}
          role="status"
          tabIndex={-1}
          className="rounded-lg border border-line bg-surface-1 p-4 text-body-md outline-none"
        >
          {pin
            ? "The map does not work right now, but we have your place."
            : "The map does not work right now. Use your current location, or try again later."}
        </div>
      )}
      {message ? (
        <p id={messageId} role="alert" className="text-label-sm text-error">
          {message}
        </p>
      ) : null}
    </div>
  );
}

export const PinInTheMiddle = () => (
  <MapPin
    aria-hidden
    className="pointer-events-none absolute top-1/2 left-1/2 z-10 size-10 -translate-x-1/2 -translate-y-[92%] fill-primary-500 text-app"
  />
);

export const MapLoading = () => (
  <>
    <Skeleton className="absolute inset-0 z-10 rounded-none" />
    <p className="sr-only">Loading the map…</p>
  </>
);

type PlaceSearchProps = {
  map: RefObject<HTMLDivElement | null>;
  near: Pin;
  /** Answers whether the map shows the place now. */
  onChoose: (suggestion: Suggestion) => Promise<boolean>;
};

function PlaceSearch({ map, near, onChoose }: PlaceSearchProps) {
  const field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const wanted = useSettled(text.trim());

  async function choose(suggestion: Suggestion) {
    const isShown = await onChoose(suggestion);
    // Someone who typed on before the place came keeps that, and can go on.
    if (!isShown || field.current?.value !== text) return;
    setText("");
    // The result that had the focus is gone now.
    map.current?.focus();
  }

  return (
    <div className="flex flex-col gap-2">
      <SearchBar
        ref={field}
        label="Search area or street"
        value={text}
        maxLength={80}
        onChange={(event) => setText(event.target.value)}
        // It is inside the form of the address, which Enter would send.
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
        }}
      />
      {text.trim().length >= 3 ? (
        <Results wanted={wanted} near={near} onChoose={choose} />
      ) : null}
    </div>
  );
}

type ResultsProps = {
  wanted: string;
  near: Pin;
  onChoose: (suggestion: Suggestion) => Promise<void>;
};

function Results({ wanted, near, onChoose }: ResultsProps) {
  const places = useLoad(wanted.length >= 3 ? wanted : null, () =>
    searchPlaces(wanted, near),
  );
  /** Stays while the next one loads, so that the page does not jump at every letter. */
  const [last, setLast] = useState<Suggestion[]>();
  if (places.data && places.data !== last) setLast(places.data);
  const found = places.data ?? (last?.length ? last : undefined);
  /** The result that was tapped, while Google says where it is. */
  const [opening, setOpening] = useState<Suggestion["id"]>();
  const [failed, setFailed] = useState<Suggestion["id"]>();
  /** The others wait for it, but only while it is in the list: someone can type on. */
  const isWaiting = found?.some(({ id }) => id === opening) ?? false;

  async function choose(suggestion: Suggestion) {
    if (isWaiting) return;
    setOpening(suggestion.id);
    setFailed(undefined);
    try {
      await onChoose(suggestion);
    } catch (reason) {
      Sentry.captureException(reason);
      setFailed(suggestion.id);
    } finally {
      setOpening((now) => (now === suggestion.id ? undefined : now));
    }
  }

  let content: ReactNode;
  if (places.status === "error") {
    content = (
      <Note>Search does not work right now. Move the map instead.</Note>
    );
  } else if (!found) {
    content = <ResultsLoading />;
  } else if (found.length === 0) {
    content = (
      <Note>Nothing found. Try the name of the area, or move the map.</Note>
    );
  } else {
    content = (
      <div
        aria-busy={places.status === "loading"}
        // Paler, but only when the next results take a moment.
        className="overflow-hidden rounded-lg border border-line transition-opacity aria-busy:opacity-60 aria-busy:delay-300"
      >
        {found.some(({ id }) => id === failed) ? (
          <p role="alert" className="border-b border-line px-4 py-2 text-error">
            We could not open this place. Try again, or move the map.
          </p>
        ) : null}
        <ul>
          {found.map((place) => (
            <li key={place.id} className="border-b border-line">
              <button
                type="button"
                aria-busy={opening === place.id}
                // They wait for the one that opens. Paler, but only when it takes a moment.
                aria-disabled={isWaiting && opening !== place.id}
                onClick={() => void choose(place)}
                className={cn(
                  RESULT,
                  "w-full text-left transition-opacity outline-none focus-visible:ring-2 focus-visible:ring-line-primary focus-visible:ring-inset active:bg-surface-2 aria-disabled:opacity-60 aria-disabled:delay-300",
                )}
              >
                {opening === place.id ? (
                  <LoaderCircle
                    aria-hidden
                    className="size-5 shrink-0 text-fg-brand motion-safe:animate-spin"
                  />
                ) : (
                  <MapPin
                    aria-hidden
                    className="size-5 shrink-0 text-fg-brand"
                  />
                )}
                <span className="min-w-0">
                  <span className="block text-heading-sm wrap-anywhere">
                    {place.title}
                  </span>
                  <span className="line-clamp-2 text-body-sm text-fg-secondary">
                    {place.area}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <GoogleMapsName className="px-4 py-2" />
      </div>
    );
  }
  return (
    <div aria-live="polite" className="text-body-md">
      {content}
    </div>
  );
}

const RESULT = "flex min-h-14 items-center gap-3 px-4 py-2";

const Note = ({ children }: { children: string }) => (
  <p className="px-4 py-2 text-fg-secondary">{children}</p>
);

/** Names have different lengths. As many rows as Google finds at most. */
const NAMES = ["w-2/5", "w-3/5", "w-1/2", "w-3/4", "w-2/3"];

function ResultsLoading() {
  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <p className="sr-only">Searching…</p>
      {NAMES.map((width) => (
        <div
          key={width}
          className={cn(RESULT, "border-b border-line last:border-0")}
        >
          <Skeleton className="size-5 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className={cn("h-3.5 rounded-sm", width)} />
            <Skeleton className="h-3 w-11/12 rounded-sm" />
          </div>
        </div>
      ))}
    </div>
  );
}
