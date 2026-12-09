"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  Calendar,
  CheckCircle2,
  CreditCard,
  Download,
  Phone,
  Printer,
  ReceiptText,
  User,
  X,
} from "lucide-react";
import type {
  PaymentMethod,
  StoreSaleRecord,
} from "@/src/services/dashboard.service";
import { buildPdfBlobFromCanvases } from "@/src/utils/pdf-builder";

const PAYMENT_METHOD_LABELS: Readonly<Record<PaymentMethod, string>> = {
  cash: "نقدي (Cash)",
  wallet: "محفظة إلكترونية (Wallet)",
  instapay: "إنستا باي (InstaPay)",
  visa: "بطاقة بنكية (Visa)",
};

const PAYMENT_STATUS_LABELS: Readonly<
  Record<StoreSaleRecord["paymentStatus"], string>
> = {
  paid: "مدفوعة بالكامل",
  partially_paid: "مدفوعة جزئياً",
  unpaid: "غير مدفوعة",
};

function formatCurrency(value: number): string {
  return `${Number(value || 0).toLocaleString("ar-EG")} ج.م`;
}

function formatInvoiceDate(dateStr?: string): string {
  const date = dateStr ? new Date(dateStr) : new Date();
  if (Number.isNaN(date.getTime())) {
    return new Date().toLocaleString("ar-EG", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return date.toLocaleString("ar-EG", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/**
 * Renders the Sale Invoice onto a high-resolution A4 canvas and packs it into a
 * genuine `application/pdf` Blob so Chrome/Brave never inject Date or URL headers/footers.
 */
export async function generateSaleInvoicePdfBlob(
  sale: StoreSaleRecord,
): Promise<Blob | null> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }

  const logoImg = await loadImageElement(
    `${window.location.origin}/images/elsory-logo.png`,
  );

  const sellerEntries: Array<{ label: string; name: string }> = [];
  if (sale.phoneSellerName?.trim()) {
    sellerEntries.push({
      label: "بائع الهواتف",
      name: sale.phoneSellerName.trim(),
    });
  }
  if (sale.maintenanceSellerName?.trim()) {
    sellerEntries.push({
      label: "بائع الصيانة",
      name: sale.maintenanceSellerName.trim(),
    });
  }

  const width = 1240;
  const minHeight = 1754;
  const extraSellerHeight = sellerEntries.length > 0 ? 96 : 0;
  const extraRowsHeight =
    Math.max(0, (sale.items.length - 4) * 85) + extraSellerHeight;
  const height = minHeight + extraRowsHeight;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // White page background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  const margin = 64;
  const cardW = width - margin * 2;

  // Header Banner (#111111)
  const headerH = 200;
  drawRoundedRect(ctx, margin, margin, cardW, headerH, 24);
  ctx.fillStyle = "#111111";
  ctx.fill();

  // Blue accent line under header
  ctx.fillStyle = "#2563EB";
  ctx.fillRect(margin + 12, margin + headerH - 5, cardW - 24, 5);

  // Logo Box on the Right (RTL start)
  const logoBoxSize = 148;
  const logoBoxX = width - margin - 28 - logoBoxSize;
  const logoBoxY = margin + (headerH - logoBoxSize) / 2;
  drawRoundedRect(ctx, logoBoxX, logoBoxY, logoBoxSize, logoBoxSize, 20);
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  if (logoImg) {
    const pad = 8;
    const maxW = logoBoxSize - pad * 2;
    const maxH = logoBoxSize - pad * 2;
    const scale = Math.min(maxW / logoImg.width, maxH / logoImg.height);
    const drawW = logoImg.width * scale;
    const drawH = logoImg.height * scale;
    ctx.drawImage(
      logoImg,
      logoBoxX + (logoBoxSize - drawW) / 2,
      logoBoxY + (logoBoxSize - drawH) / 2,
      drawW,
      drawH,
    );
  }

  // Brand Titles (Right of Logo Box in RTL -> to the left of logoBoxX)
  const titleRightX = logoBoxX - 24;
  ctx.direction = "rtl";
  ctx.textAlign = "right";
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 40px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
  ctx.fillText("ELSORY STORE | السوري ستور", titleRightX, margin + 74);

  ctx.fillStyle = "#d1d5db";
  ctx.font = "500 20px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
  ctx.fillText(
    "للهواتف الذكية ومنتجات Apple والإكسسوارات الأصلية",
    titleRightX,
    margin + 114,
  );

  ctx.fillStyle = "#93c5fd";
  ctx.font = "700 18px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
  ctx.fillText("• فاتورة مبيعات معتمدة", titleRightX, margin + 152);

  // Invoice Meta Box on Left side of Header
  const metaBoxW = 360;
  const metaBoxH = 126;
  const metaBoxX = margin + 32;
  const metaBoxY = margin + (headerH - metaBoxH) / 2;
  drawRoundedRect(ctx, metaBoxX, metaBoxY, metaBoxW, metaBoxH, 16);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.2)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const metaTextRight = metaBoxX + metaBoxW - 20;
  ctx.direction = "rtl";
  ctx.textAlign = "right";
  ctx.fillStyle = "#9ca3af";
  ctx.font = "600 17px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
  ctx.fillText("رقم الفاتورة", metaTextRight, metaBoxY + 34);

  ctx.direction = "ltr";
  ctx.textAlign = "right";
  ctx.fillStyle = "#60a5fa";
  ctx.font = "700 22px ui-monospace, SFMono-Regular, Menlo, monospace";
  ctx.fillText(sale.invoiceNumber, metaTextRight, metaBoxY + 68, metaBoxW - 36);

  ctx.direction = "rtl";
  ctx.textAlign = "right";
  ctx.fillStyle = "#e5e7eb";
  ctx.font = "500 17px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
  ctx.fillText(
    formatInvoiceDate(sale.saleDate),
    metaTextRight,
    metaBoxY + 104,
    metaBoxW - 36,
  );

  // Info Cards Row (Customer Name, Phone, Cashier Name, Payment Status)
  let cursorY = margin + headerH + 32;
  const infoGap = 16;
  const infoCardW = (cardW - infoGap * 3) / 4;
  const infoCardH = 104;

  const infoItems = [
    {
      label: "اسم العميل",
      value: sale.customerName?.trim() || "عميل نقدي (مبيعات الفرع)",
      isLtr: false,
      accent: false,
    },
    {
      label: "رقم هاتف العميل",
      value: sale.customerPhone?.trim() || "—",
      isLtr: true,
      accent: false,
    },
    {
      label: "اسم الكاشير",
      value: sale.cashierName?.trim() || "—",
      isLtr: false,
      accent: false,
    },
    {
      label: "حالة السداد",
      value:
        PAYMENT_STATUS_LABELS[sale.paymentStatus] ?? sale.paymentStatus,
      isLtr: false,
      accent: true,
    },
  ];

  infoItems.forEach((info, idx) => {
    const cardX = width - margin - infoCardW * (idx + 1) - infoGap * idx;
    drawRoundedRect(ctx, cardX, cursorY, infoCardW, infoCardH, 16);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const textRight = cardX + infoCardW - 22;
    ctx.direction = "rtl";
    ctx.textAlign = "right";
    ctx.fillStyle = "#64748b";
    ctx.font = "600 18px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
    ctx.fillText(info.label, textRight, cursorY + 38);

    ctx.direction = info.isLtr ? "ltr" : "rtl";
    ctx.textAlign = "right";
    ctx.fillStyle = info.accent ? "#2563EB" : "#0f172a";
    ctx.font = "700 22px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
    ctx.fillText(info.value, textRight, cursorY + 76, infoCardW - 44);
  });

  cursorY += infoCardH + 24;

  // Optional Seller Row (Phone Seller / Maintenance Seller)
  if (sellerEntries.length > 0) {
    const sellerBoxH = 74;
    drawRoundedRect(ctx, margin, cursorY, cardW, sellerBoxH, 16);
    ctx.fillStyle = "#eff6ff";
    ctx.fill();
    ctx.strokeStyle = "#bfdbfe";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const sellerText = sellerEntries
      .map((entry) => `${entry.label}: ${entry.name}`)
      .join("   •   ");

    ctx.direction = "rtl";
    ctx.textAlign = "right";
    ctx.fillStyle = "#1d4ed8";
    ctx.font = "700 18px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
    ctx.fillText("البائع:", width - margin - 24, cursorY + 44);

    ctx.fillStyle = "#0f172a";
    ctx.font = "700 20px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
    ctx.fillText(sellerText, width - margin - 96, cursorY + 44, cardW - 120);

    cursorY += sellerBoxH + 28;
  } else {
    cursorY += 12;
  }

  // Section Title: Items Table
  ctx.direction = "rtl";
  ctx.textAlign = "right";
  ctx.fillStyle = "#111111";
  ctx.font = "700 22px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
  ctx.fillText(
    `تفاصيل الأصناف المباعة (${sale.items.length})`,
    width - margin,
    cursorY,
  );

  cursorY += 18;

  // Table Header
  const tableHeaderH = 54;
  drawRoundedRect(ctx, margin, cursorY, cardW, tableHeaderH, 12);
  ctx.fillStyle = "#111111";
  ctx.fill();

  const colRightIndex = width - margin - 24;
  const colRightProduct = width - margin - 85;
  const colRightQty = margin + 520;
  const colRightPrice = margin + 390;
  const colRightDiscount = margin + 235;
  const colLeftTotal = margin + 24;

  ctx.direction = "rtl";
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 18px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("#", colRightIndex, cursorY + 34);
  ctx.fillText("الصنف والبيان", colRightProduct, cursorY + 34);
  ctx.fillText("الكمية", colRightQty, cursorY + 34);
  ctx.fillText("سعر الوحدة", colRightPrice, cursorY + 34);
  ctx.fillText("الخصم", colRightDiscount, cursorY + 34);
  ctx.textAlign = "left";
  ctx.fillText("الإجمالي الصافي", colLeftTotal, cursorY + 34);

  cursorY += tableHeaderH;

  // Table Rows
  sale.items.forEach((item, idx) => {
    const rowH = item.imei ? 94 : 76;
    ctx.fillStyle = idx % 2 === 1 ? "#f8fafc" : "#ffffff";
    ctx.fillRect(margin, cursorY, cardW, rowH);

    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(margin, cursorY + rowH);
    ctx.lineTo(margin + cardW, cursorY + rowH);
    ctx.stroke();

    ctx.direction = "rtl";
    ctx.textAlign = "right";
    ctx.fillStyle = "#64748b";
    ctx.font = "700 18px ui-monospace, monospace";
    ctx.fillText(String(idx + 1), colRightIndex, cursorY + 34);

    // Product Name + Brand/Model
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 20px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
    const prodTitle = item.isGift
      ? `${item.productName} (هدية مجانية)`
      : item.productName;
    ctx.fillText(prodTitle, colRightProduct, cursorY + 32, 460);

    const subMeta = [
      item.brand,
      item.model,
      item.productType === "phone"
        ? "هاتف محمول"
        : item.productType === "maintenance"
          ? "صيانة"
          : "إكسسوار",
    ]
      .filter(Boolean)
      .join(" • ");
    ctx.fillStyle = "#64748b";
    ctx.font = "500 16px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
    ctx.fillText(subMeta, colRightProduct, cursorY + 58, 460);

    if (item.imei) {
      ctx.direction = "ltr";
      ctx.textAlign = "right";
      ctx.fillStyle = "#2563EB";
      ctx.font = "700 15px ui-monospace, monospace";
      ctx.fillText(`IMEI: ${item.imei}`, colRightProduct, cursorY + 80);
    }

    // Qty, Unit Price, Discount, Line Total
    ctx.direction = "rtl";
    ctx.textAlign = "right";
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 19px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
    ctx.fillText(String(item.quantity), colRightQty, cursorY + 42);

    ctx.font = "600 18px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
    ctx.fillText(formatCurrency(item.unitPrice), colRightPrice, cursorY + 42);

    ctx.fillStyle = "#64748b";
    ctx.fillText(
      item.discountAmount > 0 ? formatCurrency(item.discountAmount) : "—",
      colRightDiscount,
      cursorY + 42,
    );

    ctx.textAlign = "left";
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 20px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
    ctx.fillText(
      item.isGift ? "0 ج.م (هدية)" : formatCurrency(item.lineTotal),
      colLeftTotal,
      cursorY + 42,
    );

    cursorY += rowH;
  });

  cursorY += 36;

  // Bottom Grid: Payment Methods (Right) & Financial Totals (Left)
  const boxGap = 24;
  const halfW = (cardW - boxGap) / 2;
  const bottomBoxH = 260;

  // Right Box: Payment Methods
  const rightBoxX = width - margin - halfW;
  drawRoundedRect(ctx, rightBoxX, cursorY, halfW, bottomBoxH, 18);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.direction = "rtl";
  ctx.textAlign = "right";
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 20px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
  ctx.fillText(
    `تفاصيل وطرق الدفع (${sale.payments.length})`,
    rightBoxX + halfW - 24,
    cursorY + 40,
  );

  let payY = cursorY + 64;
  if (sale.payments.length === 0) {
    ctx.fillStyle = "#64748b";
    ctx.font = "600 18px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
    ctx.fillText("لم يتم تسجيل دفعات", rightBoxX + halfW - 24, payY + 28);
  } else {
    sale.payments.forEach((p, index) => {
      drawRoundedRect(ctx, rightBoxX + 20, payY, halfW - 40, 54, 12);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#e2e8f0";
      ctx.stroke();

      const methodTitle =
        sale.payments.length > 1
          ? `الدفعة ${index + 1} (${PAYMENT_METHOD_LABELS[p.method] ?? p.method})`
          : (PAYMENT_METHOD_LABELS[p.method] ?? p.method);

      ctx.direction = "rtl";
      ctx.textAlign = "right";
      ctx.fillStyle = "#334155";
      ctx.font = "600 18px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
      ctx.fillText(methodTitle, rightBoxX + halfW - 36, payY + 34);

      ctx.textAlign = "left";
      ctx.fillStyle = "#2563EB";
      ctx.font = "700 19px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
      ctx.fillText(formatCurrency(p.amount), rightBoxX + 36, payY + 34);

      payY += 66;
    });
  }

  // Left Box: Totals Summary
  const leftBoxX = margin;
  drawRoundedRect(ctx, leftBoxX, cursorY, halfW, bottomBoxH, 18);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const drawTotalRow = (
    label: string,
    val: string,
    yPos: number,
    isBold = false,
    valColor = "#0f172a",
  ) => {
    ctx.direction = "rtl";
    ctx.textAlign = "right";
    ctx.fillStyle = isBold ? "#0f172a" : "#475569";
    ctx.font = `${isBold ? "700 22px" : "600 18px"} 'IBM Plex Sans Arabic', Tahoma, sans-serif`;
    ctx.fillText(label, leftBoxX + halfW - 24, yPos);

    ctx.textAlign = "left";
    ctx.fillStyle = valColor;
    ctx.font = `${isBold ? "700 24px" : "700 19px"} 'IBM Plex Sans Arabic', Tahoma, sans-serif`;
    ctx.fillText(val, leftBoxX + 24, yPos);
  };

  drawTotalRow(
    "الإجمالي قبل الخصم",
    formatCurrency(sale.totalAmount),
    cursorY + 44,
  );
  drawTotalRow(
    "إجمالي الخصومات",
    formatCurrency(sale.discountAmount),
    cursorY + 84,
  );

  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(leftBoxX + 24, cursorY + 106);
  ctx.lineTo(leftBoxX + halfW - 24, cursorY + 106);
  ctx.stroke();

  drawTotalRow(
    "الصافي المطلوب",
    formatCurrency(sale.finalAmount),
    cursorY + 144,
    true,
    "#2563EB",
  );
  drawTotalRow(
    "إجمالي المدفوع",
    formatCurrency(sale.paidAmount),
    cursorY + 188,
    false,
    "#15803d",
  );

  if (sale.remainingAmount > 0) {
    drawTotalRow(
      "المبلغ المتبقي",
      formatCurrency(sale.remainingAmount),
      cursorY + 228,
      false,
      "#dc2626",
    );
  }

  cursorY += bottomBoxH + 34;

  // Dynamic Invoice Notes Box (replaces hardcoded warranty message; safely omitted for legacy invoices without notes)
  const cleanA4Notes = sale.invoiceNotes?.trim() ?? "";
  if (cleanA4Notes) {
    const noteLines = cleanA4Notes
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const notesBoxH = Math.max(76, 36 + noteLines.length * 32);
    drawRoundedRect(ctx, margin, cursorY, cardW, notesBoxH, 16);
    ctx.fillStyle = "#f8fafc";
    ctx.fill();
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.fillStyle = "#0f172a";
    ctx.font = "700 19px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
    noteLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, cursorY + 38 + idx * 30, cardW - 40);
    });

    cursorY += notesBoxH + 28;
  }

  // Footer
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(margin, cursorY);
  ctx.lineTo(width - margin, cursorY);
  ctx.stroke();

  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.fillStyle = "#0f172a";
  ctx.font = "700 20px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
  ctx.fillText(
    "شكراً لتسوقكم من ELSORY STORE — السوري ستور",
    width / 2,
    cursorY + 38,
  );

  ctx.fillStyle = "#64748b";
  ctx.font = "500 17px 'IBM Plex Sans Arabic', Tahoma, sans-serif";
  ctx.fillText(
    "يرجى الاحتفاظ بهذه الفاتورة لضمان حقوق الضمان والاستبدال وفقاً لسياسة المتجر المعتمدة.",
    width / 2,
    cursorY + 70,
  );

  const widthPt = 595.28;
  const heightPt = (height / width) * widthPt;

  return buildPdfBlobFromCanvases([{ canvas, widthPt, heightPt }]);
}

