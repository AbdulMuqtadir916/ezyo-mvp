import "server-only";
import { getAdminMessaging } from "@/lib/firebase/admin";
import type { Alert } from "./messages";

/** The two waits before trying again. */
const WAITS_MS = [1_000, 3_000];
/** A phone that was off for longer has no use for an old alert. */
const KEEP_SECONDS = 60 * 60;

/** The app was removed there, or alerts were turned off. */
const GONE = [
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
];

type Result = {
  /** Phones that no longer exist. */
  gone: string[];
  /** Phones that did not get it, after three times. */
  failed: { token: string; error: unknown }[];
};

/** Sends an alert to every phone, and tries the ones that fail twice more. */
export async function sendAlert({ tokens, ...data }: Alert): Promise<Result> {
  const gone: string[] = [];
  let failed = tokens.map((token) => ({ token, error: undefined as unknown }));

  for (const wait of [0, ...WAITS_MS]) {
    if (failed.length === 0) break;
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
    const left = failed.map(({ token }) => token);
    try {
      const { responses } = await getAdminMessaging().sendEachForMulticast({
        tokens: left,
        // Only data: public/sw.js shows it, so it looks the same everywhere.
        data: {
          title: data.title,
          body: data.body,
          url: data.url,
          tag: data.tag,
          // Firebase only takes text.
          ...(data.popUp ? { popUp: data.popUp } : {}),
        },
        webpush: { headers: { Urgency: "high", TTL: String(KEEP_SECONDS) } },
      });
      failed = [];
      responses.forEach(({ error }, index) => {
        if (!error) return;
        if (GONE.includes(error.code)) gone.push(left[index]);
        else failed.push({ token: left[index], error });
      });
    } catch (error) {
      failed = left.map((token) => ({ token, error }));
    }
  }
  return { gone, failed };
}
