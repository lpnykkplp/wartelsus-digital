import React from 'react';
import {
  ArrowUpRight,
  FileBarChart2,
  History,
  IdCard,
  LayoutGrid,
  ScanQrCode,
  Users,
} from 'lucide-react';
import { NavPage } from '../types';

interface HomeMenuPageProps {
  namaInstansi: string;
  onNavigate: (page: NavPage) => void;
}

interface MenuCardItem {
  id: Exclude<NavPage, 'menu' | 'pengaturan'>;
  index: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MENU_CARDS: MenuCardItem[] = [
  {
    id: 'dashboard',
    index: '01',
    title: 'Dashboard',
    description: 'Statistik kegiatan dan ringkasan transaksi.',
    icon: LayoutGrid,
  },
  {
    id: 'scan',
    index: '02',
    title: 'Scan QR',
    description: 'Identifikasi WBP dan input pencatatan.',
    icon: ScanQrCode,
  },
  {
    id: 'wbp',
    index: '03',
    title: 'Data WBP',
    description: 'Identitas, blok, dan nomor telepon.',
    icon: Users,
  },
  {
    id: 'kartu',
    index: '04',
    title: 'Kartu QR',
    description: 'Generate dan cetak kartu identitas QR.',
    icon: IdCard,
  },
  {
    id: 'riwayat',
    index: '05',
    title: 'Riwayat',
    description: 'Semua catatan penggunaan wartelsus.',
    icon: History,
  },
  {
    id: 'laporan',
    index: '06',
    title: 'Laporan',
    description: 'Rekap dan ekspor berdasarkan periode.',
    icon: FileBarChart2,
  },
];

export function HomeMenuPage({ namaInstansi, onNavigate }: HomeMenuPageProps) {
  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Masthead */}
      <div className="pb-5 theme-heading-rule flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-editorial text-4xl sm:text-5xl font-semibold tracking-tight leading-none text-ink">
            Wartelsus Digital
          </h2>
          <p className="mt-2 text-sm text-ink-muted">
            Menu navigasi utama · {namaInstansi}
          </p>
        </div>
        <div className="font-mono text-xs text-ink-muted tabular-nums shrink-0">
          01 — 06
        </div>
      </div>

      {/* 6-Cell Theme-Adaptive Grid (Swiss Hairline Matrix / Minimalism Airy Cards) */}
      <section aria-label="Menu utama aplikasi">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 theme-matrix home-menu-matrix">
          {MENU_CARDS.map((card) => {
            const Icon = card.icon;
            const isPrimaryScan = card.id === 'scan';
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigate(card.id)}
                className={`group min-h-[176px] sm:min-h-[212px] p-6 sm:p-7 text-left flex flex-col justify-between focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent ${
                  isPrimaryScan
                    ? 'theme-primary-scan'
                    : 'theme-matrix-cell theme-matrix-cell-interactive text-ink'
                }`}
              >
                <div className="flex items-start justify-between gap-3 w-full">
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums transition-colors ${
                      isPrimaryScan
                        ? 'theme-primary-scan-index'
                        : 'text-ink-muted group-hover:text-accent'
                    }`}
                  >
                    {card.index}
                  </span>
                  <div className="flex items-center gap-2">
                    <Icon
                      className={`w-5 h-5 ${
                        isPrimaryScan ? 'text-current' : 'text-ink'
                      }`}
                    />
                    <ArrowUpRight
                      className={`w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                        isPrimaryScan
                          ? 'theme-primary-scan-muted'
                          : 'text-ink-subtle group-hover:text-ink'
                      }`}
                    />
                  </div>
                </div>

                <div className="mt-8 space-y-1.5">
                  <h3
                    className={`font-editorial text-2xl sm:text-[28px] font-semibold leading-tight tracking-tight ${
                      isPrimaryScan ? 'text-current' : 'text-ink'
                    }`}
                  >
                    {card.title}
                  </h3>
                  <p
                    className={`text-xs sm:text-sm leading-relaxed ${
                      isPrimaryScan
                        ? 'theme-primary-scan-muted'
                        : 'text-ink-muted'
                    }`}
                  >
                    {card.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