function wrapReceiptText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0] ?? "";
  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i] ?? "";
    }
  }
  lines.push(current);
  return lines;
}

/**
 * Renders an 80mm Thermal POS Receipt (226.77pt width, dynamic height) at native
 * 203 DPI thermal head width (576px = 72mm printable area) with large bold pure-black
 * typography, collision-proof Arabic RTL layout, and safe bottom cutter feed margin.
 */
export async function generateThermalReceipt80mmPdfBlob(
  sale: StoreSaleRecord,
): Promise<Blob | null> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }

  const logoImg = await loadImageElement(
    `${window.location.origin}/images/elsory-logo.png`,
  );

  // 576px = native 72mm printable width on 80mm 203-DPI thermal printers (zero blur)
  const width = 576;
  const padX = 24;
  const contentW = width - padX * 2;
  const fontFamily = "'IBM Plex Sans Arabic', Tahoma, Arial, sans-serif";
  const monoFont = "ui-monospace, SFMono-Regular, Menlo, monospace";

  const sellerEntries: Array<{ label: string; name: string }> = [];
  if (sale.phoneSellerName?.trim()) {
    sellerEntries.push({
      label: "بائع الهواتف:",
      name: sale.phoneSellerName.trim(),
    });
  }
  if (sale.maintenanceSellerName?.trim()) {
    sellerEntries.push({
      label: "بائع الصيانة:",
      name: sale.maintenanceSellerName.trim(),
    });
  }

  // Allocate generous scratch height; we crop to exact drawn height + cutter feed at the end
  const maxScratchHeight = Math.max(2200, 1400 + sale.items.length * 240);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = maxScratchHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Pure white thermal background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, maxScratchHeight);

  let y = 10;

  // 1. Store Logo (large, prominent, centered, proportional)
  if (logoImg) {
    const maxLogoW = 280;
    const maxLogoH = 210;
    const scale = Math.min(maxLogoW / logoImg.width, maxLogoH / logoImg.height);
    const drawW = logoImg.width * scale;
    const drawH = logoImg.height * scale;
    ctx.drawImage(logoImg, (width - drawW) / 2, y, drawW, drawH);
    y += drawH + 8;
  }

  // 2. Store Name & Subtitle (Large, Bold, Prominent)
  ctx.direction = "ltr";
  ctx.textAlign = "center";
  ctx.fillStyle = "#000000";
  ctx.font = `800 46px ${fontFamily}`;
  ctx.fillText("ELSORY STORE", width / 2, y + 36, contentW);
  y += 46;

  ctx.direction = "rtl";
  ctx.font = `800 42px ${fontFamily}`;
  ctx.fillText("السوري ستور", width / 2, y + 34, contentW);
  y += 44;

  ctx.fillStyle = "#000000";
  ctx.font = `700 20px ${fontFamily}`;
  ctx.fillText(
    "للهواتف الذكية ومنتجات Apple والإكسسوارات",
    width / 2,
    y + 16,
    contentW,
  );
  y += 26;

  const drawDivider = (dashed = false, thick = false) => {
    ctx.save();
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = thick ? 3 : 2;
    if (dashed) ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(width - padX, y);
    ctx.stroke();
    ctx.restore();
    y += 18;
  };

  y += 6;
  drawDivider(false, true);

  // 3. Invoice Title (Invoice Number intentionally hidden on printed receipt)
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.fillStyle = "#000000";
  ctx.font = `800 26px ${fontFamily}`;
  ctx.fillText("فاتورة مبيعات", width / 2, y + 22);
  y += 38;

  drawDivider(true);

  // Collision-proof RTL key/value drawer (wraps value cleanly onto next line if wide)
  const drawKeyVal = (
    label: string,
    value: string,
    options: { boldVal?: boolean; ltrVal?: boolean; fontSize?: number } = {},
  ) => {
    const size = options.fontSize ?? 23;
    const labelFont = `700 ${size}px ${fontFamily}`;
    const valWeight = options.boldVal === false ? "700" : "800";
    const valFont = options.ltrVal
      ? `${valWeight} ${size - 1}px ${monoFont}`
      : `${valWeight} ${size}px ${fontFamily}`;

    ctx.font = labelFont;
    const labelW = ctx.measureText(label).width;
    ctx.font = valFont;
    const valW = ctx.measureText(value).width;

    // Draw label on right (RTL start)
    ctx.direction = "rtl";
    ctx.textAlign = "right";
    ctx.fillStyle = "#000000";
    ctx.font = labelFont;
    ctx.fillText(label, width - padX, y + size);

    if (labelW + valW + 16 <= contentW) {
      // Fits comfortably on one line with zero overlap
      ctx.direction = options.ltrVal ? "ltr" : "rtl";
      ctx.textAlign = "left";
      ctx.fillStyle = "#000000";
      ctx.font = valFont;
      ctx.fillText(value, padX, y + size);
      y += size + 16;
    } else {
      // Move value onto next line cleanly so Arabic text & numbers never collide
      y += size + 8;
      ctx.direction = options.ltrVal ? "ltr" : "rtl";
      ctx.textAlign = "left";
      ctx.fillStyle = "#000000";
      ctx.font = valFont;
      ctx.fillText(value, padX, y + size, contentW);
      y += size + 16;
    }
  };

  // 4. Date, Customer, Cashier, Sellers & Payment Status (Large & Bold)
  drawKeyVal("التاريخ:", formatInvoiceDate(sale.saleDate), { fontSize: 22 });
  drawKeyVal("الكاشير:", sale.cashierName?.trim() || "—");
  drawKeyVal("العميل:", sale.customerName?.trim() || "عميل نقدي");
  if (sale.customerPhone?.trim()) {
    drawKeyVal("الهاتف:", sale.customerPhone.trim(), { ltrVal: true });
  }
  sellerEntries.forEach((entry) => {
    drawKeyVal(entry.label, entry.name);
  });
  drawKeyVal(
    "حالة السداد:",
    PAYMENT_STATUS_LABELS[sale.paymentStatus] ?? sale.paymentStatus,
  );

  y += 6;
  drawDivider(false, true);

  // 5. Items Section Header
  ctx.direction = "rtl";
  ctx.textAlign = "right";
  ctx.fillStyle = "#000000";
  ctx.font = `800 24px ${fontFamily}`;
  ctx.fillText(`الأصناف (${sale.items.length})`, width - padX, y + 20);

  ctx.textAlign = "left";
  ctx.fillText("الإجمالي", padX, y + 20);
  y += 34;
  drawDivider(true);

  // 6. Items List (Large, Bold, Multi-line Wrapped, Zero Overlap)
  sale.items.forEach((item, idx) => {
    const title = item.isGift
      ? `${item.productName} (هدية)`
      : item.productName;

    ctx.direction = "rtl";
    ctx.textAlign = "right";
    ctx.fillStyle = "#000000";
    ctx.font = `800 26px ${fontFamily}`;
    const wrappedTitle = wrapReceiptText(ctx, title, contentW);
    wrappedTitle.forEach((line) => {
      ctx.fillText(line, width - padX, y + 24, contentW);
      y += 32;
    });

    const typeLabel =
      item.productType === "phone"
        ? "هاتف"
        : item.productType === "maintenance"
          ? "صيانة"
          : "إكسسوار";
    const metaStr = [typeLabel, item.brand, item.model]
      .filter(Boolean)
      .join(" • ");
    if (metaStr) {
      ctx.direction = "rtl";
      ctx.textAlign = "right";
      ctx.fillStyle = "#000000";
      ctx.font = `700 20px ${fontFamily}`;
      ctx.fillText(metaStr, width - padX, y + 18, contentW);
      y += 28;
    }

    if (item.imei) {
      ctx.direction = "ltr";
      ctx.textAlign = "right";
      ctx.fillStyle = "#000000";
      ctx.font = `800 21px ${monoFont}`;
      ctx.fillText(`IMEI: ${item.imei}`, width - padX, y + 18, contentW);
      y += 28;
    }

    // Quantity x Unit Price (Right) & Bold Line Total (Left)
    ctx.direction = "rtl";
    ctx.textAlign = "right";
    ctx.fillStyle = "#000000";
    ctx.font = `700 23px ${fontFamily}`;
    ctx.fillText(
      `الكمية: ${item.quantity} × ${formatCurrency(item.unitPrice)}`,
      width - padX,
      y + 22,
    );

    ctx.textAlign = "left";
    ctx.fillStyle = "#000000";
    ctx.font = `800 24px ${fontFamily}`;
    ctx.fillText(
      item.isGift ? "0 ج.م" : formatCurrency(item.lineTotal),
      padX,
      y + 22,
    );
    y += 34;

    if (item.discountAmount > 0 && !item.isGift) {
      ctx.direction = "rtl";
      ctx.textAlign = "right";
      ctx.fillStyle = "#000000";
      ctx.font = `700 20px ${fontFamily}`;
      ctx.fillText(
        `خصم الصنف: -${formatCurrency(item.discountAmount)}`,
        width - padX,
        y + 18,
      );
      y += 28;
    }

    if (idx < sale.items.length - 1) {
      y += 8;
      drawDivider(true);
    } else {
      y += 10;
    }
  });

  drawDivider(false, true);

  // 7. Totals & Payment Summary (Large Bold)
  drawKeyVal("الإجمالي قبل الخصم:", formatCurrency(sale.totalAmount));
  if (sale.discountAmount > 0) {
    drawKeyVal("إجمالي الخصم:", `-${formatCurrency(sale.discountAmount)}`);
  }

  // Highlighted Final Net Total Box (Extra-Large Bold)
  y += 4;
  const netBoxH = 66;
  drawRoundedRect(ctx, padX, y, contentW, netBoxH, 10);
  ctx.strokeStyle = "#000000";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.direction = "rtl";
  ctx.textAlign = "right";
  ctx.fillStyle = "#000000";
  ctx.font = `900 26px ${fontFamily}`;
  ctx.fillText("الصافي المطلوب:", width - padX - 14, y + 43);

  ctx.textAlign = "left";
  ctx.font = `900 29px ${fontFamily}`;
  ctx.fillText(formatCurrency(sale.finalAmount), padX + 14, y + 43);
  y += netBoxH + 20;

  drawKeyVal("إجمالي المدفوع:", formatCurrency(sale.paidAmount));

  sale.payments.forEach((p, idx) => {
    const methodLabel = PAYMENT_METHOD_LABELS[p.method] ?? p.method;
    const label =
      sale.payments.length > 1
        ? `دفع ${idx + 1} (${methodLabel}):`
        : `الدفع (${methodLabel}):`;
    drawKeyVal(label, formatCurrency(p.amount), { fontSize: 21 });
  });

  if (sale.remainingAmount > 0) {
    drawKeyVal("المتبقي للسداد:", formatCurrency(sale.remainingAmount));
  }

  y += 10;

  // 8. Dynamic Invoice Notes Box (replaces hardcoded warranty; omitted safely for old invoices without notes)
  const cleanThermalNotes = sale.invoiceNotes?.trim() ?? "";
  if (cleanThermalNotes) {
    ctx.font = `800 21px ${fontFamily}`;
    const wrappedNoteLines = cleanThermalNotes
      .split(/\r?\n/)
      .flatMap((para) => wrapReceiptText(ctx, para, contentW - 24));
    const notesH = Math.max(64, 30 + wrappedNoteLines.length * 30);
    drawRoundedRect(ctx, padX, y, contentW, notesH, 10);
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.direction = "rtl";
    ctx.textAlign = "center";
    ctx.fillStyle = "#000000";
    wrappedNoteLines.forEach((line, idx) => {
      ctx.fillText(line, width / 2, y + 34 + idx * 30, contentW - 20);
    });
    y += notesH + 26;
  }

  // 9. Footer + Generous Bottom Cutter Feed Margin (~13mm so cutter never slices text)
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.fillStyle = "#000000";
  ctx.font = `800 22px ${fontFamily}`;
  ctx.fillText("شكراً لتسوقكم من ELSORY STORE", width / 2, y + 20, contentW);
  y += 34;

  ctx.font = `700 18px ${fontFamily}`;
  ctx.fillText("يرجى الاحتفاظ بالفاتورة لضمان حقك", width / 2, y + 18, contentW);
  y += 96; // Safe bottom cutter feed margin

  const finalH = Math.min(maxScratchHeight, Math.max(y, 600));
  const croppedCanvas = document.createElement("canvas");
  croppedCanvas.width = width;
  croppedCanvas.height = finalH;
  const croppedCtx = croppedCanvas.getContext("2d");
  if (!croppedCtx) return null;
  croppedCtx.fillStyle = "#ffffff";
  croppedCtx.fillRect(0, 0, width, finalH);
  croppedCtx.drawImage(canvas, 0, 0, width, finalH, 0, 0, width, finalH);

  // Exact 80mm width in PDF points (80mm * 2.83465 = 226.77pt)
  const widthPt = 226.77;
  const heightPt = (finalH / width) * widthPt;

  return buildPdfBlobFromCanvases([
    { canvas: croppedCanvas, widthPt, heightPt },
  ]);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Builds a crisp, browser-native vector HTML document sized strictly to 66mm printable width
 * inside an 80mm thermal roll (`@page { size: 80mm auto; margin: 0 }`).
 * - Pure vector Arabic shaping (zero JPEG/canvas blur or thermal dithering artifacts)
 * - 66mm centered container prevents any right-side or left-side clipping on 72mm print heads
 * - Intentionally omits `sale.invoiceNumber` from physical print output only
 */
