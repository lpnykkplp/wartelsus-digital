import React from 'react';
import {
  LayoutGrid,
  ScanLine,
  Users,
  IdCard,
  History,
  FileBarChart2,
  ShieldCheck,
  Settings,
  CheckCircle2,
  AlertTriangle,
  X,
  Home,
  ArrowLeft,
} from 'lucide-react';
import { NavPage } from '../types';

interface LayoutProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  namaInstansi: string;
  toastMessage: string | null;
  errorMessage: string | null;
  onDismissToast: () => void;
  onDismissError: () => void;
  children: React.ReactNode;
}

interface NavItem {
  id: Exclude<NavPage, 'menu' | 'pengaturan'>;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutGrid,
  },
  {
    id: 'scan',
    label: 'Scan QR',
    icon: ScanLine,
  },
  {
    id: 'wbp',
    label: 'Data WBP',
    icon: Users,
  },
  {
    id: 'kartu',
    label: 'Kartu QR',
    icon: IdCard,
  },
  {
    id: 'riwayat',
    label: 'Riwayat',
    icon: History,
  },
  {
    id: 'laporan',
    label: 'Laporan',
    icon: FileBarChart2,
  },
];

const PAGE_TITLES: Record<NavPage, string> = {
  menu: 'Menu Navigasi Utama',
  dashboard: 'Dashboard Operasional',
  scan: 'Scan QR & Pencatatan',
  wbp: 'Data Warga Binaan (WBP)',
  kartu: 'Kartu Identitas QR',
  riwayat: 'Riwayat Penggunaan Wartelsus',
  laporan: 'Laporan & Rekapitulasi',
  pengaturan: 'Pengaturan Sistem & Admin',
};

