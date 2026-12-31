import { isPartner, PARTNERS } from "@/lib/riders/partners";
import { checkRides } from "@/lib/riders/rides";

export const maxDuration = 60;

/** A delivery partner calls this when a booking changes, such as /api/hooks/borzo. */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ partner: string }> },
) {
  const { partner } = await params;
  if (!isPartner(partner)) {
    return Response.json(
      { error: "There is no such partner." },
      { status: 404 },
    );
  }
  const message = PARTNERS[partner].readMessage(
    await request.text(),
    request.headers,
  );
  if (!message) {
    return Response.json({ error: "Not allowed." }, { status: 401 });
  }
  if (message.ref) await checkRides({ partner, ref: message.ref });
  // Not 204: some partners take that for a failure.
  return Response.json({ received: true });
}
