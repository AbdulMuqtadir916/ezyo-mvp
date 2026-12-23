import { getSupabase } from "@/lib/supabase/client";

/** People change only their own name: the database refuses anyone else's. */
export async function saveName(profileId: string, name: string) {
  await getSupabase()
    .from("profiles")
    .update({ name })
    .eq("id", profileId)
    .throwOnError();
}
