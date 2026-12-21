import { TransaksiWartelsus } from '../types';

export interface OfflineQueueItem {
  id: string;
  payload: Omit<
    TransaksiWartelsus,
    'id' | 'status' | 'createdByUid' | 'createdAtIso'
  >;
  queuedAtIso: string;
}

const OFFLINE_QUEUE_KEY = 'wartelsus_offline_queue_v1';

export function readOfflineQueue(): OfflineQueueItem[] {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is OfflineQueueItem =>
        item &&
        typeof item.id === 'string' &&
        item.payload &&
        typeof item.payload.wbpId === 'string' &&
        typeof item.payload.tanggal === 'string'
    );
  } catch {
    return [];
  }
}

export function writeOfflineQueue(items: OfflineQueueItem[]): void {
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function enqueueOfflineTransaksi(
  id: string,
  payload: OfflineQueueItem['payload']
): OfflineQueueItem[] {
  const existing = readOfflineQueue();
  if (existing.some((item) => item.id === id)) {
    return existing;
  }
  const next: OfflineQueueItem[] = [
    ...existing,
    {
      id,
      payload,
      queuedAtIso: new Date().toISOString(),
    },
  ];
  writeOfflineQueue(next);
  return next;
}

export function removeOfflineQueueIds(idsToRemove: Set<string>): OfflineQueueItem[] {
  const existing = readOfflineQueue();
  const next = existing.filter((item) => !idsToRemove.has(item.id));
  writeOfflineQueue(next);
  return next;
}
