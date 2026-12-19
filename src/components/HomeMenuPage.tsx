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
      {/* Editorial Masthead */}
      <div className="pb-5 border-b-2 border-[#111111] flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-editorial text-4xl sm:text-5xl font-semibold tracking-tight leading-none text-[#111111]">
            Wartelsus Digital
          </h2>
          <p className="mt-2 text-sm text-[#5C5C5C]">
            Menu navigasi utama · {namaInstansi}
          </p>
        </div>
        <div className="font-mono text-xs text-[#5C5C5C] tabular-nums shrink-0">
          01 — 06
        </div>
      </div>

      {/* 6-Cell Swiss Hairline Grid */}
      <section aria-label="Menu utama aplikasi">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-[#D4D4CF] border border-[#D4D4CF]">
          {MENU_CARDS.map((card) => {
            const Icon = card.icon;
            const isPrimaryScan = card.id === 'scan';
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigate(card.id)}
                className={`group min-h-[176px] sm:min-h-[212px] p-6 sm:p-7 text-left flex flex-col justify-between transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C92A2A] ${
                  isPrimaryScan
                    ? 'bg-[#111111] text-white hover:bg-[#1E1E1E]'
                    : 'bg-white text-[#111111] hover:bg-[#F3F2EE]'
                }`}
              >
                <div className="flex items-start justify-between gap-3 w-full">
                  <span
                    className={`font-mono text-sm font-semibold tabular-nums ${
                      isPrimaryScan ? 'text-[#C92A2A]' : 'text-[#5C5C5C] group-hover:text-[#C92A2A]'
                    } transition-colors`}
                  >
                    {card.index}
                  </span>
                  <div className="flex items-center gap-2">
                    <Icon
                      className={`w-5 h-5 ${
                        isPrimaryScan
                          ? 'text-white'
                          : 'text-[#111111]'
                      }`}
                    />
                    <ArrowUpRight
                      className={`w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                        isPrimaryScan
                          ? 'text-[#D4D4CF]'
                          : 'text-[#737373] group-hover:text-[#111111]'
                      }`}
                    />
                  </div>
                </div>

                <div className="mt-8 space-y-1.5">
                  <h3
                    className={`font-editorial text-2xl sm:text-[28px] font-semibold leading-tight tracking-tight ${
                      isPrimaryScan ? 'text-white' : 'text-[#111111]'
                    }`}
                  >
                    {card.title}
                  </h3>
                  <p
                    className={`text-xs sm:text-sm leading-relaxed ${
                      isPrimaryScan ? 'text-[#D4D4CF]' : 'text-[#5C5C5C]'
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
