"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Printer, RotateCw, ScanBarcode, X } from "lucide-react";
import type { StoreProductItem } from "@/src/services/dashboard.service";
import { encodeCode128Bars } from "@/src/utils/barcode";
import { buildRepeatedCanvasPdfBlob } from "@/src/utils/pdf-builder";

export type BarcodePrintOrientation = "landscape" | "rotated";

export type BarcodeLabelSizeId =
  | "40x25"
  | "38x25"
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
  { id: "50x25", label: "50×25 مم", widthMm: 50, heightMm: 25 },
  { id: "50x30", label: "50×30 مم", widthMm: 50, heightMm: 30 },
  { id: "58x30", label: "58×30 مم", widthMm: 58, heightMm: 30 },
  { id: "58x40", label: "58×40 مم", widthMm: 58, heightMm: 40 },
] as const;

const LABEL_SIZE_STORAGE_KEY = "elsory_barcode_label_size";
const ARABIC_FONT_FAMILY = "'IBM Plex Sans Arabic', Tahoma, Arial, sans-serif";
const MONO_FONT_FAMILY = "ui-monospace, SFMono-Regular, Menlo, monospace";
const PX_PER_MM = 12; // ~305 DPI crisp thermal rendering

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

function wrapTextToLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let currentLine = words[0] ?? "";

  for (let i = 1; i < words.length; i += 1) {
    const word = words[i] ?? "";
    const candidate = `${currentLine} ${word}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      currentLine = candidate;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  }
  lines.push(currentLine);
  return lines;
}

function fitWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  fontSizes: number[],
  maxLines: number,
  fontWeight = 700,
): { lines: string[]; fontSize: number } {
  const clean = text.trim();
  if (!clean) return { lines: [], fontSize: fontSizes[0] ?? 22 };

  for (const size of fontSizes) {
    ctx.font = `${fontWeight} ${size}px ${ARABIC_FONT_FAMILY}`;
    const lines = wrapTextToLines(ctx, clean, maxWidth);
    const allLinesFitWidth = lines.every(
      (line) => ctx.measureText(line).width <= maxWidth,
    );
    if (lines.length <= maxLines && allLinesFitWidth) {
      return { lines, fontSize: size };
    }
  }

  const fallbackSize = fontSizes[fontSizes.length - 1] ?? 18;
  ctx.font = `${fontWeight} ${fallbackSize}px ${ARABIC_FONT_FAMILY}`;
  const rawLines = wrapTextToLines(ctx, clean, maxWidth);
  if (rawLines.length <= maxLines) {
    return { lines: rawLines, fontSize: fallbackSize };
  }

  const merged = rawLines.slice(0, maxLines - 1);
  merged.push(rawLines.slice(maxLines - 1).join(" "));
  return { lines: merged, fontSize: fallbackSize };
}

function rotateCanvas90Clockwise(source: HTMLCanvasElement): HTMLCanvasElement {
  const rotated = document.createElement("canvas");
  rotated.width = source.height;
  rotated.height = source.width;
  const rctx = rotated.getContext("2d");
  if (!rctx) return source;
  rctx.fillStyle = "#ffffff";
  rctx.fillRect(0, 0, rotated.width, rotated.height);
  rctx.translate(rotated.width, 0);
  rctx.rotate(Math.PI / 2);
  rctx.drawImage(source, 0, 0);
  return rotated;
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
      className="mx-auto block w-full max-w-55 bg-white"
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
 * Renders a single high-resolution thermal barcode sticker sized precisely to `preset`
 * (e.g. 40mm x 25mm at 305 DPI) with:
 * - Guaranteed ISO/IEC 15417 left & right Quiet Zones (>= 10 modules each) so scanners read 100% reliably
 * - Centered ELSORY STORE header, bold product name, crisp integer-pixel Code 128 bars, and readable digits
 * - Strictly NO product price anywhere on the label
 */
function renderSingleBarcodeStickerCanvas(
  product: StoreProductItem,
  barcodeValue: string,
  preset: BarcodeLabelPreset,
): HTMLCanvasElement {
  const width = Math.round(preset.widthMm * PX_PER_MM);
  const height = Math.round(preset.heightMm * PX_PER_MM);
  const scale = Math.min(width / 480, height / 300);

  const padX = Math.max(16, Math.round(width * 0.045));
  const padTop = Math.max(12, Math.round(height * 0.045));
  const padBottom = Math.max(14, Math.round(height * 0.055));
  const maxTextWidth = width - padX * 2;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  // Pure white label background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  // 1. Store Header (centered so neither side can ever clip)
  const headerFontSize = Math.max(18, Math.round(21 * scale));
  ctx.fillStyle = "#000000";
  ctx.direction = "ltr";
  ctx.textAlign = "center";
  ctx.font = `800 ${headerFontSize}px ${ARABIC_FONT_FAMILY}`;
  const headerBaselineY = padTop + headerFontSize - 2;
  ctx.fillText("ELSORY STORE", width / 2, headerBaselineY, maxTextWidth);

  // Thin crisp header divider
  const dividerY = headerBaselineY + Math.max(6, Math.round(7 * scale));
  ctx.fillStyle = "#000000";
  ctx.fillRect(padX, dividerY, maxTextWidth, 2);

  // 2. Product Name (+ optional compact brand) — NO price anywhere
  const brandClean = product.brand?.trim();
  const displayName = product.name.trim();
  const hasBrand = Boolean(
    brandClean &&
      !displayName.toLowerCase().includes(brandClean.toLowerCase()),
  );

  ctx.fillStyle = "#000000";
  ctx.direction = "rtl";
  ctx.textAlign = "center";

  const baseNameSizes = (hasBrand ? [28, 25, 22, 20, 18] : [32, 28, 25, 22, 19]).map(
    (s) => Math.max(16, Math.round(s * scale)),
  );
  const fittedName = fitWrappedText(
    ctx,
    displayName,
    maxTextWidth,
    baseNameSizes,
    hasBrand ? 1 : 2,
    800,
  );

  ctx.font = `800 ${fittedName.fontSize}px ${ARABIC_FONT_FAMILY}`;
  let textBottomY = dividerY + Math.max(6, Math.round(7 * scale));

  if (fittedName.lines.length <= 1) {
    const lineY = textBottomY + fittedName.fontSize;
    ctx.fillText(
      fittedName.lines[0] ?? displayName,
      width / 2,
      lineY,
      maxTextWidth,
    );
    textBottomY = lineY + Math.max(5, Math.round(5 * scale));
  } else {
    const lineHeight = Math.round(fittedName.fontSize * 1.15);
    fittedName.lines.forEach((line, idx) => {
      const lineY = textBottomY + fittedName.fontSize + idx * lineHeight;
      ctx.fillText(line, width / 2, lineY, maxTextWidth);
      if (idx === fittedName.lines.length - 1) {
        textBottomY = lineY + Math.max(5, Math.round(5 * scale));
      }
    });
  }

  if (hasBrand && brandClean) {
    const brandFontSize = Math.max(15, Math.round(18 * scale));
    ctx.font = `700 ${brandFontSize}px ${ARABIC_FONT_FAMILY}`;
    const brandY = textBottomY + brandFontSize - 2;
    ctx.fillText(brandClean, width / 2, brandY, maxTextWidth);
    textBottomY = brandY + Math.max(6, Math.round(6 * scale));
  }

  // 3. Code 128 Barcode with guaranteed Quiet Zones (>= 10 modules on BOTH sides)
  const { bars, totalModules } = encodeCode128Bars(barcodeValue);
  const quietModulesEachSide = 11;
  const totalWithQuiet = totalModules + quietModulesEachSide * 2;

  // Use integer module width when possible; if barcode is very dense on 38/40mm, use exact sub-pixel-free scaling
  const rawModulePx = width / totalWithQuiet;
  const modulePx = rawModulePx >= 2 ? Math.floor(rawModulePx) : rawModulePx;
  const actualBarcodeWidth = totalModules * modulePx;
  const startX = (width - actualBarcodeWidth) / 2;

  // 4. Human-readable digits cleanly positioned inside safe bottom margin
  const digitsFontSize = Math.max(
    18,
    Math.round((barcodeValue.length <= 14 ? 23 : 20) * scale),
  );
  const digitsBaselineY = height - padBottom;
  const barTopY = Math.round(textBottomY + Math.max(6, Math.round(6 * scale)));
  const barBottomY = Math.round(
    digitsBaselineY - digitsFontSize - Math.max(6, Math.round(6 * scale)),
  );
  const barHeight = Math.max(Math.round(64 * scale), barBottomY - barTopY);

  ctx.fillStyle = "#000000";
  for (const bar of bars) {
    const bx = Math.round(startX + bar.x * modulePx);
    const bw = Math.max(1, Math.round((bar.x + bar.width) * modulePx + startX) - bx);
    ctx.fillRect(bx, barTopY, bw, barHeight);
  }

  // Draw barcode digits below the bars (bold monospace, centered, never clipped)
  ctx.direction = "ltr";
  ctx.textAlign = "center";
  ctx.fillStyle = "#000000";
  ctx.font = `800 ${digitsFontSize}px ${MONO_FONT_FAMILY}`;
  const displayDigits =
    barcodeValue.length <= 14
      ? barcodeValue.split("").join(" ")
      : barcodeValue;
  ctx.fillText(displayDigits, width / 2, digitsBaselineY, maxTextWidth);

  return canvas;
}

/**
 * Generates a genuine multi-page PDF (`application/pdf`) where each barcode sticker
 * matches the exact physical label dimensions (e.g. 40mm x 25mm), with zero browser headers/footers.
 */
export function generateProductBarcodesPdfBlob(
  product: StoreProductItem,
  customCount?: number,
  orientation: BarcodePrintOrientation = "landscape",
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
  // Exact physical label dimensions in PDF points (1mm = 2.83465pt)
  const landscapeWidthPt = preset.widthMm * 2.83465;
  const landscapeHeightPt = preset.heightMm * 2.83465;

  const landscapeCanvas = renderSingleBarcodeStickerCanvas(
    product,
    barcodeValue,
    preset,
  );

  if (orientation === "rotated") {
    const rotatedCanvas = rotateCanvas90Clockwise(landscapeCanvas);
    return buildRepeatedCanvasPdfBlob(
      rotatedCanvas,
      landscapeHeightPt,
      landscapeWidthPt,
      count,
    );
  }

  return buildRepeatedCanvasPdfBlob(
    landscapeCanvas,
    landscapeWidthPt,
    landscapeHeightPt,
    count,
  );
}

export function printProductBarcodesSheet(
  product: StoreProductItem,
  customCount?: number,
): void {
  // Handled by PrintableProductBarcodesModal which opens and prints the generated PDF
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
  const [orientation, setOrientation] =
    useState<BarcodePrintOrientation>("landscape");
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const pdfIframeRef = useRef<HTMLIFrameElement | null>(null);
  const hasAutoPrintedRef = useRef<boolean>(false);

  const effectiveCount = Math.max(
    1,
    Math.min(500, customCount || defaultCount),
  );
  const activePreset = getPresetById(labelSizeId);

  useEffect(() => {
    if (!product || !product.barcode) return;

    let objectUrl: string | null = null;
    const timer = window.setTimeout(() => {
      const blob = generateProductBarcodesPdfBlob(
        product,
        effectiveCount,
        orientation,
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
  }, [product, effectiveCount, orientation, labelSizeId]);

  if (!product || !product.barcode) return null;

  const handleLabelSizeChange = (nextSize: BarcodeLabelSizeId) => {
    setLabelSizeId(nextSize);
    try {
      window.localStorage.setItem(LABEL_SIZE_STORAGE_KEY, nextSize);
    } catch {
      // Ignore storage errors
    }
  };

  const handlePrintPdf = () => {
    try {
      pdfIframeRef.current?.contentWindow?.focus();
      pdfIframeRef.current?.contentWindow?.print();
    } catch {
      if (pdfUrl) {
        window.open(pdfUrl, "_blank", "noopener,noreferrer");
      }
    }
  };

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
                ملف PDF ملصقات الباركود — {product.name}
              </h3>
              <p className="text-xs text-muted">
                مقاس الملصق ({activePreset.widthMm}×{activePreset.heightMm} مم)
                بدون سعر — {effectiveCount} ملصق مستقل بهوامش مسح كاملة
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

            <button
              type="button"
              onClick={() =>
                setOrientation((prev) =>
                  prev === "landscape" ? "rotated" : "landscape",
                )
              }
              title="تبديل اتجاه الطباعة إذا كانت الطابعة الحرارية تدور الملصق 90 درجة"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-xs font-bold text-foreground hover:border-[#2563EB] hover:text-[#2563EB]"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span>
                {orientation === "landscape"
                  ? "بالعرض (أفقي)"
                  : "تدوير 90°"}
              </span>
            </button>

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

            {pdfUrl ? (
              <a
                href={pdfUrl}
                download={`barcodes-${product.barcode}-${activePreset.id}-${effectiveCount}.pdf`}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-bold text-foreground hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                <Download className="h-4 w-4" />
                <span>تحميل PDF</span>
              </a>
            ) : null}

            <button
              type="button"
              onClick={handlePrintPdf}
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

        {/* Native PDF Viewer Iframe (Zero Browser Date/URL Headers) */}
        <div className="bg-background p-4 sm:p-6 space-y-4">
          {pdfUrl ? (
            <iframe
              ref={pdfIframeRef}
              src={pdfUrl}
              title={`PDF Barcodes ${product.name}`}
              onLoad={() => {
                if (!hasAutoPrintedRef.current) {
                  hasAutoPrintedRef.current = true;
                  setTimeout(() => {
                    try {
                      pdfIframeRef.current?.contentWindow?.focus();
                      pdfIframeRef.current?.contentWindow?.print();
                    } catch {
                      // Ignore
                    }
                  }, 300);
                }
              }}
              className="h-[68vh] w-full rounded-2xl border border-border bg-white shadow-inner"
            />
          ) : (
            <div className="flex h-[50vh] items-center justify-center text-xs font-semibold text-muted">
              جاري تجهيز ملف الـ PDF...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
