"use client";

import { useState } from "react";
import { QuestionSheet } from "@/app/shop/question-sheet";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import type { ShopCategory } from "@/lib/admin/categories";
import {
  addField,
  archiveField,
  checkField,
  deleteField,
  editField,
  FIELD_TYPES,
  toChoices,
  toFieldDraft,
  type FieldDraft,
  type FieldType,
  type ItemField,
} from "@/lib/admin/item-fields";

type FieldSheetProps = {
  id: string;
  /** Undefined for a new one. */
  field?: ItemField;
  categories: ShopCategory[];
  onSaved: () => void;
  onClose: () => void;
};

export function FieldSheet({
  id,
  field,
  categories,
  onSaved,
  onClose,
}: FieldSheetProps) {
  const showToast = useToast();
  const [draft, setDraft] = useState(() => toFieldDraft(field));
  const [question, setQuestion] = useState<"archive" | "restore" | "delete">();
  const change = (part: Partial<FieldDraft>) =>
    setDraft((old) => ({ ...old, ...part }));
  const problems = checkField(draft, field?.code);

  function done(what: string) {
    showToast(what);
    onSaved();
  }

  if (field && question) {
    return (
      <FieldQuestion
        key={question}
        field={field}
        question={question}
        onDone={done}
        onClose={onClose}
      />
    );
  }
  return (
    <QuestionSheet
      key="edit"
      title={field ? "Change field" : "Add field"}
      button="Save"
      save={
        Object.keys(problems).length === 0
          ? async () => {
              await (field ? editField(id, draft) : addField(id, draft));
              done("Saved");
            }
          : undefined
      }
      onClose={onClose}
    >
      {(isChecked) => (
        <>
          <Input
            label="Name"
            autoComplete="off"
            maxLength={40}
            value={draft.name}
            onChange={(event) => change({ name: event.target.value })}
            error={isChecked ? problems.name : undefined}
          />
          {field ? (
            <p className="text-body-md text-fg-secondary">
              Type: {FIELD_TYPES[field.field_type]}. It cannot be changed.
            </p>
          ) : (
            <ChipGroup label="Type (cannot be changed later)">
              {Object.entries(FIELD_TYPES).map(([type, label]) => (
                <Chip
                  key={type}
                  type="radio"
                  name="field-type"
                  checked={draft.type === type}
                  onChange={() => change({ type: type as FieldType })}
                >
                  {label}
                </Chip>
              ))}
            </ChipGroup>
          )}
          {draft.type === "choice" ? (
            <Input
              label="Choices, with a comma between them"
              autoComplete="off"
              placeholder="Mild, Medium, Hot"
              value={draft.choices}
              onChange={(event) => change({ choices: event.target.value })}
              error={isChecked ? problems.choices : undefined}
            />
          ) : null}
          {field && draft.type === "choice" ? (
            <div className="flex flex-col gap-2">
              <ChipGroup label="No longer offered">
                {toChoices(draft.choices).map((choice) => (
                  <Chip
                    key={choice}
                    type="checkbox"
                    checked={draft.retired.includes(choice)}
                    onChange={(event) =>
                      change({
                        retired: event.target.checked
                          ? [...draft.retired, choice]
                          : draft.retired.filter((one) => one !== choice),
                      })
                    }
                  >
                    {choice}
                  </Chip>
                ))}
              </ChipGroup>
              <p className="text-body-sm text-fg-secondary">
                Tap a choice that sellers cannot pick any more, such as an old
                rate. Items that have it keep it.
              </p>
            </div>
          ) : null}
          <Input
            label="Help for the seller (optional)"
            autoComplete="off"
            maxLength={200}
            value={draft.helpText}
            onChange={(event) => change({ helpText: event.target.value })}
          />
          {field?.code ? (
            <p className="text-body-md text-fg-secondary">
              For all shops. Ezyo needs this field, so it cannot be archived or
              deleted.
            </p>
          ) : (
            <Switch
              label="For all shops"
              checked={draft.isForAll}
              onChange={(event) => change({ isForAll: event.target.checked })}
            />
          )}
          {draft.isForAll ? null : (
            <ChipGroup
              label="Only for these kinds of shops"
              error={isChecked ? problems.categories : undefined}
            >
              {categories.map((category) => (
                <Chip
                  key={category.id}
                  type="checkbox"
                  checked={draft.categoryIds.includes(category.id)}
                  onChange={(event) =>
                    change({
                      categoryIds: event.target.checked
                        ? [...draft.categoryIds, category.id]
                        : draft.categoryIds.filter(
                            (one) => one !== category.id,
                          ),
                    })
                  }
                >
                  {category.name}
                </Chip>
              ))}
            </ChipGroup>
          )}
          <Switch
            label="Show to customers"
            hint="Off: only the shop and Ezyo see what is filled in."
            checked={draft.isShown}
            onChange={(event) => change({ isShown: event.target.checked })}
          />
          {field && !field.code ? (
            <div className="flex flex-col gap-3">
              <Button
                variant="secondary"
                onClick={() =>
                  setQuestion(field.archived_at ? "restore" : "archive")
                }
              >
                {field.archived_at ? "Restore field" : "Archive field"}
              </Button>
              <Button
                variant="destructive"
                onClick={() => setQuestion("delete")}
              >
                Delete field
              </Button>
            </div>
          ) : null}
        </>
      )}
    </QuestionSheet>
  );
}

const QUESTIONS = {
  archive: {
    button: "Archive",
    text: "Sellers and customers no longer see it. What is filled in stays, and you can restore it.",
    done: "Archived",
  },
  restore: {
    button: "Restore",
    text: "It is back in the form, with what was filled in before.",
    done: "Restored",
  },
  delete: {
    button: "Delete",
    text: "This cannot be undone. You can also archive it.",
    done: "Deleted",
  },
};

type FieldQuestionProps = {
  field: ItemField;
  question: keyof typeof QUESTIONS;
  onDone: (what: string) => void;
  onClose: () => void;
};

function FieldQuestion({
  field,
  question,
  onDone,
  onClose,
}: FieldQuestionProps) {
  const { button, text, done } = QUESTIONS[question];
  return (
    <QuestionSheet
      title={`${button} ${field.name}?`}
      button={button}
      isDestructive={question === "delete"}
      save={async () => {
        await (question === "delete"
          ? deleteField(field.id)
          : archiveField(field.id, question === "archive"));
        onDone(done);
      }}
      onClose={onClose}
    >
      {() => <p className="text-body-md text-fg-secondary">{text}</p>}
    </QuestionSheet>
  );
}
