import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Asks the database for the person with this token, as their browser would. The database
 * checks the token and what they may do.
 */
export function getSupabaseAs(token: string) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    { accessToken: async () => token },
  );
}
