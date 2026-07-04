"use client";

import { type ReactNode } from "react";
import clsx from "clsx";

interface TableProps {
  /** Table header cells (th). */
  columns: Array<{ key: string; label: string; align?: "left" | "right" | "center"; className?: string }>;
  /** Row render or array of cell values per column key. */
  children: ReactNode;
  className?: string;
}

export function Table({ columns, children, className }: TableProps) {
  return (
    <div className={clsx("overflow-x-auto", className)}>
      <table className="w-full text-sm">
        <thead className="border-b border-borderSubtle bg-bgSurface/40">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className={clsx(
                  "px-4 py-3 text-xs font-medium uppercase tracking-wide text-textSecondary",
                  col.align === "right" && "text-right",
                  col.align === "center" && "text-center",
                  col.className
                )}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-borderSubtle">{children}</tbody>
      </table>
    </div>
  );
}

interface TableRowProps {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
}

export function TableRow({ children, onClick, className }: TableRowProps) {
  return (
    <tr
      className={clsx(
        "transition-colors hover:bg-bgSurface/40",
        onClick && "cursor-pointer",
        className
      )}
      onClick={onClick}
      role={onClick ? "button" : undefined}
    >
      {children}
    </tr>
  );
}

interface TableCellProps {
  children: ReactNode;
  align?: "left" | "right" | "center";
  className?: string;
}

export function TableCell({ children, align, className }: TableCellProps) {
  return (
    <td
      className={clsx(
        "px-4 py-3 text-textPrimary",
        align === "right" && "text-right",
        align === "center" && "text-center",
        className
      )}
    >
      {children}
    </td>
  );
}

export type BadgeVariant = "success" | "warning" | "danger" | "neutral";

const badgeStyles: Record<BadgeVariant, string> = {
  success: "bg-success/20 text-success",
  warning: "bg-warning/20 text-warning",
  danger: "bg-danger/20 text-danger",
  neutral: "bg-borderSubtle/60 text-textSecondary",
};

export function StatusBadge({
  children,
  variant = "neutral",
  className,
}: {
  children: ReactNode;
  variant?: BadgeVariant;
  className?: string;
}) {
  return (
    <span
      className={clsx(
        "inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium",
        badgeStyles[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
