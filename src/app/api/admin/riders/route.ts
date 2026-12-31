import { answerPerson, refuse } from "@/lib/riders/answer-seller";
import type { PartnerState } from "@/lib/riders/partner";
import { PARTNERS } from "@/lib/riders/partners";

/** The delivery partners, and whether the server can log in there. Only for the Super Admin. */
export const GET = (request: Request) =>
  answerPerson(request, async (person) => {
    const { data } = await person
      .rpc("ensure_profile", { shop_code: null })
      .throwOnError();
    if (data?.is_super_admin !== true) {
      return refuse(403, "You do not have permission to do this.");
    }
    const partners: PartnerState[] = Object.entries(PARTNERS).map(
      ([id, { name, paidBy, isSetUp, isPractice }]) => ({
        id,
        name,
        paid_by: paidBy,
        is_set_up: isSetUp(),
        is_practice: isPractice(),
      }),
    );
    return Response.json({ partners });
  });
