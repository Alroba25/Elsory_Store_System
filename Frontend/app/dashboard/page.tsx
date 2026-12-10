import type { Metadata } from "next";
import { DashboardContent } from "@/src/components/dashboard/dashboard-content";
import { buildPageMetadata } from "@/src/config/site-metadata";

export const instant = false;

export const metadata: Metadata = buildPageMetadata({
  title: "لوحة التحكم",
  description: "لوحة التحكم الداخلية لإدارة المبيعات والمخزون في ELSORY STORE (السوري ستور).",
  path: "/dashboard",
  noIndex: true,
});

export default function DashboardPage() {
  return <DashboardContent />;
}
