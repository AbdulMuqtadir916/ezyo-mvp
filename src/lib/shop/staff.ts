import { getSupabase } from "@/lib/supabase/client";
import type { MyShop, ShopPermission } from "./my-shop";

export type Role = "order_handler" | "catalogue_manager" | "manager";

/** One thing the owner allows, or not. */
export type Box = ShopPermission | "alerts";

export type StaffMember = {
  id: string;
  /** Empty when nobody has given one yet. */
  name: string | null;
  phone: string;
  role: Role;
  boxes: Box[];
};

export const BOXES: { box: Box; label: string; hint?: string }[] = [
  { box: "orders.view", label: "See orders" },
  {
    box: "orders.accept",
    label: "Accept and reject orders",
    hint: "Also remove items and enter weights.",
  },
  {
    box: "orders.update",
    label: "Update orders",
    hint: "Preparing, Out for delivery and Delivered. Also cancel.",
  },
  { box: "catalogue.edit", label: "Add and change products" },
  { box: "stock.edit", label: "Change the stock" },
  {
    box: "alerts",
    label: "Receive order alerts",
    hint: "A sound for every new order.",
  },
];

/** Picking a role ticks these boxes. The owner can still change each one. */
export const ROLES: { role: Role; label: string; boxes: Box[] }[] = [
  {
    role: "order_handler",
    label: "Order handler",
    boxes: ["orders.view", "orders.accept", "orders.update", "alerts"],
  },
  {
    role: "catalogue_manager",
    label: "Catalogue manager",
    boxes: ["catalogue.edit", "stock.edit"],
  },
  { role: "manager", label: "Manager", boxes: BOXES.map(({ box }) => box) },
];

/** What someone is in their shop, such as "Order handler at Fresh Basket". */
export function describeJob({ name, role }: Pick<MyShop, "name" | "role">) {
  if (role === null) return `Owner of ${name}`;
  const label = ROLES.find((one) => one.role === role)?.label ?? "Staff";
  return `${label} at ${name}`;
}

/** These are of no use to someone who can't see the orders. */
const NEED_ORDERS: Box[] = ["orders.accept", "orders.update", "alerts"];

/** The boxes after ticking or unticking one, with the ones that have to go along. */
export function tick(boxes: Box[], box: Box, isOn: boolean): Box[] {
  if (!isOn) {
    return boxes.filter(
      (one) =>
        one !== box && !(box === "orders.view" && NEED_ORDERS.includes(one)),
    );
  }
  const added: Box[] = NEED_ORDERS.includes(box) ? ["orders.view", box] : [box];
  return BOXES.map((one) => one.box).filter(
    (one) => boxes.includes(one) || added.includes(one),
  );
}

type StaffRow = {
  id: string;
  role_preset: Role;
  permissions: Partial<Record<ShopPermission, boolean>>;
  receives_order_alerts: boolean;
  person: { name: string | null; phone: string };
};

/** Everyone who works in the shop, by name. The owner is not in it. */
export async function loadStaff(shopId: string): Promise<StaffMember[]> {
  const { data } = await getSupabase()
    .from("staff_member")
    .select(
      "id, role_preset, permissions, receives_order_alerts, person:profiles!user_id(name, phone)",
    )
    .eq("shop_id", shopId)
    .throwOnError();

  return (data as unknown as StaffRow[])
    .map(({ id, role_preset, permissions, receives_order_alerts, person }) => ({
      id,
      ...person,
      role: role_preset,
      boxes: BOXES.map(({ box }) => box).filter((box) =>
        box === "alerts" ? receives_order_alerts : permissions[box],
      ),
    }))
    .sort((a, b) => (a.name ?? a.phone).localeCompare(b.name ?? b.phone));
}

function toColumns(role: Role, boxes: Box[]) {
  return {
    role_preset: role,
    permissions: Object.fromEntries(
      boxes.filter((box) => box !== "alerts").map((box) => [box, true]),
    ),
    receives_order_alerts: boxes.includes("alerts"),
  };
}

/** The name is saved only when this person has none yet. */
export async function addStaff(
  shopId: string,
  person: { name: string; phone: string },
  role: Role,
  boxes: Box[],
) {
  await getSupabase()
    .rpc("add_staff", {
      shop_id: shopId,
      ...person,
      ...toColumns(role, boxes),
    })
    .throwOnError();
}

export async function changeStaff(id: string, role: Role, boxes: Box[]) {
  const { data } = await getSupabase()
    .from("staff_member")
    .update(toColumns(role, boxes))
    .eq("id", id)
    .select("id")
    .throwOnError();
  if (data.length === 0) {
    throw Object.assign(
      new Error("This person no longer works in your shop."),
      { code: "PT404" },
    );
  }
}

/** Fine when they are gone already, for example after a try that got no answer. */
export async function removeStaff(id: string) {
  await getSupabase().from("staff_member").delete().eq("id", id).throwOnError();
}
