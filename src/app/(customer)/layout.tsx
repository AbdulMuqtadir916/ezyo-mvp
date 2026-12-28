import { Suspense } from "react";
import { BottomNav } from "@/components/bottom-nav";
import { SiteHeader } from "@/components/site-header";
import { ToastProvider } from "@/components/toast";

export default function CustomerLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Suspense
        fallback={
          <div className="theme-navy h-siteheader bg-app max-md:hidden" />
        }
      >
        <SiteHeader />
      </Suspense>
      <ToastProvider>{children}</ToastProvider>
      {/* The active tab depends on the URL, which pages like /orders/[id] only know per request. */}
      <Suspense>
        <BottomNav />
      </Suspense>
    </div>
  );
}
