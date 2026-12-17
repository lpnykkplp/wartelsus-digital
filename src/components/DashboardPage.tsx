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
              className="h-32 mindora-card rounded-[24px] p-5 animate-pulse"
            >
              <div className="h-3 w-24 bg-[#E2E8E6] rounded-full" />
              <div className="mt-4 h-7 w-16 bg-[#E2E8E6] rounded-lg" />
              <div className="mt-3 h-3 w-32 bg-[#F1F5F4] rounded-full" />
            </div>
          ))}
        </div>
        <div className="h-64 mindora-card rounded-[24px] p-6 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Empty Firestore Prompt */}
      {wbpList.length === 0 && transaksiList.length === 0 && (
        <section className="mindora-card rounded-[24px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#2F3E46]">
              Database Cloud Firestore Masih Kosong
            </h2>
            <p className="mt-1 text-xs text-[#6B7B76]">
              Mulai dengan menambahkan data WBP baru atau isi data contoh awal
              agar sistem pencatatan siap digunakan.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleSeedClick}
              disabled={seeding}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#2F3E46] hover:bg-[#5E8B7E] disabled:opacity-60 text-white text-xs sm:text-sm font-medium transition-colors"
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
        <div className="mindora-card rounded-[24px] p-5 sm:p-6 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#6B7B76]">Total WBP</p>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-[#2F3E46] tabular-nums">
              {totalWbp}
            </p>
            <p className="mt-1.5 text-xs text-[#6B7B76] tabular-nums">
              {activeWbp} aktif · {totalWbp - activeWbp} nonaktif
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#E7F0ED] text-[#5E8B7E] flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="mindora-card rounded-[24px] p-5 sm:p-6 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#6B7B76]">
              Transaksi Hari Ini
            </p>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-[#2F3E46] tabular-nums">
              {transaksiHariIni}
            </p>
            <p className="mt-1.5 text-xs text-[#6B7B76] tabular-nums">
              Tanggal {formatTanggalID(todayISO)}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#E8F1FA] text-[#2F3E46] flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="mindora-card rounded-[24px] p-5 sm:p-6 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#6B7B76]">
              Transaksi Bulan Ini
            </p>
            <p className="mt-2 text-2xl sm:text-3xl font-bold text-[#2F3E46] tabular-nums">
              {transaksiBulanIni}
            </p>
            <p className="mt-1.5 text-xs text-[#6B7B76]">
              Periode {monthLabel}
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-[#FAEBEE] text-[#9E4F5E] flex items-center justify-center shrink-0">
            <CalendarDays className="w-5 h-5" />
          </div>
        </div>
      </section>

      {/* Main Content Grid: Statistik Blok A-E + Aksi Cepat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 mindora-card rounded-[24px] p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8E6]">
            <div>
              <h2 className="text-base font-semibold text-[#2F3E46]">
                Statistik Penggunaan Blok A–E
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7B76] tabular-nums">
                Total {blokStats.totalFiltered} pencatatan pada periode terpilih
              </p>
            </div>

            <div
              role="group"
              aria-label="Filter periode statistik blok"
              className="inline-flex items-center p-1 bg-[#F1F5F4] rounded-full border border-[#E2E8E6] self-start sm:self-auto"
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
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-all whitespace-nowrap shrink-0 ${
                    blokPeriod === opt.id
                      ? 'bg-[#5E8B7E] text-white shadow-xs'
                      : 'text-[#52635E] hover:text-[#2F3E46]'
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
                      <span className="font-semibold text-[#2F3E46]">
                        Blok {row.blok}
                      </span>
                      <span className="text-xs text-[#6B7B76] tabular-nums">
                        · {row.jumlahWbp} WBP terdaftar
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-semibold text-[#2F3E46] tabular-nums whitespace-nowrap shrink-0">
                      {row.jumlahTransaksi} transaksi{' '}
                      <span className="text-[#6B7B76] font-normal">
                        ({share}%)
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2.5 bg-[#E9EFED] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#5E8B7E] rounded-full transition-all duration-300"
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

        <section className="lg:col-span-5 mindora-card rounded-[24px] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#2F3E46]">
              Akses Cepat Petugas
            </h2>
            <p className="mt-1 text-xs text-[#6B7B76] leading-relaxed">
              Seluruh data WBP, nomor telepon tujuan, dan catatan penggunaan
              tersimpan permanen di Cloud Firestore.
            </p>

            <div className="mt-5 divide-y divide-[#E2E8E6] border-t border-b border-[#E2E8E6]">
              <button
                type="button"
                onClick={() => onNavigate('scan')}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F1F5F4] px-2.5 -mx-2.5 rounded-2xl transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#2F3E46]">
                    Scan QR &amp; Catat Penggunaan
                  </p>
                  <p className="text-xs text-[#6B7B76] truncate">
                    Pindai kartu QR WBP untuk mencatat panggilan
                  </p>
                </div>
                <ScanLine className="w-4 h-4 text-[#5E8B7E] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('wbp')}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F1F5F4] px-2.5 -mx-2.5 rounded-2xl transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#2F3E46]">
                    Kelola Data WBP &amp; Nomor Telepon
                  </p>
                  <p className="text-xs text-[#6B7B76] truncate">
                    Tambah atau perbarui identitas serta nomor tujuan
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#6B7B76] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('kartu')}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F1F5F4] px-2.5 -mx-2.5 rounded-2xl transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#2F3E46]">
                    Cetak Kartu Identitas QR
                  </p>
                  <p className="text-xs text-[#6B7B76] truncate">
                    Buat dan cetak kartu QR resmi per WBP atau blok
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#6B7B76] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('laporan')}
                className="w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F1F5F4] px-2.5 -mx-2.5 rounded-2xl transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#2F3E46]">
                    Rekap &amp; Ekspor Laporan
                  </p>
                  <p className="text-xs text-[#6B7B76] truncate">
                    Unduh rekap periodik format CSV/Excel atau cetak PDF
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#6B7B76] shrink-0" />
              </button>
            </div>
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#2F3E46] hover:bg-[#5E8B7E] active:bg-[#233037] text-white text-sm font-medium shadow-[0_4px_20px_rgba(47,62,70,0.16)] transition-colors"
            >
              <ScanLine className="w-4 h-4" />
              <span>Mulai Pencatatan Baru</span>
            </button>
          </div>
        </section>
      </div>

      {/* Transaksi Terbaru */}
      <section className="mindora-card rounded-[24px] overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#E2E8E6] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#2F3E46]">
              Transaksi Terbaru
            </h2>
            <p className="mt-0.5 text-xs text-[#6B7B76]">
              Catatan penggunaan wartelsus terakhir dari Cloud Firestore
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('riwayat')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs sm:text-sm font-medium text-[#2F3E46] hover:text-[#5E8B7E] hover:bg-[#F1F5F4] transition-colors whitespace-nowrap shrink-0"
          >
            <span>Lihat Semua</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {recentTransaksi.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-[#2F3E46]">
              Belum ada transaksi tercatat
            </p>
            <p className="mt-1 text-xs text-[#6B7B76]">
              Mulai pencatatan penggunaan wartelsus melalui menu Scan QR.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#F8FAFA] border-b border-[#E2E8E6] text-xs font-semibold text-[#52635E]">
                    <th className="py-3.5 px-5 whitespace-nowrap">Kode Catatan</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Tanggal</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Nama WBP</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Blok / Kamar</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Nomor Tujuan</th>
                    <th className="py-3.5 px-4 whitespace-nowrap">Penerima</th>
                    <th className="py-3.5 px-5 whitespace-nowrap">Petugas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8E6] text-sm">
                  {recentTransaksi.map((trx) => (
                    <tr
                      key={trx.id}
                      className="hover:bg-[#F1F5F4]/70 transition-colors"
                    >
                      <td className="py-3.5 px-5 font-mono text-xs font-semibold text-[#5E8B7E] tabular-nums whitespace-nowrap">
                        {trx.id}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#6B7B76] tabular-nums whitespace-nowrap">
                        {formatTanggalID(trx.tanggal)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-[#2F3E46]">
                          {trx.namaWbp}
                        </div>
                        <div className="text-xs text-[#6B7B76] font-mono tabular-nums">
                          {trx.noRegistrasi}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#43534E] tabular-nums whitespace-nowrap">
                        Blok {trx.blok} · {trx.kamar}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-medium text-[#2F3E46] tabular-nums whitespace-nowrap">
                        {trx.nomorTujuan}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-[#2F3E46]">{trx.namaPenerima}</div>
                        <div className="text-xs text-[#6B7B76]">
                          {trx.hubungan}
                        </div>
                      </td>
                      <td className="py-3.5 px-5 text-xs text-[#6B7B76] whitespace-nowrap">
                        {trx.petugas}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-[#E2E8E6]">
              {recentTransaksi.map((trx) => (
                <div key={trx.id} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#5E8B7E] tabular-nums">
                      {trx.id}
                    </span>
                    <span className="text-xs text-[#6B7B76] tabular-nums">
                      {formatTanggalID(trx.tanggal)}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-[#2F3E46]">
                    {trx.namaWbp}
                  </div>
                  <div className="text-xs text-[#43534E] tabular-nums">
                    Blok {trx.blok} · Kamar {trx.kamar} · {trx.nomorTujuan}
                  </div>
                  <div className="text-xs text-[#6B7B76]">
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
