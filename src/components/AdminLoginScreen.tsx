import React from 'react';
import { ShieldCheck, LogIn, AlertTriangle, LogOut } from 'lucide-react';
import { User } from 'firebase/auth';
import { AUTHORIZED_ADMIN_EMAIL } from '../firebase';

interface AdminLoginScreenProps {
  currentUser: User | null;
  authLoading: boolean;
  authError: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function AdminLoginScreen({
  currentUser,
  authLoading,
  authError,
  onSignIn,
  onSignOut,
}: AdminLoginScreenProps) {
  const isUnauthorizedUser = Boolean(currentUser);

  return (
    <div className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-[12px] overflow-hidden shadow-xs">
        <div className="bg-[#173B59] px-6 py-6 text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[12px] bg-[#2563EB] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">
                WARTELSUS DIGITAL
              </h1>
              <p className="text-xs text-slate-200">
                Sistem Pencatatan Penggunaan Wartelsus Lapas
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {isUnauthorizedUser ? (
            <div className="space-y-4">
              <div className="p-4 rounded-[12px] bg-rose-50 border border-rose-200 text-rose-900 space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>Akses Administrator Ditolak</span>
                </div>
                <p className="text-xs leading-relaxed">
                  Akun{' '}
                  <span className="font-mono font-semibold">
                    {currentUser?.email || 'tidak dikenal'}
                  </span>{' '}
                  tidak terdaftar sebagai administrator terotorisasi. Hanya satu
                  akun administrator resmi (
                  <span className="font-mono">{AUTHORIZED_ADMIN_EMAIL}</span>)
                  yang diizinkan mengakses sistem ini.
                </p>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                disabled={authLoading}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[12px] bg-[#173B59] hover:bg-[#102A40] disabled:opacity-60 text-white text-sm font-medium transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Keluar &amp; Gunakan Akun Lain</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-[#173B59]">
                  Masuk Administrator
                </h2>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Gunakan akun Google administrator yang terdaftar untuk
                  mengelola data WBP, nomor telepon tujuan, pencatatan QR, dan
                  laporan Cloud Firestore.
                </p>
              </div>

              {authError && (
                <div className="p-3.5 rounded-[12px] bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="button"
                onClick={onSignIn}
                disabled={authLoading}
                className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-[12px] bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-300 text-white text-sm font-semibold transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>
                  {authLoading
                    ? 'Memverifikasi Akun...'
                    : 'Masuk dengan Google'}
                </span>
              </button>

              <p className="text-[11px] text-slate-500 text-center">
                Akses dibatasi untuk satu akun administrator terverifikasi.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
