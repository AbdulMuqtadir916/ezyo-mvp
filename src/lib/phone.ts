/**
 * The number in the form Firebase and the database use, such as +919876543210.
 * Without a country code it has to be an Indian mobile number, which starts with
 * 6 to 9. With +91 any 10 digits pass, so test numbers such as +911234567890
 * work. Null if it is not a phone number.
 */
export function toInternationalPhone(input: string): string | null {
  const compact = input.replace(/[\s()-]/g, "");
  if (compact.startsWith("+")) {
    const valid = compact.startsWith("+91")
      ? /^\+91\d{10}$/
      : /^\+[1-9]\d{7,14}$/;
    return valid.test(compact) ? compact : null;
  }
  const mobile = compact.match(/^(?:0|91)?([6-9]\d{9})$/)?.[1];
  return mobile ? `+91${mobile}` : null;
}

/** What the phone field offers. India first: that is where the shops are. */
export const COUNTRY_CODES = [
  { country: "IN", code: "+91" },
  { country: "US", code: "+1" },
  { country: "UK", code: "+44" },
  { country: "AE", code: "+971" },
  { country: "SA", code: "+966" },
];

/** The two parts of the phone field. An unknown code counts as India. */
export function splitPhone(phone: string): { code: string; number: string } {
  const known = COUNTRY_CODES.find(({ code }) => phone.startsWith(code));
  return known
    ? { code: known.code, number: phone.slice(known.code.length) }
    : { code: "+91", number: phone.replace(/\D/g, "") };
}

/** What was typed, pasted or filled in after the code, which may have a code of its own. */
export function joinPhone(code: string, typed: string): string {
  const compact = typed.replace(/[^\d+]/g, "");
  if (compact.startsWith("+")) {
    const { code: own, number } = splitPhone(compact);
    return own + number;
  }
  if (code !== "+91") return code + compact;
  const mobile = compact.match(/^(?:0|91)([6-9]\d{9})$/)?.[1];
  return code + (mobile ?? compact);
}

/** For reading: +91 98765 43210. */
export function formatPhone(phone: string): string {
  return phone.replace(/^\+91(\d{5})(\d{5})$/, "+91 $1 $2");
}
