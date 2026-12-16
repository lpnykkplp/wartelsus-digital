import React from 'react';
import {
  FileBarChart2,
  History,
  IdCard,
  LayoutGrid,
  ScanQrCode,
  Settings,
  Users,
} from 'lucide-react';
import { NavPage } from '../types';

interface HomeMenuPageProps {
  namaInstansi: string;
  onNavigate: (page: NavPage) => void;
}

interface MenuCardItem {
  id: Exclude<NavPage, 'menu' | 'pengaturan'>;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const MENU_CARDS: MenuCardItem[] = [
  {
    id: 'dashboard',
    title: 'Dashboard',
    description: 'Statistik kegiatan dan ringkasan transaksi.',
    icon: LayoutGrid,
  },
  {
    id: 'scan',
    title: 'Scan QR',
    description: 'Identifikasi WBP dan input pencatatan.',
    icon: ScanQrCode,
  },
  {
    id: 'wbp',
    title: 'Data WBP',
    description: 'Identitas, blok, dan nomor telepon.',
    icon: Users,
  },
  {
    id: 'kartu',
    title: 'Kartu QR',
    description: 'Generate dan cetak kartu identitas QR.',
    icon: IdCard,
  },
  {
    id: 'riwayat',
    title: 'Riwayat',
    description: 'Semua catatan penggunaan wartelsus.',
    icon: History,
  },
  {
    id: 'laporan',
    title: 'Laporan',
    description: 'Rekap dan ekspor berdasarkan periode.',
    icon: FileBarChart2,
  },
];

export function HomeMenuPage({ namaInstansi, onNavigate }: HomeMenuPageProps) {
  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <section className="bg-white border border-slate-200 rounded-[12px] p-5 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#173B59]">
              Wartelsus Digital
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-slate-500">
              Menu navigasi aplikasi · {namaInstansi}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pengaturan')}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[12px] border border-slate-200 bg-[#F4F7FB] hover:bg-slate-100 text-xs font-medium text-[#173B59] transition-colors whitespace-nowrap shrink-0"
          >
            <Settings className="w-4 h-4" />
            <span>Pengaturan</span>
          </button>
        </div>

        {/* 6 Kotak Besar Navigasi Utama */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {MENU_CARDS.map((card) => {
            const Icon = card.icon;
            const isPrimaryScan = card.id === 'scan';
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigate(card.id)}
                className={`group min-h-[152px] sm:min-h-[176px] p-4 sm:p-6 rounded-[12px] border text-left flex flex-col justify-between transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                  isPrimaryScan
                    ? 'bg-[#173B59] border-[#173B59] text-white hover:bg-[#102A40]'
                    : 'bg-[#F4F7FB]/70 border-slate-200 text-[#0F172A] hover:bg-white hover:border-[#2563EB]'
                }`}
              >
                <div
                  className={`w-10 h-10 sm:w-11 sm:h-11 rounded-[10px] flex items-center justify-center transition-colors ${
                    isPrimaryScan
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-white border border-slate-200 text-[#173B59] group-hover:border-[#2563EB]/30 group-hover:text-[#2563EB]'
                  }`}
                >
                  <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>

                <div className="mt-4 space-y-1">
                  <h3
                    className={`text-base sm:text-lg font-bold leading-snug ${
                      isPrimaryScan ? 'text-white' : 'text-[#173B59]'
                    }`}
                  >
                    {card.title}
                  </h3>
                  <p
                    className={`text-xs sm:text-sm leading-relaxed ${
                      isPrimaryScan ? 'text-slate-200' : 'text-slate-600'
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
