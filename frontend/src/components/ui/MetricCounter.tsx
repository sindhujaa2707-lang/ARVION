"use client";

import { useEffect, useState } from "react";

interface MetricCounterProps {
  value: number;
  duration?: number;
  suffix?: string;
  prefix?: string;
  decimals?: number;
  className?: string;
}

export function MetricCounter({
  value,
  duration = 800,
  suffix = "",
  prefix = "",
  decimals = 0,
  className = "",
}: MetricCounterProps) {
  const [display, setDisplay] = useState(value);
  const target = value;

  useEffect(() => {
    if (display === target) return;
    const start = display;
    const startTime = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round((start + (target - start) * easeOut) * Math.pow(10, decimals)) / Math.pow(10, decimals));
      if (progress < 1) requestAnimationFrame(tick);
    };
    const id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [target, duration, decimals, display]);

  return (
    <span className={className}>
      {prefix}
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}
