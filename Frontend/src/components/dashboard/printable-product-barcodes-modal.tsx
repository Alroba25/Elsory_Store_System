"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bug, Download, Printer, ScanBarcode, X } from "lucide-react";
import type { StoreProductItem } from "@/src/services/dashboard.service";
import { encodeCode128Bars } from "@/src/utils/barcode";
import { buildRepeatedCanvasPdfBlob } from "@/src/utils/pdf-builder";

export type BarcodeLabelSizeId =
  | "40x25"
  | "38x25"
  | "40x30"
  | "50x25"
  | "50x30"
  | "58x30"
  | "58x40";

export interface BarcodeLabelPreset {
  id: BarcodeLabelSizeId;
  label: string;
  widthMm: number;
  heightMm: number;
}

export const BARCODE_LABEL_PRESETS: readonly BarcodeLabelPreset[] = [
  { id: "40x25", label: "40×25 مم (افتراضي)", widthMm: 40, heightMm: 25 },
  { id: "38x25", label: "38×25 مم", widthMm: 38, heightMm: 25 },
  { id: "40x30", label: "40×30 مم", widthMm: 40, heightMm: 30 },
  { id: "50x25", label: "50×25 مم", widthMm: 50, heightMm: 25 },
  { id: "50x30", label: "50×30 مم", widthMm: 50, heightMm: 30 },
  { id: "58x30", label: "58×30 مم", widthMm: 58, heightMm: 30 },
  { id: "58x40", label: "58×40 مم", widthMm: 58, heightMm: 40 },
] as const;

const LABEL_SIZE_STORAGE_KEY = "elsory_barcode_label_size";
const ARABIC_FONT_FAMILY = "'IBM Plex Sans Arabic', Tahoma, Arial, sans-serif";
const MONO_FONT_FAMILY = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
const PX_PER_MM = 16; // ~406 DPI for optional PDF export

interface IframeDebugMetrics {
  generatedPages: number;
  labelBoxPx: string;
  labelBoxMm: string;
  barcodeBoxPx: string;
  barcodeFillPercent: number;
  hasTransform: boolean;
  writingMode: string;
}

function getPresetById(id: BarcodeLabelSizeId): BarcodeLabelPreset {
  return (
    BARCODE_LABEL_PRESETS.find((p) => p.id === id) ?? BARCODE_LABEL_PRESETS[0]
  );
}

function loadSavedLabelSize(): BarcodeLabelSizeId {
  if (typeof window === "undefined") return "40x25";
  try {
    const saved = window.localStorage.getItem(LABEL_SIZE_STORAGE_KEY);
    if (
      saved &&
      BARCODE_LABEL_PRESETS.some((preset) => preset.id === saved)
    ) {
      return saved as BarcodeLabelSizeId;
    }
  } catch {
    // Ignore storage errors
  }
  return "40x25";
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildCode128SvgMarkup(value: string): string {
  const { bars, totalModules } = encodeCode128Bars(value);
  const rects = bars
    .map(
      (bar) =>
        `<rect x="${bar.x}" y="0" width="${bar.width}" height="100" fill="#000000"/>`,
    )
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalModules} 100" preserveAspectRatio="none" shape-rendering="crispEdges" class="barcode-svg"><rect x="0" y="0" width="${totalModules}" height="100" fill="#ffffff"/>${rects}</svg>`;
}