export function Layout({
  activePage,
  onNavigate,
  namaInstansi,
  toastMessage,
  errorMessage,
  onDismissToast,
  onDismissError,
  children,
}: LayoutProps) {
  const currentTitle = PAGE_TITLES[activePage];

  return (
    <div className="min-h-screen bg-[#F1F5F4] text-[#2F3E46] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-68 lg:fixed lg:inset-y-0 bg-white border-r border-[#E2E8E6] z-30">
        {/* Brand Header */}
        <div className="h-20 px-5 flex items-center gap-3 border-b border-[#E2E8E6] shrink-0">
          <div className="w-10 h-10 rounded-2xl bg-[#E7F0ED] text-[#5E8B7E] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-[#2F3E46] whitespace-nowrap truncate">
              WARTELSUS DIGITAL
            </div>
            <div className="text-[11px] text-[#6B7B76] whitespace-nowrap truncate">
              {namaInstansi}
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Navigasi utama"
          className="flex-1 px-3.5 py-5 space-y-1.5 overflow-y-auto"
        >
          <button
            type="button"
            onClick={() => onNavigate('menu')}
            className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-full text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E8B7E] ${
              activePage === 'menu'
                ? 'bg-[#2F3E46] text-white font-semibold shadow-[0_4px_16px_rgba(47,62,70,0.18)]'
                : 'text-[#52635E] hover:bg-[#F1F5F4] hover:text-[#2F3E46] font-medium'
            }`}
          >
            <Home
              className={`w-[18px] h-[18px] shrink-0 ${
                activePage === 'menu' ? 'text-[#A7C7E7]' : 'text-[#5E8B7E]'
              }`}
            />
            <span className="text-sm whitespace-nowrap truncate">
              Menu Utama
            </span>
          </button>

          <div className="my-2.5 mx-2 border-t border-[#E2E8E6]" />

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-full text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5E8B7E] ${
                  isActive
                    ? 'bg-[#2F3E46] text-white font-semibold shadow-[0_4px_16px_rgba(47,62,70,0.18)]'
                    : 'text-[#52635E] hover:bg-[#F1F5F4] hover:text-[#2F3E46] font-medium'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-[#A7C7E7]' : 'text-[#5E8B7E]'
                  }`}
                />
                <span className="text-sm whitespace-nowrap truncate">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Pengaturan Footer */}
        <div className="px-3.5 py-4 border-t border-[#E2E8E6]">
          <button
            type="button"
            onClick={() => onNavigate('pengaturan')}
            className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-full text-left transition-all duration-150 ${
              activePage === 'pengaturan'
                ? 'bg-[#2F3E46] text-white font-semibold shadow-[0_4px_16px_rgba(47,62,70,0.18)]'
                : 'text-[#52635E] hover:bg-[#F1F5F4] hover:text-[#2F3E46] font-medium'
            }`}
          >
            <Settings
              className={`w-[18px] h-[18px] shrink-0 ${
                activePage === 'pengaturan'
                  ? 'text-[#A7C7E7]'
                  : 'text-[#5E8B7E]'
              }`}
            />
            <span className="text-sm whitespace-nowrap truncate">
              Pengaturan
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 lg:pl-68 print:pl-0 flex flex-col min-w-0">
        {/* Top Bar (Glass Effect matching reference sheet) */}
        <header className="no-print sticky top-0 z-20 h-14 lg:h-16 mindora-glass px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile Menu / Brand Button */}
            {activePage !== 'menu' ? (
              <button
                type="button"
                onClick={() => onNavigate('menu')}
                aria-label="Kembali ke menu utama"
                className="lg:hidden min-h-[40px] min-w-[40px] rounded-full border border-[#E2E8E6] bg-white hover:bg-[#F1F5F4] text-[#2F3E46] shadow-[0_4px_12px_rgba(0,0,0,0.05)] flex items-center justify-center shrink-0 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="lg:hidden w-9 h-9 rounded-full bg-[#2F3E46] text-white flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base lg:text-lg font-semibold text-[#2F3E46] truncate">
                {currentTitle}
              </h1>
              <p className="hidden sm:block text-xs text-[#6B7B76] truncate">
                Wartelsus Digital · {namaInstansi}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('pengaturan')}
            aria-label="Pengaturan"
            title="Pengaturan"
            aria-current={activePage === 'pengaturan' ? 'page' : undefined}
            className={`w-10 h-10 rounded-full border flex items-center justify-center transition-colors shrink-0 ${
              activePage === 'pengaturan'
                ? 'bg-[#2F3E46] border-[#2F3E46] text-[#A7C7E7] shadow-[0_4px_14px_rgba(47,62,70,0.18)]'
                : 'border-[#D5DFDC] bg-white hover:bg-[#E7F0ED] text-[#5E8B7E] shadow-[0_2px_10px_rgba(0,0,0,0.04)]'
            }`}
          >
            <Settings className="w-[18px] h-[18px]" />
          </button>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5 lg:py-7 pb-8 lg:pb-10 print:p-0 print:max-w-none max-w-[1320px] w-full mx-auto space-y-5">
          {/* Global Save Confirmation / Error Feedback */}
          {toastMessage && (
            <div
              role="status"
              className="no-print px-4 py-3.5 rounded-[16px] bg-[#E7F0ED] border border-[#C3DAD2] text-[#234239] text-xs sm:text-sm flex items-center justify-between gap-3 shadow-[0_4px_20px_rgba(0,0,0,0.04)]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-[#5E8B7E] shrink-0" />
                <span className="font-medium">{toastMessage}</span>
              </div>
              <button
                type="button"
                onClick={onDismissToast}
                aria-label="Tutup notifikasi"
                className="p-1.5 rounded-full text-[#4C7569] hover:bg-[#5E8B7E]/15 shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="no-print px-4 py-3.5 rounded-[16px] bg-[#FAEBEE] border border-[#E8AEB7] text-[#78313D] text-xs sm:text-sm flex items-center justify-between gap-3 shadow-[0_4px_20px_rgba(0,0,0,0.04)]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-[#B55B6A] shrink-0" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={onDismissError}
                aria-label="Tutup pesan kesalahan"
                className="p-1.5 rounded-full text-[#9B4957] hover:bg-[#E8AEB7]/30 shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}
