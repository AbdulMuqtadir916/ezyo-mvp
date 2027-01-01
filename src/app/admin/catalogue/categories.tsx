"use client";

import { ArrowUpDown, Shapes, Store } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { PhotoPicker } from "@/app/shop/products/photo-picker";
import { ReorderLevel } from "@/app/shop/products/reorder-list";
import { QuestionSheet } from "@/app/shop/question-sheet";
import { useToast } from "@/components/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import {
  categoryNameProblem,
  deleteShopCategory,
  loadShopCategories,
  newShopCategory,
  saveCategoryOrder,
  saveShopCategory,
  type ShopCategory,
} from "@/lib/admin/categories";
import { categoryImage } from "@/lib/customer/category-image";
import { savedPhoto, type Photo } from "@/lib/shop/photos";
import { useLoad } from "@/lib/use-load";
import { AdminList } from "../admin-list";

const TITLE = "Shop categories";
/** The largest place for it is the card of a shop. */
const PICTURE_SIDE = 600;

export function ShopCategories() {
  const showToast = useToast();
  const categories = useLoad("categories", loadShopCategories);
  const [opened, setOpened] = useState<ShopCategory>();
  const [sorting, setSorting] = useState<ShopCategory[]>();

  // It ends when the list is loaded again, so the old order does not flash by.
  if (sorting && sorting === categories.data) {
    return (
      <ReorderLevel
        title={TITLE}
        items={sorting}
        onSave={async (order) => {
          await saveCategoryOrder(order);
          showToast("Order saved");
          categories.reload();
        }}
        onCancel={() => setSorting(undefined)}
      />
    );
  }

  return (
    <>
      <AdminList
        title={TITLE}
        backHref="/admin"
        backToLast
        things="categories"
        icon={Shapes}
        loaded={categories}
        addLabel="Add"
        onAdd={() => setOpened(newShopCategory(categories.data ?? []))}
        onOpen={setOpened}
        row={(category) => ({
          title: category.name,
          text: category.is_hidden ? (
            <Badge variant="closed">Hidden</Badge>
          ) : undefined,
          picture: <Picture category={category} />,
        })}
        top={
          <div className="flex items-center justify-between gap-3 px-4 pt-1">
            <p className="text-body-md text-fg-secondary">
              Customers see them in this order.
            </p>
            <Button
              variant="tertiary"
              size="md"
              className="-mr-4 shrink-0 px-4"
              onClick={() => setSorting(categories.data)}
            >
              <ArrowUpDown aria-hidden />
              Reorder
            </Button>
          </div>
        }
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

function Picture({ category }: { category: ShopCategory }) {
  const image = categoryImage(category.name, category.image_url);
  return (
    <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-2">
      {image ? (
        <Image
          src={image}
          alt=""
          width={56}
          height={56}
          unoptimized
          className="size-full object-cover"
        />
      ) : (
        <Store aria-hidden className="size-6" />
      )}
    </span>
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
  const [words, setWords] = useState(category.find_words.join(", "));
  const [isShown, setShown] = useState(!category.is_hidden);
  const [photos, setPhotos] = useState<Photo[]>(() =>
    category.image_url ? [savedPhoto(category.image_url)] : [],
  );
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
          await deleteShopCategory(category);
          showToast("Deleted");
          onSaved();
        }}
        onClose={onClose}
      >
        {() => (
          <p className="text-body-md text-fg-secondary">
            This only works when no shop is in it. You can also hide it.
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
              await saveShopCategory(category, {
                name,
                words,
                isShown,
                photo: photos[0],
              });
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
          <PhotoPicker
            label="Picture"
            max={1}
            longestSide={PICTURE_SIDE}
            photos={photos}
            onAdd={(added) => setPhotos((old) => [...old, ...added])}
            onRemove={(id) =>
              setPhotos((old) => old.filter((photo) => photo.id !== id))
            }
          />
          <Switch
            label="Show it"
            hint="Off: customers do not see it as a category, and a new shop cannot get it. Shops that are in it stay open."
            checked={isShown}
            onChange={(event) => setShown(event.target.checked)}
          />
          <div className="flex flex-col gap-2">
            <Input
              label="Words that find it (optional)"
              autoComplete="off"
              autoCapitalize="none"
              maxLength={200}
              value={words}
              onChange={(event) => setWords(event.target.value)}
            />
            <p className="text-body-sm text-fg-secondary">
              With commas, such as “dairy, milk”. When no shop nearby is in this
              category, customers see shops that sell something in a category
              with one of these words.
            </p>
          </div>
          {category.name ? (
            <Button variant="destructive" onClick={() => setDeleting(true)}>
              Delete category
            </Button>
          ) : null}
        </>
      )}
    </QuestionSheet>
  );
}
