"use client";

import { type ReactNode } from "react";
import clsx from "clsx";

interface CardProps {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
  /** No inner padding for custom content (e.g. tables). */
  noPadding?: boolean;
}

export function Card({ title, subtitle, children, actions, className, noPadding }: CardProps) {
  return (
    <div
      className={clsx(
        "rounded-xl border border-borderSubtle bg-bgCard shadow-sm transition-shadow hover:shadow-md",
        className
      )}
    >
      {(title || subtitle || actions) && (
        <div className="flex flex-col gap-1 border-b border-borderSubtle px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {title && (
              <p className="card-title">{title}</p>
            )}
            {subtitle && (
              <p className="mt-1 body-muted">{subtitle}</p>
            )}
          </div>
          {actions && <div className="mt-2 sm:mt-0">{actions}</div>}
        </div>
      )}
      <div className={noPadding ? undefined : "p-6"}>{children}</div>
    </div>
  );
}
