import {
  collection,
  deleteDoc,
  doc,
  DocumentData,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  QueryConstraint,
  QueryDocumentSnapshot,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BLOK_LIST,
  INITIAL_WBP_DATA,
  PETUGAS_LIST,
} from '../data/mockData';
import { LEGACY_BLOK_RENAME_MAP } from '../utils/formatters';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  AuditActionType,
  AuditLogRecord,
  HubunganType,
  NomorTeleponRecord,
  PengaturanRecord,
  TransaksiWartelsus,
  WbpRecord,
} from '../types';

function requireUid(): string {
  return auth.currentUser?.uid || 'operator-wartelsus';
}

function clamp(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export function generateUniqueWbpId(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()
      : Math.random().toString(36).slice(2, 8).toUpperCase();
  return `WBP-${yy}${mm}${dd}-${rand}`;
}

export function generateUniqueNomorId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`.toUpperCase();
  return `TEL-${rand}`;
}

export function normalizePhoneNumber(raw: string): string {
  const stripped = raw.replace(/[\s\-().]/g, '').trim();
  if (stripped.startsWith('+62')) {
    return `0${stripped.slice(3)}`;
  }
  if (stripped.startsWith('62') && stripped.length >= 10) {
    return `0${stripped.slice(2)}`;
  }
  return stripped;
}

export interface InitialPhoneInput {
  nomorTelepon: string;
  namaPenerima: string;
  hubungan: HubunganType;
}

// --- WBP CRUD (Supports 1-to-Many Nomor Telepon, NEVER deletes historical transaksi) ---
export async function createWbpWithPhonesDoc(
  payload: Omit<WbpRecord, 'id' | 'createdByUid'>,
  initialPhones: InitialPhoneInput[],
  explicitWbpId?: string
): Promise<string> {
  const uid = requireUid();
  const wbpId = explicitWbpId || generateUniqueWbpId();
  const seenPhones = new Set<string>();
  const validPhones = initialPhones.filter((p) => {
    const norm = normalizePhoneNumber(p.nomorTelepon);
    if (norm.length < 6 || p.namaPenerima.trim().length < 2) return false;
    if (seenPhones.has(norm)) return false;
    seenPhones.add(norm);
    return true;
  });
  const primaryPhone = validPhones[0];

  const cleanNoReg = clamp(payload.noRegistrasi || wbpId, 40) || wbpId;
  const cleanKamar = clamp(payload.kamar || '-', 20) || '-';

  const cleanWbp = {
    id: wbpId,
    noRegistrasi: cleanNoReg,
    nama: clamp(payload.nama, 100),
    blok: payload.blok,
    kamar: cleanKamar,
    teleponTujuan: clamp(
      primaryPhone?.nomorTelepon ?? payload.teleponTujuan ?? '',
      25
    ),
    namaPenerima: clamp(
      primaryPhone?.namaPenerima ?? payload.namaPenerima ?? '',
      100
    ),
    hubungan: clamp(primaryPhone?.hubungan ?? payload.hubungan ?? 'Ibu', 40) || 'Ibu',
    status: payload.status,
    createdByUid: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'wbp', wbpId), cleanWbp);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `wbp/${wbpId}`);
  }

  if (validPhones.length > 0) {
    try {
      const batch = writeBatch(db);
      for (const phone of validPhones) {
        const nomorId = generateUniqueNomorId();
        batch.set(doc(db, 'nomor_telepon', nomorId), {
          id: nomorId,
          wbpId,
          noRegistrasiWbp: cleanNoReg,
          namaWbp: cleanWbp.nama,
          nomorTelepon: clamp(phone.nomorTelepon, 25),
          namaPenerima: clamp(phone.namaPenerima, 100),
          hubungan: clamp(phone.hubungan, 40) || 'Keluarga',
          aktif: cleanWbp.status === 'Aktif',
          createdByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'nomor_telepon (batch)');
    }
  }

  return wbpId;
}

export async function updateWbpDoc(record: WbpRecord): Promise<void> {
  requireUid();
  const path = `wbp/${record.id}`;
  try {
    await updateDoc(doc(db, 'wbp', record.id), {
      noRegistrasi: clamp(record.noRegistrasi || record.id, 40) || record.id,
      nama: clamp(record.nama, 100),
      blok: record.blok,
      kamar: clamp(record.kamar || '-', 20) || '-',
      teleponTujuan: clamp(record.teleponTujuan || '', 25),
      namaPenerima: clamp(record.namaPenerima || '', 100),
      hubungan: clamp(record.hubungan || 'Keluarga', 40) || 'Keluarga',
      status: record.status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Deactivate/Reactivate WBP without ever touching historical transactions
export async function toggleWbpStatusDoc(
  wbp: WbpRecord,
  nextStatus: 'Aktif' | 'Nonaktif'
): Promise<void> {
  requireUid();
  const path = `wbp/${wbp.id}`;
  try {
    await updateDoc(doc(db, 'wbp', wbp.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Mark one or more WBP QR cards as printed (persisted across all devices)
export async function markWbpQrPrintedBatchDocs(
  wbpRecords: WbpRecord[]
): Promise<string> {
  requireUid();
  const printedAtIso = new Date().toISOString();
  if (wbpRecords.length === 0) return printedAtIso;

  const MAX_OPS = 400;
  try {
    for (let i = 0; i < wbpRecords.length; i += MAX_OPS) {
      const slice = wbpRecords.slice(i, i + MAX_OPS);
      const batch = writeBatch(db);
      for (const wbp of slice) {
        const nextCount = Math.min(99999, Math.max(0, (wbp.qrPrintCount ?? 0) + 1));
        batch.update(doc(db, 'wbp', wbp.id), {
          qrPrintedAtIso: printedAtIso,
          qrPrintCount: nextCount,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
    return printedAtIso;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'wbp (mark qr printed)');
  }
}

export async function resetWbpQrPrintedBatchDocs(
  wbpIds: string[]
): Promise<void> {
  requireUid();
  if (wbpIds.length === 0) return;
  const MAX_OPS = 400;
  try {
    for (let i = 0; i < wbpIds.length; i += MAX_OPS) {
      const slice = wbpIds.slice(i, i + MAX_OPS);
      const batch = writeBatch(db);
      for (const id of slice) {
        batch.update(doc(db, 'wbp', id), {
          qrPrintedAtIso: '',
          qrPrintCount: 0,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'wbp (reset qr printed)');
  }
}

// --- NOMOR TELEPON CRUD ---
export async function createNomorTeleponDoc(
  payload: Omit<NomorTeleponRecord, 'id' | 'createdByUid'>,
  explicitId?: string
): Promise<string> {
  const uid = requireUid();
  const nomorId = explicitId || generateUniqueNomorId();
  const path = `nomor_telepon/${nomorId}`;
  try {
    await setDoc(doc(db, 'nomor_telepon', nomorId), {
      id: nomorId,
      wbpId: payload.wbpId,
      noRegistrasiWbp: clamp(payload.noRegistrasiWbp || payload.wbpId, 40),
      namaWbp: clamp(payload.namaWbp, 100),
      nomorTelepon: clamp(payload.nomorTelepon, 25),
      namaPenerima: clamp(payload.namaPenerima, 100),
      hubungan: clamp(payload.hubungan, 40) || 'Keluarga',
      aktif: Boolean(payload.aktif),
      createdByUid: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return nomorId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateNomorTeleponDoc(
  record: NomorTeleponRecord
): Promise<void> {
  requireUid();
  const path = `nomor_telepon/${record.id}`;
  try {
    await updateDoc(doc(db, 'nomor_telepon', record.id), {
      noRegistrasiWbp: clamp(record.noRegistrasiWbp || record.wbpId, 40),
      namaWbp: clamp(record.namaWbp, 100),
      nomorTelepon: clamp(record.nomorTelepon, 25),
      namaPenerima: clamp(record.namaPenerima, 100),
      hubungan: clamp(record.hubungan, 40) || 'Keluarga',
      aktif: Boolean(record.aktif),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function mapWbpDoc(id: string, data: DocumentData): WbpRecord {
  const rawCount = Number(data.qrPrintCount);
  return {
    id,
    noRegistrasi: String(data.noRegistrasi || ''),
    nama: String(data.nama || ''),
    blok: data.blok,
    kamar: String(data.kamar || ''),
    teleponTujuan: String(data.teleponTujuan || ''),
    namaPenerima: String(data.namaPenerima || ''),
    hubungan: String(data.hubungan || ''),
    status: data.status,
    createdByUid: data.createdByUid,
    qrPrintedAtIso:
      typeof data.qrPrintedAtIso === 'string' && data.qrPrintedAtIso
        ? data.qrPrintedAtIso
        : undefined,
    qrPrintCount:
      Number.isFinite(rawCount) && rawCount >= 0 ? Math.floor(rawCount) : 0,
  };
}

function mapNomorDoc(id: string, data: DocumentData): NomorTeleponRecord {
  return {
    id,
    wbpId: String(data.wbpId || ''),
    noRegistrasiWbp: String(data.noRegistrasiWbp || ''),
    namaWbp: String(data.namaWbp || ''),
    nomorTelepon: String(data.nomorTelepon || ''),
    namaPenerima: String(data.namaPenerima || ''),
    hubungan: String(data.hubungan || ''),
    aktif: Boolean(data.aktif),
    createdByUid: data.createdByUid,
  };
}

export function extractWbpIdFromQrPayload(rawValue: string): string {
  const trimmed = rawValue.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { id?: unknown };
      if (parsed && typeof parsed.id === 'string') {
        return parsed.id.trim();
      }
    } catch {
      // Fall through to plain ID
    }
  }
  return trimmed;
}

export interface WbpQrLookupResult {
  wbp: WbpRecord;
  allPhones: NomorTeleponRecord[];
  activePhones: NomorTeleponRecord[];
  totalRegisteredPhones: number;
}

export async function lookupWbpInFirestoreById(
  qrOrIdInput: string
): Promise<WbpQrLookupResult | null> {
  requireUid();
  const candidate = extractWbpIdFromQrPayload(qrOrIdInput);
  if (!candidate) return null;

  let wbp: WbpRecord | null = null;
  let prefetchedPhones: NomorTeleponRecord[] | null = null;
  const validDocId = /^[a-zA-Z0-9_-]{1,64}$/.test(candidate);

  if (validDocId) {
    try {
      const [snap, phonesSnap] = await Promise.all([
        getDoc(doc(db, 'wbp', candidate)),
        getDocs(
          query(
            collection(db, 'nomor_telepon'),
            where('wbpId', '==', candidate)
          )
        ),
      ]);
      if (snap.exists()) {
        wbp = mapWbpDoc(snap.id, snap.data());
        prefetchedPhones = phonesSnap.docs.map((d) =>
          mapNomorDoc(d.id, d.data())
        );
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `wbp/${candidate}`);
    }
  }

  // Fallback exact match on noRegistrasi if manual input used registration number
  if (!wbp) {
    try {
      const regSnap = await getDocs(
        query(collection(db, 'wbp'), where('noRegistrasi', '==', candidate), limit(1))
      );
      if (!regSnap.empty) {
        const first = regSnap.docs[0];
        wbp = mapWbpDoc(first.id, first.data());
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'wbp');
    }
  }

  if (!wbp) return null;

  if (prefetchedPhones !== null) {
    const activePhones = prefetchedPhones.filter((p) => p.aktif);
    return {
      wbp,
      allPhones: prefetchedPhones,
      activePhones,
      totalRegisteredPhones: prefetchedPhones.length,
    };
  }

  try {
    const phonesSnap = await getDocs(
      query(collection(db, 'nomor_telepon'), where('wbpId', '==', wbp.id))
    );
    const allPhones = phonesSnap.docs.map((d) => mapNomorDoc(d.id, d.data()));
    const activePhones = allPhones.filter((p) => p.aktif);
    return {
      wbp,
      allPhones,
      activePhones,
      totalRegisteredPhones: allPhones.length,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'nomor_telepon');
  }
}

export async function searchWbpInFirestore(keyword: string): Promise<WbpRecord[]> {
  requireUid();
  const q = extractWbpIdFromQrPayload(keyword);
  const qLower = q.toLowerCase();
  const results: WbpRecord[] = [];
  const seenIds = new Set<string>();

  if (/^[a-zA-Z0-9_-]{1,64}$/.test(q)) {
    try {
      const exactSnap = await getDoc(doc(db, 'wbp', q));
      if (exactSnap.exists()) {
        const mapped = mapWbpDoc(exactSnap.id, exactSnap.data());
        results.push(mapped);
        seenIds.add(mapped.id);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `wbp/${q}`);
    }
  }

  try {
    const listSnap = await getDocs(query(collection(db, 'wbp'), limit(150)));
    for (const d of listSnap.docs) {
      if (seenIds.has(d.id)) continue;
      const item = mapWbpDoc(d.id, d.data());
      if (
        !qLower ||
        item.id.toLowerCase().includes(qLower) ||
        item.noRegistrasi.toLowerCase().includes(qLower) ||
        item.nama.toLowerCase().includes(qLower) ||
        `blok ${item.blok.toLowerCase()}`.includes(qLower)
      ) {
        results.push(item);
        seenIds.add(item.id);
      }
    }
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'wbp');
  }
}

// --- TRANSAKSI CRUD ---
export async function createTransaksiDoc(
  payload: Omit<TransaksiWartelsus, 'id' | 'status' | 'createdByUid' | 'createdAtIso'>,
  transaksiId: string
): Promise<TransaksiWartelsus> {
  const uid = requireUid();
  const path = `transaksi/${transaksiId}`;
  const cleanKeterangan = clamp(payload.keterangan, 250);
  const docBody = {
    id: transaksiId,
    tanggal: clamp(payload.tanggal, 10),
    wbpId: payload.wbpId,
    noRegistrasi: clamp(payload.noRegistrasi || payload.wbpId, 40),
    namaWbp: clamp(payload.namaWbp, 100),
    blok: payload.blok,
    kamar: clamp(payload.kamar || '-', 20) || '-',
    nomorTeleponId: payload.nomorTeleponId,
    nomorTujuan: clamp(payload.nomorTujuan, 25),
    namaPenerima: clamp(payload.namaPenerima, 100),
    hubungan: clamp(payload.hubungan, 40),
    petugas: clamp(payload.petugas, 80),
    keterangan: cleanKeterangan,
    status: 'Tercatat' as const,
    createdByUid: uid,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'transaksi', transaksiId), docBody);
    return {
      ...payload,
      keterangan: cleanKeterangan,
      id: transaksiId,
      status: 'Tercatat',
      createdByUid: uid,
      createdAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteTransaksiDoc(transaksiId: string): Promise<void> {
  requireUid();
  try {
    await deleteDoc(doc(db, 'transaksi', transaksiId));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      `transaksi/${transaksiId}`
    );
  }
}

function mapTransaksiDoc(id: string, data: DocumentData): TransaksiWartelsus {
  const createdAtIso =
    data.createdAt && typeof data.createdAt.toDate === 'function'
      ? data.createdAt.toDate().toISOString()
      : undefined;
  return {
    id,
    tanggal: String(data.tanggal || ''),
    wbpId: String(data.wbpId || ''),
    noRegistrasi: String(data.noRegistrasi || ''),
    namaWbp: String(data.namaWbp || ''),
    blok: data.blok,
    kamar: String(data.kamar || ''),
    nomorTeleponId: String(data.nomorTeleponId || ''),
    nomorTujuan: String(data.nomorTujuan || ''),
    namaPenerima: String(data.namaPenerima || ''),
    hubungan: String(data.hubungan || ''),
    petugas: String(data.petugas || ''),
    keterangan: String(data.keterangan || ''),
    status: 'Tercatat',
    createdByUid: data.createdByUid,
    createdAtIso,
  };
}

function sortTransaksiDesc(rows: TransaksiWartelsus[]): TransaksiWartelsus[] {
  return [...rows].sort((a, b) => {
    const dateCmp = b.tanggal.localeCompare(a.tanggal);
    if (dateCmp !== 0) return dateCmp;
    const timeA = a.createdAtIso || a.tanggal;
    const timeB = b.createdAtIso || b.tanggal;
    if (timeB !== timeA) return timeB.localeCompare(timeA);
    return b.id.localeCompare(a.id);
  });
}

export interface TransaksiPageResult {
  rows: TransaksiWartelsus[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export interface FetchTransaksiPageParams {
  pageSize?: number;
  startDate?: string;
  endDate?: string;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
}

export async function fetchTransaksiPage({
  pageSize = 50,
  startDate,
  endDate,
  cursor = null,
}: FetchTransaksiPageParams = {}): Promise<TransaksiPageResult> {
  requireUid();
  if (startDate && endDate && startDate > endDate) {
    return { rows: [], lastDoc: null, hasMore: false };
  }

  const safePageSize = Math.min(250, Math.max(10, Math.round(pageSize)));
  const constraints: QueryConstraint[] = [];
  if (startDate) {
    constraints.push(where('tanggal', '>=', startDate));
  }
  if (endDate) {
    constraints.push(where('tanggal', '<=', endDate));
  }
  constraints.push(orderBy('tanggal', 'desc'));
  if (cursor) {
    constraints.push(startAfter(cursor));
  }
  // Request one extra document to accurately determine whether more pages exist
  constraints.push(limit(safePageSize + 1));

  try {
    const snap = await getDocs(query(collection(db, 'transaksi'), ...constraints));
    const hasMore = snap.docs.length > safePageSize;
    const pageDocs = hasMore ? snap.docs.slice(0, safePageSize) : snap.docs;
    const lastDoc =
      pageDocs.length > 0 ? pageDocs[pageDocs.length - 1] : null;
    const rows = sortTransaksiDesc(
      pageDocs.map((d) => mapTransaksiDoc(d.id, d.data()))
    );
    return { rows, lastDoc, hasMore };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'transaksi');
  }
}

export async function countTransaksiByFilter(
  startDate?: string,
  endDate?: string
): Promise<number | null> {
  requireUid();
  if (startDate && endDate && startDate > endDate) {
    return 0;
  }
  const constraints: QueryConstraint[] = [];
  if (startDate) {
    constraints.push(where('tanggal', '>=', startDate));
  }
  if (endDate) {
    constraints.push(where('tanggal', '<=', endDate));
  }
  try {
    const agg = await getCountFromServer(
      query(collection(db, 'transaksi'), ...constraints)
    );
    return agg.data().count;
  } catch {
    // Gracefully hide server total count if aggregation is unsupported/denied
    return null;
  }
}

export async function fetchTransaksiByDateRange(
  startDate?: string,
  endDate?: string,
  maxDocs = 2500
): Promise<TransaksiWartelsus[]> {
  requireUid();
  if (startDate && endDate && startDate > endDate) {
    return [];
  }

  const allRows: TransaksiWartelsus[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
  const batchSize = 500;

  try {
    while (allRows.length < maxDocs) {
      const constraints: QueryConstraint[] = [];
      if (startDate) {
        constraints.push(where('tanggal', '>=', startDate));
      }
      if (endDate) {
        constraints.push(where('tanggal', '<=', endDate));
      }
      constraints.push(orderBy('tanggal', 'desc'));
      if (cursor) {
        constraints.push(startAfter(cursor));
      }
      const remaining = maxDocs - allRows.length;
      constraints.push(limit(Math.min(batchSize, remaining)));

      const snap = await getDocs(query(collection(db, 'transaksi'), ...constraints));
      if (snap.empty) break;

      for (const d of snap.docs) {
        allRows.push(mapTransaksiDoc(d.id, d.data()));
      }

      if (snap.docs.length < Math.min(batchSize, remaining)) {
        break;
      }
      cursor = snap.docs[snap.docs.length - 1];
    }

    return sortTransaksiDesc(allRows);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'transaksi');
  }
}

// --- PENGATURAN ---
export async function savePengaturanDoc(
  payload: Omit<PengaturanRecord, 'updatedByUid'>
): Promise<void> {
  const uid = requireUid();
  const cleanPetugas = payload.daftarPetugas
    .map((p) => clamp(p, 80))
    .filter((p) => p.length >= 2)
    .slice(0, 20);

  const cleanBlok = Array.isArray(payload.daftarBlok)
    ? Array.from(
        new Set(
          payload.daftarBlok
            .map((b) => clamp(String(b || ''), 24))
            .filter((b) => b.length >= 1)
        )
      ).slice(0, 20)
    : [];

  const pinEnabled = Boolean(
    payload.actionPinEnabled && payload.actionPinHash && payload.actionPinSalt
  );

  const path = 'pengaturan/umum';
  try {
    await setDoc(doc(db, 'pengaturan', 'umum'), {
      namaInstansi: clamp(payload.namaInstansi, 120),
      kodeLapas: clamp(payload.kodeLapas, 30),
      daftarPetugas: cleanPetugas.length > 0 ? cleanPetugas : [PETUGAS_LIST[0]],
      daftarBlok: cleanBlok.length > 0 ? cleanBlok : BLOK_LIST,
      adminEmail: clamp(payload.adminEmail, 120),
      actionPinEnabled: pinEnabled,
      actionPinHash: pinEnabled ? String(payload.actionPinHash) : '',
      actionPinSalt: pinEnabled ? String(payload.actionPinSalt) : '',
      instansiInduk: clamp(payload.instansiInduk || '', 140),
      alamatInstansi: clamp(payload.alamatInstansi || '', 180),
      kotaInstansi: clamp(payload.kotaInstansi || '', 60),
      kontakInstansi: clamp(payload.kontakInstansi || '', 100),
      nomorDokumenPrefix: clamp(payload.nomorDokumenPrefix || 'WLS', 20),
      jabatanPejabat: clamp(payload.jabatanPejabat || '', 100),
      namaPejabat: clamp(payload.namaPejabat || '', 100),
      nipPejabat: clamp(payload.nipPejabat || '', 40),
      jabatanPetugasLabel: clamp(payload.jabatanPetugasLabel || '', 80),
      nipPetugas: clamp(payload.nipPetugas || '', 40),
      updatedByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- AUDIT LOGS (Append-only immutable trail) ---
export interface CreateAuditLogInput {
  action: AuditActionType;
  targetType: AuditLogRecord['targetType'];
  targetId: string;
  targetLabel: string;
  reason: string;
  petugas: string;
  metadata?: string;
}

export async function createAuditLogDoc(
  input: CreateAuditLogInput
): Promise<AuditLogRecord> {
  const uid = requireUid();
  const suffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()
      : Math.random().toString(36).slice(2, 10).toUpperCase();
  const logId = `AUD-${Date.now().toString(36).toUpperCase()}-${suffix}`.slice(
    0,
    64
  );

  const cleanReason = clamp(input.reason, 250) || 'Tidak disebutkan';
  const cleanPetugas = clamp(input.petugas, 80) || 'Petugas Wartelsus';
  const cleanTargetId = clamp(input.targetId, 80) || '-';
  const cleanTargetLabel = clamp(input.targetLabel, 160) || cleanTargetId;
  const cleanMetadata = clamp(input.metadata || '', 300);

  const path = `audit_logs/${logId}`;
  try {
    await setDoc(doc(db, 'audit_logs', logId), {
      id: logId,
      action: input.action,
      targetType: input.targetType,
      targetId: cleanTargetId,
      targetLabel: cleanTargetLabel,
      reason: cleanReason,
      petugas: cleanPetugas,
      metadata: cleanMetadata,
      createdByUid: uid,
      createdAt: serverTimestamp(),
    });
    return {
      id: logId,
      action: input.action,
      targetType: input.targetType,
      targetId: cleanTargetId,
      targetLabel: cleanTargetLabel,
      reason: cleanReason,
      petugas: cleanPetugas,
      metadata: cleanMetadata,
      createdByUid: uid,
      createdAtIso: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export interface AuditLogPageResult {
  rows: AuditLogRecord[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function fetchAuditLogsPage(
  pageSize = 50,
  cursor: QueryDocumentSnapshot<DocumentData> | null = null
): Promise<AuditLogPageResult> {
  requireUid();
  const safeSize = Math.min(200, Math.max(10, Math.round(pageSize)));
  const constraints: QueryConstraint[] = [orderBy('createdAt', 'desc')];
  if (cursor) {
    constraints.push(startAfter(cursor));
  }
  constraints.push(limit(safeSize + 1));

  try {
    const snap = await getDocs(
      query(collection(db, 'audit_logs'), ...constraints)
    );
    const hasMore = snap.docs.length > safeSize;
    const docs = hasMore ? snap.docs.slice(0, safeSize) : snap.docs;
    const lastDoc = docs.length > 0 ? docs[docs.length - 1] : null;
    const rows: AuditLogRecord[] = docs.map((d) => {
      const data = d.data();
      const createdAtIso =
        data.createdAt && typeof data.createdAt.toDate === 'function'
          ? data.createdAt.toDate().toISOString()
          : undefined;
      return {
        id: d.id,
        action: data.action,
        targetType: data.targetType,
        targetId: String(data.targetId || ''),
        targetLabel: String(data.targetLabel || ''),
        reason: String(data.reason || ''),
        petugas: String(data.petugas || ''),
        metadata: String(data.metadata || ''),
        createdByUid: data.createdByUid,
        createdAtIso,
      };
    });
    return { rows, lastDoc, hasMore };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'audit_logs');
  }
}

// --- BULK CSV IMPORT (Chunked writeBatch) ---
export interface BulkImportWbpEntry {
  wbpId: string;
  noRegistrasi: string;
  nama: string;
  blok: string;
  kamar: string;
  status: 'Aktif' | 'Nonaktif';
  phones: InitialPhoneInput[];
}

export async function importWbpBatchDocs(
  entries: BulkImportWbpEntry[],
  petugas: string,
  onProgress?: (done: number, total: number) => void
): Promise<{ importedWbp: number; importedPhones: number }> {
  const uid = requireUid();
  if (entries.length === 0) {
    return { importedWbp: 0, importedPhones: 0 };
  }

  let importedWbp = 0;
  let importedPhones = 0;

  // Build flat operations: WBP docs first so rules `exists(wbp)` pass cleanly
  const wbpChunks: BulkImportWbpEntry[][] = [];
  const MAX_OPS = 380;
  for (let i = 0; i < entries.length; i += MAX_OPS) {
    wbpChunks.push(entries.slice(i, i + MAX_OPS));
  }

  try {
    for (const chunk of wbpChunks) {
      const batch = writeBatch(db);
      for (const entry of chunk) {
        const primary = entry.phones[0];
        const cleanNoReg = clamp(entry.noRegistrasi || entry.wbpId, 40) || entry.wbpId;
        batch.set(doc(db, 'wbp', entry.wbpId), {
          id: entry.wbpId,
          noRegistrasi: cleanNoReg,
          nama: clamp(entry.nama, 100),
          blok: clamp(entry.blok, 24) || 'Anggrek',
          kamar: clamp(entry.kamar || '-', 20) || '-',
          teleponTujuan: clamp(primary?.nomorTelepon || '', 25),
          namaPenerima: clamp(primary?.namaPenerima || '', 100),
          hubungan: clamp(primary?.hubungan || 'Keluarga', 40) || 'Keluarga',
          status: entry.status,
          createdByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      importedWbp += chunk.length;
      onProgress?.(importedWbp, entries.length);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'wbp (batch import)');
  }

  // Commit phone documents after parent WBP documents exist
  const phoneOps: Array<{ entry: BulkImportWbpEntry; phone: InitialPhoneInput }> = [];
  for (const entry of entries) {
    for (const phone of entry.phones) {
      phoneOps.push({ entry, phone });
    }
  }

  try {
    for (let i = 0; i < phoneOps.length; i += MAX_OPS) {
      const slice = phoneOps.slice(i, i + MAX_OPS);
      const batch = writeBatch(db);
      for (const { entry, phone } of slice) {
        const nomorId = generateUniqueNomorId();
        const cleanNoReg = clamp(entry.noRegistrasi || entry.wbpId, 40) || entry.wbpId;
        batch.set(doc(db, 'nomor_telepon', nomorId), {
          id: nomorId,
          wbpId: entry.wbpId,
          noRegistrasiWbp: cleanNoReg,
          namaWbp: clamp(entry.nama, 100),
          nomorTelepon: clamp(phone.nomorTelepon, 25),
          namaPenerima: clamp(phone.namaPenerima, 100),
          hubungan: clamp(phone.hubungan || 'Keluarga', 40) || 'Keluarga',
          aktif: entry.status === 'Aktif',
          createdByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      importedPhones += slice.length;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'nomor_telepon (batch import)');
  }

  // Record audit log for bulk import
  await createAuditLogDoc({
    action: 'IMPORT_WBP',
    targetType: 'batch',
    targetId: `IMPORT-${entries.length}`,
    targetLabel: `Import CSV (${importedWbp} WBP, ${importedPhones} nomor)`,
    reason: 'Import massal data WBP & nomor telepon melalui CSV',
    petugas,
    metadata: `${importedWbp} WBP baru dan ${importedPhones} nomor telepon ditambahkan.`,
  });

  return { importedWbp, importedPhones };
}

// --- INITIAL DATA SEEDING (20 WBP Aktif + 5 WBP Nonaktif) ---
export interface ResetAndSeedSummary {
  deletedTransaksi: number;
  seededWbp: number;
  seededAktif: number;
  seededNonaktif: number;
  seededPhones: number;
  extraOldWbp: number;
}

export async function seedInitialFirestoreData(): Promise<
  Omit<ResetAndSeedSummary, 'deletedTransaksi'>
> {
  const uid = requireUid();
  const email = auth.currentUser?.email || 'petugas@wartelsus.local';

  const dummyWbp = INITIAL_WBP_DATA;
  const dummyIds = new Set(dummyWbp.map((w) => w.id));

  // Fetch existing doc IDs so updates preserve immutable createdAt / createdByUid
  let existingWbpIds = new Set<string>();
  let existingPhoneIds = new Set<string>();
  let extraOldWbp = 0;

  try {
    const wbpSnap = await getDocs(collection(db, 'wbp'));
    existingWbpIds = new Set(wbpSnap.docs.map((d) => d.id));
    extraOldWbp = wbpSnap.docs.filter((d) => !dummyIds.has(d.id)).length;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'wbp (seed check)');
  }

  try {
    const phoneSnap = await getDocs(collection(db, 'nomor_telepon'));
    existingPhoneIds = new Set(phoneSnap.docs.map((d) => d.id));
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.LIST,
      'nomor_telepon (seed check)'
    );
  }

  // Upsert all 25 dummy WBP docs
  try {
    const wbpBatch = writeBatch(db);
    for (const w of dummyWbp) {
      const ref = doc(db, 'wbp', w.id);
      if (existingWbpIds.has(w.id)) {
        wbpBatch.update(ref, {
          noRegistrasi: w.noRegistrasi,
          nama: w.nama,
          blok: w.blok,
          kamar: w.kamar,
          teleponTujuan: w.teleponTujuan,
          namaPenerima: w.namaPenerima,
          hubungan: w.hubungan,
          status: w.status,
          qrPrintedAtIso: '',
          qrPrintCount: 0,
          updatedAt: serverTimestamp(),
        });
      } else {
        wbpBatch.set(ref, {
          ...w,
          qrPrintedAtIso: '',
          qrPrintCount: 0,
          createdByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await wbpBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'wbp (batch seed)');
  }

  // Upsert phone docs for all 25 WBP (+ extra sample phones for WBP-001 and WBP-002)
  const phonePayloads: Array<{
    id: string;
    wbpId: string;
    noRegistrasiWbp: string;
    namaWbp: string;
    nomorTelepon: string;
    namaPenerima: string;
    hubungan: string;
    aktif: boolean;
  }> = dummyWbp.map((w) => ({
    id: `TEL-${w.id}`,
    wbpId: w.id,
    noRegistrasiWbp: w.noRegistrasi,
    namaWbp: w.nama,
    nomorTelepon: w.teleponTujuan,
    namaPenerima: w.namaPenerima,
    hubungan: w.hubungan,
    aktif: w.status === 'Aktif',
  }));

  const wbp1 = dummyWbp[0];
  if (wbp1) {
    phonePayloads.push(
      {
        id: 'TEL-WBP-001-2',
        wbpId: wbp1.id,
        noRegistrasiWbp: wbp1.noRegistrasi,
        namaWbp: wbp1.nama,
        nomorTelepon: '0813-9988-1122',
        namaPenerima: 'H. Mansyur Hidayat',
        hubungan: 'Bapak',
        aktif: true,
      },
      {
        id: 'TEL-WBP-001-3',
        wbpId: wbp1.id,
        noRegistrasiWbp: wbp1.noRegistrasi,
        namaWbp: wbp1.nama,
        nomorTelepon: '0856-1122-3344',
        namaPenerima: 'Rudi Hidayat (Nomor Lama)',
        hubungan: 'Saudara',
        aktif: false,
      }
    );
  }

  const wbp2 = dummyWbp[1];
  if (wbp2) {
    phonePayloads.push({
      id: 'TEL-WBP-002-2',
      wbpId: wbp2.id,
      noRegistrasiWbp: wbp2.noRegistrasi,
      namaWbp: wbp2.nama,
      nomorTelepon: '0812-7700-4545',
      namaPenerima: 'Adv. Hendri Wijaya, SH',
      hubungan: 'Wali',
      aktif: true,
    });
  }

  try {
    const nomorBatch = writeBatch(db);
    for (const p of phonePayloads) {
      const ref = doc(db, 'nomor_telepon', p.id);
      if (existingPhoneIds.has(p.id)) {
        nomorBatch.update(ref, {
          noRegistrasiWbp: p.noRegistrasiWbp,
          namaWbp: p.namaWbp,
          nomorTelepon: p.nomorTelepon,
          namaPenerima: p.namaPenerima,
          hubungan: p.hubungan,
          aktif: p.aktif,
          updatedAt: serverTimestamp(),
        });
      } else {
        nomorBatch.set(ref, {
          ...p,
          createdByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await nomorBatch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      'nomor_telepon (batch seed)'
    );
  }

  // Update pengaturan/umum daftarBlok while preserving existing settings (PIN, kop surat, etc.)
  try {
    const settingRef = doc(db, 'pengaturan', 'umum');
    const settingSnap = await getDoc(settingRef);
    if (settingSnap.exists()) {
      await updateDoc(settingRef, {
        daftarBlok: BLOK_LIST,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(settingRef, {
        namaInstansi: 'Lembaga Pemasyarakatan Kelas IIA',
        kodeLapas: 'LAPAS-IIA-01',
        daftarPetugas: PETUGAS_LIST,
        daftarBlok: BLOK_LIST,
        adminEmail: email,
        updatedByUid: uid,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      'pengaturan/umum (seed blok)'
    );
  }

  const seededAktif = dummyWbp.filter((w) => w.status === 'Aktif').length;
  const seededNonaktif = dummyWbp.filter((w) => w.status === 'Nonaktif').length;

  return {
    seededWbp: dummyWbp.length,
    seededAktif,
    seededNonaktif,
    seededPhones: phonePayloads.length,
    extraOldWbp,
  };
}

export async function resetAllTransaksiAndSeedDummy(): Promise<ResetAndSeedSummary> {
  let deletedTransaksi = 0;

  // Delete all existing transaction documents in safe batches
  try {
    while (true) {
      const snap = await getDocs(
        query(collection(db, 'transaksi'), limit(380))
      );
      if (snap.empty) break;
      const batch = writeBatch(db);
      for (const d of snap.docs) {
        batch.delete(d.ref);
      }
      await batch.commit();
      deletedTransaksi += snap.size;
      if (snap.size < 380) break;
    }
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.DELETE,
      'transaksi (reset batch)'
    );
  }

  const seeded = await seedInitialFirestoreData();
  return {
    deletedTransaksi,
    ...seeded,
  };
}

export async function migrateLegacyBlokWbpDocs(
  wbpRecords: WbpRecord[]
): Promise<number> {
  const targets = wbpRecords.filter((w) =>
    Object.prototype.hasOwnProperty.call(LEGACY_BLOK_RENAME_MAP, w.blok.trim())
  );
  if (targets.length === 0) return 0;

  const MAX_OPS = 380;
  let updated = 0;

  try {
    for (let i = 0; i < targets.length; i += MAX_OPS) {
      const slice = targets.slice(i, i + MAX_OPS);
      const batch = writeBatch(db);
      for (const w of slice) {
        const nextBlok = LEGACY_BLOK_RENAME_MAP[w.blok.trim()];
        if (!nextBlok) continue;
        batch.update(doc(db, 'wbp', w.id), {
          blok: nextBlok,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      updated += slice.length;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'wbp (migrate blok)');
  }

  return updated;
}
