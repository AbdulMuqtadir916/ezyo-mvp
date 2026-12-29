import { isId } from "@/lib/customer/browse";
import { alertsFor, type PushEvent } from "@/lib/push/messages";
import { sendAlerts } from "@/lib/push/send-alerts";
import { getAdminSupabase } from "@/lib/supabase/admin";
import { isFromDatabase } from "@/lib/supabase/from-database";

/** The database calls this after every change of an order. It sends the push alerts. */
export async function POST(request: Request) {
  if (!isFromDatabase(request)) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  const { event_id: eventId } = Object(
    await request.json().catch(() => null),
  ) as { event_id?: unknown };
  if (typeof eventId !== "string" || !isId(eventId)) {
    return Response.json({ error: "event_id is missing." }, { status: 400 });
  }

  const { data } = await getAdminSupabase()
    .rpc("push_for_event", { event_id: eventId })
    .throwOnError();
  // It was pushed already.
  if (!data) return new Response(null, { status: 204 });

  await sendAlerts(alertsFor(eventId, data as PushEvent));
  return new Response(null, { status: 204 });
}
