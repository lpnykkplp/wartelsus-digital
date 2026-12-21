import React from 'react';
import {
  LayoutGrid,
  ScanLine,
  Users,
  IdCard,
  History,
  FileBarChart2,
  Settings,
  CheckCircle2,
  AlertTriangle,
  X,
  Home,
  ArrowLeft,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import { NavPage } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface LayoutProps {
  activePage: NavPage;
  onNavigate: (page: NavPage) => void;
  namaInstansi: string;
  isOnline: boolean;
  offlineCount: number;
  syncingOffline: boolean;
  onSyncOffline: () => void;
  toastMessage: string | null;
  errorMessage: string | null;
  onDismissToast: () => void;
  onDismissError: () => void;
  children: React.ReactNode;
}

interface NavItem {
  id: Exclude<NavPage, 'menu' | 'pengaturan'>;
  index: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    index: '01',
    label: 'Dashboard',
    icon: LayoutGrid,
  },
  {
    id: 'scan',
    index: '02',
    label: 'Scan QR',
    icon: ScanLine,
  },
  {
    id: 'wbp',
    index: '03',
    label: 'Data WBP',
    icon: Users,
  },
  {
    id: 'kartu',
    index: '04',
    label: 'Kartu QR',
    icon: IdCard,
  },
  {
    id: 'riwayat',
    index: '05',
    label: 'Riwayat',
    icon: History,
  },
  {
    id: 'laporan',
    index: '06',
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
  pengaturan: 'Pengaturan Sistem',
};

export function Layout({
  activePage,
  onNavigate,
  namaInstansi,
  isOnline,
  offlineCount,
  syncingOffline,
  onSyncOffline,
  toastMessage,
  errorMessage,
  onDismissToast,
  onDismissError,
  children,
}: LayoutProps) {
  const currentTitle = PAGE_TITLES[activePage];

  return (
    <div className="min-h-screen bg-[#FAFAF8] text-[#111111] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-68 lg:fixed lg:inset-y-0 bg-white border-r border-[#D4D4CF] z-30">
        {/* Swiss Editorial Brand Header */}
        <div className="h-20 px-6 flex items-center gap-3.5 border-b border-[#111111] shrink-0">
          <div className="w-8 h-8 rounded-[2px] bg-[#111111] text-white flex items-center justify-center shrink-0 relative">
            <span className="font-editorial text-lg font-semibold leading-none">
              W
            </span>
            <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-[#C92A2A]" />
          </div>
          <div className="min-w-0">
            <div className="font-editorial text-lg font-semibold leading-tight tracking-tight text-[#111111] whitespace-nowrap truncate">
              Wartelsus Digital
            </div>
            <div className="text-[11px] text-[#5C5C5C] whitespace-nowrap truncate">
              {namaInstansi}
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav
          aria-label="Navigasi utama"
          className="flex-1 px-4 py-6 space-y-1 overflow-y-auto"
        >
          <button
            type="button"
            onClick={() => onNavigate('menu')}
            className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[2px] text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] ${
              activePage === 'menu'
                ? 'bg-[#111111] text-white font-semibold'
                : 'text-[#404040] hover:bg-[#F3F2EE] hover:text-[#111111] font-medium'
            }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Home
                className={`w-4 h-4 shrink-0 ${
                  activePage === 'menu' ? 'text-[#C92A2A]' : 'text-[#5C5C5C]'
                }`}
              />
              <span className="text-sm whitespace-nowrap truncate">
                Menu Utama
              </span>
            </span>
            <span
              className={`font-mono text-[11px] tabular-nums shrink-0 ${
                activePage === 'menu' ? 'text-[#D4D4CF]' : 'text-[#737373]'
              }`}
            >
              00
            </span>
          </button>

          <div className="my-3 border-t border-[#E8E8E4]" />

          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[2px] text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] ${
                  isActive
                    ? 'bg-[#111111] text-white font-semibold'
                    : 'text-[#404040] hover:bg-[#F3F2EE] hover:text-[#111111] font-medium'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isActive ? 'text-[#C92A2A]' : 'text-[#5C5C5C]'
                    }`}
                  />
                  <span className="text-sm whitespace-nowrap truncate">
                    {item.label}
                  </span>
                </span>
                <span
                  className={`font-mono text-[11px] tabular-nums shrink-0 ${
                    isActive ? 'text-[#D4D4CF]' : 'text-[#737373]'
                  }`}
                >
                  {item.index}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Pengaturan & PWA Footer */}
        <div className="px-4 py-4 border-t border-[#D4D4CF] space-y-2">
          <PWAInstallButton variant="sidebar" />
          <button
            type="button"
            onClick={() => onNavigate('pengaturan')}
            className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[2px] text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] ${
              activePage === 'pengaturan'
                ? 'bg-[#111111] text-white font-semibold'
                : 'text-[#404040] hover:bg-[#F3F2EE] hover:text-[#111111] font-medium'
            }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Settings
                className={`w-4 h-4 shrink-0 ${
                  activePage === 'pengaturan'
                    ? 'text-[#C92A2A]'
                    : 'text-[#5C5C5C]'
                }`}
              />
              <span className="text-sm whitespace-nowrap truncate">
                Pengaturan
              </span>
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 lg:pl-68 print:pl-0 flex flex-col min-w-0">
        {/* Top Bar — Swiss Editorial Masthead Rule */}
        <header className="no-print sticky top-0 z-20 h-16 swiss-header px-4 sm:px-6 lg:px-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {activePage !== 'menu' ? (
              <button
                type="button"
                onClick={() => onNavigate('menu')}
                aria-label="Kembali ke menu utama"
                className="lg:hidden min-h-[40px] min-w-[40px] rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] text-[#111111] flex items-center justify-center shrink-0 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="lg:hidden w-8 h-8 rounded-[2px] bg-[#111111] text-white flex items-center justify-center shrink-0 relative">
                <span className="font-editorial text-lg font-semibold leading-none">
                  W
                </span>
                <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-[#C92A2A]" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="font-editorial text-xl sm:text-2xl font-semibold leading-tight tracking-tight text-[#111111] truncate">
                {currentTitle}
              </h1>
              <p className="hidden sm:block text-[11px] text-[#5C5C5C] truncate">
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
            className={`w-10 h-10 rounded-[2px] border flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] ${
              activePage === 'pengaturan'
                ? 'bg-[#111111] border-[#111111] text-white'
                : 'border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] text-[#111111]'
            }`}
          >
            <Settings className="w-[18px] h-[18px]" />
          </button>
        </header>

        {/* Page Viewport */}
        <main className="flex-1 px-4 sm:px-6 lg:px-10 py-6 lg:py-8 pb-10 print:p-0 print:max-w-none max-w-[1320px] w-full mx-auto space-y-6">
          {/* Offline Mode / Pending Sync Queue Banner */}
          {(!isOnline || offlineCount > 0) && (
            <div
              role="status"
              className={`no-print px-4 py-3 rounded-[2px] border text-xs sm:text-sm flex flex-wrap items-center justify-between gap-3 ${
                !isOnline
                  ? 'bg-[#FAF5EB] border-[#E5D0A8] text-[#8A5308]'
                  : 'bg-[#F3F2EE] border-[#111111] text-[#111111]'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <WifiOff className="w-4 h-4 shrink-0" />
                <span className="font-medium">
                  {!isOnline
                    ? offlineCount > 0
                      ? `Mode Offline — ${offlineCount} pencatatan menunggu koneksi untuk disinkronkan.`
                      : 'Mode Offline — Scan QR tetap bisa digunakan dengan data tersimpan di perangkat.'
                    : `${offlineCount} pencatatan offline siap disinkronkan ke Cloud Firestore.`}
                </span>
              </div>
              {isOnline && offlineCount > 0 && (
                <button
                  type="button"
                  disabled={syncingOffline}
                  onClick={onSyncOffline}
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] disabled:opacity-50 text-white text-xs font-medium transition-colors"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      syncingOffline ? 'animate-spin' : ''
                    }`}
                  />
                  <span>
                    {syncingOffline ? 'Menyinkronkan...' : 'Sinkronkan'}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* Global Save Confirmation / Error Feedback */}
          {toastMessage && (
            <div
              role="status"
              className="no-print px-4 py-3 rounded-[2px] bg-[#EEF5F1] border border-[#BBD6C6] text-[#165B38] text-xs sm:text-sm flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-[#165B38] shrink-0" />
                <span className="font-medium">{toastMessage}</span>
              </div>
              <button
                type="button"
                onClick={onDismissToast}
                aria-label="Tutup notifikasi"
                className="p-1.5 rounded-[2px] text-[#165B38] hover:bg-[#165B38]/10 shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="no-print px-4 py-3 rounded-[2px] bg-[#FDF2F2] border border-[#EAB8B8] text-[#8F1D1D] text-xs sm:text-sm flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <AlertTriangle className="w-4 h-4 text-[#C92A2A] shrink-0" />
                <span>{errorMessage}</span>
              </div>
              <button
                type="button"
                onClick={onDismissError}
                aria-label="Tutup pesan kesalahan"
                className="p-1.5 rounded-[2px] text-[#8F1D1D] hover:bg-[#C92A2A]/10 shrink-0 transition-colors"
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
