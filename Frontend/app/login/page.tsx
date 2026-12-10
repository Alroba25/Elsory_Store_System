import type { Metadata } from "next";
import { AuthShell } from "@/src/components/auth/auth-shell";
import { buildPageMetadata } from "@/src/config/site-metadata";

export const metadata: Metadata = buildPageMetadata({
  title: "تسجيل الدخول وإنشاء حساب",
  description:
    "سجّل الدخول أو أنشئ حسابك للمتابعة إلى نظام إدارة ELSORY STORE (السوري ستور).",
  path: "/login",
});

export default function LoginPage() {
  return <AuthShell />;
}
