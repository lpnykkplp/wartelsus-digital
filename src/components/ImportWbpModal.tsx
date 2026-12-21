import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import {
  downloadWbpCsvTemplate,
  ParsedCsvWbpPreview,
  parseWbpCsvImport,
} from '../utils/csvImport';
import { importWbpBatchDocs } from '../services/firestoreService';
import { WbpRecord } from '../types';

interface ImportWbpModalProps {
  open: boolean;
  existingWbpList: WbpRecord[];
  defaultBlok: string;
  activePetugas: string;
  onClose: () => void;
  onImported: (summary: string) => void;
}

export function ImportWbpModal({
  open,
  existingWbpList,
  defaultBlok,
  activePetugas,
  onClose,
  onImported,
}: ImportWbpModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [preview, setPreview] = useState<ParsedCsvWbpPreview | null>(null);
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const reset = () => {
    setFileName(null);
    setPreview(null);
    setError(null);
    setProgress(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    if (importing) return;
    reset();
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setFileName(file.name);

    try {
      const text = await file.text();
      const parsed = parseWbpCsvImport(text, existingWbpList, defaultBlok);
      setPreview(parsed);
    } catch {
      setError('Gagal membaca file CSV. Pastikan file berformat teks CSV UTF-8.');
      setPreview(null);
    }
  };

  const handleConfirmImport = async () => {
    if (!preview || preview.validEntries.length === 0 || importing) return;
    setImporting(true);
    setError(null);
    setProgress({ done: 0, total: preview.validEntries.length });

    try {
      const result = await importWbpBatchDocs(
        preview.validEntries,
        activePetugas,
        (done, total) => setProgress({ done, total })
      );
      const summary = `Import selesai: ${result.importedWbp} WBP dan ${result.importedPhones} nomor telepon berhasil ditambahkan ke Firestore.`;
      reset();
      onImported(summary);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan data import ke Cloud Firestore.'
      );
    } finally {
      setImporting(false);
      setProgress(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-wbp-title"
      className="fixed inset-0 z-50 bg-[#111111]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={handleClose}
    >
      <div
        className="bg-white w-full sm:max-w-3xl border border-[#111111] border-t-4 border-t-[#111111] shadow-[0_20px_50px_rgba(17,17,17,0.2)] max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#D4D4CF] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-[#111111] shrink-0 mt-0.5" />
            <div>
              <h2
                id="import-wbp-title"
                className="font-editorial text-2xl font-semibold text-[#111111] leading-tight"
              >
                Import Massal Data WBP (CSV / Excel)
              </h2>
              <p className="mt-0.5 text-xs text-[#5C5C5C]">
                Mendukung file CSV dari Excel (pemisah koma atau titik koma).
                Baris dengan No. Registrasi sama otomatis digabung menjadi
                multi-nomor.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={importing}
            aria-label="Tutup dialog import"
            className="p-1.5 rounded-[2px] text-[#5C5C5C] hover:text-[#111111] hover:bg-[#F3F2EE] disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Template + Upload */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 bg-[#FAFAF8] border border-[#D4D4CF] space-y-2.5">
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#5C5C5C]">
                Langkah 01 · Template
              </div>
              <p className="text-xs text-[#404040] leading-relaxed">
                Unduh template CSV siap buka di Microsoft Excel, lalu isi daftar
                WBP beserta nomor tujuan keluarganya.
              </p>
              <button
                type="button"
                onClick={() => downloadWbpCsvTemplate(defaultBlok)}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[2px] border border-[#111111] bg-white hover:bg-[#111111] hover:text-white text-xs font-medium text-[#111111] transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Template CSV</span>
              </button>
            </div>

            <div className="p-4 bg-[#FAFAF8] border border-[#D4D4CF] space-y-2.5">
              <div className="font-mono text-[11px] uppercase tracking-wider text-[#5C5C5C]">
                Langkah 02 · Unggah File
              </div>
              <p className="text-xs text-[#404040] leading-relaxed">
                Pilih file <span className="font-mono">.csv</span> (Simpan
                sebagai <em>CSV UTF-8</em> di Excel).
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv,text/plain"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] text-white text-xs font-medium disabled:opacity-50 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{fileName ? 'Ganti File CSV' : 'Pilih File CSV'}</span>
                </button>
                {fileName && (
                  <span className="font-mono text-[11px] text-[#5C5C5C] truncate max-w-[160px]">
                    {fileName}
                  </span>
                )}
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 bg-[#FDF2F2] border border-[#EAB8B8] text-xs text-[#8F1D1D] flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#C92A2A]" />
              <span>{error}</span>
            </div>
          )}

          {/* Preview Summary */}
          {preview && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-[#D4D4CF] border border-[#D4D4CF]">
                <div className="bg-white p-3">
                  <div className="text-[11px] text-[#5C5C5C]">Baris Dibaca</div>
                  <div className="font-editorial text-2xl font-semibold text-[#111111] tabular-nums">
                    {preview.totalRows}
                  </div>
                </div>
                <div className="bg-white p-3">
                  <div className="text-[11px] text-[#165B38]">WBP Siap Import</div>
                  <div className="font-editorial text-2xl font-semibold text-[#165B38] tabular-nums">
                    {preview.validEntries.length}
                  </div>
                </div>
                <div className="bg-white p-3">
                  <div className="text-[11px] text-[#5C5C5C]">Nomor Telepon</div>
                  <div className="font-editorial text-2xl font-semibold text-[#111111] tabular-nums">
                    {preview.totalPhones}
                  </div>
                </div>
                <div className="bg-white p-3">
                  <div className="text-[11px] text-[#8F1D1D]">
                    Duplikat / Error
                  </div>
                  <div className="font-editorial text-2xl font-semibold text-[#C92A2A] tabular-nums">
                    {preview.skippedDuplicates.length + preview.errors.length}
                  </div>
                </div>
              </div>

              {preview.validEntries.length > 0 && (
                <div className="border border-[#D4D4CF] overflow-hidden">
                  <div className="px-4 py-2 bg-[#F3F2EE] border-b border-[#D4D4CF] text-xs font-semibold text-[#111111] flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#165B38]" />
                    <span>
                      Pratinjau Data Valid (menampilkan maks. 15 dari{' '}
                      {preview.validEntries.length} WBP)
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#D4D4CF] bg-white text-[#5C5C5C]">
                          <th className="py-2 px-3">Nama WBP</th>
                          <th className="py-2 px-3">No. Reg</th>
                          <th className="py-2 px-3">Blok / Kamar</th>
                          <th className="py-2 px-3">Nomor</th>
                          <th className="py-2 px-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8E8E4]">
                        {preview.validEntries.slice(0, 15).map((e) => (
                          <tr key={e.wbpId} className="bg-white">
                            <td className="py-2 px-3 font-medium text-[#111111]">
                              {e.nama}
                            </td>
                            <td className="py-2 px-3 font-mono text-[#5C5C5C]">
                              {e.noRegistrasi}
                            </td>
                            <td className="py-2 px-3 text-[#404040]">
                              Blok {e.blok} · {e.kamar}
                            </td>
                            <td className="py-2 px-3 font-mono text-[#111111]">
                              {e.phones.length} nomor
                            </td>
                            <td className="py-2 px-3">{e.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {(preview.skippedDuplicates.length > 0 ||
                preview.errors.length > 0) && (
                <div className="border border-[#EAB8B8] bg-[#FDF2F2] p-3.5 space-y-2 text-xs text-[#8F1D1D] max-h-40 overflow-y-auto">
                  <div className="font-semibold">
                    Baris yang dilewati ({preview.skippedDuplicates.length}{' '}
                    duplikat, {preview.errors.length} error):
                  </div>
                  {preview.errors.slice(0, 10).map((err) => (
                    <div key={`e-${err.rowNumber}`}>
                      Baris {err.rowNumber} ({err.nama}): {err.reason}
                    </div>
                  ))}
                  {preview.skippedDuplicates.slice(0, 10).map((dup) => (
                    <div key={`d-${dup.rowNumber}`}>
                      Baris {dup.rowNumber} ({dup.nama}): {dup.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {progress && (
            <div className="space-y-1.5">
              <div className="flex justify-between font-mono text-xs text-[#5C5C5C] tabular-nums">
                <span>Menyimpan ke Cloud Firestore...</span>
                <span>
                  {progress.done}/{progress.total} WBP
                </span>
              </div>
              <div className="h-2 bg-[#E8E8E4] overflow-hidden">
                <div
                  className="h-full bg-[#C92A2A] transition-all"
                  style={{
                    width: `${
                      progress.total > 0
                        ? Math.round((progress.done / progress.total) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-[#FAFAF8] border-t border-[#D4D4CF] flex flex-wrap items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            disabled={importing}
            onClick={handleClose}
            className="min-h-[42px] px-4 py-2 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] text-xs font-medium text-[#111111] disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={
              importing || !preview || preview.validEntries.length === 0
            }
            onClick={() => void handleConfirmImport()}
            className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] disabled:bg-[#EBEAE6] disabled:text-[#999994] text-white text-xs font-medium transition-colors"
          >
            <Upload className="w-4 h-4" />
            <span>
              {importing
                ? 'Mengimpor...'
                : preview && preview.validEntries.length > 0
                ? `Import ${preview.validEntries.length} WBP ke Firestore`
                : 'Import ke Firestore'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
