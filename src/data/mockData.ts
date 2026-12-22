import { BlokType, TransaksiWartelsus, WbpRecord } from '../types';

export const BLOK_LIST: BlokType[] = [
  'Anggrek',
  'Bougenville',
  'Cempaka',
  'Dahlia',
  'Edelweiss',
];

export const PETUGAS_LIST: string[] = [
  'Andi Kurniawan, A.Md.P',
  'Rizky Pratama',
  'Dedi Santoso',
  'Nurul Hidayah',
];

export function getLocalTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function offsetDateISO(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatTanggalID(isoDate: string): string {
  if (!isoDate) return '-';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const bulan = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
  ];
  return `${d} ${bulan[m - 1]} ${y}`;
}

// 25 Data Dummy WBP: 20 Aktif (4 per blok) + 5 Nonaktif (1 per blok)
export const INITIAL_WBP_DATA: WbpRecord[] = [
  // --- Blok Anggrek (4 Aktif) ---
  {
    id: 'WBP-001',
    noRegistrasi: 'BI.04-2026-0101',
    nama: 'Ahmad Fauzi Hidayat',
    blok: 'Anggrek',
    kamar: 'ANG-01',
    teleponTujuan: '0812-8490-2211',
    namaPenerima: 'Siti Aminah',
    hubungan: 'Istri',
    status: 'Aktif',
  },
  {
    id: 'WBP-002',
    noRegistrasi: 'BI.04-2026-0102',
    nama: 'Budi Santoso Putra',
    blok: 'Anggrek',
    kamar: 'ANG-02',
    teleponTujuan: '0852-7104-9832',
    namaPenerima: 'Haryanto',
    hubungan: 'Bapak',
    status: 'Aktif',
  },
  {
    id: 'WBP-003',
    noRegistrasi: 'BI.04-2026-0103',
    nama: 'Darmawan Saputra',
    blok: 'Anggrek',
    kamar: 'ANG-03',
    teleponTujuan: '0813-4421-5509',
    namaPenerima: 'Rina Marlina',
    hubungan: 'Istri',
    status: 'Aktif',
  },
  {
    id: 'WBP-004',
    noRegistrasi: 'BI.04-2026-0104',
    nama: 'Rizki Maulana',
    blok: 'Anggrek',
    kamar: 'ANG-04',
    teleponTujuan: '0857-2201-6643',
    namaPenerima: 'Lilis Suryani',
    hubungan: 'Ibu',
    status: 'Aktif',
  },

  // --- Blok Bougenville (4 Aktif) ---
  {
    id: 'WBP-005',
    noRegistrasi: 'BI.04-2026-0105',
    nama: 'Eko Prasetyo Nugroho',
    blok: 'Bougenville',
    kamar: 'BOU-01',
    teleponTujuan: '0878-9012-3341',
    namaPenerima: 'Wahyuni',
    hubungan: 'Ibu',
    status: 'Aktif',
  },
  {
    id: 'WBP-006',
    noRegistrasi: 'BI.04-2026-0106',
    nama: 'Fajar Ramadhan',
    blok: 'Bougenville',
    kamar: 'BOU-02',
    teleponTujuan: '0811-2309-8871',
    namaPenerima: 'Adv. Hendri Wijaya, SH',
    hubungan: 'Wali',
    status: 'Aktif',
  },
  {
    id: 'WBP-007',
    noRegistrasi: 'BI.04-2026-0107',
    nama: 'Gunawan Wibisono',
    blok: 'Bougenville',
    kamar: 'BOU-03',
    teleponTujuan: '0821-5567-1120',
    namaPenerima: 'Dewi Lestari',
    hubungan: 'Istri',
    status: 'Aktif',
  },
  {
    id: 'WBP-008',
    noRegistrasi: 'BI.04-2026-0108',
    nama: 'Hendra Kusuma',
    blok: 'Bougenville',
    kamar: 'BOU-04',
    teleponTujuan: '0856-9910-4452',
    namaPenerima: 'Agus Kusuma',
    hubungan: 'Saudara',
    status: 'Aktif',
  },

  // --- Blok Cempaka (4 Aktif) ---
  {
    id: 'WBP-009',
    noRegistrasi: 'BI.04-2026-0109',
    nama: 'Irwan Setiawan',
    blok: 'Cempaka',
    kamar: 'CEM-01',
    teleponTujuan: '0813-7782-6610',
    namaPenerima: 'Nadia Putri',
    hubungan: 'Anak',
    status: 'Aktif',
  },
  {
    id: 'WBP-010',
    noRegistrasi: 'BI.04-2026-0110',
    nama: 'Joko Susilo',
    blok: 'Cempaka',
    kamar: 'CEM-02',
    teleponTujuan: '0812-3301-7419',
    namaPenerima: 'Mulyani',
    hubungan: 'Istri',
    status: 'Aktif',
  },
  {
    id: 'WBP-011',
    noRegistrasi: 'BI.04-2026-0111',
    nama: 'Aditya Firmansyah',
    blok: 'Cempaka',
    kamar: 'CEM-03',
    teleponTujuan: '0815-6632-0941',
    namaPenerima: 'Tati Rohayati',
    hubungan: 'Ibu',
    status: 'Aktif',
  },
  {
    id: 'WBP-012',
    noRegistrasi: 'BI.04-2026-0112',
    nama: 'Bagus Prakoso',
    blok: 'Cempaka',
    kamar: 'CEM-04',
    teleponTujuan: '0823-4190-5582',
    namaPenerima: 'Maya Anggraini',
    hubungan: 'Istri',
    status: 'Aktif',
  },

  // --- Blok Dahlia (4 Aktif) ---
  {
    id: 'WBP-013',
    noRegistrasi: 'BI.04-2026-0113',
    nama: 'Lukman Hakim',
    blok: 'Dahlia',
    kamar: 'DAH-01',
    teleponTujuan: '0822-1940-5521',
    namaPenerima: 'Fatimah Zahra',
    hubungan: 'Istri',
    status: 'Aktif',
  },
  {
    id: 'WBP-014',
    noRegistrasi: 'BI.04-2026-0114',
    nama: 'Muhammad Ridwan',
    blok: 'Dahlia',
    kamar: 'DAH-02',
    teleponTujuan: '0819-6654-3012',
    namaPenerima: 'Zainal Abidin',
    hubungan: 'Saudara',
    status: 'Aktif',
  },
  {
    id: 'WBP-015',
    noRegistrasi: 'BI.04-2026-0115',
    nama: 'Nanda Permana',
    blok: 'Dahlia',
    kamar: 'DAH-03',
    teleponTujuan: '0853-2188-9045',
    namaPenerima: 'Sri Wahyuni',
    hubungan: 'Ibu',
    status: 'Aktif',
  },
  {
    id: 'WBP-016',
    noRegistrasi: 'BI.04-2026-0116',
    nama: 'Deni Setiadi',
    blok: 'Dahlia',
    kamar: 'DAH-04',
    teleponTujuan: '0877-3109-4428',
    namaPenerima: 'Asep Supriatna',
    hubungan: 'Bapak',
    status: 'Aktif',
  },

  // --- Blok Edelweiss (4 Aktif) ---
  {
    id: 'WBP-017',
    noRegistrasi: 'BI.04-2026-0117',
    nama: 'Oki Mahendra',
    blok: 'Edelweiss',
    kamar: 'EDE-01',
    teleponTujuan: '0812-9841-6623',
    namaPenerima: 'Yulia Sari',
    hubungan: 'Istri',
    status: 'Aktif',
  },
  {
    id: 'WBP-018',
    noRegistrasi: 'BI.04-2026-0118',
    nama: 'Pandu Wijaya',
    blok: 'Edelweiss',
    kamar: 'EDE-02',
    teleponTujuan: '0877-5019-3328',
    namaPenerima: 'Adv. Bambang S., SH',
    hubungan: 'Wali',
    status: 'Aktif',
  },
  {
    id: 'WBP-019',
    noRegistrasi: 'BI.04-2026-0119',
    nama: 'Teguh Santoso',
    blok: 'Edelweiss',
    kamar: 'EDE-03',
    teleponTujuan: '0858-7741-2093',
    namaPenerima: 'Fitri Handayani',
    hubungan: 'Saudara',
    status: 'Aktif',
  },
  {
    id: 'WBP-020',
    noRegistrasi: 'BI.04-2026-0120',
    nama: 'Arif Rahman Hakim',
    blok: 'Edelweiss',
    kamar: 'EDE-04',
    teleponTujuan: '0813-5092-7741',
    namaPenerima: 'Nuraini',
    hubungan: 'Istri',
    status: 'Aktif',
  },

  // --- 5 WBP Nonaktif (1 per blok) ---
  {
    id: 'WBP-021',
    noRegistrasi: 'BI.04-2026-0121',
    nama: 'Suryadi Wibowo',
    blok: 'Anggrek',
    kamar: 'ANG-05',
    teleponTujuan: '0812-4091-3382',
    namaPenerima: 'Sulastri',
    hubungan: 'Keluarga',
    status: 'Nonaktif',
  },
  {
    id: 'WBP-022',
    noRegistrasi: 'BI.04-2026-0122',
    nama: 'Wahyu Hidayat',
    blok: 'Bougenville',
    kamar: 'BOU-05',
    teleponTujuan: '0852-9904-1172',
    namaPenerima: 'Supriyadi',
    hubungan: 'Bapak',
    status: 'Nonaktif',
  },
  {
    id: 'WBP-023',
    noRegistrasi: 'BI.04-2026-0123',
    nama: 'Kurnia Adi Pratama',
    blok: 'Cempaka',
    kamar: 'CEM-05',
    teleponTujuan: '0857-4021-8893',
    namaPenerima: 'Suharto',
    hubungan: 'Bapak',
    status: 'Nonaktif',
  },
  {
    id: 'WBP-024',
    noRegistrasi: 'BI.04-2026-0124',
    nama: 'Yudi Kurniawan',
    blok: 'Dahlia',
    kamar: 'DAH-05',
    teleponTujuan: '0821-7730-5564',
    namaPenerima: 'Ratna Sari',
    hubungan: 'Istri',
    status: 'Nonaktif',
  },
  {
    id: 'WBP-025',
    noRegistrasi: 'BI.04-2026-0125',
    nama: 'Rahmat Hidayatullah',
    blok: 'Edelweiss',
    kamar: 'EDE-05',
    teleponTujuan: '0821-8834-1290',
    namaPenerima: 'Kartini',
    hubungan: 'Ibu',
    status: 'Nonaktif',
  },
];

// Dikosongkan agar pencatatan transaksi dimulai bersih dari nol.
export const INITIAL_TRANSAKSI_DATA: TransaksiWartelsus[] = [];
