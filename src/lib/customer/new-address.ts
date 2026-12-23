import type { Address } from "./addresses";

/** Where the map is centred, and how close it is zoomed in. */
export type Pin = { lat: number; lng: number; zoom: number };

/** From here on a street and its buildings can be told apart. */
const CLOSE_ENOUGH = 16;

export type AddressForm = { label: string; address: string; landmark: string };
export type AddressErrors = Partial<Record<"label" | "address" | "pin", string>>;

/** The address to save, or what the person still has to fix. */
export function checkAddress(
  form: AddressForm,
  pin: Pin | null,
):
  | { address: Omit<Address, "id">; errors?: undefined }
  | { address?: undefined; errors: AddressErrors } {
  const label = form.label.trim();
  const address = form.address.trim();
  const errors: AddressErrors = {};
  if (!pin) {
    errors.pin = "Move the map until the pin is on your building.";
  } else if (pin.zoom < CLOSE_ENOUGH) {
    errors.pin = "Zoom in until you can see your building.";
  }
  if (!address) errors.address = "Enter your flat, building and street.";
  if (!label) errors.label = "Give it a name, such as Home.";
  if (!pin || Object.keys(errors).length > 0) return { errors };

  return {
    address: {
      label,
      address,
      landmark: form.landmark.trim() || null,
      lat: pin.lat,
      lng: pin.lng,
    },
  };
}
