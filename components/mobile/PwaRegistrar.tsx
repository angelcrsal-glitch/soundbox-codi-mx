"use client";

import { useEffect } from "react";
import { syncOfflineChargesWithServer } from "@/lib/offline-queue";

export function PwaRegistrar() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const handleOnline = () => {
      syncOfflineChargesWithServer().catch(() => undefined);
    };

    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("online", handleOnline);
    };
  }, []);

  return null;
}
