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
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Form Pengaturan Instansi & Petugas */}
      <section className="lg:col-span-7 swiss-panel p-6">
        <div className="pb-4 border-b-2 border-[#111111]">
          <h2 className="font-editorial text-2xl font-semibold text-[#111111] leading-tight">
            Konfigurasi Instansi &amp; Petugas
          </h2>
          <p className="mt-1 text-xs text-[#5C5C5C]">
            Disimpan permanen ke koleksi Firestore{' '}
            <span className="font-mono text-[#111111]">pengaturan/umum</span>.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="nama-instansi"
                className="block text-xs font-medium text-[#404040] mb-1.5"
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
                className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111] transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="kode-lapas"
                className="block text-xs font-medium text-[#404040] mb-1.5"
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
                className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm font-mono text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111] transition-colors"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#404040]">
                Daftar Petugas Pencatat ({daftarPetugas.length}/20)
              </label>
              <span className="text-[11px] text-[#5C5C5C]">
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
                className="flex-1 h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] placeholder:text-[#737373] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111] transition-colors"
              />
              <button
                type="button"
                onClick={handleAddPetugas}
                disabled={
                  newPetugas.trim().length < 2 || daftarPetugas.length >= 20
                }
                className="h-11 px-4 rounded-[2px] border border-[#111111] bg-white hover:bg-[#111111] hover:text-white disabled:opacity-40 text-[#111111] text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah</span>
              </button>
            </div>

            <div className="divide-y divide-[#E8E8E4] border border-[#D4D4CF]">
              {daftarPetugas.map((petugas, idx) => (
                <div
                  key={petugas}
                  className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm bg-white"
                >
                  <span className="text-[#111111] font-medium">{petugas}</span>
                  <button
                    type="button"
                    onClick={() => handleRemovePetugas(idx)}
                    disabled={daftarPetugas.length <= 1}
                    title="Hapus petugas"
                    className="p-1.5 rounded-[2px] text-[#737373] hover:text-[#C92A2A] hover:bg-[#FDF2F2] disabled:opacity-30 disabled:pointer-events-none transition-colors"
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
              className="min-h-[44px] inline-flex items-center gap-2 px-6 py-2.5 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] disabled:bg-[#EBEAE6] disabled:text-[#999994] text-white text-sm font-medium transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Skala Halaman, Informasi Sistem & Seed Card */}
      <section className="lg:col-span-5 space-y-6">
        <div className="swiss-panel p-6 space-y-4">
          <div className="flex items-start justify-between gap-3 pb-4 border-b-2 border-[#111111]">
            <div className="flex items-start gap-3">
              <SlidersHorizontal className="w-5 h-5 text-[#111111] shrink-0 mt-0.5" />
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-[#111111] leading-tight">
                  Skala Tampilan Halaman
                </h2>
                <p className="mt-1 text-xs text-[#5C5C5C]">
                  Atur besar kecil tampilan aplikasi pada perangkat ini (80%–125%).
                </p>
              </div>
            </div>
            <span className="font-mono text-sm font-semibold text-[#C92A2A] tabular-nums shrink-0">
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
                className="w-10 h-10 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] disabled:opacity-40 text-[#111111] flex items-center justify-center shrink-0 transition-colors"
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
                className="flex-1 h-1.5 bg-[#E8E8E4] appearance-none cursor-pointer accent-[#C92A2A]"
              />

              <button
                type="button"
                onClick={() => onChangePageScale(pageScale + 5)}
                disabled={pageScale >= 125}
                aria-label="Perbesar skala halaman"
                className="w-10 h-10 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] disabled:opacity-40 text-[#111111] flex items-center justify-center shrink-0 transition-colors"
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
                    className={`min-h-[36px] px-3 py-1 rounded-[2px] border text-xs font-mono font-medium tabular-nums transition-colors ${
                      isActive
                        ? 'bg-[#111111] border-[#111111] text-white'
                        : 'bg-white border-[#D4D4CF] hover:border-[#111111] text-[#404040] hover:text-[#111111]'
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
                  className="ml-auto min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] text-xs font-medium text-[#111111] transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[#C92A2A]" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          <div className="p-3.5 bg-[#FAFAF8] border border-[#D4D4CF] text-xs text-[#5C5C5C]">
            Skala diterapkan otomatis di perangkat ini tanpa memengaruhi hasil
            cetak.
          </div>
        </div>

        <div className="swiss-panel p-6 space-y-4">
          <div className="flex items-start gap-3 pb-3 border-b border-[#D4D4CF]">
            <div className="w-9 h-9 rounded-[2px] bg-[#111111] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-editorial text-xl font-semibold text-[#111111] leading-tight">
                Informasi Akses &amp; Database
              </h2>
              <p className="mt-0.5 text-xs text-[#5C5C5C]">
                Aplikasi dapat langsung digunakan oleh seluruh petugas tanpa
                perlu masuk menggunakan akun email.
              </p>
            </div>
          </div>

          <dl className="space-y-3 text-xs">
            <div className="pb-2.5 border-b border-[#E8E8E4]">
              <dt className="text-[#5C5C5C]">Mode Akses Aplikasi</dt>
              <dd className="mt-0.5 font-semibold text-[#111111]">
                Akses Terbuka Langsung (Tanpa Login Email)
              </dd>
            </div>
            <div className="pb-2.5 border-b border-[#E8E8E4]">
              <dt className="text-[#5C5C5C]">Kode Satker Aktif</dt>
              <dd className="mt-0.5 font-mono font-semibold text-[#111111]">
                {pengaturan.kodeLapas}
              </dd>
            </div>
            <div>
              <dt className="text-[#5C5C5C]">Penyimpanan Database</dt>
              <dd className="mt-0.5 font-semibold text-[#165B38]">
                Cloud Firestore (Tersinkronisasi Real-Time)
              </dd>
            </div>
          </dl>
        </div>

        {!hasAnyData && (
          <div className="swiss-panel border-t-2 border-t-[#C92A2A] p-6 space-y-3">
            <div className="flex items-start gap-3">
              <Database className="w-5 h-5 text-[#C92A2A] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-[#111111]">
                  Inisialisasi Data Awal Firestore
                </h3>
                <p className="mt-1 text-xs text-[#5C5C5C] leading-relaxed">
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
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] disabled:opacity-60 text-white text-xs sm:text-sm font-medium transition-colors"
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
