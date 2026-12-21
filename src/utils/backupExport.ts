import { NomorTeleponRecord, PengaturanRecord, WbpRecord } from '../types';

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getBackupDateStamp(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}${mm}${dd}`;
}

function escapeCsvCell(value: string | number | boolean | undefined): string {
  const str = String(value ?? '');
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Mengekspor cadangan lengkap data master WBP + seluruh nomor telepon tujuan
 * ke format CSV (UTF-8 BOM) yang langsung rapi dibuka di Microsoft Excel.
 * WBP yang belum memiliki nomor telepon tetap ikut diekspor agar tidak hilang.
 */
export function exportMasterDataCsv(
  wbpList: WbpRecord[],
  nomorTeleponList: NomorTeleponRecord[],
  kodeLapas?: string
): { fileName: string; rowCount: number; wbpCount: number; phoneCount: number } {
  const phonesByWbp = new Map<string, NomorTeleponRecord[]>();
  for (const phone of nomorTeleponList) {
    const arr = phonesByWbp.get(phone.wbpId) ?? [];
    arr.push(phone);
    phonesByWbp.set(phone.wbpId, arr);
  }

  const headers = [
    'ID WBP',
    'No Registrasi',
    'Nama WBP',
    'Blok',
    'Kamar',
    'Status WBP',
    'ID Nomor Telepon',
    'Nomor Telepon Tujuan',
    'Nama Penerima',
    'Hubungan',
    'Status Nomor',
    'Jumlah Cetak Kartu QR',
    'Terakhir Cetak Kartu QR',
  ];

  const rows: (string | number)[][] = [];
  let exportedPhones = 0;

  for (const wbp of wbpList) {
    const linked = phonesByWbp.get(wbp.id) ?? [];
    const printCount = wbp.qrPrintCount ?? 0;
    const printDate = wbp.qrPrintedAtIso ? wbp.qrPrintedAtIso.slice(0, 10) : '';

    if (linked.length === 0) {
      rows.push([
        wbp.id,
        wbp.noRegistrasi,
        wbp.nama,
        wbp.blok,
        wbp.kamar,
        wbp.status,
        '',
        wbp.teleponTujuan || '',
        wbp.namaPenerima || '',
        wbp.hubungan || '',
        wbp.teleponTujuan ? (wbp.status === 'Aktif' ? 'Aktif' : 'Nonaktif') : '-',
        printCount,
        printDate,
      ]);
      continue;
    }

    for (const phone of linked) {
      exportedPhones += 1;
      rows.push([
        wbp.id,
        wbp.noRegistrasi,
        wbp.nama,
        wbp.blok,
        wbp.kamar,
        wbp.status,
        phone.id,
        phone.nomorTelepon,
        phone.namaPenerima,
        phone.hubungan,
        phone.aktif ? 'Aktif' : 'Nonaktif',
        printCount,
        printDate,
      ]);
    }
  }

  const csvContent =
    '\uFEFF' +
    [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((row) => row.map(escapeCsvCell).join(',')),
    ].join('\r\n');

  const safeKode = (kodeLapas || 'WARTELSUS')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .toLowerCase();
  const fileName = `backup-master-${safeKode}-${getBackupDateStamp()}.csv`;

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  downloadBlob(blob, fileName);

  return {
    fileName,
    rowCount: rows.length,
    wbpCount: wbpList.length,
    phoneCount: exportedPhones,
  };
}

/**
 * Mengekspor cadangan terstruktur JSON untuk data master WBP + nomor telepon tujuan
 * beserta konfigurasi non-sensitif (hash/salt PIN TIDAK pernah ikut diekspor).
 */
export function exportMasterDataJson(
  wbpList: WbpRecord[],
  nomorTeleponList: NomorTeleponRecord[],
  pengaturan: PengaturanRecord
): { fileName: string; wbpCount: number; phoneCount: number } {
  const safePengaturan = {
    namaInstansi: pengaturan.namaInstansi,
    kodeLapas: pengaturan.kodeLapas,
    daftarPetugas: pengaturan.daftarPetugas,
    daftarBlok: pengaturan.daftarBlok ?? [],
    instansiInduk: pengaturan.instansiInduk ?? '',
    alamatInstansi: pengaturan.alamatInstansi ?? '',
    kotaInstansi: pengaturan.kotaInstansi ?? '',
    kontakInstansi: pengaturan.kontakInstansi ?? '',
    nomorDokumenPrefix: pengaturan.nomorDokumenPrefix ?? '',
    jabatanPejabat: pengaturan.jabatanPejabat ?? '',
    namaPejabat: pengaturan.namaPejabat ?? '',
    nipPejabat: pengaturan.nipPejabat ?? '',
    jabatanPetugasLabel: pengaturan.jabatanPetugasLabel ?? '',
    nipPetugas: pengaturan.nipPetugas ?? '',
  };

  const backupPayload = {
    format: 'wartelsus-master-backup-v1',
    exportedAtIso: new Date().toISOString(),
    summary: {
      totalWbp: wbpList.length,
      totalWbpAktif: wbpList.filter((w) => w.status === 'Aktif').length,
      totalWbpSudahCetakQr: wbpList.filter((w) => (w.qrPrintCount ?? 0) > 0)
        .length,
      totalNomorTelepon: nomorTeleponList.length,
      totalNomorAktif: nomorTeleponList.filter((n) => n.aktif).length,
    },
    pengaturan: safePengaturan,
    wbp: wbpList.map((w) => ({
      id: w.id,
      noRegistrasi: w.noRegistrasi,
      nama: w.nama,
      blok: w.blok,
      kamar: w.kamar,
      teleponTujuan: w.teleponTujuan,
      namaPenerima: w.namaPenerima,
      hubungan: w.hubungan,
      status: w.status,
      qrPrintCount: w.qrPrintCount ?? 0,
      qrPrintedAtIso: wbpSafeIso(w.qrPrintedAtIso),
    })),
    nomorTelepon: nomorTeleponList.map((n) => ({
      id: n.id,
      wbpId: n.wbpId,
      noRegistrasiWbp: n.noRegistrasiWbp,
      namaWbp: n.namaWbp,
      nomorTelepon: n.nomorTelepon,
      namaPenerima: n.namaPenerima,
      hubungan: n.hubungan,
      aktif: n.aktif,
    })),
  };

  const jsonContent = JSON.stringify(backupPayload, null, 2);
  const safeKode = (pengaturan.kodeLapas || 'WARTELSUS')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .toLowerCase();
  const fileName = `backup-master-${safeKode}-${getBackupDateStamp()}.json`;

  const blob = new Blob([jsonContent], {
    type: 'application/json;charset=utf-8;',
  });
  downloadBlob(blob, fileName);

  return {
    fileName,
    wbpCount: wbpList.length,
    phoneCount: nomorTeleponList.length,
  };
}

function wbpSafeIso(val?: string): string {
  return typeof val === 'string' ? val : '';
}
