let wants = false;

/** Someone who tapped the search bar before they had a place wants to type after choosing it. */
export function setWantsSearch(isWanted: boolean) {
  wants = isWanted;
}

/** True only once, or the search bar would take the focus on every visit. */
export function takeWantsSearch(): boolean {
  const isWanted = wants;
  wants = false;
  return isWanted;
}
