"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Loader2,
  Package,
  Phone,
  Printer,
  RefreshCw,
  Search,
  User,
  UserCheck,
} from "lucide-react";
import {
  DayFilterBar,
  filterBySelectedDay,
  toLocalYmd,
  type DayFilterMode,
} from "@/src/components/dashboard/day-filter-bar";
import { PrintableSaleInvoiceModal } from "@/src/components/dashboard/printable-sale-invoice-modal";
import {
  DashboardApiError,
  fetchSaleById,
  fetchSalesList,
  type ProductType,
  type StoreSaleRecord,
} from "@/src/services/dashboard.service";
import { OWNER_PAYMENT_METHOD_LABELS } from "@/src/components/dashboard/owner/owner-helpers";

const PAYMENT_STATUS_META: Readonly<
  Record<
    StoreSaleRecord["paymentStatus"],
    { label: string; badgeClass: string }
  >
> = {
  paid: {
    label: "مدفوعة بالكامل",
    badgeClass:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  },
  partially_paid: {
    label: "مدفوعة جزئياً",
    badgeClass:
      "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  },
  unpaid: {
    label: "غير مدفوعة",
    badgeClass:
      "border-rose-500/30 bg-rose-500/10 text-rose-600 dark:text-rose-400",
  },
};

const ITEM_TYPE_LABEL: Readonly<Record<ProductType, string>> = {
  phone: "هاتف",
  accessory: "إكسسوار",
  maintenance: "صيانة",
};

function formatSaleDateAr(dateStr?: string): string {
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

function formatMoney(val: number): string {
  return `${Number(val || 0).toLocaleString("ar-EG")} ج.م`;
}

export function OwnerSalesSection() {
  const [salesSearch, setSalesSearch] = useState<string>("");
  const [sales, setSales] = useState<StoreSaleRecord[]>([]);
  const [isLoadingSales, setIsLoadingSales] = useState<boolean>(false);
  const [expandedSaleId, setExpandedSaleId] = useState<string | null>(null);
  const [expandedDetailsMap, setExpandedDetailsMap] = useState<
    Record<string, StoreSaleRecord>
  >({});
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);
  const [printableSale, setPrintableSale] = useState<StoreSaleRecord | null>(
    null,
  );
  const [salesDayMode, setSalesDayMode] = useState<DayFilterMode>("today");
  const [salesCustomDate, setSalesCustomDate] = useState<string>(() =>
    toLocalYmd(),
  );

  const loadSales = useCallback(async (search?: string) => {
    setIsLoadingSales(true);
    try {
      const res = await fetchSalesList({ limit: 50, search });
      setSales(res.data);
    } catch (error: unknown) {
      toast.error(
        error instanceof DashboardApiError
          ? error.message
          : "تعذر جلب سجل المبيعات",
      );
    } finally {
      setIsLoadingSales(false);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      await loadSales();
    };
    void init();
  }, [loadSales]);

  const handleToggleExpand = async (sale: StoreSaleRecord) => {
    if (expandedSaleId === sale.id) {
      setExpandedSaleId(null);
      return;
    }

    setExpandedSaleId(sale.id);
    if (!expandedDetailsMap[sale.id]) {
      setLoadingDetailId(sale.id);
      try {
        const detail = await fetchSaleById(sale.id);
        setExpandedDetailsMap((prev) => ({ ...prev, [sale.id]: detail }));
      } catch {
        // Fallback to list record if fresh fetch fails
      } finally {
        setLoadingDetailId(null);
      }
    }
  };

  const filteredSales = useMemo(
    () =>
      filterBySelectedDay(
        sales,
        (s) => s.saleDate,
        salesDayMode,
        salesCustomDate,
      ),
    [sales, salesDayMode, salesCustomDate],
  );

  return (
    <>
      <section className="rounded-2xl border border-border bg-surface p-5 sm:p-8 shadow-2xs space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-lg font-bold text-foreground">
                مراقبة المبيعات والفواتير
              </h3>
              <span className="rounded-md bg-[#2563EB]/10 px-2.5 py-0.5 text-xs font-bold text-[#2563EB]">
                عرض فقط (View Only)
              </span>
            </div>
            <p className="text-xs text-muted mt-1">
              استعراض فواتير المبيعات الصادرة عبر الكاشير على هيئة بطاقات مع
              إمكانية توسيع تفاصيل كل فاتورة وطباعتها
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadSales(salesSearch)}
            disabled={isLoadingSales}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-background px-4 text-xs font-semibold text-foreground transition-colors hover:border-[#2563EB]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoadingSales ? "animate-spin" : ""}`}
            />
            <span>تحديث</span>
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadSales(salesSearch);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
            <input
              type="search"
              value={salesSearch}
              onChange={(e) => setSalesSearch(e.target.value)}
              placeholder="ابحث برقم الفاتورة (INV-...) أو اسم العميل أو الهاتف..."
              className="h-11 w-full rounded-xl border border-border bg-background pr-10 pl-4 text-xs sm:text-sm text-foreground focus:border-[#2563EB] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="h-11 rounded-xl bg-[#242424] text-white dark:bg-[#F5F5F5] dark:text-[#111111] px-5 text-xs font-semibold shrink-0"
          >
            بحث
          </button>
        </form>

        <DayFilterBar
          mode={salesDayMode}
          customDate={salesCustomDate}
          onModeChange={setSalesDayMode}
          onCustomDateChange={setSalesCustomDate}
          totalCount={sales.length}
          filteredCount={filteredSales.length}
          itemLabel="فاتورة"
        />

        {isLoadingSales ? (
          <div className="flex min-h-[180px] items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        ) : filteredSales.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-background/60 p-8 text-center">
            <p className="text-sm font-semibold text-foreground">
              لا توجد فواتير مبيعات مطابقة في هذا اليوم
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 items-start">
            {filteredSales.map((baseSale) => {
              const sale = expandedDetailsMap[baseSale.id] ?? baseSale;
              const isExpanded = expandedSaleId === sale.id;
              const isLoadingThis = loadingDetailId === sale.id;
              const statusMeta =
                PAYMENT_STATUS_META[sale.paymentStatus] ??
                PAYMENT_STATUS_META.unpaid;

              const hasSellers = Boolean(
                sale.phoneSellerName?.trim() ||
                  sale.maintenanceSellerName?.trim(),
              );

              return (
                <article
                  key={sale.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-background p-5 transition-all duration-200 ${
                    isExpanded
                      ? "md:col-span-2 xl:col-span-3 border-[#2563EB] shadow-md ring-1 ring-[#2563EB]/20"
                      : "border-border shadow-2xs hover:border-[#2563EB]/40"
                  }`}
                >
                  {/* Card Header */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <span
                          dir="ltr"
                          className="block truncate font-mono text-sm font-bold text-foreground"
                        >
                          {sale.invoiceNumber}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                          <Calendar className="h-3 w-3 shrink-0" />
                          <span>{formatSaleDateAr(sale.saleDate)}</span>
                        </span>
                      </div>

                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.badgeClass}`}
                      >
                        {statusMeta.label}
                      </span>
                    </div>

                    {/* Compact Key Info */}
                    <div className="grid grid-cols-2 gap-2 rounded-xl border border-border/70 bg-surface p-3 text-xs">
                      <div className="min-w-0">
                        <span className="block text-[10px] text-muted">
                          العميل
                        </span>
                        <strong className="block truncate font-semibold text-foreground">
                          {sale.customerName?.trim() || "عميل نقدي"}
                        </strong>
                      </div>
                      <div className="min-w-0">
                        <span className="block text-[10px] text-muted">
                          الكاشير
                        </span>
                        <strong className="block truncate font-semibold text-foreground">
                          {sale.cashierName || "—"}
                        </strong>
                      </div>
                    </div>

                    {/* Seller Attribution Pills (visible even in cropped view) */}
                    {hasSellers ? (
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        {sale.phoneSellerName?.trim() ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-[#2563EB]/30 bg-[#2563EB]/10 px-2.5 py-1 font-semibold text-[#2563EB]">
                            <UserCheck className="h-3 w-3 shrink-0" />
                            <span>بائع الهواتف: {sale.phoneSellerName}</span>
                          </span>
                        ) : null}
                        {sale.maintenanceSellerName?.trim() ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 font-semibold text-violet-600 dark:text-violet-400">
                            <UserCheck className="h-3 w-3 shrink-0" />
                            <span>
                              بائع الصيانة: {sale.maintenanceSellerName}
                            </span>
                          </span>
                        ) : null}
                      </div>
                    ) : null}

                    {/* Financial Highlights */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-xs">
                      <div>
                        <span className="block text-[10px] text-muted">
                          صافي الفاتورة
                        </span>
                        <strong className="text-base font-bold text-[#2563EB]">
                          {formatMoney(sale.finalAmount)}
                        </strong>
                      </div>
                      <div className="text-left">
                        <span className="block text-[10px] text-muted">
                          المدفوع
                        </span>
                        <strong className="font-bold text-foreground">
                          {formatMoney(sale.paidAmount)}
                        </strong>
                      </div>
                      <div className="text-left">
                        <span className="block text-[10px] text-muted">
                          الأصناف
                        </span>
                        <strong className="inline-flex items-center gap-1 font-bold text-foreground">
                          <Package className="h-3 w-3 text-muted" />
                          <span>{sale.items.length}</span>
                        </strong>
                      </div>
                    </div>

                    {/* Cropped Preview (when collapsed) */}
                    {!isExpanded && sale.items.length > 0 ? (
                      <div className="rounded-xl border border-border/60 bg-surface/60 px-3 py-2 text-[11px] text-muted space-y-1">
                        {sale.items.slice(0, 2).map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="truncate font-medium text-foreground">
                              {item.productName}
                            </span>
                            <span className="shrink-0 font-semibold">
                              ×{item.quantity}
                            </span>
                          </div>
                        ))}
                        {sale.items.length > 2 ? (
                          <p className="text-[10px] font-semibold text-[#2563EB]">
                            +{sale.items.length - 2} أصناف أخرى — اضغط «تفاصيل»
                            لعرض الكل
                          </p>
                        ) : null}
                      </div>
                    ) : null}

                    {/* Expanded Full Details Section */}
                    {isExpanded ? (
                      <div className="space-y-4 border-t border-border pt-4">
                        {isLoadingThis ? (
                          <div className="flex items-center gap-2 text-xs text-muted">
                            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
                            <span>جاري تحديث تفاصيل الفاتورة...</span>
                          </div>
                        ) : null}

                        {/* Extended Customer & Financial Metadata */}
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                          <div className="rounded-xl border border-border bg-surface p-3">
                            <span className="flex items-center gap-1 text-[11px] text-muted">
                              <Phone className="h-3 w-3 text-[#2563EB]" />
                              <span>هاتف العميل</span>
                            </span>
                            <strong
                              dir="ltr"
                              className="mt-1 block text-right font-mono font-bold text-foreground"
                            >
                              {sale.customerPhone?.trim() || "—"}
                            </strong>
                          </div>

                          <div className="rounded-xl border border-border bg-surface p-3">
                            <span className="block text-[11px] text-muted">
                              الإجمالي قبل الخصم
                            </span>
                            <strong className="mt-1 block font-bold text-foreground">
                              {formatMoney(sale.totalAmount)}
                            </strong>
                          </div>

                          <div className="rounded-xl border border-border bg-surface p-3">
                            <span className="block text-[11px] text-muted">
                              إجمالي الخصم
                            </span>
                            <strong className="mt-1 block font-bold text-amber-600 dark:text-amber-400">
                              {formatMoney(sale.discountAmount)}
                            </strong>
                          </div>

                          <div className="rounded-xl border border-border bg-surface p-3">
                            <span className="block text-[11px] text-muted">
                              المتبقي للسداد
                            </span>
                            <strong
                              className={`mt-1 block font-bold ${
                                sale.remainingAmount > 0
                                  ? "text-danger"
                                  : "text-emerald-600 dark:text-emerald-400"
                              }`}
                            >
                              {formatMoney(sale.remainingAmount)}
                            </strong>
                          </div>
                        </div>

                        {/* Payment Methods Breakdown */}
                        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface p-3.5 text-xs">
                          <span className="inline-flex items-center gap-1.5 font-bold text-foreground">
                            <CreditCard className="h-3.5 w-3.5 text-[#2563EB]" />
                            <span>طرق الدفع المسجلة:</span>
                          </span>
                          {sale.payments.length === 0 ? (
                            <span className="text-muted">لم تُسجل دفعات</span>
                          ) : (
                            sale.payments.map((pmt, pIdx) => (
                              <span
                                key={`${pmt.method}-${pIdx}`}
                                className="rounded-lg border border-[#2563EB]/30 bg-[#2563EB]/10 px-2.5 py-1 font-bold text-[#2563EB]"
                              >
                                {OWNER_PAYMENT_METHOD_LABELS[pmt.method] ??
                                  pmt.method}
                                : {formatMoney(pmt.amount)}
                              </span>
                            ))
                          )}
                        </div>

                        {/* Full Items List */}
                        <div className="space-y-2">
                          <h4 className="flex items-center gap-1.5 text-xs font-bold text-foreground">
                            <User className="h-3.5 w-3.5 text-[#2563EB]" />
                            <span>
                              جميع الأصناف المباعة ({sale.items.length})
                            </span>
                          </h4>
                          <div className="divide-y divide-border rounded-xl border border-border bg-surface">
                            {sale.items.map((item) => (
                              <div
                                key={item.id}
                                className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs"
                              >
                                <div className="space-y-1 min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-bold text-foreground">
                                      {item.productName}
                                    </span>
                                    <span className="rounded-md border border-border bg-background px-2 py-0.5 text-[10px] font-semibold text-muted">
                                      {ITEM_TYPE_LABEL[item.productType] ??
                                        item.productType}
                                    </span>
                                    {item.isGift ? (
                                      <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                                        هدية مجانية
                                      </span>
                                    ) : null}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                                    <span>
                                      {item.brand}
                                      {item.model ? ` • ${item.model}` : ""}
                                    </span>
                                    {item.imei ? (
                                      <span
                                        dir="ltr"
                                        className="rounded bg-[#2563EB]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#2563EB]"
                                      >
                                        IMEI: {item.imei}
                                      </span>
                                    ) : null}
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-3 text-muted">
                                  <span>الكمية: {item.quantity}</span>
                                  <span>
                                    سعر الوحدة: {formatMoney(item.unitPrice)}
                                  </span>
                                  {item.discountAmount > 0 ? (
                                    <span className="text-amber-600 dark:text-amber-400">
                                      خصم: {formatMoney(item.discountAmount)}
                                    </span>
                                  ) : null}
                                  <strong className="text-foreground">
                                    الإجمالي: {formatMoney(item.lineTotal)}
                                  </strong>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>

                  {/* Card Actions Footer */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
                    <button
                      type="button"
                      onClick={() => void handleToggleExpand(sale)}
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-colors ${
                        isExpanded
                          ? "bg-[#2563EB] text-white hover:opacity-90"
                          : "border border-border bg-surface text-foreground hover:border-[#2563EB] hover:text-[#2563EB]"
                      }`}
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" />
                          <span>إخفاء التفاصيل</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" />
                          <span>تفاصيل</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setPrintableSale(sale)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2563EB]/30 bg-[#2563EB]/10 px-3.5 py-2 text-xs font-bold text-[#2563EB] transition-colors hover:bg-[#2563EB] hover:text-white"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>طباعة / PDF</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <PrintableSaleInvoiceModal
        sale={printableSale}
        onClose={() => setPrintableSale(null)}
      />
    </>
  );
}
