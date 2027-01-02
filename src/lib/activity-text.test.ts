import { describe, expect, it } from "vitest";
import type { ActivityType, Change, Entry, Row } from "./activity";
import { tell, toBlocks } from "./activity-text";

const names = {
  eggs: "Eggs",
  rice: "Basmati rice",
  dairy: "Dairy",
  oil: "Oil",
  ravi: "Ravi",
  asif: "Asif",
  sizes: "Shoe sizes",
  more: "More sizes",
};

const added = (entity: string, after: Row, id = "x"): Change => ({
  entity,
  id,
  action: "insert",
  before: null,
  after,
});
const changed = (entity: string, all: Row, now: Row, id = "x"): Change => ({
  entity,
  id,
  action: "update",
  before: all,
  after: { ...all, ...now },
});
const deleted = (entity: string, before: Row, id = "x"): Change => ({
  entity,
  id,
  action: "delete",
  before,
  after: null,
});

function entry(type: ActivityType, changes: Change[], who = "Asha"): Entry {
  return {
    at: "2026-12-23T16:50:33.870412+00:00",
    shop: "Fresh Basket",
    who,
    type,
    order_id: "a1b2c3d4-0000-4000-8000-000000000000",
    changes,
  };
}

/** The whole line, as it is in the list. */
function line(...about: Parameters<typeof entry>) {
  const { deed, values } = tell(entry(...about), names);
  return values ? `${deed}: ${values}` : deed;
}

const order = {
  id: "a1b2c3d4-0000-4000-8000-000000000000",
  status: "new",
  items_total: 21000,
  delivery_fee: 2000,
  grand_total: 23000,
  payment_method: "cash",
  payment_method_recorded: null,
  cancel_reason: null,
};
const item = (name: string, more: Row = {}) => ({
  name_snapshot: name,
  actual_weight: null,
  removed_by_seller: false,
  line_total: 4000,
  ...more,
});
const eggs = { node_id: "eggs", selling_price: 20000, mrp: null };
const eggsNode = {
  id: "eggs",
  name: "Eggs",
  node_type: "product",
  parent_id: "dairy",
  image_urls: ["a"],
  sort_order: 1,
  is_hidden: false,
};
const size9 = {
  id: "s9",
  product_node_id: "rice",
  label: "9",
  selling_price: 45000,
  mrp: 45000,
  in_stock: true,
  size_template_id: "sizes",
  sort_order: 1,
};
const size10 = { ...size9, id: "s10", label: "10", sort_order: 2 };
const ravi = {
  user_id: "ravi",
  role_preset: "order_handler",
  permissions: { "orders.view": true, "orders.accept": true },
  receives_order_alerts: true,
};

