"use client";

import { useEffect, useState, useCallback } from "react";
import * as api from "@/lib/api";

export interface Authority {
  id: string;
  name: string;
  state: string;
  subscription_plan: string;
}

export function useAuthority() {
  const [authority, setAuthority] = useState<Authority | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const refresh = useCallback(() => {
    setLoading(true);
    setError(null);
    api
      .getAuthority()
      .then(setAuthority)
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const token = api.getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    refresh();
  }, [refresh]);

  return { authority, loading, error, refresh };
}
