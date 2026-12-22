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
      className="fixed inset-0 z-[55] theme-overlay backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onCancel}
    >
      <div
        className={`theme-modal w-full sm:max-w-md ${
          tone === 'danger' ? 'border-t-4 border-t-danger' : 'theme-panel-cap'
        } overflow-hidden`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-rule flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <FileText
              className={`w-5 h-5 shrink-0 mt-0.5 ${
                tone === 'danger' ? 'text-danger' : 'text-ink'
              }`}
            />
            <div>
              <h2
                id="reason-modal-title"
                className="font-editorial text-2xl font-semibold text-ink leading-tight"
              >
                {title}
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Alasan akan dicatat permanen dalam Audit Log.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup dialog alasan"
            className="p-1.5 rounded-control text-ink-muted hover:text-ink hover:bg-tint"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3 bg-canvas border border-rule text-xs space-y-1">
            <div className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              Target
            </div>
            <div className="font-semibold text-ink break-words">
              {targetLabel}
            </div>
            {description && (
              <p className="text-ink-muted leading-relaxed">{description}</p>
            )}
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-ink-secondary">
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
                    className={`px-3 py-1.5 rounded-control border text-xs font-medium transition-colors ${
                      active
                        ? 'bg-inverse border-rule-strong text-on-inverse'
                        : 'bg-surface border-rule text-ink-secondary hover:border-rule-strong hover:text-ink'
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
              className="block text-xs font-medium text-ink-secondary mb-1.5"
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
              className="w-full px-3 py-2 rounded-control border border-rule bg-surface text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:border-rule-strong focus:ring-1 focus:ring-rule-strong resize-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 bg-danger-soft border border-danger-border text-xs text-danger-text flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-danger" />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 min-h-[42px] px-4 py-2 rounded-control border border-rule bg-surface hover:border-rule-strong text-xs font-medium text-ink"
            >
              Batal
            </button>
            <button
              type="submit"
              className={`flex-1 min-h-[42px] px-4 py-2 rounded-control text-xs font-medium text-on-inverse transition-colors ${
                tone === 'danger'
                  ? 'bg-danger hover:bg-danger-hover'
                  : 'bg-inverse hover:bg-accent'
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
