/** What one pixel of a map shows at the equator, all the way zoomed out. */
const WIDEST_PIXEL_M = 156_543.034;

const metresPerPixel = (lat: number, zoom: number) =>
  (WIDEST_PIXEL_M * Math.cos((lat * Math.PI) / 180)) / 2 ** zoom;

/** The closest zoom at which this many metres still fit into this many pixels. */
export const zoomToFit = (metres: number, pixels: number, lat: number) =>
  Math.floor(Math.log2((metresPerPixel(lat, 0) * pixels) / metres));

/** How to show a circle around a place: how close, and how many pixels wide it is then. */
export function circleView(km: number, pixels: number, lat: number) {
  const metres = 2 * km * 1000;
  const zoom = zoomToFit(metres, pixels, lat);
  return { zoom, width: metres / metresPerPixel(lat, zoom) };
}
