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
      className="fixed inset-0 z-50 theme-overlay backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={handleClose}
    >
      <div
        className="theme-modal w-full sm:max-w-3xl theme-panel-cap max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-rule flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-2.5">
            <FileSpreadsheet className="w-5 h-5 text-ink shrink-0 mt-0.5" />
            <div>
              <h2
                id="import-wbp-title"
                className="font-editorial text-2xl font-semibold text-ink leading-tight"
              >
                Import Massal Data WBP (CSV / Excel)
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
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
            className="p-1.5 rounded-control text-ink-muted hover:text-ink hover:bg-tint disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Template + Upload */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 bg-canvas border border-rule space-y-2.5">
              <div className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                Langkah 01 · Template
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Unduh template CSV siap buka di Microsoft Excel, lalu isi daftar
                WBP beserta nomor tujuan keluarganya.
              </p>
              <button
                type="button"
                onClick={() => downloadWbpCsvTemplate(defaultBlok)}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-control border border-rule-strong bg-surface hover:bg-inverse hover:text-on-inverse text-xs font-medium text-ink transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh Template CSV</span>
              </button>
            </div>

            <div className="p-4 bg-canvas border border-rule space-y-2.5">
              <div className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                Langkah 02 · Unggah File
              </div>
              <p className="text-xs text-ink-secondary leading-relaxed">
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
                  className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-control bg-inverse hover:bg-accent text-on-inverse text-xs font-medium disabled:opacity-50 transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{fileName ? 'Ganti File CSV' : 'Pilih File CSV'}</span>
                </button>
                {fileName && (
                  <span className="font-mono text-[11px] text-ink-muted truncate max-w-[160px]">
                    {fileName}
                  </span>
                )}
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 bg-danger-soft border border-danger-border text-xs text-danger-text flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-accent" />
              <span>{error}</span>
            </div>
          )}

          {/* Preview Summary */}
          {preview && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 theme-matrix">
                <div className="theme-matrix-cell p-3">
                  <div className="text-[11px] text-ink-muted">Baris Dibaca</div>
                  <div className="font-editorial text-2xl font-semibold text-ink tabular-nums">
                    {preview.totalRows}
                  </div>
                </div>
                <div className="theme-matrix-cell p-3">
                  <div className="text-[11px] text-success">WBP Siap Import</div>
                  <div className="font-editorial text-2xl font-semibold text-success tabular-nums">
                    {preview.validEntries.length}
                  </div>
                </div>
                <div className="theme-matrix-cell p-3">
                  <div className="text-[11px] text-ink-muted">Nomor Telepon</div>
                  <div className="font-editorial text-2xl font-semibold text-ink tabular-nums">
                    {preview.totalPhones}
                  </div>
                </div>
                <div className="theme-matrix-cell p-3">
                  <div className="text-[11px] text-danger-text">
                    Duplikat / Error
                  </div>
                  <div className="font-editorial text-2xl font-semibold text-danger tabular-nums">
                    {preview.skippedDuplicates.length + preview.errors.length}
                  </div>
                </div>
              </div>

              {preview.validEntries.length > 0 && (
                <div className="border border-rule overflow-hidden">
                  <div className="px-4 py-2 bg-tint border-b border-rule text-xs font-semibold text-ink flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                    <span>
                      Pratinjau Data Valid (menampilkan maks. 15 dari{' '}
                      {preview.validEntries.length} WBP)
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-rule bg-surface text-ink-muted">
                          <th className="py-2 px-3">Nama WBP</th>
                          <th className="py-2 px-3">No. Reg</th>
                          <th className="py-2 px-3">Blok / Kamar</th>
                          <th className="py-2 px-3">Nomor</th>
                          <th className="py-2 px-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rule-light">
                        {preview.validEntries.slice(0, 15).map((e) => (
                          <tr key={e.wbpId} className="bg-surface">
                            <td className="py-2 px-3 font-medium text-ink">
                              {e.nama}
                            </td>
                            <td className="py-2 px-3 font-mono text-ink-muted">
                              {e.noRegistrasi}
                            </td>
                            <td className="py-2 px-3 text-ink-secondary">
                              Blok {e.blok} · {e.kamar}
                            </td>
                            <td className="py-2 px-3 font-mono text-ink">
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
                <div className="border border-danger-border bg-danger-soft p-3.5 space-y-2 text-xs text-danger-text max-h-40 overflow-y-auto">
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
              <div className="flex justify-between font-mono text-xs text-ink-muted tabular-nums">
                <span>Menyimpan ke Cloud Firestore...</span>
                <span>
                  {progress.done}/{progress.total} WBP
                </span>
              </div>
              <div className="h-2 bg-rule-light overflow-hidden">
                <div
                  className="h-full bg-accent transition-all"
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

        <div className="px-6 py-4 bg-canvas border-t border-rule flex flex-wrap items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            disabled={importing}
            onClick={handleClose}
            className="min-h-[42px] px-4 py-2 rounded-control border border-rule bg-surface hover:border-rule-strong text-xs font-medium text-ink disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={
              importing || !preview || preview.validEntries.length === 0
            }
            onClick={() => void handleConfirmImport()}
            className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-control bg-inverse hover:bg-accent disabled:bg-surface-disabled disabled:text-ink-disabled text-on-inverse text-xs font-medium transition-colors"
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
