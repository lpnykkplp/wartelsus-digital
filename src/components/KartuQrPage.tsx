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
} from 'lucide-react';
import { WbpRecord } from '../types';

interface KartuQrPageProps {
  wbpList: WbpRecord[];
  blokList: string[];
  namaInstansi: string;
  initialSelectedWbpId?: string | null;
}

export function KartuQrPage({
  wbpList,
  blokList,
  namaInstansi,
  initialSelectedWbpId,
}: KartuQrPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterBlok, setFilterBlok] = useState<string>('Semua');

  const effectiveBlokList = useMemo(
    () =>
      Array.from(
        new Set([...blokList, ...wbpList.map((w) => w.blok)])
      ).filter(Boolean),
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

  const filteredWbp = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return wbpList.filter((w) => {
      const matchBlok = filterBlok === 'Semua' || w.blok === filterBlok;
      const matchSearch =
        !q ||
        w.nama.toLowerCase().includes(q) ||
        w.noRegistrasi.toLowerCase().includes(q) ||
        w.id.toLowerCase().includes(q);
      return matchBlok && matchSearch;
    });
  }, [wbpList, searchQuery, filterBlok]);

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

  const handleClearSelection = () => {
    userClearedRef.current = true;
    setSelectionMode('selected');
    setSelectedIds([]);
  };

  const handleSavePdf = async () => {
    if (cardsToRender.length === 0) return;
    setExportingPdf(true);
    setPrintNotice(null);
    try {
      const { exportKartuQrPdf } = await import('../utils/pdfExport');
      await exportKartuQrPdf(cardsToRender, namaInstansi);
      setPrintNotice(
        `File PDF untuk ${cardsToRender.length} Kartu QR berhasil dibuat dan diunduh.`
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
        await exportKartuQrPdf(cardsToRender, namaInstansi);
        setPrintNotice(
          'Pratinjau iframe membatasi dialog cetak browser; file PDF Kartu QR siap cetak telah otomatis diunduh.'
        );
      } finally {
        setExportingPdf(false);
      }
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

  return (
    <div className="space-y-6">
      {/* Toolbar: Search, Blok Filter, View Mode & Print/PDF */}
      <section className="no-print swiss-panel p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <div className="relative flex-1 max-w-md">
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
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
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
                WBP Terpilih ({selectedWbpList.length})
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
                <span>Unduh QR</span>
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

        <p className="text-xs text-[#5C5C5C] pt-3 border-t border-[#E8E8E4]">
          Centang satu atau beberapa WBP di daftar untuk mencetak kartu QR
          pilihan tanpa harus memilih semua WBP. Setiap QR hanya menyimpan ID
          unik permanen WBP.
        </p>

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
          <div className="px-5 py-4 border-b-2 border-[#111111] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-xl font-semibold text-[#111111] leading-tight">
                Pilih Warga Binaan
              </h2>
              <p className="text-[11px] font-mono text-[#5C5C5C] tabular-nums mt-0.5">
                {selectedWbpList.length} dipilih · {filteredWbp.length} WBP
                tampil
              </p>
            </div>
            <div className="flex items-center gap-1.5">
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
                className="min-h-[34px] px-3 py-1 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] disabled:opacity-40 text-xs font-medium text-[#404040] whitespace-nowrap transition-colors"
              >
                Kosongkan
              </button>
            </div>
          </div>

          {filteredWbp.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#5C5C5C]">
              Tidak ada WBP ditemukan.
            </div>
          ) : (
            <div className="divide-y divide-[#E8E8E4] max-h-[480px] overflow-y-auto">
              {filteredWbp.map((w) => {
                const isSelected = selectedIdSet.has(w.id);
                return (
                  <button
                    key={w.id}
                    type="button"
                    role="checkbox"
                    aria-checked={isSelected}
                    onClick={() => handleToggleSelectWbp(w.id)}
                    className={`w-full min-h-[58px] px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors ${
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
                    <span className="text-xs font-mono text-[#404040] tabular-nums shrink-0">
                      {w.id}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Card Preview Area */}
        <section className="lg:col-span-7 print:w-full space-y-3">
          {cardsToRender.length > 0 && (
            <div className="no-print flex items-center justify-between text-xs font-mono text-[#5C5C5C]">
              <span className="tabular-nums">
                Pratinjau {cardsToRender.length} Kartu QR siap cetak / ekspor
                PDF
              </span>
            </div>
          )}

          {cardsToRender.length === 0 ? (
            <div className="swiss-panel p-10 text-center text-sm text-[#5C5C5C]">
              Centang satu atau beberapa WBP di daftar untuk menampilkan
              pratinjau Kartu QR.
            </div>
          ) : (
            <div
              className={`grid gap-5 ${
                cardsToRender.length > 1
                  ? 'grid-cols-1 md:grid-cols-2 print:grid-cols-2'
                  : 'grid-cols-1 max-w-md mx-auto lg:mx-0'
              }`}
            >
              {cardsToRender.map((wbp) => (
                <article
                  key={wbp.id}
                  className="print-card bg-white border border-[#111111] overflow-hidden"
                >
                  {/* Swiss Editorial Institutional Header */}
                  <div className="bg-[#111111] text-white px-5 py-3.5 border-b-2 border-[#C92A2A] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-editorial text-lg font-semibold leading-none tracking-tight truncate">
                        Wartelsus Digital
                      </div>
                      <div className="mt-1 text-[10px] text-[#D4D4CF] truncate">
                        Kartu Identitas Layanan Telekomunikasi
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-white tabular-nums shrink-0">
                      {wbp.id}
                    </span>
                  </div>

                  {/* Card Body */}
                  <div className="p-5 flex flex-col sm:flex-row items-center sm:items-stretch gap-5">
                    <div className="p-2.5 bg-white border border-[#111111] shrink-0 flex flex-col items-center justify-center">
                      <QRCodeSVG
                        id={`qr-svg-${wbp.id}`}
                        value={wbp.id}
                        size={124}
                        level="M"
                        fgColor="#111111"
                        bgColor="#FFFFFF"
                      />
                      <span className="mt-1.5 font-mono text-[10px] text-[#5C5C5C] tabular-nums">
                        {wbp.id}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0 w-full flex flex-col justify-between space-y-3 text-center sm:text-left">
                      <div>
                        <div className="text-[11px] text-[#5C5C5C]">
                          Nama Warga Binaan
                        </div>
                        <h3 className="mt-0.5 font-editorial text-xl font-semibold text-[#111111] leading-tight">
                          {wbp.nama}
                        </h3>
                        <p className="mt-1 font-mono text-xs text-[#404040] tabular-nums">
                          Reg: {wbp.noRegistrasi}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-[#E8E8E4] text-xs">
                        <div>
                          <div className="text-[11px] text-[#5C5C5C]">
                            Blok / Kamar
                          </div>
                          <div className="font-semibold text-[#111111] tabular-nums">
                            Blok {wbp.blok} · {wbp.kamar}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#5C5C5C]">
                            Status Kartu
                          </div>
                          <div
                            className={`font-semibold ${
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
                  <div className="px-5 py-2.5 bg-[#F3F2EE] border-t border-[#D4D4CF] flex items-center justify-between text-[11px] text-[#404040]">
                    <span>QR Permanen (ID Unik WBP)</span>
                    <span className="font-mono font-semibold text-[#111111] tabular-nums">
                      {wbp.id}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