/**
 * Builds a browser-native vector HTML+SVG print document for Windows thermal label printers.
 *
 * CRITICAL ROOT-CAUSE FIX FOR CHROMIUM + WINDOWS THERMAL LABEL DRIVERS:
 * 1. Do NOT set `@page { size: 40mm 25mm; }`!
 *    Windows thermal label drivers (Xprinter / Rongta / Gprinter / TSC) define a 40x25mm
 *    horizontal sticker as DMORIENT_PORTRAIT (40mm printhead width x 25mm feed height).
 *    When Chromium sees `@page { size: 40mm 25mm }` (width > height), Chromium automatically
 *    forces DMORIENT_LANDSCAPE and hides the Layout dropdown — causing the Windows thermal
 *    driver to rotate the entire label 90 degrees and leave ~37% of the sticker blank!
 *    Using `@page { margin: 0; }` (without forcing a landscape `size:`) keeps DMORIENT_PORTRAIT,
 *    matches the driver's native 40x25mm horizontal sticker, and leaves Chrome's Layout
 *    control unlocked.
 * 2. Prevent sub-pixel blank overflow labels:
 *    At 96 CSS DPI, 25mm = 94.49px which can round up to 95px (25.14mm) and spill onto a
 *    blank page after every sticker. Subtracting 0.8mm from height (24.2mm) and 0.4mm from
 *    width (39.6mm) ensures every sticker fits strictly on ONE physical label with ZERO
 *    blank spillover labels.
 */
export function buildBarcodePrintHtmlDocument(
  product: StoreProductItem,
  barcodeValue: string,
  preset: BarcodeLabelPreset,
  count: number,
): string {
  const safeName = escapeHtml(product.name.trim());
  const safeDigits = escapeHtml(barcodeValue.trim());
  const svgMarkup = buildCode128SvgMarkup(barcodeValue);

  const safeWidthMm = Number(Math.max(20, preset.widthMm - 0.4).toFixed(2));
  const safeHeightMm = Number(Math.max(15, preset.heightMm - 0.8).toFixed(2));

  const scaleH = preset.heightMm / 25;
  const storeFontPt = Math.max(6.2, Math.min(8.5, Number((6.6 * scaleH).toFixed(2))));
  const nameFontPt = Math.max(7.2, Math.min(10.5, Number((8.0 * scaleH).toFixed(2))));
  const digitsFontPt = Math.max(6.8, Math.min(9.5, Number((7.4 * scaleH).toFixed(2))));
  const barcodeHeightMm = Number((safeHeightMm * 0.47).toFixed(2));
  const padY = Number(Math.max(0.7, safeHeightMm * 0.032).toFixed(2));
  const padX = Number(Math.max(0.6, safeWidthMm * 0.018).toFixed(2));

  const singleLabelHtml = `<section class="label-page"><div class="store-name">ELSORY STORE</div><div class="product-name" dir="rtl">${safeName}</div><div class="barcode-box">${svgMarkup}</div><div class="barcode-digits" dir="ltr">${safeDigits}</div></section>`;

  const labelsHtml = Array.from({ length: count }, () => singleLabelHtml).join("");

  return `<!DOCTYPE html>
<html lang="ar">
<head>
  <meta charset="utf-8" />
  <title>Barcode ${safeDigits}</title>
  <style>
    @page {
      margin: 0;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    html,
    body {
      width: ${safeWidthMm}mm;
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #000000;
      font-family: ${ARABIC_FONT_FAMILY};
      direction: ltr;
      writing-mode: horizontal-tb;
      overflow-x: hidden;
    }

    .label-page {
      width: ${safeWidthMm}mm;
      height: ${safeHeightMm}mm;
      padding: ${padY}mm ${padX}mm;
      background: #ffffff;
      color: #000000;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      text-align: center;
      transform: none;
      writing-mode: horizontal-tb;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .label-page:not(:last-child) {
      page-break-after: always;
      break-after: page;
    }

    .label-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }

    .store-name {
      width: 100%;
      font-size: ${storeFontPt}pt;
      font-weight: 800;
      line-height: 1.05;
      letter-spacing: 0.3px;
      color: #000000;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      direction: ltr;
    }

    .product-name {
      width: 100%;
      font-size: ${nameFontPt}pt;
      font-weight: 800;
      line-height: 1.15;
      color: #000000;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      padding: 0 0.4mm;
    }

    .barcode-box {
      width: 100%;
      height: ${barcodeHeightMm}mm;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #ffffff;
      overflow: hidden;
    }

    .barcode-svg {
      display: block;
      width: 100%;
      height: 100%;
      shape-rendering: crispEdges;
    }

    .barcode-digits {
      width: 100%;
      font-family: ${MONO_FONT_FAMILY};
      font-size: ${digitsFontPt}pt;
      font-weight: 800;
      line-height: 1.05;
      letter-spacing: 0.6px;
      color: #000000;
      white-space: nowrap;
      overflow: hidden;
    }
  </style>
</head>
<body>${labelsHtml}</body>
</html>`;
}

