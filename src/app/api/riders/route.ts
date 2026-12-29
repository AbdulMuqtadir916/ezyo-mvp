import { answerSeller, refuse } from "@/lib/riders/answer-seller";
import { bookRide } from "@/lib/riders/rides";

/** The delivery partner can take a while to answer. */
export const maxDuration = 60;

/** Books a rider for an order. */
export const POST = (request: Request) =>
  answerSeller(request, async (person, { partner, ...asked }) => {
    if (!partner) return refuse(400, "partner is missing.");
    await bookRide(person, { partner, ...asked });
    return new Response(null, { status: 204 });
  });
