import type { Metadata } from "next";
import { More } from "./more";

export const metadata: Metadata = { title: "More" };

export default function MorePage() {
  return <More />;
}
