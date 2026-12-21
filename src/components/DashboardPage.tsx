import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  ScanLine,
  Database,
} from 'lucide-react';
import { formatTanggalID, getLocalTodayISO } from '../data/mockData';
import { NavPage, TransaksiWartelsus, WbpRecord } from '../types';

interface DashboardPageProps {
  wbpList: WbpRecord[];
  transaksiList: TransaksiWartelsus[];
  blokList: string[];
  dataLoading: boolean;
  onSeedInitialData: () => Promise<void>;
  onNavigate: (page: NavPage) => void;
}

type BlokFilterPeriod = 'bulan' | 'hari' | 'semua';

export function DashboardPage({
  wbpList,
  transaksiList,
  blokList,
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

    const effectiveBloks = Array.from(
      new Set([
        ...blokList,
        ...wbpList.map((w) => w.blok),
        ...filteredTransaksi.map((t) => t.blok),
      ])
    ).filter(Boolean);

    const rows = effectiveBloks.map((blok) => {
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
  }, [blokList, transaksiList, wbpList, blokPeriod, todayISO, currentMonthPrefix]);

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
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-[#D4D4CF] border border-[#D4D4CF]">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 bg-white p-6 animate-pulse">
              <div className="h-3 w-24 bg-[#E8E8E4]" />
              <div className="mt-4 h-9 w-16 bg-[#E8E8E4]" />
              <div className="mt-3 h-3 w-32 bg-[#F3F2EE]" />
            </div>
          ))}
        </div>
        <div className="h-64 swiss-panel p-6 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Empty Firestore Prompt */}
      {wbpList.length === 0 && transaksiList.length === 0 && (
        <section className="swiss-panel border-t-2 border-t-[#C92A2A] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[#111111]">
              Database Cloud Firestore Masih Kosong
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#5C5C5C]">
              Mulai dengan menambahkan data WBP baru atau isi data contoh awal
              agar sistem pencatatan siap digunakan.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleSeedClick}
              disabled={seeding}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] disabled:opacity-60 text-white text-xs sm:text-sm font-medium transition-colors"
            >
              <Database className="w-4 h-4" />
              <span>
                {seeding ? 'Menyimpan Data Awal...' : 'Isi Data Awal Contoh'}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* KPI Editorial Strip (gap-px hairline dividers) */}
      <section aria-label="Ringkasan statistik utama">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-[#D4D4CF] border border-[#D4D4CF]">
          <div className="bg-white p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#5C5C5C]">Total WBP</p>
              <span className="font-mono text-[11px] text-[#737373]">01</span>
            </div>
            <p className="mt-3 font-editorial text-4xl sm:text-5xl font-semibold text-[#111111] leading-none tabular-nums">
              {totalWbp}
            </p>
            <p className="mt-3 pt-3 border-t border-[#E8E8E4] text-xs text-[#5C5C5C] tabular-nums">
              {activeWbp} aktif · {totalWbp - activeWbp} nonaktif
            </p>
          </div>

          <div className="bg-white p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#5C5C5C]">
                Transaksi Hari Ini
              </p>
              <span className="font-mono text-[11px] text-[#C92A2A] font-semibold">
                02
              </span>
            </div>
            <p className="mt-3 font-editorial text-4xl sm:text-5xl font-semibold text-[#111111] leading-none tabular-nums">
              {transaksiHariIni}
            </p>
            <p className="mt-3 pt-3 border-t border-[#E8E8E4] text-xs text-[#5C5C5C] tabular-nums">
              Tanggal {formatTanggalID(todayISO)}
            </p>
          </div>

          <div className="bg-white p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#5C5C5C]">
                Transaksi Bulan Ini
              </p>
              <span className="font-mono text-[11px] text-[#737373]">03</span>
            </div>
            <p className="mt-3 font-editorial text-4xl sm:text-5xl font-semibold text-[#111111] leading-none tabular-nums">
              {transaksiBulanIni}
            </p>
            <p className="mt-3 pt-3 border-t border-[#E8E8E4] text-xs text-[#5C5C5C]">
              Periode {monthLabel}
            </p>
          </div>
        </div>
      </section>

      {/* Main Content Grid: Statistik Blok A-E + Aksi Cepat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 swiss-panel p-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b-2 border-[#111111]">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-[#111111] leading-tight">
                Statistik Penggunaan Per Blok
              </h2>
              <p className="mt-1 text-xs text-[#5C5C5C] tabular-nums">
                Total {blokStats.totalFiltered} pencatatan pada periode terpilih
              </p>
            </div>

            <div
              role="group"
              aria-label="Filter periode statistik blok"
              className="inline-flex items-center bg-[#F3F2EE] border border-[#D4D4CF] p-0.5 rounded-[2px] self-start sm:self-auto"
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
                  className={`px-3 py-1.5 text-xs font-medium rounded-[2px] transition-colors whitespace-nowrap shrink-0 ${
                    blokPeriod === opt.id
                      ? 'bg-[#111111] text-white'
                      : 'text-[#404040] hover:text-[#111111]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 space-y-5">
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
              const isTop =
                row.jumlahTransaksi > 0 &&
                row.jumlahTransaksi === blokStats.maxTransaksi;
              return (
                <div key={row.blok} className="space-y-2">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span className="font-semibold text-[#111111]">
                        Blok {row.blok}
                      </span>
                      <span className="text-xs text-[#5C5C5C] tabular-nums">
                        · {row.jumlahWbp} WBP terdaftar
                      </span>
                    </div>
                    <div className="font-mono text-xs sm:text-sm font-semibold text-[#111111] tabular-nums whitespace-nowrap shrink-0">
                      {row.jumlahTransaksi}{' '}
                      <span className="font-sans text-xs font-normal text-[#5C5C5C]">
                        ({share}%)
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2 bg-[#E8E8E4]">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isTop ? 'bg-[#C92A2A]' : 'bg-[#111111]'
                      }`}
                      style={{
                        width: `${row.jumlahTransaksi > 0 ? Math.max(pct, 3) : 0}%`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 swiss-panel p-6 flex flex-col justify-between">
          <div>
            <div className="pb-4 border-b-2 border-[#111111]">
              <h2 className="font-editorial text-2xl font-semibold text-[#111111] leading-tight">
                Akses Cepat Petugas
              </h2>
              <p className="mt-1 text-xs text-[#5C5C5C] leading-relaxed">
                Seluruh data WBP, nomor telepon tujuan, dan catatan penggunaan
                tersimpan permanen di Cloud Firestore.
              </p>
            </div>

            <div className="divide-y divide-[#E8E8E4] border-b border-[#E8E8E4]">
              <button
                type="button"
                onClick={() => onNavigate('scan')}
                className="group w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F3F2EE] px-2 -mx-2 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111111]">
                    Scan QR &amp; Catat Penggunaan
                  </p>
                  <p className="text-xs text-[#5C5C5C] truncate">
                    Pindai kartu QR WBP untuk mencatat panggilan
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#C92A2A] shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('wbp')}
                className="group w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F3F2EE] px-2 -mx-2 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111111]">
                    Kelola Data WBP &amp; Nomor Telepon
                  </p>
                  <p className="text-xs text-[#5C5C5C] truncate">
                    Tambah atau perbarui identitas serta nomor tujuan
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#5C5C5C] group-hover:text-[#111111] shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('kartu')}
                className="group w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F3F2EE] px-2 -mx-2 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111111]">
                    Cetak Kartu Identitas QR
                  </p>
                  <p className="text-xs text-[#5C5C5C] truncate">
                    Buat dan cetak kartu QR resmi per WBP atau blok
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#5C5C5C] group-hover:text-[#111111] shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('laporan')}
                className="group w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F3F2EE] px-2 -mx-2 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#111111]">
                    Rekap &amp; Ekspor Laporan
                  </p>
                  <p className="text-xs text-[#5C5C5C] truncate">
                    Unduh rekap periodik format CSV/Excel atau cetak PDF
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#5C5C5C] group-hover:text-[#111111] shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
            </div>
          </div>

          <div className="mt-6">
            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] text-white text-sm font-medium transition-colors"
            >
              <ScanLine className="w-4 h-4" />
              <span>Mulai Pencatatan Baru</span>
            </button>
          </div>
        </section>
      </div>

      {/* Transaksi Terbaru */}
      <section className="swiss-panel overflow-hidden">
        <div className="px-6 py-4 border-b-2 border-[#111111] flex items-end justify-between gap-4">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#111111] leading-tight">
              Transaksi Terbaru
            </h2>
            <p className="mt-0.5 text-xs text-[#5C5C5C]">
              Catatan penggunaan wartelsus terakhir dari Cloud Firestore
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('riwayat')}
            className="inline-flex items-center gap-1 pb-0.5 border-b border-[#111111] text-xs sm:text-sm font-medium text-[#111111] hover:text-[#C92A2A] hover:border-[#C92A2A] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Lihat Semua</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentTransaksi.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-[#111111]">
              Belum ada transaksi tercatat
            </p>
            <p className="mt-1 text-xs text-[#5C5C5C]">
              Mulai pencatatan penggunaan wartelsus melalui menu Scan QR.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F3F2EE] border-b border-[#D4D4CF] text-xs font-semibold text-[#111111]">
                    <th className="py-3 px-6 whitespace-nowrap">Kode Catatan</th>
                    <th className="py-3 px-4 whitespace-nowrap">Tanggal</th>
                    <th className="py-3 px-4 whitespace-nowrap">Nama WBP</th>
                    <th className="py-3 px-4 whitespace-nowrap">Blok / Kamar</th>
                    <th className="py-3 px-4 whitespace-nowrap">Nomor Tujuan</th>
                    <th className="py-3 px-4 whitespace-nowrap">Penerima</th>
                    <th className="py-3 px-6 whitespace-nowrap">Petugas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E8E4] text-sm">
                  {recentTransaksi.map((trx) => (
                    <tr
                      key={trx.id}
                      className="hover:bg-[#F3F2EE]/60 transition-colors"
                    >
                      <td className="py-3.5 px-6 font-mono text-xs font-medium text-[#111111] tabular-nums whitespace-nowrap">
                        {trx.id}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#5C5C5C] tabular-nums whitespace-nowrap">
                        {formatTanggalID(trx.tanggal)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-[#111111]">
                          {trx.namaWbp}
                        </div>
                        <div className="text-xs text-[#5C5C5C] font-mono tabular-nums">
                          {trx.noRegistrasi}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#404040] tabular-nums whitespace-nowrap">
                        Blok {trx.blok} · {trx.kamar}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-medium text-[#111111] tabular-nums whitespace-nowrap">
                        {trx.nomorTujuan}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-[#111111]">{trx.namaPenerima}</div>
                        <div className="text-xs text-[#5C5C5C]">
                          {trx.hubungan}
                        </div>
                      </td>
                      <td className="py-3.5 px-6 text-xs text-[#5C5C5C] whitespace-nowrap">
                        {trx.petugas}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-[#E8E8E4]">
              {recentTransaksi.map((trx) => (
                <div key={trx.id} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#111111] tabular-nums">
                      {trx.id}
                    </span>
                    <span className="font-mono text-xs text-[#5C5C5C] tabular-nums">
                      {formatTanggalID(trx.tanggal)}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-[#111111]">
                    {trx.namaWbp}
                  </div>
                  <div className="text-xs text-[#404040] tabular-nums">
                    Blok {trx.blok} · Kamar {trx.kamar} · {trx.nomorTujuan}
                  </div>
                  <div className="text-xs text-[#5C5C5C]">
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
