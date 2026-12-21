import React, { useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Printer,
  Search,
  Layers,
  Download,
  FileDown,
  CheckCircle2,
  Check,
  X,
  RotateCcw,
} from 'lucide-react';
import { KartuQrLayoutOption, WbpRecord } from '../types';
import { formatTanggalID } from '../utils/formatters';

interface KartuQrPageProps {
  wbpList: WbpRecord[];
  blokList: string[];
  namaInstansi: string;
  initialSelectedWbpId?: string | null;
  onMarkPrinted: (cards: WbpRecord[]) => Promise<void>;
  onResetPrinted: (wbpIds: string[]) => Promise<void>;
}

type PrintStatusFilter = 'semua' | 'belum' | 'sudah';

const LAYOUT_OPTIONS: Array<{
  value: KartuQrLayoutOption;
  label: string;
  detail: string;
}> = [
  { value: 6, label: '6 / A4', detail: '2×3 Besar' },
  { value: 8, label: '8 / A4', detail: '2×4 Standar' },
  { value: 10, label: '10 / A4', detail: '2×5 Ringkas' },
];

export function KartuQrPage({
  wbpList,
  blokList,
  namaInstansi,
  initialSelectedWbpId,
  onMarkPrinted,
  onResetPrinted,
}: KartuQrPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterBlok, setFilterBlok] = useState<string>('Semua');
  const [printStatusFilter, setPrintStatusFilter] =
    useState<PrintStatusFilter>('semua');
  const [layoutPerPage, setLayoutPerPage] = useState<KartuQrLayoutOption>(8);
  const [autoMarkPrinted, setAutoMarkPrinted] = useState(true);
  const [updatingPrintStatus, setUpdatingPrintStatus] = useState(false);

  const effectiveBlokList = useMemo(
    () =>
      Array.from(new Set([...blokList, ...wbpList.map((w) => w.blok)])).filter(
        Boolean
      ),
    [blokList, wbpList]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>(() => {
    if (initialSelectedWbpId) return [initialSelectedWbpId];
    return wbpList[0]?.id ? [wbpList[0].id] : [];
  });
  const [selectionMode, setSelectionMode] = useState<'selected' | 'all'>(
    'selected'
  );
  const userClearedRef = useRef(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [printNotice, setPrintNotice] = useState<string | null>(null);

  React.useEffect(() => {
    if (initialSelectedWbpId) {
      userClearedRef.current = false;
      setSelectedIds([initialSelectedWbpId]);
      setSelectionMode('selected');
    }
  }, [initialSelectedWbpId]);

  React.useEffect(() => {
    if (
      !userClearedRef.current &&
      !initialSelectedWbpId &&
      selectedIds.length === 0 &&
      wbpList.length > 0
    ) {
      setSelectedIds([wbpList[0].id]);
    }
  }, [wbpList, initialSelectedWbpId, selectedIds.length]);

  const printSummary = useMemo(() => {
    let sudah = 0;
    for (const w of wbpList) {
      if ((w.qrPrintCount ?? 0) > 0) sudah += 1;
    }
    return {
      total: wbpList.length,
      sudah,
      belum: wbpList.length - sudah,
    };
  }, [wbpList]);

  const filteredWbp = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return wbpList.filter((w) => {
      const matchBlok = filterBlok === 'Semua' || w.blok === filterBlok;
      const isPrinted = (w.qrPrintCount ?? 0) > 0;
      const matchPrintStatus =
        printStatusFilter === 'semua' ||
        (printStatusFilter === 'sudah' ? isPrinted : !isPrinted);
      const matchSearch =
        !q ||
        w.nama.toLowerCase().includes(q) ||
        w.noRegistrasi.toLowerCase().includes(q) ||
        w.id.toLowerCase().includes(q);
      return matchBlok && matchPrintStatus && matchSearch;
    });
  }, [wbpList, searchQuery, filterBlok, printStatusFilter]);

  const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const selectedWbpList = useMemo(
    () => wbpList.filter((w) => selectedIdSet.has(w.id)),
    [wbpList, selectedIdSet]
  );

  const cardsToRender =
    selectionMode === 'all' ? filteredWbp : selectedWbpList;

  const allFilteredSelected =
    filteredWbp.length > 0 &&
    filteredWbp.every((w) => selectedIdSet.has(w.id));

  const totalSheets = Math.ceil(cardsToRender.length / layoutPerPage);

  const handleToggleSelectWbp = (wbpId: string) => {
    userClearedRef.current = false;
    setSelectionMode('selected');
    setSelectedIds((prev) =>
      prev.includes(wbpId)
        ? prev.filter((id) => id !== wbpId)
        : [...prev, wbpId]
    );
  };

  const handleSelectAllFiltered = () => {
    if (filteredWbp.length === 0) return;
    userClearedRef.current = false;
    setSelectionMode('selected');
    const filteredIds = filteredWbp.map((w) => w.id);
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredIds);
      setSelectedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
      return;
    }
    setSelectedIds((prev) => {
      const merged = new Set(prev);
      filteredIds.forEach((id) => merged.add(id));
      return Array.from(merged);
    });
  };

  const handleSelectUnprinted = () => {
    const unprintedIds = wbpList
      .filter(
        (w) =>
          (w.qrPrintCount ?? 0) === 0 &&
          (filterBlok === 'Semua' || w.blok === filterBlok)
      )
      .map((w) => w.id);
    userClearedRef.current = unprintedIds.length === 0;
    setSelectionMode('selected');
    setSelectedIds(unprintedIds);
    setPrintStatusFilter('belum');
  };

  const handleClearSelection = () => {
    userClearedRef.current = true;
    setSelectionMode('selected');
    setSelectedIds([]);
  };

  const handleManualMarkPrinted = async () => {
    if (cardsToRender.length === 0) return;
    setUpdatingPrintStatus(true);
    try {
      await onMarkPrinted(cardsToRender);
    } finally {
      setUpdatingPrintStatus(false);
    }
  };

  const handleManualResetPrinted = async () => {
    const printedIds = cardsToRender
      .filter((w) => (w.qrPrintCount ?? 0) > 0)
      .map((w) => w.id);
    if (printedIds.length === 0) return;
    setUpdatingPrintStatus(true);
    try {
      await onResetPrinted(printedIds);
    } finally {
      setUpdatingPrintStatus(false);
    }
  };

  const handleSavePdf = async () => {
    if (cardsToRender.length === 0) return;
    setExportingPdf(true);
    setPrintNotice(null);
    try {
      const { exportKartuQrPdf } = await import('../utils/pdfExport');
      await exportKartuQrPdf(cardsToRender, namaInstansi, layoutPerPage);
      if (autoMarkPrinted) {
        await onMarkPrinted(cardsToRender);
      }
      setPrintNotice(
        `File PDF untuk ${cardsToRender.length} Kartu QR (layout ${layoutPerPage} kartu/A4 · ${totalSheets} halaman) berhasil diunduh${
          autoMarkPrinted ? ' dan ditandai sudah dicetak' : ''
        }.`
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrint = async () => {
    if (cardsToRender.length === 0) return;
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
        const { exportKartuQrPdf } = await import('../utils/pdfExport');
        await exportKartuQrPdf(cardsToRender, namaInstansi, layoutPerPage);
        if (autoMarkPrinted) {
          await onMarkPrinted(cardsToRender);
        }
        setPrintNotice(
          `Pratinjau iframe membatasi dialog cetak browser; file PDF Kartu QR layout ${layoutPerPage}/A4 siap cetak telah otomatis diunduh${
            autoMarkPrinted ? ' dan ditandai sudah dicetak' : ''
          }.`
        );
      } finally {
        setExportingPdf(false);
      }
    } else if (autoMarkPrinted) {
      await onMarkPrinted(cardsToRender);
    }
  };

  const handleDownloadQrSvg = (wbpId: string) => {
    const svgEl = document.getElementById(`qr-svg-${wbpId}`);
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const svgContent = serializer.serializeToString(svgEl);
    const blob = new Blob([svgContent], {
      type: 'image/svg+xml;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `QR-${wbpId}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const isCompactLayout = layoutPerPage === 10;
  const isLargeLayout = layoutPerPage === 6;

  return (
    <div className="space-y-6">
      {/* Toolbar: Search, Blok Filter, Status Cetak, Layout A4 & Print/PDF */}
      <section className="no-print swiss-panel p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row flex-wrap gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="w-4 h-4 text-[#5C5C5C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari WBP untuk kartu QR..."
                aria-label="Cari WBP untuk kartu QR"
                className="w-full h-11 pl-10 pr-4 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] placeholder:text-[#737373] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111] transition-colors"
              />
            </div>

            <select
              aria-label="Filter blok kartu QR"
              value={filterBlok}
              onChange={(e) => setFilterBlok(e.target.value)}
              className="h-11 px-3.5 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111] transition-colors"
            >
              <option value="Semua">Semua Blok</option>
              {effectiveBlokList.map((b) => (
                <option key={b} value={b}>
                  Blok {b}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter status cetak kartu QR"
              value={printStatusFilter}
              onChange={(e) =>
                setPrintStatusFilter(e.target.value as PrintStatusFilter)
              }
              className="h-11 px-3.5 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111] transition-colors"
            >
              <option value="semua">
                Semua Status ({printSummary.total})
              </option>
              <option value="belum">
                Belum Dicetak ({printSummary.belum})
              </option>
              <option value="sudah">
                Sudah Dicetak ({printSummary.sudah})
              </option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-0.5 bg-[#F3F2EE] border border-[#D4D4CF] rounded-[2px]">
              <button
                type="button"
                onClick={() => setSelectionMode('selected')}
                className={`px-3 py-1.5 text-xs font-medium rounded-[2px] transition-colors whitespace-nowrap tabular-nums ${
                  selectionMode === 'selected'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#404040] hover:text-[#111111]'
                }`}
              >
                Terpilih ({selectedWbpList.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectionMode('all')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-[2px] transition-colors whitespace-nowrap tabular-nums ${
                  selectionMode === 'all'
                    ? 'bg-[#111111] text-white'
                    : 'text-[#404040] hover:text-[#111111]'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Semua Hasil ({filteredWbp.length})</span>
              </button>
            </div>

            {cardsToRender.length === 1 && (
              <button
                type="button"
                onClick={() => handleDownloadQrSvg(cardsToRender[0].id)}
                className="h-11 inline-flex items-center gap-2 px-4 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] text-[#111111] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>SVG</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleSavePdf()}
              disabled={cardsToRender.length === 0 || exportingPdf}
              className="h-11 inline-flex items-center gap-2 px-4 rounded-[2px] border border-[#111111] bg-white hover:bg-[#F3F2EE] disabled:opacity-50 text-[#111111] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <FileDown className="w-4 h-4" />
              <span>{exportingPdf ? 'Membuat PDF...' : 'Simpan PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handlePrint()}
              disabled={cardsToRender.length === 0 || exportingPdf}
              className="h-11 inline-flex items-center gap-2 px-5 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] disabled:bg-[#EBEAE6] disabled:text-[#999994] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Kartu QR</span>
            </button>
          </div>
        </div>

        {/* Layout A4 & Print Tracking Options */}
        <div className="pt-3 border-t border-[#E8E8E4] flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-[11px] uppercase tracking-wider text-[#5C5C5C]">
              Layout A4:
            </span>
            <div
              role="group"
              aria-label="Pilih jumlah kartu per lembar A4"
              className="inline-flex p-0.5 bg-[#F3F2EE] border border-[#D4D4CF] rounded-[2px]"
            >
              {LAYOUT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setLayoutPerPage(opt.value)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-[2px] transition-colors whitespace-nowrap ${
                    layoutPerPage === opt.value
                      ? 'bg-[#111111] text-white'
                      : 'text-[#404040] hover:text-[#111111]'
                  }`}
                >
                  <span className="font-mono">{opt.label}</span>{' '}
                  <span className="hidden sm:inline text-[11px] opacity-80">
                    ({opt.detail})
                  </span>
                </button>
              ))}
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#404040] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoMarkPrinted}
                onChange={(e) => setAutoMarkPrinted(e.target.checked)}
                className="w-4 h-4 accent-[#C92A2A] rounded-[2px]"
              />
              <span>Otomatis tandai sudah dicetak saat cetak/PDF</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleManualMarkPrinted()}
              disabled={cardsToRender.length === 0 || updatingPrintStatus}
              className="h-9 inline-flex items-center gap-1.5 px-3 rounded-[2px] border border-[#BBD6C6] bg-[#EEF5F1] hover:bg-[#165B38] hover:text-white disabled:opacity-40 text-[#165B38] text-xs font-medium transition-colors whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Tandai Dicetak</span>
            </button>

            <button
              type="button"
              onClick={() => void handleManualResetPrinted()}
              disabled={
                cardsToRender.every((w) => (w.qrPrintCount ?? 0) === 0) ||
                updatingPrintStatus
              }
              className="h-9 inline-flex items-center gap-1.5 px-3 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] disabled:opacity-40 text-[#404040] text-xs font-medium transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Status</span>
            </button>
          </div>
        </div>

        {printNotice && (
          <div
            role="status"
            className="p-3.5 bg-[#EEF5F1] border border-[#BBD6C6] text-[#165B38] text-xs flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{printNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setPrintNotice(null)}
              aria-label="Tutup pemberitahuan cetak"
              className="p-1.5 rounded-[2px] text-[#165B38] hover:bg-[#165B38]/10 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Main Split: Selector List + Printable Card Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 print:block gap-6 items-start">
        {/* WBP Multi-Select List (hidden when printing) */}
        <section className="no-print lg:col-span-5 swiss-panel overflow-hidden">
          <div className="px-5 py-4 border-b-2 border-[#111111] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#111111] leading-tight">
                  Pilih Warga Binaan
                </h2>
                <p className="text-[11px] font-mono text-[#5C5C5C] tabular-nums mt-0.5">
                  {selectedWbpList.length} dipilih · {printSummary.belum} belum
                  pernah dicetak
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSelectUnprinted}
                  disabled={printSummary.belum === 0}
                  className="min-h-[34px] px-2.5 py-1 rounded-[2px] border border-[#EAB8B8] bg-[#FDF2F2] hover:bg-[#C92A2A] hover:text-white disabled:opacity-40 text-xs font-medium text-[#8F1D1D] whitespace-nowrap transition-colors"
                >
                  Pilih Belum Dicetak
                </button>
                <button
                  type="button"
                  onClick={handleSelectAllFiltered}
                  disabled={filteredWbp.length === 0}
                  className="min-h-[34px] px-3 py-1 rounded-[2px] border border-[#111111] bg-[#111111] hover:bg-[#C92A2A] hover:border-[#C92A2A] disabled:opacity-40 text-xs font-medium text-white whitespace-nowrap transition-colors"
                >
                  {allFilteredSelected ? 'Batal Tampil' : 'Pilih Semua'}
                </button>
                <button
                  type="button"
                  onClick={handleClearSelection}
                  disabled={selectedIds.length === 0}
                  className="min-h-[34px] px-2.5 py-1 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] disabled:opacity-40 text-xs font-medium text-[#404040] whitespace-nowrap transition-colors"
                >
                  Kosongkan
                </button>
              </div>
            </div>
          </div>

          {filteredWbp.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#5C5C5C]">
              Tidak ada WBP ditemukan untuk filter saat ini.
            </div>
          ) : (
            <div className="divide-y divide-[#E8E8E4] max-h-[520px] overflow-y-auto">
              {filteredWbp.map((w) => {
                const isSelected = selectedIdSet.has(w.id);
                const printCount = w.qrPrintCount ?? 0;
                const isPrinted = printCount > 0;
                const lastPrintLabel = w.qrPrintedAtIso
                  ? formatTanggalID(w.qrPrintedAtIso.slice(0, 10))
                  : '';

                return (
                  <button
                    key={w.id}
                    type="button"
                    role="checkbox"
                    aria-checked={isSelected}
                    onClick={() => handleToggleSelectWbp(w.id)}
                    className={`w-full min-h-[62px] px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors ${
                      isSelected ? 'bg-[#F3F2EE]' : 'bg-white hover:bg-[#FAFAF8]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`w-4 h-4 rounded-[2px] border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[#C92A2A] border-[#C92A2A] text-white'
                            : 'bg-white border-[#999994]'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#111111] truncate">
                          {w.nama}
                        </div>
                        <div className="text-xs text-[#5C5C5C] font-mono tabular-nums truncate">
                          {w.noRegistrasi} · Blok {w.blok} / {w.kamar}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`px-1.5 py-0.5 font-mono text-[10px] font-medium border rounded-[2px] whitespace-nowrap tabular-nums ${
                          isPrinted
                            ? 'bg-[#EEF5F1] border-[#BBD6C6] text-[#165B38]'
                            : 'bg-[#FDF2F2] border-[#EAB8B8] text-[#8F1D1D]'
                        }`}
                      >
                        {isPrinted ? `Dicetak ${printCount}×` : 'Belum Dicetak'}
                      </span>
                      <span className="text-[10px] font-mono text-[#737373] tabular-nums">
                        {isPrinted && lastPrintLabel ? lastPrintLabel : w.id}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Card Preview Area */}
        <section className="lg:col-span-7 print:w-full space-y-3">
          {cardsToRender.length > 0 && (
            <div className="no-print flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#5C5C5C]">
              <span className="tabular-nums">
                Pratinjau {cardsToRender.length} Kartu QR · Layout{' '}
                {layoutPerPage}/A4 ({totalSheets} lembar)
              </span>
              <span className="tabular-nums">
                {cardsToRender.filter((w) => (w.qrPrintCount ?? 0) === 0).length}{' '}
                belum pernah dicetak
              </span>
            </div>
          )}

          {cardsToRender.length === 0 ? (
            <div className="swiss-panel p-10 text-center text-sm text-[#5C5C5C]">
              Centang satu atau beberapa WBP di daftar (atau klik Pilih Belum
              Dicetak) untuk menampilkan pratinjau Kartu QR.
            </div>
          ) : (
            <div
              className={`grid ${
                cardsToRender.length > 1
                  ? isCompactLayout
                    ? 'grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-3 print:gap-2.5'
                    : isLargeLayout
                    ? 'grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-5 print:gap-4'
                    : 'grid-cols-1 md:grid-cols-2 print:grid-cols-2 gap-4 print:gap-3'
                  : 'grid-cols-1 max-w-md mx-auto lg:mx-0'
              }`}
            >
              {cardsToRender.map((wbp) => {
                const printCount = wbp.qrPrintCount ?? 0;
                return (
                  <article
                    key={wbp.id}
                    className="print-card bg-white border border-[#111111] overflow-hidden"
                  >
                    {/* Swiss Editorial Institutional Header */}
                    <div
                      className={`bg-[#111111] text-white border-b-2 border-[#C92A2A] flex items-center justify-between gap-2 ${
                        isCompactLayout
                          ? 'px-3.5 py-2'
                          : isLargeLayout
                          ? 'px-5 py-4'
                          : 'px-4 py-3'
                      }`}
                    >
                      <div className="min-w-0">
                        <div
                          className={`font-editorial font-semibold leading-none tracking-tight truncate ${
                            isCompactLayout ? 'text-base' : 'text-lg'
                          }`}
                        >
                          Wartelsus Digital
                        </div>
                        {!isCompactLayout && (
                          <div className="mt-1 text-[10px] text-[#D4D4CF] truncate">
                            Kartu Identitas Layanan Telekomunikasi
                          </div>
                        )}
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-white tabular-nums shrink-0">
                        {wbp.id}
                      </span>
                    </div>

                    {/* Card Body */}
                    <div
                      className={`flex flex-col sm:flex-row items-center sm:items-stretch ${
                        isCompactLayout
                          ? 'p-3 gap-3'
                          : isLargeLayout
                          ? 'p-6 gap-5'
                          : 'p-4 gap-4'
                      }`}
                    >
                      <div
                        className={`bg-white border border-[#111111] shrink-0 flex flex-col items-center justify-center ${
                          isCompactLayout ? 'p-1.5' : 'p-2.5'
                        }`}
                      >
                        <QRCodeSVG
                          id={`qr-svg-${wbp.id}`}
                          value={wbp.id}
                          size={isCompactLayout ? 82 : isLargeLayout ? 140 : 112}
                          level="M"
                          fgColor="#111111"
                          bgColor="#FFFFFF"
                        />
                        <span className="mt-1 font-mono text-[9px] text-[#5C5C5C] tabular-nums">
                          {wbp.id}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0 w-full flex flex-col justify-between space-y-2 text-center sm:text-left">
                        <div>
                          <div className="text-[10px] text-[#5C5C5C]">
                            Nama Warga Binaan
                          </div>
                          <h3
                            className={`mt-0.5 font-editorial font-semibold text-[#111111] leading-tight ${
                              isCompactLayout
                                ? 'text-base'
                                : isLargeLayout
                                ? 'text-2xl'
                                : 'text-xl'
                            }`}
                          >
                            {wbp.nama}
                          </h3>
                          <p className="mt-0.5 font-mono text-[11px] text-[#404040] tabular-nums">
                            Reg: {wbp.noRegistrasi}
                          </p>
                        </div>

                        <div
                          className={`grid grid-cols-2 gap-2 border-t border-[#E8E8E4] text-xs ${
                            isCompactLayout ? 'pt-1.5' : 'pt-2.5'
                          }`}
                        >
                          <div>
                            <div className="text-[10px] text-[#5C5C5C]">
                              Blok / Kamar
                            </div>
                            <div className="font-semibold text-[#111111] tabular-nums text-[11px]">
                              Blok {wbp.blok} · {wbp.kamar}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-[#5C5C5C]">
                              Status Kartu
                            </div>
                            <div
                              className={`font-semibold text-[11px] ${
                                wbp.status === 'Aktif'
                                  ? 'text-[#165B38]'
                                  : 'text-[#A61E1E]'
                              }`}
                            >
                              {wbp.status}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Card Footer */}
                    <div
                      className={`bg-[#F3F2EE] border-t border-[#D4D4CF] flex items-center justify-between text-[#404040] ${
                        isCompactLayout
                          ? 'px-3.5 py-1.5 text-[10px]'
                          : 'px-4 py-2 text-[11px]'
                      }`}
                    >
                      <span>QR Permanen (ID Unik WBP)</span>
                      <span
                        className={`no-print font-mono text-[10px] font-medium ${
                          printCount > 0 ? 'text-[#165B38]' : 'text-[#8F1D1D]'
                        }`}
                      >
                        {printCount > 0
                          ? `Sudah dicetak ${printCount}×`
                          : 'Belum dicetak'}
                      </span>
                      <span className="hidden print:inline font-mono font-semibold text-[#111111] tabular-nums">
                        {wbp.id}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