describe("orders", () => {
  it.each<[string, Row]>([
    ["accepted order #A1B2C3", { status: "accepted" }],
    ["started preparing order #A1B2C3", { status: "preparing" }],
    ["sent order #A1B2C3 out for delivery", { status: "out_for_delivery" }],
    [
      "marked order #A1B2C3 as ready for pickup",
      { status: "ready_for_pickup" },
    ],
    [
      "marked order #A1B2C3 as picked up: paid in cash",
      { status: "picked_up", payment_method_recorded: "cash" },
    ],
    [
      "corrected the payment of order #A1B2C3: paid with UPI",
      { payment_method_recorded: "upi" },
    ],
    [
      "delivered order #A1B2C3: paid in cash",
      { status: "delivered", payment_method_recorded: "cash" },
    ],
    [
      "delivered order #A1B2C3: paid with UPI",
      { status: "delivered", payment_method_recorded: "upi" },
    ],
    [
      "rejected order #A1B2C3: Too busy",
      { status: "rejected", reject_reason: "Too busy" },
    ],
    [
      "cancelled order #A1B2C3: Nobody answered",
      { status: "cancelled", cancel_reason: "Nobody answered" },
    ],
    ["cancelled order #A1B2C3", { status: "cancelled" }],
  ])("%s", (text, now) => {
    expect(line("orders", [changed("order", order, now)])).toBe(`Asha ${text}`);
  });

  it("says what a new order costs", () => {
    expect(
      line("orders", [
        added("order_item", item("Eggs")),
        added("order", order, "o"),
      ]),
    ).toBe("Asha placed order #A1B2C3 for ₹230");
  });

  it("names what was removed, also when weights were saved with it", () => {
    const removed = { removed_by_seller: true };
    const waiting = { status: "awaiting_customer" };
    expect(
      line("orders", [
        changed("order", order, waiting, "o"),
        changed("order_item", item("Basmati rice, 5kg"), removed, "1"),
        changed("order_item", item("Tomatoes"), { actual_weight: 0.95 }, "2"),
      ]),
    ).toBe("Asha removed Basmati rice, 5kg from order #A1B2C3");
  });

  it("tells the shop's yes from the customer's", () => {
    const waiting = { ...order, status: "awaiting_customer" };
    expect(
      line("orders", [changed("order", waiting, { status: "accepted" })]),
    ).toBe("Asha confirmed the changed order #A1B2C3");
  });

  it("knows an order that was only weighed", () => {
    expect(
      line("orders", [
        changed("order", order, { grand_total: 22800 }, "o"),
        changed("order_item", item("Tomatoes"), { actual_weight: 0.95 }),
      ]),
    ).toBe("Asha weighed Tomatoes for order #A1B2C3");
  });

  it("is Ezyo when nobody did it", () => {
    const cancelled = { status: "cancelled", cancel_reason: "No answer" };
    const late = entry("orders", [changed("order", order, cancelled)]);
    expect(tell({ ...late, who: null }, names)).toEqual({
      deed: "Ezyo cancelled order #A1B2C3",
      values: "No answer",
    });
  });
});

describe("products", () => {
  it.each<[string, Change[]]>([
    [
      "changed Eggs: price ₹200 → ₹210",
      [changed("product_details", eggs, { selling_price: 21000 }, "eggs")],
    ],
    [
      "changed Eggs: price ₹200 → ₹210, MRP ₹220 and 2 more",
      [
        changed(
          "product_details",
          { ...eggs, brand: "Farm", in_stock: true },
          { selling_price: 21000, mrp: 22000, brand: null, in_stock: false },
          "eggs",
        ),
      ],
    ],
    [
      "marked Eggs and Basmati rice, 9 out of stock",
      [
        changed("size_variant", size9, { in_stock: false }, "s9"),
        changed("product_details", eggs, { in_stock: false }, "eggs"),
      ],
    ],
    [
      "marked Eggs in stock",
      [changed("product_details", eggs, { in_stock: true }, "eggs")],
    ],
    [
      "changed Basmati rice: size 9 price ₹450 → ₹460 and size 10 removed",
      [
        deleted("size_variant", size10, "s10"),
        changed("size_variant", size9, { selling_price: 46000 }, "s9"),
      ],
    ],
    [
      "changed Basmati rice: size list Shoe sizes → More sizes",
      [size9, size10].map((size) =>
        changed("size_variant", size, { size_template_id: "more" }, size.id),
      ),
    ],
    [
      "added Eggs",
      [
        added("product_details", eggs, "eggs"),
        added("catalog_node", eggsNode, "eggs"),
      ],
    ],
    ["deleted Eggs", [deleted("catalog_node", eggsNode, "eggs")]],
    [
      "added the category Dairy",
      [
        added(
          "catalog_node",
          { ...eggsNode, name: "Dairy", node_type: "category" },
          "dairy",
        ),
      ],
    ],
    [
      "renamed Eggs to Brown eggs",
      [changed("catalog_node", eggsNode, { name: "Brown eggs" }, "eggs")],
    ],
    [
      "moved Eggs to Oil",
      [
        changed(
          "catalog_node",
          eggsNode,
          { parent_id: "oil", sort_order: 4 },
          "eggs",
        ),
      ],
    ],
    [
      "moved Eggs to the top level",
      [changed("catalog_node", eggsNode, { parent_id: null }, "eggs")],
    ],
    [
      "hid Eggs",
      [changed("catalog_node", eggsNode, { is_hidden: true }, "eggs")],
    ],
    [
      "made Eggs visible again",
      [
        changed(
          "catalog_node",
          { ...eggsNode, is_hidden: true },
          { is_hidden: false },
          "eggs",
        ),
      ],
    ],
    [
      "changed the order of Dairy",
      ["eggs", "milk"].map((id) =>
        changed("catalog_node", eggsNode, { sort_order: 2 }, id),
      ),
    ],
    [
      "made Eggs a category",
      [
        deleted("product_details", eggs, "eggs"),
        changed("catalog_node", eggsNode, { node_type: "category" }, "eggs"),
      ],
    ],
    [
      "changed Eggs: photos",
      [changed("catalog_node", eggsNode, { image_urls: ["b"] }, "eggs")],
    ],
    [
      "added the size list Rings",
      [added("size_template", { name: "Rings", values: ["9"] })],
    ],
    [
      "changed the size list Rings: sizes 9 → 9, 10",
      [
        changed(
          "size_template",
          { name: "Rings", values: ["9"] },
          { values: ["9", "10"] },
        ),
      ],
    ],
  ])("%s", (text, changes) => {
    expect(line("products", changes)).toBe(`Asha ${text}`);
  });

  it("keeps the name from the moment of the change", () => {
    const old = { ...eggsNode, name: "White eggs" };
    expect(line("products", [deleted("catalog_node", old, "eggs")])).toBe(
      "Asha deleted White eggs",
    );
  });
});

