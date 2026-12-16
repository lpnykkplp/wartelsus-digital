export type BlokType = 'A' | 'B' | 'C' | 'D' | 'E';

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
}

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
  adminEmail: string;
  updatedByUid?: string;
}
