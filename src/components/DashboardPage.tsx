import React, { useMemo, useState } from 'react';
import {
  Users,
  ClipboardCheck,
  CalendarDays,
  ArrowRight,
  ScanLine,
  Database,
} from 'lucide-react';
import { BLOK_LIST, formatTanggalID, getLocalTodayISO } from '../data/mockData';
import { BlokType, NavPage, TransaksiWartelsus, WbpRecord } from '../types';

interface DashboardPageProps {
  wbpList: WbpRecord[];
  transaksiList: TransaksiWartelsus[];
  dataLoading: boolean;
  onSeedInitialData: () => Promise<void>;
  onNavigate: (page: NavPage) => void;
}

type BlokFilterPeriod = 'bulan' | 'hari' | 'semua';

export function DashboardPage({
  wbpList,
  transaksiList,
  dataLoading,
  onSeedInitialData,
  onNavigate,
}: DashboardPageProps) {
  const [blokPeriod, setBlokPeriod] = useState<BlokFilterPeriod>('bulan');
  const [seeding, setSeeding] = useState(false);

  const todayISO = getLocalTodayISO();
  const currentMonthPrefix = todayISO.slice(0, 7);

  const totalWbp = wbpList.length;
  const activeWbp = useMemo(
    () => wbpList.filter((w) => w.status === 'Aktif').length,
    [wbpList]
  );

  const transaksiHariIni = useMemo(
    () => transaksiList.filter((t) => t.tanggal === todayISO).length,
    [transaksiList, todayISO]
  );

  const transaksiBulanIni = useMemo(
    () =>
      transaksiList.filter((t) => t.tanggal.startsWith(currentMonthPrefix))
        .length,
    [transaksiList, currentMonthPrefix]
  );

  const blokStats = useMemo(() => {
    const filteredTransaksi = transaksiList.filter((t) => {
      if (blokPeriod === 'hari') return t.tanggal === todayISO;
      if (blokPeriod === 'bulan')
        return t.tanggal.startsWith(currentMonthPrefix);
      return true;
    });

    const rows = BLOK_LIST.map((blok: BlokType) => {
      const jumlahTransaksi = filteredTransaksi.filter(
        (t) => t.blok === blok
      ).length;
      const jumlahWbp = wbpList.filter((w) => w.blok === blok).length;
      return {
        blok,
        jumlahTransaksi,
        jumlahWbp,
      };
    });

    const maxTransaksi = Math.max(...rows.map((r) => r.jumlahTransaksi), 1);
    const totalFiltered = rows.reduce((acc, r) => acc + r.jumlahTransaksi, 0);

    return { rows, maxTransaksi, totalFiltered };
  }, [transaksiList, wbpList, blokPeriod, todayISO, currentMonthPrefix]);

  const recentTransaksi = useMemo(
    () => transaksiList.slice(0, 6),
    [transaksiList]
  );

  const monthLabel = useMemo(() => {
    const [y, m] = todayISO.split('-').map(Number);
    const namaBulan = [
      'Januari',
      'Februari',
      'Maret',
      'April',
      'Mei',
      'Juni',
      'Juli',
      'Agustus',
      'September',
      'Oktober',
      'November',
      'Desember',
    ];
    return `${namaBulan[(m || 1) - 1]} ${y}`;
  }, [todayISO]);

  const handleSeedClick = async () => {
    setSeeding(true);
    try {
      await onSeedInitialData();
    } catch {
      // Ditangani oleh banner error global di App
    } finally {
      setSeeding(false);
    }
  };

  if (dataLoading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 lg:gap-5">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 bg-white border border-slate-200 rounded-[12px] p-5 animate-pulse"
            >
              <div className="h-3 w-24 bg-slate-200 rounded" />
              <div className="mt-4 h-7 w-16 bg-slate-200 rounded" />
              <div className="mt-2.5 h-3 w-32 bg-slate-100 rounded" />
            </div>
          ))}
        </div>
        <div className="h-64 bg-white border border-slate-200 rounded-[12px] p-6 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Empty Firestore Prompt */}
      {wbpList.length === 0 && transaksiList.length === 0 && (
        <section className="bg-white border border-slate-200 rounded-[12px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#173B59]">
              Database Cloud Firestore Masih Kosong
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Mulai dengan menambahkan data WBP baru atau isi data contoh awal
              agar sistem pencatatan siap digunakan.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleSeedClick}
              disabled={seeding}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-[12px] bg-[#173B59] hover:bg-[#102A40] disabled:opacity-60 text-white text-xs sm:text-sm font-medium transition-colors"
            >
              <Database className="w-4 h-4" />
              <span>
                {seeding ? 'Menyimpan Data Awal...' : 'Isi Data Awal Contoh'}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* KPI Summary Cards */}
      <section
        aria-label="Ringkasan statistik utama"
        className="grid grid-cols-1 sm:grid-cols-3 gap-4 lg:gap-5"
      >
        <div className="bg-white border border-slate-200 rounded-[12px] p-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">Total WBP</p>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-[#173B59] tabular-nums">
              {totalWbp}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              {activeWbp} aktif · {totalWbp - activeWbp} nonaktif
            </p>
          </div>
          <div className="w-10 h-10 rounded-[12px] bg-[#173B59]/8 text-[#173B59] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-[12px] p-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              Transaksi Hari Ini
            </p>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-[#173B59] tabular-nums">
              {transaksiHariIni}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
              Tanggal {formatTanggalID(todayISO)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-[12px] bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-[12px] p-5 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              Transaksi Bulan Ini
            </p>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-[#173B59] tabular-nums">
              {transaksiBulanIni}
            </p>
            <p className="mt-1.5 text-xs text-slate-500">
              Periode {monthLabel}
            </p>
          </div>
          <div className="w-10 h-10 rounded-[12px] bg-[#173B59]/8 text-[#173B59] flex items-center justify-center shrink-0">
            <CalendarDays className="w-5 h-5" />
          </div>
        </div>
      </section>

      {/* Main Content Grid: Statistik Blok A-E + Aksi Cepat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-[12px] p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-semibold text-[#173B59]">
                Statistik Penggunaan Blok A–E
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                Total {blokStats.totalFiltered} pencatatan pada periode terpilih
              </p>
            </div>

            <div
              role="group"
              aria-label="Filter periode statistik blok"
              className="inline-flex items-center p-1 bg-[#F4F7FB] rounded-[12px] border border-slate-200 self-start sm:self-auto"
            >
              {(
                [
                  { id: 'hari', label: 'Hari Ini' },
                  { id: 'bulan', label: 'Bulan Ini' },
                  { id: 'semua', label: 'Semua' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setBlokPeriod(opt.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-[8px] transition-colors whitespace-nowrap shrink-0 ${
                    blokPeriod === opt.id
                      ? 'bg-white text-[#173B59] shadow-xs'
                      : 'text-slate-600 hover:text-[#173B59]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {blokStats.rows.map((row) => {
              const pct = Math.round(
                (row.jumlahTransaksi / blokStats.maxTransaksi) * 100
              );
              const share =
                blokStats.totalFiltered > 0
                  ? Math.round(
                      (row.jumlahTransaksi / blokStats.totalFiltered) * 100
                    )
                  : 0;
              return (
                <div key={row.blok} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold text-[#173B59]">
                        Blok {row.blok}
                      </span>
                      <span className="text-xs text-slate-500 tabular-nums">
                        · {row.jumlahWbp} WBP terdaftar
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-semibold text-[#0F172A] tabular-nums whitespace-nowrap shrink-0">
                      {row.jumlahTransaksi} transaksi{' '}
                      <span className="text-slate-400 font-normal">
                        ({share}%)
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2.5 bg-[#F4F7FB] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#2563EB] rounded-full transition-all duration-300"
                      style={{
                        width: `${row.jumlahTransaksi > 0 ? Math.max(pct, 4) : 0}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-[12px] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#173B59]">
              Akses Cepat Petugas
            </h2>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">
              Seluruh data WBP, nomor telepon tujuan, dan catatan penggunaan
              tersimpan permanen di Cloud Firestore.
            </p>

            <div className="mt-5 divide-y divide-slate-100 border-t border-b border-slate-100">
              <button
                type="button"
                onClick={() => onNavigate('scan')}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F4F7FB]/70 px-2 -mx-2 rounded-[10px] transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#173B59]">
                    Scan QR &amp; Catat Penggunaan
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    Pindai kartu QR WBP untuk mencatat panggilan
                  </p>
                </div>
                <ScanLine className="w-4 h-4 text-[#2563EB] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('wbp')}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F4F7FB]/70 px-2 -mx-2 rounded-[10px] transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#173B59]">
                    Kelola Data WBP &amp; Nomor Telepon
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    Tambah atau perbarui identitas serta nomor tujuan
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('kartu')}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F4F7FB]/70 px-2 -mx-2 rounded-[10px] transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#173B59]">
                    Cetak Kartu Identitas QR
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    Buat dan cetak kartu QR resmi per WBP atau blok
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('laporan')}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F4F7FB]/70 px-2 -mx-2 rounded-[10px] transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#173B59]">
                    Rekap &amp; Ekspor Laporan
                  </p>
                  <p className="text-xs text-slate-500 truncate">
                    Unduh rekap periodik format CSV/Excel atau cetak PDF
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </div>
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#173B59] hover:bg-[#102A40] text-white text-sm font-medium transition-colors"
            >
              <ScanLine className="w-4 h-4" />
              <span>Mulai Pencatatan Baru</span>
            </button>
          </div>
        </section>
      </div>

      {/* Transaksi Terbaru */}
      <section className="bg-white border border-slate-200 rounded-[12px] overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#173B59]">
              Transaksi Terbaru
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Catatan penggunaan wartelsus terakhir dari Cloud Firestore
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('riwayat')}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {recentTransaksi.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              Belum ada transaksi tercatat
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Mulai pencatatan penggunaan wartelsus melalui menu Scan QR.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-5 whitespace-nowrap">Kode Catatan</th>
                    <th className="py-3 px-4 whitespace-nowrap">Tanggal</th>
                    <th className="py-3 px-4 whitespace-nowrap">Nama WBP</th>
                    <th className="py-3 px-4 whitespace-nowrap">Blok / Kamar</th>
                    <th className="py-3 px-4 whitespace-nowrap">Nomor Tujuan</th>
                    <th className="py-3 px-4 whitespace-nowrap">Penerima</th>
                    <th className="py-3 px-5 whitespace-nowrap">Petugas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {recentTransaksi.map((trx) => (
                    <tr
                      key={trx.id}
                      className="hover:bg-[#F4F7FB]/60 transition-colors"
                    >
                      <td className="py-3.5 px-5 font-mono text-xs font-medium text-[#173B59] tabular-nums whitespace-nowrap">
                        {trx.id}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {formatTanggalID(trx.tanggal)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-[#0F172A]">
                          {trx.namaWbp}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums">
                          {trx.noRegistrasi}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-700 tabular-nums whitespace-nowrap">
                        Blok {trx.blok} · {trx.kamar}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {trx.nomorTujuan}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-slate-800">{trx.namaPenerima}</div>
                        <div className="text-xs text-slate-500">
                          {trx.hubungan}
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-xs text-slate-600 whitespace-nowrap">
                        {trx.petugas}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-slate-100">
              {recentTransaksi.map((trx) => (
                <div key={trx.id} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#173B59] tabular-nums">
                      {trx.id}
                    </span>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {formatTanggalID(trx.tanggal)}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-[#0F172A]">
                    {trx.namaWbp}
                  </div>
                  <div className="text-xs text-slate-600 tabular-nums">
                    Blok {trx.blok} · Kamar {trx.kamar} · {trx.nomorTujuan}
                  </div>
                  <div className="text-xs text-slate-500">
                    Tujuan: {trx.namaPenerima} ({trx.hubungan}) · Petugas:{' '}
                    {trx.petugas}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
