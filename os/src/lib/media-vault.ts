// StrideForge — Prompt 03 Unified IndexedDB Media Library, Storage Analytics & Privacy Metadata
// Backward-compatible with Prompt 01/02 clips while adding all 11 fitness media categories,
// shared activity/workout/exercise/clip IDs, sync offsets, favorites, archiving, and cache management.

import type { CameraAspectRatio, CameraRecordingModeId, CameraResolutionPreset } from "./camera-os";

export type VaultItemKind =
  | "activity-video"
  | "exercise-video"
  | "workout-video"
  | "trainer-demo"
  | "progress-photo"
  | "progress-video"
  | "exported-video"
  | "analysis-video"
  | "client-submission"
  | "trainer-feedback"
  | "audio-note";

export const VAULT_CATEGORY_LABELS: Record<VaultItemKind, string> = {
  "activity-video": "Activity Videos",
  "exercise-video": "Exercise Videos",
  "workout-video": "Workout Videos",
  "trainer-demo": "Trainer Demos",
  "progress-photo": "Progress Photos",
  "progress-video": "Progress Videos",
  "exported-video": "Exported Videos",
  "analysis-video": "Analysis Videos",
  "client-submission": "Client Submissions",
  "trainer-feedback": "Trainer Feedback",
  "audio-note": "Audio Notes",
};

export interface VaultMediaItem {
  id: string;
  kind: VaultItemKind;
  title: string;
  createdAt: string;
  mimeType: string;
  sizeBytes: number;
  durationSec?: number;
  ownerId?: string;
  exerciseId?: string;
  exerciseName?: string;
  activitySessionId?: string;
  workoutSessionId?: string;
  recordingSessionId?: string;
  recordingMode?: CameraRecordingModeId;
  clipIndex?: number;
  activityRelativeStartMs?: number;
  activityRelativeEndMs?: number;
  syncOffsetMs?: number;
  cameraAngle?: "front" | "side" | "rear" | "diagonal_45";
  resolution?: CameraResolutionPreset;
  fps?: number;
  aspectRatio?: CameraAspectRatio;
  hasAudio?: boolean;
  gpsStatsSummary?: string;
  favorite?: boolean;
  archived?: boolean;
  tags?: string[];
  uploadStatus?: "local_only" | "pending_wifi" | "synced";
  privateOnly: true;
  blob: Blob;
}

export interface VaultStorageStats {
  totalItems: number;
  totalBytes: number;
  byCategoryBytes: Partial<Record<VaultItemKind, number>>;
  byCategoryCount: Partial<Record<VaultItemKind, number>>;
  archivedCount: number;
  favoriteCount: number;
}

const DB_NAME = "strideforge-media-vault";
const STORE_NAME = "clips";
const DB_VERSION = 1;

const memoryFallback: VaultMediaItem[] = [];

function openVaultDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveVaultItem(item: VaultMediaItem): Promise<boolean> {
  const normalized: VaultMediaItem = {
    ...item,
    ownerId: item.ownerId ?? "local-athlete",
    uploadStatus: item.uploadStatus ?? "local_only",
    privateOnly: true,
  };
  const db = await openVaultDb();
  if (!db) {
    const idx = memoryFallback.findIndex((x) => x.id === normalized.id);
    if (idx >= 0) memoryFallback[idx] = normalized;
    else memoryFallback.unshift(normalized);
    return true;
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(normalized);
    tx.oncomplete = () => {
      db.close();
      resolve(true);
    };
    tx.onerror = () => {
      db.close();
      resolve(false);
    };
  });
}

export async function listVaultItems(): Promise<VaultMediaItem[]> {
  const db = await openVaultDb();
  if (!db) return [...memoryFallback];
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => {
      db.close();
      const rows = (req.result as VaultMediaItem[]) ?? [];
      rows.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      resolve(rows);
    };
    req.onerror = () => {
      db.close();
      resolve([]);
    };
  });
}

export async function updateVaultItemMetadata(
  id: string,
  patch: Partial<Omit<VaultMediaItem, "id" | "blob" | "privateOnly">>,
): Promise<boolean> {
  const items = await listVaultItems();
  const target = items.find((i) => i.id === id);
  if (!target) return false;
  return saveVaultItem({ ...target, ...patch, privateOnly: true });
}

export async function deleteVaultItem(id: string): Promise<boolean> {
  const db = await openVaultDb();
  if (!db) {
    const idx = memoryFallback.findIndex((i) => i.id === id);
    if (idx >= 0) memoryFallback.splice(idx, 1);
    return true;
  }
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve(true);
    };
    tx.onerror = () => {
      db.close();
      resolve(false);
    };
  });
}

export async function clearMediaVault(): Promise<void> {
  memoryFallback.length = 0;
  const db = await openVaultDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      resolve();
    };
  });
}

export function computeVaultStorageStats(items: VaultMediaItem[]): VaultStorageStats {
  const byCategoryBytes: Partial<Record<VaultItemKind, number>> = {};
  const byCategoryCount: Partial<Record<VaultItemKind, number>> = {};
  let totalBytes = 0;
  let archivedCount = 0;
  let favoriteCount = 0;

  for (const item of items) {
    totalBytes += item.sizeBytes;
    byCategoryBytes[item.kind] = (byCategoryBytes[item.kind] ?? 0) + item.sizeBytes;
    byCategoryCount[item.kind] = (byCategoryCount[item.kind] ?? 0) + 1;
    if (item.archived) archivedCount += 1;
    if (item.favorite) favoriteCount += 1;
  }

  return {
    totalItems: items.length,
    totalBytes,
    byCategoryBytes,
    byCategoryCount,
    archivedCount,
    favoriteCount,
  };
}
