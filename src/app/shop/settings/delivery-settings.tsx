"use client";

import { MapPin } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { CARD } from "@/components/card";
import { ListPage } from "@/components/list-page";
import { PinMap } from "@/components/pin-map";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import {
  checkSettings,
  loadSettings,
  saveSettings,
  toRadius,
  type SettingsForm,
} from "@/lib/shop/delivery-settings";
import type { PaymentMethod } from "@/lib/shop/orders";
import type { Photo } from "@/lib/shop/photos";
import { useChange } from "@/lib/use-change";
import { useLoad } from "@/lib/use-load";
import { useVisit } from "@/lib/use-visit";
import { cn } from "@/lib/utils";
import { PhotoPicker } from "../products/photo-picker";
import { LoadFailed, LoadingRows, ShopGate } from "../shop-gate";
import { DeliveryArea } from "./delivery-area";
import { OpeningHours } from "./opening-hours";

const METHODS: { method: PaymentMethod; label: string }[] = [
  { method: "cash", label: "Cash" },
  { method: "upi", label: "UPI" },
];

/** When, where and for how much a shop delivers, and how customers pay. */
export function DeliverySettings() {
  return (
    <ShopGate title="Delivery settings" backHref="/shop/manage" needs="owner">
      {(shop) => <SettingsOf key={shop.id} shopId={shop.id} />}
    </ShopGate>
  );
}

function SettingsOf({ shopId }: { shopId: string }) {
  const visit = useVisit();
  const saved = useLoad(`${shopId} ${visit}`, () => loadSettings(shopId));

  let content: ReactNode;
  if (saved.status === "loading") {
    content = <LoadingRows />;
  } else if (saved.status === "error") {
    content = (
      <LoadFailed
        title="We could not load your settings"
        retry={saved.reload}
      />
    );
  } else {
    content = <Form key={visit} shopId={shopId} start={saved.data} />;
  }

  return (
    <ListPage title="Delivery settings" backHref="/shop/manage">
      {content}
    </ListPage>
  );
}

