"use client";

import { useRef, useState, type FormEvent } from "react";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetButtons } from "@/components/ui/sheet";
import type { SizeList } from "@/lib/shop/catalogue";
import { checkSizeList, saveSizeList, toSizes } from "@/lib/shop/size-list";
import { useChange } from "@/lib/use-change";

type CustomSizesProps = {
  /** The same on every try, so a double tap or a lost answer makes one list. */
  id: string;
  shopId: string;
  /** The lists to choose from already. */
  lists: SizeList[];
  /** The sheet can be closed before the answer is there, so the form has to know. */
  onSaving: (saving: boolean) => void;
  onSaved: (list: SizeList) => void;
  onClose: () => void;
};

/** For sizes that are in none of the lists. The shop can use them for every product. */
export function CustomSizes({
  id,
  shopId,
  lists,
  onSaving,
  onSaved,
  onClose,
}: CustomSizesProps) {
  const showToast = useToast();
  const { running, failure, run } = useChange();
  const closed = useRef(false);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const sizes = toSizes(text);
  const problems = checkSizeList(name, sizes, lists);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (problems.name || problems.sizes) return;
    onSaving(true);
    const saved = await run("list", async () =>
      onSaved(await saveSizeList(shopId, id, name, sizes)),
    );
    onSaving(false);
    // Someone who closed the sheet while it was saving can't see the message in it.
    if (!saved && closed.current) showToast(`${name} was not saved`);
  }

  function close() {
    closed.current = true;
    onClose();
  }

  return (
    <Sheet title="Your own sizes" onClose={close}>
      <p className="text-body-md text-fg-secondary">
        They are saved for your shop, so you can use them for other products
        too.
      </p>
      <form noValidate onSubmit={submit} className="flex flex-col gap-6">
        <Input
          label="Name, such as Bangles"
          autoComplete="off"
          maxLength={40}
          value={name}
          onChange={(event) => setName(event.target.value)}
          error={tried ? problems.name : undefined}
        />
        <div className="flex flex-col gap-2">
          <Input
            label="Sizes, with a comma between them"
            autoComplete="off"
            placeholder="2.2, 2.4, 2.6"
            value={text}
            onChange={(event) => setText(event.target.value)}
            error={tried ? problems.sizes : undefined}
          />
          {sizes.length > 0 ? (
            <p className="text-body-sm wrap-break-word text-fg-secondary">
              {sizes.length === 1 ? "1 size: " : `${sizes.length} sizes: `}
              {sizes.join(" · ")}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col gap-3">
          {failure ? (
            <p role="alert" className="text-body-md text-error">
              {failure}
            </p>
          ) : null}
          <SheetButtons>
            <Button variant="secondary" onClick={close}>
              Cancel
            </Button>
            <Button type="submit" loading={running !== undefined}>
              Save and use
            </Button>
          </SheetButtons>
        </div>
      </form>
    </Sheet>
  );
}
