import type { ActivityType, Change, Entry, Names, Row } from "@/lib/activity";
import { FIELD_TYPES } from "@/lib/admin/item-fields";
import { formatDate } from "@/lib/dates";
import { formatPaise } from "@/lib/money";
import {
  formatDay,
  orderNumber,
  PAYMENT_TEXT,
  STATUS_TEXT,
  type OrderStatus,
} from "@/lib/shop/orders";
import { BOXES, ROLES } from "@/lib/shop/staff";

// What a column is called ------------------------------------------------------

type Field = {
  label: string;
  show: (value: unknown, names: Names) => string;
  /** What yes and no mean in a sentence. */
  words?: [yes: string, no: string];
  /** What it means when there is nothing. */
  empty?: string;
};

function plain(value: unknown): string {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.join(", ");
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

const text = (label: string): Field => ({ label, show: plain });
const money = (label: string): Field => ({
  label,
  show: (value) => formatPaise(Number(value)),
});
const time = (label: string): Field => ({
  label,
  show: (value) => formatDay(String(value)),
});
const flag = (label: string, yes: string, no: string): Field => ({
  label,
  show: plain,
  words: [yes, no],
});
const oneOf = (label: string, texts: Record<string, string>): Field => ({
  label,
  show: (value) => texts[String(value)] ?? plain(value),
});
const named = (label: string, empty?: string): Field => ({
  label,
  show: (value, names) => names[String(value)] ?? "Something deleted",
  empty,
});

const STOCK = flag("In stock", "in stock", "out of stock");
const WAYS_OF_SELLING = {
  none: "One price",
  size: "By size",
  weight: "By weight",
};
const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

/** The columns of each table that say something, the most important ones first. */
const FIELDS: Record<string, Record<string, Field>> = {
  order: {
    status: oneOf("Status", STATUS_TEXT),
    fulfilment: oneOf("Kind", {
      delivery: "Delivery",
      pickup: "Self pickup",
    }),
    items_total: money("Items"),
    delivery_fee: money("Delivery"),
    grand_total: money("Total"),
    payment_method: oneOf("Wants to pay with", PAYMENT_TEXT),
    payment_method_recorded: oneOf("Paid with", PAYMENT_TEXT),
    reject_reason: text("Reason"),
    cancel_reason: text("Reason"),
    cancelled_by: oneOf("Cancelled by", {
      customer: "The customer",
      staff: "The shop",
      system: "Ezyo",
    }),
    accept_deadline: time("The shop answers by"),
    confirm_deadline: time("The customer answers by"),
  },
  order_item: {
    quantity: text("Quantity"),
    ordered_weight: text("Ordered weight"),
    actual_weight: text("Weight"),
    unit_price: money("Price"),
    line_total: money("Total"),
    removed_by_seller: flag("Removed", "removed", "not removed"),
  },
  catalog_node: {
    name: text("Name"),
    node_type: oneOf("Kind", { category: "Category", product: "Product" }),
    parent_id: named("In", "Top level"),
    image_urls: {
      label: "Photos",
      show: (value) => String((value as string[]).length),
    },
    is_hidden: flag("Hidden", "hidden", "visible"),
    sort_order: text("Place in the list"),
  },
  list_node: {
    name: text("Name"),
    node_type: oneOf("Kind", { category: "Category", product: "Item" }),
    parent_id: named("In", "Top level"),
    published_at: time("Published"),
    image_urls: {
      label: "Photos",
      show: (value) => String((value as string[]).length),
    },
    sort_order: text("Place in the list"),
  },
  list_item: {
    brand: text("Brand"),
    unit: text("Unit"),
    variant_mode: oneOf("Sold", WAYS_OF_SELLING),
    mrp: money("MRP"),
    barcode: text("Barcode"),
    size_template_id: named("Size list"),
    sizes: text("Sizes"),
    shop_category_id: named("Shop category"),
    min_qty: text("Smallest weight"),
    max_qty: text("Largest weight"),
    step: text("Step"),
  },
  waiting_item: {
    name: text("Name"),
    brand: text("Brand"),
    unit: text("Unit"),
    variant_mode: oneOf("Sold", WAYS_OF_SELLING),
    size_template_id: named("Size list"),
    sizes: text("Sizes"),
    min_qty: text("Smallest weight"),
    max_qty: text("Largest weight"),
    step: text("Step"),
    image_urls: {
      label: "Photos",
      show: (value) => String((value as string[]).length),
    },
  },
  product_details: {
    selling_price: money("Price"),
    mrp: money("MRP"),
    in_stock: STOCK,
    brand: text("Brand"),
    unit: text("Unit"),
    variant_mode: oneOf("Prices", WAYS_OF_SELLING),
  },
  weight_config: {
    price_per_unit: money("Price"),
    mrp_per_unit: money("MRP"),
    in_stock: STOCK,
    unit: text("Weighed in"),
    min_qty: text("Smallest weight"),
    max_qty: text("Largest weight"),
    step: text("Step"),
  },
  size_variant: {
    selling_price: money("Price"),
    mrp: money("MRP"),
    in_stock: STOCK,
    size_template_id: named("Size list"),
    sort_order: text("Place in the list"),
  },
  size_template: {
    name: text("Name"),
    values: text("Sizes"),
    linked_shop_category_ids: {
      label: "Shop categories",
      show: (value) => String((value as string[]).length),
    },
  },
  item_field: {
    name: text("Name"),
    field_type: oneOf("Type", FIELD_TYPES),
    choices: text("Choices"),
    retired_choices: text("No longer offered"),
    help_text: text("Help"),
    for_all_shops: flag("For all shops", "for all shops", "not for all shops"),
    show_to_customers: flag(
      "Shown to customers",
      "shown to customers",
      "not shown to customers",
    ),
    archived_at: time("Archived"),
    sort_order: text("Place in the list"),
  },
  item_field_category: { shop_category_id: named("Kind of shop") },
  staff_member: {
    role_preset: oneOf(
      "Role",
      Object.fromEntries(ROLES.map(({ role, label }) => [role, label])),
    ),
    ...Object.fromEntries(
      BOXES.map(({ box, label }) => [
        box,
        flag(label, `“${label}” on`, `“${label}” off`),
      ]),
    ),
  },
  shop: {
    name: text("Name"),
    owner_user_id: named("Owner"),
    shop_category_id: named("Category"),
    address: text("Address"),
    lat: text("Latitude"),
    lng: text("Longitude"),
    opening_hours: {
      label: "Opening hours",
      show: (value) =>
        DAYS.map((day) => {
          const periods = (value as Record<string, string[][]>)[day] ?? [];
          const hours = periods.map((period) => period.join("–")).join(" and ");
          return `${day[0].toUpperCase()}${day.slice(1)} ${hours || "closed"}`;
        }).join(", "),
    },
    delivery_radius_km: {
      label: "Delivers up to",
      show: (value) => `${Number(value)} km`,
    },
    delivery_fee: money("Delivery fee"),
    free_delivery_above: money("Free delivery above"),
    min_order_value: money("Minimum order"),
    accepted_payment_methods: {
      label: "Payment",
      show: (value) =>
        (value as (keyof typeof PAYMENT_TEXT)[])
          .map((method) => PAYMENT_TEXT[method])
          .join(", "),
    },
    upi_phone: text("Phone number for UPI"),
    upi_id: text("UPI ID"),
    upi_qr_url: text("UPI QR code"),
    code: text("Shop code"),
  },
  shop_category: {
    name: text("Name"),
    image_url: { label: "Picture", show: () => "uploaded" },
    is_hidden: flag("Hidden", "hidden", "shown"),
    find_words: text("Words"),
    sort_order: text("Place in the list"),
    icon: text("Icon"),
  },
  subscription: {
    status: oneOf("Status", {
      active: "Active",
      payment_sent: "Payment sent",
      lapsed: "Lapsed",
    }),
    paid_until: {
      label: "Paid until",
      show: (value) => formatDate(String(value)),
    },
    monthly_amount: money("Each month"),
    owner_marked_paid_at: time("Payment date"),
    confirmed_by: named("Confirmed by"),
    payment_note: text("Note"),
  },
  app_setting: { value: text("Value") },
};

/** The tables with products and categories. */
const NODES = new Set(["catalog_node", "list_node", "waiting_item"]);

const SETTINGS: Record<string, string> = {
  order_accept_timeout_min: "Minutes for the shop to answer",
  customer_confirm_timeout_min: "Minutes for the customer to confirm",
  ezyo_upi_id: "UPI ID of Ezyo",
  ezyo_upi_name: "Name for the UPI ID of Ezyo",
};

/** Ids and other columns that say nothing to a person, or are in the title already. */
const SKIPPED = new Set([
  "id",
  "shop_id",
  "node_id",
  "product_node_id",
  "field_id",
  "order_id",
  "customer_id",
  "size_variant_id",
  "owner_shop_id",
  "user_id",
  "idempotency_key",
  "from_list_node_id",
  "path",
  "created_at",
  "depth",
  "stock_count",
  "name_snapshot",
  "label",
  "key",
]);

/** A column that was added later still shows up, under its own name. */
function fieldOf(entity: string, key: string): Field {
  const words = key.replaceAll("_", " ");
  return FIELDS[entity]?.[key] ?? text(words[0].toUpperCase() + words.slice(1));
}

// What changed -----------------------------------------------------------------

type Fact = { key: string; field: Field; before: unknown; after: unknown };

const isEmpty = (value: unknown) =>
  value === undefined ||
  value === null ||
  value === "" ||
  (Array.isArray(value) && value.length === 0);

const isSame = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/** What is left of a deleted row, or how it is now. */
const rowOf = ({ before, after }: Change): Row => after ?? before ?? {};

/**
 * A row that was saved more than once in one go gets one change, from its first values to its
 * last. The log doesn't say which came first, but what one left is what the next one found.
 */
function oncePerRow(changes: Change[]): Change[] {
  const rows = new Map<string, Change[]>();
  for (const change of changes) {
    const row = `${change.entity} ${change.id ?? rowOf(change).key}`;
    rows.set(row, [...(rows.get(row) ?? []), change]);
  }
  return [...rows.values()].flatMap((all) => {
    const times = (side: "before" | "after", row: Row | null) =>
      all.filter((one) => isSame(one[side], row)).length;
    // The same values can come back on the way, such as a total. So it is not enough that
    // nothing led to the first ones: they were left more often than they were reached.
    const first = all.find(
      ({ before }) => times("before", before) > times("after", before),
    );
    const last = all.find(
      ({ after }) => times("after", after) > times("before", after),
    );
    // The row is as it was, and there is no telling where it began.
    if (!first || !last) return all;
    const { action, before } = first;
    return { ...last, before, ...(action === "insert" ? { action } : null) };
  });
}

/** One change for each row, the most important tables first, with the names of that moment. */
function tidied(entry: Entry, allNames: Names) {
  const tables = Object.keys(FIELDS);
  const place = (change: Change) => Number(rowOf(change).sort_order ?? 0);
  const changes = oncePerRow(entry.changes).toSorted(
    (a, b) =>
      tables.indexOf(a.entity) - tables.indexOf(b.entity) ||
      place(a) - place(b),
  );
  const then = changes
    .filter(({ entity, id }) => NODES.has(entity) && id)
    .map((change) => [change.id, rowOf(change).name]);
  const names: Names = { ...allNames, ...Object.fromEntries(then) };
  return { changes, names };
}

/** The product or category a row belongs to, of a shop or of a list of Ezyo. */
function productOf(change: Change): string | null {
  const { node_id, product_node_id } = rowOf(change);
  return NODES.has(change.entity)
    ? change.id
    : ((node_id ?? product_node_id ?? null) as string | null);
}

/** What a row is about. */
function titleOf(change: Change, names: Names): string {
  const row = rowOf(change);
  switch (change.entity) {
    case "order":
      return `Order ${orderNumber(String(row.id))}`;
    case "order_item":
      return String(row.name_snapshot);
    case "product_details":
    case "weight_config":
    case "list_item":
      return names[productOf(change) ?? ""] ?? "Product";
    case "size_variant":
      return `${names[productOf(change) ?? ""] ?? "Product"}, ${row.label}`;
    case "item_field_category":
      return names[String(row.field_id)] ?? "Something deleted";
    case "staff_member":
      return names[String(row.user_id)] ?? "Someone";
    case "subscription":
      return "Subscription";
    case "app_setting":
      return SETTINGS[String(row.key)] ?? String(row.key);
    default:
      return String(row.name);
  }
}

/** One column for each tick box, instead of all of them in one. */
function withBoxes(row: Row | null): Row {
  if (!row?.permissions) return row ?? {};
  const { permissions, receives_order_alerts, ...others } = row;
  return {
    ...others,
    ...Object.fromEntries(
      BOXES.map(({ box }) => [
        box,
        box === "alerts"
          ? receives_order_alerts
          : (permissions as Row)[box] === true,
      ]),
    ),
  };
}

/** Of something new or deleted these only matter when they are not as usual. */
const USUAL: Row = { is_hidden: false, removed_by_seller: false };

/** The values that are different now. Of a new or a deleted row, all that it has. */
function factsOf({ entity, action, ...rows }: Change): Fact[] {
  const before = withBoxes(rows.before);
  const after = withBoxes(rows.after);
  const keys = new Set([
    ...Object.keys(FIELDS[entity] ?? {}),
    ...Object.keys(before),
    ...Object.keys(after),
  ]);
  return [...keys]
    .filter(
      (key) =>
        !SKIPPED.has(key) &&
        (action === "update"
          ? !isSame(before[key], after[key])
          : key !== "sort_order" &&
            [before[key], after[key]].some(
              (value) => !isEmpty(value) && value !== USUAL[key],
            )),
    )
    .map((key) => ({
      key,
      field: fieldOf(entity, key),
      before: before[key],
      after: after[key],
    }));
}

const changesOnly = (change: Change, ...keys: string[]) =>
  change.action === "update" &&
  factsOf(change).every(({ key }) => keys.includes(key));

// In a sentence ----------------------------------------------------------------

/** "Eggs, Curd and 2 more" */
function listed(all: string[]): string {
  const texts = [...new Set(all)];
  const last =
    texts.length > 3 ? `${texts.length - 2} more` : (texts.at(-1) ?? "");
  const others = texts.length > 3 ? texts.slice(0, 2) : texts.slice(0, -1);
  return others.length > 0 ? `${others.join(", ")} and ${last}` : last;
}

const inSentence = (label: string) =>
  /^[A-Z]{2}/.test(label) ? label : label[0].toLowerCase() + label.slice(1);

/** "price ₹200 → ₹210" */
function inWords({ field, before, after }: Fact, names: Names): string {
  const { label, show, words, empty } = field;
  if (words) return words[after ? 0 : 1];
  const name = inSentence(label);
  if (isEmpty(after)) return `no ${name}`;
  const from = isEmpty(before) ? empty : show(before, names);
  const to = show(after, names);
  // Another photo, but as many as before.
  if (from === to) return name;
  return from ? `${name} ${from} → ${to}` : `${name} ${to}`;
}

/** Without the place in a list: other changes can shift it. */
const allInWords = (change: Change, names: Names) =>
  factsOf(change)
    .filter(({ key }) => key !== "sort_order")
    .map((fact) => inWords(fact, names));

const VERBS = { insert: "added", update: "changed", delete: "deleted" };

/** What someone did, and the values that go with it. */
type Deed = [what: string, values?: string[]];

const paidText = (order: ReturnType<typeof rowOf>) =>
  order.payment_method_recorded === "upi" ? "paid with UPI" : "paid in cash";

function aboutOrder({ order_id, changes }: Entry): Deed {
  const order = `order ${orderNumber(order_id ?? "")}`;
  const orders = changes.filter(({ entity }) => entity === "order");
  const items = changes.filter(({ entity }) => entity === "order_item");
  const namesOf = (lines: Change[]) =>
    listed(lines.map((line) => String(rowOf(line).name_snapshot)));

  const placed = orders.find(({ action }) => action === "insert");
  if (placed) {
    const total = formatPaise(Number(rowOf(placed).grand_total));
    return [`placed ${order} for ${total}`];
  }

  const step = orders.find(
    ({ before, after }) => before?.status !== after?.status,
  );
  const now = step ? rowOf(step) : {};
  switch (now.status as OrderStatus | undefined) {
    case "accepted":
      return step?.before?.status === "awaiting_customer"
        ? [`confirmed the changed ${order}`]
        : [`accepted ${order}`];
    case "awaiting_customer": {
      const removed = items.filter(
        (line) =>
          !line.before?.removed_by_seller && line.after?.removed_by_seller,
      );
      return [`removed ${namesOf(removed)} from ${order}`];
    }
    case "preparing":
      return [`started preparing ${order}`];
    case "out_for_delivery":
      return [`sent ${order} out for delivery`];
    case "delivered":
      return [`delivered ${order}`, [paidText(now)]];
    case "ready_for_pickup":
      return [`marked ${order} as ready for pickup`];
    case "picked_up":
      return [`marked ${order} as picked up`, [paidText(now)]];
    case "rejected":
      return [`rejected ${order}`, [String(now.reject_reason)]];
    case "cancelled":
      return [
        `cancelled ${order}`,
        isEmpty(now.cancel_reason) ? [] : [String(now.cancel_reason)],
      ];
  }
  // Only a pickup can be corrected afterwards.
  const corrected = orders.find(
    ({ before, after }) =>
      before?.payment_method_recorded !== after?.payment_method_recorded,
  );
  if (corrected) {
    return [`corrected the payment of ${order}`, [paidText(rowOf(corrected))]];
  }
  const weighed = items.filter((line) =>
    factsOf(line).some(({ key }) => key === "actual_weight"),
  );
  return weighed.length > 0
    ? [`weighed ${namesOf(weighed)} for ${order}`]
    : [`changed ${order}`];
}

function aboutFields(changes: Change[], names: Names): Deed {
  const fields = changes.filter(({ entity }) => entity === "item_field");
  const [field] = fields;
  const title = listed(
    (field ? fields : changes).map((one) => titleOf(one, names)),
  );
  if (field && field.action !== "update") {
    return [`${VERBS[field.action]} the item field ${title}`];
  }
  if (fields.length > 0 && changes.every((c) => changesOnly(c, "sort_order"))) {
    return ["changed the order of the item fields"];
  }
  if (field && changesOnly(field, "archived_at")) {
    const what = rowOf(field).archived_at ? "archived" : "restored";
    return [`${what} the item field ${title}`];
  }
  const kinds = changes.filter(({ entity }) => entity !== "item_field");
  return [
    `changed the item field ${title}`,
    [
      ...(field ? allInWords(field, names) : []),
      ...kinds.map((one) => {
        const kind = names[String(rowOf(one).shop_category_id)] ?? "a category";
        return one.action === "insert" ? `now for ${kind}` : `not for ${kind}`;
      }),
    ],
  ];
}

function aboutProducts({ changes }: Entry, names: Names): Deed {
  if (changes.some(({ entity }) => entity.startsWith("item_field"))) {
    return aboutFields(changes, names);
  }
  const nodes = changes.filter(({ entity }) => NODES.has(entity));
  const ids = [...new Set(changes.map(productOf).filter((id) => id !== null))];
  const [change] = changes;
  if (ids.length === 0) {
    return [
      `${VERBS[change.action]} the size list ${titleOf(change, names)}`,
      change.action === "update" ? allInWords(change, names) : [],
    ];
  }
  const nameOf = (id: string) => names[id] ?? "a product";
  const items = listed(ids.map(nameOf));

  const waiting = nodes.filter(({ entity }) => entity === "waiting_item");
  if (waiting.length > 0) {
    // Categories are made along the way. What counts are the items.
    const chosen = nodes.filter((one) => rowOf(one).node_type !== "category");
    const all = listed(chosen.map((one) => titleOf(one, names)));
    if (waiting.some(({ action }) => action === "insert")) {
      return [`chose ${all} from Ezyo’s list`];
    }
    return chosen.length > waiting.length
      ? [`filled in the price of ${all}`]
      : [`left out ${all}`];
  }

  if (changes.every((one) => changesOnly(one, "in_stock"))) {
    const marked = changes.map((one) => titleOf(one, names));
    const state = STOCK.words?.[rowOf(change).in_stock ? 0 : 1];
    return [`marked ${listed(marked)} ${state}`];
  }

  const [node] = nodes;
  const now = node ? rowOf(node) : {};
  const place = () => {
    const parent = now.parent_id;
    return parent ? nameOf(String(parent)) : "the top level";
  };
  if (nodes.length === changes.length) {
    if (nodes.every((one) => changesOnly(one, "sort_order"))) {
      return [`changed the order of ${place()}`];
    }
    if (nodes.length === 1 && changesOnly(node, "parent_id", "sort_order")) {
      return [`moved ${items} to ${place()}`];
    }
    if (nodes.every((one) => changesOnly(one, "published_at"))) {
      return [
        now.published_at ? `published ${items}` : `made ${items} a draft again`,
      ];
    }
    if (nodes.length === 1 && changesOnly(node, "is_hidden")) {
      return [now.is_hidden ? `hid ${items}` : `made ${items} visible again`];
    }
    if (nodes.length === 1 && changesOnly(node, "name")) {
      return [`renamed ${node.before?.name} to ${now.name}`];
    }
  }
  if (node && node.action !== "update") {
    const isCategory = nodes.length === 1 && now.node_type === "category";
    return [
      `${VERBS[node.action]} ${isCategory ? "the category " : ""}${items}`,
    ];
  }
  if (node && node.before?.node_type !== now.node_type) {
    return [`made ${items} a ${now.node_type}`];
  }
  return [
    `changed ${items}`,
    changes.flatMap((one) => {
      if (one.entity === "size_variant") {
        const { label } = rowOf(one);
        if (one.action !== "update") {
          const what = one.action === "insert" ? "added" : "removed";
          return [`size ${label} ${what}`];
        }
        // All sizes of a product come from the same list: that is said once.
        return changesOnly(one, "size_template_id", "sort_order")
          ? allInWords(one, names)
          : allInWords(one, names).map((words) => `size ${label} ${words}`);
      }
      // Weights come and go with the way it is priced, and that has its own words.
      return one.action === "update" ? allInWords(one, names) : [];
    }),
  ];
}

function aboutStaff({ changes }: Entry, names: Names): Deed {
  const [change] = changes;
  const person = listed(changes.map((one) => titleOf(one, names)));
  switch (change.action) {
    case "insert": {
      const { role_preset } = rowOf(change);
      const role = ROLES.find((one) => one.role === role_preset);
      return [`added ${person} as ${role?.label.toLowerCase() ?? "staff"}`];
    }
    case "delete":
      return [`removed ${person} from the staff`];
    default:
      return [`changed what ${person} may do`, allInWords(change, names)];
  }
}

function aboutShop({ changes }: Entry, names: Names): Deed {
  const [change] = changes;
  const { entity, action } = change;
  if (entity === "app_setting") {
    return [
      `${VERBS[action]} a setting`,
      changes.flatMap((one) =>
        factsOf(one).map((fact) =>
          inWords(
            { ...fact, field: { ...fact.field, label: titleOf(one, names) } },
            names,
          ),
        ),
      ),
    ];
  }
  if (entity === "shop" && action === "update") {
    return ["changed the shop", allInWords(change, names)];
  }
  const same = changes.filter((one) => one.entity === entity);
  const kind = entity === "shop" ? "the shop" : "the shop category";
  return [
    `${VERBS[action]} ${kind} ${listed(same.map((one) => titleOf(one, names)))}`,
    action === "update" ? allInWords(change, names) : [],
  ];
}

function aboutSubscription({ changes: [change] }: Entry, names: Names): Deed {
  const { before, after, action } = change;
  if (action === "update" && before?.status !== after?.status) {
    // A shop that has never paid has no date.
    const until = after?.paid_until
      ? [`paid until ${formatDate(String(after.paid_until))}`]
      : [];
    if (after?.status === "payment_sent") {
      return ["paid the subscription and told Ezyo"];
    }
    if (after?.status === "active" && before?.paid_until !== after.paid_until) {
      return ["confirmed the payment", until];
    }
    if (after?.status === "lapsed" && before?.status === "active") {
      return ["ended the subscription", until];
    }
  }
  return [
    `${VERBS[action]} the subscription`,
    action === "update" ? allInWords(change, names) : [],
  ];
}

const DEEDS: Record<ActivityType, (entry: Entry, names: Names) => Deed> = {
  orders: aboutOrder,
  products: (entry, names) => {
    const [what, values] = aboutProducts(entry, names);
    const isList = entry.changes.some(({ entity }) =>
      entity.startsWith("list_"),
    );
    return [isList ? `${what} in Ezyo’s list` : what, values];
  },
  staff: aboutStaff,
  shop: aboutShop,
  subscription: aboutSubscription,
};

/** Who did what, such as "Asha changed Eggs", and "price ₹200 → ₹210" when there is more to say. */
export function tell(entry: Entry, allNames: Names) {
  const { changes, names } = tidied(entry, allNames);
  const [what, values = []] = DEEDS[entry.type]({ ...entry, changes }, names);
  return { deed: `${entry.who ?? "Ezyo"} ${what}`, values: listed(values) };
}

// In a table -------------------------------------------------------------------

export type Block = {
  title: string;
  rows: { label: string; before: string; after: string }[];
};

const NOTHING = "–";

/** Every value before and after, together for each product, size, item or person. */
export function toBlocks(entry: Entry, allNames: Names): Block[] {
  const { changes, names } = tidied(entry, allNames);
  const blocks = new Map<unknown, Block>();

  for (const change of changes) {
    // A product has its price in another table, but in one block. A size has its own block.
    const id = change.entity === "size_variant" ? change.id : productOf(change);
    const key = id ?? change;
    const block = blocks.get(key) ?? {
      title: titleOf(change, names),
      rows: [],
    };
    blocks.set(key, block);
    const show = (row: Row | null, value: unknown, field: Field) =>
      !row
        ? NOTHING
        : isEmpty(value)
          ? (field.empty ?? NOTHING)
          : field.show(value, names);
    for (const { field, before, after } of factsOf(change)) {
      const row = {
        label: field.label,
        before: show(change.before, before, field),
        after: show(change.after, after, field),
      };
      // Whether something sold by weight is in stock is saved in two tables.
      if (!block.rows.some((other) => isSame(other, row))) block.rows.push(row);
    }
  }
  return [...blocks.values()].filter(({ rows }) => rows.length > 0);
}
