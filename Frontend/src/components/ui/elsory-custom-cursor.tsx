"use client";

import { useEffect, useRef, useState } from "react";

const TRAIL_COUNT = 6;

/**
 * Custom interactive cursor inspired by circular-text + dotted comet trail,
 * styled in ELSORY STORE's monochrome & royal-blue (#2563EB) visual language.
 * Uses direct DOM transforms inside requestAnimationFrame for silky 60/120fps performance.
 */
export function ElsoryCustomCursor() {
  const [enabled, setEnabled] = useState<boolean>(false);
  const [isVisible, setIsVisible] = useState<boolean>(false);
  const [isInteractive, setIsInteractive] = useState<boolean>(false);
  const [isPressed, setIsPressed] = useState<boolean>(false);

  const ringRef = useRef<HTMLDivElement | null>(null);
  const headDotRef = useRef<HTMLDivElement | null>(null);
  const trailRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const hasFinePointer = window.matchMedia("(pointer: fine)").matches;
    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    if (!hasFinePointer || prefersReduced) {
      return;
    }

    const activateTimer = window.setTimeout(() => setEnabled(true), 0);

    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    const ringPos = { x: target.x, y: target.y };
    const trail = Array.from({ length: TRAIL_COUNT }, () => ({
      x: target.x,
      y: target.y,
    }));

    let rafId = 0;

    const handleMouseMove = (e: MouseEvent) => {
      target.x = e.clientX;
      target.y = e.clientY;
      setIsVisible(true);

      const el = e.target as HTMLElement | null;
      const interactive = Boolean(
        el?.closest(
          'a, button, [role="button"], input, select, textarea, label, [data-cursor="pointer"]',
        ),
      );
      setIsInteractive(interactive);
    };

    const handleMouseLeave = () => setIsVisible(false);
    const handleMouseEnter = () => setIsVisible(true);
    const handleMouseDown = () => setIsPressed(true);
    const handleMouseUp = () => setIsPressed(false);

    const animate = () => {
      // Smooth spring follow for outer rotating text ring
      ringPos.x += (target.x - ringPos.x) * 0.18;
      ringPos.y += (target.y - ringPos.y) * 0.18;

      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0)`;
      }

      if (headDotRef.current) {
        headDotRef.current.style.transform = `translate3d(${target.x}px, ${target.y}px, 0)`;
      }

      // Chained trailing dots (each follows the previous one)
      for (let i = 0; i < TRAIL_COUNT; i += 1) {
        const leader = i === 0 ? target : trail[i - 1];
        const ease = 0.34 - i * 0.03;
        trail[i].x += (leader.x - trail[i].x) * ease;
        trail[i].y += (leader.y - trail[i].y) * ease;

        const node = trailRefs.current[i];
        if (node) {
          node.style.transform = `translate3d(${trail[i].x}px, ${trail[i].y}px, 0)`;
        }
      }

      rafId = window.requestAnimationFrame(animate);
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    document.addEventListener("mouseleave", handleMouseLeave);
    document.addEventListener("mouseenter", handleMouseEnter);
    window.addEventListener("mousedown", handleMouseDown, { passive: true });
    window.addEventListener("mouseup", handleMouseUp, { passive: true });
    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.clearTimeout(activateTimer);
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseleave", handleMouseLeave);
      document.removeEventListener("mouseenter", handleMouseEnter);
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[9999] overflow-hidden transition-opacity duration-300 ${
        isVisible ? "opacity-100" : "opacity-0"
      }`}
    >
      {/* Trailing Comet Dots */}
      {Array.from({ length: TRAIL_COUNT }).map((_, idx) => {
        const size = Math.max(3, 8 - idx * 0.85);
        const opacity = Math.max(0.12, 0.72 - idx * 0.11);
        return (
          <div
            key={idx}
            ref={(el) => {
              trailRefs.current[idx] = el;
            }}
            className="fixed left-0 top-0 will-change-transform"
            style={{
              width: `${size}px`,
              height: `${size}px`,
              marginLeft: `${-size / 2}px`,
              marginTop: `${-size / 2}px`,
              opacity,
            }}
          >
            <span
              className={`block h-full w-full rounded-full transition-colors duration-200 ${
                isInteractive
                  ? "bg-[#2563EB]"
                  : "bg-[#171717] dark:bg-[#F5F5F5]"
              }`}
            />
          </div>
        );
      })}

      {/* Rotating Circular Text Ring around Cursor */}
      <div
        ref={ringRef}
        className="fixed left-0 top-0 -ml-[38px] -mt-[38px] h-[76px] w-[76px] will-change-transform"
      >
        <div
          className={`h-full w-full transition-transform duration-200 ${
            isPressed
              ? "scale-75"
              : isInteractive
                ? "scale-125"
                : "scale-100"
          }`}
        >
          <svg
            viewBox="0 0 100 100"
            className={`h-full w-full elsory-cursor-spin ${
              isInteractive
                ? "text-[#2563EB]"
                : "text-[#171717]/65 dark:text-[#F5F5F5]/65"
            }`}
          >
            <defs>
              <path
                id="elsory-cursor-circle-path"
                d="M 50, 50 m -36, 0 a 36,36 0 1,1 72,0 a 36,36 0 1,1 -72,0"
              />
            </defs>
            <text
              fill="currentColor"
              fontSize="8.8"
              fontWeight="700"
              letterSpacing="2.3"
            >
              <textPath href="#elsory-cursor-circle-path" startOffset="0%">
                ELSORY STORE • ELSORY STORE •
              </textPath>
            </text>
          </svg>
        </div>
      </div>

      {/* Crisp Center Dot */}
      <div
        ref={headDotRef}
        className="fixed left-0 top-0 -ml-[5px] -mt-[5px] h-[10px] w-[10px] will-change-transform"
      >
        <span
          className={`block h-full w-full rounded-full transition-all duration-150 ${
            isPressed ? "scale-150 bg-[#2563EB]" : ""
          } ${
            isInteractive
              ? "bg-[#2563EB] shadow-[0_0_10px_rgba(37,99,235,0.65)]"
              : "bg-[#111111] dark:bg-[#F5F5F5]"
          }`}
        />
      </div>
    </div>
  );
}
