import { getFirebaseAuth } from "@/lib/firebase/client";

/**
 * Asks our own server as the person who is signed in, with a POST when there are details. It
 * throws what they should read, for describeError.
 */
export async function askServer(path: string, details?: object) {
  const token = await getFirebaseAuth().currentUser?.getIdToken();
  const response = await fetch(path, {
    method: details ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: details && JSON.stringify(details),
  });
  const answer =
    response.status === 204 ? null : await response.json().catch(() => null);
  if (response.ok) return answer;
  throw typeof answer?.error === "string"
    ? Object.assign(new Error(answer.error), { code: "PT422" })
    : new Error(`The server answered ${response.status}.`);
}
