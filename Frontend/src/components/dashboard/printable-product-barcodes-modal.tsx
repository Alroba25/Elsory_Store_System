"use client";

import { useEffect, useRef, useState } from "react";
import { Download, Printer, RotateCw, ScanBarcode, X } from "lucide-react";
import type { StoreProductItem } from "@/src/services/dashboard.service";
import { encodeCode128Bars } from "@/src/utils/barcode";
import { buildRepeatedCanvasPdfBlob } from "@/src/utils/pdf-builder";

export type BarcodePrintOrientation = "landscape" | "rotated";

const ARABIC_FONT_FAMILY = "'IBM Plex Sans Arabic', Tahoma, Arial, sans-serif";
const MONO_FONT_FAMILY = "ui-monospace, SFMono-Regular, Menlo, monospace";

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
  if (!clean) return { lines: [], fontSize: fontSizes[0] ?? 28 };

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

  const fallbackSize = fontSizes[fontSizes.length - 1] ?? 22;
  ctx.font = `${fontWeight} ${fallbackSize}px ${ARABIC_FONT_FAMILY}`;
  const rawLines = wrapTextToLines(ctx, clean, maxWidth);
  if (rawLines.length <= maxLines) {
    return { lines: rawLines, fontSize: fallbackSize };
  }

  // Merge overflow words into the final allowed line so zero text is lost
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
 * Renders a single high-resolution 58mm x 30mm landscape (horizontal) thermal barcode sticker
 * onto an HTMLCanvasElement — no price, large auto-fitted clear text, and high-contrast Code 128 bars.
 */
function renderSingleBarcodeStickerCanvas(
  product: StoreProductItem,
  barcodeValue: string,
  index: number,
  total: number,
): HTMLCanvasElement {
  const width = 696; // 58mm at ~305 DPI (wide landscape)
  const height = 360; // 30mm at ~305 DPI
  const padX = 20;
  const maxTextWidth = width - padX * 2;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  void index;
  void total;

  // Pure white background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  // Top Header Row: Store Name
  ctx.fillStyle = "#000000";
  ctx.direction = "ltr";
  ctx.font = `700 22px ${ARABIC_FONT_FAMILY}`;
  ctx.textAlign = "left";
  ctx.fillText("ELSORY STORE", padX, 29);

  ctx.direction = "rtl";
  ctx.font = `700 23px ${ARABIC_FONT_FAMILY}`;
  ctx.textAlign = "right";
  ctx.fillText("السوري ستور", width - padX, 29);

  // Header divider line
  ctx.fillStyle = "#000000";
  ctx.fillRect(padX, 39, maxTextWidth, 2);

  // Brand & Model string (if available)
  const brandModel = [product.brand, product.model]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" • ");

  // Product Name — large, bold, auto-wrapped up to 2 lines so every word fits clearly
  ctx.fillStyle = "#000000";
  ctx.direction = "rtl";
  ctx.textAlign = "center";

  const nameFontSizes = brandModel
    ? [40, 36, 32, 28, 25, 22]
    : [42, 38, 34, 30, 27, 24];
  const fittedName = fitWrappedText(
    ctx,
    product.name,
    maxTextWidth,
    nameFontSizes,
    2,
    700,
  );

  ctx.font = `700 ${fittedName.fontSize}px ${ARABIC_FONT_FAMILY}`;
  let textBottomY = 41;

  if (fittedName.lines.length <= 1) {
    const singleLine = fittedName.lines[0] ?? product.name;
    const baselineY = brandModel ? 82 : 90;
    ctx.fillText(singleLine, width / 2, baselineY, maxTextWidth);
    textBottomY = baselineY + 12;
  } else {
    const lineHeight = Math.round(fittedName.fontSize * 1.18);
    const firstLineY = brandModel ? 73 : 78;
    fittedName.lines.forEach((line, lineIdx) => {
      const baselineY = firstLineY + lineIdx * lineHeight;
      ctx.fillText(line, width / 2, baselineY, maxTextWidth);
      textBottomY = baselineY + 10;
    });
  }

  // Brand & Model — large, bold, pure black (no gray dithering on thermal printers)
  if (brandModel) {
    const brandSizes =
      fittedName.lines.length > 1 ? [25, 23, 21, 19] : [28, 26, 24, 21];
    const fittedBrand = fitWrappedText(
      ctx,
      brandModel,
      maxTextWidth,
      brandSizes,
      1,
      700,
    );
    ctx.font = `700 ${fittedBrand.fontSize}px ${ARABIC_FONT_FAMILY}`;
    const brandBaselineY = textBottomY + Math.round(fittedBrand.fontSize * 0.85);
    ctx.fillText(
      fittedBrand.lines[0] ?? brandModel,
      width / 2,
      brandBaselineY,
      maxTextWidth,
    );
    textBottomY = brandBaselineY + 8;
  }

  // Code 128 Barcode Bars (crisp integer module width so scanners read it 100% accurately)
  const { bars, totalModules } = encodeCode128Bars(barcodeValue);
  const availableBarcodeWidth = width - 24;
  const modulePx = Math.max(2, Math.floor(availableBarcodeWidth / totalModules));
  const actualBarcodeWidth = totalModules * modulePx;
  const startX = Math.floor((width - actualBarcodeWidth) / 2);

  const digitsFontSize = barcodeValue.length <= 14 ? 32 : 28;
  const digitsBaselineY = height - 12;
  const barTopY = Math.min(textBottomY + 8, height - 156);
  const barBottomY = digitsBaselineY - digitsFontSize - 6;
  const barHeight = Math.max(96, barBottomY - barTopY);

  ctx.fillStyle = "#000000";
  for (const bar of bars) {
    ctx.fillRect(
      startX + bar.x * modulePx,
      barTopY,
      bar.width * modulePx,
      barHeight,
    );
  }

  // Human-readable barcode digits below bars (large, bold, pure black — no price)
  ctx.direction = "ltr";
  ctx.textAlign = "center";
  ctx.fillStyle = "#000000";
  ctx.font = `700 ${digitsFontSize}px ${MONO_FONT_FAMILY}`;
  const displayDigits =
    barcodeValue.length <= 14
      ? barcodeValue.split("").join(" ")
      : barcodeValue;
  ctx.fillText(displayDigits, width / 2, digitsBaselineY, maxTextWidth);

  return canvas;
}

