"use client";

import { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  title: string;
  description?: string;
  icon?: LucideIcon;
  actionLabel?: string;
  onAction?: () => void;
  action?: React.ReactNode;
}

export function EmptyState({
  title,
  description,
  icon: Icon,
  actionLabel,
  onAction,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center space-y-3">
      {Icon && (
        <Icon className="h-12 w-12 text-textSecondary/60" aria-hidden />
      )}
      <h3 className="text-lg font-medium text-textPrimary">{title}</h3>
      {description && (
        <p className="max-w-sm text-sm text-textSecondary">{description}</p>
      )}
      {(actionLabel && onAction) && (
        <button
          type="button"
          onClick={onAction}
          className="rounded-lg border border-borderSubtle bg-bgSurface px-4 py-2 text-sm font-medium text-textPrimary hover:bg-bgSurface/80 transition-colors"
        >
          {actionLabel}
        </button>
      )}
      {action && !(actionLabel && onAction) && <div>{action}</div>}
    </div>
  );
}
