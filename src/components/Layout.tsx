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
  LogOut,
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
  adminEmail: string;
  namaInstansi: string;
  onSignOut: () => void;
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
  adminEmail,
  namaInstansi,
  onSignOut,
  toastMessage,
  errorMessage,
  onDismissToast,
  onDismissError,
  children,
}: LayoutProps) {
  const currentTitle = PAGE_TITLES[activePage];

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-[#0F172A] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#173B59] text-white border-r border-[#102A40] z-30">
        {/* Brand Header */}
        <div className="h-16 px-5 flex items-center gap-3 border-b border-white/10 shrink-0">
          <div className="w-9 h-9 rounded-[12px] bg-[#2563EB] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight text-white whitespace-nowrap truncate">
              WARTELSUS DIGITAL
            </div>
            <div className="text-[11px] text-slate-300 whitespace-nowrap truncate">
              {namaInstansi}
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Navigasi utama"
          className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto"
        >
          <button
            type="button"
            onClick={() => onNavigate('menu')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[12px] text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 focus-visible:ring-offset-[#173B59] ${
              activePage === 'menu'
                ? 'bg-[#2563EB] text-white font-semibold'
                : 'text-slate-200 hover:bg-white/10 hover:text-white font-medium'
            }`}
          >
            <Home className="w-[18px] h-[18px] shrink-0" />
            <span className="text-sm whitespace-nowrap truncate">
              Menu Utama
            </span>
          </button>

          <div className="my-2 border-t border-white/10" />

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[12px] text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 focus-visible:ring-offset-[#173B59] ${
                  isActive
                    ? 'bg-[#2563EB] text-white font-semibold'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white font-medium'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="text-sm whitespace-nowrap truncate">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Admin & Pengaturan Footer */}
        <div className="px-3 py-4 border-t border-white/10 space-y-2">
          <button
            type="button"
            onClick={() => onNavigate('pengaturan')}
            className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[12px] text-left transition-colors ${
              activePage === 'pengaturan'
                ? 'bg-[#2563EB] text-white font-semibold'
                : 'text-slate-200 hover:bg-white/10 hover:text-white font-medium'
            }`}
          >
            <Settings className="w-[18px] h-[18px] shrink-0" />
            <span className="text-sm whitespace-nowrap truncate">
              Pengaturan
            </span>
          </button>

          <div className="px-3.5 pt-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] text-slate-300">Administrator</div>
              <div className="text-xs font-medium text-white truncate">
                {adminEmail}
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              title="Keluar"
              aria-label="Keluar dari akun administrator"
              className="p-2 rounded-[10px] text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 lg:pl-64 print:pl-0 flex flex-col min-w-0">
        {/* Top Bar (Desktop + Mobile) */}
        <header className="no-print sticky top-0 z-20 h-13 lg:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {/* Mobile Menu / Brand Button */}
            {activePage !== 'menu' ? (
              <button
                type="button"
                onClick={() => onNavigate('menu')}
                aria-label="Kembali ke menu utama"
                className="lg:hidden min-h-[40px] min-w-[40px] rounded-[10px] border border-slate-200 bg-white hover:bg-[#F4F7FB] text-[#173B59] flex items-center justify-center shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="lg:hidden w-8 h-8 rounded-[10px] bg-[#173B59] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 text-white" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base lg:text-lg font-semibold text-[#173B59] truncate">
                {currentTitle}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                Wartelsus Digital · {namaInstansi}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Mobile Sign Out button */}
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Keluar"
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-[10px] border border-slate-200 text-slate-600 hover:bg-[#F4F7FB]"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5 lg:py-7 pb-8 lg:pb-10 print:p-0 print:max-w-none max-w-[1320px] w-full mx-auto space-y-5">
          {/* Global Save Confirmation / Error Feedback */}
          {toastMessage && (
            <div
              role="status"
              className="no-print p-3.5 rounded-[12px] bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                <span className="font-medium">{toastMessage}</span>
              </div>
              <button
                type="button"
                onClick={onDismissToast}
                aria-label="Tutup notifikasi"
                className="p-1 rounded-[8px] text-emerald-700 hover:bg-emerald-100 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="no-print p-3.5 rounded-[12px] bg-rose-50 border border-rose-200 text-rose-900 text-xs sm:text-sm flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-rose-700 shrink-0" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={onDismissError}
                aria-label="Tutup pesan kesalahan"
                className="p-1 rounded-[8px] text-rose-700 hover:bg-rose-100 shrink-0"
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
