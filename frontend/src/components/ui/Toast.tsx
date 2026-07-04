"use client";

import { useEffect } from "react";
import { CheckCircle, AlertTriangle, XCircle, Info } from "lucide-react";

export type ToastType = "success" | "warning" | "error" | "info";

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  createdAt: number;
}

const typeStyles: Record<ToastType, { icon: typeof CheckCircle; border: string; iconClass: string }> = {
  success: {
    icon: CheckCircle,
    border: "border-l-4 border-l-green-500 dark:border-l-green-400",
    iconClass: "text-green-600 dark:text-green-400",
  },
  warning: {
    icon: AlertTriangle,
    border: "border-l-4 border-l-amber-500 dark:border-l-amber-400",
    iconClass: "text-amber-600 dark:text-amber-400",
  },
  error: {
    icon: XCircle,
    border: "border-l-4 border-l-red-500 dark:border-l-red-400",
    iconClass: "text-red-600 dark:text-red-400",
  },
  info: {
    icon: Info,
    border: "border-l-4 border-l-blue-500 dark:border-l-blue-400",
    iconClass: "text-blue-600 dark:text-blue-400",
  },
};

interface ToastProps {
  item: ToastItem;
  onDismiss: (id: string) => void;
  duration?: number;
}

export function Toast({ item, onDismiss, duration = 5000 }: ToastProps) {
  const { type, message, id } = item;
  const { icon: Icon, border, iconClass } = typeStyles[type];

  useEffect(() => {
    const t = setTimeout(() => onDismiss(id), duration);
    return () => clearTimeout(t);
  }, [id, duration, onDismiss]);

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-lg border border-borderSubtle bg-bgCard px-4 py-3 shadow-lg ${border}`}
    >
      <Icon className={`h-5 w-5 shrink-0 ${iconClass}`} aria-hidden />
      <p className="flex-1 text-sm text-textPrimary">{message}</p>
      <button
        type="button"
        onClick={() => onDismiss(id)}
        className="shrink-0 rounded p-1 text-textSecondary hover:bg-bgSurface hover:text-textPrimary"
        aria-label="Dismiss"
      >
        <span className="sr-only">Dismiss</span>
        <span aria-hidden>×</span>
      </button>
    </div>
  );
}
