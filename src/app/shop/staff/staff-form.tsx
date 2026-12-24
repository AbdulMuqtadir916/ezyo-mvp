"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CARD } from "@/components/card";
import { ListPage } from "@/components/list-page";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toInternationalPhone } from "@/lib/phone";
import type { MyShop } from "@/lib/shop/my-shop";
import {
  addStaff,
  BOXES,
  changeStaff,
  removeStaff,
  ROLES,
  tick,
  type StaffMember,
} from "@/lib/shop/staff";
import { useChange } from "@/lib/use-change";
import { useStartAtTop } from "@/lib/use-start-at-top";
import { cn } from "@/lib/utils";
import { QuestionSheet } from "../question-sheet";

type StaffFormProps = {
  shop: MyShop;
  /** Who to change. Without it, the form adds someone. */
  member?: StaffMember;
  backHref: string;
  onDone: (message: string) => void;
};

export function StaffForm({ shop, member, backHref, onDone }: StaffFormProps) {
  const start = useStartAtTop<HTMLDivElement>();
  const form = useRef<HTMLFormElement>(null);
  const { running, failure, run } = useChange();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState(member?.role);
  const [boxes, setBoxes] = useState(member?.boxes ?? []);
  const [failedChecks, setFailedChecks] = useState(0);
  const [isRemoving, setRemoving] = useState(false);

  const fullPhone = toInternationalPhone(phone);
  // Stay quiet until the first try. After that, messages go as soon as they are fixed.
  const isChecked = failedChecks > 0;

  useEffect(() => {
    if (failedChecks === 0) return;
    form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [failedChecks]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (role && member) {
      void run("save", async () => {
        await changeStaff(member.id, role, boxes);
        onDone("Saved");
      });
    } else if (role && name.trim() && fullPhone) {
      void run("save", async () => {
        await addStaff(shop.id, { name, phone: fullPhone }, role, boxes);
        onDone("Staff added");
      });
    } else {
      setFailedChecks(failedChecks + 1);
    }
  }

  return (
    <>
      <ListPage
        title={member ? "Change staff" : "Add staff"}
        backHref={backHref}
      >
        <div ref={start} tabIndex={-1} className="outline-none">
          <form
            ref={form}
            noValidate
            onSubmit={submit}
            className="flex flex-col gap-4 p-4"
          >
            {member ? (
              <div className={cn(CARD, "wrap-anywhere")}>
                {member.name ? (
                  <p className="text-heading-md">{member.name}</p>
                ) : null}
                <p className="text-body-lg">{member.phone}</p>
              </div>
            ) : (
              <div className={cn(CARD, "flex flex-col gap-6")}>
                <p className="text-body-md text-fg-secondary">
                  They log in with this mobile number, and then see your shop.
                </p>
                <Input
                  label="Name"
                  name="staff-name"
                  autoComplete="off"
                  maxLength={60}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  error={
                    isChecked && !name.trim() ? "Enter their name." : undefined
                  }
                />
                <Input
                  label="Mobile number"
                  name="staff-phone"
                  type="tel"
                  autoComplete="off"
                  placeholder="98765 43210"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  error={
                    isChecked && !fullPhone
                      ? "Enter a valid mobile number, such as 98765 43210."
                      : undefined
                  }
                />
              </div>
            )}

            <div className={cn(CARD, "flex flex-col gap-6")}>
              <ChipGroup
                label="Role"
                error={isChecked && !role ? "Choose a role." : undefined}
              >
                {ROLES.map((one, index) => (
                  <Chip
                    key={one.role}
                    type="radio"
                    name="role"
                    checked={role === one.role}
                    aria-invalid={
                      index === 0 && isChecked && !role ? true : undefined
                    }
                    onChange={() => {
                      setRole(one.role);
                      setBoxes(one.boxes);
                    }}
                  >
                    {one.label}
                  </Chip>
                ))}
              </ChipGroup>

              {role ? (
                <fieldset>
                  <legend className="mb-2 text-label-md text-fg-secondary">
                    What they may do
                  </legend>
                  <div className="flex flex-col gap-3">
                    {BOXES.map(({ box, label, hint }) => (
                      <Switch
                        key={box}
                        label={label}
                        hint={hint}
                        checked={boxes.includes(box)}
                        onChange={(event) =>
                          setBoxes(tick(boxes, box, event.target.checked))
                        }
                      />
                    ))}
                  </div>
                </fieldset>
              ) : null}
            </div>

            <div className="flex flex-col gap-3">
              {failure ? (
                <p role="alert" className="text-body-md text-error">
                  {failure}
                </p>
              ) : null}
              <Button type="submit" size="xl" loading={running !== undefined}>
                {member ? "Save" : "Add staff"}
              </Button>
              {member ? (
                <Button variant="destructive" onClick={() => setRemoving(true)}>
                  Remove from shop
                </Button>
              ) : null}
            </div>
          </form>
        </div>
      </ListPage>
      {/* It has a form of its own, which can't be inside this one. */}
      {isRemoving && member ? (
        <QuestionSheet
          title={`Remove ${member.name ?? member.phone}?`}
          button="Remove from shop"
          isDestructive
          save={async () => {
            await removeStaff(member.id);
            onDone("Removed from your shop");
          }}
          onClose={() => setRemoving(false)}
        >
          {() => (
            <p className="text-body-md text-fg-secondary">
              They can no longer open {shop.name}. You can add them again later.
            </p>
          )}
        </QuestionSheet>
      ) : null}
    </>
  );
}
