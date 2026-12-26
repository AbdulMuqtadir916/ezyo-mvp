import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { AuthProvider } from "@/components/auth-provider";
import { NewOrderPopUp, NewOrders } from "@/components/new-orders";
import { OrderUpdates } from "@/components/order-updates";
import { PopUps } from "@/components/pop-up";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: { default: "Ezyo", template: "%s | Ezyo" },
  description: "Order from the shops in your neighbourhood.",
  appleWebApp: { title: "Ezyo" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // The browser bar cannot read CSS variables. Same value as --color-app.
  themeColor: "#06054b",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body className="theme-light">
        <AuthProvider>
          <NewOrders>
            {children}
            <PopUps>
              <OrderUpdates />
              <NewOrderPopUp />
            </PopUps>
          </NewOrders>
        </AuthProvider>
      </body>
    </html>
  );
}
