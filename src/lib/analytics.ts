import posthog from "posthog-js";

/**
 * Page views plus the events we send ourselves with posthog.capture().
 * Autocapture and recordings stay off because screens show names, phone
 * numbers and addresses.
 */
export function initAnalytics() {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;
  if (!key || !host) return;

  posthog.init(key, {
    api_host: host,
    defaults: "2026-08-30",
    person_profiles: "identified_only",
    capture_pageview: "history_change",
    autocapture: false,
    capture_dead_clicks: false,
    capture_exceptions: false,
    capture_performance: false,
    disable_session_recording: true,
    disable_surveys: true,
  });
}
