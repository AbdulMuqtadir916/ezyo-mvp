"use client";

import { Ruler } from "lucide-react";
import { useState } from "react";
import { QuestionSheet } from "@/app/shop/question-sheet";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Chip, ChipGroup } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { loadShopCategories, type ShopCategory } from "@/lib/admin/categories";
import { deletePreset, loadPresets, savePreset } from "@/lib/admin/size-lists";
import type { SizeList } from "@/lib/shop/catalogue";
import { checkSizeList, toSizes } from "@/lib/shop/size-list";
import { useLoad } from "@/lib/use-load";
import { AdminList } from "../admin-list";

/** The size lists of Ezyo. The ones that shops make themselves are not in it. */
export function SizeLists() {
  const loaded = useLoad("size lists", async () => {
    const [lists, categories] = await Promise.all([
      loadPresets(),
      loadShopCategories(),
    ]);
    return { lists, categories };
  });
  const [opened, setOpened] = useState<SizeList>();
  const categories = loaded.data?.categories ?? [];

  return (
    <>
      <AdminList
        title="Size lists"
        things="size lists"
        icon={Ruler}
        loaded={
          loaded.status === "ready"
            ? { ...loaded, data: loaded.data.lists }
            : loaded
        }
        addLabel="Add"
        onAdd={() =>
          setOpened({
            id: crypto.randomUUID(),
            name: "",
            values: [],
            owner_shop_id: null,
            linked_shop_category_ids: [],
          })
        }
        onOpen={setOpened}
        row={({ name, values }) => ({ title: name, text: values.join(" · ") })}
      />
      {opened ? (
        <SizeListSheet
          key={opened.id}
          list={opened}
          others={loaded.data?.lists.filter(({ id }) => id !== opened.id) ?? []}
          categories={categories}
          onSaved={loaded.reload}
          onClose={() => setOpened(undefined)}
        />
      ) : null}
    </>
  );
}

type SizeListSheetProps = {
  /** Without a name, it is a new one. */
  list: SizeList;
  others: SizeList[];
  categories: ShopCategory[];
  onSaved: () => void;
  onClose: () => void;
};

function SizeListSheet({
  list,
  others,
  categories,
  onSaved,
  onClose,
}: SizeListSheetProps) {
  const showToast = useToast();
  const [name, setName] = useState(list.name);
  const [text, setText] = useState(list.values.join(", "));
  const [linked, setLinked] = useState(list.linked_shop_category_ids);
  const [isDeleting, setDeleting] = useState(false);
  const sizes = toSizes(text);
  const problems = checkSizeList(name, sizes, others);

  if (isDeleting) {
    return (
      <QuestionSheet
        key="delete"
        title={`Delete ${list.name}?`}
        button="Delete"
        isDestructive
        save={async () => {
          await deletePreset(list.id);
          showToast("Deleted");
          onSaved();
        }}
        onClose={onClose}
      >
        {() => (
          <p className="text-body-md text-fg-secondary">
            This only works when no product uses it.
          </p>
        )}
      </QuestionSheet>
    );
  }
  return (
    <QuestionSheet
      key="edit"
      title={list.name ? "Change size list" : "Add size list"}
      button="Save"
      save={
        problems.name || problems.sizes
          ? undefined
          : async () => {
              await savePreset(
                {
                  id: list.id,
                  name,
                  values: sizes,
                  // A category that was deleted since then falls out.
                  linked_shop_category_ids: categories
                    .map(({ id }) => id)
                    .filter((id) => linked.includes(id)),
                },
                list.values,
              );
              showToast("Saved");
              onSaved();
            }
      }
      onClose={onClose}
    >
      {(isChecked) => (
        <>
          <Input
            label="Name"
            autoComplete="off"
            maxLength={40}
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={isChecked ? problems.name : undefined}
          />
          <Input
            label="Sizes, with a comma between them"
            autoComplete="off"
            placeholder="S, M, L, XL"
            value={text}
            onChange={(event) => setText(event.target.value)}
            error={isChecked ? problems.sizes : undefined}
          />
          <ChipGroup label="Shown first to shops in">
            {categories.map((category) => (
              <Chip
                key={category.id}
                type="checkbox"
                checked={linked.includes(category.id)}
                onChange={(event) =>
                  setLinked(
                    event.target.checked
                      ? [...linked, category.id]
                      : linked.filter((id) => id !== category.id),
                  )
                }
              >
                {category.name}
              </Chip>
            ))}
          </ChipGroup>
          {list.name ? (
            <Button
              variant="destructive"
              className="bg-app"
              onClick={() => setDeleting(true)}
            >
              Delete size list
            </Button>
          ) : null}
        </>
      )}
    </QuestionSheet>
  );
}
