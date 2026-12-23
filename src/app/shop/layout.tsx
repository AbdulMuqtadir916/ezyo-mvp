import { ToastProvider } from "@/components/toast";
import { ShopProvider } from "./shop-gate";

export default function ShopLayout({ children }: LayoutProps<"/shop">) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <ToastProvider>
        <ShopProvider>{children}</ShopProvider>
      </ToastProvider>
    </div>
  );
}
