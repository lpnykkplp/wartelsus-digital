import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { DashboardPage } from './components/DashboardPage';
import { DataWbpPage } from './components/DataWbpPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HomeMenuPage } from './components/HomeMenuPage';
import { KartuQrPage } from './components/KartuQrPage';
import { LaporanPage } from './components/LaporanPage';
import { Layout } from './components/Layout';
import { PengaturanPage } from './components/PengaturanPage';
import { PinModal } from './components/PinModal';
import { ReasonModal } from './components/ReasonModal';
import { RiwayatPage } from './components/RiwayatPage';
import { ScanQrPage } from './components/ScanQrPage';
import { BLOK_LIST, PETUGAS_LIST } from './data/mockData';
import {
  db,
  formatFirestoreErrorMessage,
  handleFirestoreError,
  OperationType,
} from './firebase';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import {
  createAuditLogDoc,
  createNomorTeleponDoc,
  createTransaksiDoc,
  createWbpWithPhonesDoc,
  deleteTransaksiDoc,
  InitialPhoneInput,
  markWbpQrPrintedBatchDocs,
  migrateLegacyBlokWbpDocs,
  resetAllTransaksiAndSeedDummy,
  resetWbpQrPrintedBatchDocs,
  savePengaturanDoc,
  seedInitialFirestoreData,
  toggleWbpStatusDoc,
  updateNomorTeleponDoc,
  updateWbpDoc,
} from './services/firestoreService';
import {
  LEGACY_BLOK_RENAME_MAP,
  mapLegacyBlokName,
} from './utils/formatters';
import {
  NavPage,
  NomorTeleponRecord,
  PengaturanRecord,
  TransaksiWartelsus,
  WbpRecord,
} from './types';
import {
  enqueueOfflineTransaksi,
  readOfflineQueue,
  removeOfflineQueueIds,
} from './utils/offlineQueue';
import { verifyActionPin } from './utils/pinCrypto';
import {
  exportMasterDataCsv,
  exportMasterDataJson,
} from './utils/backupExport';
import {
  applyThemeToDocument,
  getInitialTheme,
  ThemeId,
} from './config/themes';

const DEFAULT_PENGATURAN: PengaturanRecord = {
  namaInstansi: 'Lembaga Pemasyarakatan',
  kodeLapas: 'LAPAS-01',
  daftarPetugas: PETUGAS_LIST,
  daftarBlok: BLOK_LIST,
  adminEmail: 'petugas@wartelsus.local',
  actionPinEnabled: false,
  actionPinHash: '',
  actionPinSalt: '',
  instansiInduk: '',
  alamatInstansi: '',
  kotaInstansi: '',
  kontakInstansi: '',
  nomorDokumenPrefix: 'WLS',
  jabatanPejabat: 'Kepala Seksi Binadik',
  namaPejabat: '',
  nipPejabat: '',
  jabatanPetugasLabel: 'Petugas Wartelsus',
  nipPetugas: '',
};

interface PendingPinRequest {
  actionLabel: string;
  description?: string;
  resolve: (verified: boolean) => void;
}

interface PendingReasonRequest {
  title: string;
  targetLabel: string;
  description?: string;
  presets: string[];
  confirmLabel: string;
  tone: 'danger' | 'neutral';
  resolve: (reason: string | null) => void;
}

const DELETE_REASON_PRESETS = [
  'Salah Input WBP',
  'Salah Nomor Tujuan',
  'Duplikat Pencatatan',
  'Data Uji Coba',
  'Lainnya',
];

const DEACTIVATE_REASON_PRESETS = [
  'Bebas Murni',
  'Pembebasan Bersyarat',
  'Pindah Lapas / Rutan',
  'Sanksi Disiplin',
  'Lainnya',
];

const REACTIVATE_REASON_PRESETS = [
  'Masa Sanksi Selesai',
  'Kembali dari Mutasi',
  'Koreksi Administrasi',
  'Lainnya',
];

const PAGE_SCALE_STORAGE_KEY = 'wartelsus_page_scale';
const ACTIVE_PETUGAS_STORAGE_KEY = 'wartelsus_active_petugas';
const MIN_PAGE_SCALE = 80;
const MAX_PAGE_SCALE = 125;

function clampPageScale(value: number): number {
  if (!Number.isFinite(value)) return 100;
  return Math.min(MAX_PAGE_SCALE, Math.max(MIN_PAGE_SCALE, Math.round(value)));
}

function getInitialPageScale(): number {
  try {
    const saved = localStorage.getItem(PAGE_SCALE_STORAGE_KEY);
    if (saved !== null) {
      return clampPageScale(Number(saved));
    }
  } catch {
    // Ignore storage read failures
  }
  return 100;
}

