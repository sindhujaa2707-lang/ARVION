"use client";

import { useEffect, useState } from "react";
import { getEarlyWarnings } from "@/lib/api";

export function useAlertCount(): number {
  const [count, setCount] = useState(0);

  useEffect(() => {
    getEarlyWarnings()
      .then((d) => setCount(d.alerts?.length ?? d.total ?? 0))
      .catch(() => setCount(0));
    const id = setInterval(() => {
      getEarlyWarnings()
        .then((d) => setCount(d.alerts?.length ?? d.total ?? 0))
        .catch(() => {});
    }, 60000);
    return () => clearInterval(id);
  }, []);

  return count;
}
