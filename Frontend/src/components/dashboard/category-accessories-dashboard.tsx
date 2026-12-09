"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  Headphones,
  Loader2,
  ReceiptText,
  RefreshCw,
  Search,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
import type { AuthUser } from "@/src/components/providers/auth-provider";
import { ROLE_CONFIGURATIONS } from "@/src/components/dashboard/dashboard-config";
import { DashboardLayout } from "@/src/components/dashboard/dashboard-layout";
import {
  DashboardApiError,
  fetchCategoryAccessoriesDashboard,
  type AccessoryCategory,
  type CategoryAccessoriesDashboardData,
} from "@/src/services/dashboard.service";

interface CategoryAccessoriesDashboardProps {
  user: AuthUser;
  category: AccessoryCategory;
}

function fmtEgp(val: number): string {
  return `${Number(val || 0).toLocaleString("ar-EG")} ج.م`;
}

function fmtNum(val: number): string {
  return Number(val || 0).toLocaleString("ar-EG");
}

function fmtDateAr(dateStr?: string): string {
  if (!dateStr) return "—";
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleString("ar-EG", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function CategoryAccessoriesDashboard({
  user,
  category,
}: CategoryAccessoriesDashboardProps) {
  const roleKey =
    category === "iphone"
      ? "iphone_accessories_manager"
      : "android_accessories_manager";
  const roleConfig = ROLE_CONFIGURATIONS[roleKey];
  const categoryAr =
    category === "iphone" ? "إكسسوارات آيفون (iPhone)" : "إكسسوارات أندرويد (Android)";

  const [activeSectionId, setActiveSectionId] = useState<string>("overview");
  const [data, setData] = useState<CategoryAccessoriesDashboardData | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [searchName, setSearchName] = useState<string>("");
  const [sortBy, setSortBy] = useState<"newest" | "price_asc" | "price_desc">(
    "newest",
  );

  const loadDashboard = useCallback(
    async (nameFilter?: string, sortFilter?: "newest" | "price_asc" | "price_desc") => {
      setIsLoading(true);
      try {
        const res = await fetchCategoryAccessoriesDashboard(category, {
          name: nameFilter,
          sort: sortFilter ?? "newest",
          limit: 100,
        });
        setData(res);
      } catch (err) {
        toast.error(
          err instanceof DashboardApiError
            ? err.message
            : `تعذر تحميل بيانات قسم ${categoryAr}`,
        );
      } finally {
        setIsLoading(false);
      }
    },
    [category, categoryAr],
  );

  useEffect(() => {
    const init = async () => {
      await loadDashboard("", "newest");
    };
    void init();
  }, [loadDashboard]);

  return (
    <DashboardLayout
      user={user}
      roleConfig={roleConfig}
      activeSectionId={activeSectionId}
      onSelectSection={setActiveSectionId}
    >
      <div className="space-y-6">
        {/* Welcome Banner */}
        <section className="rounded-3xl border border-[#242424] bg-[#111111] p-6 text-[#F5F5F5] shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#242424] bg-[#1B1B1E] px-3 py-1 text-xs font-semibold text-[#60A5FA]">
                <Headphones className="h-3.5 w-3.5" />
                <span>{roleConfig.badgeAr}</span>
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-white">
                مرحباً، {user.name} — {categoryAr}
              </h2>
              <p className="text-xs sm:text-sm text-[#A6A6A6]">
                {roleConfig.summaryAr}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadDashboard(searchName, sortBy)}
              disabled={isLoading}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#303033] bg-[#1B1B1E] px-4 text-xs font-semibold text-white hover:border-[#2563EB]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
              />
              <span>تحديث البيانات</span>
            </button>
          </div>
        </section>

        {isLoading && !data ? (
          <div className="flex min-h-[220px] items-center justify-center rounded-2xl border border-border bg-surface">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        ) : data ? (
          <>
            {/* OVERVIEW SECTION */}
            {activeSectionId === "overview" ? (
              <div className="space-y-6">
                {/* 4 Category KPIs */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl border border-border bg-surface p-5 shadow-2xs space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span>إجمالي منتجات القسم</span>
                      <Boxes className="h-4 w-4 text-[#2563EB]" />
                    </div>
                    <strong className="block text-xl font-bold text-foreground">
                      {fmtNum(data.summary.totalProducts)} منتج
                    </strong>
                    <p className="text-[11px] text-muted">
                      القيمة البيعية: {fmtEgp(data.summary.totalRetailValue)}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-border bg-surface p-5 shadow-2xs space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span>المخزون المتاح</span>
                      <Headphones className="h-4 w-4 text-emerald-500" />
                    </div>
                    <strong className="block text-xl font-bold text-foreground">
                      {fmtNum(data.summary.totalAvailableUnits)} قطعة
                    </strong>
                    <p className="text-[11px] text-muted">
                      المحل: {fmtNum(data.summary.totalStoreUnits)} • المخزن:{" "}
                      {fmtNum(data.summary.totalWarehouseUnits)}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-border bg-surface p-5 shadow-2xs space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span>أصناف منخفضة المخزون</span>
                      <AlertTriangle className="h-4 w-4 text-amber-500" />
                    </div>
                    <strong className="block text-xl font-bold text-amber-600 dark:text-amber-400">
                      {fmtNum(data.summary.lowStockCount)} صنف
                    </strong>
                    <p className="text-[11px] text-muted">
                      رصيد المحل 5 قطع أو أقل
                    </p>
                  </div>

                  <div className="rounded-2xl border border-border bg-surface p-5 shadow-2xs space-y-2">
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span>مبيعات القسم</span>
                      <TrendingUp className="h-4 w-4 text-[#2563EB]" />
                    </div>
                    <strong className="block text-xl font-bold text-[#2563EB]">
                      {fmtEgp(data.summary.totalSalesRevenue)}
                    </strong>
                    <p className="text-[11px] text-muted">
                      {fmtNum(data.summary.totalUnitsSold)} قطعة مباعة في{" "}
                      {fmtNum(data.summary.totalSalesCount)} فاتورة
                    </p>
                  </div>
                </div>

                {/* Low Stock Alerts + Recent Transactions */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
                    <div className="flex items-center justify-between border-b border-border pb-3">
                      <h3 className="text-sm font-bold text-foreground">
                        تنبيهات انخفاض المخزون ({data.lowStockProducts.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveSectionId("products")}
                        className="text-xs font-bold text-[#2563EB] hover:underline"
                      >
                        كل المنتجات ←
                      </button>
                    </div>
                    {data.lowStockProducts.length === 0 ? (
                      <p className="py-6 text-center text-xs text-muted">
                        جميع أصناف {categoryAr} برصيد آمن حالياً
                      </p>
                    ) : (
                      <div className="divide-y divide-border rounded-xl border border-border bg-background">
                        {data.lowStockProducts.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 p-3 text-xs"
                          >
                            <div>
                              <div className="font-bold text-foreground">
                                {p.name}
                              </div>
                              <div className="text-muted">{p.brand}</div>
                            </div>
                            <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 font-bold text-amber-600 dark:text-amber-400">
                              المحل: {p.storeQuantity} • المخزن:{" "}
                              {p.warehouseQuantity}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>

                  <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
                    <div className="flex items-center justify-between border-b border-border pb-3">
                      <h3 className="text-sm font-bold text-foreground">
                        أحدث مبيعات القسم ({data.recentSales.length})
                      </h3>
                      <button
                        type="button"
                        onClick={() => setActiveSectionId("sales")}
                        className="text-xs font-bold text-[#2563EB] hover:underline"
                      >
                        عرض المبيعات ←
                      </button>
                    </div>
                    {data.recentSales.length === 0 ? (
                      <p className="py-6 text-center text-xs text-muted">
                        لا توجد مبيعات مسجلة لهذا القسم بعد
                      </p>
                    ) : (
                      <div className="divide-y divide-border rounded-xl border border-border bg-background">
                        {data.recentSales.slice(0, 6).map((s) => (
                          <div
                            key={s.id}
                            className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                          >
                            <div>
                              <div className="font-bold text-foreground">
                                {s.customerName || "عميل نقدي"}
                              </div>
                              <div className="text-muted">
                                {fmtDateAr(s.saleDate)} • {s.categoryUnits} قطعة
                              </div>
                            </div>
                            <strong className="text-[#2563EB]">
                              {fmtEgp(s.categoryRevenue)}
                            </strong>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                </div>
              </div>
            ) : null}

            {/* PRODUCTS CATALOG SECTION */}
            {activeSectionId === "products" ? (
              <section className="rounded-2xl border border-border bg-surface p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <h3 className="text-base font-bold text-foreground">
                    كتالوج ومخزون {categoryAr} ({data.products.length})
                  </h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void loadDashboard(searchName, sortBy);
                    }}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <div className="relative">
                      <Search className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted" />
                      <input
                        type="search"
                        value={searchName}
                        onChange={(e) => setSearchName(e.target.value)}
                        placeholder="بحث باسم المنتج..."
                        className="h-9 rounded-xl border border-border bg-background pr-8 pl-3 text-xs text-foreground"
                      />
                    </div>
                    <select
                      value={sortBy}
                      onChange={(e) => {
                        const nextSort = e.target.value as
                          | "newest"
                          | "price_asc"
                          | "price_desc";
                        setSortBy(nextSort);
                        void loadDashboard(searchName, nextSort);
                      }}
                      className="h-9 rounded-xl border border-border bg-background px-3 text-xs font-semibold text-foreground"
                    >
                      <option value="newest">الأحدث</option>
                      <option value="price_asc">السعر: من الأقل</option>
                      <option value="price_desc">السعر: من الأعلى</option>
                    </select>
                    <button
                      type="submit"
                      className="h-9 rounded-xl bg-[#2563EB] px-4 text-xs font-bold text-white"
                    >
                      تصفية
                    </button>
                  </form>
                </div>

                {data.products.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted">
                    لا توجد منتجات مسجلة ضمن {categoryAr} حالياً
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {data.products.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-border bg-background p-4 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-[#2563EB]/10 px-2 py-0.5 font-bold text-[#2563EB]">
                            {category === "iphone" ? "آيفون" : "أندرويد"}
                          </span>
                          {item.barcode ? (
                            <span dir="ltr" className="font-mono text-muted">
                              #{item.barcode}
                            </span>
                          ) : null}
                        </div>
                        <h4 className="text-sm font-bold text-foreground">
                          {item.name}
                        </h4>
                        <p className="text-muted">
                          {item.brand}
                          {item.model ? ` • ${item.model}` : ""}
                        </p>
                        <div className="flex items-center justify-between border-t border-border pt-2">
                          <span className="text-muted">
                            المحل:{" "}
                            <strong className="text-foreground">
                              {item.storeQuantity}
                            </strong>{" "}
                            • المخزن:{" "}
                            <strong className="text-foreground">
                              {item.warehouseQuantity}
                            </strong>
                          </span>
                          <strong className="text-[#2563EB]">
                            {fmtEgp(item.sellingPrice)}
                          </strong>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ) : null}

            {/* CATEGORY SALES SECTION */}
            {activeSectionId === "sales" ? (
              <section className="rounded-2xl border border-border bg-surface p-6 space-y-4">
                <div className="flex items-center gap-2 border-b border-border pb-3">
                  <ReceiptText className="h-4 w-4 text-[#2563EB]" />
                  <h3 className="text-base font-bold text-foreground">
                    سجل مبيعات {categoryAr} ({data.recentSales.length})
                  </h3>
                </div>
                {data.recentSales.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted">
                    لا توجد معاملات بيع مسجلة لهذا القسم بعد
                  </div>
                ) : (
                  <div className="space-y-3">
                    {data.recentSales.map((s) => (
                      <div
                        key={s.id}
                        className="rounded-xl border border-border bg-background p-4 space-y-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span
                              dir="ltr"
                              className="font-mono font-bold text-foreground"
                            >
                              {s.invoiceNumber}
                            </span>{" "}
                            •{" "}
                            <span className="font-semibold text-foreground">
                              {s.customerName || "عميل نقدي"}
                            </span>
                            <span className="text-muted">
                              {" "}
                              ({fmtDateAr(s.saleDate)})
                            </span>
                          </div>
                          <strong className="text-[#2563EB]">
                            إيراد القسم: {fmtEgp(s.categoryRevenue)}
                          </strong>
                        </div>
                        <div className="divide-y divide-border rounded-lg border border-border bg-surface">
                          {s.items.map((it, idx) => (
                            <div
                              key={`${s.id}-${idx}`}
                              className="flex items-center justify-between p-2.5"
                            >
                              <span className="font-semibold text-foreground">
                                {it.productName} ({it.brand})
                              </span>
                              <span className="text-muted">
                                {it.quantity} × {fmtEgp(it.unitPrice)} ={" "}
                                <strong className="text-foreground">
                                  {fmtEgp(it.lineTotal)}
                                </strong>
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    </DashboardLayout>
  );
}
