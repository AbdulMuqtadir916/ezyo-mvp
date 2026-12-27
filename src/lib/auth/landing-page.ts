import type { Profile } from "./complete-login";

/** Where a person starts after logging in. */
export function landingPage({
  is_super_admin,
  shop,
}: Pick<Profile, "is_super_admin" | "shop">) {
  if (is_super_admin) return "/admin";
  return shop ? "/shop" : "/";
}
