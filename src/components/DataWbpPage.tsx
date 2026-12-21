import React, { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Search,
  Plus,
  Pencil,
  Phone,
  X,
  ArrowLeft,
  UserCheck,
  UserX,
  Eye,
  Printer,
  AlertTriangle,
  Check,
  Lock,
  Upload,
  Download,
} from 'lucide-react';
import { formatTanggalID } from '../data/mockData';
import {
  generateUniqueWbpId,
  InitialPhoneInput,
  normalizePhoneNumber,
} from '../services/firestoreService';
import {
  HUBUNGAN_OPTIONS,
  NomorTeleponRecord,
  TransaksiWartelsus,
  WbpRecord,
} from '../types';
import { ImportWbpModal } from './ImportWbpModal';

interface DataWbpPageProps {
  wbpList: WbpRecord[];
  nomorTeleponList: NomorTeleponRecord[];
  transaksiList: TransaksiWartelsus[];
  blokList: string[];
  activePetugas: string;
  actionPinEnabled: boolean;
  onImportSuccess: (message: string) => void;
  onBackupCsv: () => void;
  onBackupJson: () => void;
  onAddWbp: (
    payload: Omit<WbpRecord, 'id' | 'createdByUid'>,
    initialPhones: InitialPhoneInput[],
    wbpId: string
  ) => Promise<void>;
  onUpdateWbp: (record: WbpRecord) => Promise<void>;
  onToggleWbpStatus: (
    record: WbpRecord,
    nextStatus: 'Aktif' | 'Nonaktif'
  ) => Promise<boolean>;
  onAddNomorTelepon: (
    payload: Omit<NomorTeleponRecord, 'id' | 'createdByUid'>
  ) => Promise<string | void>;
  onUpdateNomorTelepon: (record: NomorTeleponRecord) => Promise<void>;
  onToggleNomorTelepon: (record: NomorTeleponRecord) => Promise<void>;
  onOpenKartu: (wbpId: string) => void;
  externalCreateTrigger: number;
}

const LAINNYA_VALUE = 'Lainnya';

interface InitialPhoneRowState {
  nomorTelepon: string;
  namaPenerima: string;
  hubunganSelect: string;
  hubunganCustom: string;
}

function isPresetHubungan(val: string): boolean {
  return (HUBUNGAN_OPTIONS as readonly string[]).includes(val);
}

function isValidPhoneFormat(raw: string): boolean {
  const norm = normalizePhoneNumber(raw);
  const digitsOnly = norm.replace(/\D/g, '');
  return digitsOnly.length >= 6 && digitsOnly.length <= 20;
}

