import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, ShieldAlert, X } from 'lucide-react';
import { isValidPinFormat } from '../utils/pinCrypto';

interface PinModalProps {
  open: boolean;
  actionLabel: string;
  description?: string;
  onVerify: (pin: string) => Promise<boolean>;
  onSuccess: () => void | Promise<void>;
  onCancel: () => void;
}

const MAX_ATTEMPTS = 5;
const COOLDOWN_SECONDS = 15;

export function PinModal({
  open,
  actionLabel,
  description,
  onVerify,
  onSuccess,
  onCancel,
}: PinModalProps) {
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownLeft, setCooldownLeft] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setPin('');
      setShowPin(false);
      setError(null);
      setSubmitting(false);
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open, actionLabel]);

  useEffect(() => {
    if (cooldownLeft <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownLeft]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onCancel]);

  if (!open) return null;

  const isLocked = cooldownLeft > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked || submitting) return;

    if (!isValidPinFormat(pin)) {
      setError('PIN harus berupa 4 hingga 6 digit angka.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const ok = await onVerify(pin);
      if (!ok) {
        const nextAttempts = failedAttempts + 1;
        setFailedAttempts(nextAttempts);
        setPin('');
        if (nextAttempts >= MAX_ATTEMPTS) {
          setCooldownLeft(COOLDOWN_SECONDS);
          setFailedAttempts(0);
          setError(
            `Terlalu banyak percobaan salah. Coba lagi dalam ${COOLDOWN_SECONDS} detik.`
          );
        } else {
          const remaining = MAX_ATTEMPTS - nextAttempts;
          setError(
            `PIN tidak sesuai. Sisa percobaan sebelum jeda: ${remaining}.`
          );
        }
        window.setTimeout(() => inputRef.current?.focus(), 40);
        return;
      }

      setFailedAttempts(0);
      setCooldownLeft(0);
      await onSuccess();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal memverifikasi PIN. Periksa browser Anda lalu coba lagi.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-modal-title"
      className="fixed inset-0 z-[60] theme-overlay backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => {
        if (!submitting) onCancel();
      }}
    >
      <div
        className="theme-modal w-full sm:max-w-sm theme-panel-cap-accent overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-rule flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-control bg-inverse text-on-inverse flex items-center justify-center shrink-0 mt-0.5">
              <Lock className="w-4 h-4 text-danger" />
            </div>
            <div>
              <h2
                id="pin-modal-title"
                className="font-editorial text-2xl font-semibold text-ink leading-tight"
              >
                Verifikasi PIN Aksi
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Tindakan ini dilindungi PIN petugas.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            aria-label="Tutup dialog PIN"
            className="p-1.5 rounded-control text-ink-muted hover:text-ink hover:bg-tint disabled:opacity-40 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3 bg-canvas border border-rule text-xs space-y-1">
            <div className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              Aksi Diminta
            </div>
            <div className="font-semibold text-ink break-words">
              {actionLabel}
            </div>
            {description && (
              <p className="text-ink-muted leading-relaxed">{description}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="action-pin-input"
              className="block text-xs font-medium text-ink-secondary mb-1.5"
            >
              Masukkan PIN (4–6 digit angka)
            </label>
            <div className="relative">
              <input
                ref={inputRef}
                id="action-pin-input"
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="off"
                maxLength={6}
                disabled={isLocked || submitting}
                value={pin}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 6);
                  setPin(digitsOnly);
                  if (error && !isLocked) setError(null);
                }}
                placeholder="••••••"
                className="w-full h-12 pl-4 pr-11 rounded-control border border-rule bg-surface text-center font-mono text-lg tracking-[0.45em] text-ink placeholder:tracking-[0.25em] placeholder:text-ink-subtle focus:outline-none focus:border-rule-strong focus:ring-1 focus:ring-rule-strong disabled:bg-tint disabled:text-ink-subtle"
              />
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                className="p-2 text-ink-muted hover:text-ink absolute right-1.5 top-1/2 -translate-y-1/2"
              >
                {showPin ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 bg-danger-soft border border-danger-border text-xs text-danger-text flex items-start gap-2"
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-danger" />
              <span>
                {isLocked
                  ? `Terlalu banyak percobaan salah. Tunggu ${cooldownLeft} detik.`
                  : error}
              </span>
            </div>
          )}

          <div className="pt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="flex-1 min-h-[42px] px-4 py-2 rounded-control border border-rule bg-surface hover:border-rule-strong hover:bg-tint text-xs font-medium text-ink disabled:opacity-50 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isLocked || submitting || pin.length < 4}
              className="flex-1 min-h-[42px] px-4 py-2 rounded-control bg-inverse hover:bg-danger disabled:bg-surface-disabled disabled:text-ink-disabled text-xs font-medium text-on-inverse transition-colors"
            >
              {submitting
                ? 'Memeriksa...'
                : isLocked
                ? `Tunggu ${cooldownLeft}d`
                : 'Konfirmasi PIN'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
