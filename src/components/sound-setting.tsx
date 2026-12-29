"use client";

import { ChevronRight, CircleCheck, Play, Volume2 } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { QuestionSheet } from "@/app/shop/question-sheet";
import { CARD, CARD_LINK, IconCircle } from "@/components/card";
import { useToast } from "@/components/toast";
import { SOUNDS, type SoundId } from "@/lib/sounds";
import {
  chooseSound,
  SOUNDS_FOR,
  stopTrying,
  tryOut,
  useCanRing,
  useChosenSound,
  type Side,
} from "@/lib/use-sound";
import { cn } from "@/lib/utils";

const WHEN: Record<Side, string> = {
  shop: "You hear it when your shop gets an order while Ezyo is open.",
  customer: "You hear it when your order changes while Ezyo is open.",
};

type SoundSettingProps = { side: Side; title: string };

/** What this side hears while Ezyo is open, and the way to change it. */
export function SoundSetting({ side, title }: SoundSettingProps) {
  const chosen = useChosenSound(side);
  const [isChoosing, setChoosing] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setChoosing(true)}
        className={cn(
          CARD,
          CARD_LINK,
          "flex min-h-20 w-full items-center gap-3 text-left",
        )}
      >
        <IconCircle icon={Volume2} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="text-heading-sm">{title}</span>
          <span className="text-body-md text-fg-secondary">
            {SOUNDS[chosen].name}
          </span>
        </span>
        <ChevronRight aria-hidden className="size-5 shrink-0" />
      </button>
      {isChoosing ? (
        <SoundSheet
          side={side}
          title={title}
          start={chosen}
          onClose={() => setChoosing(false)}
        />
      ) : null}
    </>
  );
}

type SoundSheetProps = SoundSettingProps & {
  start: SoundId;
  onClose: () => void;
};

function SoundSheet({ side, title, start, onClose }: SoundSheetProps) {
  const name = useId();
  const [picked, setPicked] = useState(start);
  const showToast = useToast();
  // Only while the sheet is open, for someone who hears nothing from Ezyo otherwise.
  useCanRing(true);
  // The alarm is long and would go on after the sheet has closed.
  useEffect(() => stopTrying, []);

  return (
    <QuestionSheet
      title={title}
      button="Save"
      save={async () => chooseSound(side, picked)}
      onClose={onClose}
    >
      {() => (
        <>
          <p className="text-body-md text-fg-secondary">
            {WHEN[side]} With Ezyo closed, your phone plays its own notification
            sound.
          </p>
          <fieldset className="flex flex-col gap-3">
            <legend className="sr-only">Tap a sound to hear it</legend>
            {SOUNDS_FOR[side].map((id) => (
              <label
                key={id}
                className="group flex items-center gap-3 rounded-lg border border-line bg-surface-1 p-3 has-checked:border-line-primary has-checked:bg-primary-50 has-focus-visible:ring-2"
              >
                <input
                  type="radio"
                  name={name}
                  checked={picked === id}
                  onChange={() => setPicked(id)}
                  // Also when it is picked already, to hear it again.
                  onClick={() =>
                    tryOut(id).catch(() =>
                      showToast(
                        "Could not load this sound. Check your connection.",
                      ),
                    )
                  }
                  className="sr-only"
                />
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-100">
                  <Play aria-hidden className="size-5 text-fg-brand" />
                </span>
                <span className="min-w-0 flex-1 text-heading-sm">
                  {SOUNDS[id].name}
                </span>
                <CircleCheck
                  aria-hidden
                  className="invisible size-6 shrink-0 text-fg-brand group-has-checked:visible"
                />
              </label>
            ))}
          </fieldset>
        </>
      )}
    </QuestionSheet>
  );
}