export function DataWbpPage({
  wbpList,
  nomorTeleponList,
  transaksiList,
  blokList,
  activePetugas,
  actionPinEnabled,
  onImportSuccess,
  onBackupCsv,
  onBackupJson,
  onAddWbp,
  onUpdateWbp,
  onToggleWbpStatus,
  onAddNomorTelepon,
  onUpdateNomorTelepon,
  onToggleNomorTelepon,
  onOpenKartu,
  externalCreateTrigger,
}: DataWbpPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterBlok, setFilterBlok] = useState<string>('Semua');
  const [filterStatus, setFilterStatus] = useState<
    'Semua' | 'Aktif' | 'Nonaktif'
  >('Semua');
  const [importOpen, setImportOpen] = useState(false);

  const effectiveBlokList = useMemo(
    () =>
      Array.from(
        new Set([...blokList, ...wbpList.map((w) => w.blok)])
      ).filter(Boolean),
    [blokList, wbpList]
  );

  // Detail Page State
  const [detailWbpId, setDetailWbpId] = useState<string | null>(null);

  // Add / Edit WBP Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingWbp, setEditingWbp] = useState<WbpRecord | null>(null);
  const [generatedWbpId, setGeneratedWbpId] = useState('');
  const [savingWbp, setSavingWbp] = useState(false);
  const [wbpFormError, setWbpFormError] = useState<string | null>(null);

  // Deactivate confirmation modal
  const [confirmStatusWbp, setConfirmStatusWbp] = useState<WbpRecord | null>(
    null
  );
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [statusModalError, setStatusModalError] = useState<string | null>(null);

  // WBP Form states
  const [noRegistrasi, setNoRegistrasi] = useState('');
  const [nama, setNama] = useState('');
  const [blok, setBlok] = useState<string>(blokList[0] || 'A');
  const [kamar, setKamar] = useState('');
  const [status, setStatus] = useState<'Aktif' | 'Nonaktif'>('Aktif');
  const [initialPhones, setInitialPhones] = useState<InitialPhoneRowState[]>([
    {
      nomorTelepon: '',
      namaPenerima: '',
      hubunganSelect: 'Ibu',
      hubunganCustom: '',
    },
  ]);

  // Phone form states inside Detail Page
  const [isPhoneFormOpen, setIsPhoneFormOpen] = useState(false);
  const [newPhoneNumber, setNewPhoneNumber] = useState('');
  const [newPhoneOwner, setNewPhoneOwner] = useState('');
  const [phoneRelationSelect, setPhoneRelationSelect] = useState<string>('Ibu');
  const [phoneRelationCustom, setPhoneRelationCustom] = useState('');
  const [newPhoneActive, setNewPhoneActive] = useState(true);
  const [editingPhone, setEditingPhone] = useState<NomorTeleponRecord | null>(
    null
  );
  const [savingPhone, setSavingPhone] = useState(false);
  const [phoneFormError, setPhoneFormError] = useState<string | null>(null);

  React.useEffect(() => {
    if (externalCreateTrigger > 0) {
      openAddModal();
    }
  }, [externalCreateTrigger]);

  const openAddModal = () => {
    setEditingWbp(null);
    setGeneratedWbpId(generateUniqueWbpId());
    setNoRegistrasi('');
    setNama('');
    setBlok(blokList[0] || 'A');
    setKamar('');
    setStatus('Aktif');
    setWbpFormError(null);
    setInitialPhones([
      {
        nomorTelepon: '',
        namaPenerima: '',
        hubunganSelect: 'Ibu',
        hubunganCustom: '',
      },
    ]);
    setIsModalOpen(true);
  };

  const openEditModal = (record: WbpRecord) => {
    setEditingWbp(record);
    setGeneratedWbpId(record.id);
    setNoRegistrasi(record.noRegistrasi === record.id ? '' : record.noRegistrasi);
    setNama(record.nama);
    setBlok(record.blok);
    setKamar(record.kamar === '-' ? '' : record.kamar);
    setStatus(record.status);
    setWbpFormError(null);
    setIsModalOpen(true);
  };

  const handleAddPhoneRow = () => {
    if (initialPhones.length >= 10) return;
    setInitialPhones((prev) => [
      ...prev,
      {
        nomorTelepon: '',
        namaPenerima: '',
        hubunganSelect: 'Ibu',
        hubunganCustom: '',
      },
    ]);
  };

  const handleRemovePhoneRow = (index: number) => {
    setInitialPhones((prev) => prev.filter((_, i) => i !== index));
  };

  const handlePhoneRowChange = (
    index: number,
    field: keyof InitialPhoneRowState,
    value: string
  ) => {
    setWbpFormError(null);
    setInitialPhones((prev) =>
      prev.map((row, idx) =>
        idx === index ? { ...row, [field]: value } : row
      )
    );
  };

  const handleSaveWbp = async (e: React.FormEvent) => {
    e.preventDefault();
    setWbpFormError(null);

    if (nama.trim().length < 2) {
      setWbpFormError('Nama lengkap WBP minimal 2 karakter.');
      return;
    }

    const resolvedInitialPhones: InitialPhoneInput[] = [];
    if (!editingWbp) {
      const seenNorms = new Set<string>();
      for (let i = 0; i < initialPhones.length; i++) {
        const row = initialPhones[i];
        const hasAnyInput =
          row.nomorTelepon.trim() !== '' || row.namaPenerima.trim() !== '';
        if (!hasAnyInput) continue;

        if (!isValidPhoneFormat(row.nomorTelepon)) {
          setWbpFormError(
            `Nomor #${i + 1}: Nomor telepon tidak boleh kosong dan minimal 6 digit angka.`
          );
          return;
        }
        if (row.namaPenerima.trim().length < 2) {
          setWbpFormError(
            `Nomor #${i + 1}: Nama pemilik nomor tidak boleh kosong.`
          );
          return;
        }

        const resolvedHubungan =
          row.hubunganSelect === LAINNYA_VALUE
            ? row.hubunganCustom.trim()
            : row.hubunganSelect;

        if (resolvedHubungan.length < 2) {
          setWbpFormError(
            `Nomor #${i + 1}: Harap isi hubungan keluarga pada kolom Lainnya.`
          );
          return;
        }

        const norm = normalizePhoneNumber(row.nomorTelepon);
        if (seenNorms.has(norm)) {
          setWbpFormError(
            `Nomor #${i + 1}: Terdapat duplikasi nomor telepon (${row.nomorTelepon}).`
          );
          return;
        }
        seenNorms.add(norm);

        resolvedInitialPhones.push({
          nomorTelepon: row.nomorTelepon.trim(),
          namaPenerima: row.namaPenerima.trim(),
          hubungan: resolvedHubungan,
        });
      }
    }

    setSavingWbp(true);
    try {
      if (editingWbp) {
        await onUpdateWbp({
          ...editingWbp,
          noRegistrasi: noRegistrasi.trim() || editingWbp.id,
          nama: nama.trim(),
          blok,
          kamar: kamar.trim() || '-',
          status,
        });
      } else {
        const firstValid = resolvedInitialPhones[0];
        await onAddWbp(
          {
            noRegistrasi: noRegistrasi.trim() || generatedWbpId,
            nama: nama.trim(),
            blok,
            kamar: kamar.trim() || '-',
            teleponTujuan: firstValid?.nomorTelepon ?? '',
            namaPenerima: firstValid?.namaPenerima ?? '',
            hubungan: firstValid?.hubungan ?? 'Ibu',
            status,
          },
          resolvedInitialPhones,
          generatedWbpId
        );
      }
      setIsModalOpen(false);
    } catch (err) {
      setWbpFormError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan data WBP ke Firestore.'
      );
    } finally {
      setSavingWbp(false);
    }
  };

  const handleConfirmToggleStatus = async () => {
    if (!confirmStatusWbp) return;
    const nextStatus =
      confirmStatusWbp.status === 'Aktif' ? 'Nonaktif' : 'Aktif';
    setStatusModalError(null);
    setTogglingStatus(true);
    try {
      await onToggleWbpStatus(confirmStatusWbp, nextStatus);
      setConfirmStatusWbp(null);
    } catch (err) {
      setStatusModalError(
        err instanceof Error
          ? err.message
          : 'Gagal memperbarui status WBP di Firestore.'
      );
    } finally {
      setTogglingStatus(false);
    }
  };

  const phonesByWbp = useMemo(() => {
    const grouped: Record<string, NomorTeleponRecord[]> = {};
    for (const n of nomorTeleponList) {
      if (!grouped[n.wbpId]) grouped[n.wbpId] = [];
      grouped[n.wbpId].push(n);
    }
    return grouped;
  }, [nomorTeleponList]);

  const filteredWbp = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return wbpList.filter((w) => {
      const matchBlok = filterBlok === 'Semua' || w.blok === filterBlok;
      const matchStatus = filterStatus === 'Semua' || w.status === filterStatus;
      const wbpPhones = phonesByWbp[w.id] || [];
      const matchPhoneList = wbpPhones.some(
        (p) =>
          p.nomorTelepon.toLowerCase().includes(q) ||
          p.namaPenerima.toLowerCase().includes(q)
      );
      const matchSearch =
        !q ||
        w.id.toLowerCase().includes(q) ||
        w.nama.toLowerCase().includes(q) ||
        w.noRegistrasi.toLowerCase().includes(q) ||
        w.teleponTujuan.toLowerCase().includes(q) ||
        w.namaPenerima.toLowerCase().includes(q) ||
        matchPhoneList;
      return matchBlok && matchStatus && matchSearch;
    });
  }, [wbpList, phonesByWbp, searchQuery, filterBlok, filterStatus]);

  const detailWbp = useMemo(
    () =>
      detailWbpId ? wbpList.find((w) => w.id === detailWbpId) ?? null : null,
    [wbpList, detailWbpId]
  );

  const detailPhones = useMemo(() => {
    if (!detailWbp) return [];
    return nomorTeleponList.filter((n) => n.wbpId === detailWbp.id);
  }, [nomorTeleponList, detailWbp]);

  const detailTransaksi = useMemo(() => {
    if (!detailWbp) return [];
    return transaksiList.filter((t) => t.wbpId === detailWbp.id);
  }, [transaksiList, detailWbp]);

  const openAddPhoneForm = () => {
    setEditingPhone(null);
    setNewPhoneNumber('');
    setNewPhoneOwner('');
    setPhoneRelationSelect('Ibu');
    setPhoneRelationCustom('');
    setNewPhoneActive(true);
    setPhoneFormError(null);
    setIsPhoneFormOpen(true);
  };

  const startEditPhone = (num: NomorTeleponRecord) => {
    setEditingPhone(num);
    setNewPhoneNumber(num.nomorTelepon);
    setNewPhoneOwner(num.namaPenerima);
    if (isPresetHubungan(num.hubungan)) {
      setPhoneRelationSelect(num.hubungan);
      setPhoneRelationCustom('');
    } else {
      setPhoneRelationSelect(LAINNYA_VALUE);
      setPhoneRelationCustom(num.hubungan);
    }
    setNewPhoneActive(num.aktif);
    setPhoneFormError(null);
    setIsPhoneFormOpen(true);
  };

  const closePhoneForm = () => {
    setIsPhoneFormOpen(false);
    setEditingPhone(null);
    setNewPhoneNumber('');
    setNewPhoneOwner('');
    setPhoneRelationSelect('Ibu');
    setPhoneRelationCustom('');
    setNewPhoneActive(true);
    setPhoneFormError(null);
  };

  const handleSaveDetailPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailWbp) return;
    setPhoneFormError(null);

    const trimmedPhone = newPhoneNumber.trim();
    const trimmedOwner = newPhoneOwner.trim();
    const resolvedHubungan =
      phoneRelationSelect === LAINNYA_VALUE
        ? phoneRelationCustom.trim()
        : phoneRelationSelect;

    // Validasi nomor kosong & format
    if (!trimmedPhone) {
      setPhoneFormError('Nomor telepon tidak boleh kosong.');
      return;
    }
    if (!isValidPhoneFormat(trimmedPhone)) {
      setPhoneFormError(
        'Format nomor telepon tidak valid. Masukkan minimal 6 digit angka.'
      );
      return;
    }
    if (trimmedOwner.length < 2) {
      setPhoneFormError(
        'Nama pemilik nomor wajib diisi (minimal 2 karakter).'
      );
      return;
    }
    if (phoneRelationSelect === LAINNYA_VALUE && resolvedHubungan.length < 2) {
      setPhoneFormError(
        'Harap isi keterangan hubungan keluarga secara manual untuk pilihan Lainnya.'
      );
      return;
    }

    // Validasi duplikasi nomor untuk WBP yang sama
    const incomingNorm = normalizePhoneNumber(trimmedPhone);
    const duplicate = detailPhones.find(
      (existing) =>
        existing.id !== editingPhone?.id &&
        normalizePhoneNumber(existing.nomorTelepon) === incomingNorm
    );
    if (duplicate) {
      setPhoneFormError(
        `Nomor telepon ${trimmedPhone} sudah terdaftar untuk WBP ${detailWbp.nama} (${duplicate.namaPenerima} · ${duplicate.hubungan}).`
      );
      return;
    }

    setSavingPhone(true);
    try {
      if (editingPhone) {
        await onUpdateNomorTelepon({
          ...editingPhone,
          nomorTelepon: trimmedPhone,
          namaPenerima: trimmedOwner,
          hubungan: resolvedHubungan,
          aktif: newPhoneActive,
        });
      } else {
        await onAddNomorTelepon({
          wbpId: detailWbp.id,
          noRegistrasiWbp: detailWbp.noRegistrasi || detailWbp.id,
          namaWbp: detailWbp.nama,
          nomorTelepon: trimmedPhone,
          namaPenerima: trimmedOwner,
          hubungan: resolvedHubungan,
          aktif: newPhoneActive,
        });
      }
      closePhoneForm();
    } catch (err) {
      setPhoneFormError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan nomor telepon ke Firestore.'
      );
    } finally {
      setSavingPhone(false);
    }
  };

  const handleTogglePhone = async (num: NomorTeleponRecord) => {
    try {
      await onToggleNomorTelepon(num);
    } catch {
      // Ditangani oleh banner error global di App
    }
  };

  return (
    <div className="space-y-6">
      {/* DETAIL PAGE VIEW */}
      {detailWbp ? (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setDetailWbpId(null);
                closePhoneForm();
              }}
              className="min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] text-sm font-medium text-[#111111] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke Daftar WBP</span>
            </button>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => openEditModal(detailWbp)}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] text-xs sm:text-sm font-medium text-[#111111] transition-colors"
              >
                <Pencil className="w-4 h-4" />
                <span>Edit Identitas</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setStatusModalError(null);
                  setConfirmStatusWbp(detailWbp);
                }}
                className={`min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] text-xs sm:text-sm font-medium transition-colors ${
                  detailWbp.status === 'Aktif'
                    ? 'border border-[#EAB8B8] bg-[#FDF2F2] hover:bg-[#C92A2A] hover:text-white text-[#8F1D1D]'
                    : 'bg-[#111111] hover:bg-[#165B38] text-white'
                }`}
              >
                {detailWbp.status === 'Aktif' ? (
                  <>
                    <UserX className="w-4 h-4" />
                    <span>Nonaktifkan WBP</span>
                  </>
                ) : (
                  <>
                    <UserCheck className="w-4 h-4" />
                    <span>Aktifkan Kembali</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Identity + QR Code Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <section className="lg:col-span-7 swiss-panel p-6 flex flex-col justify-between">
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b-2 border-[#111111]">
                  <div>
                    <div className="font-mono text-xs font-semibold text-[#C92A2A] tabular-nums">
                      {detailWbp.id}
                    </div>
                    <h2 className="mt-1 font-editorial text-3xl font-semibold text-[#111111] leading-tight">
                      {detailWbp.nama}
                    </h2>
                    <p className="mt-1 text-xs text-[#5C5C5C] font-mono tabular-nums">
                      No. Register: {detailWbp.noRegistrasi || detailWbp.id}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      detailWbp.status === 'Aktif'
                        ? 'text-[#165B38]'
                        : 'text-[#A61E1E]'
                    }`}
                  >
                    Status: {detailWbp.status}
                  </span>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="pb-3 border-b border-[#E8E8E4]">
                    <dt className="text-xs text-[#5C5C5C]">Blok Hunian</dt>
                    <dd className="mt-1 font-semibold text-[#111111]">
                      Blok {detailWbp.blok}
                    </dd>
                  </div>
                  <div className="pb-3 border-b border-[#E8E8E4]">
                    <dt className="text-xs text-[#5C5C5C]">Kamar</dt>
                    <dd className="mt-1 font-mono font-semibold text-[#111111] tabular-nums">
                      {detailWbp.kamar || '-'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5C5C5C]">
                      Jumlah Nomor Terdaftar
                    </dt>
                    <dd className="mt-1 font-semibold text-[#111111] tabular-nums">
                      {detailPhones.length} nomor (
                      {detailPhones.filter((p) => p.aktif).length} aktif)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#5C5C5C]">
                      Total Riwayat Pencatatan
                    </dt>
                    <dd className="mt-1 font-semibold text-[#111111] tabular-nums">
                      {detailTransaksi.length} transaksi historis
                    </dd>
                  </div>
                </dl>
              </div>

              {detailWbp.status === 'Nonaktif' && (
                <div className="mt-5 p-3.5 bg-[#FAF5EB] border border-[#E5D0A8] text-xs text-[#8A5308] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    WBP ini berstatus <strong>Nonaktif</strong>. Pencatatan baru
                    dihentikan, namun seluruh {detailTransaksi.length} transaksi
                    historis tetap tersimpan permanen.
                  </span>
                </div>
              )}
            </section>

            {/* QR Code Resmi Card */}
            <section className="lg:col-span-5 swiss-panel p-6 flex flex-col items-center justify-between text-center">
              <div className="w-full flex items-center justify-between pb-3 border-b-2 border-[#111111]">
                <span className="font-editorial text-xl font-semibold text-[#111111]">
                  QR Code Identitas
                </span>
                <button
                  type="button"
                  onClick={() => onOpenKartu(detailWbp.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] hover:text-[#C92A2A] underline underline-offset-2"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Cetak Kartu</span>
                </button>
              </div>

              <div className="my-5 p-4 bg-white border border-[#111111]">
                <QRCodeSVG
                  value={detailWbp.id}
                  size={156}
                  level="M"
                  fgColor="#111111"
                  bgColor="#FFFFFF"
                />
              </div>

              <div className="w-full pt-3 border-t border-[#E8E8E4] space-y-0.5">
                <div className="text-xs text-[#111111] font-mono font-semibold tabular-nums">
                  {detailWbp.id}
                </div>
                <div className="text-[11px] text-[#5C5C5C]">
                  QR permanen hanya memuat ID unik WBP (tanpa data pribadi)
                </div>
              </div>
            </section>
          </div>

          {/* Pengelolaan Nomor Telepon WBP */}
          <section className="swiss-panel overflow-hidden">
            <div className="px-6 py-4 border-b-2 border-[#111111] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-editorial text-2xl font-semibold text-[#111111] leading-tight">
                  Pengelolaan Nomor Telepon WBP
                </h3>
                <p className="mt-0.5 text-xs text-[#5C5C5C]">
                  Kelola daftar nomor telepon, pemilik/hubungan keluarga, dan
                  status aktif tanpa menghapus histori transaksi.
                </p>
              </div>

              {!isPhoneFormOpen && (
                <button
                  type="button"
                  onClick={openAddPhoneForm}
                  className="min-h-[42px] inline-flex items-center gap-2 px-5 py-2 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Nomor</span>
                </button>
              )}
            </div>

            <div className="p-6 space-y-5">
              {/* Tambah / Edit Phone Form */}
              {isPhoneFormOpen && (
                <form
                  onSubmit={handleSaveDetailPhone}
                  noValidate
                  className="p-5 bg-[#FAFAF8] border border-[#D4D4CF] space-y-4"
                >
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E8E8E4]">
                    <h4 className="text-sm font-semibold text-[#111111]">
                      {editingPhone
                        ? `Edit Nomor Telepon (${editingPhone.nomorTelepon})`
                        : 'Tambah Nomor Telepon Baru'}
                    </h4>
                    <button
                      type="button"
                      onClick={closePhoneForm}
                      aria-label="Tutup form nomor telepon"
                      className="p-1.5 rounded-[2px] text-[#5C5C5C] hover:text-[#111111] hover:bg-[#E8E8E4]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {phoneFormError && (
                    <div
                      role="alert"
                      className="p-3 bg-[#FDF2F2] border border-[#EAB8B8] text-xs text-[#8F1D1D] flex items-start gap-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#C92A2A]" />
                      <span>{phoneFormError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <div>
                      <label
                        htmlFor="detail-phone-number"
                        className="block text-xs font-medium text-[#404040] mb-1.5"
                      >
                        Nomor Telepon
                      </label>
                      <input
                        id="detail-phone-number"
                        type="tel"
                        maxLength={25}
                        value={newPhoneNumber}
                        onChange={(e) => {
                          setNewPhoneNumber(e.target.value);
                          if (phoneFormError) setPhoneFormError(null);
                        }}
                        placeholder="0812-3456-7890"
                        className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm font-mono tabular-nums text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="detail-phone-owner"
                        className="block text-xs font-medium text-[#404040] mb-1.5"
                      >
                        Nama Pemilik Nomor
                      </label>
                      <input
                        id="detail-phone-owner"
                        type="text"
                        maxLength={100}
                        value={newPhoneOwner}
                        onChange={(e) => {
                          setNewPhoneOwner(e.target.value);
                          if (phoneFormError) setPhoneFormError(null);
                        }}
                        placeholder="Nama pemilik nomor"
                        className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="detail-phone-relation"
                        className="block text-xs font-medium text-[#404040] mb-1.5"
                      >
                        Hubungan Keluarga
                      </label>
                      <select
                        id="detail-phone-relation"
                        value={phoneRelationSelect}
                        onChange={(e) => {
                          setPhoneRelationSelect(e.target.value);
                          if (phoneFormError) setPhoneFormError(null);
                        }}
                        className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                      >
                        {HUBUNGAN_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                        <option value={LAINNYA_VALUE}>Lainnya</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="detail-phone-status"
                        className="block text-xs font-medium text-[#404040] mb-1.5"
                      >
                        Status Nomor
                      </label>
                      <select
                        id="detail-phone-status"
                        value={newPhoneActive ? 'Aktif' : 'Nonaktif'}
                        onChange={(e) =>
                          setNewPhoneActive(e.target.value === 'Aktif')
                        }
                        className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                      >
                        <option value="Aktif">Aktif</option>
                        <option value="Nonaktif">Nonaktif</option>
                      </select>
                    </div>
                  </div>

                  {phoneRelationSelect === LAINNYA_VALUE && (
                    <div className="max-w-md">
                      <label
                        htmlFor="detail-phone-relation-custom"
                        className="block text-xs font-medium text-[#404040] mb-1.5"
                      >
                        Keterangan Hubungan (Lainnya)
                      </label>
                      <input
                        id="detail-phone-relation-custom"
                        type="text"
                        maxLength={40}
                        value={phoneRelationCustom}
                        onChange={(e) => {
                          setPhoneRelationCustom(e.target.value);
                          if (phoneFormError) setPhoneFormError(null);
                        }}
                        placeholder="Masukkan hubungan secara manual (mis. Kuasa Hukum, Paman)"
                        className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                      />
                    </div>
                  )}

                  <div className="pt-1 flex flex-wrap items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={closePhoneForm}
                      className="min-h-[42px] px-4 py-2 rounded-[2px] border border-[#D4D4CF] bg-white text-xs sm:text-sm font-medium text-[#111111] hover:border-[#111111] hover:bg-[#F3F2EE]"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={savingPhone}
                      className="min-h-[42px] inline-flex items-center gap-1.5 px-5 py-2 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] disabled:bg-[#EBEAE6] disabled:text-[#999994] text-white text-xs sm:text-sm font-medium transition-colors"
                    >
                      <Check className="w-4 h-4" />
                      <span>{savingPhone ? 'Menyimpan...' : 'Simpan'}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Saved Phone Numbers Table & Mobile List */}
              {detailPhones.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-[#5C5C5C] border border-dashed border-[#D4D4CF]">
                  Belum ada nomor telepon tersimpan untuk WBP ini. Klik tombol{' '}
                  <strong>Tambah Nomor</strong> di atas untuk menambahkan.
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden sm:block overflow-x-auto border border-[#D4D4CF]">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F3F2EE] border-b border-[#D4D4CF] text-xs font-semibold text-[#111111]">
                          <th className="py-3 px-4 whitespace-nowrap">
                            Nomor Telepon
                          </th>
                          <th className="py-3 px-4 whitespace-nowrap">
                            Pemilik Nomor
                          </th>
                          <th className="py-3 px-4 whitespace-nowrap">
                            Hubungan Keluarga
                          </th>
                          <th className="py-3 px-4 whitespace-nowrap">
                            Status
                          </th>
                          <th className="py-3 px-4 text-right whitespace-nowrap">
                            Aksi
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8E8E4] text-sm">
                        {detailPhones.map((num) => (
                          <tr
                            key={num.id}
                            className={`hover:bg-[#F3F2EE]/60 ${
                              !num.aktif ? 'opacity-70' : ''
                            }`}
                          >
                            <td className="py-3 px-4 font-mono font-semibold text-[#111111] tabular-nums whitespace-nowrap">
                              {num.nomorTelepon}
                            </td>
                            <td className="py-3 px-4 font-medium text-[#111111]">
                              {num.namaPenerima}
                            </td>
                            <td className="py-3 px-4 text-[#404040] whitespace-nowrap">
                              {num.hubungan}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <span
                                className={`text-xs font-semibold ${
                                  num.aktif
                                    ? 'text-[#165B38]'
                                    : 'text-[#A61E1E]'
                                }`}
                              >
                                {num.aktif ? 'Aktif' : 'Nonaktif'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => startEditPhone(num)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] text-xs font-medium text-[#111111]"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleTogglePhone(num)}
                                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-[2px] border text-xs font-medium transition-colors ${
                                    num.aktif
                                      ? 'border-[#EAB8B8] bg-[#FDF2F2] hover:bg-[#C92A2A] hover:text-white text-[#8F1D1D]'
                                      : 'border-[#BBD6C6] bg-[#EEF5F1] hover:bg-[#165B38] hover:text-white text-[#165B38]'
                                  }`}
                                >
                                  {num.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Phone List */}
                  <div className="sm:hidden divide-y divide-[#E8E8E4] border border-[#D4D4CF]">
                    {detailPhones.map((num) => (
                      <div key={num.id} className="p-4 space-y-2.5 bg-white">
                        <div className="flex items-start justify-between gap-2">
                          <div className="font-mono text-sm font-semibold text-[#111111] tabular-nums">
                            {num.nomorTelepon}
                          </div>
                          <span
                            className={`text-xs font-semibold ${
                              num.aktif ? 'text-[#165B38]' : 'text-[#A61E1E]'
                            }`}
                          >
                            {num.aktif ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </div>
                        <div className="text-xs text-[#404040]">
                          {num.namaPenerima} · {num.hubungan}
                        </div>
                        <div className="pt-1 grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => startEditPhone(num)}
                            className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-[2px] border border-[#D4D4CF] text-xs font-medium text-[#111111]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleTogglePhone(num)}
                            className={`min-h-[40px] inline-flex items-center justify-center px-3 py-1.5 rounded-[2px] border text-xs font-medium ${
                              num.aktif
                                ? 'border-[#EAB8B8] bg-[#FDF2F2] text-[#8F1D1D]'
                                : 'border-[#BBD6C6] bg-[#EEF5F1] text-[#165B38]'
                            }`}
                          >
                            {num.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </section>

          {/* Riwayat Transaksi Historis WBP */}
          <section className="swiss-panel overflow-hidden">
            <div className="px-6 py-4 border-b-2 border-[#111111] flex items-center justify-between gap-2">
              <div>
                <h3 className="font-editorial text-2xl font-semibold text-[#111111] leading-tight">
                  Riwayat Transaksi Historis WBP
                </h3>
                <p className="mt-0.5 text-xs text-[#5C5C5C]">
                  Seluruh catatan penggunaan tetap terjaga meskipun status WBP
                  atau nomor telepon dinonaktifkan.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-[#111111] tabular-nums">
                {detailTransaksi.length} catatan
              </span>
            </div>

            {detailTransaksi.length === 0 ? (
              <div className="px-6 py-8 text-center text-xs text-[#5C5C5C]">
                Belum ada riwayat penggunaan wartelsus untuk WBP ini.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F3F2EE] border-b border-[#D4D4CF] text-xs font-semibold text-[#111111]">
                      <th className="py-3 px-6 whitespace-nowrap">
                        Kode Catatan
                      </th>
                      <th className="py-3 px-4 whitespace-nowrap">Tanggal</th>
                      <th className="py-3 px-4 whitespace-nowrap">
                        Nomor Tujuan
                      </th>
                      <th className="py-3 px-4 whitespace-nowrap">
                        Pemilik Nomor
                      </th>
                      <th className="py-3 px-4 whitespace-nowrap">Petugas</th>
                      <th className="py-3 px-6 whitespace-nowrap">
                        Keterangan
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E8E4] text-sm">
                    {detailTransaksi.map((trx) => (
                      <tr key={trx.id} className="hover:bg-[#F3F2EE]/60">
                        <td className="py-3 px-6 font-mono text-xs font-medium text-[#111111] tabular-nums whitespace-nowrap">
                          {trx.id}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-[#5C5C5C] tabular-nums whitespace-nowrap">
                          {formatTanggalID(trx.tanggal)}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-[#111111] tabular-nums whitespace-nowrap">
                          {trx.nomorTujuan}
                        </td>
                        <td className="py-3 px-4 text-[#111111] whitespace-nowrap">
                          {trx.namaPenerima} ({trx.hubungan})
                        </td>
                        <td className="py-3 px-4 text-xs text-[#5C5C5C] whitespace-nowrap">
                          {trx.petugas}
                        </td>
                        <td className="py-3 px-6 text-xs text-[#5C5C5C]">
                          {trx.keterangan}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : (
        /* LIST VIEW */
        <>
          <section className="swiss-panel p-5 sm:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#5C5C5C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari ID WBP, nama lengkap, nomor telepon, atau pemilik..."
                  aria-label="Cari data WBP"
                  className="w-full h-11 pl-10 pr-4 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] placeholder:text-[#737373] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Filter status WBP"
                  value={filterStatus}
                  onChange={(e) =>
                    setFilterStatus(
                      e.target.value as 'Semua' | 'Aktif' | 'Nonaktif'
                    )
                  }
                  className="h-11 px-3.5 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                >
                  <option value="Semua">Semua Status</option>
                  <option value="Aktif">Status: Aktif</option>
                  <option value="Nonaktif">Status: Nonaktif</option>
                </select>

                <button
                  type="button"
                  onClick={onBackupCsv}
                  disabled={wbpList.length === 0}
                  title="Unduh cadangan lengkap WBP & Nomor Telepon (Excel/CSV)"
                  className="h-11 inline-flex items-center gap-1.5 px-3.5 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] disabled:opacity-40 text-[#111111] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>Backup CSV</span>
                </button>

                <button
                  type="button"
                  onClick={onBackupJson}
                  disabled={wbpList.length === 0}
                  title="Unduh cadangan lengkap WBP & Nomor Telepon (JSON)"
                  className="h-11 inline-flex items-center gap-1.5 px-3.5 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] hover:bg-[#F3F2EE] disabled:opacity-40 text-[#111111] text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-4 h-4" />
                  <span>JSON</span>
                </button>

                <button
                  type="button"
                  onClick={() => setImportOpen(true)}
                  className="h-11 inline-flex items-center gap-2 px-4 rounded-[2px] border border-[#111111] bg-white hover:bg-[#F3F2EE] text-[#111111] text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  <Upload className="w-4 h-4" />
                  <span>Import CSV</span>
                </button>

                <button
                  type="button"
                  onClick={openAddModal}
                  className="h-11 inline-flex items-center gap-2 px-5 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah WBP</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#E8E8E4]">
              <div
                role="group"
                aria-label="Filter blok hunian"
                className="inline-flex flex-wrap items-center gap-0.5 p-0.5 bg-[#F3F2EE] border border-[#D4D4CF] rounded-[2px]"
              >
                <button
                  type="button"
                  onClick={() => setFilterBlok('Semua')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-[2px] transition-colors whitespace-nowrap ${
                    filterBlok === 'Semua'
                      ? 'bg-[#111111] text-white'
                      : 'text-[#404040] hover:text-[#111111]'
                  }`}
                >
                  Semua Blok
                </button>
                {effectiveBlokList.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setFilterBlok(b)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-[2px] transition-colors whitespace-nowrap ${
                      filterBlok === b
                        ? 'bg-[#111111] text-white'
                        : 'text-[#404040] hover:text-[#111111]'
                    }`}
                  >
                    Blok {b}
                  </button>
                ))}
              </div>

              <p className="font-mono text-xs text-[#5C5C5C] tabular-nums">
                Menampilkan {filteredWbp.length} dari {wbpList.length} data WBP
              </p>
            </div>
          </section>

          <section className="swiss-panel overflow-hidden">
            {filteredWbp.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-semibold text-[#111111]">
                  Tidak ada data WBP yang cocok
                </p>
                <p className="mt-1 text-xs text-[#5C5C5C]">
                  Ubah kata kunci pencarian atau tambahkan data WBP baru ke Cloud
                  Firestore.
                </p>
                <button
                  type="button"
                  onClick={openAddModal}
                  className="mt-4 inline-flex items-center gap-1.5 px-5 py-2.5 rounded-[2px] bg-[#111111] text-white text-xs font-medium hover:bg-[#C92A2A] transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Data WBP</span>
                </button>
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F3F2EE] border-b-2 border-[#111111] text-xs font-semibold text-[#111111]">
                        <th className="py-3 px-6 whitespace-nowrap">ID WBP</th>
                        <th className="py-3 px-4 whitespace-nowrap">
                          Nama Lengkap
                        </th>
                        <th className="py-3 px-4 whitespace-nowrap">
                          Blok / Kamar
                        </th>
                        <th className="py-3 px-4 whitespace-nowrap">
                          Nomor Telepon Terdaftar
                        </th>
                        <th className="py-3 px-4 whitespace-nowrap">Status</th>
                        <th className="py-3 px-6 text-right whitespace-nowrap">
                          Aksi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E8E4] text-sm">
                      {filteredWbp.map((w) => {
                        const wbpPhones = phonesByWbp[w.id] || [];
                        const firstPhone = wbpPhones[0];
                        return (
                          <tr
                            key={w.id}
                            className="hover:bg-[#F3F2EE]/60 transition-colors"
                          >
                            <td className="py-3.5 px-6 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => setDetailWbpId(w.id)}
                                className="text-left group"
                              >
                                <div className="font-mono text-xs font-semibold text-[#111111] group-hover:text-[#C92A2A] group-hover:underline tabular-nums">
                                  {w.id}
                                </div>
                                {w.noRegistrasi && w.noRegistrasi !== w.id && (
                                  <div className="font-mono text-[11px] text-[#5C5C5C] tabular-nums">
                                    {w.noRegistrasi}
                                  </div>
                                )}
                              </button>
                            </td>
                            <td className="py-3.5 px-4">
                              <button
                                type="button"
                                onClick={() => setDetailWbpId(w.id)}
                                className="font-medium text-[#111111] hover:text-[#C92A2A] text-left"
                              >
                                {w.nama}
                              </button>
                            </td>
                            <td className="py-3.5 px-4 text-[#404040] tabular-nums whitespace-nowrap">
                              Blok {w.blok}
                              {w.kamar && w.kamar !== '-'
                                ? ` · ${w.kamar}`
                                : ''}
                            </td>
                            <td className="py-3.5 px-4">
                              {firstPhone ? (
                                <div>
                                  <div className="font-mono text-xs text-[#111111] tabular-nums">
                                    {firstPhone.nomorTelepon}{' '}
                                    <span className="font-sans text-[#5C5C5C]">
                                      ({firstPhone.namaPenerima} ·{' '}
                                      {firstPhone.hubungan})
                                    </span>
                                  </div>
                                  {wbpPhones.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => setDetailWbpId(w.id)}
                                      className="text-[11px] font-medium text-[#C92A2A] hover:underline tabular-nums"
                                    >
                                      +{wbpPhones.length - 1} nomor lainnya
                                    </button>
                                  )}
                                </div>
                              ) : w.teleponTujuan ? (
                                <div className="font-mono text-xs text-[#404040] tabular-nums">
                                  {w.teleponTujuan}
                                </div>
                              ) : (
                                <span className="text-xs text-[#737373]">
                                  Belum ada nomor
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span
                                className={`text-xs font-semibold ${
                                  w.status === 'Aktif'
                                    ? 'text-[#165B38]'
                                    : 'text-[#A61E1E]'
                                }`}
                              >
                                {w.status}
                              </span>
                            </td>
                            <td className="py-3.5 px-6 text-right whitespace-nowrap">
                              <div className="inline-flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => setDetailWbpId(w.id)}
                                  title="Detail WBP, Daftar Nomor & QR"
                                  aria-label={`Detail ${w.nama}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[2px] text-xs font-medium text-[#111111] hover:bg-[#111111] hover:text-white transition-colors"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Detail</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(w)}
                                  title="Edit WBP"
                                  aria-label={`Edit ${w.nama}`}
                                  className="p-2 rounded-[2px] text-[#5C5C5C] hover:text-[#111111] hover:bg-[#E8E8E4] transition-colors"
                                >
                                  <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setStatusModalError(null);
                                    setConfirmStatusWbp(w);
                                  }}
                                  title={
                                    w.status === 'Aktif'
                                      ? 'Nonaktifkan WBP'
                                      : 'Aktifkan Kembali WBP'
                                  }
                                  aria-label={
                                    w.status === 'Aktif'
                                      ? `Nonaktifkan ${w.nama}`
                                      : `Aktifkan ${w.nama}`
                                  }
                                  className={`p-2 rounded-[2px] transition-colors ${
                                    w.status === 'Aktif'
                                      ? 'text-[#5C5C5C] hover:text-[#C92A2A] hover:bg-[#FDF2F2]'
                                      : 'text-[#165B38] hover:bg-[#EEF5F1]'
                                  }`}
                                >
                                  {w.status === 'Aktif' ? (
                                    <UserX className="w-4 h-4" />
                                  ) : (
                                    <UserCheck className="w-4 h-4" />
                                  )}
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-[#E8E8E4]">
                  {filteredWbp.map((w) => {
                    const wbpPhones = phonesByWbp[w.id] || [];
                    return (
                      <div key={w.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#111111]">
                              {w.nama}
                            </div>
                            <div className="text-xs text-[#5C5C5C] font-mono tabular-nums">
                              {w.id}
                              {w.noRegistrasi && w.noRegistrasi !== w.id
                                ? ` · ${w.noRegistrasi}`
                                : ''}
                            </div>
                          </div>
                          <span
                            className={`text-xs font-semibold shrink-0 ${
                              w.status === 'Aktif'
                                ? 'text-[#165B38]'
                                : 'text-[#A61E1E]'
                            }`}
                          >
                            {w.status}
                          </span>
                        </div>

                        <div className="text-xs text-[#5C5C5C] tabular-nums">
                          Blok {w.blok}
                          {w.kamar && w.kamar !== '-' ? ` · ${w.kamar}` : ''} ·{' '}
                          {wbpPhones.length} nomor terdaftar
                        </div>

                        <div className="pt-1 grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => setDetailWbpId(w.id)}
                            className="min-h-[40px] inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-[2px] bg-[#111111] text-xs font-medium text-white"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Detail</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(w)}
                            className="min-h-[40px] inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-[2px] border border-[#D4D4CF] text-xs font-medium text-[#111111]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setStatusModalError(null);
                              setConfirmStatusWbp(w);
                            }}
                            className={`min-h-[40px] inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-[2px] text-xs font-medium border ${
                              w.status === 'Aktif'
                                ? 'border-[#EAB8B8] text-[#8F1D1D] bg-[#FDF2F2]'
                                : 'border-[#BBD6C6] text-[#165B38] bg-[#EEF5F1]'
                            }`}
                          >
                            {w.status === 'Aktif' ? (
                              <>
                                <UserX className="w-3.5 h-3.5" />
                                <span>Nonaktif</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Aktifkan</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        </>
      )}

      {/* Modal Tambah / Edit WBP */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-wbp-title"
          className="fixed inset-0 z-50 bg-[#111111]/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-xl border border-[#111111] border-t-4 border-t-[#111111] shadow-[0_20px_50px_rgba(17,17,17,0.18)] overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-[#D4D4CF] flex items-center justify-between">
              <h2
                id="modal-wbp-title"
                className="font-editorial text-2xl font-semibold text-[#111111]"
              >
                {editingWbp ? 'Edit Data WBP' : 'Tambah Data WBP Baru'}
              </h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Tutup form"
                className="p-2 rounded-[2px] text-[#5C5C5C] hover:text-[#111111] hover:bg-[#F3F2EE]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveWbp}
              noValidate
              className="p-6 space-y-4 overflow-y-auto"
            >
              {wbpFormError && (
                <div
                  role="alert"
                  className="p-3 bg-[#FDF2F2] border border-[#EAB8B8] text-xs text-[#8F1D1D] flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#C92A2A]" />
                  <span>{wbpFormError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#404040] mb-1.5">
                    ID WBP (Otomatis Unik)
                  </label>
                  <input
                    type="text"
                    readOnly
                    value={generatedWbpId}
                    className="w-full h-11 px-3 rounded-[2px] border border-[#E8E8E4] bg-[#F3F2EE] text-sm font-mono font-semibold text-[#111111] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#404040] mb-1.5">
                    Status WBP
                  </label>
                  <select
                    value={status}
                    onChange={(e) =>
                      setStatus(e.target.value as 'Aktif' | 'Nonaktif')
                    }
                    className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                  >
                    <option value="Aktif">Aktif</option>
                    <option value="Nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#404040] mb-1.5">
                  Nama Lengkap WBP
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={nama}
                  onChange={(e) => {
                    setNama(e.target.value);
                    if (wbpFormError) setWbpFormError(null);
                  }}
                  placeholder="Nama lengkap sesuai register"
                  className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#404040] mb-1.5">
                    Blok Hunian
                  </label>
                  <select
                    value={blok}
                    onChange={(e) => setBlok(e.target.value)}
                    className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                  >
                    {Array.from(
                      new Set([
                        ...blokList,
                        ...(editingWbp?.blok ? [editingWbp.blok] : []),
                        ...(blok ? [blok] : []),
                      ])
                    )
                      .filter(Boolean)
                      .map((b) => (
                        <option key={b} value={b}>
                          Blok {b}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#404040] mb-1.5">
                    Kamar (Opsional)
                  </label>
                  <input
                    type="text"
                    maxLength={20}
                    value={kamar}
                    onChange={(e) => setKamar(e.target.value)}
                    placeholder={`${blok}-01`}
                    className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm text-[#111111] tabular-nums focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#404040] mb-1.5">
                    No. Register (Opsional)
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={noRegistrasi}
                    onChange={(e) => setNoRegistrasi(e.target.value)}
                    placeholder="BI.04-2026..."
                    className="w-full h-11 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-sm font-mono text-[#111111] focus:outline-none focus:border-[#111111] focus:ring-1 focus:ring-[#111111]"
                  />
                </div>
              </div>

              {/* Multi-phone section on Add WBP */}
              {!editingWbp && (
                <div className="pt-4 border-t border-[#D4D4CF] space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-semibold text-[#111111]">
                        Nomor Telepon Tujuan (Dapat Lebih Dari Satu)
                      </span>
                      <p className="text-[11px] text-[#5C5C5C]">
                        Dapat ditambahkan sekarang atau pada halaman detail WBP.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleAddPhoneRow}
                      disabled={initialPhones.length >= 10}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-[2px] border border-[#111111] bg-white hover:bg-[#F3F2EE] text-xs font-medium text-[#111111]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Nomor</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {initialPhones.map((row, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 bg-[#FAFAF8] border border-[#D4D4CF] space-y-2"
                      >
                        <div className="flex items-center justify-between text-[11px] font-medium text-[#404040]">
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3 h-3 text-[#111111]" /> Nomor #
                            {idx + 1}
                          </span>
                          {initialPhones.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemovePhoneRow(idx)}
                              className="text-[#C92A2A] hover:underline"
                            >
                              Hapus Baris
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="tel"
                            maxLength={25}
                            value={row.nomorTelepon}
                            onChange={(e) =>
                              handlePhoneRowChange(
                                idx,
                                'nomorTelepon',
                                e.target.value
                              )
                            }
                            placeholder="08xx-xxxx-xxxx"
                            className="h-10 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-xs font-mono focus:outline-none focus:border-[#111111]"
                          />
                          <input
                            type="text"
                            maxLength={100}
                            value={row.namaPenerima}
                            onChange={(e) =>
                              handlePhoneRowChange(
                                idx,
                                'namaPenerima',
                                e.target.value
                              )
                            }
                            placeholder="Nama pemilik nomor"
                            className="h-10 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-xs focus:outline-none focus:border-[#111111]"
                          />
                          <select
                            value={row.hubunganSelect}
                            onChange={(e) =>
                              handlePhoneRowChange(
                                idx,
                                'hubunganSelect',
                                e.target.value
                              )
                            }
                            className="h-10 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-xs focus:outline-none focus:border-[#111111]"
                          >
                            {HUBUNGAN_OPTIONS.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                            <option value={LAINNYA_VALUE}>Lainnya</option>
                          </select>
                        </div>

                        {row.hubunganSelect === LAINNYA_VALUE && (
                          <input
                            type="text"
                            maxLength={40}
                            value={row.hubunganCustom}
                            onChange={(e) =>
                              handlePhoneRowChange(
                                idx,
                                'hubunganCustom',
                                e.target.value
                              )
                            }
                            placeholder="Masukkan hubungan secara manual..."
                            className="w-full h-10 px-3 rounded-[2px] border border-[#D4D4CF] bg-white text-xs focus:outline-none focus:border-[#111111]"
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-[#D4D4CF]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="min-h-[44px] px-5 py-2 rounded-[2px] border border-[#D4D4CF] text-sm font-medium text-[#111111] hover:border-[#111111] hover:bg-[#F3F2EE]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingWbp}
                  className="min-h-[44px] px-6 py-2 rounded-[2px] bg-[#111111] hover:bg-[#C92A2A] disabled:bg-[#EBEAE6] disabled:text-[#999994] text-white text-sm font-medium transition-colors"
                >
                  {savingWbp
                    ? 'Menyimpan...'
                    : editingWbp
                    ? 'Simpan Perubahan'
                    : 'Simpan Data WBP'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi Nonaktifkan / Aktifkan WBP */}
      {confirmStatusWbp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-status-title"
          className="fixed inset-0 z-50 bg-[#111111]/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white w-full sm:max-w-md border border-[#111111] border-t-4 border-t-[#C92A2A] shadow-[0_20px_50px_rgba(17,17,17,0.18)] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#D4D4CF] flex items-center justify-between">
              <h2
                id="modal-status-title"
                className="font-editorial text-2xl font-semibold text-[#111111]"
              >
                {confirmStatusWbp.status === 'Aktif'
                  ? 'Nonaktifkan Data WBP'
                  : 'Aktifkan Kembali Data WBP'}
              </h2>
              <button
                type="button"
                onClick={() => setConfirmStatusWbp(null)}
                aria-label="Tutup"
                className="p-2 rounded-[2px] text-[#5C5C5C] hover:text-[#111111] hover:bg-[#F3F2EE]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-3 text-sm text-[#404040]">
              {statusModalError && (
                <div
                  role="alert"
                  className="p-3 bg-[#FDF2F2] border border-[#EAB8B8] text-xs text-[#8F1D1D] flex items-start gap-2"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#C92A2A]" />
                  <span>{statusModalError}</span>
                </div>
              )}

              <p>
                {confirmStatusWbp.status === 'Aktif' ? (
                  <>
                    Anda akan menonaktifkan{' '}
                    <strong className="text-[#111111]">
                      {confirmStatusWbp.nama}
                    </strong>{' '}
                    (<span className="font-mono text-xs">{confirmStatusWbp.id}</span>
                    ).
                  </>
                ) : (
                  <>
                    Aktifkan kembali layanan wartelsus untuk{' '}
                    <strong className="text-[#111111]">
                      {confirmStatusWbp.nama}
                    </strong>{' '}
                    (<span className="font-mono text-xs">{confirmStatusWbp.id}</span>
                    )?
                  </>
                )}
              </p>

              {confirmStatusWbp.status === 'Aktif' && (
                <div className="p-3.5 bg-[#FAFAF8] border border-[#D4D4CF] text-xs text-[#5C5C5C] leading-relaxed">
                  Seluruh <strong>transaksi historis</strong> dan daftar nomor
                  telepon milik WBP ini <strong>tidak akan dihapus</strong> dan
                  tetap tercatat dalam riwayat maupun laporan.
                </div>
              )}

              {actionPinEnabled && (
                <div className="p-3 bg-[#EEF5F1] border border-[#BBD6C6] text-xs text-[#165B38] flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    PIN Aksi akan diminta setelah Anda menekan tombol konfirmasi.
                  </span>
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-[#FAFAF8] border-t border-[#D4D4CF] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setStatusModalError(null);
                  setConfirmStatusWbp(null);
                }}
                className="min-h-[42px] px-4 py-2 rounded-[2px] border border-[#D4D4CF] bg-white hover:border-[#111111] text-xs sm:text-sm font-medium text-[#111111]"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={togglingStatus}
                onClick={() => void handleConfirmToggleStatus()}
                className={`min-h-[42px] px-5 py-2 rounded-[2px] text-xs sm:text-sm font-medium transition-colors ${
                  confirmStatusWbp.status === 'Aktif'
                    ? 'bg-[#C92A2A] hover:bg-[#A51E1E] text-white disabled:opacity-60'
                    : 'bg-[#111111] hover:bg-[#165B38] text-white disabled:opacity-60'
                }`}
              >
                {togglingStatus
                  ? 'Memproses...'
                  : confirmStatusWbp.status === 'Aktif'
                  ? 'Ya, Nonaktifkan'
                  : 'Ya, Aktifkan'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ImportWbpModal
        open={importOpen}
        existingWbpList={wbpList}
        defaultBlok={blokList[0] || 'A'}
        activePetugas={activePetugas}
        onClose={() => setImportOpen(false)}
        onImported={(message) => {
          setImportOpen(false);
          onImportSuccess(message);
        }}
      />
    </div>
  );
}
