"use client";

import { useCallback, useEffect, useState } from "react";

export interface MerchantDevice {
  id: string;
  name: string;
  connected: boolean;
  addedAt: string;
}

export interface MerchantConfig {
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  clabe: string;
  bankName: string;
  businessName: string;
  businessCategory: string;
  businessAddress: string;
  collaborators: string[];
  devices: MerchantDevice[];
  securityPin: string;
  biometricsEnabled: boolean;
}

export const MERCHANT_CONFIG_KEY = "soundbox_merchant_config_v1";
const CONFIG_EVENT_NAME = "soundbox:config-updated";

export const DEFAULT_MERCHANT_CONFIG: MerchantConfig = {
  ownerName: "",
  ownerEmail: "",
  ownerPhone: "",
  clabe: "",
  bankName: "",
  businessName: "",
  businessCategory: "",
  businessAddress: "",
  collaborators: ["Caja principal"],
  devices: [],
  securityPin: "",
  biometricsEnabled: false,
};

export function getDisplayBusinessName(config: MerchantConfig): string {
  const trimmed = config.businessName.trim();
  return trimmed.length > 0 ? trimmed : "Mi Negocio";
}

export function loadMerchantConfig(): MerchantConfig {
  if (typeof window === "undefined") {
    return DEFAULT_MERCHANT_CONFIG;
  }

  try {
    const raw = window.localStorage.getItem(MERCHANT_CONFIG_KEY);
    if (!raw) return DEFAULT_MERCHANT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<MerchantConfig>;
    const collaborators =
      Array.isArray(parsed.collaborators) && parsed.collaborators.length > 0
        ? parsed.collaborators.filter(
            (item): item is string =>
              typeof item === "string" && item.trim().length > 0
          )
        : DEFAULT_MERCHANT_CONFIG.collaborators;

    const devices = Array.isArray(parsed.devices)
      ? parsed.devices.filter(
          (d): d is MerchantDevice =>
            Boolean(d) &&
            typeof d.id === "string" &&
            typeof d.name === "string"
        )
      : [];

    return {
      ...DEFAULT_MERCHANT_CONFIG,
      ...parsed,
      collaborators:
        collaborators.length > 0
          ? collaborators
          : DEFAULT_MERCHANT_CONFIG.collaborators,
      devices,
    };
  } catch {
    return DEFAULT_MERCHANT_CONFIG;
  }
}

export function saveMerchantConfig(next: MerchantConfig): MerchantConfig {
  const normalized: MerchantConfig = {
    ...DEFAULT_MERCHANT_CONFIG,
    ...next,
    collaborators:
      next.collaborators.length > 0
        ? next.collaborators
        : DEFAULT_MERCHANT_CONFIG.collaborators,
  };

  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        MERCHANT_CONFIG_KEY,
        JSON.stringify(normalized)
      );
      window.dispatchEvent(new CustomEvent(CONFIG_EVENT_NAME));
    } catch {
      // Almacenamiento restringido en navegación privada
    }
  }

  return normalized;
}

export function resetMerchantConfig(): MerchantConfig {
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(MERCHANT_CONFIG_KEY);
      window.dispatchEvent(new CustomEvent(CONFIG_EVENT_NAME));
    } catch {
      // Ignorar si está bloqueado
    }
  }
  return DEFAULT_MERCHANT_CONFIG;
}

export function useMerchantConfig() {
  const [config, setConfig] = useState<MerchantConfig>(DEFAULT_MERCHANT_CONFIG);
  const [hydrated, setHydrated] = useState(false);

  const syncFromStorage = useCallback(() => {
    setConfig(loadMerchantConfig());
  }, []);

  useEffect(() => {
    syncFromStorage();
    setHydrated(true);

    const onUpdate = () => syncFromStorage();
    window.addEventListener(CONFIG_EVENT_NAME, onUpdate);
    window.addEventListener("storage", onUpdate);
    return () => {
      window.removeEventListener(CONFIG_EVENT_NAME, onUpdate);
      window.removeEventListener("storage", onUpdate);
    };
  }, [syncFromStorage]);

  const updateConfig = useCallback(
    (
      updater:
        | Partial<MerchantConfig>
        | ((prev: MerchantConfig) => MerchantConfig)
    ) => {
      const current = loadMerchantConfig();
      const next =
        typeof updater === "function"
          ? updater(current)
          : { ...current, ...updater };
      const saved = saveMerchantConfig(next);
      setConfig(saved);
      return saved;
    },
    []
  );

  return { config, hydrated, updateConfig };
}
