import { Suspense } from "react";
import { BottomNav } from "@/components/bottom-nav";
import { SiteHeader } from "@/components/site-header";

export default function CustomerLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="theme-light flex min-h-dvh flex-col bg-app">
      <Suspense
        fallback={
          <div className="theme-navy h-siteheader bg-app max-md:hidden" />
        }
      >
        <SiteHeader />
      </Suspense>
      {children}
      {/* The active tab depends on the URL, which pages like /orders/[id] only know per request. */}
      <Suspense>
        <BottomNav />
      </Suspense>
    </div>
  );
}