export function Code128BarcodeSvg({
  value,
  height = 48,
}: {
  value: string;
  height?: number;
}) {
  const { bars, totalModules } = encodeCode128Bars(value);

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${totalModules} ${height}`}
      className="mx-auto block w-full bg-white"
      style={{ height: `${height}px` }}
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      role="img"
      aria-label={`Barcode ${value}`}
    >
      <rect x={0} y={0} width={totalModules} height={height} fill="#ffffff" />
      {bars.map((bar, idx) => (
        <rect
          key={`${bar.x}-${idx}`}
          x={bar.x}
          y={0}
          width={bar.width}
          height={height}
          fill="#000000"
        />
      ))}
    </svg>
  );
}

/**
 * Renders a single high-resolution horizontal thermal barcode sticker sized precisely
 * to `preset` (e.g. 40mm x 25mm at ~406 DPI) for optional PDF download.
 */
function renderSingleBarcodeStickerCanvas(
  product: StoreProductItem,
  barcodeValue: string,
  preset: BarcodeLabelPreset,
): HTMLCanvasElement {
  const width = Math.round(preset.widthMm * PX_PER_MM);
  const height = Math.round(preset.heightMm * PX_PER_MM);
  const scale = Math.min(width / 640, height / 400);

  const padX = Math.max(12, Math.round(width * 0.025));
  const padTop = Math.max(10, Math.round(height * 0.04));
  const padBottom = Math.max(10, Math.round(height * 0.045));
  const maxTextWidth = width - padX * 2;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  // 1. Store Header
  const headerFontSize = Math.max(22, Math.round(28 * scale));
  ctx.fillStyle = "#000000";
  ctx.direction = "ltr";
  ctx.textAlign = "center";
  ctx.font = `800 ${headerFontSize}px ${ARABIC_FONT_FAMILY}`;
  const headerBaselineY = padTop + headerFontSize;
  ctx.fillText("ELSORY STORE", width / 2, headerBaselineY, maxTextWidth);

  // 2. Bold Product Name (RTL, single line, NO price)
  const nameFontSize = Math.max(24, Math.round(34 * scale));
  ctx.fillStyle = "#000000";
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.font = `800 ${nameFontSize}px ${ARABIC_FONT_FAMILY}`;
  const nameBaselineY =
    headerBaselineY + Math.max(10, Math.round(12 * scale)) + nameFontSize;
  ctx.fillText(product.name.trim(), width / 2, nameBaselineY, maxTextWidth);

  // 3. Barcode Digits geometry at bottom
  const digitsFontSize = Math.max(22, Math.round(30 * scale));
  const digitsBaselineY = height - padBottom;

  // 4. Crisp Code 128C+B Barcode (totalModules ALREADY includes 10-module quiet zones on both sides)
  const { bars, totalModules } = encodeCode128Bars(barcodeValue);
  const availableWidth = width - padX * 2;
  const modulePx = availableWidth / totalModules;
  const actualBarcodeWidth = totalModules * modulePx;
  const startX = (width - actualBarcodeWidth) / 2;

  const barTopY = Math.round(nameBaselineY + Math.max(10, Math.round(12 * scale)));
  const barBottomY = Math.round(
    digitsBaselineY - digitsFontSize - Math.max(6, Math.round(8 * scale)),
  );
  const barHeight = Math.max(Math.round(90 * scale), barBottomY - barTopY);

  ctx.fillStyle = "#000000";
  for (const bar of bars) {
    const bx = Math.round(startX + bar.x * modulePx);
    const nextX = Math.round(startX + (bar.x + bar.width) * modulePx);
    const bw = Math.max(1, nextX - bx);
    ctx.fillRect(bx, barTopY, bw, barHeight);
  }

  // 5. Barcode Digits centered underneath
  ctx.direction = "ltr";
  ctx.textAlign = "center";
  ctx.fillStyle = "#000000";
  ctx.font = `800 ${digitsFontSize}px ${MONO_FONT_FAMILY}`;
  ctx.fillText(barcodeValue.trim(), width / 2, digitsBaselineY, maxTextWidth);

  return canvas;
}

/**
 * Generates a horizontal multi-page PDF (`application/pdf`) sized to the exact
 * physical sticker dimensions for optional download.
 */
export function generateProductBarcodesPdfBlob(
  product: StoreProductItem,
  customCount?: number,
  labelSizeId: BarcodeLabelSizeId = "40x25",
): Blob | null {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }
  const barcodeValue = product.barcode?.trim();
  if (!barcodeValue) return null;

  const count = Math.max(
    1,
    Math.min(500, customCount ?? Math.max(1, product.quantity)),
  );

  const preset = getPresetById(labelSizeId);
  const widthPt = preset.widthMm * 2.83465;
  const heightPt = preset.heightMm * 2.83465;

  const stickerCanvas = renderSingleBarcodeStickerCanvas(
    product,
    barcodeValue,
    preset,
  );

  return buildRepeatedCanvasPdfBlob(stickerCanvas, widthPt, heightPt, count);
}

export function printProductBarcodesSheet(
  product: StoreProductItem,
  customCount?: number,
): void {
  void product;
  void customCount;
}

interface PrintableProductBarcodesModalProps {
  product: StoreProductItem | null;
  onClose: () => void;
}

export function PrintableProductBarcodesModal({
  product,
  onClose,
}: PrintableProductBarcodesModalProps) {
  const defaultCount = product ? Math.max(1, product.quantity) : 1;
  const [customCount, setCustomCount] = useState<number>(defaultCount);
  const [labelSizeId, setLabelSizeId] = useState<BarcodeLabelSizeId>(() =>
    loadSavedLabelSize(),
  );
  const [showDebug, setShowDebug] = useState<boolean>(false);
  const [iframeMetrics, setIframeMetrics] = useState<IframeDebugMetrics | null>(
    null,
  );
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const printIframeRef = useRef<HTMLIFrameElement | null>(null);

  const effectiveCount = Math.max(
    1,
    Math.min(500, customCount || defaultCount),
  );
  const activePreset = getPresetById(labelSizeId);
  const barcodeValue = product?.barcode?.trim() ?? "";

  const printHtmlDoc = useMemo(() => {
    if (!product || !barcodeValue) return "";
    return buildBarcodePrintHtmlDocument(
      product,
      barcodeValue,
      activePreset,
      effectiveCount,
    );
  }, [product, barcodeValue, activePreset, effectiveCount]);

  useEffect(() => {
    if (!product || !barcodeValue) return;

    let objectUrl: string | null = null;
    const timer = window.setTimeout(() => {
      const blob = generateProductBarcodesPdfBlob(
        product,
        effectiveCount,
        labelSizeId,
      );
      if (blob) {
        objectUrl = URL.createObjectURL(blob);
        setPdfUrl(objectUrl);
      }
    }, 0);

    return () => {
      window.clearTimeout(timer);
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [product, barcodeValue, effectiveCount, labelSizeId]);

  const measurePrintIframe = useCallback(() => {
    const doc = printIframeRef.current?.contentDocument;
    if (!doc) return;
    const pages = doc.querySelectorAll(".label-page");
    const firstPage = pages[0] as HTMLElement | undefined;
    const firstBarcode = doc.querySelector(".barcode-svg") as
      | SVGSVGElement
      | null;
    if (!firstPage) return;

    const pageRect = firstPage.getBoundingClientRect();
    const barcodeRect = firstBarcode?.getBoundingClientRect();
    const computed = doc.defaultView?.getComputedStyle(firstPage);
    const pxPerMm = 96 / 25.4;

    setIframeMetrics({
      generatedPages: pages.length,
      labelBoxPx: `${pageRect.width.toFixed(1)} × ${pageRect.height.toFixed(1)} px`,
      labelBoxMm: `${(pageRect.width / pxPerMm).toFixed(2)} × ${(pageRect.height / pxPerMm).toFixed(2)} mm`,
      barcodeBoxPx: barcodeRect
        ? `${barcodeRect.width.toFixed(1)} × ${barcodeRect.height.toFixed(1)} px`
        : "—",
      barcodeFillPercent:
        barcodeRect && pageRect.width > 0
          ? Math.round((barcodeRect.width / pageRect.width) * 100)
          : 0,
      hasTransform: Boolean(computed && computed.transform !== "none"),
      writingMode: computed?.writingMode ?? "horizontal-tb",
    });
  }, []);

  const handlePrintVector = useCallback(() => {
    const iframe = printIframeRef.current;
    if (!iframe?.contentWindow) return;
    measurePrintIframe();
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch {
      if (pdfUrl) {
        window.open(pdfUrl, "_blank", "noopener,noreferrer");
      }
    }
  }, [measurePrintIframe, pdfUrl]);

  if (!product || !barcodeValue) return null;

  const handleLabelSizeChange = (nextSize: BarcodeLabelSizeId) => {
    setLabelSizeId(nextSize);
    try {
      window.localStorage.setItem(LABEL_SIZE_STORAGE_KEY, nextSize);
    } catch {
      // Ignore storage errors
    }
  };

  // True-to-aspect on-screen preview dimensions
  const singleScale = 6.2;
  const singleWidthPx = Math.round(activePreset.widthMm * singleScale);
  const singleHeightPx = Math.round(activePreset.heightMm * singleScale);
  const singleBarHeightPx = Math.round(singleHeightPx * 0.45);

  const stripCount = Math.min(3, effectiveCount);
  const stripScale = 4.2;
  const stripWidthPx = Math.round(activePreset.widthMm * stripScale);
  const stripHeightPx = Math.round(activePreset.heightMm * stripScale);
  const stripBarHeightPx = Math.round(stripHeightPx * 0.44);

  const safeWidthMm = Number(Math.max(20, activePreset.widthMm - 0.4).toFixed(2));
  const safeHeightMm = Number(
    Math.max(15, activePreset.heightMm - 0.8).toFixed(2),
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`طباعة باركود المنتج ${product.name}`}
    >
      <div className="relative my-6 w-full max-w-4xl overflow-hidden rounded-3xl border border-border bg-surface shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/80 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB]/15 text-[#2563EB]">
              <ScanBarcode className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-foreground">
                طباعة ملصقات الباركود — {product.name}
              </h3>
              <p className="text-xs text-muted">
                ملصق أفقي بمقاس {activePreset.widthMm}×{activePreset.heightMm} مم
                (بدون سعر، بدون تدوير) — {effectiveCount} ملصق
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Label Physical Size Selector */}
            <select
              aria-label="مقاس ملصق الباركود"
              value={labelSizeId}
              onChange={(e) =>
                handleLabelSizeChange(e.target.value as BarcodeLabelSizeId)
              }
              className="h-10 rounded-xl border border-border bg-surface px-3 text-xs font-bold text-foreground focus:border-[#2563EB] focus:outline-none"
            >
              {BARCODE_LABEL_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs">
              <label
                htmlFor="barcode-copies-count"
                className="font-semibold text-muted"
              >
                العدد:
              </label>
              <input
                id="barcode-copies-count"
                type="number"
                min={1}
                max={500}
                value={effectiveCount}
                onChange={(e) =>
                  setCustomCount(Math.max(1, Number(e.target.value) || 1))
                }
                className="w-16 rounded-lg border border-border bg-background px-2 py-1 text-center font-bold text-foreground focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setShowDebug((prev) => !prev);
                measurePrintIframe();
              }}
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
                showDebug
                  ? "border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-400"
                  : "border-border bg-surface text-muted hover:text-foreground"
              }`}
              title="عرض بيانات التشخيص الفعلية للطباعة"
            >
              <Bug className="h-3.5 w-3.5" />
              <span>تشخيص</span>
            </button>

            {pdfUrl ? (
              <a
                href={pdfUrl}
                download={`barcodes-${barcodeValue}-${activePreset.id}-${effectiveCount}.pdf`}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-bold text-foreground hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                <Download className="h-4 w-4" />
                <span>PDF</span>
              </a>
            ) : null}

            <button
              type="button"
              onClick={handlePrintVector}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563EB] px-4 text-xs font-bold text-white shadow-xs transition-opacity hover:opacity-95"
            >
              <Printer className="h-4 w-4" />
              <span>طباعة ({effectiveCount})</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-semibold text-muted hover:text-foreground"
            >
              <X className="h-4 w-4" />
              <span>إغلاق</span>
            </button>
          </div>
        </div>

        {/* Preview & Driver Instructions */}
        <div className="bg-background p-6 space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Single Individual Sticker Preview */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface/60 p-5">
              <span className="mb-3 text-[11px] font-semibold text-muted">
                معاينة ملصق واحد ({activePreset.widthMm}×{activePreset.heightMm}{" "}
                مم — أفقي 0°)
              </span>

              <div
                className="flex flex-col items-center justify-between overflow-hidden rounded-lg bg-white text-black shadow-md ring-1 ring-black/15"
                style={{
                  width: `${singleWidthPx}px`,
                  height: `${singleHeightPx}px`,
                  padding: "7px 5px",
                }}
              >
                <div
                  dir="ltr"
                  className="w-full truncate text-center text-[11px] font-extrabold tracking-wide text-black leading-none"
                >
                  ELSORY STORE
                </div>

                <div
                  dir="rtl"
                  className="w-full truncate px-1 text-center text-[13px] font-extrabold text-black leading-tight"
                >
                  {product.name.trim()}
                </div>

                <div className="w-full">
                  <Code128BarcodeSvg
                    value={barcodeValue}
                    height={singleBarHeightPx}
                  />
                </div>

                <div
                  dir="ltr"
                  className="w-full truncate text-center font-mono text-[11px] font-extrabold tracking-wider text-black leading-none"
                >
                  {barcodeValue}
                </div>
              </div>
            </div>

            {/* Consecutive Labels Roll Preview */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-surface/60 p-5">
              <span className="mb-3 text-[11px] font-semibold text-muted">
                معاينة رول متتابع ({stripCount} من {effectiveCount} ملصق — بدون
                ملصقات فارغة)
              </span>

              <div className="flex flex-col items-center gap-2 rounded-xl bg-amber-100/70 dark:bg-amber-950/30 p-3 ring-1 ring-amber-400/40">
                {Array.from({ length: stripCount }, (_, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col items-center justify-between overflow-hidden rounded-md bg-white text-black shadow-2xs ring-1 ring-black/15"
                    style={{
                      width: `${stripWidthPx}px`,
                      height: `${stripHeightPx}px`,
                      padding: "4px 4px",
                    }}
                  >
                    <div
                      dir="ltr"
                      className="w-full truncate text-center text-[8px] font-extrabold text-black leading-none"
                    >
                      ELSORY STORE
                    </div>
                    <div
                      dir="rtl"
                      className="w-full truncate text-center text-[9px] font-extrabold text-black leading-tight"
                    >
                      {product.name.trim()}
                    </div>
                    <div className="w-full">
                      <Code128BarcodeSvg
                        value={barcodeValue}
                        height={stripBarHeightPx}
                      />
                    </div>
                    <div
                      dir="ltr"
                      className="w-full truncate text-center font-mono text-[8px] font-extrabold text-black leading-none"
                    >
                      {barcodeValue}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Critical Windows Thermal Printer Settings */}
          <div className="rounded-xl border border-[#2563EB]/25 bg-[#2563EB]/5 px-4 py-3 text-xs text-foreground leading-relaxed space-y-1">
            <p className="font-bold text-[#2563EB]">
              إعدادات نافذة الطباعة المطلوبة لمنع التدوير التلقائي من تعريف
              الطابعة:
            </p>
            <p className="text-muted">
              1) <strong className="text-foreground">الاتجاه (Layout):</strong>{" "}
              اختر <strong className="text-foreground">عمودي (Portrait)</strong>{" "}
              (لأن تعريف الطابعة الحرارية يعرّف الاستيكر الأفقي{" "}
              {activePreset.widthMm}×{activePreset.heightMm} مم كـ Portrait —
              اختيار Landscape يجعل الطابعة تدور الاستيكر 90°).
            </p>
            <p className="text-muted">
              2){" "}
              <strong className="text-foreground">
                مقاس الورق (Paper Size):
              </strong>{" "}
              {activePreset.widthMm}×{activePreset.heightMm} مم •{" "}
              <strong className="text-foreground">الهوامش (Margins):</strong>{" "}
              بلا (None) •{" "}
              <strong className="text-foreground">الحجم (Scale):</strong> افتراضي
              (100%) • إلغاء{" "}
              <strong className="text-foreground">Headers &amp; Footers</strong>
              .
            </p>
          </div>

          {/* Temporary Debug Panel */}
          {showDebug ? (
            <div
              dir="ltr"
              className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 font-mono text-[11px] text-foreground space-y-2"
            >
              <p className="font-bold text-amber-600 dark:text-amber-400">
                Print Pipeline Debug Metrics (Live from Print Iframe DOM):
              </p>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                <div>
                  Selected Sticker:{" "}
                  <strong>
                    {activePreset.widthMm}mm × {activePreset.heightMm}mm
                  </strong>
                </div>
                <div>
                  Safe Content Box:{" "}
                  <strong>
                    {safeWidthMm}mm × {safeHeightMm}mm
                  </strong>
                </div>
                <div>
                  CSS @page Rule:{" "}
                  <strong>@page &#123; margin: 0; &#125; (Driver-Native)</strong>
                </div>
                <div>
                  Orientation:{" "}
                  <strong>
                    Horizontal (0° — transform:{" "}
                    {iframeMetrics?.hasTransform ? "YES" : "none"}, writingMode:{" "}
                    {iframeMetrics?.writingMode ?? "horizontal-tb"})
                  </strong>
                </div>
                <div>
                  Generated Label Pages:{" "}
                  <strong>
                    {iframeMetrics?.generatedPages ?? effectiveCount} (Expected:{" "}
                    {effectiveCount})
                  </strong>
                </div>
                <div>
                  Measured Iframe Box:{" "}
                  <strong>
                    {iframeMetrics?.labelBoxMm ?? "—"} (
                    {iframeMetrics?.labelBoxPx ?? "—"})
                  </strong>
                </div>
                <div>
                  Barcode SVG Width Fill:{" "}
                  <strong>
                    {iframeMetrics?.barcodeFillPercent ?? 0}% (
                    {iframeMetrics?.barcodeBoxPx ?? "—"})
                  </strong>
                </div>
                <div>
                  Price Displayed: <strong>NO</strong>
                </div>
              </div>
            </div>
          ) : null}

          {/* Hidden Vector HTML+SVG Print Iframe (sized to actual label width so getBoundingClientRect is exact) */}
          <iframe
            ref={printIframeRef}
            srcDoc={printHtmlDoc}
            onLoad={measurePrintIframe}
            title={`Print Barcodes ${product.name}`}
            style={{
              width: `${activePreset.widthMm}mm`,
              height: `${activePreset.heightMm}mm`,
            }}
            className="pointer-events-none fixed -left-[9999px] top-0 opacity-0"
          />
        </div>
      </div>
    </div>
  );
}
