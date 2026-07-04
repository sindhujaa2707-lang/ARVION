"use client";

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  className?: string;
}

export function Skeleton({ width, height, className = "" }: SkeletonProps) {
  const style: React.CSSProperties = {};
  if (width != null) style.width = typeof width === "number" ? `${width}px` : width;
  if (height != null) style.height = typeof height === "number" ? `${height}px` : height;
  return (
    <div
      className={`animate-pulse rounded-md bg-bgSurface ${className}`}
      style={Object.keys(style).length ? style : undefined}
    />
  );
}
