"use client";

import { useEffect, useState } from "react";

interface ElsoryLogoFillProps {
  /** Progress from 0 to 100. If omitted, loops continuously. */
  progress?: number;
  subtitle?: string;
}

/**
 * Animated ELSORY STORE "S" logo with a rising liquid-fill wave effect inside the S monogram.
 */
export function ElsoryLogoFill({
  progress,
  subtitle = "جاري تجهيز النظام...",
}: ElsoryLogoFillProps) {
  const isDeterminate = typeof progress === "number";
  const clamped = isDeterminate ? Math.max(0, Math.min(100, progress)) : 100;
  // Convert 0..100 progress to clip inset from top (100% -> 0%)
  const topInsetPct = 100 - clamped;

  return (
    <div className="flex flex-col items-center justify-center gap-6 select-none">
      {/* Logo Frame with subtle ambient blue glow */}
      <div className="relative flex h-44 w-44 items-center justify-center rounded-3xl border border-border/80 bg-white p-5 shadow-2xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-4 -z-10 rounded-4xl bg-[#2563EB]/20 blur-2xl animate-pulse"
        />

        <div className="relative h-full w-full overflow-hidden">
          {/* Ghost / Unfilled Logo Silhouette */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/elsory-logo.png"
            alt="ELSORY STORE"
            className="h-full w-full object-contain opacity-15 grayscale"
          />

          {/* Liquid-Filled Black Logo Layer */}
          <div
            className={`absolute inset-0 overflow-hidden ${
              isDeterminate
                ? "transition-[clip-path] duration-150 ease-out"
                : "elsory-logo-fill-loop"
            }`}
            style={
              isDeterminate
                ? { clipPath: `inset(${topInsetPct}% 0% 0% 0%)` }
                : undefined
            }
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/elsory-logo.png"
              alt=""
              aria-hidden="true"
              className="h-full w-full object-contain drop-shadow-[0_2px_8px_rgba(37,99,235,0.22)]"
            />
          </div>

          {/* Rising Liquid Wave Crest Accent */}
          {isDeterminate && clamped > 2 && clamped < 98 ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 h-2 bg-linear-to-r from-transparent via-[#2563EB]/70 to-transparent blur-[2px] transition-all duration-150"
              style={{ top: `${topInsetPct}%` }}
            />
          ) : null}
        </div>
      </div>

      {/* Brand Wordmark + Progress */}
      <div className="flex flex-col items-center gap-2.5 text-center">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-[#2563EB] animate-ping" />
          <span className="text-sm font-bold tracking-[0.22em] text-foreground">
            ELSORY STORE
          </span>
        </div>

        <p className="text-xs font-medium text-muted">{subtitle}</p>

        {isDeterminate ? (
          <div className="mt-1 flex flex-col items-center gap-1.5">
            <div className="h-1.5 w-48 overflow-hidden rounded-full bg-border/80">
              <div
                className="h-full rounded-full bg-linear-to-l from-[#2563EB] to-[#111111] dark:to-[#F5F5F5] transition-all duration-150"
                style={{ width: `${clamped}%` }}
              />
            </div>
            <span
              dir="ltr"
              className="font-mono text-[11px] font-bold text-[#2563EB]"
            >
              {Math.round(clamped)}%
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

const SPLASH_SESSION_KEY = "elsory_splash_shown";

/**
 * Full-screen branded splash loader that plays once per browser session on initial mount,
 * smoothly filling the black ELSORY "S" logo from 0% to 100% before fading out.
 */
export function ElsorySplashLoader() {
  const [visible, setVisible] = useState<boolean>(true);
  const [fadingOut, setFadingOut] = useState<boolean>(false);
  const [progress, setProgress] = useState<number>(12);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let alreadyShown = false;
    try {
      alreadyShown = window.sessionStorage.getItem(SPLASH_SESSION_KEY) === "1";
    } catch {
      // Ignore storage errors
    }

    if (prefersReduced || alreadyShown) {
      const quickTimer = window.setTimeout(() => setVisible(false), 0);
      return () => window.clearTimeout(quickTimer);
    }

    try {
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    } catch {
      // Ignore storage errors
    }

    const startTime = performance.now();
    const duration = 650; // snappy 0.65s liquid fill
    let frameId = 0;
    let hideTimer = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const ratio = Math.min(1, elapsed / duration);
      // Smooth ease-out cubic curve
      const eased = 1 - Math.pow(1 - ratio, 3);
      setProgress(Math.round(eased * 100));

      if (ratio < 1) {
        frameId = window.requestAnimationFrame(tick);
      } else {
        setFadingOut(true);
        hideTimer = window.setTimeout(() => {
          setVisible(false);
        }, 250);
      }
    };

    frameId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(hideTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="جاري تحميل نظام السوري ستور"
      className={`fixed inset-0 z-9998 flex items-center justify-center bg-background/95 backdrop-blur-md transition-all duration-400 ${
        fadingOut
          ? "pointer-events-none opacity-0 scale-105"
          : "opacity-100 scale-100"
      }`}
    >
      <ElsoryLogoFill progress={progress} subtitle="نظام إدارة متجر السوري ستور" />
    </div>
  );
}
