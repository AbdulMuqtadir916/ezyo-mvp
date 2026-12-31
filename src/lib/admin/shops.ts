import { pinProblem, type Pin } from "@/lib/customer/new-address";
import { toPaise, toPriceText } from "@/lib/money";
import { toInternationalPhone } from "@/lib/phone";
import type { Subscription } from "@/lib/shop/subscription";
import { getSupabase } from "@/lib/supabase/client";

export type AdminShop = {
  id: string;
  code: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  shop_category_id: string;
  can_book_riders: boolean;
  category: { name: string };
  owner: { name: string | null; phone: string };
  subscription: Subscription | null;
};

/** Every shop, by name. */
export async function loadAdminShops(): Promise<AdminShop[]> {
  const { data } = await getSupabase()
    .from("shop")
    .select(
      "id, code, name, address, lat, lng, shop_category_id, can_book_riders, category:shop_category(name), owner:profiles!owner_user_id(name, phone), subscription(status, paid_until, monthly_amount, owner_marked_paid_at)",
    )
    .order("name")
    .throwOnError();
  return data as unknown as AdminShop[];
}

export type ShopForm = {
  name: string;
  code: string;
  categoryId: string;
  ownerPhone: string;
  ownerName: string;
  address: string;
  amount: string;
  pin: Pin | null;
  canBookRiders: boolean;
};
export type ShopErrors = Partial<Record<keyof ShopForm, string>>;

export function toShopForm(shop?: AdminShop): ShopForm {
  return {
    name: shop?.name ?? "",
    code: shop?.code ?? "",
    categoryId: shop?.shop_category_id ?? "",
    ownerPhone: shop?.owner.phone ?? "",
    ownerName: "",
    address: shop?.address ?? "",
    amount: toPriceText(shop?.subscription?.monthly_amount ?? null),
    pin: shop ? { lat: shop.lat, lng: shop.lng, zoom: 17 } : null,
    canBookRiders: shop?.can_book_riders ?? false,
  };
}

/** Is the number in the form still the one of an owner whose name we know? */
export function isNamedOwner(shop: AdminShop | undefined, phone: string) {
  return Boolean(
    shop?.owner.name && toInternationalPhone(phone) === shop.owner.phone,
  );
}

/** "Fresh Basket & Co." becomes "fresh-basket-co", for the link of the shop. */
export const toCode = (name: string) =>
  name
    .normalize("NFD")
    .toLowerCase()
    .replace(/[\u0300-\u036f'’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 40)
    .replace(/^-+|-+$/g, "");

/** What save_shop takes, or what still has to be fixed. */
export function checkShop(form: ShopForm) {
  const errors: ShopErrors = {};
  const phone = toInternationalPhone(form.ownerPhone);
  const amount = /^\s*0+\s*$/.test(form.amount) ? 0 : toPaise(form.amount);
  const code = form.code.trim();
  const pin = pinProblem(form.pin);

  if (!form.name.trim()) errors.name = "Enter the name of the shop.";
  if (
    !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(code) ||
    code.length < 3 ||
    code.length > 40
  ) {
    errors.code = "Use 3 to 40 small letters, numbers and single dashes.";
  }
  if (!form.categoryId) errors.categoryId = "Choose a category.";
  if (!phone) {
    errors.ownerPhone = "Enter a valid mobile number, such as 98765 43210.";
  }
  if (!form.address.trim()) errors.address = "Enter the address of the shop.";
  if (amount === null) errors.amount = "Enter an amount, such as 499.";
  if (pin) errors.pin = pin;

  if (!form.pin || !phone || amount === null || Object.keys(errors).length > 0)
    return { errors };
  return {
    shop: {
      code,
      name: form.name.trim(),
      shop_category_id: form.categoryId,
      address: form.address.trim(),
      lat: form.pin.lat,
      lng: form.pin.lng,
      owner_phone: phone,
      owner_name: form.ownerName.trim() || null,
      monthly_amount: amount,
      can_book_riders: form.canBookRiders,
    },
  };
}

/** Adds the shop with its owner and subscription, or changes the one with this id. */
export async function saveShop(
  id: string,
  shop: NonNullable<ReturnType<typeof checkShop>["shop"]>,
) {
  await getSupabase()
    .rpc("save_shop", { shop_id: id, ...shop })
    .throwOnError();
}
