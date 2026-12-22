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
  Lock,
  Eye,
  EyeOff,
  AlertTriangle,
  KeyRound,
  Building2,
  UserCheck,
  Smartphone,
  FileText,
  Download,
  ExternalLink,
} from 'lucide-react';
import { PengaturanRecord } from '../types';
import { ThemeId } from '../config/themes';
import {
  generatePinSalt,
  hashActionPin,
  isValidPinFormat,
} from '../utils/pinCrypto';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemePicker } from './ThemePicker';

interface PengaturanPageProps {
  pengaturan: PengaturanRecord;
  blokList: string[];
  activePetugas: string;
  onChangeActivePetugas: (name: string) => void;
  hasAnyData: boolean;
  wbpCount: number;
  phoneCount: number;
  transaksiCount?: number;
  actionPinEnabled?: boolean;
  onBackupCsv: () => void;
  onBackupJson: () => void;
  pageScale: number;
  onChangePageScale: (scale: number) => void;
  theme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
  hasLegacyBloks?: boolean;
  legacyBlokWbpCount?: number;
  onMigrateLegacyBloks?: () => Promise<void>;
  onSavePengaturan: (
    payload: Omit<PengaturanRecord, 'updatedByUid'>,
    actionLabel?: string,
    skipPinCheck?: boolean
  ) => Promise<boolean>;
  onSeedInitialData: () => Promise<void>;
  onResetAndSeedDummy?: () => Promise<void>;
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
  blokList,
  activePetugas,
  onChangeActivePetugas,
  hasAnyData,
  wbpCount,
  phoneCount,
  transaksiCount = 0,
  actionPinEnabled = false,
  onBackupCsv,
  onBackupJson,
  pageScale,
  onChangePageScale,
  theme,
  onChangeTheme,
  hasLegacyBloks = false,
  legacyBlokWbpCount = 0,
  onMigrateLegacyBloks,
  onSavePengaturan,
  onSeedInitialData,
  onResetAndSeedDummy,
}: PengaturanPageProps) {
  const [namaInstansi, setNamaInstansi] = useState(pengaturan.namaInstansi);
  const [kodeLapas, setKodeLapas] = useState(pengaturan.kodeLapas);
  const [daftarPetugas, setDaftarPetugas] = useState<string[]>(
    pengaturan.daftarPetugas
  );
  const [newPetugas, setNewPetugas] = useState('');
  const [daftarBlok, setDaftarBlok] = useState<string[]>(blokList);
  const [newBlok, setNewBlok] = useState('');
  // Kop instansi & tanda tangan laporan resmi
  const [instansiInduk, setInstansiInduk] = useState(
    pengaturan.instansiInduk || ''
  );
  const [alamatInstansi, setAlamatInstansi] = useState(
    pengaturan.alamatInstansi || ''
  );
  const [kotaInstansi, setKotaInstansi] = useState(
    pengaturan.kotaInstansi || ''
  );
  const [kontakInstansi, setKontakInstansi] = useState(
    pengaturan.kontakInstansi || ''
  );
  const [nomorDokumenPrefix, setNomorDokumenPrefix] = useState(
    pengaturan.nomorDokumenPrefix || 'WLS'
  );
  const [jabatanPetugasLabel, setJabatanPetugasLabel] = useState(
    pengaturan.jabatanPetugasLabel || 'Petugas Wartelsus'
  );
  const [nipPetugas, setNipPetugas] = useState(pengaturan.nipPetugas || '');
  const [jabatanPejabat, setJabatanPejabat] = useState(
    pengaturan.jabatanPejabat || 'Kepala Seksi Binadik'
  );
  const [namaPejabat, setNamaPejabat] = useState(pengaturan.namaPejabat || '');
  const [nipPejabat, setNipPejabat] = useState(pengaturan.nipPejabat || '');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resettingDummy, setResettingDummy] = useState(false);
  const [migratingBloks, setMigratingBloks] = useState(false);

  // Action PIN management state
  const [pinMode, setPinMode] = useState<'idle' | 'setup' | 'change'>('idle');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [showNewPin, setShowNewPin] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [savingPin, setSavingPin] = useState(false);

  const isPinActive = Boolean(
    pengaturan.actionPinEnabled &&
      pengaturan.actionPinHash &&
      pengaturan.actionPinSalt
  );

  useEffect(() => {
    setNamaInstansi(pengaturan.namaInstansi);
    setKodeLapas(pengaturan.kodeLapas);
    setDaftarPetugas(pengaturan.daftarPetugas);
    setDaftarBlok(blokList);
    setInstansiInduk(pengaturan.instansiInduk || '');
    setAlamatInstansi(pengaturan.alamatInstansi || '');
    setKotaInstansi(pengaturan.kotaInstansi || '');
    setKontakInstansi(pengaturan.kontakInstansi || '');
    setNomorDokumenPrefix(pengaturan.nomorDokumenPrefix || 'WLS');
    setJabatanPetugasLabel(
      pengaturan.jabatanPetugasLabel || 'Petugas Wartelsus'
    );
    setNipPetugas(pengaturan.nipPetugas || '');
    setJabatanPejabat(pengaturan.jabatanPejabat || 'Kepala Seksi Binadik');
    setNamaPejabat(pengaturan.namaPejabat || '');
    setNipPejabat(pengaturan.nipPejabat || '');
  }, [pengaturan, blokList]);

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

  const handleAddBlok = () => {
    const clean = newBlok.trim().replace(/^blok\s+/i, '').trim();
    if (clean.length < 1 || clean.length > 24 || daftarBlok.length >= 20) {
      return;
    }
    if (daftarBlok.some((b) => b.toLowerCase() === clean.toLowerCase())) {
      setNewBlok('');
      return;
    }
    setDaftarBlok((prev) => [...prev, clean]);
    setNewBlok('');
  };

  const handleRemoveBlok = (index: number) => {
    if (daftarBlok.length <= 1) return;
    setDaftarBlok((prev) => prev.filter((_, idx) => idx !== index));
  };

  const getOfficialFields = () => ({
    instansiInduk: pengaturan.instansiInduk || '',
    alamatInstansi: pengaturan.alamatInstansi || '',
    kotaInstansi: pengaturan.kotaInstansi || '',
    kontakInstansi: pengaturan.kontakInstansi || '',
    nomorDokumenPrefix: pengaturan.nomorDokumenPrefix || 'WLS',
    jabatanPejabat: pengaturan.jabatanPejabat || 'Kepala Seksi Binadik',
    namaPejabat: pengaturan.namaPejabat || '',
    nipPejabat: pengaturan.nipPejabat || '',
    jabatanPetugasLabel: pengaturan.jabatanPetugasLabel || 'Petugas Wartelsus',
    nipPetugas: pengaturan.nipPetugas || '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSavePengaturan(
        {
          namaInstansi,
          kodeLapas,
          daftarPetugas,
          daftarBlok,
          adminEmail: pengaturan.adminEmail || 'petugas@wartelsus.local',
          actionPinEnabled: isPinActive,
          actionPinHash: isPinActive ? pengaturan.actionPinHash || '' : '',
          actionPinSalt: isPinActive ? pengaturan.actionPinSalt || '' : '',
          instansiInduk,
          alamatInstansi,
          kotaInstansi,
          kontakInstansi,
          nomorDokumenPrefix,
          jabatanPetugasLabel,
          nipPetugas,
          jabatanPejabat,
          namaPejabat,
          nipPejabat,
        },
        'Simpan perubahan Pengaturan'
      );
    } catch {
      // Ditangani oleh banner error global di App
    } finally {
      setSaving(false);
    }
  };

  const resetPinForm = () => {
    setPinMode('idle');
    setNewPin('');
    setConfirmPin('');
    setShowNewPin(false);
    setPinError(null);
  };

  const handleSubmitPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(null);

    if (!isValidPinFormat(newPin)) {
      setPinError('PIN baru harus terdiri dari 4 hingga 6 digit angka.');
      return;
    }
    if (newPin !== confirmPin) {
      setPinError('Konfirmasi PIN tidak sama dengan PIN baru.');
      return;
    }

    setSavingPin(true);
    try {
      const salt = generatePinSalt();
      const hash = await hashActionPin(newPin, salt);
      const saved = await onSavePengaturan(
        {
          namaInstansi: pengaturan.namaInstansi,
          kodeLapas: pengaturan.kodeLapas,
          daftarPetugas: pengaturan.daftarPetugas,
          daftarBlok: blokList,
          adminEmail: pengaturan.adminEmail || 'petugas@wartelsus.local',
          actionPinEnabled: true,
          actionPinHash: hash,
          actionPinSalt: salt,
          ...getOfficialFields(),
        },
        isPinActive ? 'Perubahan PIN Aksi' : 'Aktivasi PIN Aksi',
        !isPinActive
      );
      if (saved) {
        resetPinForm();
      }
    } catch (err) {
      setPinError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan PIN Aksi ke Firestore.'
      );
    } finally {
      setSavingPin(false);
    }
  };

  const handleDisablePin = async () => {
    if (!isPinActive) return;
    setPinError(null);
    setSavingPin(true);
    try {
      const saved = await onSavePengaturan(
        {
          namaInstansi: pengaturan.namaInstansi,
          kodeLapas: pengaturan.kodeLapas,
          daftarPetugas: pengaturan.daftarPetugas,
          daftarBlok: blokList,
          adminEmail: pengaturan.adminEmail || 'petugas@wartelsus.local',
          actionPinEnabled: false,
          actionPinHash: '',
          actionPinSalt: '',
          ...getOfficialFields(),
        },
        'Penonaktifan PIN Aksi'
      );
      if (saved) {
        resetPinForm();
      }
    } catch (err) {
      setPinError(
        err instanceof Error
          ? err.message
          : 'Gagal menonaktifkan PIN Aksi di Firestore.'
      );
    } finally {
      setSavingPin(false);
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

  const handleConfirmResetDummy = async () => {
    if (!onResetAndSeedDummy) return;
    setResettingDummy(true);
    try {
      await onResetAndSeedDummy();
      setConfirmResetOpen(false);
    } catch {
      // Ditangani oleh banner error global di App
    } finally {
      setResettingDummy(false);
    }
  };

  return (
    <div className="space-y-6">
      <ThemePicker activeTheme={theme} onChangeTheme={onChangeTheme} />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Kolom Kiri: Konfigurasi Instansi & PIN Aksi Sensitif */}
      <div className="lg:col-span-7 space-y-6">
        <section className="swiss-panel p-6">
          <div className="pb-4 theme-heading-rule">
            <h2 className="font-editorial text-2xl font-semibold text-ink leading-tight">
              Konfigurasi Instansi &amp; Petugas
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Disimpan permanen ke koleksi Firestore{' '}
              <span className="font-mono text-ink">pengaturan/umum</span>.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="nama-instansi"
                  className="block text-xs font-medium text-ink-secondary mb-1.5"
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
                  className="w-full h-11 px-3 rounded-control border border-rule bg-surface text-sm text-ink focus:outline-none focus:border-rule-strong focus:ring-1 focus:ring-rule-strong transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="kode-lapas"
                  className="block text-xs font-medium text-ink-secondary mb-1.5"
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
                  className="w-full h-11 px-3 rounded-control border border-rule bg-surface text-sm font-mono text-ink focus:outline-none focus:border-rule-strong focus:ring-1 focus:ring-rule-strong transition-colors"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-ink-secondary">
                  Daftar Petugas Pencatat ({daftarPetugas.length}/20)
                </label>
                <span className="text-[11px] text-ink-muted">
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
                  className="flex-1 h-11 px-3 rounded-control border border-rule bg-surface text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:border-rule-strong focus:ring-1 focus:ring-rule-strong transition-colors"
                />
                <button
                  type="button"
                  onClick={handleAddPetugas}
                  disabled={
                    newPetugas.trim().length < 2 || daftarPetugas.length >= 20
                  }
                  className="h-11 px-4 rounded-control border border-rule-strong bg-surface hover:bg-inverse hover:text-on-inverse disabled:opacity-40 text-ink text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah</span>
                </button>
              </div>

              <div className="divide-y divide-rule-light border border-rule">
                {daftarPetugas.map((petugas, idx) => (
                  <div
                    key={petugas}
                    className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm bg-surface"
                  >
                    <span className="text-ink font-medium">{petugas}</span>
                    <button
                      type="button"
                      onClick={() => handleRemovePetugas(idx)}
                      disabled={daftarPetugas.length <= 1}
                      title="Hapus petugas"
                      className="p-1.5 rounded-control text-ink-subtle hover:text-danger hover:bg-danger-soft disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Manajemen Blok Hunian Dinamis */}
            <div className="space-y-3 pt-2 border-t border-rule-light">
              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
                  <Building2 className="w-3.5 h-3.5 text-ink" />
                  <span>Manajemen Blok Hunian ({daftarBlok.length}/20)</span>
                </label>
                <span className="text-[11px] text-ink-muted">
                  Minimal 1 blok aktif · 1–24 karakter
                </span>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={newBlok}
                  onChange={(e) => setNewBlok(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddBlok();
                    }
                  }}
                  placeholder="Contoh: Flamboyan, Wanita, Tipikor, Isolasi..."
                  maxLength={24}
                  className="flex-1 h-11 px-3 rounded-control border border-rule bg-surface text-sm text-ink placeholder:text-ink-subtle focus:outline-none focus:border-rule-strong focus:ring-1 focus:ring-rule-strong transition-colors"
                />
                <button
                  type="button"
                  onClick={handleAddBlok}
                  disabled={
                    newBlok.trim().length < 1 || daftarBlok.length >= 20
                  }
                  className="h-11 px-4 rounded-control border border-rule-strong bg-surface hover:bg-inverse hover:text-on-inverse disabled:opacity-40 text-ink text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah</span>
                </button>
              </div>

              {hasLegacyBloks && onMigrateLegacyBloks && (
                <div className="p-3.5 rounded-control bg-warning-soft border border-warning-border text-xs text-warning-text flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <span>
                    Terdeteksi nama blok lama (A–E)
                    {legacyBlokWbpCount > 0
                      ? ` pada ${legacyBlokWbpCount} data WBP`
                      : ''}
                    . Perbarui sekali klik menjadi{' '}
                    <strong>
                      Anggrek, Bougenville, Cempaka, Dahlia, Edelweiss
                    </strong>
                    .
                  </span>
                  <button
                    type="button"
                    disabled={migratingBloks}
                    onClick={async () => {
                      setMigratingBloks(true);
                      try {
                        await onMigrateLegacyBloks();
                      } finally {
                        setMigratingBloks(false);
                      }
                    }}
                    className="min-h-[36px] px-3.5 py-1.5 rounded-control bg-inverse hover:bg-accent disabled:opacity-50 text-on-inverse text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
                  >
                    {migratingBloks
                      ? 'Memperbarui...'
                      : 'Perbarui ke Anggrek–Edelweiss'}
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {daftarBlok.map((b, idx) => (
                  <div
                    key={b}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-control border border-rule bg-canvas text-xs font-medium text-ink"
                  >
                    <span>Blok {b}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveBlok(idx)}
                      disabled={daftarBlok.length <= 1}
                      title={`Hapus Blok ${b}`}
                      aria-label={`Hapus Blok ${b}`}
                      className="text-ink-subtle hover:text-danger disabled:opacity-30 disabled:pointer-events-none transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-ink-muted">
                Blok yang dihapus tidak akan menghilangkan riwayat transaksi
                lama yang sudah tercatat pada blok tersebut.
              </p>
            </div>

            {/* Kop Instansi & Tanda Tangan Laporan Resmi */}
            <div className="space-y-4 pt-4 border-t border-rule">
              <div className="flex items-start gap-2.5">
                <FileText className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-ink">
                    Kop Surat &amp; Pejabat Tanda Tangan Laporan
                  </h3>
                  <p className="text-[11px] text-ink-muted">
                    Otomatis ditampilkan pada header dan blok tanda tangan saat
                    mencetak atau mengunduh PDF Laporan resmi.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Instansi Induk / Kementerian (Baris Atas Kop)
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    value={instansiInduk}
                    onChange={(e) => setInstansiInduk(e.target.value)}
                    placeholder="Contoh: Kementerian Imigrasi dan Pemasyarakatan RI"
                    className="w-full h-10 px-3 rounded-control border border-rule bg-surface text-xs sm:text-sm text-ink focus:outline-none focus:border-rule-strong"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Alamat Instansi
                  </label>
                  <input
                    type="text"
                    maxLength={180}
                    value={alamatInstansi}
                    onChange={(e) => setAlamatInstansi(e.target.value)}
                    placeholder="Jl. Pemasyarakatan No. 1"
                    className="w-full h-10 px-3 rounded-control border border-rule bg-surface text-xs sm:text-sm text-ink focus:outline-none focus:border-rule-strong"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Kota (Untuk Tanggal TTD)
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={kotaInstansi}
                    onChange={(e) => setKotaInstansi(e.target.value)}
                    placeholder="Contoh: Bandung"
                    className="w-full h-10 px-3 rounded-control border border-rule bg-surface text-xs sm:text-sm text-ink focus:outline-none focus:border-rule-strong"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Telepon / Kontak Instansi
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={kontakInstansi}
                    onChange={(e) => setKontakInstansi(e.target.value)}
                    placeholder="Telp. (022) 000-0000"
                    className="w-full h-10 px-3 rounded-control border border-rule bg-surface text-xs sm:text-sm text-ink focus:outline-none focus:border-rule-strong"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Prefix Nomor Dokumen
                  </label>
                  <input
                    type="text"
                    maxLength={20}
                    value={nomorDokumenPrefix}
                    onChange={(e) => setNomorDokumenPrefix(e.target.value)}
                    placeholder="WLS"
                    className="w-full h-10 px-3 rounded-control border border-rule bg-surface font-mono text-xs sm:text-sm text-ink focus:outline-none focus:border-rule-strong"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Jabatan Petugas (TTD Kiri)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={jabatanPetugasLabel}
                    onChange={(e) => setJabatanPetugasLabel(e.target.value)}
                    placeholder="Petugas Wartelsus"
                    className="w-full h-10 px-3 rounded-control border border-rule bg-surface text-xs sm:text-sm text-ink focus:outline-none focus:border-rule-strong"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    NIP Petugas (Opsional)
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={nipPetugas}
                    onChange={(e) => setNipPetugas(e.target.value)}
                    placeholder="19900101 201503 1 001"
                    className="w-full h-10 px-3 rounded-control border border-rule bg-surface font-mono text-xs sm:text-sm text-ink focus:outline-none focus:border-rule-strong"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Jabatan Pejabat (TTD Kanan)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={jabatanPejabat}
                    onChange={(e) => setJabatanPejabat(e.target.value)}
                    placeholder="Kepala Seksi Binadik"
                    className="w-full h-10 px-3 rounded-control border border-rule bg-surface text-xs sm:text-sm text-ink focus:outline-none focus:border-rule-strong"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Nama Pejabat Mengetahui
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={namaPejabat}
                    onChange={(e) => setNamaPejabat(e.target.value)}
                    placeholder="Nama lengkap & gelar"
                    className="w-full h-10 px-3 rounded-control border border-rule bg-surface text-xs sm:text-sm text-ink focus:outline-none focus:border-rule-strong"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    NIP Pejabat
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={nipPejabat}
                    onChange={(e) => setNipPejabat(e.target.value)}
                    placeholder="19800101 200501 1 001"
                    className="w-full h-10 px-3 rounded-control border border-rule bg-surface font-mono text-xs sm:text-sm text-ink focus:outline-none focus:border-rule-strong"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {isPinActive ? (
                <p className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
                  <Lock className="w-3.5 h-3.5 text-accent" />
                  <span>Menyimpan pengaturan akan meminta PIN Aksi.</span>
                </p>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-control bg-inverse hover:bg-accent disabled:bg-surface-disabled disabled:text-ink-disabled text-on-inverse text-sm font-medium transition-colors"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
              </button>
            </div>
          </form>
        </section>

        {/* PIN Aksi Sensitif */}
        <section className="swiss-panel theme-panel-cap p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-rule">
            <div className="flex items-start gap-3">
              <div
                className={`w-9 h-9 rounded-control flex items-center justify-center shrink-0 ${
                  isPinActive
                    ? 'bg-inverse text-on-inverse'
                    : 'bg-tint text-ink-muted border border-rule'
                }`}
              >
                <KeyRound
                  className={`w-4 h-4 ${isPinActive ? 'text-accent' : ''}`}
                />
              </div>
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-ink leading-tight">
                  PIN Aksi Sensitif
                </h2>
                <p className="mt-1 text-xs text-ink-muted leading-relaxed">
                  Layanan Scan QR tetap terbuka cepat tanpa login. Bila aktif,
                  PIN diminta hanya saat menghapus riwayat, menonaktifkan atau
                  mengaktifkan WBP, serta mengubah pengaturan.
                </p>
              </div>
            </div>
            <span
              className={`self-start px-2.5 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider border whitespace-nowrap ${
                isPinActive
                  ? 'bg-success-soft border-success-border text-success'
                  : 'bg-tint border-rule text-ink-muted'
              }`}
            >
              {isPinActive ? 'Aktif' : 'Nonaktif'}
            </span>
          </div>

          {pinMode === 'idle' ? (
            <div className="space-y-4">
              <div className="p-3.5 bg-canvas border border-rule text-xs text-ink-secondary space-y-1">
                <div className="font-semibold text-ink">
                  Aksi yang dilindungi saat PIN aktif:
                </div>
                <p>
                  1. Hapus catatan riwayat transaksi · 2. Nonaktifkan / aktifkan
                  kembali WBP · 3. Simpan perubahan Pengaturan · 4. Ubah atau
                  nonaktifkan PIN ini.
                </p>
                <p className="text-ink-muted pt-1">
                  PIN disimpan dalam bentuk hash teracak (SHA-256) di Cloud
                  Firestore sehingga berlaku seragam di semua perangkat petugas.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {!isPinActive ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPinMode('setup');
                      setPinError(null);
                    }}
                    className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-control bg-inverse hover:bg-accent text-on-inverse text-xs sm:text-sm font-medium transition-colors"
                  >
                    <Lock className="w-4 h-4" />
                    <span>Aktifkan PIN Aksi</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={savingPin}
                      onClick={() => {
                        setPinMode('change');
                        setPinError(null);
                      }}
                      className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-control bg-inverse hover:bg-accent text-on-inverse text-xs sm:text-sm font-medium transition-colors disabled:opacity-50"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>Ubah PIN</span>
                    </button>
                    <button
                      type="button"
                      disabled={savingPin}
                      onClick={() => void handleDisablePin()}
                      className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-control border border-danger-border bg-danger-soft hover:bg-danger text-danger-text hover:text-on-inverse text-xs sm:text-sm font-medium transition-colors disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>
                        {savingPin ? 'Memproses...' : 'Nonaktifkan PIN'}
                      </span>
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmitPin} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="new-action-pin"
                    className="block text-xs font-medium text-ink-secondary mb-1.5"
                  >
                    PIN Baru (4–6 digit angka)
                  </label>
                  <div className="relative">
                    <input
                      id="new-action-pin"
                      type={showNewPin ? 'text' : 'password'}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete="new-password"
                      maxLength={6}
                      required
                      value={newPin}
                      onChange={(e) => {
                        setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                        if (pinError) setPinError(null);
                      }}
                      placeholder="Contoh: 1234"
                      className="w-full h-11 pl-3 pr-10 rounded-control border border-rule bg-surface font-mono text-sm tracking-[0.25em] text-ink placeholder:tracking-normal placeholder:font-sans placeholder:text-ink-subtle focus:outline-none focus:border-rule-strong focus:ring-1 focus:ring-rule-strong"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPin((prev) => !prev)}
                      aria-label={showNewPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                      className="p-2 text-ink-muted hover:text-ink absolute right-1 top-1/2 -translate-y-1/2"
                    >
                      {showNewPin ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="confirm-action-pin"
                    className="block text-xs font-medium text-ink-secondary mb-1.5"
                  >
                    Ulangi PIN Baru
                  </label>
                  <input
                    id="confirm-action-pin"
                    type={showNewPin ? 'text' : 'password'}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="new-password"
                    maxLength={6}
                    required
                    value={confirmPin}
                    onChange={(e) => {
                      setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6));
                      if (pinError) setPinError(null);
                    }}
                    placeholder="Ketik ulang PIN"
                    className="w-full h-11 px-3 rounded-control border border-rule bg-surface font-mono text-sm tracking-[0.25em] text-ink placeholder:tracking-normal placeholder:font-sans placeholder:text-ink-subtle focus:outline-none focus:border-rule-strong focus:ring-1 focus:ring-rule-strong"
                  />
                </div>
              </div>

              {pinMode === 'change' && (
                <p className="text-[11px] text-ink-muted">
                  Saat menyimpan, sistem akan meminta verifikasi PIN lama Anda.
                </p>
              )}

              {pinError && (
                <div className="p-3 bg-danger-soft border border-danger-border text-xs text-danger-text flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-accent" />
                  <span>{pinError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={savingPin}
                  className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-control bg-inverse hover:bg-accent disabled:opacity-50 text-on-inverse text-xs sm:text-sm font-medium transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {savingPin
                      ? 'Menyimpan...'
                      : pinMode === 'change'
                      ? 'Simpan PIN Baru'
                      : 'Aktifkan PIN'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={savingPin}
                  onClick={resetPinForm}
                  className="min-h-[42px] px-5 py-2 rounded-control border border-rule bg-surface hover:border-rule-strong text-xs sm:text-sm font-medium text-ink transition-colors"
                >
                  Batal
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Shift Aktif, Skala Halaman, PWA, Informasi Sistem & Seed Card */}
      <section className="lg:col-span-5 space-y-6">
        <div className="swiss-panel theme-panel-cap-accent p-6 space-y-4">
          <div className="flex items-start gap-3 pb-3 border-b border-rule">
            <div className="w-9 h-9 rounded-control bg-inverse text-on-inverse flex items-center justify-center shrink-0">
              <UserCheck className="w-4 h-4 text-accent" />
            </div>
            <div>
              <h2 className="font-editorial text-xl font-semibold text-ink leading-tight">
                Shift / Petugas Aktif
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Tersimpan di perangkat ini dan otomatis terisi saat Scan QR
                serta pencatatan Audit Log.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="shift-aktif-select"
              className="block text-xs font-medium text-ink-secondary"
            >
              Petugas Bertugas Saat Ini
            </label>
            <select
              id="shift-aktif-select"
              value={activePetugas}
              onChange={(e) => onChangeActivePetugas(e.target.value)}
              className="w-full h-11 px-3 rounded-control border border-rule bg-surface text-sm font-medium text-ink focus:outline-none focus:border-rule-strong focus:ring-1 focus:ring-rule-strong"
            >
              {pengaturan.daftarPetugas.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="swiss-panel p-6 space-y-4">
          <div className="flex items-start gap-3 pb-3 border-b border-rule">
            <div className="w-9 h-9 rounded-control bg-tint border border-rule text-ink flex items-center justify-center shrink-0">
              <Smartphone className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-editorial text-xl font-semibold text-ink leading-tight">
                Pasang Aplikasi Offline (PWA)
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted leading-relaxed">
                Pasang ke layar utama perangkat agar dapat dibuka cepat tanpa
                sinyal. Transaksi yang dicatat saat offline otomatis masuk
                antrean dan tersinkron saat koneksi kembali.
              </p>
            </div>
          </div>
          <PWAInstallButton variant="panel" />
        </div>

        <div className="swiss-panel p-6 space-y-4">
          <div className="flex items-start justify-between gap-3 pb-4 theme-heading-rule">
            <div className="flex items-start gap-3">
              <SlidersHorizontal className="w-5 h-5 text-ink shrink-0 mt-0.5" />
              <div>
                <h2 className="font-editorial text-2xl font-semibold text-ink leading-tight">
                  Skala Tampilan Halaman
                </h2>
                <p className="mt-1 text-xs text-ink-muted">
                  Atur besar kecil tampilan aplikasi pada perangkat ini (80%–125%).
                </p>
              </div>
            </div>
            <span className="font-mono text-sm font-semibold text-accent tabular-nums shrink-0">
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
                className="w-10 h-10 rounded-control border border-rule bg-surface hover:border-rule-strong hover:bg-tint disabled:opacity-40 text-ink flex items-center justify-center shrink-0 transition-colors"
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
                className="flex-1 h-1.5 bg-rule-light appearance-none cursor-pointer accent-accent"
              />

              <button
                type="button"
                onClick={() => onChangePageScale(pageScale + 5)}
                disabled={pageScale >= 125}
                aria-label="Perbesar skala halaman"
                className="w-10 h-10 rounded-control border border-rule bg-surface hover:border-rule-strong hover:bg-tint disabled:opacity-40 text-ink flex items-center justify-center shrink-0 transition-colors"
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
                    className={`min-h-[36px] px-3 py-1 rounded-control border text-xs font-mono font-medium tabular-nums transition-colors ${
                      isActive
                        ? 'bg-inverse border-rule-strong text-on-inverse'
                        : 'bg-surface border-rule hover:border-rule-strong text-ink-secondary hover:text-ink'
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
                  className="ml-auto min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-control border border-rule bg-surface hover:border-rule-strong text-xs font-medium text-ink transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-accent" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          <div className="p-3.5 bg-canvas border border-rule text-xs text-ink-muted">
            Skala diterapkan otomatis di perangkat ini tanpa memengaruhi hasil
            cetak.
          </div>
        </div>

        {/* Cadangan & Ekspor Data Master (WBP + Nomor Telepon) */}
        <div className="swiss-panel theme-panel-cap p-6 space-y-4">
          <div className="flex items-start gap-3 pb-3 border-b border-rule">
            <div className="w-9 h-9 rounded-control bg-inverse text-on-inverse flex items-center justify-center shrink-0">
              <Database className="w-4 h-4 text-accent" />
            </div>
            <div>
              <h2 className="font-editorial text-xl font-semibold text-ink leading-tight">
                Backup &amp; Ekspor Data Master
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted leading-relaxed">
                Unduh cadangan lengkap seluruh data WBP dan nomor telepon
                tujuan. Hash PIN tidak pernah disertakan dalam file backup.
              </p>
            </div>
          </div>

          <div className="p-3 bg-canvas border border-rule-light font-mono text-xs text-ink-secondary flex items-center justify-between tabular-nums">
            <span>{wbpCount} data WBP</span>
            <span>·</span>
            <span>{phoneCount} nomor telepon</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onBackupCsv}
              disabled={wbpCount === 0}
              className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-control bg-inverse hover:bg-accent disabled:opacity-40 text-on-inverse text-xs font-medium transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Backup CSV (Excel)</span>
            </button>
            <button
              type="button"
              onClick={onBackupJson}
              disabled={wbpCount === 0}
              className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-control border border-rule-strong bg-surface hover:bg-tint disabled:opacity-40 text-ink text-xs font-medium transition-colors"
            >
              <Download className="w-4 h-4" />
              <span>Backup JSON</span>
            </button>
          </div>
        </div>

        <div className="swiss-panel p-6 space-y-4">
          <div className="flex items-start gap-3 pb-3 border-b border-rule">
            <div className="w-9 h-9 rounded-control bg-inverse text-on-inverse flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-editorial text-xl font-semibold text-ink leading-tight">
                Informasi Akses &amp; Database
              </h2>
              <p className="mt-0.5 text-xs text-ink-muted">
                Aplikasi dapat langsung digunakan oleh seluruh petugas tanpa
                perlu masuk menggunakan akun email.
              </p>
            </div>
          </div>

          <dl className="space-y-3 text-xs">
            <div className="pb-2.5 border-b border-rule-light">
              <dt className="text-ink-muted">Mode Akses Aplikasi</dt>
              <dd className="mt-0.5 font-semibold text-ink">
                Akses Terbuka Langsung (Tanpa Login Email)
              </dd>
            </div>
            <div className="pb-2.5 border-b border-rule-light">
              <dt className="text-ink-muted">Proteksi PIN Aksi</dt>
              <dd
                className={`mt-0.5 font-semibold ${
                  isPinActive ? 'text-success' : 'text-ink-muted'
                }`}
              >
                {isPinActive ? 'Aktif (Hash SHA-256)' : 'Belum Diaktifkan'}
              </dd>
            </div>
            <div className="pb-2.5 border-b border-rule-light">
              <dt className="text-ink-muted">Blok Hunian Aktif</dt>
              <dd className="mt-0.5 font-mono font-semibold text-ink">
                {blokList.length} blok ({blokList.join(', ')})
              </dd>
            </div>
            <div className="pb-2.5 border-b border-rule-light">
              <dt className="text-ink-muted">Kode Satker Aktif</dt>
              <dd className="mt-0.5 font-mono font-semibold text-ink">
                {pengaturan.kodeLapas}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted">Penyimpanan &amp; Mode Offline</dt>
              <dd className="mt-0.5 font-semibold text-success">
                Cloud Firestore Real-Time + Antrean Offline PWA
              </dd>
            </div>
          </dl>
        </div>

        <div className="swiss-panel theme-panel-cap-thin-accent p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-control bg-accent-soft text-accent flex items-center justify-center shrink-0">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-editorial text-lg font-semibold text-ink leading-tight">
                Reset Transaksi &amp; Muat 25 Data Dummy WBP
              </h3>
              <p className="mt-1 text-xs text-ink-muted leading-relaxed">
                Menghapus seluruh riwayat transaksi panggilan &amp; antrean
                offline, lalu mengisi ulang{' '}
                <strong className="text-ink">20 WBP Aktif</strong> dan{' '}
                <strong className="text-ink">5 WBP Nonaktif</strong> secara
                merata (4 Aktif &amp; 1 Nonaktif per blok{' '}
                <span className="font-mono text-ink">
                  Anggrek–Edelweiss
                </span>
                ) dengan 0 transaksi awal.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 text-center text-xs">
            <div className="p-2.5 rounded-control border border-rule bg-tint">
              <div className="font-mono font-bold text-ink text-sm">
                {transaksiCount}
              </div>
              <div className="text-[11px] text-ink-muted">Transaksi Kini</div>
            </div>
            <div className="p-2.5 rounded-control border border-rule bg-tint">
              <div className="font-mono font-bold text-success text-sm">20</div>
              <div className="text-[11px] text-ink-muted">Dummy Aktif</div>
            </div>
            <div className="p-2.5 rounded-control border border-rule bg-tint">
              <div className="font-mono font-bold text-ink-secondary text-sm">
                5
              </div>
              <div className="text-[11px] text-ink-muted">Dummy Nonaktif</div>
            </div>
          </div>

          {!hasAnyData && (
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding || resettingDummy}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-control bg-inverse hover:bg-accent disabled:opacity-60 text-on-inverse text-xs sm:text-sm font-medium transition-colors"
            >
              <Database className="w-4 h-4" />
              <span>
                {seeding
                  ? 'Mengisi 25 Data Dummy ke Firestore...'
                  : 'Isi 25 Data Dummy (20 Aktif, 5 Nonaktif)'}
              </span>
            </button>
          )}

          {onResetAndSeedDummy && !confirmResetOpen && (
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              disabled={seeding || resettingDummy}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-control border border-danger-border bg-danger-soft hover:bg-danger hover:text-on-accent disabled:opacity-60 text-danger-text text-xs sm:text-sm font-semibold transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              <span>Hapus Transaksi &amp; Muat 25 Dummy</span>
            </button>
          )}

          {onResetAndSeedDummy && confirmResetOpen && (
            <div className="p-3.5 rounded-control border border-danger-border bg-danger-soft space-y-3">
              <div className="flex items-start gap-2 text-xs text-ink">
                <AlertTriangle className="w-4 h-4 text-danger-text shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Konfirmasi: <strong>{transaksiCount} transaksi</strong> di
                  Firestore akan dihapus permanen dan daftar blok akan diatur ke{' '}
                  <span className="font-mono">Anggrek–Edelweiss</span> bersama
                  25 data dummy (WBP-001 s/d WBP-025).
                  {actionPinEnabled
                    ? ' Anda akan diminta memasukkan PIN Aksi.'
                    : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleConfirmResetDummy}
                  disabled={resettingDummy}
                  className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-control bg-danger hover:bg-danger-hover disabled:opacity-60 text-on-accent text-xs font-semibold transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {resettingDummy
                      ? 'Menghapus & Memuat Ulang...'
                      : 'Ya, Hapus & Muat Ulang'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  disabled={resettingDummy}
                  className="min-h-[40px] px-4 py-2 rounded-control border border-rule-strong bg-surface hover:bg-tint text-ink text-xs font-medium transition-colors"
                >
                  Batal
                </button>
              </div>
            </div>
          )}

          <p className="text-[11px] text-ink-muted leading-relaxed pt-2 border-t border-rule-light">
            Catatan keamanan: Aturan database mengunci penghapusan koleksi{' '}
            <span className="font-mono text-ink">wbp</span>,{' '}
            <span className="font-mono text-ink">nomor_telepon</span>, dan{' '}
            <span className="font-mono text-ink">audit_logs</span> agar riwayat
            tetap aman. Data lama di luar{' '}
            <span className="font-mono text-ink">WBP-001</span>–
            <span className="font-mono text-ink">WBP-025</span> dapat dihapus
            langsung melalui{' '}
            <a
              href="https://console.firebase.google.com/project/gen-lang-client-0157100841/firestore/databases/ai-studio-wartelsusdigital-6fd5dd84-3cbf-4999-a8c6-10329a191160/data"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-accent underline underline-offset-2 hover:opacity-80"
            >
              <span>Firebase Console</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            .
          </p>
        </div>
      </section>
      </div>
    </div>
  );
}
