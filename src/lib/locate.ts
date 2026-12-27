/** Where this phone is. The error says in one sentence why that is not known. */
export function locate(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      ({ code, PERMISSION_DENIED }) =>
        reject(
          new Error(
            code === PERMISSION_DENIED
              ? "Location is blocked for this site."
              : "We could not find your location.",
          ),
        ),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  });
}
