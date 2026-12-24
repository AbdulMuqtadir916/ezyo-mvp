import { ToastProvider } from "@/components/toast";
import { ShopProvider } from "./shop-gate";
import { ShopHeader } from "./shop-nav";

export default function ShopLayout({ children }: LayoutProps<"/shop">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <ToastProvider>
        <ShopProvider>
          <ShopHeader />
          {children}
        </ShopProvider>
      </ToastProvider>
    </div>
  );
}
