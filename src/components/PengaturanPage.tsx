import React, { useEffect, useState } from 'react';
import {
  Save,
  Plus,
  Trash2,
  ShieldCheck,
  Database,
  SlidersHorizontal,
  Minus,
  RotateCcw,
} from 'lucide-react';
import { PengaturanRecord } from '../types';

interface PengaturanPageProps {
  pengaturan: PengaturanRecord;
  hasAnyData: boolean;
  pageScale: number;
  onChangePageScale: (scale: number) => void;
  onSavePengaturan: (
    payload: Omit<PengaturanRecord, 'updatedByUid'>
  ) => Promise<void>;
  onSeedInitialData: () => Promise<void>;
}

const SCALE_PRESETS = [
  { value: 85, label: '85%' },
  { value: 90, label: '90%' },
  { value: 100, label: '100%' },
  { value: 110, label: '110%' },
  { value: 120, label: '120%' },
];

export function PengaturanPage({
  pengaturan,
  hasAnyData,
  pageScale,
  onChangePageScale,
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
        adminEmail: pengaturan.adminEmail || 'petugas@wartelsus.local',
      });
    } catch {
      // Ditangani oleh banner error global di App
    } finally {
      setSaving(false);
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
      <section className="lg:col-span-7 mindora-card rounded-[24px] p-5 sm:p-6">
        <div className="pb-4 border-b border-[#E8EFED]">
          <h2 className="text-base font-semibold text-[#2F3E46]">
            Konfigurasi Instansi &amp; Petugas
          </h2>
          <p className="mt-0.5 text-xs text-[#6B7B76]">
            Disimpan permanen ke koleksi Firestore{' '}
            <span className="font-mono text-[#52635E]">pengaturan/umum</span>.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="nama-instansi"
                className="block text-xs font-medium text-[#43534E] mb-1.5"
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
                className="w-full h-11 px-3.5 rounded-[14px] border border-[#D5DFDC] bg-white text-sm text-[#2F3E46] focus:outline-none focus:border-[#5E8B7E] focus:ring-2 focus:ring-[#5E8B7E]/20 transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="kode-lapas"
                className="block text-xs font-medium text-[#43534E] mb-1.5"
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
                className="w-full h-11 px-3.5 rounded-[14px] border border-[#D5DFDC] bg-white text-sm font-mono text-[#2F3E46] focus:outline-none focus:border-[#5E8B7E] focus:ring-2 focus:ring-[#5E8B7E]/20 transition-colors"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#43534E]">
                Daftar Petugas Pencatat ({daftarPetugas.length}/20)
              </label>
              <span className="text-[11px] text-[#6B7B76]">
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
                className="flex-1 h-11 px-3.5 rounded-[14px] border border-[#D5DFDC] bg-white text-sm text-[#2F3E46] placeholder:text-[#84948F] focus:outline-none focus:border-[#5E8B7E] focus:ring-2 focus:ring-[#5E8B7E]/20 transition-colors"
              />
              <button
                type="button"
                onClick={handleAddPetugas}
                disabled={
                  newPetugas.trim().length < 2 || daftarPetugas.length >= 20
                }
                className="h-11 px-4 rounded-full border border-[#C3DAD2] bg-[#E7F0ED] hover:bg-[#5E8B7E] hover:text-white disabled:opacity-50 text-[#2E5247] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah</span>
              </button>
            </div>

            <div className="divide-y divide-[#E8EFED] border border-[#E2E8E6] rounded-[16px] overflow-hidden">
              {daftarPetugas.map((petugas, idx) => (
                <div
                  key={petugas}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm bg-white"
                >
                  <span className="text-[#2F3E46] font-medium">{petugas}</span>
                  <button
                    type="button"
                    onClick={() => handleRemovePetugas(idx)}
                    disabled={daftarPetugas.length <= 1}
                    title="Hapus petugas"
                    className="p-1.5 rounded-full text-[#84948F] hover:text-[#9E4F5E] hover:bg-[#FAEBEE] disabled:opacity-30 disabled:pointer-events-none transition-colors"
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
              className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#2F3E46] hover:bg-[#5E8B7E] active:bg-[#233037] disabled:bg-[#EAEEED] disabled:text-[#9FA9A6] text-white text-sm font-semibold transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Skala Halaman, Informasi Sistem & Seed Card */}
      <section className="lg:col-span-5 space-y-5">
        <div className="mindora-card rounded-[24px] p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-[14px] bg-[#E7F0ED] text-[#5E8B7E] flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-[#2F3E46]">
                  Skala Tampilan Halaman
                </h2>
                <p className="mt-0.5 text-xs text-[#6B7B76]">
                  Atur besar kecil tampilan aplikasi pada perangkat ini (80%–125%).
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#E7F0ED] text-[#2E5247] text-xs font-bold tabular-nums shrink-0">
              {pageScale}%
            </span>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onChangePageScale(pageScale - 5)}
                disabled={pageScale <= 80}
                aria-label="Perkecil skala halaman"
                className="w-10 h-10 rounded-full border border-[#D5DFDC] bg-white hover:bg-[#F1F5F4] disabled:opacity-40 text-[#2F3E46] flex items-center justify-center shrink-0 transition-colors"
              >
                <Minus className="w-4 h-4" />
              </button>

              <input
                type="range"
                min={80}
                max={125}
                step={5}
                value={pageScale}
                onChange={(e) => onChangePageScale(Number(e.target.value))}
                aria-label="Pengatur skala tampilan halaman"
                className="flex-1 h-2 bg-[#E9EFED] rounded-full appearance-none cursor-pointer accent-[#5E8B7E]"
              />

              <button
                type="button"
                onClick={() => onChangePageScale(pageScale + 5)}
                disabled={pageScale >= 125}
                aria-label="Perbesar skala halaman"
                className="w-10 h-10 rounded-full border border-[#D5DFDC] bg-white hover:bg-[#F1F5F4] disabled:opacity-40 text-[#2F3E46] flex items-center justify-center shrink-0 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {SCALE_PRESETS.map((preset) => {
                const isActive = pageScale === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => onChangePageScale(preset.value)}
                    className={`min-h-[36px] px-3 py-1 rounded-full text-xs font-medium tabular-nums transition-colors ${
                      isActive
                        ? 'bg-[#5E8B7E] text-white shadow-xs'
                        : 'bg-[#F1F5F4] hover:bg-[#E7F0ED] text-[#52635E] hover:text-[#2F3E46]'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}

              {pageScale !== 100 && (
                <button
                  type="button"
                  onClick={() => onChangePageScale(100)}
                  className="ml-auto min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-[#D5DFDC] bg-white hover:bg-[#F1F5F4] text-xs font-medium text-[#2F3E46] transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#5E8B7E]" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-[16px] bg-[#F8FAFA] border border-[#E2E8E6] flex items-center justify-between gap-3 text-xs">
            <span className="text-[#52635E]">
              Skala diterapkan otomatis di perangkat ini tanpa memengaruhi hasil cetak.
            </span>
          </div>
        </div>

        <div className="mindora-card rounded-[24px] p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-[14px] bg-[#2F3E46] text-[#A7C7E7] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#2F3E46]">
                Informasi Akses &amp; Database
              </h2>
              <p className="mt-0.5 text-xs text-[#6B7B76]">
                Aplikasi dapat langsung digunakan oleh seluruh petugas tanpa
                perlu masuk menggunakan akun email.
              </p>
            </div>
          </div>

          <dl className="space-y-3 pt-3 border-t border-[#E8EFED] text-xs">
            <div>
              <dt className="text-[#6B7B76]">Mode Akses Aplikasi</dt>
              <dd className="mt-0.5 font-semibold text-[#2F3E46]">
                Akses Terbuka Langsung (Tanpa Login Email)
              </dd>
            </div>
            <div>
              <dt className="text-[#6B7B76]">Kode Satker Aktif</dt>
              <dd className="mt-0.5 font-mono font-semibold text-[#2F3E46]">
                {pengaturan.kodeLapas}
              </dd>
            </div>
            <div>
              <dt className="text-[#6B7B76]">Penyimpanan Database</dt>
              <dd className="mt-0.5 font-medium text-[#2E5247]">
                Cloud Firestore (Tersinkronisasi Real-Time)
              </dd>
            </div>
          </dl>
        </div>

        {!hasAnyData && (
          <div className="mindora-card rounded-[24px] p-5 sm:p-6 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-[14px] bg-[#E7F0ED] text-[#5E8B7E] flex items-center justify-center shrink-0">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-[#2F3E46]">
                  Inisialisasi Data Awal Firestore
                </h3>
                <p className="mt-1 text-xs text-[#6B7B76] leading-relaxed">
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
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#2F3E46] hover:bg-[#5E8B7E] disabled:opacity-60 text-white text-xs sm:text-sm font-medium transition-colors"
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
