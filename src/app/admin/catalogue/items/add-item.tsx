"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { PhotoPicker } from "@/app/shop/products/photo-picker";
import { CARD } from "@/components/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import {
  checkItemDraft,
  findSameName,
  listNodeAdder,
  nextDraft,
  type ItemDraft,
} from "@/lib/admin/ezyo-lists";
import type { SizeList } from "@/lib/shop/catalogue";
import type { Photo } from "@/lib/shop/photos";
import { useChange } from "@/lib/use-change";
import { cn } from "@/lib/utils";
import { ItemFields } from "./item-fields";

type AddItemProps = {
  listId: string;
  parentId: string | null;
  /** What is filled in for the first one. */
  start: ItemDraft;
  sizeLists: SizeList[];
  onAdded: () => void;
};

/** For a wide screen. Enter saves the item and is ready for the next one. */
export function AddItemForm(props: AddItemProps) {
  return (
    <section aria-label="Add an item" className={CARD}>
      <Fields {...props} isWide />
    </section>
  );
}

/** The same on a phone. It stays open until the person closes it. */
export function AddItemSheet({
  onClose,
  ...props
}: AddItemProps & { onClose: () => void }) {
  return (
    <Sheet title="Add items" onClose={onClose}>
      <Fields {...props} onClose={onClose} />
    </Sheet>
  );
}

function Fields({
  listId,
  parentId,
  start,
  sizeLists,
  onAdded,
  isWide = false,
  onClose,
}: AddItemProps & { isWide?: boolean; onClose?: () => void }) {
  const { running, failure, run } = useChange();
  const [draft, setDraft] = useState(start);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [newId, setNewId] = useState(() => crypto.randomUUID());
  const [add] = useState(listNodeAdder);
  const [failedChecks, setFailedChecks] = useState(0);
  const [added, setAdded] = useState("");
  /** Another item has this name. Saving once more adds it anyway. */
  const [same, setSame] = useState<{ typed: string; place: string }>();
  const form = useRef<HTMLFormElement>(null);
  const nameField = useRef<HTMLInputElement>(null);

  const checked = checkItemDraft(draft);
  const problems = (failedChecks > 0 && checked.problems) || {};
  const name = draft.name.trim();
  const warning = same?.typed === name ? same : undefined;

  useEffect(() => {
    if (failedChecks === 0) return;
    form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [failedChecks]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (running) return;
    const { details } = checked;
    if (!details) {
      setFailedChecks((count) => count + 1);
      return;
    }
    let isAdded = false;
    await run("add", async () => {
      if (!warning) {
        const other = await findSameName(listId, name, newId);
        if (other) {
          setSame({ typed: name, place: other.place });
          return;
        }
      }
      await add({ id: newId, listId, parentId, name, details, photos });
      isAdded = true;
    });
    if (!isAdded) return;
    setAdded(name);
    setDraft(nextDraft);
    setPhotos([]);
    setNewId(crypto.randomUUID());
    setFailedChecks(0);
    nameField.current?.focus();
    onAdded();
  }

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(event) => void submit(event)}
      className="flex flex-col gap-4"
    >
      <div className={cn(isWide && "flex items-start gap-3")}>
        <div className="flex-1">
          <Input
            ref={nameField}
            label={isWide ? "New item" : "Name"}
            placeholder={
              isWide ? "Type a complete name and press Enter" : undefined
            }
            autoComplete="off"
            maxLength={80}
            readOnly={running !== undefined}
            value={draft.name}
            onChange={(event) =>
              setDraft((old) => ({ ...old, name: event.target.value }))
            }
            error={problems.name}
          />
        </div>
        {isWide ? (
          <Button
            type="submit"
            className="mt-6.5"
            loading={running !== undefined}
          >
            {warning ? "Add anyway" : "Add"}
          </Button>
        ) : null}
      </div>
      {warning ? (
        <p role="alert" className="text-body-md text-error">
          “{name}” is in this list already, in {warning.place}. Save again to
          add it anyway.
        </p>
      ) : null}
      {failure ? (
        <p role="alert" className="text-body-md text-error">
          {failure}
        </p>
      ) : null}
      <p
        role="status"
        className={cn(
          "text-body-md text-fg-secondary",
          (!added || warning) && "sr-only",
        )}
      >
        {added && !warning ? `${added} is added as a draft.` : ""}
      </p>
      <ItemFields
        draft={draft}
        problems={problems}
        // What is typed during a save would be lost. Not disabled: that would take the focus away.
        change={(part) => {
          if (!running) setDraft((old) => ({ ...old, ...part }));
        }}
        sizeLists={sizeLists}
      />
      {isWide ? null : (
        <>
          <fieldset disabled={running !== undefined} className="min-w-0">
            <PhotoPicker
              label="Photo, optional"
              max={1}
              photos={photos}
              onAdd={(more) => setPhotos((old) => [...old, ...more])}
              onRemove={(id) =>
                setPhotos((old) => old.filter((photo) => photo.id !== id))
              }
            />
          </fieldset>
          <div className="flex flex-col gap-3">
            <Button type="submit" loading={running !== undefined}>
              {warning ? "Add anyway" : "Save and add another"}
            </Button>
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          </div>
        </>
      )}
    </form>
  );
}
