import { isFromDatabase } from "@/lib/supabase/from-database";
import { checkRides } from "@/lib/riders/rides";

export const maxDuration = 60;

/** The database calls this every minute while a rider is booked, and when a shop cancels one. */
export async function POST(request: Request) {
  if (!isFromDatabase(request)) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  await checkRides();
  return new Response(null, { status: 204 });
}
