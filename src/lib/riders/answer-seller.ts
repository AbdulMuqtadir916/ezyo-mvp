import "server-only";
import * as Sentry from "@sentry/nextjs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isId } from "@/lib/customer/browse";
import { describeError } from "@/lib/supabase/describe-error";
import { getSupabaseAs } from "@/lib/supabase/server";
import { PartnerRefused, PartnerSilent } from "./partner";
import { isPartner, type PartnerId } from "./partners";
import { PriceRose } from "./rides";

type Asked = {
  orderId: string;
  weightKg: number;
  /** Only for booking. Without the amounts, nothing is booked: no total and no price is 0. */
  partner: PartnerId | undefined;
  fee: number;
  paid: number;
};

/** Works for the person who is signed in. When it fails, the answer says why in words for them. */
export async function answerPerson(
  request: Request,
  work: (person: SupabaseClient) => Promise<Response>,
): Promise<Response> {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return refuse(401, SIGN_IN);
  try {
    return await work(getSupabaseAs(token));
  } catch (error) {
    return explain(error);
  }
}

/** Does what a seller asks for about the rider of an order. */
export const answerSeller = (
  request: Request,
  work: (person: SupabaseClient, asked: Asked) => Promise<Response>,
) =>
  answerPerson(request, async (person) => {
    const asked = await readAsked(request);
    return asked instanceof Response ? asked : work(person, asked);
  });

async function readAsked(request: Request): Promise<Asked | Response> {
  const {
    order_id: orderId,
    weight_kg: weightKg,
    partner,
    fee = 0,
    paid = 0,
  } = Object(await request.json().catch(() => null)) as Record<string, unknown>;
  if (typeof orderId !== "string" || !isId(orderId)) {
    return refuse(400, "order_id is missing.");
  }
  if (!isWhole(weightKg) || weightKg < 1 || weightKg > 20) {
    return refuse(400, "weight_kg has to be from 1 to 20.");
  }
  if (partner !== undefined && !isPartner(partner)) {
    return refuse(400, "There is no such partner.");
  }
  if (!isAmount(fee) || !isAmount(paid)) {
    return refuse(400, "fee and paid have to be in paise.");
  }

  return { orderId, weightKg, partner, fee, paid };
}

const SIGN_IN = "Sign in again.";

const isWhole = (value: unknown): value is number => Number.isInteger(value);
const isAmount = (value: unknown): value is number =>
  isWhole(value) && value >= 0;

export const refuse = (status: number, error: string) =>
  Response.json({ error }, { status });

function explain(error: unknown): Response {
  if (error instanceof PriceRose) {
    return refuse(
      409,
      "The price has just gone up. Look at it and book again.",
    );
  }
  if (error instanceof PartnerSilent) {
    Sentry.captureException(error);
    return refuse(
      503,
      "The delivery service does not answer. Try again in a moment.",
    );
  }
  if (error instanceof PartnerRefused) {
    if (!error.isOurFault) return refuse(422, error.message);
    Sentry.captureException(error, { extra: { codes: error.codes } });
    return refuse(503, error.message);
  }

  const { code } = Object(error) as { code?: unknown };
  // The database does not accept the token.
  if (/^PGRST30/.test(String(code))) return refuse(401, SIGN_IN);
  const { message, unexpected } = describeError(error);
  if (unexpected) throw error;
  return refuse(code === "PT404" ? 404 : code === "PT422" ? 422 : 403, message);
}
