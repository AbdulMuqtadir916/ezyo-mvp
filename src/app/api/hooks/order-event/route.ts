import { createHash, timingSafeEqual } from "node:crypto";
import * as Sentry from "@sentry/nextjs";
import { isId } from "@/lib/customer/browse";
import { alertsFor, type PushEvent } from "@/lib/push/messages";
import { sendAlert } from "@/lib/push/send";
import { getAdminSupabase } from "@/lib/supabase/admin";

/** The database calls this after every change of an order. It sends the push alerts. */
export async function POST(request: Request) {
  if (!isFromDatabase(request.headers.get("authorization"))) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  const { event_id: eventId } = Object(
    await request.json().catch(() => null),
  ) as { event_id?: unknown };
  if (typeof eventId !== "string" || !isId(eventId)) {
    return Response.json({ error: "event_id is missing." }, { status: 400 });
  }

  const supabase = getAdminSupabase();
  const { data } = await supabase
    .rpc("push_for_event", { event_id: eventId })
    .throwOnError();
  // It was pushed already.
  if (!data) return new Response(null, { status: 204 });

  const results = await Promise.all(
    alertsFor(eventId, data as PushEvent).map(sendAlert),
  );
  const gone = results.flatMap((result) => result.gone);
  if (gone.length > 0) {
    await supabase.from("device").delete().in("fcm_token", gone).throwOnError();
  }
  const [failure] = results.flatMap((result) => result.failed);
  if (failure) Sentry.captureException(failure.error);
  return new Response(null, { status: 204 });
}

function isFromDatabase(authorization: string | null) {
  const secret = process.env.DATABASE_WEBHOOK_SECRET;
  if (!secret || !authorization) return false;
  // The same length for both, and the same time whether the first or last letter is wrong.
  const hash = (text: string) => createHash("sha256").update(text).digest();
  return timingSafeEqual(hash(authorization), hash(`Bearer ${secret}`));
}
