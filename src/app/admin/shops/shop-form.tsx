"use client";

import { MapPin } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { CARD } from "@/components/card";
import { ListPage } from "@/components/list-page";
import { PinMap } from "@/components/pin-map";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { Switch } from "@/components/ui/switch";
import type { ShopCategory } from "@/lib/admin/categories";
import {
  checkShop,
  isNamedOwner,
  saveShop,
  toCode,
  toShopForm,
  type AdminShop,
  type ShopForm as Form,
} from "@/lib/admin/shops";
import { useChange } from "@/lib/use-change";
import { useMapAddress } from "@/lib/use-map-address";
import { useStartAtTop } from "@/lib/use-start-at-top";
import { cn } from "@/lib/utils";

type ShopFormProps = {
  /** The shop to change. Without it, the form adds one. */
  shop?: AdminShop;
  categories: ShopCategory[];
  backHref: string;
  onDone: (message: string) => void;
};

export function ShopForm({
  shop,
  categories,
  backHref,
  onDone,
}: ShopFormProps) {
  const start = useStartAtTop<HTMLDivElement>();
  const element = useRef<HTMLFormElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const { running, failure, run } = useChange();
  // Made once, so that a second try changes the shop that the first one added.
  const [id] = useState(() => shop?.id ?? crypto.randomUUID());
  const [form, setForm] = useState(() => toShopForm(shop));
  const [hasOwnCode, setHasOwnCode] = useState(Boolean(shop));
  const [isMapOpen, setMapOpen] = useState(!shop);
  const [failedChecks, setFailedChecks] = useState(0);
  const fillIn = useMapAddress((update) =>
    setForm((old) => ({ ...old, address: update(old.address) })),
  );

  const checked = checkShop(form);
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

  function change(part: Partial<Form>) {
    setForm((old) => ({ ...old, ...part }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const ready = checked.shop;
    if (!ready) {
      setFailedChecks(failedChecks + 1);
      return;
    }
    void run("save", async () => {
      await saveShop(id, ready);
      onDone(shop ? "Saved" : "Shop added");
    });
  }

  return (
    <ListPage title={shop ? shop.name : "Add shop"} backHref={backHref}>
      <div ref={start} tabIndex={-1} className="outline-none">
        <form
          ref={element}
          noValidate
          onSubmit={submit}
          className="flex flex-col gap-4 p-4"
        >
          <div className={cn(CARD, "flex flex-col gap-6")}>
            <Input
              label="Name of the shop"
              name="shop-name"
              autoComplete="off"
              maxLength={60}
              value={form.name}
              onChange={(event) => {
                const name = event.target.value;
                change(hasOwnCode ? { name } : { name, code: toCode(name) });
              }}
              error={errors.name}
            />
            <div className="flex flex-col gap-2">
              <Input
                label="Code"
                name="shop-code"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={form.code}
                onChange={(event) => {
                  setHasOwnCode(true);
                  change({ code: event.target.value.toLowerCase() });
                }}
                error={errors.code}
              />
              <p className="text-body-sm wrap-anywhere text-fg-secondary">
                The shop shares the link /?shop={form.code || "code"}.
                {shop
                  ? " With another code, links shared before stop working."
                  : ""}
              </p>
            </div>
            <ChipGroup label="Category" error={errors.categoryId}>
              {categories.map((category, index) => (
                <Chip
                  key={category.id}
                  type="radio"
                  name="category"
                  checked={form.categoryId === category.id}
                  aria-invalid={
                    index === 0 && errors.categoryId ? true : undefined
                  }
                  onChange={() => change({ categoryId: category.id })}
                >
                  {category.name}
                </Chip>
              ))}
            </ChipGroup>
          </div>
          <div className={cn(CARD, "flex flex-col gap-6")}>
            <div className="flex flex-col gap-2">
              <PhoneInput
                label="Mobile number of the owner"
                name="owner-phone"
                autoComplete="off"
                value={form.ownerPhone}
                onChange={(ownerPhone) => change({ ownerPhone })}
                error={errors.ownerPhone}
              />
              <p className="text-body-sm text-fg-secondary">
                {shop
                  ? "With another number, the owner until now can no longer open this shop."
                  : "The owner logs in with it, and then sees the shop."}
              </p>
            </div>
            {isNamedOwner(shop, form.ownerPhone) ? null : (
              <Input
                label="Name of the owner (optional)"
                name="owner-name"
                autoComplete="off"
                maxLength={60}
                value={form.ownerName}
                onChange={(event) => change({ ownerName: event.target.value })}
              />
            )}
            <Input
              label="Subscription in rupees a month"
              name="amount"
              inputMode="decimal"
              autoComplete="off"
              value={form.amount}
              onChange={(event) => change({ amount: event.target.value })}
              error={errors.amount}
            />
          </div>
          <div className={cn(CARD, "flex flex-col gap-6")}>
            <Input
              label="Address of the shop"
              name="shop-address"
              autoComplete="off"
              value={form.address}
              onChange={(event) => change({ address: event.target.value })}
              error={errors.address}
            />
            {/* Closed for a shop that has a pin, so that scrolling does not move it. */}
            {isMapOpen ? (
              <PinMap
                box={map}
                pin={form.pin}
                error={errors.pin}
                onPin={(pin) => change({ pin })}
                onAddress={fillIn}
              />
            ) : (
              <Button variant="secondary" onClick={() => setMapOpen(true)}>
                <MapPin aria-hidden />
                Change the map pin
              </Button>
            )}
          </div>
          <div className={CARD}>
            <Switch
              label="Can book riders"
              hint="For orders that customers pay by UPI. It works with the delivery partners that are on in Settings."
              checked={form.canBookRiders}
              onChange={(event) =>
                change({ canBookRiders: event.target.checked })
              }
            />
          </div>
          <div className="flex flex-col gap-3">
            {failure ? (
              <p role="alert" className="text-body-md text-error">
                {failure}
              </p>
            ) : null}
            <Button type="submit" size="xl" loading={running !== undefined}>
              {shop ? "Save" : "Add shop"}
            </Button>
          </div>
        </form>
      </div>
    </ListPage>
  );
}
