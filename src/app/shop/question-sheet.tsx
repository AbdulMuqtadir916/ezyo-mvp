"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetButtons } from "@/components/ui/sheet";
import { useChange } from "@/lib/use-change";
import { useDoubleTap } from "@/lib/use-double-tap";

type QuestionSheetProps = {
  title: string;
  /** The text on the button. */
  button: string;
  /** The text on the button that changes nothing. */
  cancel?: string;
  /** Something ends or goes away. */
  isDestructive?: boolean;
  /** Undefined while the answer is not complete. */
  save: (() => Promise<unknown>) | undefined;
  onClose: () => void;
  /** Say what is missing once it is checked. */
  children: (isChecked: boolean) => ReactNode;
};

/** Asks one question before something is saved. It closes when that worked. */
export function QuestionSheet({
  title,
  button,
  cancel = "Cancel",
  isDestructive,
  save,
  onClose,
  children,
}: QuestionSheetProps) {
  const { running, failure, run } = useChange();
  const [isChecked, setChecked] = useState(false);
  const isDoubleTap = useDoubleTap();

  async function submit(event: FormEvent) {
    event.preventDefault();
    const form = event.currentTarget;
    if (isDoubleTap()) return;
    setChecked(true);
    // Closed while it was saving? Then a sheet that is open by now is another one.
    if (save && (await run("save", save)) && form.isConnected) onClose();
  }

  return (
    <Sheet title={title} onClose={onClose}>
      <form
        noValidate
        onSubmit={(event) => void submit(event)}
        className="flex flex-col gap-4"
      >
        {children(isChecked)}
        {failure ? (
          <p role="alert" className="text-body-md text-error">
            {failure}
          </p>
        ) : null}
        <SheetButtons>
          <Button variant="secondary" onClick={onClose}>
            {cancel}
          </Button>
          <Button
            type="submit"
            variant={isDestructive ? "destructive" : "primary"}
            loading={running !== undefined}
          >
            {button}
          </Button>
        </SheetButtons>
      </form>
    </Sheet>
  );
}
