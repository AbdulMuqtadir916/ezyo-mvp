"use client";

import { FileCheck, FilePen, FolderInput, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Action, MoveTargets } from "@/app/shop/products/item-sheet";
import { PhotoPicker } from "@/app/shop/products/photo-picker";
import { QuestionSheet } from "@/app/shop/question-sheet";
import { useToast } from "@/components/toast";
import { Input } from "@/components/ui/input";
import { Sheet } from "@/components/ui/sheet";
import {
  checkItemDraft,
  deleteListNode,
  listNodeAdder,
  loadListMoveTargets,
  moveListNode,
  publishList,
  saveListNode,
  toItemDraft,
  type ListCategory,
  type ListItem,
} from "@/lib/admin/ezyo-lists";
import type { SizeList } from "@/lib/shop/catalogue";
import { savedPhoto, type Photo } from "@/lib/shop/photos";
import { useChange } from "@/lib/use-change";
import { ItemFields } from "./item-fields";

export type ListNode = ListCategory | ListItem;

type NodeSheetProps = {
  listId: string;
  node: ListNode;
  /** What was tapped. On a wide screen the menu opens next to it. */
  button: Element;
  sizeLists: SizeList[];
  onClose: () => void;
  /** After every try, also one that failed: someone else may have changed it. */
  onChanged: () => void;
};

/** What can be done with one category or item of a list. */
export function NodeSheet({
  listId,
  node,
  button,
  sizeLists,
  onClose,
  onChanged,
}: NodeSheetProps) {
  const showToast = useToast();
  const { running, failure, run } = useChange();
  const [view, setView] = useState<"actions" | "edit" | "move" | "delete">(
    "actions",
  );
  const isItem = "list_item" in node;
  const drafts = isItem
    ? Number(!node.published_at)
    : node.items - node.published;
  const published = isItem ? Number(!!node.published_at) : node.published;

  async function finish(
    name: string,
    change: () => Promise<unknown>,
    done: string,
  ) {
    const saved = await run(name, change);
    onChanged();
    if (!saved) return;
    showToast(done);
    onClose();
  }

  if (view === "edit") {
    return isItem ? (
      <ItemSheet
        item={node}
        sizeLists={sizeLists}
        onSaved={onChanged}
        onClose={onClose}
      />
    ) : (
      <FolderSheet
        listId={listId}
        folder={node}
        onSaved={onChanged}
        onClose={onClose}
      />
    );
  }
  if (view === "delete") {
    const isFull = !isItem && node.child_kind !== "empty";
    return (
      <QuestionSheet
        title={`Remove ${node.name}?`}
        button="Remove"
        isDestructive
        save={async () => {
          await deleteListNode(node);
          showToast(`${node.name} removed`);
          onChanged();
        }}
        onClose={onClose}
      >
        {() => (
          <p className="text-body-md text-fg-secondary">
            {isFull
              ? "This only works when it is empty. Move or remove its items first."
              : "It goes away from Ezyo’s list. Shops keep what they have."}
          </p>
        )}
      </QuestionSheet>
    );
  }
  return (
    <Sheet
      title={view === "move" ? `Move ${node.name} to` : node.name}
      beside={view === "actions" ? button : undefined}
      onClose={onClose}
    >
      {failure ? (
        <p role="alert" className="text-body-md text-error">
          {failure}
        </p>
      ) : null}
      {view === "actions" ? (
        <ul>
          <Action icon={Pencil} onClick={() => setView("edit")}>
            Edit
          </Action>
          {drafts > 0 ? (
            <Action
              icon={FileCheck}
              busy={running === "publish"}
              onClick={() =>
                void finish(
                  "publish",
                  () => publishList(node.id, true),
                  `${node.name} is published`,
                )
              }
            >
              {isItem ? "Publish" : "Publish everything in it"}
            </Action>
          ) : null}
          {published > 0 ? (
            <Action
              icon={FilePen}
              busy={running === "draft"}
              onClick={() =>
                void finish(
                  "draft",
                  () => publishList(node.id, false),
                  `${node.name} is a draft again`,
                )
              }
            >
              {isItem ? "Make it a draft" : "Make everything in it a draft"}
            </Action>
          ) : null}
          <Action icon={FolderInput} onClick={() => setView("move")}>
            Move
          </Action>
          <Action
            icon={Trash2}
            iconClassName="text-error"
            onClick={() => setView("delete")}
          >
            Remove
          </Action>
        </ul>
      ) : (
        <MoveTargets
          id={node.id}
          running={running}
          load={loadListMoveTargets}
          onPick={(parentId, place) =>
            void finish(
              parentId ?? "top",
              () => moveListNode(node.id, parentId),
              `${node.name} moved to ${place}`,
            )
          }
        />
      )}
    </Sheet>
  );
}

