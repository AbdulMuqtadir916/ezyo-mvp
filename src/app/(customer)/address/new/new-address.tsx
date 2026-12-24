"use client";

import * as Sentry from "@sentry/nextjs";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { CARD } from "@/components/card";
import { PinMap } from "@/components/pin-map";
import { SignedIn } from "@/components/signed-in";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { addAddress } from "@/lib/customer/addresses";
import {
  checkAddress,
  type AddressErrors,
  type AddressForm,
  type Pin,
} from "@/lib/customer/new-address";
import { describeError } from "@/lib/supabase/describe-error";
import { cn } from "@/lib/utils";

const empty: AddressForm = { label: "Home", address: "", landmark: "" };

export function NewAddress() {
  return (
    <SignedIn why="Log in to save your address.">
      {(profile) => <Form key={profile.id} profileId={profile.id} />}
    </SignedIn>
  );
}

function Form({ profileId }: { profileId: string }) {
  const router = useRouter();
  const [form, setForm] = useState(empty);
  const [pin, setPin] = useState<Pin | null>(null);
  const [errors, setErrors] = useState<AddressErrors>({});
  const [failed, setFailed] = useState<string>();
  const [saving, setSaving] = useState(false);
  const map = useRef<HTMLDivElement>(null);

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
      router.push("/");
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
          Move the map until the pin is on your building. Shops use it to see if
          they can deliver to you.
        </p>
        <PinMap
          box={map}
          pin={pin}
          error={errors.pin}
          onPin={(to) => {
            setPin(to);
            setErrors((old) => ({ ...old, pin: undefined }));
          }}
        />
      </div>
      <div className={cn(CARD, "flex flex-col gap-6")}>
        <Input
          label="Flat, building and street"
          name="address"
          autoComplete="street-address"
          value={form.address}
          onChange={(event) => change("address", event.target.value)}
          error={errors.address}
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
        Save address
      </Button>
    </form>
  );
}
