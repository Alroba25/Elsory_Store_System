"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  Eye,
  Loader2,
  RefreshCw,
  Smartphone,
  User,
  Wallet,
  X,
} from "lucide-react";
import {
  DayFilterBar,
  filterBySelectedDay,
  toLocalYmd,
  type DayFilterMode,
} from "@/src/components/dashboard/day-filter-bar";
import {
  fetchActiveShiftsForOwner,
  fetchShiftByIdForOwner,
  fetchShiftHistory,
  fetchShiftReportsForOwner,
  type ShiftReportGroup,
  type StoreShiftRecord,
} from "@/src/services/dashboard.service";
import {
  getFirstDayOfMonthString,
  getTodayDateString,
} from "@/src/components/dashboard/owner/owner-helpers";

function fmtEgp(val: number | undefined): string {
  return `${Number(val ?? 0).toLocaleString("ar-EG")} ج.م`;
}

function fmtDateTime(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("ar-EG", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getShiftDiscrepancySummary(sh: StoreShiftRecord): {
  totalShortage: number;
  totalOverage: number;
  hasAnyDiff: boolean;
} {
  const diffs = [
    sh.difference ?? 0,
    sh.visaDifference ?? 0,
    sh.instapayDifference ?? 0,
    sh.walletDifference ?? 0,
  ];
  let totalShortage = 0;
  let totalOverage = 0;
  for (const d of diffs) {
    if (d < -0.009) totalShortage += Math.abs(d);
    else if (d > 0.009) totalOverage += d;
  }
  return {
    totalShortage: Number(totalShortage.toFixed(2)),
    totalOverage: Number(totalOverage.toFixed(2)),
    hasAnyDiff: totalShortage > 0 || totalOverage > 0,
  };
}

function DiffBadge({ diff }: { diff: number | undefined }) {
  if (diff === undefined) return null;
  if (Math.abs(diff) <= 0.009) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-success/10 px-2 py-0.5 text-[11px] font-bold text-success">
        <CheckCircle2 className="h-3 w-3" />
        <span>متطابق</span>
      </span>
    );
  }
  if (diff < 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-danger/10 px-2 py-0.5 text-[11px] font-bold text-danger">
        <AlertTriangle className="h-3 w-3" />
        <span>عجز {fmtEgp(Math.abs(diff))}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-400">
      <AlertTriangle className="h-3 w-3" />
      <span>زيادة {fmtEgp(diff)}</span>
    </span>
  );
}

