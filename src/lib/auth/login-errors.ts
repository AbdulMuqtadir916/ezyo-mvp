const messages: Record<string, string> = {
  "auth/invalid-phone-number": "Enter a valid mobile number.",
  "auth/invalid-verification-code": "That code is not right. Check the SMS and try again.",
  "auth/missing-verification-code": "Enter the 6-digit code.",
  "auth/code-expired": "That code has expired. Ask for a new one.",
  "auth/too-many-requests": "Too many tries. Wait a while, then try again.",
  "auth/network-request-failed": "No internet connection. Check it and try again.",
  "auth/user-disabled": "This number cannot sign in. Contact Ezyo.",
};

/** What to show, and whether it is a fault on our side that Sentry should hear about. */
export function describeLoginError(error: unknown) {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String(error.code)
      : "";
  const known = messages[code];
  return {
    message: known ?? "Something went wrong. Try again.",
    unexpected: !known,
  };
}
