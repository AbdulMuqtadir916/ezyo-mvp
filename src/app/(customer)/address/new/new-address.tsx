"use client";

import * as Sentry from "@sentry/nextjs";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { CARD } from "@/components/card";
import { PinMap } from "@/components/pin-map";
import { SignedIn } from "@/components/signed-in";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addAddress, loadAddresses } from "@/lib/customer/addresses";
import {
  checkAddress,
  type AddressErrors,
  type AddressForm,
  type Pin,
} from "@/lib/customer/new-address";
import { onTheWay } from "@/lib/customer/on-the-way";
import {
  placeKey,
  toPin,
  toPlace,
  usePicked,
  type Picked,
} from "@/lib/customer/place";
import { describeError } from "@/lib/supabase/describe-error";
import { useLoad } from "@/lib/use-load";
import { useMapAddress } from "@/lib/use-map-address";
import { cn } from "@/lib/utils";
import { useAfterAddress } from "../use-after-address";

const empty: AddressForm = {
  label: "Home",
  flat: "",
  area: "",
  landmark: "",
};

export function NewAddress() {
  const picked = usePicked();
  return (
    <SignedIn why="Sign in to save your address.">
      {({ id }) => (
        <Form
          // Another place starts another form.
          key={`${id} ${picked && placeKey(toPlace(picked))}`}
          profileId={id}
          picked={picked}
        />
      )}
    </SignedIn>
  );
}

type FormProps = {
  profileId: string;
  /** What someone picked before there was an address. Then only the flat is missing. */
  picked: Picked | null;
};

function Form({ profileId, picked }: FormProps) {
  const { orderAt, goOn } = useAfterAddress();
  const [form, setForm] = useState({ ...empty, area: picked?.area ?? "" });
  const [pin, setPin] = useState<Pin | null>(picked && toPin(picked));
  const [errors, setErrors] = useState<AddressErrors>({});
  const [failed, setFailed] = useState<string>();
  const [saving, setSaving] = useState(false);
  const map = useRef<HTMLDivElement>(null);
  const fillIn = useMapAddress(
    (update) => setForm((old) => ({ ...old, area: update(old.area) })),
    picked?.area,
  );

  function change(field: keyof AddressForm, value: string) {
    setForm((old) => ({ ...old, [field]: value }));
    setErrors((old) => ({ ...old, [field]: undefined }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const checked = checkAddress(form, pin);
    setErrors(checked.errors ?? {});
    setFailed(undefined);
    if (!checked.address) {
      // The map is at the top and the button at the bottom.
      if (checked.errors.pin) {
        map.current?.focus({ preventScroll: true });
        map.current?.scrollIntoView({ block: "center" });
      }
      return;
    }

    setSaving(true);
    try {
      await addAddress(profileId, checked.address);
      // Next.js keeps this page's state, so clear it for the next address.
      setForm(empty);
      setPin(null);
      goOn();
    } catch (reason) {
      const { message, unexpected } = describeError(reason);
      if (unexpected) Sentry.captureException(reason);
      setFailed(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form noValidate onSubmit={save} className="flex flex-col gap-4 p-4">
      <div className={cn(CARD, "flex flex-col gap-4")}>
        <p className="text-body-md text-fg-secondary">
          Search, or move the map until the pin is on your building. Shops use
          it to see if they can deliver to you.
        </p>
        <PinMap
          box={map}
          pin={pin}
          error={errors.pin}
          onAddress={(found) => {
            fillIn(found);
            if (found) setErrors((old) => ({ ...old, area: undefined }));
          }}
          onPin={(to) => {
            setPin(to);
            setErrors((old) => ({ ...old, pin: undefined }));
          }}
        />
      </div>
      <div className={cn(CARD, "flex flex-col gap-6")}>
        <Input
          label="Flat or house, and building"
          name="flat"
          autoComplete="address-line1"
          placeholder="12, Green Towers"
          value={form.flat}
          onChange={(event) => change("flat", event.target.value)}
          error={errors.flat}
        />
        <Input
          label="Street and area"
          name="area"
          autoComplete="address-line2"
          value={form.area}
          onChange={(event) => change("area", event.target.value)}
          error={errors.area}
        />
        <Input
          label="Landmark (optional)"
          name="landmark"
          value={form.landmark}
          onChange={(event) => change("landmark", event.target.value)}
        />
        <Input
          label="Name of this address"
          name="label"
          value={form.label}
          onChange={(event) => change("label", event.target.value)}
          error={errors.label}
        />
      </div>
      {failed ? (
        <p role="alert" className="text-label-sm text-error">
          {failed}
        </p>
      ) : null}
      <Button type="submit" size="xl" loading={saving}>
        {orderAt ? "Save and go to checkout" : "Save address"}
      </Button>
      {orderAt ? <SavedInstead shopId={orderAt} profileId={profileId} /> : null}
    </form>
  );
}

type SavedInsteadProps = { shopId: string; profileId: string };

/** The other way on, for someone who has an address somewhere else. */
function SavedInstead({ shopId, profileId }: SavedInsteadProps) {
  const addresses = useLoad(profileId, loadAddresses);
  if (!addresses.data?.chosen) return null;
  return (
    <Button asChild variant="tertiary">
      <Link href={onTheWay("/address", shopId)} replace>
        Use a saved address
      </Link>
    </Button>
  );
}
