import React, { useEffect, useState } from 'react';
import {
  Save,
  Plus,
  Trash2,
  ShieldCheck,
  Copy,
  Check,
  Database,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { PengaturanRecord } from '../types';

interface PengaturanPageProps {
  pengaturan: PengaturanRecord;
  currentUser: User;
  hasAnyData: boolean;
  onSavePengaturan: (
    payload: Omit<PengaturanRecord, 'updatedByUid'>
  ) => Promise<void>;
  onSeedInitialData: () => Promise<void>;
}

export function PengaturanPage({
  pengaturan,
  currentUser,
  hasAnyData,
  onSavePengaturan,
  onSeedInitialData,
}: PengaturanPageProps) {
  const [namaInstansi, setNamaInstansi] = useState(pengaturan.namaInstansi);
  const [kodeLapas, setKodeLapas] = useState(pengaturan.kodeLapas);
  const [daftarPetugas, setDaftarPetugas] = useState<string[]>(
    pengaturan.daftarPetugas
  );
  const [newPetugas, setNewPetugas] = useState('');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  useEffect(() => {
    setNamaInstansi(pengaturan.namaInstansi);
    setKodeLapas(pengaturan.kodeLapas);
    setDaftarPetugas(pengaturan.daftarPetugas);
  }, [pengaturan]);

  const handleAddPetugas = () => {
    const clean = newPetugas.trim();
    if (clean.length < 2 || daftarPetugas.length >= 20) return;
    if (daftarPetugas.includes(clean)) {
      setNewPetugas('');
      return;
    }
    setDaftarPetugas((prev) => [...prev, clean]);
    setNewPetugas('');
  };

  const handleRemovePetugas = (index: number) => {
    if (daftarPetugas.length <= 1) return;
    setDaftarPetugas((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSavePengaturan({
        namaInstansi,
        kodeLapas,
        daftarPetugas,
        adminEmail: currentUser.email || pengaturan.adminEmail,
      });
    } catch {
      // Ditangani oleh banner error global di App
    } finally {
      setSaving(false);
    }
  };

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(currentUser.uid);
      setCopiedUid(true);
      setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeedInitialData();
    } catch {
      // Ditangani oleh banner error global di App
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Form Pengaturan Instansi & Petugas */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-[12px] p-5 sm:p-6">
        <div className="pb-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-[#173B59]">
            Konfigurasi Instansi &amp; Petugas
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Disimpan permanen ke koleksi Firestore{' '}
            <span className="font-mono">pengaturan/umum</span>.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="nama-instansi"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Nama Instansi Lapas
              </label>
              <input
                id="nama-instansi"
                type="text"
                required
                minLength={3}
                maxLength={120}
                value={namaInstansi}
                onChange={(e) => setNamaInstansi(e.target.value)}
                className="w-full h-11 px-3.5 rounded-[12px] border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div>
              <label
                htmlFor="kode-lapas"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Kode Satker / Lapas
              </label>
              <input
                id="kode-lapas"
                type="text"
                required
                minLength={2}
                maxLength={30}
                value={kodeLapas}
                onChange={(e) => setKodeLapas(e.target.value)}
                className="w-full h-11 px-3.5 rounded-[12px] border border-slate-200 text-sm font-mono focus:outline-none focus:border-[#2563EB]"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700">
                Daftar Petugas Pencatat ({daftarPetugas.length}/20)
              </label>
              <span className="text-[11px] text-slate-500">
                Minimal 1 petugas aktif
              </span>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newPetugas}
                onChange={(e) => setNewPetugas(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddPetugas();
                  }
                }}
                placeholder="Tambah nama petugas pencatat..."
                maxLength={80}
                className="flex-1 h-11 px-3.5 rounded-[12px] border border-slate-200 text-sm focus:outline-none focus:border-[#2563EB]"
              />
              <button
                type="button"
                onClick={handleAddPetugas}
                disabled={newPetugas.trim().length < 2 || daftarPetugas.length >= 20}
                className="h-11 px-4 rounded-[12px] border border-slate-200 bg-[#F4F7FB] hover:bg-slate-200/70 disabled:opacity-50 text-[#173B59] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah</span>
              </button>
            </div>

            <div className="divide-y divide-slate-100 border border-slate-200 rounded-[12px] overflow-hidden">
              {daftarPetugas.map((petugas, idx) => (
                <div
                  key={petugas}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-sm bg-white"
                >
                  <span className="text-[#0F172A] font-medium">{petugas}</span>
                  <button
                    type="button"
                    onClick={() => handleRemovePetugas(idx)}
                    disabled={daftarPetugas.length <= 1}
                    title="Hapus petugas"
                    className="p-1.5 rounded-[8px] text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-30 disabled:pointer-events-none"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-[12px] bg-[#2563EB] hover:bg-[#1D4ED8] disabled:bg-slate-300 text-white text-sm font-semibold transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Administrator Identity & Seed Card */}
      <section className="lg:col-span-5 space-y-5">
        <div className="bg-white border border-slate-200 rounded-[12px] p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-[12px] bg-[#173B59] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#173B59]">
                Otorisasi Administrator Tunggal
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Hanya akun Google terverifikasi ini yang diizinkan oleh Firebase
                Authentication dan Firestore Security Rules.
              </p>
            </div>
          </div>

          <dl className="space-y-3 pt-3 border-t border-slate-100 text-xs">
            <div>
              <dt className="text-slate-500">Email Administrator</dt>
              <dd className="mt-0.5 font-mono font-semibold text-[#0F172A]">
                {currentUser.email}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Firebase UID</dt>
              <dd className="mt-1 flex items-center gap-2">
                <span className="font-mono text-[11px] bg-[#F4F7FB] border border-slate-200 px-2.5 py-1.5 rounded-[8px] text-[#173B59] truncate flex-1">
                  {currentUser.uid}
                </span>
                <button
                  type="button"
                  onClick={handleCopyUid}
                  className="h-8 px-2.5 rounded-[8px] border border-slate-200 hover:bg-[#F4F7FB] text-slate-600 inline-flex items-center gap-1 shrink-0"
                >
                  {copiedUid ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Disalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Paket Database</dt>
              <dd className="mt-0.5 font-medium text-emerald-700">
                Cloud Firestore (Spark Plan / Tanpa Billing)
              </dd>
            </div>
          </dl>
        </div>

        {!hasAnyData && (
          <div className="bg-white border border-slate-200 rounded-[12px] p-5 sm:p-6 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-[10px] bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center shrink-0">
                <Database className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#173B59]">
                  Inisialisasi Data Awal Firestore
                </h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  Database masih kosong. Anda dapat mengisi data contoh awal (8
                  WBP, 11 nomor telepon aktif/nonaktif, catatan awal, dan
                  konfigurasi) ke Cloud Firestore.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-[12px] bg-[#173B59] hover:bg-[#102A40] disabled:opacity-60 text-white text-xs sm:text-sm font-medium transition-colors"
            >
              <Database className="w-4 h-4" />
              <span>
                {seeding
                  ? 'Mengisi Data Awal ke Firestore...'
                  : 'Isi Data Awal ke Firestore'}
              </span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
