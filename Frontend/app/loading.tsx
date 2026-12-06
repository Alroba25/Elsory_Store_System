import { ElsoryLogoFill } from "@/src/components/ui/elsory-splash-loader";

export default function GlobalLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6">
      <ElsoryLogoFill subtitle="جاري تحميل الصفحة..." />
    </div>
  );
}
