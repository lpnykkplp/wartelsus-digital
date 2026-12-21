import React, { useEffect, useState } from 'react';
import { AlertTriangle, FileText, X } from 'lucide-react';

interface ReasonModalProps {
  open: boolean;
  title: string;
  targetLabel: string;
  description?: string;
  presets: string[];
  confirmLabel?: string;
  tone?: 'danger' | 'neutral';
  onConfirm: (reason: string) => void;
  onCancel: () => void;
}

export function ReasonModal({
  open,
  title,
  targetLabel,
  description,
  presets,
  confirmLabel = 'Lanjutkan',
  tone = 'danger',
  onConfirm,
  onCancel,
}: ReasonModalProps) {
  const [selectedPreset, setSelectedPreset] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSelectedPreset('');
      setCustomNote('');
      setError(null);
    }
  }, [open, title, targetLabel]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  const isCustomOnly = selectedPreset === 'Lainnya';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const note = customNote.trim();
    let finalReason = '';
    if (isCustomOnly) {
      finalReason = note;
    } else if (selectedPreset && note) {
      finalReason = `${selectedPreset}: ${note}`;
    } else if (selectedPreset) {
      finalReason = selectedPreset;
    } else {
      finalReason = note;
    }

    if (finalReason.trim().length < 3) {
      setError('Pilih alasan atau tulis keterangan minimal 3 karakter untuk log audit.');
      return;
    }

    onConfirm(finalReason.trim().slice(0, 250));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reason-modal-title"
      className="fixed inset-0 z-[55] bg-[#111111]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onCancel}
    >
      <div
        className={`bg-white w-full sm:max-w-md border border-[#111111] border-t-4 ${
          tone === 'danger' ? 'border-t-[#C92A2A]' : 'border-t-[#111111]'
        } shadow-[0_20px_50px_rgba(17,17,17,0.2)] overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#D4D4CF] flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <FileText
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                tone === 'danger' ? 'text-[#C92A2A]' : 'text-[#111111]'
              }`}
            />
            <div>
              <h2
                id="reason-modal-title"
                className="font-editorial text-2xl font-semibold text-[#111111] leading-tight"
              >
                {title}
              </h2>
              <p className="mt-0.5 text-xs text-[#5C5C5C]">
                Alasan akan dicatat permanen dalam Audit Log.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup dialog alasan"
            className="p-1.5 rounded-[2px] text-[#5C5C5C] hover:text-[#111111] hover:bg-[#F3F2EE]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3 bg-[#FAFAF8] border border-[#D4D4CF] text-xs space-y-1">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#5C5C5C]">
              Target
            </div>
            <div className="font-semibold text-[#111111] break-words">
              {targetLabel}
            </div>
            {description && (
              <p className="text-[#5C5C5C] leading-relaxed">{description}</p>
            )}
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-[#404040]">
              Pilih alasan utama
            </div>
            <div className="flex flex-wrap gap-1.5">
              {presets.map((preset) => {
                const active = selectedPreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setSelectedPreset(active ? '' : preset);
                      setError(null);
                    }}
                    className={`px-3 py-1.5 rounded-[2px] border text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#111111] border-[#111111] text-white'
                        : 'bg-white border-[#D4D4CF] text-[#404040] hover:border-[#111111] hover:text-[#111111]'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="audit-reason-note"
              className="block text-xs font-medium text-[#404040] mb-1.5"
            >
              {isCustomOnly || !selectedPreset
                ? 'Keterangan / alasan (wajib)'
                : 'Catatan tambahan (opsional)'}
            </label>
            <textarea
              id="audit-reason-note"
              rows={2}
              maxLength={200}
              value={customNote}
              onChange={(e) => {
                setCustomNote(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Contoh: SK Pembebasan No. ... atau salah pilih WBP saat scan."
              className="w-full px-3 py-2 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] placeholder:text-[#737373] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111] resize-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 bg-[#FDF2F2] border border-[#EAB8B8] text-xs text-[#8F1D1D] flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#C92A2A]" />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 min-h-[42px] px-4 py-2 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] text-xs font-medium text-[#111111]"
            >
              Batal
            </button>
            <button
              type="submit"
              className={`flex-1 min-h-[42px] px-4 py-2 rounded-[2px] text-xs font-medium text-white transition-colors ${
                tone === 'danger'
                  ? 'bg-[#C92A2A] hover:bg-[#A51E1E]'
                  : 'bg-[#111111] hover:bg-[#C92A2A]'
              }`}
            >
              {confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
