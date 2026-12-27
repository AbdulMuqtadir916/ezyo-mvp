import type { User } from "firebase/auth";
import { forgetShopCode, getShopCode } from "@/lib/shop-code";
import { loadMyShop, type MyShop } from "@/lib/shop/my-shop";
import { getSupabase } from "@/lib/supabase/client";

export type Profile = {
  id: string;
  phone: string;
  name: string | null;
  is_super_admin: boolean;
  /** The shop this person owns or works in, as it was when the app opened. */
  shop: MyShop | null;
};

/**
 * Turns a Firebase login into an Ezyo one: a token Supabase accepts, and a
 * profile. Safe to repeat, so it also runs each time the app opens.
 */
export async function completeLogin(user: User): Promise<Profile> {
  const { claims } = await user.getIdTokenResult();
  if (claims.role !== "authenticated") {
    const response = await fetch("/api/auth/session", {
      method: "POST",
      headers: { Authorization: `Bearer ${await user.getIdToken()}` },
    });
    if (!response.ok) {
      throw new Error(`Login could not be completed (${response.status})`);
    }
    // The token we hold was made before the claim. Get a new one.
    await user.getIdToken(true);
  }

  const { data, error } = await getSupabase().rpc("ensure_profile", {
    shop_code: getShopCode(),
  });
  if (error) {
    throw new Error(`Profile could not be loaded (${error.code})`);
  }
  forgetShopCode();

  const { id, phone, name, is_super_admin } = data as Omit<Profile, "shop">;
  return { id, phone, name, is_super_admin, shop: await loadMyShop(id) };
}