function Form({ shopId, start }: { shopId: string; start: SettingsForm }) {
  const showToast = useToast();
  const { running, failure, run } = useChange();
  const [form, setForm] = useState(start);
  const [savedQr, setSavedQr] = useState<Photo | null>(start.qr);
  const [failedChecks, setFailedChecks] = useState(0);
  const [isMapOpen, setMapOpen] = useState(false);
  const element = useRef<HTMLFormElement>(null);
  const map = useRef<HTMLDivElement>(null);

  // Stay quiet until the first try. After that, messages go as soon as they are fixed.
  const checked = checkSettings(form);
  const errors = failedChecks > 0 ? (checked.errors ?? {}) : {};

  useEffect(() => {
    if (failedChecks === 0) return;
    const wrong = element.current?.querySelector<HTMLElement>(
      "[aria-invalid=true]",
    );
    // The map is no field, so it is the last thing to look at.
    if (wrong) wrong.focus();
    else {
      map.current?.focus({ preventScroll: true });
      map.current?.scrollIntoView({ block: "center" });
    }
  }, [failedChecks]);

  function change(part: Partial<SettingsForm>) {
    setForm((old) => ({ ...old, ...part }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const { settings } = checked;
    if (!settings) {
      setFailedChecks(failedChecks + 1);
      return;
    }
    void run("save", async () => {
      setSavedQr(await saveSettings(shopId, settings, form.qr, savedQr));
      setMapOpen(false);
      showToast("Saved");
    });
  }

  return (
    <form
      ref={element}
      noValidate
      onSubmit={submit}
      className="flex flex-col gap-4 p-4"
    >
      <Section
        title="Opening hours"
        text="Customers can only order while you are open."
      >
        <OpeningHours
          hours={form.hours}
          errors={errors}
          onChange={(hours) => change({ hours })}
        />
      </Section>

      <Section
        title="Where you deliver"
        text="Only customers within this distance see your shop. It is measured in a straight line."
      >
        <Input
          label="Distance in km"
          name="radius"
          inputMode="decimal"
          autoComplete="off"
          value={form.radius}
          onChange={(event) => change({ radius: event.target.value })}
          error={errors.radius}
        />
        <DeliveryArea pin={form.pin} km={toRadius(form.radius)} />
        <Input
          label="Address of the shop"
          name="shop-address"
          autoComplete="off"
          value={form.address}
          onChange={(event) => change({ address: event.target.value })}
          error={errors.address}
        />
        {/* Closed at first, so that scrolling past it does not move the pin. */}
        {isMapOpen ? (
          <PinMap
            box={map}
            pin={form.pin}
            error={errors.pin}
            onPin={(pin) => change({ pin })}
          />
        ) : (
          <Button variant="secondary" onClick={() => setMapOpen(true)}>
            <MapPin aria-hidden />
            Change the map pin
          </Button>
        )}
      </Section>

      <Section
        title="Amounts"
        text="In rupees. Leave a field empty when you don't use it."
      >
        <Input
          label="Minimum order"
          name="minimum"
          inputMode="decimal"
          autoComplete="off"
          value={form.minimum}
          onChange={(event) => change({ minimum: event.target.value })}
          error={errors.minimum}
        />
        <Input
          label="Delivery fee"
          name="fee"
          inputMode="decimal"
          autoComplete="off"
          value={form.fee}
          onChange={(event) => change({ fee: event.target.value })}
          error={errors.fee}
        />
        <Input
          label="Free delivery from"
          name="free-above"
          inputMode="decimal"
          autoComplete="off"
          value={form.freeAbove}
          onChange={(event) => change({ freeAbove: event.target.value })}
          error={errors.freeAbove}
        />
      </Section>

      <Section
        title="Payment"
        text="Customers pay you at the door. Nothing is paid in the app."
      >
        <ChipGroup label="You take" error={errors.methods}>
          {METHODS.map(({ method, label }, index) => (
            <Chip
              key={method}
              type="checkbox"
              checked={form.methods.includes(method)}
              aria-invalid={index === 0 && errors.methods ? true : undefined}
              onChange={(event) =>
                change({
                  methods: METHODS.map((one) => one.method).filter((one) =>
                    one === method
                      ? event.target.checked
                      : form.methods.includes(one),
                  ),
                })
              }
            >
              {label}
            </Chip>
          ))}
        </ChipGroup>
        {form.methods.includes("upi") ? (
          <>
            <p className="text-body-md text-fg-secondary">
              Fill in at least one. Customers who pay with UPI see it on their
              order.
            </p>
            <PhoneInput
              label="Phone number of your PhonePe, Google Pay or Paytm"
              name="upi-phone"
              value={form.upiPhone}
              onChange={(upiPhone) => change({ upiPhone })}
              error={errors.upiPhone}
            />
            <Input
              label="UPI ID"
              name="upi-id"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="name@bank"
              value={form.upiId}
              onChange={(event) => change({ upiId: event.target.value })}
              error={errors.upi}
            />
            <PhotoPicker
              label="UPI QR code"
              max={1}
              photos={form.qr ? [form.qr] : []}
              onAdd={([qr]) => {
                if (qr) change({ qr });
              }}
              onRemove={() => change({ qr: null })}
            />
          </>
        ) : null}
      </Section>

      <div className="flex flex-col gap-3">
        {failure ? (
          <p role="alert" className="text-body-md text-error">
            {failure}
          </p>
        ) : null}
        <Button type="submit" size="xl" loading={running !== undefined}>
          Save
        </Button>
      </div>
    </form>
  );
}

type SectionProps = { title: string; text: string; children: ReactNode };

function Section({ title, text, children }: SectionProps) {
  return (
    <section className={cn(CARD, "flex flex-col gap-6")}>
      <div className="flex flex-col gap-1">
        <h2 className="text-heading-md">{title}</h2>
        <p className="text-body-md text-fg-secondary">{text}</p>
      </div>
      {children}
    </section>
  );
}
