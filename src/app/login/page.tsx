import type { Metadata } from "next";
import { TopBar } from "@/components/top-bar";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <TopBar title="Log in" backHref="/" />
      <main className="flex flex-1 flex-col px-4 py-6">
        <LoginForm />
      </main>
    </div>
  );
}