describe("staff, shop and subscription", () => {
  const shop = { name: "Fresh Basket", delivery_fee: 2000, upi_id: "a@b" };
  const paid = { status: "active", paid_until: "2026-12-31" };
  const unpaid = { status: "lapsed", paid_until: null };

  it.each<[string, ActivityType, Change[]]>([
    ["added Ravi as order handler", "staff", [added("staff_member", ravi)]],
    ["removed Ravi from the staff", "staff", [deleted("staff_member", ravi)]],
    [
      "removed Ravi and Asif from the staff",
      "staff",
      ["ravi", "asif"].map((id) =>
        deleted("staff_member", { ...ravi, user_id: id }, id),
      ),
    ],
    [
      "changed what Ravi may do: “Accept and reject orders” off, “Change the stock” on and “Receive order notifications” off",
      "staff",
      [
        changed("staff_member", ravi, {
          permissions: { "orders.view": true, "stock.edit": true },
          receives_order_alerts: false,
        }),
      ],
    ],
    [
      "changed the shop: delivery fee ₹20 → ₹25 and no UPI ID",
      "shop",
      [changed("shop", shop, { delivery_fee: 2500, upi_id: null })],
    ],
    ["added the shop Fresh Basket", "shop", [added("shop", shop)]],
    [
      "changed a setting: minutes for the shop to answer 15 → 20",
      "shop",
      [
        changed(
          "app_setting",
          { key: "order_accept_timeout_min", value: 15 },
          { value: 20 },
        ),
      ],
    ],
    [
      "paid the subscription and told Ezyo",
      "subscription",
      [changed("subscription", paid, { status: "payment_sent" })],
    ],
    [
      "paid the subscription and told Ezyo",
      "subscription",
      [changed("subscription", unpaid, { status: "payment_sent" })],
    ],
    [
      "confirmed the payment: paid until 31 Jan 2027",
      "subscription",
      [
        changed(
          "subscription",
          { ...paid, status: "payment_sent" },
          { status: "active", paid_until: "2027-01-31" },
        ),
      ],
    ],
    [
      "ended the subscription: paid until 31 Dec 2026",
      "subscription",
      [changed("subscription", paid, { status: "lapsed" })],
    ],
    [
      "ended the subscription",
      "subscription",
      [
        changed(
          "subscription",
          { ...unpaid, status: "active" },
          { status: "lapsed" },
        ),
      ],
    ],
    // Ezyo did not find the money.
    [
      "changed the subscription: status Payment sent → Active and no payment date",
      "subscription",
      [
        changed(
          "subscription",
          {
            ...paid,
            status: "payment_sent",
            owner_marked_paid_at: "2026-12-23T18:00:00Z",
          },
          { status: "active", owner_marked_paid_at: null },
        ),
      ],
    ],
    [
      "changed the subscription: status Payment sent → Lapsed",
      "subscription",
      [
        changed(
          "subscription",
          { ...unpaid, status: "payment_sent" },
          { status: "lapsed" },
        ),
      ],
    ],
    [
      "changed the subscription: note Paid in cash",
      "subscription",
      [changed("subscription", paid, { payment_note: "Paid in cash" })],
    ],
  ])("%s", (text, type, changes) => {
    expect(line(type, changes)).toBe(`Asha ${text}`);
  });
});

