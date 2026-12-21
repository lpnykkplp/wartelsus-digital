import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  Eye,
  History,
  Lock,
  Phone,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  countTransaksiByFilter,
  fetchAuditLogsPage,
  fetchTransaksiPage,
  normalizePhoneNumber,
} from '../services/firestoreService';
import {
  AuditActionType,
  AuditLogRecord,
  NavPage,
  TransaksiWartelsus,
} from '../types';
import {
  formatTanggalID,
  formatTimestampID,
  getLocalTodayISO,
  offsetDateISO,
} from '../utils/formatters';

interface RiwayatPageProps {
  transaksiList: TransaksiWartelsus[];
  blokList: string[];
  petugasList: string[];
  dataLoading: boolean;
  actionPinEnabled: boolean;
  onDeleteTransaksi: (id: string) => Promise<boolean>;
  onNavigate: (page: NavPage) => void;
}

type PeriodeShortcut = 'semua' | 'hari' | 'minggu' | 'bulan' | 'kustom';
type RiwayatTab = 'transaksi' | 'audit';
const PAGE_SIZE_OPTIONS = [50, 100, 250] as const;

const AUDIT_ACTION_META: Record<
  AuditActionType,
  { label: string; badgeClass: string }
> = {
  HAPUS_TRANSAKSI: {
    label: 'Hapus Transaksi',
    badgeClass: 'bg-[#FDF2F2] border-[#EAB8B8] text-[#8F1D1D]',
  },
  NONAKTIFKAN_WBP: {
    label: 'Nonaktifkan WBP',
    badgeClass: 'bg-[#FDF2F2] border-[#EAB8B8] text-[#8F1D1D]',
  },
  AKTIFKAN_WBP: {
    label: 'Aktifkan WBP',
    badgeClass: 'bg-[#EEF5F1] border-[#BBD6C6] text-[#165B38]',
  },
  UBAH_PENGATURAN: {
    label: 'Ubah Pengaturan',
    badgeClass: 'bg-[#F3F2EE] border-[#D4D4CF] text-[#111111]',
  },
  IMPORT_WBP: {
    label: 'Import Massal WBP',
    badgeClass: 'bg-[#EEF5F1] border-[#BBD6C6] text-[#165B38]',
  },
};

