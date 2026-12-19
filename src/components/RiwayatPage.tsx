import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Eye,
  Phone,
  RotateCcw,
  ScanLine,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  fetchTransaksiByDateRange,
  normalizePhoneNumber,
} from '../services/firestoreService';
import { BlokType, NavPage, TransaksiWartelsus } from '../types';
import {
  BLOK_LIST,
  formatTanggalID,
  formatTimestampID,
  getLocalTodayISO,
  offsetDateISO,
} from '../utils/formatters';

interface RiwayatPageProps {
  transaksiList: TransaksiWartelsus[];
  petugasList: string[];
  dataLoading: boolean;
  onDeleteTransaksi: (id: string) => Promise<void>;
  onNavigate: (page: NavPage) => void;
}

type PeriodeShortcut = 'semua' | 'hari' | 'minggu' | 'bulan' | 'kustom';

export function RiwayatPage({
  transaksiList,
  petugasList,
  dataLoading,
  onDeleteTransaksi,
  onNavigate,
}: RiwayatPageProps) {
  const [searchWbp, setSearchWbp] = useState('');
  const [filterPhone, setFilterPhone] = useState('');
  const [filterBlok, setFilterBlok] = useState<'Semua' | BlokType>('Semua');
  const [filterPeriode, setFilterPeriode] = useState<PeriodeShortcut>('semua');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterPetugas, setFilterPetugas] = useState<string>('Semua');

  const [rangeRows, setRangeRows] = useState<TransaksiWartelsus[] | null>(null);
  const [fetchingRange, setFetchingRange] = useState(false);
  const [rangeError, setRangeError] = useState<string | null>(null);

  const [detailTrx, setDetailTrx] = useState<TransaksiWartelsus | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const todayISO = getLocalTodayISO();
  const sevenDaysAgoISO = offsetDateISO(6);
  const currentMonthStartISO = `${todayISO.slice(0, 7)}-01`;

  useEffect(() => {
    let active = true;
    if (filterPeriode === 'kustom' && (dateFrom || dateTo)) {
      setFetchingRange(true);
      setRangeError(null);
      fetchTransaksiByDateRange(dateFrom || undefined, dateTo || undefined)
        .then((rows) => {
          if (active) setRangeRows(rows);
        })
        .catch((err) => {
          if (active) {
            setRangeError(
              err instanceof Error
                ? err.message
                : 'Gagal memuat riwayat dari Cloud Firestore.'
            );
          }
        })
        .finally(() => {
          if (active) setFetchingRange(false);
        });
    } else {
      setRangeRows(null);
      setRangeError(null);
    }
    return () => {
      active = false;
    };
  }, [filterPeriode, dateFrom, dateTo, transaksiList]);

  const sourceList = rangeRows ?? transaksiList;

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

      let matchTanggal = true;
      if (filterPeriode === 'hari') {
        matchTanggal = t.tanggal === todayISO;
      } else if (filterPeriode === 'minggu') {
        matchTanggal = t.tanggal >= sevenDaysAgoISO && t.tanggal <= todayISO;
      } else if (filterPeriode === 'bulan') {
        matchTanggal =
          t.tanggal >= currentMonthStartISO && t.tanggal <= todayISO;
      } else if (filterPeriode === 'kustom') {
        matchTanggal =
          (!dateFrom || t.tanggal >= dateFrom) &&
          (!dateTo || t.tanggal <= dateTo);
      }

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
    filterPeriode,
    dateFrom,
    dateTo,
    filterPetugas,
    todayISO,
    sevenDaysAgoISO,
    currentMonthStartISO,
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
      await onDeleteTransaksi(id);
      setConfirmDeleteId(null);
      if (detailTrx?.id === id) setDetailTrx(null);
    } catch {
      // Ditangani oleh banner error global di App
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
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

          {/* Filter Blok A-E */}
          <div className="lg:col-span-2">
            <select
              aria-label="Filter blok A sampai E"
              value={filterBlok}
              onChange={(e) =>
                setFilterBlok(e.target.value as 'Semua' | BlokType)
              }
              className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111] transition-colors"
            >
              <option value="Semua">Semua Blok (A–E)</option>
              {BLOK_LIST.map((b) => (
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

        {/* Filter Tanggal */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-3 border-t border-[#E8E8E4]">
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Filter cepat tanggal"
              className="inline-flex flex-wrap items-center gap-0.5 p-0.5 bg-[#F3F2EE] border border-[#D4D4CF] rounded-[2px]"
            >
              {(
                [
                  { id: 'semua', label: 'Terbaru' },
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

          <div className="flex items-center justify-between lg:justify-end gap-3">
            <p className="font-mono text-xs text-[#5C5C5C] tabular-nums">
              Menampilkan {filteredTransaksi.length} dari {sourceList.length}{' '}
              transaksi Firestore
            </p>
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
      </section>

      {rangeError && (
        <div className="p-3.5 bg-[#FDF2F2] border border-[#EAB8B8] text-xs text-[#8F1D1D] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#C92A2A]" />
          <span>{rangeError}</span>
        </div>
      )}

      {/* Tabel Riwayat Transaksi Terbaru */}
      <section className="swiss-panel overflow-hidden">
        {dataLoading || fetchingRange ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-[#F3F2EE] animate-pulse" />
            ))}
          </div>
        ) : filteredTransaksi.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[#111111]">
              Tidak ada transaksi yang sesuai filter
            </p>
            <p className="mt-1 text-xs text-[#5C5C5C]">
              Ubah kata kunci pencarian, tanggal, blok, atau nomor telepon,
              atau mulai pencatatan baru.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="mt-4 min-h-[42px] inline-flex items-center gap-1.5 px-5 py-2 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] text-white text-xs font-medium transition-colors"
            >
              <ScanLine className="w-4 h-4" />
              <span>Buka Scan QR</span>
            </button>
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
                            <button
                              type="button"
                              disabled={deletingId === trx.id}
                              onClick={() => void handleDelete(trx.id)}
                              className="px-3 py-1 rounded-[2px] bg-[#C92A2A] hover:bg-[#A51E1E] text-white text-xs font-medium disabled:opacity-60 transition-colors"
                            >
                              {deletingId === trx.id ? '...' : 'Hapus'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(trx.id)}
                              title="Hapus Transaksi"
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
                        'Konfirmasi'
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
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

            <div className="px-6 py-4 bg-[#FAFAF8] border-t border-[#D4D4CF] flex justify-end">
              <button
                type="button"
                onClick={() => setDetailTrx(null)}
                className="min-h-[42px] px-5 py-2 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] text-white text-xs font-medium transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
