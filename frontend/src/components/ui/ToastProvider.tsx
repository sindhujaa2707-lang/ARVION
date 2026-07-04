"use client";

import React, { useCallback, useState } from "react";
import { Toast, type ToastItem, type ToastType } from "./Toast";

type AddToast = (type: ToastType, message: string) => void;

const ToastContext = React.createContext<AddToast | null>(null);

export function useToast(): {
  success: (message: string) => void;
  warning: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
} {
  const addToast = React.useContext(ToastContext);
  if (!addToast) {
    return {
      success: () => {},
      warning: () => {},
      error: () => {},
      info: () => {},
    };
  }
  return {
    success: useCallback((message: string) => addToast("success", message), [addToast]),
    warning: useCallback((message: string) => addToast("warning", message), [addToast]),
    error: useCallback((message: string) => addToast("error", message), [addToast]),
    info: useCallback((message: string) => addToast("info", message), [addToast]),
  };
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = useCallback((type: ToastType, message: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    setToasts((prev) => [...prev, { id, type, message, createdAt: Date.now() }]);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={addToast}>
      {children}
      <div
        className="fixed top-4 right-4 z-50 flex max-w-sm flex-col gap-2"
        aria-live="polite"
      >
        {toasts.map((item) => (
          <Toast
            key={item.id}
            item={item}
            onDismiss={removeToast}
            duration={5000}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