describe("the values", () => {
  const blocks = (type: ActivityType, changes: Change[]) =>
    toBlocks(entry(type, changes), names).map(({ title, rows }) => [
      title,
      ...rows.map((row) => `${row.label}: ${row.before} → ${row.after}`),
    ]);

  it("are together for each product and size, sizes in their order", () => {
    expect(
      blocks("products", [
        changed("size_variant", size10, { in_stock: false }, "s10"),
        changed("size_variant", size9, { mrp: null }, "s9"),
        changed("product_details", eggs, { mrp: 21000 }, "eggs"),
        changed("catalog_node", eggsNode, { parent_id: null }, "eggs"),
      ]),
    ).toEqual([
      ["Eggs", "In: Dairy → Top level", "MRP: – → ₹210"],
      ["Basmati rice, 9", "MRP: ₹450 → –"],
      ["Basmati rice, 10", "In stock: Yes → No"],
    ]);
  });

  it("stay apart for two products with the same name", () => {
    expect(
      blocks(
        "products",
        ["a", "b"].map((id) =>
          changed("catalog_node", eggsNode, { is_hidden: true }, id),
        ),
      ),
    ).toEqual([
      ["Eggs", "Hidden: No → Yes"],
      ["Eggs", "Hidden: No → Yes"],
    ]);
  });

  it("go from the first to the last when a row was saved more than once", () => {
    const steps = [21000, 20800, 14000, 12000].map((items_total) => ({
      ...order,
      items_total,
    }));
    const [first, second, third] = steps
      .slice(1)
      .map((after, i) => changed("order", steps[i], after, "o"));
    expect(blocks("orders", [second, first, third])).toEqual([
      ["Order #A1B2C3", "Items: ₹210 → ₹120"],
    ]);
  });

  it("also do that when a value comes back on the way", () => {
    const heavier = { ...order, items_total: 22000 };
    const weighed = changed("order", order, heavier, "o");
    const removed = changed("order", heavier, order, "o");
    const asked = changed("order", order, { status: "awaiting_customer" }, "o");
    for (const saved of [
      [weighed, removed, asked],
      [removed, weighed, asked],
      [asked, removed, weighed],
    ]) {
      expect(blocks("orders", saved)).toEqual([
        ["Order #A1B2C3", "Status: New → Waiting for the customer"],
      ]);
    }
  });

  it("stay as they are when a row ends as it began", () => {
    const heavier = { ...order, items_total: 22000 };
    expect(
      blocks("orders", [
        changed("order", order, heavier, "o"),
        changed("order", heavier, order, "o"),
      ]),
    ).toEqual([
      ["Order #A1B2C3", "Items: ₹210 → ₹220"],
      ["Order #A1B2C3", "Items: ₹220 → ₹210"],
    ]);
  });

  it("say it once when two tables have it", () => {
    const weighed = { product_node_id: "eggs", in_stock: true };
    expect(
      blocks("products", [
        changed(
          "product_details",
          { ...eggs, in_stock: true },
          { in_stock: false },
          "eggs",
        ),
        changed("weight_config", weighed, { in_stock: false }, "eggs"),
      ]),
    ).toEqual([["Eggs", "In stock: Yes → No"]]);
  });

  it("leave out ids and what is as usual on something new", () => {
    expect(
      blocks("products", [added("catalog_node", eggsNode, "eggs")]),
    ).toEqual([
      [
        "Eggs",
        "Name: – → Eggs",
        "Kind: – → Product",
        "In: – → Dairy",
        "Photos: – → 1",
      ],
    ]);
  });

  it("show each tick box, and hours a person can read", () => {
    expect(blocks("staff", [added("staff_member", ravi)])).toEqual([
      [
        "Ravi",
        "Role: – → Order handler",
        "See orders: – → Yes",
        "Accept and reject orders: – → Yes",
        "Update orders: – → No",
        "Add and change products: – → No",
        "Change the stock: – → No",
        "Receive order notifications: – → Yes",
      ],
    ]);
    const hours = {
      mon: [
        ["09:00", "13:00"],
        ["17:00", "21:00"],
      ],
    };
    expect(
      blocks("shop", [
        changed(
          "shop",
          { name: "Fresh Basket", opening_hours: {} },
          { opening_hours: hours },
        ),
      ])[0][1],
    ).toMatch(/→ Mon 09:00–13:00 and 17:00–21:00, Tue closed,/);
  });

  it("still show a column that nobody wrote words for", () => {
    expect(
      blocks("products", [
        changed("product_details", eggs, { shelf_life: { days: 3 } }, "eggs"),
      ]),
    ).toEqual([["Eggs", 'Shelf life: – → {"days":3}']]);
  });
});

