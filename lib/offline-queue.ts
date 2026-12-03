"use client";

import type { Charge, OfflineQueueItem } from "./types";

const DB_NAME = "soundbox-codi-offline";
const DB_VERSION = 1;
const STORE_NAME = "contingency_charges";

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB no disponible"));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "charge_id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Error abriendo IndexedDB"));
  });
}

export async function enqueueOfflineCharge(
  item: OfflineQueueItem
): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getOfflineCharges(): Promise<OfflineQueueItem[]> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return [];
  }
  const db = await openOfflineDb();
  const items = await new Promise<OfflineQueueItem[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as OfflineQueueItem[]) ?? []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return items.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export async function removeOfflineCharge(chargeId: string): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(chargeId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export interface ReconcileSyncResult {
  synced: number;
  paid: Charge[];
  unpaid: Charge[];
  remaining: number;
}

export async function syncOfflineChargesWithServer(): Promise<ReconcileSyncResult> {
  const queued = await getOfflineCharges();
  if (queued.length === 0) {
    return { synced: 0, paid: [], unpaid: [], remaining: 0 };
  }

  const res = await fetch("/api/v1/reconcile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: queued,
    }),
  });

  if (!res.ok) {
    throw new Error(`Error reconciliando (${res.status})`);
  }

  const data = (await res.json()) as {
    reconciled: Charge[];
  };

  const paid: Charge[] = [];
  const unpaid: Charge[] = [];

  for (const ch of data.reconciled) {
    if (ch.status === "PAID") {
      paid.push(ch);
      await removeOfflineCharge(ch.charge_id);
    } else if (ch.status === "EXPIRED" || ch.status === "FAILED") {
      unpaid.push(ch);
      await removeOfflineCharge(ch.charge_id);
    }
  }

  const remainingList = await getOfflineCharges();

  return {
    synced: paid.length + unpaid.length,
    paid,
    unpaid,
    remaining: remainingList.length,
  };
}
