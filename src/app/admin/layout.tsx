import { HeaderBar } from "@/components/site-header";
import { ToastProvider } from "@/components/toast";
import { AdminGate } from "./admin-gate";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <ToastProvider>
        <HeaderBar homeHref="/" />
        <AdminGate>{children}</AdminGate>
      </ToastProvider>
    </div>
  );
}
