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
