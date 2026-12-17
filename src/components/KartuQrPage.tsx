import React, { useMemo, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Printer,
  Search,
  ShieldCheck,
  Layers,
  Download,
  FileDown,
  CheckCircle2,
  Check,
  X,
} from 'lucide-react';
import { BLOK_LIST } from '../data/mockData';
import { BlokType, WbpRecord } from '../types';
import { exportKartuQrPdf } from '../utils/pdfExport';

interface KartuQrPageProps {
  wbpList: WbpRecord[];
  namaInstansi: string;
  initialSelectedWbpId?: string | null;
}

export function KartuQrPage({
  wbpList,
  namaInstansi,
  initialSelectedWbpId,
}: KartuQrPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterBlok, setFilterBlok] = useState<'Semua' | BlokType>('Semua');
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
    <div className="space-y-5">
      {/* Toolbar: Search, Blok Filter, View Mode & Print/PDF */}
      <section className="no-print mindora-card rounded-[24px] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row gap-3 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#84948F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari WBP untuk kartu QR..."
                aria-label="Cari WBP untuk kartu QR"
                className="w-full h-11 pl-11 pr-4 rounded-full border border-[#D5DFDC] bg-white text-sm text-[#2F3E46] placeholder:text-[#84948F] focus:outline-none focus:border-[#5E8B7E] focus:ring-2 focus:ring-[#5E8B7E]/20 transition-colors"
              />
            </div>

            <select
              aria-label="Filter blok kartu QR"
              value={filterBlok}
              onChange={(e) =>
                setFilterBlok(e.target.value as 'Semua' | BlokType)
              }
              className="h-11 px-4 rounded-full border border-[#D5DFDC] bg-white text-sm text-[#2F3E46] focus:outline-none focus:border-[#5E8B7E] focus:ring-2 focus:ring-[#5E8B7E]/20 transition-colors"
            >
              <option value="Semua">Semua Blok (A–E)</option>
              {BLOK_LIST.map((b) => (
                <option key={b} value={b}>
                  Blok {b}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex p-1 bg-[#F1F5F4] border border-[#E2E8E6] rounded-full">
              <button
                type="button"
                onClick={() => setSelectionMode('selected')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap tabular-nums ${
                  selectionMode === 'selected'
                    ? 'bg-[#5E8B7E] text-white shadow-xs'
                    : 'text-[#52635E] hover:text-[#2F3E46]'
                }`}
              >
                WBP Terpilih ({selectedWbpList.length})
              </button>
              <button
                type="button"
                onClick={() => setSelectionMode('all')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap tabular-nums ${
                  selectionMode === 'all'
                    ? 'bg-[#5E8B7E] text-white shadow-xs'
                    : 'text-[#52635E] hover:text-[#2F3E46]'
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
                className="h-11 inline-flex items-center gap-2 px-4 rounded-full border border-[#D5DFDC] bg-white hover:bg-[#F1F5F4] text-[#2F3E46] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4 text-[#5E8B7E]" />
                <span>Unduh QR</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleSavePdf()}
              disabled={cardsToRender.length === 0 || exportingPdf}
              className="h-11 inline-flex items-center gap-2 px-4 rounded-full border border-[#D5DFDC] bg-white hover:bg-[#F1F5F4] disabled:opacity-50 text-[#2F3E46] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <FileDown className="w-4 h-4 text-[#5E8B7E]" />
              <span>{exportingPdf ? 'Membuat PDF...' : 'Simpan PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handlePrint()}
              disabled={cardsToRender.length === 0 || exportingPdf}
              className="h-11 inline-flex items-center gap-2 px-5 rounded-full bg-[#2F3E46] hover:bg-[#5E8B7E] active:bg-[#233037] disabled:bg-[#EAEEED] disabled:text-[#9FA9A6] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Kartu QR</span>
            </button>
          </div>
        </div>

        <p className="text-xs text-[#6B7B76]">
          Centang satu atau beberapa WBP di daftar untuk mencetak kartu QR
          pilihan tanpa harus memilih semua WBP. Setiap QR hanya menyimpan ID
          unik permanen WBP.
        </p>

        {printNotice && (
          <div
            role="status"
            className="p-3.5 rounded-[16px] bg-[#E7F0ED] border border-[#C3DAD2] text-[#234239] text-xs flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#5E8B7E] shrink-0" />
              <span>{printNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setPrintNotice(null)}
              aria-label="Tutup pemberitahuan cetak"
              className="p-1.5 rounded-full text-[#2E5247] hover:bg-[#D5E6E0] transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* Main Split: Selector List + Printable Card Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 print:block gap-5 items-start">
        {/* WBP Multi-Select List (hidden when printing) */}
        <section className="no-print lg:col-span-5 mindora-card rounded-[24px] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E8EFED] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#2F3E46]">
                Pilih Warga Binaan
              </h2>
              <p className="text-[11px] text-[#6B7B76] tabular-nums">
                {selectedWbpList.length} dipilih · {filteredWbp.length} WBP
                tampil
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleSelectAllFiltered}
                disabled={filteredWbp.length === 0}
                className="min-h-[36px] px-3 py-1 rounded-full border border-[#C3DAD2] bg-[#E7F0ED] hover:bg-[#5E8B7E] hover:text-white disabled:opacity-40 text-xs font-medium text-[#2E5247] whitespace-nowrap transition-colors"
              >
                {allFilteredSelected ? 'Batal Tampil' : 'Pilih Semua'}
              </button>
              <button
                type="button"
                onClick={handleClearSelection}
                disabled={selectedIds.length === 0}
                className="min-h-[36px] px-3 py-1 rounded-full border border-[#D5DFDC] bg-white hover:bg-[#F1F5F4] disabled:opacity-40 text-xs font-medium text-[#52635E] whitespace-nowrap transition-colors"
              >
                Kosongkan
              </button>
            </div>
          </div>

          {filteredWbp.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#6B7B76]">
              Tidak ada WBP ditemukan.
            </div>
          ) : (
            <div className="divide-y divide-[#E8EFED] max-h-[460px] overflow-y-auto">
              {filteredWbp.map((w) => {
                const isSelected = selectedIdSet.has(w.id);
                return (
                  <button
                    key={w.id}
                    type="button"
                    role="checkbox"
                    aria-checked={isSelected}
                    onClick={() => handleToggleSelectWbp(w.id)}
                    className={`w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-left transition-colors ${
                      isSelected
                        ? 'bg-[#E7F0ED]/70'
                        : 'hover:bg-[#F8FAFA]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`w-5 h-5 rounded-[6px] border flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-[#5E8B7E] border-[#5E8B7E] text-white'
                            : 'bg-white border-[#C8D5D1]'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#2F3E46] truncate">
                          {w.nama}
                        </div>
                        <div className="text-xs text-[#6B7B76] font-mono tabular-nums truncate">
                          {w.noRegistrasi} · Blok {w.blok} / {w.kamar}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-mono text-[#52635E] tabular-nums shrink-0">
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
            <div className="no-print flex items-center justify-between text-xs text-[#6B7B76] px-1">
              <span className="tabular-nums">
                Pratinjau {cardsToRender.length} Kartu QR siap cetak / ekspor
                PDF
              </span>
            </div>
          )}

          {cardsToRender.length === 0 ? (
            <div className="mindora-card rounded-[24px] p-10 text-center text-sm text-[#6B7B76]">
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
                  className="print-card mindora-card rounded-[20px] overflow-hidden"
                >
                  {/* Card Institutional Header */}
                  <div className="bg-[#2F3E46] text-white px-5 py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-[10px] bg-[#5E8B7E] flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4 h-4 text-white" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold tracking-wide truncate">
                          WARTELSUS DIGITAL
                        </div>
                        <div className="text-[11px] text-[#DCE6E3] truncate">
                          Kartu Identitas Layanan Telekomunikasi
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#A7C7E7] tabular-nums shrink-0">
                      {wbp.id}
                    </span>
                  </div>

                  {/* Card Body */}
                  <div className="p-5 flex flex-col sm:flex-row items-center sm:items-stretch gap-5">
                    <div className="p-3 bg-white border border-[#E2E8E6] rounded-[14px] shrink-0 flex flex-col items-center justify-center">
                      <QRCodeSVG
                        id={`qr-svg-${wbp.id}`}
                        value={wbp.id}
                        size={128}
                        level="M"
                        fgColor="#2F3E46"
                        bgColor="#FFFFFF"
                      />
                      <span className="mt-1.5 font-mono text-[10px] text-[#6B7B76] tabular-nums">
                        ID: {wbp.id}
                      </span>
                    </div>

                    <div className="flex-1 min-w-0 w-full flex flex-col justify-between space-y-3 text-center sm:text-left">
                      <div>
                        <div className="text-[11px] font-medium text-[#6B7B76]">
                          Nama Warga Binaan
                        </div>
                        <h3 className="mt-0.5 text-base font-bold text-[#2F3E46] leading-snug">
                          {wbp.nama}
                        </h3>
                        <p className="mt-0.5 font-mono text-xs text-[#52635E] tabular-nums">
                          No. Reg: {wbp.noRegistrasi}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E8EFED] text-xs">
                        <div>
                          <div className="text-[11px] text-[#6B7B76]">
                            Blok / Kamar
                          </div>
                          <div className="font-semibold text-[#2F3E46] tabular-nums">
                            Blok {wbp.blok} · {wbp.kamar}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-[#6B7B76]">
                            Status Kartu
                          </div>
                          <div
                            className={`font-semibold ${
                              wbp.status === 'Aktif'
                                ? 'text-[#2E5247]'
                                : 'text-[#9E4F5E]'
                            }`}
                          >
                            {wbp.status}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="px-5 py-2.5 bg-[#F8FAFA] border-t border-[#E2E8E6] flex items-center justify-between text-[11px] text-[#52635E]">
                    <span>QR Permanen (ID Unik WBP)</span>
                    <span className="font-mono font-medium text-[#2F3E46] tabular-nums">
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
