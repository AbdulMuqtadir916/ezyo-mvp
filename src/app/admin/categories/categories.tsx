"use client";

import { Shapes } from "lucide-react";
import { useState } from "react";
import { QuestionSheet } from "@/app/shop/question-sheet";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  categoryNameProblem,
  deleteShopCategory,
  loadShopCategories,
  saveShopCategory,
  type ShopCategory,
} from "@/lib/admin/categories";
import { useLoad } from "@/lib/use-load";
import { AdminList } from "../admin-list";

export function ShopCategories() {
  const categories = useLoad("categories", loadShopCategories);
  const [opened, setOpened] = useState<ShopCategory>();

  return (
    <>
      <AdminList
        title="Shop categories"
        things="categories"
        icon={Shapes}
        loaded={categories}
        addLabel="Add"
        onAdd={() => setOpened({ id: crypto.randomUUID(), name: "" })}
        onOpen={setOpened}
        row={({ name }) => ({ title: name })}
      />
      {opened ? (
        <CategorySheet
          key={opened.id}
          category={opened}
          others={(categories.data ?? [])
            .filter(({ id }) => id !== opened.id)
            .map(({ name }) => name)}
          onSaved={categories.reload}
          onClose={() => setOpened(undefined)}
        />
      ) : null}
    </>
  );
}

type CategorySheetProps = {
  /** Without a name, it is a new one. */
  category: ShopCategory;
  /** The names of the other ones. */
  others: string[];
  onSaved: () => void;
  onClose: () => void;
};

function CategorySheet({
  category,
  others,
  onSaved,
  onClose,
}: CategorySheetProps) {
  const showToast = useToast();
  const [name, setName] = useState(category.name);
  const [isDeleting, setDeleting] = useState(false);
  const problem = categoryNameProblem(name, others);

  if (isDeleting) {
    return (
      <QuestionSheet
        key="delete"
        title={`Delete ${category.name}?`}
        button="Delete"
        isDestructive
        save={async () => {
          await deleteShopCategory(category.id);
          showToast("Deleted");
          onSaved();
        }}
        onClose={onClose}
      >
        {() => (
          <p className="text-body-md text-fg-secondary">
            This only works when no shop is in it.
          </p>
        )}
      </QuestionSheet>
    );
  }
  return (
    <QuestionSheet
      key="edit"
      title={category.name ? "Change category" : "Add category"}
      button="Save"
      save={
        !problem
          ? async () => {
              await saveShopCategory({ id: category.id, name });
              showToast("Saved");
              onSaved();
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
            value={name}
            onChange={(event) => setName(event.target.value)}
            error={isChecked ? problem : undefined}
          />
          {category.name ? (
            <Button
              variant="destructive"
              className="bg-app"
              onClick={() => setDeleting(true)}
            >
              Delete category
            </Button>
          ) : null}
        </>
      )}
    </QuestionSheet>
  );
}