export function OwnerShiftsSection() {
  const [activeShifts, setActiveShifts] = useState<StoreShiftRecord[]>([]);
  const [shiftHistory, setShiftHistory] = useState<StoreShiftRecord[]>([]);
  const [shiftReports, setShiftReports] = useState<ShiftReportGroup[]>([]);
  const [selectedShiftDetail, setSelectedShiftDetail] =
    useState<StoreShiftRecord | null>(null);
  const [shiftStartDate, setShiftStartDate] = useState<string>(
    getFirstDayOfMonthString(),
  );
  const [shiftEndDate, setShiftEndDate] = useState<string>(
    getTodayDateString(),
  );
  const [isLoadingShifts, setIsLoadingShifts] = useState<boolean>(false);
  const [shiftsDayMode, setShiftsDayMode] = useState<DayFilterMode>("today");
  const [shiftsCustomDate, setShiftsCustomDate] = useState<string>(() =>
    toLocalYmd(),
  );

  const loadShifts = useCallback(
    async (startDate?: string, endDate?: string) => {
      setIsLoadingShifts(true);
      try {
        const [activeRes, historyRes, reportsRes] = await Promise.allSettled([
          fetchActiveShiftsForOwner(),
          fetchShiftHistory(),
          fetchShiftReportsForOwner({ startDate, endDate }),
        ]);
        if (activeRes.status === "fulfilled") setActiveShifts(activeRes.value);
        if (historyRes.status === "fulfilled")
          setShiftHistory(historyRes.value);
        if (reportsRes.status === "fulfilled")
          setShiftReports(reportsRes.value);
      } finally {
        setIsLoadingShifts(false);
      }
    },
    [],
  );

  useEffect(() => {
    const init = async () => {
      await loadShifts(shiftStartDate, shiftEndDate);
    };
    void init();
  }, [loadShifts, shiftStartDate, shiftEndDate]);

  const filteredHistory = filterBySelectedDay(
    shiftHistory,
    (sh) => sh.openedAt,
    shiftsDayMode,
    shiftsCustomDate,
  );

  return (
    <section className="rounded-2xl border border-border bg-surface p-6 sm:p-8 shadow-2xs space-y-6">
      {/* Header & Date Range Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h3 className="text-lg font-bold text-foreground">
            مراقبة الورديات وتقارير الخزينة
          </h3>
          <p className="text-xs text-muted">
            متابعة الورديات النشطة، سجل الإغلاقات، وحالة مطابقة النقدي ووسائل
            الدفع الإلكتروني لكل كاشير
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="date"
            aria-label="من تاريخ"
            value={shiftStartDate}
            onChange={(e) => setShiftStartDate(e.target.value)}
            className="h-9 rounded-xl border border-border bg-background px-3 text-xs text-foreground focus:border-[#2563EB] focus:outline-none"
          />
          <input
            type="date"
            aria-label="إلى تاريخ"
            value={shiftEndDate}
            onChange={(e) => setShiftEndDate(e.target.value)}
            className="h-9 rounded-xl border border-border bg-background px-3 text-xs text-foreground focus:border-[#2563EB] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void loadShifts(shiftStartDate, shiftEndDate)}
            disabled={isLoadingShifts}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isLoadingShifts ? "animate-spin" : ""}`}
            />
            <span>تحديث</span>
          </button>
        </div>
      </div>

      {isLoadingShifts ? (
        <div className="flex min-h-[200px] items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
        </div>
      ) : (
        <div className="space-y-6">
          {/* 1. Shift Reports Summary by Cashier */}
          {shiftReports.length > 0 ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-foreground">
                  ملخص تقارير الورديات حسب الكاشير ({shiftReports.length})
                </h4>
                <span className="text-[11px] text-muted">
                  الفترة: {shiftStartDate} ← {shiftEndDate}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {shiftReports.map((rep) => {
                  const totalAllSales =
                    rep.totalCashSales +
                    rep.totalVisaSales +
                    rep.totalInstapaySales +
                    rep.totalWalletSales;
                  const totalAllShortage =
                    rep.totalShortage +
                    rep.totalVisaShortage +
                    rep.totalInstapayShortage +
                    rep.totalWalletShortage;
                  const totalAllOverage =
                    rep.totalOverage +
                    rep.totalVisaOverage +
                    rep.totalInstapayOverage +
                    rep.totalWalletOverage;

                  const channels = [
                    {
                      key: "cash",
                      title: "النقدي (Cash)",
                      icon: Banknote,
                      sales: rep.totalCashSales,
                      refunds: rep.totalCashRefunds,
                      shortage: rep.totalShortage,
                      overage: rep.totalOverage,
                    },
                    {
                      key: "visa",
                      title: "الفيزا (Visa)",
                      icon: CreditCard,
                      sales: rep.totalVisaSales,
                      refunds: rep.totalVisaRefunds,
                      shortage: rep.totalVisaShortage,
                      overage: rep.totalVisaOverage,
                    },
                    {
                      key: "instapay",
                      title: "إنستا باي (InstaPay)",
                      icon: Smartphone,
                      sales: rep.totalInstapaySales,
                      refunds: rep.totalInstapayRefunds,
                      shortage: rep.totalInstapayShortage,
                      overage: rep.totalInstapayOverage,
                    },
                    {
                      key: "wallet",
                      title: "المحفظة (Wallet)",
                      icon: Wallet,
                      sales: rep.totalWalletSales,
                      refunds: rep.totalWalletRefunds,
                      shortage: rep.totalWalletShortage,
                      overage: rep.totalWalletOverage,
                    },
                  ];

                  return (
                    <div
                      key={rep.cashierId || rep.cashierName}
                      className="rounded-2xl border border-border bg-background p-5 space-y-4 shadow-2xs"
                    >
                      {/* Cashier Header & Overall Status */}
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-[#2563EB]">
                            <User className="h-5 w-5" />
                          </div>
                          <div>
                            <div className="text-sm font-bold text-foreground">
                              {rep.cashierName}
                            </div>
                            <div className="text-[11px] text-muted">
                              {rep.totalShifts} وردية • مفتوحة: {rep.openShifts}{" "}
                              • مغلقة: {rep.closedShifts}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {totalAllShortage > 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-1 text-[11px] font-bold text-danger">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              <span>عجز: {fmtEgp(totalAllShortage)}</span>
                            </span>
                          ) : null}
                          {totalAllOverage > 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              <span>زيادة: {fmtEgp(totalAllOverage)}</span>
                            </span>
                          ) : null}
                          {totalAllShortage === 0 && totalAllOverage === 0 ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-success/30 bg-success/10 px-2.5 py-1 text-[11px] font-bold text-success">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>متطابقة بالكامل</span>
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {/* Totals Strip */}
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="rounded-xl border border-border bg-surface p-2.5">
                          <span className="block text-[11px] text-muted">
                            إجمالي المبيعات
                          </span>
                          <strong className="text-foreground">
                            {fmtEgp(totalAllSales)}
                          </strong>
                        </div>
                        <div className="rounded-xl border border-border bg-surface p-2.5">
                          <span className="block text-[11px] text-muted">
                            إيداعات الخزينة
                          </span>
                          <strong className="text-success">
                            +{fmtEgp(rep.totalDeposits)}
                          </strong>
                        </div>
                        <div className="rounded-xl border border-border bg-surface p-2.5">
                          <span className="block text-[11px] text-muted">
                            مسحوبات الخزينة
                          </span>
                          <strong className="text-danger">
                            -{fmtEgp(rep.totalWithdrawals)}
                          </strong>
                        </div>
                      </div>

                      {/* 4 Payment Channels Breakdown */}
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {channels.map((ch) => {
                          const Icon = ch.icon;
                          const hasIssue = ch.shortage > 0 || ch.overage > 0;
                          return (
                            <div
                              key={ch.key}
                              className={`rounded-xl border p-3 text-xs space-y-2 ${
                                ch.shortage > 0
                                  ? "border-danger/35 bg-danger/5"
                                  : ch.overage > 0
                                    ? "border-amber-500/35 bg-amber-500/5"
                                    : "border-border bg-surface"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 font-bold text-foreground">
                                  <Icon className="h-3.5 w-3.5 text-[#2563EB]" />
                                  <span>{ch.title}</span>
                                </span>
                                {!hasIssue ? (
                                  <span className="text-[10px] font-bold text-success">
                                    متطابق
                                  </span>
                                ) : null}
                              </div>

                              <div className="flex items-center justify-between text-[11px] text-muted">
                                <span>المبيعات:</span>
                                <strong className="text-foreground">
                                  {fmtEgp(ch.sales)}
                                </strong>
                              </div>

                              {ch.refunds > 0 ? (
                                <div className="flex items-center justify-between text-[11px] text-muted">
                                  <span>المرتجعات:</span>
                                  <strong className="text-danger">
                                    -{fmtEgp(ch.refunds)}
                                  </strong>
                                </div>
                              ) : null}

                              {ch.shortage > 0 || ch.overage > 0 ? (
                                <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/60">
                                  {ch.shortage > 0 ? (
                                    <span className="rounded-md bg-danger/15 px-2 py-0.5 text-[10px] font-bold text-danger">
                                      عجز: {fmtEgp(ch.shortage)}
                                    </span>
                                  ) : null}
                                  {ch.overage > 0 ? (
                                    <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                      زيادة: {fmtEgp(ch.overage)}
                                    </span>
                                  ) : null}
                                </div>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* 2. Active Shifts & Shift History */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Active Shifts */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-foreground">
                  الورديات المفتوحة حالياً ({activeShifts.length})
                </h4>
                {activeShifts.length > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-0.5 text-[11px] font-bold text-success">
                    <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" />
                    <span>نشطة الآن</span>
                  </span>
                ) : null}
              </div>

              {activeShifts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-background/60 p-6 text-center text-xs text-muted">
                  لا توجد ورديات مفتوحة حالياً
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeShifts.map((sh) => (
                    <div
                      key={sh.id}
                      className="rounded-xl border border-border bg-background p-4 text-xs space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-foreground">
                              {sh.cashierName}
                            </span>
                            <span className="rounded-md bg-success/10 px-2 py-0.5 text-[10px] font-bold text-success">
                              مفتوحة
                            </span>
                          </div>
                          <div className="inline-flex items-center gap-1 text-[11px] text-muted">
                            <Clock className="h-3 w-3" />
                            <span>فُتحت: {fmtDateTime(sh.openedAt)}</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const d = await fetchShiftByIdForOwner(sh.id);
                              setSelectedShiftDetail(d);
                            } catch {
                              setSelectedShiftDetail(sh);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 font-semibold text-foreground transition-colors hover:border-[#2563EB] hover:text-[#2563EB]"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          <span>التفاصيل</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                        <div className="rounded-lg border border-border bg-surface px-2.5 py-1.5">
                          <span className="text-muted block">الافتتاح</span>
                          <strong className="text-foreground">
                            {fmtEgp(sh.openingCash)}
                          </strong>
                        </div>
                        <div className="rounded-lg border border-border bg-surface px-2.5 py-1.5">
                          <span className="text-muted block">نقدي (Cash)</span>
                          <strong className="text-success">
                            {fmtEgp(sh.totalCashSales)}
                          </strong>
                        </div>
                        <div className="rounded-lg border border-border bg-surface px-2.5 py-1.5">
                          <span className="text-muted block">إلكتروني</span>
                          <strong className="text-[#2563EB]">
                            {fmtEgp(
                              sh.totalVisaSales +
                                sh.totalInstapaySales +
                                sh.totalWalletSales,
                            )}
                          </strong>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Shift History */}
            <div className="space-y-3">
              <h4 className="text-sm font-bold text-foreground">
                سجل الورديات حسب اليوم ({filteredHistory.length})
              </h4>

              <DayFilterBar
                mode={shiftsDayMode}
                customDate={shiftsCustomDate}
                onModeChange={setShiftsDayMode}
                onCustomDateChange={setShiftsCustomDate}
                totalCount={shiftHistory.length}
                filteredCount={filteredHistory.length}
                itemLabel="وردية"
              />

              {filteredHistory.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border bg-background/60 p-6 text-center text-xs text-muted">
                  لا يوجد سجل ورديات في هذا اليوم
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-0.5">
                  {filteredHistory.map((sh) => {
                    const disc = getShiftDiscrepancySummary(sh);
                    return (
                      <div
                        key={sh.id}
                        className="rounded-xl border border-border bg-background p-4 text-xs space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm text-foreground">
                                {sh.cashierName}
                              </span>
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                  sh.status === "open"
                                    ? "bg-success/10 text-success"
                                    : "border border-border bg-surface text-muted"
                                }`}
                              >
                                {sh.status === "open" ? "مفتوحة" : "مغلقة"}
                              </span>
                              {sh.status === "closed" ? (
                                disc.totalShortage > 0 ? (
                                  <span className="rounded-md bg-danger/10 px-2 py-0.5 text-[10px] font-bold text-danger">
                                    عجز {fmtEgp(disc.totalShortage)}
                                  </span>
                                ) : disc.totalOverage > 0 ? (
                                  <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                                    زيادة {fmtEgp(disc.totalOverage)}
                                  </span>
                                ) : (
                                  <span className="rounded-md bg-success/10 px-2 py-0.5 text-[10px] font-bold text-success">
                                    متطابقة
                                  </span>
                                )
                              ) : null}
                            </div>
                            <div className="text-[11px] text-muted">
                              الفتح: {fmtDateTime(sh.openedAt)}
                              {sh.closedAt
                                ? ` • الإغلاق: ${fmtDateTime(sh.closedAt)}`
                                : ""}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const d = await fetchShiftByIdForOwner(sh.id);
                                setSelectedShiftDetail(d);
                              } catch {
                                setSelectedShiftDetail(sh);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 font-semibold text-foreground transition-colors hover:border-[#2563EB] hover:text-[#2563EB]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>التفاصيل</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                          <span>
                            الافتتاح:{" "}
                            <strong className="text-foreground">
                              {fmtEgp(sh.openingCash)}
                            </strong>
                          </span>
                          {sh.closingCash !== undefined ? (
                            <span>
                              • الإغلاق النقدي:{" "}
                              <strong className="text-foreground">
                                {fmtEgp(sh.closingCash)}
                              </strong>
                            </span>
                          ) : null}
                          {sh.totalVisaSales > 0 ? (
                            <span>
                              • فيزا:{" "}
                              <strong className="text-[#2563EB]">
                                {fmtEgp(sh.totalVisaSales)}
                              </strong>
                            </span>
                          ) : null}
                          {sh.totalInstapaySales > 0 ? (
                            <span>
                              • إنستا باي:{" "}
                              <strong className="text-[#2563EB]">
                                {fmtEgp(sh.totalInstapaySales)}
                              </strong>
                            </span>
                          ) : null}
                          {sh.totalWalletSales > 0 ? (
                            <span>
                              • محفظة:{" "}
                              <strong className="text-[#2563EB]">
                                {fmtEgp(sh.totalWalletSales)}
                              </strong>
                            </span>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* 3. Selected Shift Detailed Breakdown */}
          {selectedShiftDetail ? (
            <div className="rounded-2xl border border-[#2563EB]/40 bg-background p-5 sm:p-6 space-y-5 text-xs shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h5 className="font-bold text-sm sm:text-base text-foreground">
                      تفاصيل الوردية — الكاشير: {selectedShiftDetail.cashierName}
                    </h5>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        selectedShiftDetail.status === "open"
                          ? "bg-success/10 text-success"
                          : "border border-border bg-surface text-muted"
                      }`}
                    >
                      {selectedShiftDetail.status === "open"
                        ? "مفتوحة"
                        : "مغلقة"}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted">
                    وقت الفتح: {fmtDateTime(selectedShiftDetail.openedAt)}
                    {selectedShiftDetail.closedAt
                      ? ` • وقت الإغلاق: ${fmtDateTime(selectedShiftDetail.closedAt)}`
                      : ""}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedShiftDetail(null)}
                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>إغلاق</span>
                </button>
              </div>

              {/* Cash Drawer Breakdown */}
              <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold text-foreground">
                    <Banknote className="h-4 w-4 text-success" />
                    <span>الدرج النقدي (Cash)</span>
                  </span>
                  <DiffBadge diff={selectedShiftDetail.difference} />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-lg border border-border bg-background p-2.5">
                    <span className="block text-[11px] text-muted">
                      الرصيد الافتتاحي
                    </span>
                    <strong className="text-foreground">
                      {fmtEgp(selectedShiftDetail.openingCash)}
                    </strong>
                  </div>
                  <div className="rounded-lg border border-border bg-background p-2.5">
                    <span className="block text-[11px] text-muted">
                      المبيعات النقدية
                    </span>
                    <strong className="text-success">
                      {fmtEgp(selectedShiftDetail.totalCashSales)}
                    </strong>
                  </div>
                  <div className="rounded-lg border border-border bg-background p-2.5">
                    <span className="block text-[11px] text-muted">
                      المرتجعات النقدية
                    </span>
                    <strong className="text-danger">
                      {fmtEgp(selectedShiftDetail.totalCashRefunds)}
                    </strong>
                  </div>
                  <div className="rounded-lg border border-border bg-background p-2.5">
                    <span className="block text-[11px] text-muted">
                      إيداعات / مسحوبات
                    </span>
                    <strong className="text-foreground">
                      +{selectedShiftDetail.totalDeposits} / -
                      {selectedShiftDetail.totalWithdrawals} ج.م
                    </strong>
                  </div>
                  {selectedShiftDetail.expectedCash !== undefined ? (
                    <div className="rounded-lg border border-border bg-background p-2.5">
                      <span className="block text-[11px] text-muted">
                        المتوقع بالدرج
                      </span>
                      <strong className="text-foreground">
                        {fmtEgp(selectedShiftDetail.expectedCash)}
                      </strong>
                    </div>
                  ) : null}
                  {selectedShiftDetail.closingCash !== undefined ? (
                    <div className="rounded-lg border border-border bg-background p-2.5">
                      <span className="block text-[11px] text-muted">
                        الفعلي عند الإغلاق
                      </span>
                      <strong className="text-foreground">
                        {fmtEgp(selectedShiftDetail.closingCash)}
                      </strong>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Electronic Channels Breakdown */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {[
                  {
                    key: "visa",
                    title: "ماكينة الفيزا (Visa)",
                    icon: CreditCard,
                    sales: selectedShiftDetail.totalVisaSales,
                    refunds: selectedShiftDetail.totalVisaRefunds,
                    expected: selectedShiftDetail.expectedVisa,
                    closing: selectedShiftDetail.closingVisa,
                    diff: selectedShiftDetail.visaDifference,
                  },
                  {
                    key: "instapay",
                    title: "إنستا باي (InstaPay)",
                    icon: Smartphone,
                    sales: selectedShiftDetail.totalInstapaySales,
                    refunds: selectedShiftDetail.totalInstapayRefunds,
                    expected: selectedShiftDetail.expectedInstapay,
                    closing: selectedShiftDetail.closingInstapay,
                    diff: selectedShiftDetail.instapayDifference,
                  },
                  {
                    key: "wallet",
                    title: "المحافظ الإلكترونية (Wallet)",
                    icon: Wallet,
                    sales: selectedShiftDetail.totalWalletSales,
                    refunds: selectedShiftDetail.totalWalletRefunds,
                    expected: selectedShiftDetail.expectedWallet,
                    closing: selectedShiftDetail.closingWallet,
                    diff: selectedShiftDetail.walletDifference,
                  },
                ].map((ch) => {
                  const Icon = ch.icon;
                  return (
                    <div
                      key={ch.key}
                      className="rounded-xl border border-border bg-surface p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#2563EB]">
                          <Icon className="h-3.5 w-3.5" />
                          <span>{ch.title}</span>
                        </span>
                        <DiffBadge diff={ch.diff} />
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-[11px]">
                        <div className="rounded-lg border border-border bg-background p-2">
                          <span className="block text-muted">المبيعات</span>
                          <strong className="text-foreground">
                            {fmtEgp(ch.sales)}
                          </strong>
                        </div>
                        <div className="rounded-lg border border-border bg-background p-2">
                          <span className="block text-muted">المرتجعات</span>
                          <strong className="text-danger">
                            {fmtEgp(ch.refunds)}
                          </strong>
                        </div>
                        {ch.expected !== undefined ? (
                          <div className="rounded-lg border border-border bg-background p-2">
                            <span className="block text-muted">المتوقع</span>
                            <strong className="text-foreground">
                              {fmtEgp(ch.expected)}
                            </strong>
                          </div>
                        ) : null}
                        {ch.closing !== undefined ? (
                          <div className="rounded-lg border border-border bg-background p-2">
                            <span className="block text-muted">الفعلي</span>
                            <strong className="text-foreground">
                              {fmtEgp(ch.closing)}
                            </strong>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Cash Movements List */}
              {selectedShiftDetail.movements.length > 0 ? (
                <div className="space-y-2 border-t border-border pt-3">
                  <h6 className="font-bold text-foreground">
                    حركات الخزينة خلال الوردية (
                    {selectedShiftDetail.movements.length})
                  </h6>
                  <div className="divide-y divide-border rounded-xl border border-border bg-surface">
                    {selectedShiftDetail.movements.map((mv) => (
                      <div
                        key={mv.id}
                        className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-[11px]"
                      >
                        <div>
                          <span
                            className={`font-bold ${
                              mv.type === "deposit"
                                ? "text-success"
                                : "text-danger"
                            }`}
                          >
                            {mv.type === "deposit" ? "إيداع" : "سحب"}:{" "}
                            {fmtEgp(mv.amount)}
                          </span>
                          <span className="mx-2 text-muted">•</span>
                          <span className="text-foreground">{mv.reason}</span>
                        </div>
                        <span className="text-muted">
                          {fmtDateTime(mv.createdAt)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
