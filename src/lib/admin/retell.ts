/** Postgres codes for what a table refuses by itself. */
type Refused = "23503" | "23505" | "23514";

/** Runs a change, and gives the refusals of the database words for the person. */
export async function retell<T>(
  change: PromiseLike<T>,
  words: Partial<Record<Refused, string>>,
): Promise<T> {
  try {
    return await change;
  } catch (error) {
    const { code } = Object(error) as { code?: Refused };
    const message = code && words[code];
    if (!message) throw error;
    throw Object.assign(new Error(message), { code: "PT422" });
  }
}
