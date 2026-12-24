import { getSupabase } from "@/lib/supabase/client";

export type ShopPermission =
  | "orders.view"
  | "orders.accept"
  | "orders.update"
  | "catalogue.edit"
  | "stock.edit";

export type MyShop = {
  id: string;
  name: string;
  shop_category_id: string;
  isOwner: boolean;
  /** Whether this person hears about new orders. The owner always does. */
  hasAlerts: boolean;
  /** For showing the right buttons. The database checks again. */
  can: (permission: ShopPermission) => boolean;
};

type ShopRow = Omit<MyShop, "isOwner" | "hasAlerts" | "can">;
type StaffRow = {
  permissions: Partial<Record<ShopPermission, boolean>>;
  receives_order_alerts: boolean;
  shop: ShopRow;
};

/** The shop this person owns, or else the one they work in. */
export async function loadMyShop(profileId: string): Promise<MyShop | null> {
  const columns = "id, name, shop_category_id";
  const supabase = getSupabase();
  const [owned, staff] = await Promise.all([
    supabase
      .from("shop")
      .select(columns)
      .eq("owner_user_id", profileId)
      .order("id")
      .limit(1)
      .throwOnError(),
    supabase
      .from("staff_member")
      .select(`permissions, receives_order_alerts, shop(${columns})`)
      .eq("user_id", profileId)
      .order("id")
      .limit(1)
      .throwOnError(),
  ]);

  const [mine] = owned.data as ShopRow[];
  if (mine) {
    return { ...mine, isOwner: true, hasAlerts: true, can: () => true };
  }
  const [job] = staff.data as unknown as StaffRow[];
  return job
    ? {
        ...job.shop,
        isOwner: false,
        hasAlerts: job.receives_order_alerts,
        can: (permission) => job.permissions[permission] === true,
      }
    : null;
}
