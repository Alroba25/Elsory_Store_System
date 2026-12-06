"use client";

import { useMemo } from "react";
import {
  Coins,
  Headphones,
  Smartphone,
  Store,
  Warehouse,
  Wrench,
} from "lucide-react";
import type {
  ProductType,
  StoreProductItem,
} from "@/src/types/dashboard.types";

interface OwnerInventorySummaryProps {
  products: StoreProductItem[];
  onQuickFilter?: (location: "store" | "warehouse", type: ProductType) => void;
}

interface CategoryBucket {
  units: number;
  itemsCount: number;
  retailValue: number;
}

interface LocationBreakdown {
  phone: CategoryBucket;
  accessory: CategoryBucket;
  maintenance: CategoryBucket;
  totalUnits: number;
  totalRetailValue: number;
}

function createEmptyBucket(): CategoryBucket {
  return { units: 0, itemsCount: 0, retailValue: 0 };
}

function formatMoneyAr(val: number): string {
  return `${Number(val || 0).toLocaleString("ar-EG")} ج.م`;
}

function formatNumberAr(val: number): string {
  return Number(val || 0).toLocaleString("ar-EG");
}

const CATEGORY_CARDS: ReadonlyArray<{
  key: ProductType;
  label: string;
  unitLabel: string;
  icon: typeof Smartphone;
  iconBg: string;
  iconColor: string;
}> = [
  {
    key: "phone",
    label: "الهواتف",
    unitLabel: "جهاز",
    icon: Smartphone,
    iconBg: "bg-[#2563EB]/10",
    iconColor: "text-[#2563EB]",
  },
  {
    key: "accessory",
    label: "الإكسسوارات",
    unitLabel: "قطعة",
    icon: Headphones,
    iconBg: "bg-emerald-500/10",
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
  {
    key: "maintenance",
    label: "الصيانة",
    unitLabel: "قطعة",
    icon: Wrench,
    iconBg: "bg-amber-500/10",
    iconColor: "text-amber-600 dark:text-amber-400",
  },
];

export function OwnerInventorySummary({
  products,
  onQuickFilter,
}: OwnerInventorySummaryProps) {
  const summary = useMemo(() => {
    const store: LocationBreakdown = {
      phone: createEmptyBucket(),
      accessory: createEmptyBucket(),
      maintenance: createEmptyBucket(),
      totalUnits: 0,
      totalRetailValue: 0,
    };
    const warehouse: LocationBreakdown = {
      phone: createEmptyBucket(),
      accessory: createEmptyBucket(),
      maintenance: createEmptyBucket(),
      totalUnits: 0,
      totalRetailValue: 0,
    };

    for (const item of products) {
      if (!item.isActive) continue;
      const price = Number(item.sellingPrice) || 0;
      const sQty = Number(item.storeQuantity) || 0;
      const wQty = Number(item.warehouseQuantity) || 0;

      if (sQty > 0) {
        const b = store[item.type];
        b.units += sQty;
        b.itemsCount += 1;
        b.retailValue += sQty * price;
        store.totalUnits += sQty;
        store.totalRetailValue += sQty * price;
      }

      if (wQty > 0) {
        const b = warehouse[item.type];
        b.units += wQty;
        b.itemsCount += 1;
        b.retailValue += wQty * price;
        warehouse.totalUnits += wQty;
        warehouse.totalRetailValue += wQty * price;
      }
    }

    return {
      store,
      warehouse,
      grandTotalUnits: store.totalUnits + warehouse.totalUnits,
      grandTotalRetailValue:
        store.totalRetailValue + warehouse.totalRetailValue,
    };
  }, [products]);

  const panels: ReadonlyArray<{
    location: "store" | "warehouse";
    title: string;
    subtitle: string;
    icon: typeof Store;
    accentBadgeClass: string;
    borderAccentClass: string;
    data: LocationBreakdown;
  }> = [
    {
      location: "store",
      title: "مخزون المحل (Store)",
      subtitle: "البضاعة المتاحة حالياً للبيع في الفرع",
      icon: Store,
      accentBadgeClass:
        "border-[#2563EB]/30 bg-[#2563EB]/10 text-[#2563EB]",
      borderAccentClass: "border-[#2563EB]/25",
      data: summary.store,
    },
    {
      location: "warehouse",
      title: "مخزون المخزن (Warehouse)",
      subtitle: "البضاعة المحفوظة في المخزن قبل التحويل للمحل",
      icon: Warehouse,
      accentBadgeClass:
        "border-violet-500/30 bg-violet-500/10 text-violet-600 dark:text-violet-400",
      borderAccentClass: "border-violet-500/25",
      data: summary.warehouse,
    },
  ];

  return (
    <section
      aria-label="ملخص أرصدة وقيمة المخزون"
      className="space-y-4"
    >
      {/* Grand Total Executive Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#242424] bg-[#111111] px-5 py-4 text-[#F5F5F5] shadow-md">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#2563EB]/20 text-[#60A5FA]">
            <Coins className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#F5F5F5]">
              إجمالي قيمة البضاعة في المحل والمخزن (بسعر البيع)
            </h3>
            <p className="text-xs text-[#A6A6A6]">
              إجمالي الوحدات النشطة:{" "}
              <strong className="text-[#F5F5F5]">
                {formatNumberAr(summary.grandTotalUnits)}
              </strong>{" "}
              وحدة
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-[#2563EB]/30 bg-[#2563EB]/15 px-4 py-2 text-left">
          <span className="block text-[10px] font-semibold text-[#93C5FD]">
            إجمالي القيمة البيعية
          </span>
          <strong className="text-lg sm:text-xl font-extrabold text-white">
            {formatMoneyAr(summary.grandTotalRetailValue)}
          </strong>
        </div>
      </div>

      {/* Store vs Warehouse Separate Panels */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {panels.map((panel) => {
          const PanelIcon = panel.icon;
          return (
            <div
              key={panel.location}
              className={`rounded-2xl border bg-surface p-5 shadow-2xs space-y-4 ${panel.borderAccentClass}`}
            >
              {/* Panel Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3.5">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${panel.accentBadgeClass}`}
                  >
                    <PanelIcon className="h-5 w-5" />
                  </span>
                  <div>
                    <h4 className="text-sm sm:text-base font-bold text-foreground">
                      {panel.title}
                    </h4>
                    <p className="text-[11px] text-muted">{panel.subtitle}</p>
                  </div>
                </div>

                <div className="text-left">
                  <span className="block text-[10px] text-muted">
                    إجمالي {panel.location === "store" ? "المحل" : "المخزن"} (
                    {formatNumberAr(panel.data.totalUnits)} وحدة)
                  </span>
                  <strong className="text-sm sm:text-base font-extrabold text-foreground">
                    {formatMoneyAr(panel.data.totalRetailValue)}
                  </strong>
                </div>
              </div>

              {/* 3 Category Valuation Cards (Phones / Accessories / Maintenance) */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {CATEGORY_CARDS.map((cat) => {
                  const CatIcon = cat.icon;
                  const bucket = panel.data[cat.key];
                  return (
                    <button
                      key={`${panel.location}-${cat.key}`}
                      type="button"
                      onClick={() => onQuickFilter?.(panel.location, cat.key)}
                      className="group flex flex-col justify-between rounded-xl border border-border bg-background p-3.5 text-right transition-all duration-150 hover:border-[#2563EB]/50 hover:shadow-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-foreground group-hover:text-[#2563EB]">
                          {cat.label}
                        </span>
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${cat.iconBg} ${cat.iconColor}`}
                        >
                          <CatIcon className="h-4 w-4" />
                        </span>
                      </div>

                      <div className="mt-3 space-y-1">
                        <div className="flex items-baseline gap-1.5">
                          <strong className="text-lg font-extrabold text-foreground">
                            {formatNumberAr(bucket.units)}
                          </strong>
                          <span className="text-[11px] font-medium text-muted">
                            {cat.unitLabel}
                          </span>
                        </div>
                        <div className="border-t border-border/60 pt-1.5 text-xs font-bold text-[#2563EB]">
                          {formatMoneyAr(bucket.retailValue)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
