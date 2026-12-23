/** What to show, and whether it is a fault on our side that Sentry should hear about. */
export function describeError(error: unknown) {
  const { code, message } = Object(error) as {
    code?: unknown;
    message?: unknown;
  };
  // Our database functions write these messages for the person using the app.
  if (typeof message === "string" && (code === "PT422" || code === "PT404")) {
    return { message, unexpected: false };
  }
  // Postgres uses this code too, with a message about tables and functions.
  if (code === "42501") {
    return {
      message: "You do not have permission to do this.",
      unexpected: false,
    };
  }
  // Chrome, Firefox and Safari each have their own words for "no connection".
  if (/failed to fetch|networkerror|load failed/i.test(String(message))) {
    return {
      message: "No internet connection. Check it and try again.",
      unexpected: false,
    };
  }
  return { message: "Something went wrong. Try again.", unexpected: true };
}
