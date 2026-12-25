/**
 * Whether the page before this one is a page of Ezyo too, so going back does not leave the
 * app. An older browser can't tell. TypeScript does not know `navigation` yet.
 */
export function canGoBack(): boolean {
  const { navigation } = window as { navigation?: { canGoBack: boolean } };
  return navigation?.canGoBack ?? false;
}
