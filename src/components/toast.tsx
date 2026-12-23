"use client";

import {
  createContext,
  use,
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";

const SHOWN_FOR_MS = 2500;

const ToastContext = createContext<(message: string) => void>(() => {});

/**
 * Shows a short message that stays while the person moves to another screen. It stays above
 * the bar or the buttons at the bottom.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string } | null>(null);
  const show = useCallback((message: string) => setToast({ message }), []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), SHOWN_FOR_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  return (
    <ToastContext value={show}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-20 flex justify-center px-4"
      >
        {toast ? (
          <p className="max-w-[358px] rounded-md border border-line bg-surface-solid px-4 py-3.5 text-label-lg shadow-lg">
            {toast.message}
          </p>
        ) : null}
      </div>
    </ToastContext>
  );
}

export function useToast() {
  return use(ToastContext);
}
