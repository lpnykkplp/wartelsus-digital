export type BlokType = string;

export type NavPage =
  | 'menu'
  | 'dashboard'
  | 'scan'
  | 'wbp'
  | 'kartu'
  | 'riwayat'
  | 'laporan'
  | 'pengaturan';

export const HUBUNGAN_OPTIONS = [
  'Ibu',
  'Bapak',
  'Anak',
  'Istri',
  'Suami',
  'Saudara',
  'Keluarga',
  'Wali',
] as const;

export type HubunganType = string;

export interface WbpRecord {
  id: string;
  noRegistrasi: string;
  nama: string;
  blok: BlokType;
  kamar: string;
  teleponTujuan: string;
  namaPenerima: string;
  hubungan: HubunganType;
  status: 'Aktif' | 'Nonaktif';
  createdByUid?: string;
  qrPrintedAtIso?: string;
  qrPrintCount?: number;
}

export type KartuQrLayoutOption = 6 | 8 | 10;

export interface NomorTeleponRecord {
  id: string;
  wbpId: string;
  noRegistrasiWbp: string;
  namaWbp: string;
  nomorTelepon: string;
  namaPenerima: string;
  hubungan: HubunganType;
  aktif: boolean;
  createdByUid?: string;
}

export interface TransaksiWartelsus {
  id: string;
  tanggal: string; // Format YYYY-MM-DD (pencatatan tanggal saja, tanpa durasi/jam)
  wbpId: string;
  noRegistrasi: string;
  namaWbp: string;
  blok: BlokType;
  kamar: string;
  nomorTeleponId: string;
  nomorTujuan: string;
  namaPenerima: string;
  hubungan: string;
  petugas: string;
  keterangan: string;
  status: 'Tercatat';
  createdByUid?: string;
  createdAtIso?: string;
}

export interface PengaturanRecord {
  namaInstansi: string;
  kodeLapas: string;
  daftarPetugas: string[];
  daftarBlok?: string[];
  adminEmail: string;
  actionPinEnabled?: boolean;
  actionPinHash?: string;
  actionPinSalt?: string;
  // Kop instansi & tanda tangan laporan resmi
  instansiInduk?: string;
  alamatInstansi?: string;
  kotaInstansi?: string;
  kontakInstansi?: string;
  nomorDokumenPrefix?: string;
  jabatanPejabat?: string;
  namaPejabat?: string;
  nipPejabat?: string;
  jabatanPetugasLabel?: string;
  nipPetugas?: string;
  updatedByUid?: string;
}

export type AuditActionType =
  | 'HAPUS_TRANSAKSI'
  | 'NONAKTIFKAN_WBP'
  | 'AKTIFKAN_WBP'
  | 'UBAH_PENGATURAN'
  | 'IMPORT_WBP';

export interface AuditLogRecord {
  id: string;
  action: AuditActionType;
  targetType: 'transaksi' | 'wbp' | 'pengaturan' | 'batch';
  targetId: string;
  targetLabel: string;
  reason: string;
  petugas: string;
  metadata?: string;
  createdByUid?: string;
  createdAtIso?: string;
}
