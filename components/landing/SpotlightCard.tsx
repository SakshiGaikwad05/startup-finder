"use client";
import { useCallback, useRef } from "react";

/**
 * The page's one signature interaction: a soft radial light follows the cursor across a surface,
 * revealing a faint grid just under the pointer. Keyboard and touch users get the resting state.
 */
export function SpotlightCard({ children, className = "", tone = "brand" }: { children: React.ReactNode; className?: string; tone?: "brand" | "light" }) {
  const ref = useRef<HTMLDivElement>(null);

  const move = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    el.style.setProperty("--spot-x", `${e.clientX - r.left}px`);
    el.style.setProperty("--spot-y", `${e.clientY - r.top}px`);
  }, []);

  return (
    <div ref={ref} onMouseMove={move} className={`spot-card ${className}`} data-tone={tone}>
      <span aria-hidden="true" className="spot-grid" />
      <span aria-hidden="true" className="spot-light" />
      <div className="relative z-10">{children}</div>
    </div>
  );
}
