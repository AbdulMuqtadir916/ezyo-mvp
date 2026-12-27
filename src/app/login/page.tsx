import type { Metadata } from "next";
import { CARD } from "@/components/card";
import { ListPage } from "@/components/list-page";
import { HeaderBar } from "@/components/site-header";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <HeaderBar homeHref="/" />
      <ListPage title="Sign in" backHref="/" backToLast>
        <div className="p-4">
          <div className={CARD}>
            <LoginForm />
          </div>
        </div>
      </ListPage>
    </div>
  );
}
