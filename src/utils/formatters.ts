import { BlokType } from '../types';

export const BLOK_LIST: BlokType[] = [
  'Anggrek',
  'Bougenville',
  'Cempaka',
  'Dahlia',
  'Edelweiss',
];

export const LEGACY_BLOK_RENAME_MAP: Record<string, string> = {
  A: 'Anggrek',
  B: 'Bougenville',
  C: 'Cempaka',
  D: 'Dahlia',
  E: 'Edelweiss',
};

export function mapLegacyBlokName(blok: string): string {
  const trimmed = blok.trim();
  return LEGACY_BLOK_RENAME_MAP[trimmed] ?? trimmed;
}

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

const NAMA_BULAN_PENDEK = [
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

const NAMA_BULAN_PANJANG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatTanggalID(isoDate: string): string {
  if (!isoDate) return '-';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return `${d} ${NAMA_BULAN_PENDEK[m - 1] ?? ''} ${y}`;
}

export function formatBulanID(yearMonth: string): string {
  if (!yearMonth || !yearMonth.includes('-')) return yearMonth || '-';
  const [y, m] = yearMonth.split('-').map(Number);
  if (!y || !m) return yearMonth;
  return `${NAMA_BULAN_PANJANG[m - 1] ?? ''} ${y}`;
}

export function formatTimestampID(iso?: string, fallbackTanggal?: string): string {
  if (!iso) return fallbackTanggal ? formatTanggalID(fallbackTanggal) : '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return fallbackTanggal ? formatTanggalID(fallbackTanggal) : iso;
  }
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getMondayWeekKey(isoDate: string): {
  key: string;
  startIso: string;
  endIso: string;
} {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) {
    return { key: isoDate, startIso: isoDate, endIso: isoDate };
  }
  const date = new Date(y, m - 1, d);
  const dayOfWeek = date.getDay(); // 0 (Sun) - 6 (Sat)
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(date);
  monday.setDate(date.getDate() + diffToMonday);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const toIso = (dt: Date) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;

  const startIso = toIso(monday);
  const endIso = toIso(sunday);
  return { key: startIso, startIso, endIso };
}
