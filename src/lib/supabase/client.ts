import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getFirebaseAuth } from "@/lib/firebase/client";

let client: SupabaseClient | undefined;

/**
 * Browser only. Every request carries the Firebase token of the person logged
 * in, so row-level security decides what they can see.
 */
export function getSupabase(): SupabaseClient {
  client ??= createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    {
      accessToken: async () =>
        (await getFirebaseAuth().currentUser?.getIdToken()) ?? null,
    },
  );
  return client;
}