export function RiwayatPage({
  transaksiList,
  blokList,
  petugasList,
  dataLoading,
  actionPinEnabled,
  onDeleteTransaksi,
  onNavigate,
}: RiwayatPageProps) {
  const [activeTab, setActiveTab] = useState<RiwayatTab>('transaksi');
  const [searchWbp, setSearchWbp] = useState('');
  const [filterPhone, setFilterPhone] = useState('');
  const [filterBlok, setFilterBlok] = useState<string>('Semua');
  const [filterPeriode, setFilterPeriode] = useState<PeriodeShortcut>('semua');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterPetugas, setFilterPetugas] = useState<string>('Semua');
  const [pageSize, setPageSize] = useState<number>(50);

  // Server-backed paginated history state
  const [pagedRows, setPagedRows] = useState<TransaksiWartelsus[]>([]);
  const [cursorDoc, setCursorDoc] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [totalServerCount, setTotalServerCount] = useState<number | null>(null);
  const [fetchingPage, setFetchingPage] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [hasServerLoaded, setHasServerLoaded] = useState(false);
  const [deletedIds, setDeletedIds] = useState<Set<string>>(() => new Set());
  const requestIdRef = useRef(0);

  // Audit Log state
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [auditCursor, setAuditCursor] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [auditHasMore, setAuditHasMore] = useState(false);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditLoadingMore, setAuditLoadingMore] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditLoadedOnce, setAuditLoadedOnce] = useState(false);
  const [auditActionFilter, setAuditActionFilter] = useState<
    'Semua' | AuditActionType
  >('Semua');

  const [detailTrx, setDetailTrx] = useState<TransaksiWartelsus | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const todayISO = getLocalTodayISO();
  const sevenDaysAgoISO = offsetDateISO(6);
  const currentMonthStartISO = `${todayISO.slice(0, 7)}-01`;

  const activeDateRange = useMemo<{
    start?: string;
    end?: string;
    invalid: boolean;
  }>(() => {
    if (filterPeriode === 'hari') {
      return { start: todayISO, end: todayISO, invalid: false };
    }
    if (filterPeriode === 'minggu') {
      return { start: sevenDaysAgoISO, end: todayISO, invalid: false };
    }
    if (filterPeriode === 'bulan') {
      return { start: currentMonthStartISO, end: todayISO, invalid: false };
    }
    if (filterPeriode === 'kustom') {
      if (dateFrom && dateTo && dateFrom > dateTo) {
        return { start: dateFrom, end: dateTo, invalid: true };
      }
      return {
        start: dateFrom || undefined,
        end: dateTo || undefined,
        invalid: false,
      };
    }
    return { start: undefined, end: undefined, invalid: false };
  }, [
    filterPeriode,
    dateFrom,
    dateTo,
    todayISO,
    sevenDaysAgoISO,
    currentMonthStartISO,
  ]);

  const loadFirstPage = useCallback(async () => {
    const reqId = ++requestIdRef.current;

    if (activeDateRange.invalid) {
      setPagedRows([]);
      setCursorDoc(null);
      setHasMore(false);
      setTotalServerCount(0);
      setFetchingPage(false);
      setHasServerLoaded(true);
      setRangeError('Tanggal awal tidak boleh lebih besar dari tanggal akhir.');
      return;
    }

    setFetchingPage(true);
    setRangeError(null);

    try {
      const [pageResult, countResult] = await Promise.all([
        fetchTransaksiPage({
          pageSize,
          startDate: activeDateRange.start,
          endDate: activeDateRange.end,
          cursor: null,
        }),
        countTransaksiByFilter(activeDateRange.start, activeDateRange.end),
      ]);

      if (reqId !== requestIdRef.current) return;
      setPagedRows(pageResult.rows);
      setCursorDoc(pageResult.lastDoc);
      setHasMore(pageResult.hasMore);
      setTotalServerCount(countResult);
      setHasServerLoaded(true);
      setDeletedIds(new Set());
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setRangeError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat riwayat dari Cloud Firestore.'
      );
    } finally {
      if (reqId === requestIdRef.current) {
        setFetchingPage(false);
      }
    }
  }, [activeDateRange.start, activeDateRange.end, activeDateRange.invalid, pageSize]);

  useEffect(() => {
    void loadFirstPage();
  }, [loadFirstPage]);

  const handleLoadMore = async () => {
    if (!cursorDoc || loadingMore || fetchingPage || activeDateRange.invalid) {
      return;
    }
    const reqId = requestIdRef.current;
    setLoadingMore(true);
    setRangeError(null);

    try {
      const next = await fetchTransaksiPage({
        pageSize,
        startDate: activeDateRange.start,
        endDate: activeDateRange.end,
        cursor: cursorDoc,
      });
      if (reqId !== requestIdRef.current) return;

      setPagedRows((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const merged = [...prev];
        for (const row of next.rows) {
          if (!seen.has(row.id)) {
            merged.push(row);
            seen.add(row.id);
          }
        }
        return merged;
      });
      setCursorDoc(next.lastDoc);
      setHasMore(next.hasMore);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setRangeError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat halaman riwayat berikutnya.'
      );
    } finally {
      if (reqId === requestIdRef.current) {
        setLoadingMore(false);
      }
    }
  };

  // Merge live snapshot items (for instant feedback on newly added records)
  // with server-paginated history rows without duplicates or resurrecting deleted rows.
  const sourceList = useMemo(() => {
    if (!hasServerLoaded) {
      return transaksiList.filter((t) => !deletedIds.has(t.id));
    }

    const byId = new Map<string, TransaksiWartelsus>();
    for (const row of pagedRows) {
      if (!deletedIds.has(row.id)) {
        byId.set(row.id, row);
      }
    }

    for (const liveRow of transaksiList) {
      if (deletedIds.has(liveRow.id)) continue;
      const inRange =
        (!activeDateRange.start || liveRow.tanggal >= activeDateRange.start) &&
        (!activeDateRange.end || liveRow.tanggal <= activeDateRange.end);
      if (inRange) {
        byId.set(liveRow.id, liveRow);
      }
    }

    return Array.from(byId.values()).sort((a, b) => {
      const dateCmp = b.tanggal.localeCompare(a.tanggal);
      if (dateCmp !== 0) return dateCmp;
      const timeA = a.createdAtIso || a.tanggal;
      const timeB = b.createdAtIso || b.tanggal;
      if (timeB !== timeA) return timeB.localeCompare(timeA);
      return b.id.localeCompare(a.id);
    });
  }, [hasServerLoaded, pagedRows, transaksiList, deletedIds, activeDateRange]);

  const loadAuditLogsFirstPage = useCallback(async () => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const res = await fetchAuditLogsPage(50, null);
      setAuditLogs(res.rows);
      setAuditCursor(res.lastDoc);
      setAuditHasMore(res.hasMore);
      setAuditLoadedOnce(true);
    } catch (err) {
      setAuditError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat Audit Log dari Cloud Firestore.'
      );
    } finally {
      setAuditLoading(false);
    }
  }, []);

  const handleLoadMoreAuditLogs = async () => {
    if (!auditCursor || auditLoadingMore || auditLoading) return;
    setAuditLoadingMore(true);
    setAuditError(null);
    try {
      const res = await fetchAuditLogsPage(50, auditCursor);
      setAuditLogs((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const merged = [...prev];
        for (const row of res.rows) {
          if (!seen.has(row.id)) {
            merged.push(row);
            seen.add(row.id);
          }
        }
        return merged;
      });
      setAuditCursor(res.lastDoc);
      setAuditHasMore(res.hasMore);
    } catch (err) {
      setAuditError(
        err instanceof Error
          ? err.message
          : 'Gagal memuat Audit Log berikutnya.'
      );
    } finally {
      setAuditLoadingMore(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'audit' && !auditLoadedOnce) {
      void loadAuditLogsFirstPage();
    }
  }, [activeTab, auditLoadedOnce, loadAuditLogsFirstPage]);

  const filteredAuditLogs = useMemo(() => {
    if (auditActionFilter === 'Semua') return auditLogs;
    return auditLogs.filter((log) => log.action === auditActionFilter);
  }, [auditLogs, auditActionFilter]);

  const effectiveBlokList = useMemo(
    () =>
      Array.from(
        new Set([...blokList, ...sourceList.map((t) => t.blok)])
      ).filter(Boolean),
    [blokList, sourceList]
  );

  const availablePetugas = useMemo(() => {
    const set = new Set<string>(petugasList);
    for (const t of sourceList) {
      if (t.petugas) set.add(t.petugas);
    }
    return Array.from(set);
  }, [petugasList, sourceList]);

  const filteredTransaksi = useMemo(() => {
    const qWbp = searchWbp.trim().toLowerCase();
    const qPhoneRaw = filterPhone.trim().toLowerCase();
    const qPhoneNorm = normalizePhoneNumber(filterPhone);

    return sourceList.filter((t) => {
      const matchBlok = filterBlok === 'Semua' || t.blok === filterBlok;
      const matchPetugas =
        filterPetugas === 'Semua' || t.petugas === filterPetugas;

      const matchTanggal =
        (!activeDateRange.start || t.tanggal >= activeDateRange.start) &&
        (!activeDateRange.end || t.tanggal <= activeDateRange.end);

      const matchWbp =
        !qWbp ||
        t.namaWbp.toLowerCase().includes(qWbp) ||
        t.wbpId.toLowerCase().includes(qWbp) ||
        t.noRegistrasi.toLowerCase().includes(qWbp) ||
        t.id.toLowerCase().includes(qWbp);

      const trxPhoneNorm = normalizePhoneNumber(t.nomorTujuan);
      const matchPhone =
        !qPhoneRaw ||
        t.nomorTujuan.toLowerCase().includes(qPhoneRaw) ||
        (qPhoneNorm.length > 0 && trxPhoneNorm.includes(qPhoneNorm)) ||
        t.nomorTeleponId.toLowerCase().includes(qPhoneRaw) ||
        t.namaPenerima.toLowerCase().includes(qPhoneRaw);

      return matchBlok && matchPetugas && matchTanggal && matchWbp && matchPhone;
    });
  }, [
    sourceList,
    searchWbp,
    filterPhone,
    filterBlok,
    filterPetugas,
    activeDateRange,
  ]);

  const hasActiveFilter =
    searchWbp.trim() !== '' ||
    filterPhone.trim() !== '' ||
    filterBlok !== 'Semua' ||
    filterPeriode !== 'semua' ||
    filterPetugas !== 'Semua';

  const resetFilters = () => {
    setSearchWbp('');
    setFilterPhone('');
    setFilterBlok('Semua');
    setFilterPeriode('semua');
    setDateFrom('');
    setDateTo('');
    setFilterPetugas('Semua');
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      const deleted = await onDeleteTransaksi(id);
      if (deleted) {
        setDeletedIds((prev) => {
          const next = new Set(prev);
          next.add(id);
          return next;
        });
        setPagedRows((prev) => prev.filter((item) => item.id !== id));
        setTotalServerCount((prev) => (prev !== null ? Math.max(0, prev - 1) : prev));
        setConfirmDeleteId(null);
        if (detailTrx?.id === id) setDetailTrx(null);
        if (auditLoadedOnce) {
          void loadAuditLogsFirstPage();
        }
      } else {
        setConfirmDeleteId(null);
      }
    } catch {
      // Ditangani oleh banner error global di App
    } finally {
      setDeletingId(null);
    }
  };

  const displayedTotalLabel =
    totalServerCount !== null ? `${totalServerCount}` : `${sourceList.length}`;

  const isBusyInitial = (dataLoading && sourceList.length === 0) || fetchingPage;

  return (
    <div className="space-y-6">
      {/* Swiss Editorial Underline Tabs: Riwayat vs Audit Log */}
      <div
        role="tablist"
        aria-label="Bagian riwayat dan audit log"
        className="flex items-center gap-6 border-b border-[#D4D4CF] overflow-x-auto"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'transaksi'}
          onClick={() => setActiveTab('transaksi')}
          className={`inline-flex items-center gap-2 pb-3 pt-1 text-xs sm:text-sm font-medium border-b-2 -mb-px whitespace-nowrap shrink-0 transition-colors ${
            activeTab === 'transaksi'
              ? 'border-[#C92A2A] text-[#111111] font-semibold'
              : 'border-transparent text-[#5C5C5C] hover:text-[#111111]'
          }`}
        >
          <History className="w-4 h-4" />
          <span className="font-mono text-[11px] opacity-70">01 /</span>
          <span>Riwayat Penggunaan</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'audit'}
          onClick={() => setActiveTab('audit')}
          className={`inline-flex items-center gap-2 pb-3 pt-1 text-xs sm:text-sm font-medium border-b-2 -mb-px whitespace-nowrap shrink-0 transition-colors ${
            activeTab === 'audit'
              ? 'border-[#C92A2A] text-[#111111] font-semibold'
              : 'border-transparent text-[#5C5C5C] hover:text-[#111111]'
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          <span className="font-mono text-[11px] opacity-70">02 /</span>
          <span>Audit Log &amp; Alasan</span>
        </button>
      </div>

      {activeTab === 'audit' ? (
        <div className="space-y-6">
          <section className="swiss-panel p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#111111] leading-tight">
                Jejak Audit &amp; Alasan Tindakan
              </h2>
              <p className="mt-1 text-xs text-[#5C5C5C]">
                Catatan permanen yang tidak dapat diubah atau dihapus untuk
                setiap penghapusan transaksi, perubahan status WBP, import
                massal, dan perubahan pengaturan.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <select
                aria-label="Filter jenis aksi audit"
                value={auditActionFilter}
                onChange={(e) =>
                  setAuditActionFilter(
                    e.target.value as 'Semua' | AuditActionType
                  )
                }
                className="h-10 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-xs sm:text-sm text-[#111111] focus:outline-none focus:border-[#111111]"
              >
                <option value="Semua">Semua Aksi</option>
                <option value="HAPUS_TRANSAKSI">Hapus Transaksi</option>
                <option value="NONAKTIFKAN_WBP">Nonaktifkan WBP</option>
                <option value="AKTIFKAN_WBP">Aktifkan WBP</option>
                <option value="UBAH_PENGATURAN">Ubah Pengaturan</option>
                <option value="IMPORT_WBP">Import Massal WBP</option>
              </select>

              <button
                type="button"
                disabled={auditLoading}
                onClick={() => void loadAuditLogsFirstPage()}
                className="h-10 inline-flex items-center gap-1.5 px-3.5 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] disabled:opacity-50 text-xs font-medium text-[#111111] transition-colors"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${auditLoading ? 'animate-spin' : ''}`}
                />
                <span>Perbarui</span>
              </button>
            </div>
          </section>

          {auditError && (
            <div className="p-3.5 bg-[#FDF2F2] border border-[#EAB8B8] text-xs text-[#8F1D1D] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#C92A2A]" />
              <span>{auditError}</span>
            </div>
          )}

          <section className="swiss-panel overflow-hidden">
            {auditLoading && auditLogs.length === 0 ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-12 bg-[#F3F2EE] animate-pulse" />
                ))}
              </div>
            ) : filteredAuditLogs.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-2">
                <p className="text-sm font-semibold text-[#111111]">
                  Belum ada catatan audit log
                </p>
                <p className="text-xs text-[#5C5C5C]">
                  {auditActionFilter !== 'Semua'
                    ? 'Tidak ada catatan untuk jenis aksi yang dipilih.'
                    : 'Setiap tindakan sensitif seperti penghapusan transaksi atau nonaktif WBP akan otomatis tercatat di sini beserta alasannya.'}
                </p>
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F3F2EE] border-b-2 border-[#111111] text-xs font-semibold text-[#111111]">
                        <th className="py-3 px-6 whitespace-nowrap">Waktu</th>
                        <th className="py-3 px-4 whitespace-nowrap">Aksi</th>
                        <th className="py-3 px-4 whitespace-nowrap">Target</th>
                        <th className="py-3 px-4">Alasan</th>
                        <th className="py-3 px-4 whitespace-nowrap">Petugas</th>
                        <th className="py-3 px-6">Detail</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E8E4] text-sm">
                      {filteredAuditLogs.map((log) => {
                        const meta =
                          AUDIT_ACTION_META[log.action] ??
                          AUDIT_ACTION_META.UBAH_PENGATURAN;
                        return (
                          <tr
                            key={log.id}
                            className="hover:bg-[#F3F2EE]/50 transition-colors align-top"
                          >
                            <td className="py-3.5 px-6 font-mono text-xs text-[#5C5C5C] tabular-nums whitespace-nowrap">
                              {formatTimestampID(
                                log.createdAtIso,
                                log.createdAtIso?.slice(0, 10) || todayISO
                              )}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`inline-flex px-2 py-0.5 text-[11px] font-medium border rounded-[2px] ${meta.badgeClass}`}
                              >
                                {meta.label}
                              </span>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-medium text-[#111111]">
                                {log.targetLabel}
                              </div>
                              <div className="font-mono text-[11px] text-[#5C5C5C] tabular-nums">
                                {log.targetId}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs sm:text-sm text-[#111111] max-w-xs">
                              {log.reason || '-'}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#404040] whitespace-nowrap">
                              {log.petugas}
                            </td>
                            <td className="py-3.5 px-6 text-xs text-[#5C5C5C] max-w-xs">
                              {log.metadata || '-'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden divide-y divide-[#E8E8E4]">
                  {filteredAuditLogs.map((log) => {
                    const meta =
                      AUDIT_ACTION_META[log.action] ??
                      AUDIT_ACTION_META.UBAH_PENGATURAN;
                    return (
                      <div key={log.id} className="p-4 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex px-2 py-0.5 text-[11px] font-medium border rounded-[2px] ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <span className="font-mono text-[11px] text-[#5C5C5C] tabular-nums">
                            {formatTimestampID(
                              log.createdAtIso,
                              log.createdAtIso?.slice(0, 10) || todayISO
                            )}
                          </span>
                        </div>
                        <div className="text-sm font-semibold text-[#111111]">
                          {log.targetLabel}
                        </div>
                        <div className="font-mono text-[11px] text-[#5C5C5C] tabular-nums">
                          ID: {log.targetId} · Petugas: {log.petugas}
                        </div>
                        <div className="p-2.5 bg-[#FAFAF8] border border-[#E8E8E4] text-xs text-[#111111]">
                          <span className="font-semibold">Alasan:</span>{' '}
                          {log.reason || '-'}
                        </div>
                        {log.metadata && (
                          <div className="text-xs text-[#5C5C5C]">
                            {log.metadata}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="px-6 py-4 bg-[#FAFAF8] border-t border-[#D4D4CF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="font-mono text-xs text-[#5C5C5C] tabular-nums">
                    Menampilkan {filteredAuditLogs.length} dari{' '}
                    {auditLogs.length} log dimuat.
                    {!auditHasMore &&
                      auditLogs.length > 0 &&
                      ' Semua audit log telah ditampilkan.'}
                  </p>

                  {auditHasMore && (
                    <button
                      type="button"
                      disabled={auditLoadingMore}
                      onClick={() => void handleLoadMoreAuditLogs()}
                      className="min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] disabled:opacity-50 text-white text-xs font-medium transition-colors"
                    >
                      <ChevronDown className="w-4 h-4" />
                      <span>
                        {auditLoadingMore
                          ? 'Memuat Audit Log...'
                          : 'Muat Lebih Banyak (+50)'}
                      </span>
                    </button>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      ) : (
        <>
      {/* Filter Controls */}
      <section className="swiss-panel p-5 sm:p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3">
          {/* Pencarian Nama WBP */}
          <div className="lg:col-span-4 relative">
            <Search className="w-4 h-4 text-[#5C5C5C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchWbp}
              onChange={(e) => setSearchWbp(e.target.value)}
              placeholder="Cari nama WBP, ID WBP, atau ID transaksi..."
              aria-label="Cari nama WBP atau ID transaksi"
              className="w-full h-11 pl-10 pr-4 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] placeholder:text-[#737373] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111] transition-colors"
            />
          </div>

          {/* Filter Nomor Telepon */}
          <div className="lg:col-span-3 relative">
            <Phone className="w-4 h-4 text-[#5C5C5C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filterPhone}
              onChange={(e) => setFilterPhone(e.target.value)}
              placeholder="Filter nomor telepon / pemilik..."
              aria-label="Filter nomor telepon"
              className="w-full h-11 pl-10 pr-4 rounded-[2px] border border-[#D4D4CF] bg-white text-sm font-mono tabular-nums text-[#111111] placeholder:font-sans placeholder:text-[#737373] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111] transition-colors"
            />
          </div>

          {/* Filter Blok */}
          <div className="lg:col-span-2">
            <select
              aria-label="Filter blok hunian"
              value={filterBlok}
              onChange={(e) => setFilterBlok(e.target.value)}
              className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111] transition-colors"
            >
              <option value="Semua">Semua Blok</option>
              {effectiveBlokList.map((b) => (
                <option key={b} value={b}>
                  Blok {b}
                </option>
              ))}
            </select>
          </div>

          {/* Filter Petugas */}
          <div className="lg:col-span-3">
            <select
              aria-label="Filter petugas pencatat"
              value={filterPetugas}
              onChange={(e) => setFilterPetugas(e.target.value)}
              className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111] transition-colors"
            >
              <option value="Semua">Semua Petugas</option>
              {availablePetugas.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Filter Tanggal & Kontrol Muatan */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-3 border-t border-[#E8E8E4]">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filter cepat tanggal"
              className="inline-flex flex-wrap items-center gap-0.5 p-0.5 bg-[#F3F2EE] border border-[#D4D4CF] rounded-[2px]"
            >
              {(
                [
                  { id: 'semua', label: 'Semua Arsip' },
                  { id: 'hari', label: 'Hari Ini' },
                  { id: 'minggu', label: '7 Hari' },
                  { id: 'bulan', label: 'Bulan Ini' },
                  { id: 'kustom', label: 'Pilih Tanggal' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilterPeriode(opt.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-[2px] transition-colors whitespace-nowrap ${
                    filterPeriode === opt.id
                      ? 'bg-[#111111] text-white'
                      : 'text-[#404040] hover:text-[#111111]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {filterPeriode === 'kustom' && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-[#5C5C5C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    aria-label="Dari tanggal"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    className="h-10 pl-8 pr-3 rounded-[2px] border border-[#D4D4CF] bg-white text-xs sm:text-sm text-[#111111] tabular-nums focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                  />
                </div>
                <span className="text-xs text-[#5C5C5C]">s/d</span>
                <div className="relative">
                  <Calendar className="w-3.5 h-3.5 text-[#5C5C5C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="date"
                    aria-label="Sampai tanggal"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    className="h-10 pl-8 pr-3 rounded-[2px] border border-[#D4D4CF] bg-white text-xs sm:text-sm text-[#111111] tabular-nums focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between xl:justify-end gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs text-[#5C5C5C]">
              <span>Per muatan:</span>
              <select
                aria-label="Jumlah data per muatan"
                value={pageSize}
                onChange={(e) => setPageSize(Number(e.target.value))}
                className="h-9 px-2 rounded-[2px] border border-[#D4D4CF] bg-white font-mono text-xs text-[#111111] focus:outline-none focus:border-[#111111]"
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => void loadFirstPage()}
              disabled={fetchingPage}
              title="Muat ulang data dari Cloud Firestore"
              className="h-9 inline-flex items-center gap-1.5 px-3 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] disabled:opacity-50 text-xs font-medium text-[#111111] transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${fetchingPage ? 'animate-spin' : ''}`}
              />
              <span>Perbarui</span>
            </button>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#C92A2A] hover:underline whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Status Bar Riwayat & PIN */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E8E8E4] text-xs">
          <p className="font-mono text-[#5C5C5C] tabular-nums">
            Menampilkan <strong className="text-[#111111]">{filteredTransaksi.length}</strong>{' '}
            dari <strong className="text-[#111111]">{sourceList.length}</strong>{' '}
            dimuat · Total arsip di rentang ini:{' '}
            <strong className="text-[#111111]">{displayedTotalLabel}</strong>
          </p>
          {actionPinEnabled && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#165B38]">
              <Lock className="w-3 h-3" />
              <span>Hapus riwayat dilindungi PIN</span>
            </span>
          )}
        </div>
      </section>

      {rangeError && (
        <div className="p-3.5 bg-[#FDF2F2] border border-[#EAB8B8] text-xs text-[#8F1D1D] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#C92A2A]" />
          <span>{rangeError}</span>
        </div>
      )}

      {/* Tabel Riwayat Transaksi */}
      <section className="swiss-panel overflow-hidden">
        {isBusyInitial ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-[#F3F2EE] animate-pulse" />
            ))}
          </div>
        ) : filteredTransaksi.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-3">
            <p className="text-sm font-semibold text-[#111111]">
              Tidak ada transaksi yang sesuai filter
            </p>
            <p className="text-xs text-[#5C5C5C] max-w-md mx-auto">
              {hasMore
                ? 'Masih ada arsip lebih lama di Cloud Firestore yang belum dimuat. Klik Muat Lebih Banyak atau ubah filter tanggal.'
                : 'Ubah kata kunci pencarian, tanggal, blok, atau nomor telepon, atau mulai pencatatan baru.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {hasMore && (
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => void handleLoadMore()}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-5 py-2 rounded-[2px] border border-[#111111] bg-white hover:bg-[#111111] hover:text-white text-[#111111] text-xs font-medium disabled:opacity-50 transition-colors"
                >
                  <ChevronDown className="w-4 h-4" />
                  <span>
                    {loadingMore
                      ? 'Memuat Arsip...'
                      : `Muat Lebih Banyak (+${pageSize})`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('scan')}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-5 py-2 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] text-white text-xs font-medium transition-colors"
              >
                <ScanLine className="w-4 h-4" />
                <span>Buka Scan QR</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop Table (TANPA kolom durasi) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F3F2EE] border-b-2 border-[#111111] text-xs font-semibold text-[#111111]">
                    <th className="py-3 px-6 whitespace-nowrap">
                      ID Transaksi
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap">
                      Tanggal &amp; Waktu
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap">WBP</th>
                    <th className="py-3 px-4 whitespace-nowrap">
                      Blok / Kamar
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap">
                      Nomor Telepon
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap">
                      Pemilik Nomor
                    </th>
                    <th className="py-3 px-4 whitespace-nowrap">Petugas</th>
                    <th className="py-3 px-6 text-right whitespace-nowrap">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E8E4] text-sm">
                  {filteredTransaksi.map((trx) => (
                    <tr
                      key={trx.id}
                      onClick={() => setDetailTrx(trx)}
                      className="hover:bg-[#F3F2EE]/60 transition-colors cursor-pointer"
                    >
                      <td className="py-3.5 px-6 font-mono text-xs font-semibold text-[#111111] tabular-nums whitespace-nowrap">
                        {trx.id}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#5C5C5C] tabular-nums whitespace-nowrap">
                        {formatTimestampID(trx.createdAtIso, trx.tanggal)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-[#111111]">
                          {trx.namaWbp}
                        </div>
                        <div className="font-mono text-xs text-[#5C5C5C] tabular-nums">
                          {trx.wbpId}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#404040] tabular-nums whitespace-nowrap">
                        Blok {trx.blok} · {trx.kamar}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#111111] tabular-nums whitespace-nowrap">
                        {trx.nomorTujuan}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-[#111111]">
                          {trx.namaPenerima}
                        </div>
                        <div className="text-xs text-[#5C5C5C]">
                          {trx.hubungan}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#5C5C5C] whitespace-nowrap">
                        {trx.petugas}
                      </td>
                      <td
                        className="py-3.5 px-6 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailTrx(trx)}
                            title="Detail Transaksi"
                            aria-label={`Detail ${trx.id}`}
                            className="p-2 rounded-[2px] text-[#5C5C5C] hover:text-[#111111] hover:bg-[#E8E8E4] transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {confirmDeleteId === trx.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={deletingId === trx.id}
                                onClick={() => void handleDelete(trx.id)}
                                className="px-2.5 py-1 rounded-[2px] bg-[#C92A2A] hover:bg-[#A51E1E] text-white text-xs font-medium disabled:opacity-60 transition-colors"
                              >
                                {deletingId === trx.id ? '...' : 'Hapus'}
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === trx.id}
                                onClick={() => setConfirmDeleteId(null)}
                                className="p-1 rounded-[2px] text-[#5C5C5C] hover:text-[#111111]"
                                aria-label="Batal hapus"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(trx.id)}
                              title={
                                actionPinEnabled
                                  ? 'Hapus Transaksi (memerlukan PIN)'
                                  : 'Hapus Transaksi'
                              }
                              aria-label={`Hapus ${trx.id}`}
                              className="p-2 rounded-[2px] text-[#737373] hover:text-[#C92A2A] hover:bg-[#FDF2F2] transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List (TANPA durasi) */}
            <div className="md:hidden divide-y divide-[#E8E8E4]">
              {filteredTransaksi.map((trx) => (
                <div key={trx.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#111111] tabular-nums">
                      {trx.id}
                    </span>
                    <span className="font-mono text-xs text-[#5C5C5C] tabular-nums">
                      {formatTimestampID(trx.createdAtIso, trx.tanggal)}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-[#111111]">
                    {trx.namaWbp}
                  </div>
                  <div className="text-xs text-[#404040] tabular-nums">
                    Blok {trx.blok} · {trx.kamar} ·{' '}
                    <span className="font-mono text-[#111111]">
                      {trx.nomorTujuan}
                    </span>
                  </div>
                  <div className="text-xs text-[#5C5C5C]">
                    Pemilik: {trx.namaPenerima} ({trx.hubungan}) · {trx.petugas}
                  </div>
                  <div className="pt-1 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailTrx(trx)}
                      className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[2px] border border-[#D4D4CF] text-xs font-medium text-[#111111] hover:border-[#111111] hover:bg-[#F3F2EE] transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Detail Transaksi</span>
                    </button>
                    <button
                      type="button"
                      disabled={deletingId === trx.id}
                      onClick={() => {
                        if (confirmDeleteId === trx.id) {
                          void handleDelete(trx.id);
                        } else {
                          setConfirmDeleteId(trx.id);
                        }
                      }}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-[2px] text-xs font-medium transition-colors ${
                        confirmDeleteId === trx.id
                          ? 'bg-[#C92A2A] hover:bg-[#A51E1E] text-white'
                          : 'border border-[#EAB8B8] bg-[#FDF2F2] text-[#8F1D1D] hover:bg-[#C92A2A] hover:text-white'
                      }`}
                    >
                      {confirmDeleteId === trx.id ? (
                        deletingId === trx.id ? '...' : 'Konfirmasi'
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {confirmDeleteId === trx.id && (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        aria-label="Batal hapus"
                        className="min-h-[40px] px-2.5 rounded-[2px] border border-[#D4D4CF] text-[#5C5C5C] hover:text-[#111111]"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Footer Pagination Control */}
            <div className="px-6 py-4 bg-[#FAFAF8] border-t border-[#D4D4CF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="font-mono text-xs text-[#5C5C5C] tabular-nums">
                {sourceList.length} catatan telah dimuat
                {totalServerCount !== null ? ` dari ${totalServerCount} total arsip` : ''}.
                {!hasMore && sourceList.length > 0 && ' Semua arsip pada rentang ini telah ditampilkan.'}
              </p>

              {hasMore && (
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => void handleLoadMore()}
                  className="min-h-[42px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] disabled:opacity-50 text-white text-xs font-medium transition-colors"
                >
                  <ChevronDown className="w-4 h-4" />
                  <span>
                    {loadingMore
                      ? 'Memuat Riwayat Lebih Lama...'
                      : `Muat Lebih Banyak (+${pageSize})`}
                  </span>
                </button>
              )}
            </div>
          </>
        )}
      </section>

      {/* Detail Transaksi Modal */}
      {detailTrx && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-detail-title"
          className="fixed inset-0 z-50 bg-[#111111]/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-md border border-[#111111] border-t-4 border-t-[#111111] shadow-[0_20px_50px_rgba(17,17,17,0.18)] overflow-hidden max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-[#D4D4CF] flex items-center justify-between">
              <div>
                <h2
                  id="modal-detail-title"
                  className="font-editorial text-2xl font-semibold text-[#111111] leading-tight"
                >
                  Detail Transaksi Wartelsus
                </h2>
                <p className="font-mono text-xs text-[#C92A2A] tabular-nums mt-0.5">
                  {detailTrx.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTrx(null)}
                aria-label="Tutup detail"
                className="p-2 rounded-[2px] text-[#5C5C5C] hover:text-[#111111] hover:bg-[#F3F2EE] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <dl className="p-6 space-y-3.5 text-sm overflow-y-auto">
              <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E8E8E4]">
                <dt className="text-[#5C5C5C]">Tanggal Transaksi</dt>
                <dd className="font-medium text-[#111111] tabular-nums text-right">
                  {formatTanggalID(detailTrx.tanggal)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E8E8E4]">
                <dt className="text-[#5C5C5C]">Timestamp Tercatat</dt>
                <dd className="font-mono text-xs font-medium text-[#111111] tabular-nums text-right">
                  {formatTimestampID(detailTrx.createdAtIso, detailTrx.tanggal)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E8E8E4]">
                <dt className="text-[#5C5C5C]">ID &amp; Nama WBP</dt>
                <dd className="font-medium text-[#111111] text-right">
                  <span className="font-mono text-xs text-[#5C5C5C]">
                    {detailTrx.wbpId}
                  </span>{' '}
                  · {detailTrx.namaWbp}
                </dd>
              </div>
              <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E8E8E4]">
                <dt className="text-[#5C5C5C]">No. Registrasi</dt>
                <dd className="font-mono text-xs font-medium text-[#111111] tabular-nums text-right">
                  {detailTrx.noRegistrasi}
                </dd>
              </div>
              <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E8E8E4]">
                <dt className="text-[#5C5C5C]">Blok / Kamar</dt>
                <dd className="font-medium text-[#111111] tabular-nums text-right">
                  Blok {detailTrx.blok} · {detailTrx.kamar}
                </dd>
              </div>
              <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E8E8E4]">
                <dt className="text-[#5C5C5C]">ID &amp; Nomor Telepon</dt>
                <dd className="font-mono text-xs font-medium text-[#111111] tabular-nums text-right">
                  {detailTrx.nomorTeleponId
                    ? `${detailTrx.nomorTeleponId} · `
                    : ''}
                  {detailTrx.nomorTujuan}
                </dd>
              </div>
              <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E8E8E4]">
                <dt className="text-[#5C5C5C]">Pemilik Nomor</dt>
                <dd className="font-medium text-[#111111] text-right">
                  {detailTrx.namaPenerima} ({detailTrx.hubungan})
                </dd>
              </div>
              <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E8E8E4]">
                <dt className="text-[#5C5C5C]">Petugas Pencatat</dt>
                <dd className="font-medium text-[#111111] text-right">
                  {detailTrx.petugas}
                </dd>
              </div>
              {detailTrx.createdByUid && (
                <div className="flex justify-between gap-4 pb-2.5 border-b border-[#E8E8E4]">
                  <dt className="text-[#5C5C5C]">UID Admin</dt>
                  <dd className="font-mono text-xs text-[#404040] text-right break-all">
                    {detailTrx.createdByUid}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-[#5C5C5C] mb-1">Keterangan</dt>
                <dd className="text-sm text-[#111111]">
                  {detailTrx.keterangan || '-'}
                </dd>
              </div>
            </dl>

            <div className="px-6 py-4 bg-[#FAFAF8] border-t border-[#D4D4CF] flex items-center justify-between gap-2">
              {confirmDeleteId === detailTrx.id ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={deletingId === detailTrx.id}
                    onClick={() => void handleDelete(detailTrx.id)}
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] bg-[#C92A2A] hover:bg-[#A51E1E] text-white text-xs font-medium disabled:opacity-50 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {deletingId === detailTrx.id
                        ? 'Menghapus...'
                        : 'Ya, Hapus Catatan'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === detailTrx.id}
                    onClick={() => setConfirmDeleteId(null)}
                    className="min-h-[42px] px-3 py-2 rounded-[2px] border border-[#D4D4CF] bg-white text-xs font-medium text-[#404040] hover:text-[#111111]"
                  >
                    Batal
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={deletingId === detailTrx.id}
                  onClick={() => setConfirmDeleteId(detailTrx.id)}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] border border-[#EAB8B8] bg-[#FDF2F2] hover:bg-[#C92A2A] text-[#8F1D1D] hover:text-white text-xs font-medium disabled:opacity-50 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Catatan</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteId(null);
                  setDetailTrx(null);
                }}
                className="min-h-[42px] px-5 py-2 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] text-white text-xs font-medium transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