export function buildThermalReceipt80mmPrintHtml(sale: StoreSaleRecord): string {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  const logoSrc = origin ? `${origin}/images/elsory-logo.png` : "/images/elsory-logo.png";

  const paymentStatusText =
    PAYMENT_STATUS_LABELS[sale.paymentStatus] ?? sale.paymentStatus;

  const metaRows: Array<{ label: string; value: string; ltr?: boolean }> = [
    { label: "التاريخ:", value: formatInvoiceDate(sale.saleDate) },
    { label: "الكاشير:", value: sale.cashierName?.trim() || "—" },
    { label: "العميل:", value: sale.customerName?.trim() || "عميل نقدي" },
  ];

  if (sale.customerPhone?.trim()) {
    metaRows.push({
      label: "الهاتف:",
      value: sale.customerPhone.trim(),
      ltr: true,
    });
  }
  if (sale.phoneSellerName?.trim()) {
    metaRows.push({
      label: "بائع الهواتف:",
      value: sale.phoneSellerName.trim(),
    });
  }
  if (sale.maintenanceSellerName?.trim()) {
    metaRows.push({
      label: "بائع الصيانة:",
      value: sale.maintenanceSellerName.trim(),
    });
  }
  metaRows.push({ label: "حالة السداد:", value: paymentStatusText });

  const metaHtml = metaRows
    .map(
      (row) => `
      <div class="kv-row">
        <span class="kv-label">${escapeHtml(row.label)}</span>
        <span class="kv-val${row.ltr ? " ltr mono" : ""}">${escapeHtml(row.value)}</span>
      </div>`,
    )
    .join("");

  const itemsHtml = sale.items
    .map((item, idx) => {
      const title = item.isGift
        ? `${item.productName} (هدية)`
        : item.productName;
      const typeLabel =
        item.productType === "phone"
          ? "هاتف"
          : item.productType === "maintenance"
            ? "صيانة"
            : "إكسسوار";
      const metaStr = [typeLabel, item.brand, item.model]
        .filter(Boolean)
        .join(" • ");
      const lineTotalStr = item.isGift
        ? "0 ج.م"
        : formatCurrency(item.lineTotal);

      return `
      <div class="item-block${idx < sale.items.length - 1 ? " item-sep" : ""}">
        <div class="item-name">${escapeHtml(title)}</div>
        ${metaStr ? `<div class="item-meta">${escapeHtml(metaStr)}</div>` : ""}
        ${item.imei ? `<div class="item-imei ltr mono">IMEI: ${escapeHtml(item.imei)}</div>` : ""}
        <div class="kv-row item-price-row">
          <span class="item-qty">الكمية: ${item.quantity} × ${escapeHtml(formatCurrency(item.unitPrice))}</span>
          <span class="item-total">${escapeHtml(lineTotalStr)}</span>
        </div>
        ${
          item.discountAmount > 0 && !item.isGift
            ? `<div class="item-discount">خصم الصنف: -${escapeHtml(formatCurrency(item.discountAmount))}</div>`
            : ""
        }
      </div>`;
    })
    .join("");

  const paymentsHtml = sale.payments
    .map((p, idx) => {
      const methodLabel = PAYMENT_METHOD_LABELS[p.method] ?? p.method;
      const label =
        sale.payments.length > 1
          ? `دفع ${idx + 1} (${methodLabel}):`
          : `طريقة الدفع (${methodLabel}):`;
      return `
      <div class="kv-row">
        <span class="kv-label">${escapeHtml(label)}</span>
        <span class="kv-val">${escapeHtml(formatCurrency(p.amount))}</span>
      </div>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8" />
  <title>ELSORY STORE</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@600;700&display=swap" rel="stylesheet" />
  <style>
    @page {
      size: 80mm auto;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    html, body {
      margin: 0;
      padding: 0;
      width: 80mm;
      background: #ffffff;
      color: #000000;
      direction: rtl;
      font-family: 'IBM Plex Sans Arabic', 'Tahoma', 'Arial', sans-serif;
      font-size: 10.5pt;
      line-height: 1.45;
      font-weight: 600;
    }
    .receipt {
      width: 66mm;
      max-width: 66mm;
      margin: 0 auto;
      padding: 1mm 0.5mm 12mm 0.5mm;
      overflow: hidden;
    }
    .header {
      text-align: center;
      margin-bottom: 1.5mm;
    }
    .logo {
      display: block;
      margin: 0 auto 1.2mm auto;
      width: auto;
      max-width: 46mm;
      height: auto;
      max-height: 30mm;
      object-fit: contain;
    }
    .store-name-en {
      font-size: 18pt;
      font-weight: 800;
      color: #000000;
      margin: 0 0 0.5mm 0;
      line-height: 1.08;
      letter-spacing: 0.6px;
      direction: ltr;
    }
    .store-name-ar {
      font-size: 16.5pt;
      font-weight: 800;
      color: #000000;
      margin: 0 0 0.8mm 0;
      line-height: 1.12;
    }
    .store-sub {
      font-size: 8.5pt;
      font-weight: 700;
      color: #000000;
      margin: 0;
    }
    .divider-solid {
      border: 0;
      border-top: 2px solid #000000;
      margin: 1.8mm 0;
    }
    .divider-dashed {
      border: 0;
      border-top: 1.5px dashed #000000;
      margin: 2.5mm 0;
    }
    .doc-title {
      text-align: center;
      font-size: 12pt;
      font-weight: 700;
      margin: 1mm 0 2mm 0;
    }
    .kv-row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      flex-wrap: wrap;
      gap: 1mm 2mm;
      margin-bottom: 1.5mm;
      width: 100%;
    }
    .kv-label {
      font-size: 9.8pt;
      font-weight: 700;
      color: #000000;
      flex-shrink: 0;
    }
    .kv-val {
      font-size: 10pt;
      font-weight: 700;
      color: #000000;
      text-align: left;
      word-break: break-word;
      overflow-wrap: anywhere;
    }
    .ltr {
      direction: ltr;
      unicode-bidi: isolate;
    }
    .mono {
      font-family: 'Consolas', 'Courier New', monospace;
      font-weight: 700;
    }
    .section-head {
      display: flex;
      justify-content: space-between;
      font-size: 10.5pt;
      font-weight: 700;
      margin: 1mm 0;
    }
    .item-block {
      padding: 2mm 0;
    }
    .item-sep {
      border-bottom: 1.5px dashed #000000;
    }
    .item-name {
      font-size: 11.2pt;
      font-weight: 700;
      color: #000000;
      word-break: break-word;
      margin-bottom: 0.8mm;
    }
    .item-meta {
      font-size: 9pt;
      font-weight: 600;
      color: #000000;
      margin-bottom: 0.8mm;
    }
    .item-imei {
      font-size: 9.2pt;
      font-weight: 700;
      text-align: right;
      margin-bottom: 1mm;
    }
    .item-price-row {
      margin-bottom: 0;
    }
    .item-qty {
      font-size: 9.8pt;
      font-weight: 700;
    }
    .item-total {
      font-size: 10.5pt;
      font-weight: 700;
    }
    .item-discount {
      font-size: 9pt;
      font-weight: 700;
      margin-top: 0.8mm;
    }
    .net-box {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border: 2px solid #000000;
      border-radius: 2mm;
      padding: 2.2mm 2.5mm;
      margin: 2.5mm 0;
    }
    .net-label {
      font-size: 11.5pt;
      font-weight: 700;
    }
    .net-val {
      font-size: 13pt;
      font-weight: 700;
    }
    .warranty-box {
      border: 2px solid #000000;
      border-radius: 2mm;
      padding: 2.5mm 2mm;
      margin: 3mm 0 2.5mm 0;
      text-align: center;
    }
    .warranty-line-1 {
      font-size: 9.8pt;
      font-weight: 700;
      margin: 0 0 1mm 0;
    }
    .warranty-line-2 {
      font-size: 9.5pt;
      font-weight: 700;
      margin: 0;
    }
    .footer {
      text-align: center;
      margin-top: 2mm;
    }
    .footer-thanks {
      font-size: 10pt;
      font-weight: 700;
      margin: 0 0 1mm 0;
    }
    .footer-note {
      font-size: 8.5pt;
      font-weight: 600;
      margin: 0;
    }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="header">
      <img src="${escapeHtml(logoSrc)}" alt="ELSORY STORE" class="logo" />
      <div class="store-name-en" dir="ltr">ELSORY STORE</div>
      <div class="store-name-ar">السوري ستور</div>
      <div class="store-sub">للهواتف الذكية ومنتجات Apple والإكسسوارات</div>
    </div>

    <hr class="divider-solid" />
    <div class="doc-title">فاتورة مبيعات</div>
    <hr class="divider-dashed" />

    <div class="meta-section">
      ${metaHtml}
    </div>

    <hr class="divider-solid" />
    <div class="section-head">
      <span>الأصناف (${sale.items.length})</span>
      <span>الإجمالي</span>
    </div>
    <hr class="divider-dashed" />

    <div class="items-section">
      ${itemsHtml}
    </div>

    <hr class="divider-solid" />

    <div class="totals-section">
      <div class="kv-row">
        <span class="kv-label">الإجمالي قبل الخصم:</span>
        <span class="kv-val">${escapeHtml(formatCurrency(sale.totalAmount))}</span>
      </div>
      ${
        sale.discountAmount > 0
          ? `<div class="kv-row">
              <span class="kv-label">إجمالي الخصم:</span>
              <span class="kv-val">-${escapeHtml(formatCurrency(sale.discountAmount))}</span>
            </div>`
          : ""
      }

      <div class="net-box">
        <span class="net-label">الصافي المطلوب:</span>
        <span class="net-val">${escapeHtml(formatCurrency(sale.finalAmount))}</span>
      </div>

      <div class="kv-row">
        <span class="kv-label">إجمالي المدفوع:</span>
        <span class="kv-val">${escapeHtml(formatCurrency(sale.paidAmount))}</span>
      </div>

      ${paymentsHtml}

      ${
        sale.remainingAmount > 0
          ? `<div class="kv-row">
              <span class="kv-label">المتبقي للسداد:</span>
              <span class="kv-val">${escapeHtml(formatCurrency(sale.remainingAmount))}</span>
            </div>`
          : ""
      }
    </div>

    ${
      sale.invoiceNotes?.trim()
        ? `<div class="warranty-box">
            <p class="warranty-line-1" style="white-space: pre-wrap; margin: 0;">${escapeHtml(sale.invoiceNotes.trim())}</p>
          </div>`
        : ""
    }

    <div class="footer">
      <p class="footer-thanks">شكراً لتسوقكم من ELSORY STORE</p>
      <p class="footer-note">يرجى الاحتفاظ بالفاتورة لضمان حقك</p>
    </div>
  </div>
</body>
</html>`;
}

export function printSaleInvoicePdf(sale: StoreSaleRecord): void {
  // Handled by PrintableSaleInvoiceModal which prints crisp vector HTML for 80mm thermal printers
  void sale;
}

interface PrintableSaleInvoiceModalProps {
  sale: StoreSaleRecord | null;
  onClose: () => void;
}

export function PrintableSaleInvoiceModal({
  sale,
  onClose,
}: PrintableSaleInvoiceModalProps) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const printIframeRef = useRef<HTMLIFrameElement | null>(null);
  const hasAutoPrintedRef = useRef<boolean>(false);

  const printHtml = sale ? buildThermalReceipt80mmPrintHtml(sale) : "";

  useEffect(() => {
    if (!sale) return;

    let isCancelled = false;
    let currentUrl: string | null = null;
    hasAutoPrintedRef.current = false;

    void (async () => {
      const blob = await generateThermalReceipt80mmPdfBlob(sale);
      if (isCancelled || !blob) return;
      currentUrl = URL.createObjectURL(blob);
      setPdfUrl(currentUrl);
    })();

    return () => {
      isCancelled = true;
      if (currentUrl) {
        URL.revokeObjectURL(currentUrl);
      }
    };
  }, [sale]);

  if (!sale) return null;

  const handleTriggerThermalPrint = async () => {
    const win = printIframeRef.current?.contentWindow;
    if (!win) {
      if (pdfUrl) {
        window.open(pdfUrl, "_blank", "noopener,noreferrer");
      }
      return;
    }
    try {
      if (win.document.fonts && "ready" in win.document.fonts) {
        await Promise.race([
          win.document.fonts.ready,
          new Promise((resolve) => setTimeout(resolve, 800)),
        ]);
      }
      win.focus();
      win.print();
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
      aria-label={`فاتورة مبيعات رقم ${sale.invoiceNumber}`}
    >
      <div className="relative my-8 w-full max-w-3xl overflow-hidden rounded-3xl border border-border bg-surface shadow-2xl">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/80 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-success/15 text-success">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-sm font-bold text-foreground">
                معاينة الفاتورة الرسمية (طباعة حرارية 80mm)
              </h3>
              <p className="text-xs text-muted">
                مقاس 80mm مخصص لطابعة الكاشير بدون تاريخ أو رابط المتصفح
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {pdfUrl ? (
              <a
                href={pdfUrl}
                download={`receipt-80mm-${sale.invoiceNumber}.pdf`}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-surface px-3.5 text-xs font-bold text-foreground hover:border-[#2563EB] hover:text-[#2563EB]"
              >
                <Download className="h-4 w-4" />
                <span>تحميل PDF (80mm)</span>
              </a>
            ) : null}

            <button
              type="button"
              onClick={() => void handleTriggerThermalPrint()}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2563EB] px-4 text-xs font-bold text-white shadow-xs transition-opacity hover:opacity-95"
            >
              <Printer className="h-4 w-4" />
              <span>طباعة الفاتورة (80mm)</span>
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

        {/* Hidden Browser-Native Vector HTML Iframe for Razor-Sharp 80mm Thermal Printing */}
        <iframe
          ref={printIframeRef}
          srcDoc={printHtml}
          title={`Thermal Receipt ${sale.invoiceNumber}`}
          onLoad={() => {
            if (!hasAutoPrintedRef.current) {
              hasAutoPrintedRef.current = true;
              setTimeout(() => {
                void handleTriggerThermalPrint();
              }, 350);
            }
          }}
          className="fixed right-0 bottom-0 h-0 w-0 border-0 opacity-0 pointer-events-none"
          aria-hidden="true"
        />

        {/* Printable Invoice Preview Card (Matches Brand Identity) */}
        <div className="max-h-[80vh] overflow-y-auto p-6 sm:p-8 space-y-6 bg-background">
          <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
            {/* Brand Header Banner */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#2563EB] bg-[#111111] px-6 py-5 text-white">
              <div className="flex items-center gap-4">
                <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-white p-1 shadow-sm">
                  <Image
                    src="/images/elsory-logo.png"
                    alt="ELSORY STORE Logo"
                    fill
                    sizes="96px"
                    className="object-contain p-1"
                  />
                </div>
                <div>
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-tight">
                    ELSORY STORE
                  </h2>
                  <p className="text-lg sm:text-xl font-extrabold text-white/95 leading-snug">
                    السوري ستور
                  </p>
                  <p className="text-xs text-neutral-300 mt-0.5">
                    للهواتف الذكية ومنتجات Apple والإكسسوارات الأصلية
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#2563EB]/50 bg-[#2563EB]/20 px-3 py-0.5 text-[11px] font-semibold text-blue-300">
                    <ReceiptText className="h-3 w-3" />
                    فاتورة مبيعات معتمدة
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-right">
                <span className="block text-[11px] text-neutral-400">
                  رقم الفاتورة
                </span>
                <span
                  dir="ltr"
                  className="block text-right font-mono text-sm sm:text-base font-bold text-blue-400"
                >
                  {sale.invoiceNumber}
                </span>
                <div className="mt-1 flex items-center gap-1.5 text-[11px] text-neutral-300">
                  <Calendar className="h-3 w-3 text-neutral-400" />
                  <span>{formatInvoiceDate(sale.saleDate)}</span>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="p-6 space-y-6">
              {/* Customer, Cashier & Payment Status Row */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-border bg-background/60 p-3.5">
                  <span className="flex items-center gap-1.5 text-[11px] text-muted">
                    <User className="h-3.5 w-3.5 text-[#2563EB]" />
                    اسم العميل
                  </span>
                  <strong className="mt-1 block text-xs sm:text-sm font-bold text-foreground">
                    {sale.customerName?.trim() || "عميل نقدي (مبيعات الفرع)"}
                  </strong>
                </div>

                <div className="rounded-xl border border-border bg-background/60 p-3.5">
                  <span className="flex items-center gap-1.5 text-[11px] text-muted">
                    <Phone className="h-3.5 w-3.5 text-[#2563EB]" />
                    رقم هاتف العميل
                  </span>
                  <strong
                    dir="ltr"
                    className="mt-1 block text-right font-mono text-xs sm:text-sm font-bold text-foreground"
                  >
                    {sale.customerPhone?.trim() || "—"}
                  </strong>
                </div>

                <div className="rounded-xl border border-border bg-background/60 p-3.5">
                  <span className="flex items-center gap-1.5 text-[11px] text-muted">
                    <User className="h-3.5 w-3.5 text-[#2563EB]" />
                    اسم الكاشير
                  </span>
                  <strong className="mt-1 block text-xs sm:text-sm font-bold text-foreground">
                    {sale.cashierName?.trim() || "—"}
                  </strong>
                </div>

                <div className="rounded-xl border border-border bg-background/60 p-3.5">
                  <span className="flex items-center gap-1.5 text-[11px] text-muted">
                    <CreditCard className="h-3.5 w-3.5 text-[#2563EB]" />
                    حالة السداد
                  </span>
                  <span className="mt-1 inline-flex rounded-full bg-[#2563EB]/10 px-2.5 py-0.5 text-xs font-bold text-[#2563EB]">
                    {PAYMENT_STATUS_LABELS[sale.paymentStatus] ??
                      sale.paymentStatus}
                  </span>
                </div>
              </div>

              {/* Seller Attribution Banner (shown only when phone/maintenance seller was chosen) */}
              {sale.phoneSellerName?.trim() ||
              sale.maintenanceSellerName?.trim() ? (
                <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#2563EB]/25 bg-[#2563EB]/5 px-4 py-3 text-xs">
                  <span className="flex items-center gap-1.5 font-bold text-[#2563EB]">
                    <User className="h-3.5 w-3.5" />
                    <span>البائع:</span>
                  </span>
                  {sale.phoneSellerName?.trim() ? (
                    <span className="rounded-lg border border-border bg-surface px-2.5 py-1 font-semibold text-foreground">
                      بائع الهواتف:{" "}
                      <strong className="text-[#2563EB]">
                        {sale.phoneSellerName}
                      </strong>
                    </span>
                  ) : null}
                  {sale.maintenanceSellerName?.trim() ? (
                    <span className="rounded-lg border border-border bg-surface px-2.5 py-1 font-semibold text-foreground">
                      بائع الصيانة:{" "}
                      <strong className="text-[#2563EB]">
                        {sale.maintenanceSellerName}
                      </strong>
                    </span>
                  ) : null}
                </div>
              ) : null}

              {/* Items Table */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold text-foreground">
                  الأصناف المباعة ({sale.items.length})
                </h4>
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-[#111111] text-white">
                      <tr>
                        <th className="px-3 py-2.5 text-center font-bold">#</th>
                        <th className="px-3 py-2.5 font-bold">الصنف والبيان</th>
                        <th className="px-3 py-2.5 text-center font-bold">
                          الكمية
                        </th>
                        <th className="px-3 py-2.5 text-center font-bold">
                          سعر الوحدة
                        </th>
                        <th className="px-3 py-2.5 text-center font-bold">
                          الخصم
                        </th>
                        <th className="px-3 py-2.5 text-left font-bold">
                          الإجمالي الصافي
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border bg-background">
                      {sale.items.map((item, idx) => (
                        <tr key={`${item.productName}-${idx}`}>
                          <td className="px-3 py-3 text-center font-mono text-muted">
                            {idx + 1}
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-foreground">
                                {item.productName}
                              </span>
                              {item.isGift ? (
                                <span className="rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-bold text-success">
                                  هدية مجانية
                                </span>
                              ) : null}
                            </div>
                            <div className="mt-0.5 text-[11px] text-muted">
                              {[item.brand, item.model]
                                .filter(Boolean)
                                .join(" - ")}{" "}
                              •{" "}
                              {item.productType === "phone"
                                ? "هاتف محمول"
                                : item.productType === "maintenance"
                                  ? "صيانة"
                                  : "إكسسوار"}
                            </div>
                            {item.imei ? (
                              <div
                                dir="ltr"
                                className="mt-1 inline-block rounded-md border border-[#2563EB]/30 bg-[#2563EB]/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#2563EB]"
                              >
                                IMEI: {item.imei}
                              </div>
                            ) : null}
                          </td>
                          <td className="px-3 py-3 text-center font-semibold text-foreground">
                            {item.quantity}
                          </td>
                          <td className="px-3 py-3 text-center text-foreground">
                            {formatCurrency(item.unitPrice)}
                          </td>
                          <td className="px-3 py-3 text-center text-muted">
                            {item.discountAmount > 0
                              ? formatCurrency(item.discountAmount)
                              : "—"}
                          </td>
                          <td className="px-3 py-3 text-left font-bold text-foreground">
                            {item.isGift
                              ? "0 ج.م (هدية)"
                              : formatCurrency(item.lineTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Payment Methods & Financial Summary */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Payment Methods Breakdown */}
                <div className="rounded-xl border border-border bg-background/60 p-4 space-y-2.5">
                  <h5 className="text-xs font-bold text-foreground">
                    تفاصيل وطرق الدفع ({sale.payments.length})
                  </h5>
                  {sale.payments.length === 0 ? (
                    <p className="text-xs text-muted">لم يتم تسجيل دفعات</p>
                  ) : (
                    <div className="space-y-2">
                      {sale.payments.map((payment, index) => (
                        <div
                          key={`${payment.method}-${index}`}
                          className="flex items-center justify-between rounded-lg border border-border bg-surface px-3 py-2 text-xs"
                        >
                          <span className="font-semibold text-foreground">
                            {sale.payments.length > 1
                              ? `الدفعة ${index + 1} (${PAYMENT_METHOD_LABELS[payment.method] ?? payment.method})`
                              : (PAYMENT_METHOD_LABELS[payment.method] ??
                                payment.method)}
                          </span>
                          <strong className="font-bold text-[#2563EB]">
                            {formatCurrency(payment.amount)}
                          </strong>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Totals Box */}
                <div className="rounded-xl border border-border bg-background/60 p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-muted">
                    <span>الإجمالي قبل الخصم</span>
                    <span className="font-semibold text-foreground">
                      {formatCurrency(sale.totalAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-muted">
                    <span>إجمالي الخصومات</span>
                    <span className="font-semibold text-foreground">
                      {formatCurrency(sale.discountAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-border pt-2.5 text-sm font-bold text-foreground">
                    <span>الصافي المطلوب</span>
                    <span className="text-base text-[#2563EB]">
                      {formatCurrency(sale.finalAmount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1 text-muted">
                    <span>إجمالي المدفوع</span>
                    <strong className="text-success">
                      {formatCurrency(sale.paidAmount)}
                    </strong>
                  </div>
                  {sale.remainingAmount > 0 ? (
                    <div className="flex items-center justify-between text-muted">
                      <span>المبلغ المتبقي</span>
                      <strong className="text-danger">
                        {formatCurrency(sale.remainingAmount)}
                      </strong>
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Dynamic Invoice Notes (safely omitted for older invoices without notes) */}
              {sale.invoiceNotes?.trim() ? (
                <div className="rounded-xl border border-border bg-background/70 px-4 py-3 text-center space-y-1">
                  <span className="block text-[11px] font-semibold text-muted">
                    ملاحظات الفاتورة
                  </span>
                  <p className="whitespace-pre-wrap text-xs sm:text-sm font-bold text-foreground">
                    {sale.invoiceNotes.trim()}
                  </p>
                </div>
              ) : null}

              {/* Footer */}
              <div className="border-t border-dashed border-border pt-4 text-center text-xs text-muted">
                <p className="font-bold text-foreground">
                  شكراً لتسوقكم من ELSORY STORE — السوري ستور
                </p>
                <p className="mt-0.5 text-[11px]">
                  يرجى الاحتفاظ بهذه الفاتورة لضمان حقوق الضمان والاستبدال وفقاً
                  لسياسة المتجر المعتمدة.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
