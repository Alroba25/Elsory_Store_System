"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  Loader2,
  Package,
  RefreshCw,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { toast } from "sonner";
import type { AuthUser } from "@/src/components/providers/auth-provider";
import { ROLE_CONFIGURATIONS } from "@/src/components/dashboard/dashboard-config";
import { DashboardLayout } from "@/src/components/dashboard/dashboard-layout";
import { OwnerProductsSection } from "@/src/components/dashboard/owner/owner-products-section";
import { OwnerPurchasesSection } from "@/src/components/dashboard/owner/owner-purchases-section";
import { OwnerSuppliersSection } from "@/src/components/dashboard/owner/owner-suppliers-section";
import {
  DashboardApiError,
  fetchPurchasingDashboard,
  type PurchasingDashboardData,
} from "@/src/services/dashboard.service";

interface PurchasingManagerDashboardProps {
  user: AuthUser;
}

function fmtEgp(val: number): string {
  return `${Number(val || 0).toLocaleString("ar-EG")} ج.م`;
}

function fmtNum(val: number): string {
  return Number(val || 0).toLocaleString("ar-EG");
}

export function PurchasingManagerDashboard({
  user,
}: PurchasingManagerDashboardProps) {
  const roleConfig = ROLE_CONFIGURATIONS.purchasing_manager;
  const [activeSectionId, setActiveSectionId] = useState<string>("overview");
  const [dashboardData, setDashboardData] =
    useState<PurchasingDashboardData | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const loadOverview = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchPurchasingDashboard();
      setDashboardData(data);
    } catch (err) {
      toast.error(
        err instanceof DashboardApiError
          ? err.message
          : "تعذر تحميل بيانات لوحة المشتريات",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeSectionId !== "overview") return;
    const init = async () => {
      await loadOverview();
    };
    void init();
  }, [activeSectionId, loadOverview]);

  return (
    <DashboardLayout
      user={user}
      roleConfig={roleConfig}
      activeSectionId={activeSectionId}
      onSelectSection={setActiveSectionId}
    >
      <div className="space-y-6">
        {/* Role Welcome Banner */}
        <section className="rounded-3xl border border-[#242424] bg-[#111111] p-6 text-[#F5F5F5] shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#242424] bg-[#1B1B1E] px-3 py-1 text-xs font-semibold text-[#60A5FA]">
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>{roleConfig.badgeAr}</span>
              </span>
              <h2 className="text-xl sm:text-2xl font-bold text-white">
                مرحباً، {user.name}
              </h2>
              <p className="text-xs sm:text-sm text-[#A6A6A6]">
                {roleConfig.summaryAr}
              </p>
            </div>

            {activeSectionId === "overview" ? (
              <button
                type="button"
                onClick={() => void loadOverview()}
                disabled={isLoading}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#303033] bg-[#1B1B1E] px-4 text-xs font-semibold text-white hover:border-[#2563EB]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`}
                />
                <span>تحديث الإحصائيات</span>
              </button>
            ) : null}
          </div>
        </section>

        {/* SECTION 1: REAL-DATA PURCHASING OVERVIEW */}
        {activeSectionId === "overview" ? (
          isLoading && !dashboardData ? (
            <div className="flex min-h-[220px] items-center justify-center rounded-2xl border border-border bg-surface">
              <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
            </div>
          ) : dashboardData ? (
            <div className="space-y-6">
              {/* Executive Purchasing KPIs */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-2xl border border-border bg-surface p-5 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>إجمالي المشتريات</span>
                    <ShoppingBag className="h-4 w-4 text-[#2563EB]" />
                  </div>
                  <strong className="block text-xl font-bold text-foreground">
                    {fmtEgp(dashboardData.stats.totalPurchasesValue)}
                  </strong>
                  <p className="text-[11px] text-muted">
                    {fmtNum(dashboardData.stats.totalPurchasesCount)} فاتورة (
                    {fmtNum(dashboardData.stats.completedPurchasesCount)} مكتملة
                    • {fmtNum(dashboardData.stats.draftPurchasesCount)} قيد
                    الاستلام)
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-surface p-5 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>الموردون النشطون</span>
                    <Truck className="h-4 w-4 text-emerald-500" />
                  </div>
                  <strong className="block text-xl font-bold text-foreground">
                    {fmtNum(dashboardData.stats.activeSuppliers)} /{" "}
                    {fmtNum(dashboardData.stats.totalSuppliers)}
                  </strong>
                  <p className="text-[11px] text-muted">
                    المتبقي للموردين:{" "}
                    {fmtEgp(dashboardData.stats.totalRemainingAmount)}
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-surface p-5 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>المنتجات والأرصدة</span>
                    <Boxes className="h-4 w-4 text-[#2563EB]" />
                  </div>
                  <strong className="block text-xl font-bold text-foreground">
                    {fmtNum(dashboardData.stats.totalActiveProducts)} منتج
                  </strong>
                  <p className="text-[11px] text-muted">
                    المحل: {fmtNum(dashboardData.stats.totalStoreUnits)} •
                    المخزن: {fmtNum(dashboardData.stats.totalWarehouseUnits)}
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-surface p-5 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span>أصناف منخفضة المخزون</span>
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                  </div>
                  <strong className="block text-xl font-bold text-amber-600 dark:text-amber-400">
                    {fmtNum(dashboardData.stats.lowStockCount)} صنف
                  </strong>
                  <p className="text-[11px] text-muted">
                    أصناف رصيدها الكلي 5 قطع أو أقل
                  </p>
                </div>
              </div>

              {/* Recent Purchases & Recently Added Products */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-border pb-3">
                    <h3 className="text-sm font-bold text-foreground">
                      أحدث فواتير المشتريات
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveSectionId("purchases")}
                      className="text-xs font-bold text-[#2563EB] hover:underline"
                    >
                      إدارة المشتريات ←
                    </button>
                  </div>
                  {dashboardData.recentPurchases.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted">
                      لا توجد فواتير شراء مسجلة بعد
                    </p>
                  ) : (
                    <div className="divide-y divide-border rounded-xl border border-border bg-background">
                      {dashboardData.recentPurchases.map((p) => (
                        <div
                          key={p.id}
                          className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                        >
                          <div>
                            <div
                              dir="ltr"
                              className="font-mono font-bold text-foreground text-right"
                            >
                              {p.invoiceNumber}
                            </div>
                            <div className="text-muted">{p.supplierName}</div>
                          </div>
                          <div className="text-left">
                            <strong className="block text-foreground">
                              {fmtEgp(p.totalAmount)}
                            </strong>
                            <span className="text-[11px] text-muted">
                              {p.status === "completed"
                                ? "مكتملة"
                                : p.status === "cancelled"
                                  ? "ملغاة"
                                  : "قيد الاستلام"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
                  <div className="flex items-center justify-between border-b border-border pb-3">
                    <h3 className="text-sm font-bold text-foreground">
                      أحدث المنتجات المضافة
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveSectionId("products")}
                      className="text-xs font-bold text-[#2563EB] hover:underline"
                    >
                      إدارة المنتجات ←
                    </button>
                  </div>
                  {dashboardData.recentProducts.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted">
                      لا توجد منتجات مضافة بعد
                    </p>
                  ) : (
                    <div className="divide-y divide-border rounded-xl border border-border bg-background">
                      {dashboardData.recentProducts.map((pr) => (
                        <div
                          key={pr.id}
                          className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                        >
                          <div>
                            <div className="font-bold text-foreground">
                              {pr.name}
                            </div>
                            <div className="text-muted">
                              {pr.brand}
                              {pr.model ? ` • ${pr.model}` : ""}
                            </div>
                          </div>
                          <div className="text-left">
                            <strong className="block text-[#2563EB]">
                              {fmtEgp(pr.sellingPrice)}
                            </strong>
                            <span className="text-[11px] text-muted">
                              المحل: {pr.storeQuantity} • المخزن:{" "}
                              {pr.warehouseQuantity}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* Suppliers Overview */}
              <section className="rounded-2xl border border-border bg-surface p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-[#2563EB]" />
                    <h3 className="text-sm font-bold text-foreground">
                      نظرة سريعة على الموردين
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSectionId("suppliers")}
                    className="text-xs font-bold text-[#2563EB] hover:underline"
                  >
                    كل الموردين ←
                  </button>
                </div>
                {dashboardData.suppliersOverview.length === 0 ? (
                  <p className="py-4 text-center text-xs text-muted">
                    لا يوجد موردون مسجلون حالياً
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {dashboardData.suppliersOverview.map((sup) => (
                      <div
                        key={sup.id}
                        className="rounded-xl border border-border bg-background p-3.5 text-xs space-y-1"
                      >
                        <div className="font-bold text-foreground">
                          {sup.name}
                        </div>
                        <div dir="ltr" className="font-mono text-right text-muted">
                          {sup.phone}
                        </div>
                        <div className="text-muted truncate">{sup.address}</div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : null
        ) : null}

        {activeSectionId === "purchases" ? <OwnerPurchasesSection /> : null}
        {activeSectionId === "suppliers" ? <OwnerSuppliersSection /> : null}
        {activeSectionId === "products" ? (
          <OwnerProductsSection canAdjustStock={false} canDeactivate={false} />
        ) : null}
      </div>
    </DashboardLayout>
  );
}
