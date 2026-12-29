import "server-only";
import { borzo } from "./borzo";
import type { RiderPartner } from "./partner";
import { quick } from "./quick";

/**
 * Every delivery partner that Ezyo can work with. The Super Admin switches each one on and off
 * with "riders_<id>" in app_setting. The id is also in the address for its messages.
 */
export const PARTNERS = { borzo, quick } satisfies Record<string, RiderPartner>;

export type PartnerId = keyof typeof PARTNERS;

export const isPartner = (id: unknown): id is PartnerId =>
  typeof id === "string" && Object.hasOwn(PARTNERS, id);
