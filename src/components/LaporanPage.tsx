import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileDown,
  FileSpreadsheet,
  Printer,
  X,
} from 'lucide-react';
import {
  fetchTransaksiByDateRange,
  normalizePhoneNumber,
} from '../services/firestoreService';
import { BlokType, TransaksiWartelsus } from '../types';
import {
  BLOK_LIST,
  formatBulanID,
  formatTanggalID,
  formatTimestampID,
  getLocalTodayISO,
  getMondayWeekKey,
  offsetDateISO,
} from '../utils/formatters';
import { exportLaporanPdf } from '../utils/pdfExport';

interface LaporanPageProps {
  transaksiList: TransaksiWartelsus[];
  namaInstansi: string;
  dataLoading: boolean;
}

type ReportPreset = 'hari' | 'minggu' | 'bulan' | 'kustom';
type RecapTab =
  | 'semua'
  | 'harian'
  | 'mingguan'
  | 'bulanan'
  | 'blok'
  | 'wbp'
  | 'nomor'
  | 'rincian';

export function LaporanPage({
  transaksiList,
  namaInstansi,
  dataLoading,
}: LaporanPageProps) {
  const todayISO = getLocalTodayISO();
  const [preset, setPreset] = useState<ReportPreset>('bulan');
  const [startDate, setStartDate] = useState(offsetDateISO(30));
  const [endDate, setEndDate] = useState(todayISO);
  const [filterBlok, setFilterBlok] = useState<'Semua' | BlokType>('Semua');
  const [activeTab, setActiveTab] = useState<RecapTab>('semua');

  // Authoritative Firestore query for selected date range
  const [firestoreRangeData, setFirestoreRangeData] = useState<
    TransaksiWartelsus[] | null
  >(null);
  const [fetchingRange, setFetchingRange] = useState(false);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [printNotice, setPrintNotice] = useState<string | null>(null);

  const dateRange = useMemo(() => {
    if (preset === 'hari') {
      return { start: todayISO, end: todayISO };
    }
    if (preset === 'minggu') {
      return { start: offsetDateISO(6), end: todayISO };
    }
    if (preset === 'bulan') {
      return { start: `${todayISO.slice(0, 7)}-01`, end: todayISO };
    }
    return { start: startDate, end: endDate };
  }, [preset, todayISO, startDate, endDate]);

  useEffect(() => {
    let active = true;
    if (dateRange.start && dateRange.end && dateRange.start > dateRange.end) {
      setFirestoreRangeData([]);
      setFetchingRange(false);
      setRangeError('Tanggal awal tidak boleh lebih besar dari tanggal akhir.');
      return () => {
        active = false;
      };
    }

    setFetchingRange(true);
    setRangeError(null);
    fetchTransaksiByDateRange(
      dateRange.start || undefined,
      dateRange.end || undefined
    )
      .then((rows) => {
        if (active) setFirestoreRangeData(rows);
      })
      .catch((err) => {
        if (active) {
          setRangeError(
            err instanceof Error
              ? err.message
              : 'Gagal memuat data laporan dari Cloud Firestore.'
          );
        }
      })
      .finally(() => {
        if (active) setFetchingRange(false);
      });

    return () => {
      active = false;
    };
  }, [dateRange.start, dateRange.end, transaksiList]);

  const reportData = useMemo(() => {
    const source = firestoreRangeData ?? transaksiList;
    return source.filter((t) => {
      const inRange =
        (!dateRange.start || t.tanggal >= dateRange.start) &&
        (!dateRange.end || t.tanggal <= dateRange.end);
      const matchBlok = filterBlok === 'Semua' || t.blok === filterBlok;
      return inRange && matchBlok;
    });
  }, [firestoreRangeData, transaksiList, dateRange, filterBlok]);

  const uniqueWbpCount = useMemo(
    () => new Set(reportData.map((r) => r.wbpId)).size,
    [reportData]
  );

  const uniquePhoneCount = useMemo(
    () =>
      new Set(
        reportData.map(
          (r) => r.nomorTeleponId || normalizePhoneNumber(r.nomorTujuan)
        )
      ).size,
    [reportData]
  );

  // 1. Rekap Harian
  const harianSummary = useMemo(() => {
    const map = new Map<
      string,
      { tanggal: string; total: number; wbpSet: Set<string>; phoneSet: Set<string> }
    >();
    for (const r of reportData) {
      const entry = map.get(r.tanggal) ?? {
        tanggal: r.tanggal,
        total: 0,
        wbpSet: new Set<string>(),
        phoneSet: new Set<string>(),
      };
      entry.total += 1;
      entry.wbpSet.add(r.wbpId);
      entry.phoneSet.add(r.nomorTeleponId || normalizePhoneNumber(r.nomorTujuan));
      map.set(r.tanggal, entry);
    }
    return Array.from(map.values())
      .map((item) => ({
        tanggal: item.tanggal,
        total: item.total,
        wbpUnik: item.wbpSet.size,
        nomorUnik: item.phoneSet.size,
      }))
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [reportData]);

  // 2. Rekap Mingguan
  const mingguanSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        startIso: string;
        endIso: string;
        total: number;
        wbpSet: Set<string>;
        phoneSet: Set<string>;
      }
    >();
    for (const r of reportData) {
      const wk = getMondayWeekKey(r.tanggal);
      const entry = map.get(wk.key) ?? {
        key: wk.key,
        startIso: wk.startIso,
        endIso: wk.endIso,
        total: 0,
        wbpSet: new Set<string>(),
        phoneSet: new Set<string>(),
      };
      entry.total += 1;
      entry.wbpSet.add(r.wbpId);
      entry.phoneSet.add(r.nomorTeleponId || normalizePhoneNumber(r.nomorTujuan));
      map.set(wk.key, entry);
    }
    return Array.from(map.values())
      .map((item) => ({
        key: item.key,
        periodeLabel: `${formatTanggalID(item.startIso)} – ${formatTanggalID(
          item.endIso
        )}`,
        total: item.total,
        wbpUnik: item.wbpSet.size,
        nomorUnik: item.phoneSet.size,
      }))
      .sort((a, b) => b.key.localeCompare(a.key));
  }, [reportData]);

  // 3. Rekap Bulanan
  const bulananSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        bulan: string;
        total: number;
        wbpSet: Set<string>;
        phoneSet: Set<string>;
      }
    >();
    for (const r of reportData) {
      const ym = r.tanggal.slice(0, 7);
      const entry = map.get(ym) ?? {
        bulan: ym,
        total: 0,
        wbpSet: new Set<string>(),
        phoneSet: new Set<string>(),
      };
      entry.total += 1;
      entry.wbpSet.add(r.wbpId);
      entry.phoneSet.add(r.nomorTeleponId || normalizePhoneNumber(r.nomorTujuan));
      map.set(ym, entry);
    }
    return Array.from(map.values())
      .map((item) => ({
        bulan: item.bulan,
        label: formatBulanID(item.bulan),
        total: item.total,
        wbpUnik: item.wbpSet.size,
        nomorUnik: item.phoneSet.size,
      }))
      .sort((a, b) => b.bulan.localeCompare(a.bulan));
  }, [reportData]);

  // 4. Rekap Per Blok (A-E)
  const blokSummary = useMemo(() => {
    const counts = BLOK_LIST.map((blok) => {
      const rows = reportData.filter((r) => r.blok === blok);
      const wbpUnik = new Set(rows.map((r) => r.wbpId)).size;
      const nomorUnik = new Set(
        rows.map((r) => r.nomorTeleponId || normalizePhoneNumber(r.nomorTujuan))
      ).size;
      return {
        blok,
        total: rows.length,
        wbpUnik,
        nomorUnik,
      };
    });
    const top = [...counts].sort((a, b) => b.total - a.total)[0];
    return {
      rows: counts,
      topBlok: top && top.total > 0 ? `Blok ${top.blok} (${top.total})` : '-',
    };
  }, [reportData]);

  // 5. Rekap Per WBP
  const wbpSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        wbpId: string;
        namaWbp: string;
        noRegistrasi: string;
        blok: BlokType;
        kamar: string;
        total: number;
        phoneSet: Set<string>;
        terakhir: string;
      }
    >();
    for (const r of reportData) {
      const entry = map.get(r.wbpId) ?? {
        wbpId: r.wbpId,
        namaWbp: r.namaWbp,
        noRegistrasi: r.noRegistrasi,
        blok: r.blok,
        kamar: r.kamar,
        total: 0,
        phoneSet: new Set<string>(),
        terakhir: r.tanggal,
      };
      entry.total += 1;
      entry.phoneSet.add(r.nomorTeleponId || normalizePhoneNumber(r.nomorTujuan));
      if (r.tanggal > entry.terakhir) entry.terakhir = r.tanggal;
      map.set(r.wbpId, entry);
    }
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        nomorUnik: item.phoneSet.size,
      }))
      .sort((a, b) => b.total - a.total || a.namaWbp.localeCompare(b.namaWbp));
  }, [reportData]);

  // 6. Rekap Per Nomor Telepon
  const nomorSummary = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        nomorTeleponId: string;
        nomorTujuan: string;
        namaPenerima: string;
        hubungan: string;
        namaWbp: string;
        wbpId: string;
        total: number;
        terakhir: string;
      }
    >();
    for (const r of reportData) {
      const key = r.nomorTeleponId || `${r.wbpId}-${normalizePhoneNumber(r.nomorTujuan)}`;
      const entry = map.get(key) ?? {
        key,
        nomorTeleponId: r.nomorTeleponId || '-',
        nomorTujuan: r.nomorTujuan,
        namaPenerima: r.namaPenerima,
        hubungan: r.hubungan,
        namaWbp: r.namaWbp,
        wbpId: r.wbpId,
        total: 0,
        terakhir: r.tanggal,
      };
      entry.total += 1;
      if (r.tanggal > entry.terakhir) entry.terakhir = r.tanggal;
      map.set(key, entry);
    }
    return Array.from(map.values()).sort(
      (a, b) => b.total - a.total || a.nomorTujuan.localeCompare(b.nomorTujuan)
    );
  }, [reportData]);

  const periodeLabel = `${formatTanggalID(dateRange.start)} s/d ${formatTanggalID(
    dateRange.end
  )}`;
  const tanggalPembuatan = new Date().toLocaleString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  // Excel-compatible UTF-8 BOM CSV Export (ZERO durasi column)
  const downloadCsv = (
    filename: string,
    headers: string[],
    rows: (string | number)[][]
  ) => {
    const escapeCsv = (val: string | number) =>
      `"${String(val).replace(/"/g, '""')}"`;
    const csvLines = [
      headers.map(escapeCsv).join(','),
      ...rows.map((row) => row.map(escapeCsv).join(',')),
    ];
    const csvContent = '\uFEFF' + csvLines.join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const suffix = `${dateRange.start}-sd-${dateRange.end}`;

    if (activeTab === 'harian') {
      downloadCsv(
        `rekap-harian-wartelsus-${suffix}.csv`,
        ['Tanggal', 'WBP Unik', 'Nomor Unik', 'Jumlah Transaksi', 'Persentase'],
        harianSummary.map((r) => [
          r.tanggal,
          r.wbpUnik,
          r.nomorUnik,
          r.total,
          reportData.length > 0
            ? `${((r.total / reportData.length) * 100).toFixed(1)}%`
            : '0.0%',
        ])
      );
      return;
    }

    if (activeTab === 'mingguan') {
      downloadCsv(
        `rekap-mingguan-wartelsus-${suffix}.csv`,
        [
          'Periode Minggu',
          'WBP Unik',
          'Nomor Unik',
          'Jumlah Transaksi',
          'Persentase',
        ],
        mingguanSummary.map((r) => [
          r.periodeLabel,
          r.wbpUnik,
          r.nomorUnik,
          r.total,
          reportData.length > 0
            ? `${((r.total / reportData.length) * 100).toFixed(1)}%`
            : '0.0%',
        ])
      );
      return;
    }

    if (activeTab === 'bulanan') {
      downloadCsv(
        `rekap-bulanan-wartelsus-${suffix}.csv`,
        ['Bulan', 'WBP Unik', 'Nomor Unik', 'Jumlah Transaksi', 'Persentase'],
        bulananSummary.map((r) => [
          r.label,
          r.wbpUnik,
          r.nomorUnik,
          r.total,
          reportData.length > 0
            ? `${((r.total / reportData.length) * 100).toFixed(1)}%`
            : '0.0%',
        ])
      );
      return;
    }

    if (activeTab === 'blok') {
      downloadCsv(
        `rekap-blok-wartelsus-${suffix}.csv`,
        ['Blok Hunian', 'WBP Unik', 'Nomor Unik', 'Jumlah Transaksi', 'Persentase'],
        blokSummary.rows.map((r) => [
          `Blok ${r.blok}`,
          r.wbpUnik,
          r.nomorUnik,
          r.total,
          reportData.length > 0
            ? `${((r.total / reportData.length) * 100).toFixed(1)}%`
            : '0.0%',
        ])
      );
      return;
    }

    if (activeTab === 'wbp') {
      downloadCsv(
        `rekap-wbp-wartelsus-${suffix}.csv`,
        [
          'No Registrasi',
          'Nama WBP',
          'Blok',
          'Kamar',
          'Nomor Unik',
          'Jumlah Transaksi',
          'Tanggal Terakhir',
        ],
        wbpSummary.map((r) => [
          r.noRegistrasi,
          r.namaWbp,
          `Blok ${r.blok}`,
          r.kamar,
          r.nomorUnik,
          r.total,
          r.terakhir,
        ])
      );
      return;
    }

    if (activeTab === 'nomor') {
      downloadCsv(
        `rekap-nomor-telepon-wartelsus-${suffix}.csv`,
        [
          'Nomor Telepon',
          'Pemilik Nomor',
          'Hubungan',
          'Nama WBP',
          'Jumlah Transaksi',
          'Tanggal Terakhir',
        ],
        nomorSummary.map((r) => [
          r.nomorTujuan,
          r.namaPenerima,
          r.hubungan,
          r.namaWbp,
          r.total,
          r.terakhir,
        ])
      );
      return;
    }

    // Default ('semua' or 'rincian'): Full Excel-compatible transaction export (NO durasi, ringkas tanpa ID internal)
    downloadCsv(
      `laporan-wartelsus-${suffix}.csv`,
      [
        'Tanggal',
        'Timestamp Tercatat',
        'No Registrasi',
        'Nama WBP',
        'Blok',
        'Kamar',
        'Nomor Telepon',
        'Pemilik Nomor',
        'Hubungan',
        'Petugas Pencatat',
        'Keterangan',
        'Status',
      ],
      reportData.map((r) => [
        r.tanggal,
        formatTimestampID(r.createdAtIso, r.tanggal),
        r.noRegistrasi,
        r.namaWbp,
        `Blok ${r.blok}`,
        r.kamar,
        r.nomorTujuan,
        r.namaPenerima,
        r.hubungan,
        r.petugas,
        r.keterangan || '-',
        r.status,
      ])
    );
  };

  const buildPdfPayload = () => ({
    namaInstansi,
    periodeLabel,
    blokLabel:
      filterBlok === 'Semua' ? 'Semua Blok (A–E)' : `Blok ${filterBlok}`,
    tanggalPembuatan,
    dateStart: dateRange.start,
    dateEnd: dateRange.end,
    totalTransaksi: reportData.length,
    uniqueWbpCount,
    uniquePhoneCount,
    topBlok: blokSummary.topBlok,
    activeTab,
    harianSummary,
    mingguanSummary,
    bulananSummary,
    blokSummaryRows: blokSummary.rows,
    wbpSummary,
    nomorSummary,
    reportData,
  });

  const handleSavePdf = () => {
    if (reportData.length === 0) return;
    setExportingPdf(true);
    setPrintNotice(null);
    try {
      exportLaporanPdf(buildPdfPayload());
      setPrintNotice('File PDF Laporan berhasil dibuat dan diunduh.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrintPdf = () => {
    if (reportData.length === 0) return;
    setPrintNotice(null);

    const inIframe = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    try {
      window.print();
    } catch {
      // Ignore if print blocked
    }

    if (inIframe) {
      setExportingPdf(true);
      try {
        exportLaporanPdf(buildPdfPayload());
        setPrintNotice(
          'Pratinjau iframe membatasi dialog cetak browser; file PDF Laporan siap cetak telah otomatis diunduh.'
        );
      } finally {
        setExportingPdf(false);
      }
    }
  };

  const showSection = (tab: Exclude<RecapTab, 'semua'>) =>
    activeTab === 'semua' || activeTab === tab;

  return (
    <div className="space-y-5">
      {/* Filter & Export Controls */}
      <section className="no-print bg-white border border-slate-200 rounded-[12px] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div
            role="group"
            aria-label="Pilih periode laporan"
            className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#F4F7FB] border border-slate-200 rounded-[12px] self-start"
          >
            {(
              [
                { id: 'hari', label: 'Harian (Hari Ini)' },
                { id: 'minggu', label: 'Mingguan (7 Hari)' },
                { id: 'bulan', label: 'Bulanan (Bulan Ini)' },
                { id: 'kustom', label: 'Rentang Tanggal' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPreset(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-[8px] transition-colors whitespace-nowrap ${
                  preset === opt.id
                    ? 'bg-white text-[#173B59] shadow-xs'
                    : 'text-slate-600 hover:text-[#173B59]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter blok laporan"
              value={filterBlok}
              onChange={(e) =>
                setFilterBlok(e.target.value as 'Semua' | BlokType)
              }
              className="h-11 px-3.5 rounded-[12px] border border-slate-200 bg-white text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
            >
              <option value="Semua">Semua Blok (A–E)</option>
              {BLOK_LIST.map((b) => (
                <option key={b} value={b}>
                  Blok {b}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={reportData.length === 0}
              className="h-11 inline-flex items-center gap-2 px-3.5 rounded-[12px] border border-slate-200 bg-white hover:bg-[#F4F7FB] disabled:opacity-50 text-[#173B59] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
              <span>Ekspor CSV (Excel)</span>
            </button>

            <button
              type="button"
              onClick={handleSavePdf}
              disabled={reportData.length === 0 || exportingPdf}
              className="h-11 inline-flex items-center gap-2 px-3.5 rounded-[12px] border border-slate-200 bg-white hover:bg-[#F4F7FB] disabled:opacity-50 text-[#173B59] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
            >
              <FileDown className="w-4 h-4 text-[#2563EB]" />
              <span>{exportingPdf ? 'Membuat PDF...' : 'Simpan PDF'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintPdf}
              disabled={reportData.length === 0 || exportingPdf}
              className="h-11 inline-flex items-center gap-2 px-4 rounded-[12px] bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-300 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Laporan</span>
            </button>
          </div>
        </div>

        {printNotice && (
          <div
            role="status"
            className="p-3 rounded-[10px] bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{printNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setPrintNotice(null)}
              aria-label="Tutup pemberitahuan cetak"
              className="p-1 rounded-[6px] text-emerald-700 hover:bg-emerald-100"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {preset === 'kustom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 max-w-lg">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full h-10 px-3 rounded-[10px] border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-[#2563EB]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Sampai Tanggal
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full h-10 px-3 rounded-[10px] border border-slate-200 text-sm tabular-nums focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>
        )}

        {/* Recap Section Tabs */}
        <div className="pt-2 border-t border-slate-100 overflow-x-auto">
          <div
            role="tablist"
            aria-label="Jenis rekapitulasi laporan"
            className="inline-flex items-center gap-1 p-1 bg-[#F4F7FB] border border-slate-200 rounded-[12px]"
          >
            {(
              [
                { id: 'semua', label: 'Semua Rekap' },
                { id: 'harian', label: 'Rekap Harian' },
                { id: 'mingguan', label: 'Rekap Mingguan' },
                { id: 'bulanan', label: 'Rekap Bulanan' },
                { id: 'blok', label: 'Per Blok' },
                { id: 'wbp', label: 'Per WBP' },
                { id: 'nomor', label: 'Per Nomor Telepon' },
                { id: 'rincian', label: 'Rincian' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-[8px] transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-white text-[#173B59] shadow-xs'
                    : 'text-slate-600 hover:text-[#173B59]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {rangeError && (
        <div className="no-print p-3.5 rounded-[12px] bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{rangeError}</span>
        </div>
      )}

      {/* Official Header for Print/PDF (also visible concisely on print preview) */}
      <header className="bg-white border border-slate-200 rounded-[12px] p-5 sm:p-6 print:border-0 print:border-b-2 print:border-[#173B59] print:rounded-none print:px-0 print:pt-0 print:pb-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#173B59]">
              WARTELSUS DIGITAL
            </h2>
            <p className="mt-0.5 text-xs sm:text-sm font-medium text-slate-600">
              Laporan Penggunaan Wartelsus · {namaInstansi}
            </p>
          </div>
          <div className="text-xs text-slate-600 sm:text-right space-y-0.5 tabular-nums">
            <div>
              <span className="font-medium text-[#173B59]">
                Periode Laporan:
              </span>{' '}
              {periodeLabel} ·{' '}
              {filterBlok === 'Semua'
                ? 'Semua Blok (A–E)'
                : `Blok ${filterBlok}`}
            </div>
            <div>
              <span className="font-medium text-[#173B59]">
                Tanggal Pembuatan:
              </span>{' '}
              {tanggalPembuatan}
            </div>
          </div>
        </div>
      </header>

      {/* Period Summary Stats */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:grid-cols-4">
        <div className="bg-white border border-slate-200 rounded-[12px] p-5">
          <p className="text-xs font-medium text-slate-500">Total Transaksi</p>
          <p className="mt-2 text-2xl font-bold text-[#173B59] tabular-nums">
            {reportData.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Sumber: Cloud Firestore
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-[12px] p-5">
          <p className="text-xs font-medium text-slate-500">WBP Unik</p>
          <p className="mt-2 text-2xl font-bold text-[#173B59] tabular-nums">
            {uniqueWbpCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Warga binaan menggunakan layanan
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-[12px] p-5">
          <p className="text-xs font-medium text-slate-500">
            Nomor Telepon Unik
          </p>
          <p className="mt-2 text-2xl font-bold text-[#173B59] tabular-nums">
            {uniquePhoneCount}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tujuan komunikasi terhubung
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-[12px] p-5">
          <p className="text-xs font-medium text-slate-500">
            Blok Aktivitas Tertinggi
          </p>
          <p className="mt-2 text-2xl font-bold text-[#173B59] tabular-nums">
            {blokSummary.topBlok}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Berdasarkan jumlah transaksi
          </p>
        </div>
      </section>

      {dataLoading || fetchingRange ? (
        <div className="bg-white border border-slate-200 rounded-[12px] p-6 space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-10 bg-slate-100 rounded-[8px] animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Rekap Harian */}
          {showSection('harian') && (
            <section className="print-section bg-white border border-slate-200 rounded-[12px] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-[#173B59]">
                  Rekap Harian
                </h3>
                <span className="text-xs text-slate-500 tabular-nums">
                  {harianSummary.length} hari
                </span>
              </div>
              {harianSummary.length === 0 ? (
                <div className="px-6 py-8 text-center text-xs text-slate-500">
                  Tidak ada catatan transaksi pada periode ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-5">Tanggal</th>
                        <th className="py-3 px-4 text-right">WBP Unik</th>
                        <th className="py-3 px-4 text-right">Nomor Unik</th>
                        <th className="py-3 px-4 text-right">
                          Jumlah Transaksi
                        </th>
                        <th className="py-3 px-5 text-right">Persentase</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {harianSummary.map((row) => (
                        <tr key={row.tanggal}>
                          <td className="py-3 px-5 font-medium text-[#173B59] tabular-nums whitespace-nowrap">
                            {formatTanggalID(row.tanggal)}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                            {row.wbpUnik}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                            {row.nomorUnik}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#0F172A]">
                            {row.total}
                          </td>
                          <td className="py-3 px-5 text-right tabular-nums text-slate-500">
                            {reportData.length > 0
                              ? `${((row.total / reportData.length) * 100).toFixed(
                                  1
                                )}%`
                              : '0.0%'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* Rekap Mingguan */}
          {showSection('mingguan') && (
            <section className="print-section bg-white border border-slate-200 rounded-[12px] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-[#173B59]">
                  Rekap Mingguan
                </h3>
                <span className="text-xs text-slate-500 tabular-nums">
                  {mingguanSummary.length} minggu
                </span>
              </div>
              {mingguanSummary.length === 0 ? (
                <div className="px-6 py-8 text-center text-xs text-slate-500">
                  Tidak ada catatan mingguan pada periode ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-5">Rentang Minggu (Sen–Min)</th>
                        <th className="py-3 px-4 text-right">WBP Unik</th>
                        <th className="py-3 px-4 text-right">Nomor Unik</th>
                        <th className="py-3 px-4 text-right">
                          Jumlah Transaksi
                        </th>
                        <th className="py-3 px-5 text-right">Persentase</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {mingguanSummary.map((row) => (
                        <tr key={row.key}>
                          <td className="py-3 px-5 font-medium text-[#173B59] tabular-nums whitespace-nowrap">
                            {row.periodeLabel}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                            {row.wbpUnik}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                            {row.nomorUnik}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#0F172A]">
                            {row.total}
                          </td>
                          <td className="py-3 px-5 text-right tabular-nums text-slate-500">
                            {reportData.length > 0
                              ? `${((row.total / reportData.length) * 100).toFixed(
                                  1
                                )}%`
                              : '0.0%'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* Rekap Bulanan */}
          {showSection('bulanan') && (
            <section className="print-section bg-white border border-slate-200 rounded-[12px] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-[#173B59]">
                  Rekap Bulanan
                </h3>
                <span className="text-xs text-slate-500 tabular-nums">
                  {bulananSummary.length} bulan
                </span>
              </div>
              {bulananSummary.length === 0 ? (
                <div className="px-6 py-8 text-center text-xs text-slate-500">
                  Tidak ada catatan bulanan pada periode ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-5">Bulan</th>
                        <th className="py-3 px-4 text-right">WBP Unik</th>
                        <th className="py-3 px-4 text-right">Nomor Unik</th>
                        <th className="py-3 px-4 text-right">
                          Jumlah Transaksi
                        </th>
                        <th className="py-3 px-5 text-right">Persentase</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {bulananSummary.map((row) => (
                        <tr key={row.bulan}>
                          <td className="py-3 px-5 font-medium text-[#173B59] whitespace-nowrap">
                            {row.label}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                            {row.wbpUnik}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                            {row.nomorUnik}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#0F172A]">
                            {row.total}
                          </td>
                          <td className="py-3 px-5 text-right tabular-nums text-slate-500">
                            {reportData.length > 0
                              ? `${((row.total / reportData.length) * 100).toFixed(
                                  1
                                )}%`
                              : '0.0%'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* Rekap Per Blok (A-E) */}
          {showSection('blok') && (
            <section className="print-section bg-white border border-slate-200 rounded-[12px] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100">
                <h3 className="text-base font-semibold text-[#173B59]">
                  Rekapitulasi Per Blok (A–E)
                </h3>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-5">Blok Hunian</th>
                      <th className="py-3 px-4 text-right">WBP Unik</th>
                      <th className="py-3 px-4 text-right">Nomor Unik</th>
                      <th className="py-3 px-4 text-right">Jumlah Transaksi</th>
                      <th className="py-3 px-5 text-right">Persentase</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {blokSummary.rows.map((row) => {
                      const pct =
                        reportData.length > 0
                          ? ((row.total / reportData.length) * 100).toFixed(1)
                          : '0.0';
                      return (
                        <tr key={row.blok}>
                          <td className="py-3 px-5 font-medium text-[#173B59]">
                            Blok {row.blok}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                            {row.wbpUnik}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                            {row.nomorUnik}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#0F172A]">
                            {row.total}
                          </td>
                          <td className="py-3 px-5 text-right tabular-nums text-slate-500">
                            {pct}%
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="bg-[#F4F7FB]/80 font-semibold text-[#173B59]">
                      <td className="py-3 px-5">Total Keseluruhan</td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {uniqueWbpCount}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {uniquePhoneCount}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {reportData.length}
                      </td>
                      <td className="py-3 px-5 text-right tabular-nums">100%</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Rekap Per WBP */}
          {showSection('wbp') && (
            <section className="print-section bg-white border border-slate-200 rounded-[12px] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-[#173B59]">
                  Rekapitulasi Per WBP
                </h3>
                <span className="text-xs text-slate-500 tabular-nums">
                  {wbpSummary.length} WBP
                </span>
              </div>
              {wbpSummary.length === 0 ? (
                <div className="px-6 py-8 text-center text-xs text-slate-500">
                  Tidak ada data penggunaan per WBP pada periode ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-5 whitespace-nowrap">
                          Nama WBP
                        </th>
                        <th className="py-3 px-4 whitespace-nowrap">
                          Blok / Kamar
                        </th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">
                          Nomor Unik
                        </th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">
                          Jumlah Transaksi
                        </th>
                        <th className="py-3 px-5 text-right whitespace-nowrap">
                          Terakhir
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {wbpSummary.map((row) => (
                        <tr key={row.wbpId}>
                          <td className="py-3 px-5 font-medium text-[#0F172A]">
                            {row.namaWbp}
                          </td>
                          <td className="py-3 px-4 text-slate-700 tabular-nums whitespace-nowrap">
                            Blok {row.blok} · {row.kamar}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums text-slate-700">
                            {row.nomorUnik}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#0F172A]">
                            {row.total}
                          </td>
                          <td className="py-3 px-5 text-right text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {formatTanggalID(row.terakhir)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* Rekap Per Nomor Telepon */}
          {showSection('nomor') && (
            <section className="print-section bg-white border border-slate-200 rounded-[12px] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-[#173B59]">
                  Rekapitulasi Per Nomor Telepon
                </h3>
                <span className="text-xs text-slate-500 tabular-nums">
                  {nomorSummary.length} nomor
                </span>
              </div>
              {nomorSummary.length === 0 ? (
                <div className="px-6 py-8 text-center text-xs text-slate-500">
                  Tidak ada data penggunaan per nomor telepon pada periode ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-5 whitespace-nowrap">
                          Nomor Telepon
                        </th>
                        <th className="py-3 px-4 whitespace-nowrap">
                          Pemilik Nomor
                        </th>
                        <th className="py-3 px-4 whitespace-nowrap">Nama WBP</th>
                        <th className="py-3 px-4 text-right whitespace-nowrap">
                          Jumlah Transaksi
                        </th>
                        <th className="py-3 px-5 text-right whitespace-nowrap">
                          Terakhir
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {nomorSummary.map((row) => (
                        <tr key={row.key}>
                          <td className="py-3 px-5 font-mono text-xs font-semibold text-[#173B59] tabular-nums whitespace-nowrap">
                            {row.nomorTujuan}
                          </td>
                          <td className="py-3 px-4 text-slate-800 whitespace-nowrap">
                            {row.namaPenerima} ({row.hubungan})
                          </td>
                          <td className="py-3 px-4 font-medium text-[#0F172A] whitespace-nowrap">
                            {row.namaWbp}
                          </td>
                          <td className="py-3 px-4 text-right font-semibold tabular-nums text-[#0F172A]">
                            {row.total}
                          </td>
                          <td className="py-3 px-5 text-right text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {formatTanggalID(row.terakhir)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* Detailed Report Preview Table (TANPA kolom durasi) */}
          {showSection('rincian') && (
            <section className="bg-white border border-slate-200 rounded-[12px] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                <h3 className="text-base font-semibold text-[#173B59]">
                  Rincian Transaksi Periode Terpilih
                </h3>
                <span className="text-xs text-slate-500 tabular-nums">
                  {reportData.length} baris data
                </span>
              </div>

              {reportData.length === 0 ? (
                <div className="px-6 py-10 text-center text-sm text-slate-500">
                  Tidak ada transaksi pada rentang tanggal dan blok yang dipilih.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F4F7FB] border-b border-slate-200 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-5 whitespace-nowrap">Tanggal</th>
                        <th className="py-3 px-4 whitespace-nowrap">
                          Nama WBP
                        </th>
                        <th className="py-3 px-4 whitespace-nowrap">Blok</th>
                        <th className="py-3 px-4 whitespace-nowrap">
                          Nomor Telepon
                        </th>
                        <th className="py-3 px-4 whitespace-nowrap">
                          Pemilik Nomor
                        </th>
                        <th className="py-3 px-4 whitespace-nowrap">Petugas</th>
                        <th className="py-3 px-5 whitespace-nowrap">
                          Keterangan
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {reportData.map((r) => (
                        <tr key={r.id}>
                          <td className="py-3 px-5 text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {formatTanggalID(r.tanggal)}
                          </td>
                          <td className="py-3 px-4 font-medium text-[#0F172A] whitespace-nowrap">
                            {r.namaWbp}
                          </td>
                          <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                            Blok {r.blok} ({r.kamar})
                          </td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                            {r.nomorTujuan}
                          </td>
                          <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                            {r.namaPenerima} ({r.hubungan})
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                            {r.petugas}
                          </td>
                          <td className="py-3 px-5 text-xs text-slate-600">
                            {r.keterangan || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