describe("what a shop takes from Ezyo's list", () => {
  const row = { id: "eggs", name: "Eggs", unit: "pack", variant_mode: "none" };
  const node = { ...eggsNode, id: "eggs", name: "Eggs", node_type: "product" };
  const gone: Change = {
    entity: "waiting_item",
    id: "eggs",
    action: "delete",
    before: row,
    after: null,
  };

  it("is chosen, then gets a price or is left out", () => {
    expect(line("products", [added("waiting_item", row)])).toBe(
      "Asha chose Eggs from Ezyo’s list",
    );
    expect(line("products", [gone, added("catalog_node", node)])).toBe(
      "Asha filled in the price of Eggs",
    );
    expect(line("products", [gone])).toBe("Asha left out Eggs");
  });
});

describe("the fields of items", () => {
  const spice = {
    id: "spice",
    code: null,
    name: "Spice",
    field_type: "choice",
    choices: ["Mild", "Hot"],
    retired_choices: [],
    for_all_shops: true,
    show_to_customers: false,
    sort_order: 3,
    archived_at: null,
  };
  const kind = { field_id: "spice", shop_category_id: "bakery" };

  it("are added, changed, archived and put in order", () => {
    const entry = (after: Record<string, unknown>) =>
      line("products", [changed("item_field", spice, after)]);
    expect(line("products", [added("item_field", spice)])).toBe(
      "Asha added the item field Spice",
    );
    expect(entry({ retired_choices: ["Mild"], show_to_customers: true })).toBe(
      "Asha changed the item field Spice: no longer offered Mild and shown to customers",
    );
    expect(entry({ archived_at: "2027-01-02T10:00:00+00:00" })).toBe(
      "Asha archived the item field Spice",
    );
    expect(entry({ sort_order: 1 })).toBe(
      "Asha changed the order of the item fields",
    );
    expect(
      line("products", [
        changed("item_field", spice, { for_all_shops: false }),
        added("item_field_category", kind),
      ]),
    ).toMatch(
      /^Asha changed the item field Spice.*not for all shops and now for /,
    );
  });
});

describe("the lists of Ezyo", () => {
  const cut = {
    id: "eggs",
    name: "Eggs",
    node_type: "product",
    parent_id: "dairy",
    image_urls: [],
    sort_order: 1,
    published_at: null,
  };
  const sold = { node_id: "eggs", unit: "pack", variant_mode: "none" };
  const now = { published_at: "2026-12-31T10:00:00+00:00" };

  it("says that it is about a list", () => {
    expect(
      line("products", [added("list_node", cut), added("list_item", sold)]),
    ).toMatch(/^Asha added Eggs.* in Ezyo’s list/);
    expect(line("products", [changed("list_node", cut, now)])).toBe(
      "Asha published Eggs in Ezyo’s list",
    );
    expect(
      line("products", [
        changed("list_node", { ...cut, ...now }, { published_at: null }),
      ]),
    ).toBe("Asha made Eggs a draft again in Ezyo’s list");
  });
});
