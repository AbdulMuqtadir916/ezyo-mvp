import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Skips row-level security. Only for work that no person asks for, such as push alerts. */
export function getAdminSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("Missing environment variable: SUPABASE_SECRET_KEY");
  }
  return createClient(url, key, { auth: { persistSession: false } });
}
