"use client";

import { ArrowUpDown, ListPlus } from "lucide-react";
import { useState } from "react";
import { ReorderLevel } from "@/app/shop/products/reorder-list";
import { useToast } from "@/components/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { loadShopCategories, type ShopCategory } from "@/lib/admin/categories";
import {
  FIELD_TYPES,
  loadItemFields,
  saveFieldOrder,
  type ItemField,
} from "@/lib/admin/item-fields";
import { useLoad } from "@/lib/use-load";
import { AdminList } from "../../admin-list";
import { CatalogueNav } from "../catalogue-nav";
import { FieldSheet } from "./field-sheet";

const TITLE = "Fields";

async function load() {
  const [fields, categories] = await Promise.all([
    loadItemFields(),
    loadShopCategories(),
  ]);
  return { fields, categories };
}

/** The details of an item that sellers fill in, on top of its name, photo and price. */
export function ItemFieldsPage() {
  const showToast = useToast();
  const loaded = useLoad("item-fields", load);
  const [opened, setOpened] = useState<{ id: string; field?: ItemField }>();
  const [sorting, setSorting] = useState<ItemField[]>();
  const categories = loaded.data?.categories ?? [];

  // It ends when the list is loaded again, so the old order does not flash by.
  if (sorting && sorting === loaded.data?.fields) {
    return (
      <ReorderLevel
        title={TITLE}
        items={sorting.filter((field) => !field.archived_at)}
        onSave={async (order) => {
          await saveFieldOrder(order);
          showToast("Order saved");
          loaded.reload();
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
        things="fields"
        icon={ListPlus}
        loaded={loaded.data ? { ...loaded, data: loaded.data.fields } : loaded}
        addLabel="Add"
        onAdd={() => setOpened({ id: crypto.randomUUID() })}
        onOpen={(field) => setOpened({ id: field.id, field })}
        row={(field) => ({
          title: field.name,
          text: <FieldFacts field={field} categories={categories} />,
        })}
        top={
          <>
            <CatalogueNav current="fields" />
            <div className="flex items-center justify-between gap-3 px-4 pt-1">
              <p className="text-body-md text-fg-secondary">
                Details of an item, such as its GST rate. Sellers cannot fill
                them in yet.
              </p>
              <Button
                variant="tertiary"
                size="md"
                className="-mr-4 shrink-0 px-4"
                onClick={() => setSorting(loaded.data?.fields)}
              >
                <ArrowUpDown aria-hidden />
                Reorder
              </Button>
            </div>
          </>
        }
      />
      {opened ? (
        <FieldSheet
          key={opened.id}
          id={opened.id}
          field={opened.field}
          categories={categories}
          onSaved={loaded.reload}
          onClose={() => setOpened(undefined)}
        />
      ) : null}
    </>
  );
}

type FieldFactsProps = { field: ItemField; categories: ShopCategory[] };

function FieldFacts({ field, categories }: FieldFactsProps) {
  const kinds = categories
    .filter(({ id }) => field.shop_category_ids.includes(id))
    .map(({ name }) => name);
  return (
    <span className="flex flex-col items-start gap-1">
      <span>
        {FIELD_TYPES[field.field_type]} ·{" "}
        {field.for_all_shops ? "All shops" : kinds.join(", ")}
      </span>
      <span className="flex flex-wrap gap-1 empty:hidden">
        {field.archived_at ? <Badge variant="closed">Archived</Badge> : null}
        {field.code ? <Badge variant="closed">Standard</Badge> : null}
        {field.show_to_customers ? (
          <Badge variant="open">Shown to customers</Badge>
        ) : null}
      </span>
    </span>
  );
}
