import { answerSeller } from "@/lib/riders/answer-seller";
import { offerRides } from "@/lib/riders/rides";

/** The delivery partners can take a while to answer. */
export const maxDuration = 60;

/** What a rider costs for an order at this moment, from each delivery partner. */
export const POST = (request: Request) =>
  answerSeller(request, async (person, { orderId, weightKg }) =>
    Response.json({ offers: await offerRides(person, orderId, weightKg) }),
  );
