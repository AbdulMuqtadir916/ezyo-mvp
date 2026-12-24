import { HeaderBar } from "@/components/site-header";
import { AdminGate } from "./admin-gate";

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <HeaderBar homeHref="/" />
      <AdminGate>{children}</AdminGate>
    </div>
  );
}
