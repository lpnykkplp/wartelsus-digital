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
        <div className="grid grid-cols-1 sm:grid-cols-3 theme-matrix">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 theme-matrix-cell p-6 animate-pulse">
              <div className="h-3 w-24 bg-rule-light" />
              <div className="mt-4 h-9 w-16 bg-rule-light" />
              <div className="mt-3 h-3 w-32 bg-tint" />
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
        <section className="swiss-panel theme-panel-cap-thin-accent p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-ink">
              Database Cloud Firestore Masih Kosong
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-ink-muted">
              Mulai dengan menambahkan data WBP baru atau isi data contoh awal
              agar sistem pencatatan siap digunakan.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleSeedClick}
              disabled={seeding}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-control bg-inverse hover:bg-accent disabled:opacity-60 text-on-inverse text-xs sm:text-sm font-medium transition-colors"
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
        <div className="grid grid-cols-1 sm:grid-cols-3 theme-matrix">
          <div className="theme-matrix-cell p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink-muted">Total WBP</p>
              <span className="font-mono text-[11px] text-ink-subtle">01</span>
            </div>
            <p className="mt-3 font-editorial text-4xl sm:text-5xl font-semibold text-ink leading-none tabular-nums">
              {totalWbp}
            </p>
            <p className="mt-3 pt-3 border-t border-rule-light text-xs text-ink-muted tabular-nums">
              {activeWbp} aktif · {totalWbp - activeWbp} nonaktif
            </p>
          </div>

          <div className="theme-matrix-cell p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink-muted">
                Transaksi Hari Ini
              </p>
              <span className="font-mono text-[11px] text-accent font-semibold">
                02
              </span>
            </div>
            <p className="mt-3 font-editorial text-4xl sm:text-5xl font-semibold text-ink leading-none tabular-nums">
              {transaksiHariIni}
            </p>
            <p className="mt-3 pt-3 border-t border-rule-light text-xs text-ink-muted tabular-nums">
              Tanggal {formatTanggalID(todayISO)}
            </p>
          </div>

          <div className="theme-matrix-cell p-6 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-ink-muted">
                Transaksi Bulan Ini
              </p>
              <span className="font-mono text-[11px] text-ink-subtle">03</span>
            </div>
            <p className="mt-3 font-editorial text-4xl sm:text-5xl font-semibold text-ink leading-none tabular-nums">
              {transaksiBulanIni}
            </p>
            <p className="mt-3 pt-3 border-t border-rule-light text-xs text-ink-muted">
              Periode {monthLabel}
            </p>
          </div>
        </div>
      </section>

      {/* Main Content Grid: Statistik Blok A-E + Aksi Cepat */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 swiss-panel p-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 theme-heading-rule">
            <div>
              <h2 className="font-editorial text-2xl font-semibold text-ink leading-tight">
                Statistik Penggunaan Per Blok
              </h2>
              <p className="mt-1 text-xs text-ink-muted tabular-nums">
                Total {blokStats.totalFiltered} pencatatan pada periode terpilih
              </p>
            </div>

            <div
              role="group"
              aria-label="Filter periode statistik blok"
              className="inline-flex items-center bg-tint border border-rule p-0.5 rounded-control self-start sm:self-auto"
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
                  className={`px-3 py-1.5 text-xs font-medium rounded-control transition-colors whitespace-nowrap shrink-0 ${
                    blokPeriod === opt.id
                      ? 'bg-inverse text-on-inverse'
                      : 'text-ink-secondary hover:text-ink'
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
                      <span className="font-semibold text-ink">
                        Blok {row.blok}
                      </span>
                      <span className="text-xs text-ink-muted tabular-nums">
                        · {row.jumlahWbp} WBP terdaftar
                      </span>
                    </div>
                    <div className="font-mono text-xs sm:text-sm font-semibold text-ink tabular-nums whitespace-nowrap shrink-0">
                      {row.jumlahTransaksi}{' '}
                      <span className="font-sans text-xs font-normal text-ink-muted">
                        ({share}%)
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2 bg-rule-light">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isTop ? 'bg-accent' : 'bg-inverse'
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
            <div className="pb-4 theme-heading-rule">
              <h2 className="font-editorial text-2xl font-semibold text-ink leading-tight">
                Akses Cepat Petugas
              </h2>
              <p className="mt-1 text-xs text-ink-muted leading-relaxed">
                Seluruh data WBP, nomor telepon tujuan, dan catatan penggunaan
                tersimpan permanen di Cloud Firestore.
              </p>
            </div>

            <div className="divide-y divide-rule-light border-b border-rule-light">
              <button
                type="button"
                onClick={() => onNavigate('scan')}
                className="group w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-tint px-2 -mx-2 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    Scan QR &amp; Catat Penggunaan
                  </p>
                  <p className="text-xs text-ink-muted truncate">
                    Pindai kartu QR WBP untuk mencatat panggilan
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-accent shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('wbp')}
                className="group w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-tint px-2 -mx-2 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    Kelola Data WBP &amp; Nomor Telepon
                  </p>
                  <p className="text-xs text-ink-muted truncate">
                    Tambah atau perbarui identitas serta nomor tujuan
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-ink-muted group-hover:text-ink shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('kartu')}
                className="group w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-tint px-2 -mx-2 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    Cetak Kartu Identitas QR
                  </p>
                  <p className="text-xs text-ink-muted truncate">
                    Buat dan cetak kartu QR resmi per WBP atau blok
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-ink-muted group-hover:text-ink shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('laporan')}
                className="group w-full py-3.5 flex items-center justify-between gap-3 text-left hover:bg-tint px-2 -mx-2 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink">
                    Rekap &amp; Ekspor Laporan
                  </p>
                  <p className="text-xs text-ink-muted truncate">
                    Unduh rekap periodik format CSV/Excel atau cetak PDF
                  </p>
                </div>
                <ArrowUpRight className="w-4 h-4 text-ink-muted group-hover:text-ink shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
            </div>
          </div>

          <div className="mt-6">
            <button
              type="button"
              onClick={() => onNavigate('scan')}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-control bg-inverse hover:bg-accent text-on-inverse text-sm font-medium transition-colors"
            >
              <ScanLine className="w-4 h-4" />
              <span>Mulai Pencatatan Baru</span>
            </button>
          </div>
        </section>
      </div>

      {/* Transaksi Terbaru */}
      <section className="swiss-panel overflow-hidden">
        <div className="px-6 py-4 theme-heading-rule flex items-end justify-between gap-4">
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-ink leading-tight">
              Transaksi Terbaru
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Catatan penggunaan wartelsus terakhir dari Cloud Firestore
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('riwayat')}
            className="inline-flex items-center gap-1 pb-0.5 border-b border-rule-strong text-xs sm:text-sm font-medium text-ink hover:text-accent hover:border-accent transition-colors whitespace-nowrap shrink-0"
          >
            <span>Lihat Semua</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentTransaksi.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-ink">
              Belum ada transaksi tercatat
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Mulai pencatatan penggunaan wartelsus melalui menu Scan QR.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-tint border-b border-rule text-xs font-semibold text-ink">
                    <th className="py-3 px-6 whitespace-nowrap">Kode Catatan</th>
                    <th className="py-3 px-4 whitespace-nowrap">Tanggal</th>
                    <th className="py-3 px-4 whitespace-nowrap">Nama WBP</th>
                    <th className="py-3 px-4 whitespace-nowrap">Blok / Kamar</th>
                    <th className="py-3 px-4 whitespace-nowrap">Nomor Tujuan</th>
                    <th className="py-3 px-4 whitespace-nowrap">Penerima</th>
                    <th className="py-3 px-6 whitespace-nowrap">Petugas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule-light text-sm">
                  {recentTransaksi.map((trx) => (
                    <tr
                      key={trx.id}
                      className="hover:bg-tint/60 transition-colors"
                    >
                      <td className="py-3.5 px-6 font-mono text-xs font-medium text-ink tabular-nums whitespace-nowrap">
                        {trx.id}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-ink-muted tabular-nums whitespace-nowrap">
                        {formatTanggalID(trx.tanggal)}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-ink">
                          {trx.namaWbp}
                        </div>
                        <div className="text-xs text-ink-muted font-mono tabular-nums">
                          {trx.noRegistrasi}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-ink-secondary tabular-nums whitespace-nowrap">
                        Blok {trx.blok} · {trx.kamar}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs font-medium text-ink tabular-nums whitespace-nowrap">
                        {trx.nomorTujuan}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-ink">{trx.namaPenerima}</div>
                        <div className="text-xs text-ink-muted">
                          {trx.hubungan}
                        </div>
                      </td>
                      <td className="py-3.5 px-6 text-xs text-ink-muted whitespace-nowrap">
                        {trx.petugas}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-rule-light">
              {recentTransaksi.map((trx) => (
                <div key={trx.id} className="p-4 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-ink tabular-nums">
                      {trx.id}
                    </span>
                    <span className="font-mono text-xs text-ink-muted tabular-nums">
                      {formatTanggalID(trx.tanggal)}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-ink">
                    {trx.namaWbp}
                  </div>
                  <div className="text-xs text-ink-secondary tabular-nums">
                    Blok {trx.blok} · Kamar {trx.kamar} · {trx.nomorTujuan}
                  </div>
                  <div className="text-xs text-ink-muted">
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