function getInitialActivePetugas(): string {
  try {
    const saved = localStorage.getItem(ACTIVE_PETUGAS_STORAGE_KEY);
    if (saved && saved.trim().length >= 2) {
      return saved.trim();
    }
  } catch {
    // Ignore storage read failures
  }
  return PETUGAS_LIST[0];
}

function WartelsusAppContent() {
  const [activePage, setActivePage] = useState<NavPage>('menu');
  const [selectedKartuWbpId, setSelectedKartuWbpId] = useState<string | null>(
    null
  );
  const [pageScale, setPageScale] = useState<number>(getInitialPageScale);
  const [theme, setTheme] = useState<ThemeId>(getInitialTheme);
  const [activePetugas, setActivePetugas] = useState<string>(
    getInitialActivePetugas
  );

  const [wbpList, setWbpList] = useState<WbpRecord[]>([]);
  const [nomorTeleponList, setNomorTeleponList] = useState<
    NomorTeleponRecord[]
  >([]);
  const [transaksiList, setTransaksiList] = useState<TransaksiWartelsus[]>([]);
  const [pengaturan, setPengaturan] =
    useState<PengaturanRecord>(DEFAULT_PENGATURAN);
  const [dataLoading, setDataLoading] = useState(true);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pinRequest, setPinRequest] = useState<PendingPinRequest | null>(null);
  const [reasonRequest, setReasonRequest] =
    useState<PendingReasonRequest | null>(null);

  // Offline queue & connectivity state
  const isOnline = useOnlineStatus();
  const [offlineCount, setOfflineCount] = useState<number>(
    () => readOfflineQueue().length
  );
  const [syncingOffline, setSyncingOffline] = useState(false);
  const syncingRef = useRef(false);

  const blokList = useMemo(() => {
    const configured = pengaturan.daftarBlok?.filter((b) => b.trim().length > 0);
    return configured && configured.length > 0 ? configured : BLOK_LIST;
  }, [pengaturan.daftarBlok]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setErrorMessage(null);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 5000);
  }, []);

  useEffect(() => {
    const safeScale = clampPageScale(pageScale);
    document.documentElement.style.fontSize = `${safeScale}%`;
    try {
      localStorage.setItem(PAGE_SCALE_STORAGE_KEY, String(safeScale));
    } catch {
      // Ignore storage write failures
    }
  }, [pageScale]);

  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  const handleChangeTheme = useCallback((nextTheme: ThemeId) => {
    setTheme(nextTheme);
    applyThemeToDocument(nextTheme);
  }, []);

  const handleChangeActivePetugas = useCallback((name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setActivePetugas(clean);
    try {
      localStorage.setItem(ACTIVE_PETUGAS_STORAGE_KEY, clean);
    } catch {
      // Ignore storage write failures
    }
  }, []);

  useEffect(() => {
    if (
      pengaturan.daftarPetugas.length > 0 &&
      !pengaturan.daftarPetugas.includes(activePetugas)
    ) {
      handleChangeActivePetugas(pengaturan.daftarPetugas[0]);
    }
  }, [pengaturan.daftarPetugas, activePetugas, handleChangeActivePetugas]);

  const handleChangePageScale = (nextScale: number) => {
    setPageScale(clampPageScale(nextScale));
  };

  const syncOfflineQueue = useCallback(async () => {
    if (syncingRef.current || !navigator.onLine) return;
    const queue = readOfflineQueue();
    if (queue.length === 0) {
      setOfflineCount(0);
      return;
    }

    syncingRef.current = true;
    setSyncingOffline(true);
    const syncedIds = new Set<string>();
    let failedCount = 0;

    for (const item of queue) {
      try {
        await createTransaksiDoc(item.payload, item.id);
        syncedIds.add(item.id);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('already-exists')) {
          syncedIds.add(item.id);
        } else {
          failedCount += 1;
        }
      }
    }

    const remaining = removeOfflineQueueIds(syncedIds);
    setOfflineCount(remaining.length);
    syncingRef.current = false;
    setSyncingOffline(false);

    if (syncedIds.size > 0) {
      showToast(
        `${syncedIds.size} pencatatan dari antrean offline berhasil disinkronkan ke Firestore.`
      );
    }
    if (failedCount > 0) {
      setErrorMessage(
        `${failedCount} pencatatan offline belum dapat dikirim. Pastikan koneksi stabil lalu klik Sinkronkan.`
      );
    }
  }, [showToast]);

  useEffect(() => {
    if (isOnline && offlineCount > 0) {
      void syncOfflineQueue();
    }
  }, [isOnline, offlineCount, syncOfflineQueue]);

  useEffect(() => {
    setDataLoading(true);
    let loadedWbp = false;
    let loadedTrx = false;
    const markDone = () => {
      if (loadedWbp && loadedTrx) {
        setDataLoading(false);
      }
    };

    const wbpQuery = query(
      collection(db, 'wbp'),
      orderBy('nama', 'asc'),
      limit(500)
    );
    const unsubWbp = onSnapshot(
      wbpQuery,
      (snapshot) => {
        const items: WbpRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          const rawCount = Number(data.qrPrintCount);
          return {
            id: d.id,
            noRegistrasi: String(data.noRegistrasi || ''),
            nama: String(data.nama || ''),
            blok: String(data.blok || 'Anggrek'),
            kamar: String(data.kamar || ''),
            teleponTujuan: String(data.teleponTujuan || ''),
            namaPenerima: String(data.namaPenerima || ''),
            hubungan: data.hubungan,
            status: data.status,
            createdByUid: data.createdByUid,
            qrPrintedAtIso:
              typeof data.qrPrintedAtIso === 'string' && data.qrPrintedAtIso
                ? data.qrPrintedAtIso
                : undefined,
            qrPrintCount:
              Number.isFinite(rawCount) && rawCount >= 0
                ? Math.floor(rawCount)
                : 0,
          };
        });
        setWbpList(items);
        loadedWbp = true;
        markDone();
      },
      (error) => {
        setDataLoading(false);
        setErrorMessage(formatFirestoreErrorMessage(error));
        handleFirestoreError(error, OperationType.LIST, 'wbp');
      }
    );

    const nomorQuery = query(
      collection(db, 'nomor_telepon'),
      orderBy('namaWbp', 'asc'),
      limit(1000)
    );
    const unsubNomor = onSnapshot(
      nomorQuery,
      (snapshot) => {
        const items: NomorTeleponRecord[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            wbpId: String(data.wbpId || ''),
            noRegistrasiWbp: String(data.noRegistrasiWbp || ''),
            namaWbp: String(data.namaWbp || ''),
            nomorTelepon: String(data.nomorTelepon || ''),
            namaPenerima: String(data.namaPenerima || ''),
            hubungan: data.hubungan,
            aktif: Boolean(data.aktif),
            createdByUid: data.createdByUid,
          };
        });
        setNomorTeleponList(items);
      },
      (error) => {
        setErrorMessage(formatFirestoreErrorMessage(error));
        handleFirestoreError(error, OperationType.LIST, 'nomor_telepon');
      }
    );

    const trxQuery = query(
      collection(db, 'transaksi'),
      orderBy('createdAt', 'desc'),
      limit(250)
    );
    const unsubTrx = onSnapshot(
      trxQuery,
      (snapshot) => {
        const items: TransaksiWartelsus[] = snapshot.docs.map((d) => {
          const data = d.data();
          const createdAtIso =
            data.createdAt && typeof data.createdAt.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : undefined;
          return {
            id: d.id,
            tanggal: String(data.tanggal || ''),
            wbpId: String(data.wbpId || ''),
            noRegistrasi: String(data.noRegistrasi || ''),
            namaWbp: String(data.namaWbp || ''),
            blok: String(data.blok || 'Anggrek'),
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
        });
        setTransaksiList(items);
        loadedTrx = true;
        markDone();
      },
      (error) => {
        setDataLoading(false);
        setErrorMessage(formatFirestoreErrorMessage(error));
        handleFirestoreError(error, OperationType.LIST, 'transaksi');
      }
    );

    const unsubPengaturan = onSnapshot(
      doc(db, 'pengaturan', 'umum'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setPengaturan({
            namaInstansi: String(
              data.namaInstansi || DEFAULT_PENGATURAN.namaInstansi
            ),
            kodeLapas: String(data.kodeLapas || DEFAULT_PENGATURAN.kodeLapas),
            daftarPetugas: Array.isArray(data.daftarPetugas)
              ? data.daftarPetugas.map(String)
              : DEFAULT_PENGATURAN.daftarPetugas,
            daftarBlok:
              Array.isArray(data.daftarBlok) && data.daftarBlok.length > 0
                ? data.daftarBlok.map(String)
                : BLOK_LIST,
            adminEmail: String(
              data.adminEmail || DEFAULT_PENGATURAN.adminEmail
            ),
            actionPinEnabled: Boolean(data.actionPinEnabled),
            actionPinHash: String(data.actionPinHash || ''),
            actionPinSalt: String(data.actionPinSalt || ''),
            instansiInduk: String(data.instansiInduk || ''),
            alamatInstansi: String(data.alamatInstansi || ''),
            kotaInstansi: String(data.kotaInstansi || ''),
            kontakInstansi: String(data.kontakInstansi || ''),
            nomorDokumenPrefix: String(data.nomorDokumenPrefix || 'WLS'),
            jabatanPejabat: String(
              data.jabatanPejabat || DEFAULT_PENGATURAN.jabatanPejabat
            ),
            namaPejabat: String(data.namaPejabat || ''),
            nipPejabat: String(data.nipPejabat || ''),
            jabatanPetugasLabel: String(
              data.jabatanPetugasLabel || DEFAULT_PENGATURAN.jabatanPetugasLabel
            ),
            nipPetugas: String(data.nipPetugas || ''),
            updatedByUid: data.updatedByUid,
          });
        }
      },
      (error) => {
        setErrorMessage(formatFirestoreErrorMessage(error));
        handleFirestoreError(error, OperationType.GET, 'pengaturan/umum');
      }
    );

    return () => {
      unsubWbp();
      unsubNomor();
      unsubTrx();
      unsubPengaturan();
    };
  }, []);

  const runWithFeedback = async <T,>(
    action: () => Promise<T>,
    successMsg: string
  ): Promise<T> => {
    setErrorMessage(null);
    try {
      const result = await action();
      showToast(successMsg);
      return result;
    } catch (err) {
      const msg = formatFirestoreErrorMessage(err);
      setErrorMessage(msg);
      throw new Error(msg);
    }
  };

  const handleRecordTransaction = async (
    payload: Omit<
      TransaksiWartelsus,
      'id' | 'status' | 'createdByUid' | 'createdAtIso'
    >
  ): Promise<TransaksiWartelsus> => {
    const suffix =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase()
        : Math.random().toString(36).slice(2, 8).toUpperCase();
    const newId = `WRT-${payload.tanggal.replace(/-/g, '')}-${suffix}`;

    // Keep officer moving when Wi-Fi drops: save cleanly to local offline queue
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const next = enqueueOfflineTransaksi(newId, payload);
      setOfflineCount(next.length);
      showToast(
        `Mode Offline: ${newId} disimpan di antrean lokal & akan dikirim otomatis saat online.`
      );
      return {
        ...payload,
        id: newId,
        status: 'Tercatat',
        createdByUid: 'offline-queue',
        createdAtIso: new Date().toISOString(),
      };
    }

    try {
      return await runWithFeedback(
        () => createTransaksiDoc(payload, newId),
        `Transaksi ${newId} berhasil disimpan permanen ke Firestore.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('offline') || msg.includes('terputus')) {
        const next = enqueueOfflineTransaksi(newId, payload);
        setOfflineCount(next.length);
        showToast(
          `Koneksi terganggu: ${newId} disimpan di antrean offline & akan dikirim ulang otomatis.`
        );
        return {
          ...payload,
          id: newId,
          status: 'Tercatat',
          createdByUid: 'offline-queue',
          createdAtIso: new Date().toISOString(),
        };
      }
      throw err;
    }
  };

  const handleAddWbp = async (
    payload: Omit<WbpRecord, 'id' | 'createdByUid'>,
    initialPhones: InitialPhoneInput[],
    wbpId: string
  ) => {
    await runWithFeedback(
      () => createWbpWithPhonesDoc(payload, initialPhones, wbpId),
      `Data WBP "${payload.nama}" (${wbpId}) berhasil disimpan ke Firestore.`
    );
  };

  const handleUpdateWbp = async (updated: WbpRecord) => {
    await runWithFeedback(
      () => updateWbpDoc(updated),
      `Perubahan data WBP "${updated.nama}" berhasil disimpan ke Firestore.`
    );
  };

  const handleAddNomorTelepon = async (
    payload: Omit<NomorTeleponRecord, 'id' | 'createdByUid'>
  ): Promise<string> => {
    return runWithFeedback(
      () => createNomorTeleponDoc(payload),
      `Nomor tujuan ${payload.nomorTelepon} berhasil ditambahkan.`
    );
  };

  const handleUpdateNomorTelepon = async (record: NomorTeleponRecord) => {
    await runWithFeedback(
      () => updateNomorTeleponDoc(record),
      `Nomor tujuan ${record.nomorTelepon} berhasil diperbarui.`
    );
  };

  const handleToggleNomorTelepon = async (record: NomorTeleponRecord) => {
    await runWithFeedback(
      () => updateNomorTeleponDoc({ ...record, aktif: !record.aktif }),
      `Status nomor ${record.nomorTelepon} diperbarui.`
    );
  };

  const isActionPinEnabled = Boolean(
    pengaturan.actionPinEnabled &&
      pengaturan.actionPinHash &&
      pengaturan.actionPinSalt
  );

  const requestPinVerification = (
    actionLabel: string,
    description?: string
  ): Promise<boolean> => {
    if (!isActionPinEnabled) {
      return Promise.resolve(true);
    }
    return new Promise<boolean>((resolve) => {
      setPinRequest({ actionLabel, description, resolve });
    });
  };

  const requestAuditReason = (
    opts: Omit<PendingReasonRequest, 'resolve'>
  ): Promise<string | null> => {
    return new Promise<string | null>((resolve) => {
      setReasonRequest({ ...opts, resolve });
    });
  };

  const handleDeleteTransaksi = async (id: string): Promise<boolean> => {
    const trx = transaksiList.find((t) => t.id === id);
    const reason = await requestAuditReason({
      title: 'Alasan Hapus Transaksi',
      targetLabel: trx ? `${id} · ${trx.namaWbp} (${trx.nomorTujuan})` : id,
      description: 'Catatan yang dihapus tetap tercatat alasannya di Audit Log.',
      presets: DELETE_REASON_PRESETS,
      confirmLabel: isActionPinEnabled ? 'Lanjut ke PIN' : 'Hapus & Catat Audit',
      tone: 'danger',
    });
    if (!reason) return false;

    const allowed = await requestPinVerification(
      `Hapus catatan riwayat ${id}`,
      'Catatan transaksi yang sudah dihapus tidak dapat dikembalikan.'
    );
    if (!allowed) return false;

    await runWithFeedback(async () => {
      await deleteTransaksiDoc(id);
      await createAuditLogDoc({
        action: 'HAPUS_TRANSAKSI',
        targetType: 'transaksi',
        targetId: id,
        targetLabel: trx ? `${trx.namaWbp} (${trx.nomorTujuan})` : id,
        reason,
        petugas: activePetugas,
        metadata: trx
          ? `Tanggal ${trx.tanggal}, Blok ${trx.blok} · ${trx.kamar}`
          : '',
      });
    }, `Catatan ${id} dihapus & tercatat dalam Audit Log.`);
    return true;
  };

  const handleToggleWbpStatusProtected = async (
    record: WbpRecord,
    nextStatus: 'Aktif' | 'Nonaktif'
  ): Promise<boolean> => {
    const isDeactivating = nextStatus === 'Nonaktif';
    const reason = await requestAuditReason({
      title: isDeactivating
        ? 'Alasan Nonaktifkan WBP'
        : 'Alasan Aktifkan Kembali WBP',
      targetLabel: `${record.nama} (${record.id})`,
      description: isDeactivating
        ? 'Riwayat transaksi tetap aman dan alasan akan dicatat permanen di Audit Log.'
        : 'WBP akan kembali aktif dan alasan dicatat di Audit Log.',
      presets: isDeactivating
        ? DEACTIVATE_REASON_PRESETS
        : REACTIVATE_REASON_PRESETS,
      confirmLabel: isActionPinEnabled
        ? 'Lanjut ke PIN'
        : isDeactivating
        ? 'Nonaktifkan & Catat'
        : 'Aktifkan & Catat',
      tone: isDeactivating ? 'danger' : 'neutral',
    });
    if (!reason) return false;

    const allowed = await requestPinVerification(
      isDeactivating
        ? `Nonaktifkan WBP: ${record.nama}`
        : `Aktifkan kembali WBP: ${record.nama}`,
      isDeactivating
        ? 'WBP nonaktif tidak dapat melakukan pencatatan baru, namun seluruh riwayat tetap aman.'
        : 'WBP akan kembali aktif untuk layanan wartelsus.'
    );
    if (!allowed) return false;

    await runWithFeedback(async () => {
      await toggleWbpStatusDoc(record, nextStatus);
      await createAuditLogDoc({
        action: isDeactivating ? 'NONAKTIFKAN_WBP' : 'AKTIFKAN_WBP',
        targetType: 'wbp',
        targetId: record.id,
        targetLabel: `${record.nama} (Blok ${record.blok})`,
        reason,
        petugas: activePetugas,
        metadata: `No. Reg: ${record.noRegistrasi} · Status baru: ${nextStatus}`,
      });
    },
      isDeactivating
        ? `WBP "${record.nama}" dinonaktifkan & tercatat di Audit Log.`
        : `WBP "${record.nama}" diaktifkan kembali & tercatat di Audit Log.`
    );
    return true;
  };

  const handleSavePengaturan = async (
    payload: Omit<PengaturanRecord, 'updatedByUid'>,
    actionLabel = 'Simpan perubahan Pengaturan',
    skipPinCheck = false
  ): Promise<boolean> => {
    if (!skipPinCheck && isActionPinEnabled) {
      const allowed = await requestPinVerification(
        actionLabel,
        'Masukkan PIN aktif untuk menyimpan perubahan konfigurasi sistem.'
      );
      if (!allowed) return false;
    }
    await runWithFeedback(async () => {
      await savePengaturanDoc(payload);
      await createAuditLogDoc({
        action: 'UBAH_PENGATURAN',
        targetType: 'pengaturan',
        targetId: 'pengaturan-umum',
        targetLabel: actionLabel,
        reason: actionLabel,
        petugas: activePetugas,
        metadata: `Instansi: ${payload.namaInstansi} · ${(payload.daftarBlok || blokList).length} blok · ${payload.daftarPetugas.length} petugas`,
      });
    },
      actionLabel.includes('PIN')
        ? `${actionLabel} berhasil disimpan ke Firestore.`
        : 'Pengaturan instansi, blok, dan daftar petugas berhasil disimpan.'
    );
    return true;
  };

  const handleSeedInitialData = async () => {
    const res = await runWithFeedback(
      () => seedInitialFirestoreData(),
      'Data dummy 25 WBP (20 Aktif, 5 Nonaktif) dan nomor tujuan berhasil diisi.'
    );
    if (res.extraOldWbp > 0) {
      showToast(
        `25 WBP dummy (${res.seededAktif} Aktif, ${res.seededNonaktif} Nonaktif) dimuat. Terdapat ${res.extraOldWbp} data WBP lama yang perlu dihapus manual di Firebase Console jika tidak digunakan.`
      );
    }
  };

  const handleResetAndSeedDummy = async () => {
    if (isActionPinEnabled) {
      const allowed = await requestPinVerification(
        'Hapus semua transaksi & muat 25 WBP dummy',
        'Seluruh transaksi Wartelsus dan antrean offline akan dihapus, lalu 20 WBP Aktif dan 5 WBP Nonaktif (Anggrek–Edelweiss) akan dimuat.'
      );
      if (!allowed) return;
    }

    const res = await runWithFeedback(async () => {
      const summary = await resetAllTransaksiAndSeedDummy();

      const pendingIds = new Set(readOfflineQueue().map((item) => item.id));
      if (pendingIds.size > 0) {
        removeOfflineQueueIds(pendingIds);
      }
      setOfflineCount(0);

      await createAuditLogDoc({
        action: 'UBAH_PENGATURAN',
        targetType: 'pengaturan',
        targetId: 'reset-dummy-wbp',
        targetLabel: 'Reset transaksi & muat ulang 25 WBP dummy',
        reason: 'Pembersihan data transaksi dan pengisian ulang dataset dummy blok Anggrek–Edelweiss',
        petugas: activePetugas,
        metadata: `${summary.deletedTransaksi} transaksi dihapus · ${summary.seededAktif} WBP Aktif & ${summary.seededNonaktif} Nonaktif · ${summary.seededPhones} nomor tujuan`,
      });

      return summary;
    }, 'Transaksi dihapus dan 25 WBP dummy (20 Aktif, 5 Nonaktif) berhasil dimuat.');

    if (res.extraOldWbp > 0) {
      showToast(
        `Reset selesai: ${res.deletedTransaksi} transaksi dihapus, ${res.seededAktif} WBP Aktif & ${res.seededNonaktif} Nonaktif dimuat. Ada ${res.extraOldWbp} WBP lama yang terkunci aturan — hapus manual lewat Firebase Console bila perlu.`
      );
    } else {
      showToast(
        `Reset selesai: ${res.deletedTransaksi} transaksi dihapus, ${res.seededAktif} WBP Aktif & ${res.seededNonaktif} Nonaktif (${res.seededPhones} nomor) siap digunakan.`
      );
    }
  };

  const hasLegacyBloksInSettings = useMemo(
    () =>
      blokList.some((b) =>
        Object.prototype.hasOwnProperty.call(LEGACY_BLOK_RENAME_MAP, b.trim())
      ),
    [blokList]
  );

  const legacyBlokWbpCount = useMemo(
    () =>
      wbpList.filter((w) =>
        Object.prototype.hasOwnProperty.call(
          LEGACY_BLOK_RENAME_MAP,
          w.blok.trim()
        )
      ).length,
    [wbpList]
  );

  const displayTransaksiList = useMemo(() => {
    if (hasLegacyBloksInSettings) return transaksiList;
    return transaksiList.map((t) => {
      const mapped = mapLegacyBlokName(t.blok);
      return mapped === t.blok ? t : { ...t, blok: mapped };
    });
  }, [transaksiList, hasLegacyBloksInSettings]);

  const handleMigrateLegacyBloks = async () => {
    const allowed = await requestPinVerification(
      'Ganti nama blok A–E menjadi Anggrek–Edelweiss',
      'Memperbarui daftar blok di Pengaturan dan seluruh data WBP yang masih memakai nama blok A–E.'
    );
    if (!allowed) return;

    const renamedBlokList = Array.from(
      new Set(blokList.map((b) => mapLegacyBlokName(b)))
    );
    const updatedWbpCount = await runWithFeedback(async () => {
      const count = await migrateLegacyBlokWbpDocs(wbpList);
      await savePengaturanDoc({
        ...pengaturan,
        daftarBlok: renamedBlokList,
      });
      await createAuditLogDoc({
        action: 'UBAH_PENGATURAN',
        targetType: 'pengaturan',
        targetId: 'pengaturan-umum',
        targetLabel: 'Migrasi nama blok A–E ke Anggrek–Edelweiss',
        reason: 'Pembaruan penamaan blok hunian menjadi nama bunga',
        petugas: activePetugas,
        metadata: `${count} data WBP diperbarui · Blok: ${renamedBlokList.join(', ')}`,
      });
      return count;
    }, 'Nama blok A–E berhasil diperbarui menjadi Anggrek, Bougenville, Cempaka, Dahlia, dan Edelweiss.');

    if (updatedWbpCount > 0) {
      showToast(
        `Migrasi selesai: ${updatedWbpCount} data WBP dan daftar blok telah diperbarui ke Anggrek–Edelweiss.`
      );
    }
  };

  const handleMarkQrPrinted = async (cards: WbpRecord[]) => {
    if (cards.length === 0) return;
    await runWithFeedback(
      () => markWbpQrPrintedBatchDocs(cards),
      `${cards.length} kartu QR WBP ditandai sudah dicetak.`
    );
  };

  const handleResetQrPrinted = async (wbpIds: string[]) => {
    if (wbpIds.length === 0) return;
    await runWithFeedback(
      () => resetWbpQrPrintedBatchDocs(wbpIds),
      `Status cetak kartu QR untuk ${wbpIds.length} WBP direset ke belum dicetak.`
    );
  };

  const handleBackupMasterCsv = () => {
    const res = exportMasterDataCsv(
      wbpList,
      nomorTeleponList,
      pengaturan.kodeLapas
    );
    showToast(
      `Backup CSV berhasil diunduh (${res.wbpCount} WBP, ${res.phoneCount} nomor telepon).`
    );
  };

  const handleBackupMasterJson = () => {
    const res = exportMasterDataJson(wbpList, nomorTeleponList, pengaturan);
    showToast(
      `Backup JSON berhasil diunduh (${res.wbpCount} WBP, ${res.phoneCount} nomor telepon).`
    );
  };

  const handleOpenKartuForWbp = (wbpId: string) => {
    setSelectedKartuWbpId(wbpId);
    setActivePage('kartu');
  };

  const handleNavigate = (page: NavPage) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  return (
    <Layout
      activePage={activePage}
      onNavigate={handleNavigate}
      namaInstansi={pengaturan.namaInstansi}
      isOnline={isOnline}
      offlineCount={offlineCount}
      syncingOffline={syncingOffline}
      onSyncOffline={() => void syncOfflineQueue()}
      toastMessage={toastMessage}
      errorMessage={errorMessage}
      onDismissToast={() => setToastMessage(null)}
      onDismissError={() => setErrorMessage(null)}
    >
      {activePage === 'menu' && (
        <HomeMenuPage
          namaInstansi={pengaturan.namaInstansi}
          onNavigate={handleNavigate}
        />
      )}

      {activePage === 'dashboard' && (
        <DashboardPage
          wbpList={wbpList}
          transaksiList={displayTransaksiList}
          blokList={blokList}
          dataLoading={dataLoading}
          onSeedInitialData={handleSeedInitialData}
          onNavigate={handleNavigate}
        />
      )}

      {activePage === 'scan' && (
        <ScanQrPage
          wbpList={wbpList}
          nomorTeleponList={nomorTeleponList}
          petugasList={pengaturan.daftarPetugas}
          activePetugas={activePetugas}
          onChangeActivePetugas={handleChangeActivePetugas}
          adminUid="operator-wartelsus"
          onAddNomorTelepon={handleAddNomorTelepon}
          onRecordTransaction={handleRecordTransaction}
          onNavigate={handleNavigate}
        />
      )}

      {activePage === 'wbp' && (
        <DataWbpPage
          wbpList={wbpList}
          nomorTeleponList={nomorTeleponList}
          transaksiList={displayTransaksiList}
          blokList={blokList}
          activePetugas={activePetugas}
          actionPinEnabled={isActionPinEnabled}
          onAddWbp={handleAddWbp}
          onUpdateWbp={handleUpdateWbp}
          onToggleWbpStatus={handleToggleWbpStatusProtected}
          onAddNomorTelepon={handleAddNomorTelepon}
          onUpdateNomorTelepon={handleUpdateNomorTelepon}
          onToggleNomorTelepon={handleToggleNomorTelepon}
          onOpenKartu={handleOpenKartuForWbp}
          onImportSuccess={showToast}
          onBackupCsv={handleBackupMasterCsv}
          onBackupJson={handleBackupMasterJson}
          externalCreateTrigger={0}
        />
      )}

      {activePage === 'kartu' && (
        <KartuQrPage
          wbpList={wbpList}
          blokList={blokList}
          namaInstansi={pengaturan.namaInstansi}
          initialSelectedWbpId={selectedKartuWbpId}
          onMarkPrinted={handleMarkQrPrinted}
          onResetPrinted={handleResetQrPrinted}
        />
      )}

      {activePage === 'riwayat' && (
        <RiwayatPage
          transaksiList={displayTransaksiList}
          petugasList={pengaturan.daftarPetugas}
          blokList={blokList}
          dataLoading={dataLoading}
          actionPinEnabled={isActionPinEnabled}
          onDeleteTransaksi={handleDeleteTransaksi}
          onNavigate={handleNavigate}
        />
      )}

      {activePage === 'laporan' && (
        <LaporanPage
          transaksiList={displayTransaksiList}
          blokList={blokList}
          namaInstansi={pengaturan.namaInstansi}
          pengaturan={pengaturan}
          activePetugas={activePetugas}
          dataLoading={dataLoading}
        />
      )}

      {activePage === 'pengaturan' && (
        <PengaturanPage
          pengaturan={pengaturan}
          blokList={blokList}
          activePetugas={activePetugas}
          onChangeActivePetugas={handleChangeActivePetugas}
          hasAnyData={wbpList.length > 0 || transaksiList.length > 0}
          wbpCount={wbpList.length}
          phoneCount={nomorTeleponList.length}
          transaksiCount={transaksiList.length}
          actionPinEnabled={isActionPinEnabled}
          onBackupCsv={handleBackupMasterCsv}
          onBackupJson={handleBackupMasterJson}
          pageScale={pageScale}
          onChangePageScale={handleChangePageScale}
          theme={theme}
          onChangeTheme={handleChangeTheme}
          hasLegacyBloks={hasLegacyBloksInSettings || legacyBlokWbpCount > 0}
          legacyBlokWbpCount={legacyBlokWbpCount}
          onMigrateLegacyBloks={handleMigrateLegacyBloks}
          onSavePengaturan={handleSavePengaturan}
          onSeedInitialData={handleSeedInitialData}
          onResetAndSeedDummy={handleResetAndSeedDummy}
        />
      )}

      <ReasonModal
        open={reasonRequest !== null}
        title={reasonRequest?.title || ''}
        targetLabel={reasonRequest?.targetLabel || ''}
        description={reasonRequest?.description}
        presets={reasonRequest?.presets || []}
        confirmLabel={reasonRequest?.confirmLabel}
        tone={reasonRequest?.tone}
        onConfirm={(reason) => {
          const req = reasonRequest;
          setReasonRequest(null);
          req?.resolve(reason);
        }}
        onCancel={() => {
          const req = reasonRequest;
          setReasonRequest(null);
          req?.resolve(null);
        }}
      />

      <PinModal
        open={pinRequest !== null}
        actionLabel={pinRequest?.actionLabel || ''}
        description={pinRequest?.description}
        onVerify={(candidate) =>
          verifyActionPin(
            candidate,
            pengaturan.actionPinHash,
            pengaturan.actionPinSalt
          )
        }
        onSuccess={() => {
          const req = pinRequest;
          setPinRequest(null);
          req?.resolve(true);
        }}
        onCancel={() => {
          const req = pinRequest;
          setPinRequest(null);
          req?.resolve(false);
        }}
      />
    </Layout>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WartelsusAppContent />
    </ErrorBoundary>
  );
}
