import { Suspense } from "react";
import { BottomNav } from "@/components/bottom-nav";

export default function CustomerLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col pb-[calc(var(--spacing-bottomnav)+env(safe-area-inset-bottom))]">
      {children}
      {/* The active tab depends on the URL, which pages like /orders/[id] only know per request. */}
      <Suspense>
        <BottomNav />
      </Suspense>
    </div>
  );
}
