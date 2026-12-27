import type { Address } from "./addresses";

/** Where the map is centred, and how close it is zoomed in. */
export type Pin = { lat: number; lng: number; zoom: number };

/** From here on a street and its buildings can be told apart. */
export const CLOSE_ENOUGH = 16;

/** What is wrong with the pin, if anything. */
export function pinProblem(pin: Pin | null): string | undefined {
  if (!pin) return "Move the map until the pin is on your building.";
  if (pin.zoom < CLOSE_ENOUGH)
    return "Zoom in until you can see your building.";
}

export type AddressForm = {
  label: string;
  /** Only the person knows this part. */
  flat: string;
  /** The street and area, which the map can fill in. */
  area: string;
  landmark: string;
};
export type AddressErrors = Partial<
  Record<"label" | "flat" | "area" | "pin", string>
>;

/** The address to save, or what the person still has to fix. */
export function checkAddress(
  form: AddressForm,
  pin: Pin | null,
):
  | { address: Omit<Address, "id">; errors?: undefined }
  | { address?: undefined; errors: AddressErrors } {
  const label = form.label.trim();
  const flat = form.flat.trim();
  const area = form.area.trim();
  const errors: AddressErrors = {};
  const problem = pinProblem(pin);
  if (problem) errors.pin = problem;
  if (!flat) errors.flat = "Enter your flat or house, and the building.";
  if (!area) errors.area = "Enter your street and area.";
  if (!label) errors.label = "Give it a name, such as Home.";
  if (!pin || Object.keys(errors).length > 0) return { errors };

  return {
    address: {
      label,
      address: `${flat}, ${area}`,
      landmark: form.landmark.trim() || null,
      lat: pin.lat,
      lng: pin.lng,
    },
  };
}
