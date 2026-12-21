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
      className="fixed inset-0 z-[60] bg-[#111111]/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => {
        if (!submitting) onCancel();
      }}
    >
      <div
        className="bg-white w-full sm:max-w-sm border border-[#111111] border-t-4 border-t-[#C92A2A] shadow-[0_20px_50px_rgba(17,17,17,0.22)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-[#D4D4CF] flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-[2px] bg-[#111111] text-white flex items-center justify-center shrink-0 mt-0.5">
              <Lock className="w-4 h-4 text-[#C92A2A]" />
            </div>
            <div>
              <h2
                id="pin-modal-title"
                className="font-editorial text-2xl font-semibold text-[#111111] leading-tight"
              >
                Verifikasi PIN Aksi
              </h2>
              <p className="mt-0.5 text-xs text-[#5C5C5C]">
                Tindakan ini dilindungi PIN petugas.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            aria-label="Tutup dialog PIN"
            className="p-1.5 rounded-[2px] text-[#5C5C5C] hover:text-[#111111] hover:bg-[#F3F2EE] disabled:opacity-40 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3 bg-[#FAFAF8] border border-[#D4D4CF] text-xs space-y-1">
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#5C5C5C]">
              Aksi Diminta
            </div>
            <div className="font-semibold text-[#111111] break-words">
              {actionLabel}
            </div>
            {description && (
              <p className="text-[#5C5C5C] leading-relaxed">{description}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="action-pin-input"
              className="block text-xs font-medium text-[#404040] mb-1.5"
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
                className="w-full h-12 pl-4 pr-11 rounded-[2px] border border-[#D4D4CF] bg-white text-center font-mono text-lg tracking-[0.45em] text-[#111111] placeholder:tracking-[0.25em] placeholder:text-[#A3A3A3] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111] disabled:bg-[#F3F2EE] disabled:text-[#737373]"
              />
              <button
                type="button"
                onClick={() => setShowPin((prev) => !prev)}
                aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                className="p-2 text-[#5C5C5C] hover:text-[#111111] absolute right-1.5 top-1/2 -translate-y-1/2"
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
              className="p-3 bg-[#FDF2F2] border border-[#EAB8B8] text-xs text-[#8F1D1D] flex items-start gap-2"
            >
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#C92A2A]" />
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
              className="flex-1 min-h-[42px] px-4 py-2 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] text-xs font-medium text-[#111111] disabled:opacity-50 transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isLocked || submitting || pin.length < 4}
              className="flex-1 min-h-[42px] px-4 py-2 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] disabled:bg-[#EBEAE6] disabled:text-[#999994] text-xs font-medium text-white transition-colors"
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
