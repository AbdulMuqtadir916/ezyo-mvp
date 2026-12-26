import { Suspense } from "react";
import { ToastProvider } from "@/components/toast";
import { AdminGate } from "./admin-gate";
import { AdminHeader, AdminNav } from "./admin-nav";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <ToastProvider>
        <Suspense
          fallback={
            <div className="theme-navy h-siteheader bg-app max-md:hidden" />
          }
        >
          <AdminHeader />
        </Suspense>
        <AdminGate>
          {children}
          <Suspense>
            <AdminNav />
          </Suspense>
        </AdminGate>
      </ToastProvider>
    </div>
  );
}
