import { ToastProvider } from "@/components/toast";
import { AdminGate } from "./admin-gate";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col">
      <ToastProvider>
        <AdminGate>{children}</AdminGate>
      </ToastProvider>
    </div>
  );
}
