import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'panel';
}

export function PWAInstallButton({
  variant = 'panel',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'panel') {
      return (
        <div className="p-3 bg-success-soft border border-success-border text-xs text-success">
          Aplikasi sudah terpasang di layar utama perangkat ini (mode aplikasi).
        </div>
      );
    }
    return null;
  }

  const buttonClass =
    variant === 'sidebar'
      ? 'w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-control border border-rule bg-canvas hover:border-rule-strong hover:bg-tint text-xs font-medium text-ink transition-colors'
      : 'min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-control bg-inverse hover:bg-accent text-on-inverse text-xs font-medium transition-colors';

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={buttonClass}
      >
        <span className="inline-flex items-center gap-2">
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>Pasang Aplikasi</span>
        </span>
        {variant === 'sidebar' && (
          <span className="font-mono text-[10px] text-accent">PWA</span>
        )}
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={buttonClass}
        >
          <span className="inline-flex items-center gap-2">
            <Share className="w-3.5 h-3.5 shrink-0" />
            <span>Pasang di iPhone/iPad</span>
          </span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-[60] theme-overlay backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="theme-modal w-full sm:max-w-sm theme-panel-cap p-6 space-y-4"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-2">
                <h3
                  id="ios-install-title"
                  className="font-editorial text-2xl font-semibold text-ink"
                >
                  Pasang di iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Tutup panduan"
                  className="p-1.5 text-ink-muted hover:text-ink"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="text-xs text-ink-secondary space-y-2 list-decimal list-inside leading-relaxed">
                <li>
                  Ketuk tombol <strong>Bagikan (Share)</strong> di bilah Safari.
                </li>
                <li>
                  Gulir ke bawah lalu pilih{' '}
                  <strong>Tambahkan ke Layar Utama</strong>.
                </li>
                <li>
                  Ketuk <strong>Tambah</strong> untuk membuka aplikasi layar
                  penuh.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[40px] rounded-control bg-inverse hover:bg-accent text-on-inverse text-xs font-medium"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (variant === 'panel') {
    return (
      <div className="p-3 bg-canvas border border-rule text-xs text-ink-muted leading-relaxed">
        Untuk memasang aplikasi, buka melalui browser Chrome/Edge/Safari lalu
        pilih menu <strong>Install app / Tambahkan ke Layar Utama</strong>.
      </div>
    );
  }

  return null;
}