type ItemSheetProps = {
  item: ListItem;
  sizeLists: SizeList[];
  onSaved: () => void;
  onClose: () => void;
};

function ItemSheet({ item, sizeLists, onSaved, onClose }: ItemSheetProps) {
  const showToast = useToast();
  const [draft, setDraft] = useState(() => toItemDraft(item));
  const [photos, setPhotos] = useState<Photo[]>(() =>
    item.image_urls.map(savedPhoto),
  );
  const { details, problems } = checkItemDraft(draft);

  return (
    <QuestionSheet
      title={`Edit ${item.name}`}
      button="Save"
      save={
        details
          ? async () => {
              await saveListNode(item, draft.name.trim(), details, photos);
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
            maxLength={80}
            value={draft.name}
            onChange={(event) =>
              setDraft((old) => ({ ...old, name: event.target.value }))
            }
            error={isChecked ? problems?.name : undefined}
          />
          <ItemFields
            draft={draft}
            problems={(isChecked && problems) || {}}
            change={(part) => setDraft((old) => ({ ...old, ...part }))}
            sizeLists={sizeLists}
          />
          <PhotoPicker
            label="Photos, optional, up to 5"
            max={5}
            photos={photos}
            onAdd={(added) => setPhotos((old) => [...old, ...added])}
            onRemove={(id) =>
              setPhotos((old) => old.filter((photo) => photo.id !== id))
            }
          />
        </>
      )}
    </QuestionSheet>
  );
}

type FolderSheetProps = {
  listId: string;
  /** Without it, a new category is added in parentId. */
  folder?: ListCategory;
  parentId?: string | null;
  onSaved: () => void;
  onClose: () => void;
};

/** The name and photo of a category. */
export function FolderSheet({
  listId,
  folder,
  parentId = null,
  onSaved,
  onClose,
}: FolderSheetProps) {
  const showToast = useToast();
  const [newId] = useState(() => crypto.randomUUID());
  const [add] = useState(listNodeAdder);
  const [typed, setTyped] = useState(folder?.name ?? "");
  const [photos, setPhotos] = useState<Photo[]>(
    () => folder?.image_urls.map(savedPhoto) ?? [],
  );
  const name = typed.trim();

  return (
    <QuestionSheet
      title={folder ? `Edit ${folder.name}` : "Add category"}
      button="Save"
      save={
        name
          ? async () => {
              await (folder
                ? saveListNode(folder, name, undefined, photos)
                : add({ id: newId, listId, parentId, name, photos }));
              showToast(folder ? "Saved" : `${name} added`);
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
            maxLength={80}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            error={isChecked && !name ? "Enter a name." : undefined}
          />
          <PhotoPicker
            label="Photo, optional"
            max={1}
            photos={photos}
            onAdd={(added) => setPhotos((old) => [...old, ...added])}
            onRemove={(id) =>
              setPhotos((old) => old.filter((photo) => photo.id !== id))
            }
          />
        </>
      )}
    </QuestionSheet>
  );
}
