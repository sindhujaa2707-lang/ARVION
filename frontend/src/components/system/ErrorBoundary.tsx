"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }

  render() {
    if (this.state.hasError && !this.props.fallback) {
      return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center space-y-4">
          <AlertTriangle className="h-14 w-14 text-warning" aria-hidden />
          <h2 className="text-xl font-semibold text-textPrimary">Something went wrong</h2>
          <p className="max-w-md text-sm text-textSecondary">
            The system encountered an unexpected error.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-white hover:opacity-90"
            >
              Reload page
            </button>
            <a
              href="/dashboard"
              className="rounded-lg border border-borderSubtle bg-bgSurface px-4 py-2 text-sm font-medium text-textPrimary hover:bg-bgSurface/80"
            >
              Return to dashboard
            </a>
          </div>
        </div>
      );
    }
    if (this.state.hasError && this.props.fallback) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}
