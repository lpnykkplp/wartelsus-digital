import React, { useEffect, useState } from 'react';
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
import { RiwayatPage } from './components/RiwayatPage';
import { ScanQrPage } from './components/ScanQrPage';
import { PETUGAS_LIST } from './data/mockData';
import {
  db,
  formatFirestoreErrorMessage,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  createNomorTeleponDoc,
  createTransaksiDoc,
  createWbpWithPhonesDoc,
  deleteTransaksiDoc,
  InitialPhoneInput,
  savePengaturanDoc,
  seedInitialFirestoreData,
  toggleWbpStatusDoc,
  updateNomorTeleponDoc,
  updateWbpDoc,
} from './services/firestoreService';
import {
  NavPage,
  NomorTeleponRecord,
  PengaturanRecord,
  TransaksiWartelsus,
  WbpRecord,
} from './types';

const DEFAULT_PENGATURAN: PengaturanRecord = {
  namaInstansi: 'Lembaga Pemasyarakatan',
  kodeLapas: 'LAPAS-01',
  daftarPetugas: PETUGAS_LIST,
  adminEmail: 'petugas@wartelsus.local',
};

const PAGE_SCALE_STORAGE_KEY = 'wartelsus_page_scale';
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

function WartelsusAppContent() {
  const [activePage, setActivePage] = useState<NavPage>('menu');
  const [selectedKartuWbpId, setSelectedKartuWbpId] = useState<string | null>(
    null
  );
  const [pageScale, setPageScale] = useState<number>(getInitialPageScale);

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

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setErrorMessage(null);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  useEffect(() => {
    const safeScale = clampPageScale(pageScale);
    document.documentElement.style.fontSize = `${safeScale}%`;
    try {
      localStorage.setItem(PAGE_SCALE_STORAGE_KEY, String(safeScale));
    } catch {
      // Ignore storage write failures
    }
  }, [pageScale]);

  const handleChangePageScale = (nextScale: number) => {
    setPageScale(clampPageScale(nextScale));
  };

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
          return {
            id: d.id,
            noRegistrasi: String(data.noRegistrasi || ''),
            nama: String(data.nama || ''),
            blok: data.blok,
            kamar: String(data.kamar || ''),
            teleponTujuan: String(data.teleponTujuan || ''),
            namaPenerima: String(data.namaPenerima || ''),
            hubungan: data.hubungan,
            status: data.status,
            createdByUid: data.createdByUid,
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
            adminEmail: String(
              data.adminEmail || DEFAULT_PENGATURAN.adminEmail
            ),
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
    return runWithFeedback(
      () => createTransaksiDoc(payload, newId),
      `Transaksi ${newId} berhasil disimpan permanen ke Firestore.`
    );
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

  const handleToggleWbpStatus = async (
    record: WbpRecord,
    nextStatus: 'Aktif' | 'Nonaktif'
  ) => {
    await runWithFeedback(
      () => toggleWbpStatusDoc(record, nextStatus),
      nextStatus === 'Nonaktif'
        ? `WBP "${record.nama}" dinonaktifkan. Seluruh transaksi historis tetap tersimpan.`
        : `WBP "${record.nama}" diaktifkan kembali.`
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

  const handleDeleteTransaksi = async (id: string) => {
    await runWithFeedback(
      () => deleteTransaksiDoc(id),
      `Catatan ${id} berhasil dihapus dari riwayat Firestore.`
    );
  };

  const handleSavePengaturan = async (
    payload: Omit<PengaturanRecord, 'updatedByUid'>
  ) => {
    await runWithFeedback(
      () => savePengaturanDoc(payload),
      'Pengaturan instansi dan daftar petugas berhasil disimpan.'
    );
  };

  const handleSeedInitialData = async () => {
    await runWithFeedback(
      () => seedInitialFirestoreData(),
      'Data awal WBP, nomor telepon, transaksi, dan pengaturan berhasil diisi ke Firestore.'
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
          transaksiList={transaksiList}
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
          transaksiList={transaksiList}
          onAddWbp={handleAddWbp}
          onUpdateWbp={handleUpdateWbp}
          onToggleWbpStatus={handleToggleWbpStatus}
          onAddNomorTelepon={handleAddNomorTelepon}
          onUpdateNomorTelepon={handleUpdateNomorTelepon}
          onToggleNomorTelepon={handleToggleNomorTelepon}
          onOpenKartu={handleOpenKartuForWbp}
          externalCreateTrigger={0}
        />
      )}

      {activePage === 'kartu' && (
        <KartuQrPage
          wbpList={wbpList}
          namaInstansi={pengaturan.namaInstansi}
          initialSelectedWbpId={selectedKartuWbpId}
        />
      )}

      {activePage === 'riwayat' && (
        <RiwayatPage
          transaksiList={transaksiList}
          petugasList={pengaturan.daftarPetugas}
          dataLoading={dataLoading}
          onDeleteTransaksi={handleDeleteTransaksi}
          onNavigate={handleNavigate}
        />
      )}

      {activePage === 'laporan' && (
        <LaporanPage
          transaksiList={transaksiList}
          namaInstansi={pengaturan.namaInstansi}
          dataLoading={dataLoading}
        />
      )}

      {activePage === 'pengaturan' && (
        <PengaturanPage
          pengaturan={pengaturan}
          hasAnyData={wbpList.length > 0 || transaksiList.length > 0}
          pageScale={pageScale}
          onChangePageScale={handleChangePageScale}
          onSavePengaturan={handleSavePengaturan}
          onSeedInitialData={handleSeedInitialData}
        />
      )}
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
