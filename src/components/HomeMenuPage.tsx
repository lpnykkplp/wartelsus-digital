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
  const iconToneMap: Record<MenuCardItem['id'], string> = {
    dashboard: 'bg-[#E7F0ED] text-[#5E8B7E] group-hover:bg-[#5E8B7E] group-hover:text-white',
    scan: 'bg-[#5E8B7E] text-white',
    wbp: 'bg-[#E8F1FA] text-[#2F3E46] group-hover:bg-[#A7C7E7]',
    kartu: 'bg-[#FAEBEE] text-[#9E4F5E] group-hover:bg-[#E8AEB7] group-hover:text-[#2F3E46]',
    riwayat: 'bg-[#E7F0ED] text-[#5E8B7E] group-hover:bg-[#5E8B7E] group-hover:text-white',
    laporan: 'bg-[#E8F1FA] text-[#2F3E46] group-hover:bg-[#A7C7E7]',
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <section className="mindora-card rounded-[28px] p-5 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-editorial italic text-2xl sm:text-3xl font-semibold tracking-tight text-[#2F3E46]">
              Wartelsus Digital
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#6B7B76]">
              Menu navigasi aplikasi · {namaInstansi}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pengaturan')}
            className="min-h-[40px] inline-flex items-center gap-2 px-4 py-2 rounded-full border border-[#D5DFDC] bg-[#F1F5F4] hover:bg-[#E7F0ED] text-xs font-semibold text-[#2F3E46] transition-colors whitespace-nowrap shrink-0"
          >
            <Settings className="w-4 h-4 text-[#5E8B7E]" />
            <span>Pengaturan</span>
          </button>
        </div>

        {/* 6 Kotak Besar Navigasi Utama */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {MENU_CARDS.map((card) => {
            const Icon = card.icon;
            const isPrimaryScan = card.id === 'scan';
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onNavigate(card.id)}
                className={`group min-h-[156px] sm:min-h-[184px] p-5 sm:p-6 rounded-[24px] border text-left flex flex-col justify-between transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E8B7E] ${
                  isPrimaryScan
                    ? 'bg-[#2F3E46] border-[#2F3E46] text-white shadow-[0_8px_30px_rgba(47,62,70,0.18)] hover:bg-[#3A4D56] hover:-translate-y-0.5'
                    : 'bg-[#F8FAFA] border-[#E2E8E6] text-[#2F3E46] shadow-[0_4px_20px_rgba(0,0,0,0.04)] hover:bg-white hover:border-[#5E8B7E]/50 hover:shadow-[0_8px_30px_rgba(0,0,0,0.08)] hover:-translate-y-0.5'
                }`}
              >
                <div
                  className={`w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center transition-colors ${iconToneMap[card.id]}`}
                >
                  <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>

                <div className="mt-4 space-y-1">
                  <h3
                    className={`text-base sm:text-lg font-semibold leading-snug ${
                      isPrimaryScan ? 'text-white' : 'text-[#2F3E46]'
                    }`}
                  >
                    {card.title}
                  </h3>
                  <p
                    className={`text-xs sm:text-sm leading-relaxed ${
                      isPrimaryScan ? 'text-[#D6E2DE]' : 'text-[#6B7B76]'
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
