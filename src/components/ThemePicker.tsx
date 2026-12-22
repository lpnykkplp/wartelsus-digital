import React from 'react';
import { Check, Lock, Palette } from 'lucide-react';
import { THEME_OPTIONS, ThemeDefinition, ThemeId } from '../config/themes';

interface ThemePickerProps {
  activeTheme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
}

function ThemeMiniPreview({ def }: { def: ThemeDefinition }) {
  const { canvas, surface, border, ink, accent, radius } = def.preview;

  if (def.id === 'bento') {
    return (
      <div
        className="w-full h-20 p-2 grid grid-cols-3 grid-rows-2 gap-1.5 overflow-hidden"
        style={{
          backgroundColor: canvas,
          border: `1px solid ${border}`,
          borderRadius: radius,
        }}
        aria-hidden="true"
      >
        <div
          className="px-2 py-1 flex items-center"
          style={{
            backgroundColor: surface,
            border: `1px solid ${border}`,
            borderRadius: '7px',
          }}
        >
          <span
            className={`text-xs leading-none ${def.preview.fontSampleClass}`}
            style={{ color: ink }}
          >
            Aa
          </span>
        </div>
        <div
          className="col-span-2 px-2 flex items-center justify-end"
          style={{
            backgroundColor: accent,
            borderRadius: '7px',
          }}
        >
          <span className="h-1.5 w-8 rounded-full bg-white/75" />
        </div>
        <div
          style={{
            backgroundColor: surface,
            border: `1px solid ${border}`,
            borderRadius: '7px',
          }}
        />
        <div
          style={{
            backgroundColor: surface,
            border: `1px solid ${border}`,
            borderRadius: '7px',
          }}
        />
        <div
          style={{
            backgroundColor: '#E0E7FF',
            border: '1px solid #C7D2FE',
            borderRadius: '7px',
          }}
        />
      </div>
    );
  }

  if (def.id === 'retrowin') {
    return (
      <div
        className="w-full h-20 p-2 flex items-center justify-center overflow-hidden"
        style={{
          backgroundColor: '#008080',
          border: '1px solid #404040',
          borderRadius: '0px',
        }}
        aria-hidden="true"
      >
        <div
          className="w-full h-full flex flex-col"
          style={{
            backgroundColor: '#C0C0C0',
            boxShadow:
              'inset 1px 1px 0 #FFFFFF, inset -1px -1px 0 #404040, inset 2px 2px 0 #DFDFDF, inset -2px -2px 0 #808080',
            padding: '3px',
          }}
        >
          <div
            className="h-4 px-1.5 flex items-center justify-between"
            style={{
              background: 'linear-gradient(90deg, #000080 0%, #1084D0 100%)',
            }}
          >
            <span className="text-[9px] font-bold text-white leading-none tracking-tight">
              Wartelsus.exe
            </span>
            <span className="flex gap-0.5">
              <span
                className="w-2.5 h-2.5 block"
                style={{
                  backgroundColor: '#C0C0C0',
                  boxShadow:
                    'inset 1px 1px 0 #FFFFFF, inset -1px -1px 0 #404040',
                }}
              />
              <span
                className="w-2.5 h-2.5 block"
                style={{
                  backgroundColor: '#C0C0C0',
                  boxShadow:
                    'inset 1px 1px 0 #FFFFFF, inset -1px -1px 0 #404040',
                }}
              />
            </span>
          </div>
          <div
            className="mt-1 flex-1 bg-white px-2 flex items-center justify-between"
            style={{
              boxShadow:
                'inset 1px 1px 0 #808080, inset -1px -1px 0 #FFFFFF',
            }}
          >
            <span
              className={`text-xs leading-none ${def.preview.fontSampleClass}`}
              style={{ color: '#000000' }}
            >
              Aa
            </span>
            <span
              className="h-3 w-7 block"
              style={{
                backgroundColor: '#C0C0C0',
                boxShadow:
                  'inset 1px 1px 0 #FFFFFF, inset -1px -1px 0 #404040',
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="w-full h-20 p-2.5 flex flex-col justify-between overflow-hidden"
      style={{
        backgroundColor: canvas,
        border: `1px solid ${border}`,
        borderRadius: radius,
        boxShadow:
          def.id === 'neobrutalism'
            ? '3px 3px 0px #111111'
            : def.id === 'cyberpunk'
            ? '0 0 12px rgba(0,240,255,0.18)'
            : 'none',
      }}
      aria-hidden="true"
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-sm leading-none font-semibold ${def.preview.fontSampleClass}`}
          style={{ color: ink }}
        >
          Aa
        </span>
        <span
          className="h-2.5 w-6"
          style={{
            backgroundColor: accent,
            borderRadius: def.id === 'minimalism' ? '9999px' : '1px',
          }}
        />
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-6"
            style={{
              backgroundColor: i === 1 ? accent : surface,
              border: `1px solid ${i === 1 ? accent : border}`,
              borderRadius: def.id === 'minimalism' ? '5px' : '1px',
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function ThemePicker({ activeTheme, onChangeTheme }: ThemePickerProps) {
  const activeCount = THEME_OPTIONS.filter((t) => t.available).length;
  return (
    <section className="swiss-panel p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 theme-heading-rule">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-control bg-tint border border-rule text-accent flex items-center justify-center shrink-0">
            <Palette className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-ink leading-tight">
              Tema Tampilan Aplikasi
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">
              Pilih gaya antarmuka yang nyaman di perangkat ini. Hasil cetak
              resmi &amp; kartu QR tetap tajam hitam-putih.
            </p>
          </div>
        </div>
        <span className="font-mono text-[11px] text-ink-muted tabular-nums shrink-0">
          {activeCount}/{THEME_OPTIONS.length} tema aktif
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {THEME_OPTIONS.map((item) => {
          const isSelected = activeTheme === item.id;
          const isDisabled = !item.available;

          return (
            <button
              key={item.id}
              type="button"
              disabled={isDisabled}
              aria-pressed={isSelected}
              onClick={() => {
                if (!isDisabled) {
                  onChangeTheme(item.id);
                }
              }}
              className={`group text-left p-3.5 rounded-panel border flex flex-col gap-3 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                isSelected
                  ? 'bg-accent-soft border-accent ring-1 ring-accent'
                  : isDisabled
                  ? 'bg-tint border-rule-light opacity-70 cursor-not-allowed'
                  : 'bg-surface border-rule hover:border-rule-strong hover:bg-tint/60'
              }`}
            >
              <ThemeMiniPreview def={item} />

              <div className="space-y-1 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink truncate">
                      {item.name}
                    </span>
                    {isSelected ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-accent shrink-0">
                        <Check className="w-3.5 h-3.5" />
                        <span>Aktif</span>
                      </span>
                    ) : isDisabled ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-subtle shrink-0">
                        <Lock className="w-3 h-3" />
                        <span>Segera</span>
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-ink-muted leading-relaxed">
                    {item.tagline}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
