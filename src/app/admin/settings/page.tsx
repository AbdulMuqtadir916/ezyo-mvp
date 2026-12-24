import type { Metadata } from "next";
import { AppSettings } from "./app-settings";

export const metadata: Metadata = { title: "Settings" };

export default function AppSettingsPage() {
  return <AppSettings />;
}
