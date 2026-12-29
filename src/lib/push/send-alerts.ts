import "server-only";
import * as Sentry from "@sentry/nextjs";
import { getAdminSupabase } from "@/lib/supabase/admin";
import type { Alert } from "./messages";
import { sendAlert } from "./send";

/** Sends alerts, forgets the phones that are gone, and reports it when one can't be reached. */
export async function sendAlerts(alerts: Alert[]) {
  const results = await Promise.all(alerts.map(sendAlert));
  const gone = results.flatMap((result) => result.gone);
  if (gone.length > 0) {
    await getAdminSupabase()
      .from("device")
      .delete()
      .in("fcm_token", gone)
      .throwOnError();
  }
  const [failure] = results.flatMap((result) => result.failed);
  if (failure) Sentry.captureException(failure.error);
}
