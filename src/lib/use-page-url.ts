"use client";

import { useParams, usePathname, useSearchParams } from "next/navigation";
import { useState } from "react";

/**
 * The address of the page this is called in. Next.js keeps the last pages in the background,
 * and its own hooks give them the address of the page in front. A page would lose what it
 * shows, and the person who comes back to it their place.
 */
export function usePageUrl<Params extends Record<string, string>>() {
  const pathname = usePathname();
  const params = useParams<Params>();
  const search = useSearchParams();
  const [own, setOwn] = useState({ pathname, params, search });
  if (pathname === own.pathname && search !== own.search) {
    setOwn({ pathname, params, search });
  }
  return own;
}