/**
 * Generates a genuine multi-page PDF (`application/pdf`) where each barcode sticker
 * is on its own separate landscape page (58mm x 30mm), with zero browser Date or URL headers/footers.
 */
export function generateProductBarcodesPdfBlob(
  product: StoreProductItem,
  customCount?: number,
  orientation: BarcodePrintOrientation = "landscape",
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

  // 58mm x 30mm landscape thermal barcode sticker in PDF points (1mm = 2.83465pt)
  const landscapeWidthPt = 58 * 2.83465;
  const landscapeHeightPt = 30 * 2.83465;

  const landscapeCanvas = renderSingleBarcodeStickerCanvas(
    product,
    barcodeValue,
    0,
    count,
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
  const [orientation, setOrientation] =
    useState<BarcodePrintOrientation>("landscape");
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const pdfIframeRef = useRef<HTMLIFrameElement | null>(null);
  const hasAutoPrintedRef = useRef<boolean>(false);

  const effectiveCount = Math.max(
    1,
    Math.min(500, customCount || defaultCount),
  );

  useEffect(() => {
    if (!product || !product.barcode) return;

    let objectUrl: string | null = null;
    const timer = window.setTimeout(() => {
      const blob = generateProductBarcodesPdfBlob(
        product,
        effectiveCount,
        orientation,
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
  }, [product, effectiveCount, orientation]);

  if (!product || !product.barcode) return null;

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
                ملصق بالعرض (58×30 مم) بدون سعر — {effectiveCount} صفحة مستقلة
                بخط كبير وواضح
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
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
                  : "تدوير 90° (حراري)"}
              </span>
            </button>

            <div className="flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs">
              <label
                htmlFor="barcode-copies-count"
                className="font-semibold text-muted"
              >
                عدد الصفحات:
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
                download={`barcodes-${product.barcode}-${effectiveCount}.pdf`}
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
              <span>طباعة ({effectiveCount}) باركود</span>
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

        {/* Native PDF Viewer Iframe (Guaranteed Zero Browser Date/URL Headers) */}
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
