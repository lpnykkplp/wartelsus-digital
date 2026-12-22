import {
  BulkImportWbpEntry,
  generateUniqueWbpId,
  normalizePhoneNumber,
} from '../services/firestoreService';
import { WbpRecord } from '../types';

export interface ParsedCsvWbpPreview {
  validEntries: BulkImportWbpEntry[];
  skippedDuplicates: Array<{
    rowNumber: number;
    nama: string;
    noRegistrasi: string;
    reason: string;
  }>;
  errors: Array<{
    rowNumber: number;
    nama: string;
    reason: string;
  }>;
  totalRows: number;
  totalPhones: number;
}

function detectDelimiter(headerLine: string): ',' | ';' | '\t' {
  const count = (ch: string) => {
    let total = 0;
    let inQuotes = false;
    for (let i = 0; i < headerLine.length; i++) {
      const c = headerLine[i];
      if (c === '"') inQuotes = !inQuotes;
      else if (c === ch && !inQuotes) total++;
    }
    return total;
  };
  const semi = count(';');
  const comma = count(',');
  const tab = count('\t');
  if (tab > semi && tab > comma) return '\t';
  if (semi > comma) return ';';
  return ',';
}

function parseCsvRows(text: string, delimiter: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}

function normalizeHeader(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

const COLUMN_ALIASES: Record<
  | 'wbpId'
  | 'noRegistrasi'
  | 'nama'
  | 'blok'
  | 'kamar'
  | 'nomorTelepon'
  | 'namaPenerima'
  | 'hubungan'
  | 'status',
  string[]
> = {
  wbpId: ['id', 'id_wbp', 'wbp_id', 'kode_wbp'],
  noRegistrasi: [
    'no_registrasi',
    'no_reg',
    'noreg',
    'nomor_registrasi',
    'registrasi',
    'register',
  ],
  nama: ['nama', 'nama_wbp', 'nama_lengkap', 'wbp'],
  blok: ['blok', 'blok_kamar', 'paviliun', 'wing'],
  kamar: ['kamar', 'no_kamar', 'nomor_kamar', 'sel'],
  nomorTelepon: [
    'nomor_telepon',
    'no_telepon',
    'telepon',
    'telp',
    'no_hp',
    'hp',
    'phone',
    'nomor_tujuan',
    'telepon_tujuan',
  ],
  namaPenerima: [
    'nama_penerima',
    'penerima',
    'pemilik_nomor',
    'pemilik',
    'nama_keluarga',
    'kontak',
  ],
  hubungan: ['hubungan', 'relasi', 'status_hubungan'],
  status: ['status', 'status_wbp', 'aktif'],
};

function findColumnIndex(
  headers: string[],
  field: keyof typeof COLUMN_ALIASES
): number {
  const aliases = COLUMN_ALIASES[field];
  return headers.findIndex((h) => aliases.includes(h));
}

export function parseWbpCsvImport(
  csvText: string,
  existingWbpList: WbpRecord[],
  defaultBlok: string
): ParsedCsvWbpPreview {
  const firstLine = csvText.replace(/^\uFEFF/, '').split(/\r?\n/)[0] || '';
  const delimiter = detectDelimiter(firstLine);
  const rows = parseCsvRows(csvText, delimiter);

  if (rows.length < 2) {
    return {
      validEntries: [],
      skippedDuplicates: [],
      errors: [
        {
          rowNumber: 1,
          nama: '-',
          reason:
            'File CSV kosong atau hanya berisi header. Pastikan ada minimal 1 baris data.',
        },
      ],
      totalRows: 0,
      totalPhones: 0,
    };
  }

  const normalizedHeaders = rows[0].map(normalizeHeader);
  const idx = {
    wbpId: findColumnIndex(normalizedHeaders, 'wbpId'),
    noRegistrasi: findColumnIndex(normalizedHeaders, 'noRegistrasi'),
    nama: findColumnIndex(normalizedHeaders, 'nama'),
    blok: findColumnIndex(normalizedHeaders, 'blok'),
    kamar: findColumnIndex(normalizedHeaders, 'kamar'),
    nomorTelepon: findColumnIndex(normalizedHeaders, 'nomorTelepon'),
    namaPenerima: findColumnIndex(normalizedHeaders, 'namaPenerima'),
    hubungan: findColumnIndex(normalizedHeaders, 'hubungan'),
    status: findColumnIndex(normalizedHeaders, 'status'),
  };

  if (idx.nama === -1) {
    return {
      validEntries: [],
      skippedDuplicates: [],
      errors: [
        {
          rowNumber: 1,
          nama: '-',
          reason:
            'Kolom wajib "nama" (atau "nama_wbp") tidak ditemukan pada baris header CSV.',
        },
      ],
      totalRows: rows.length - 1,
      totalPhones: 0,
    };
  }

  const existingIds = new Set(existingWbpList.map((w) => w.id.toLowerCase()));
  const existingNoReg = new Set(
    existingWbpList
      .map((w) => w.noRegistrasi.trim().toLowerCase())
      .filter((v) => v.length >= 3)
  );

  const groupedByKey = new Map<string, BulkImportWbpEntry>();
  const skippedDuplicates: ParsedCsvWbpPreview['skippedDuplicates'] = [];
  const errors: ParsedCsvWbpPreview['errors'] = [];

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const rowNumber = i + 1;
    const get = (col: number) => (col >= 0 ? (r[col] || '').trim() : '');

    const nama = get(idx.nama);
    if (nama.length < 2) {
      errors.push({
        rowNumber,
        nama: nama || '(kosong)',
        reason: 'Nama WBP minimal 2 karakter.',
      });
      continue;
    }

    const explicitId = get(idx.wbpId).replace(/[^a-zA-Z0-9_-]/g, '');
    const noRegistrasi = get(idx.noRegistrasi);
    const blokRaw = get(idx.blok);
    const blok = (blokRaw || defaultBlok || 'Anggrek').slice(0, 24);
    const kamar = (get(idx.kamar) || '-').slice(0, 20);
    const statusRaw = get(idx.status).toLowerCase();
    const status: 'Aktif' | 'Nonaktif' =
      statusRaw === 'nonaktif' || statusRaw === 'tidak aktif' || statusRaw === 'false'
        ? 'Nonaktif'
        : 'Aktif';

    const phoneRaw = get(idx.nomorTelepon);
    const phoneNorm = normalizePhoneNumber(phoneRaw);
    const digitsOnly = phoneNorm.replace(/\D/g, '');
    const namaPenerima = get(idx.namaPenerima);
    const hubungan = (get(idx.hubungan) || 'Keluarga').slice(0, 40);

    if (phoneRaw && (digitsOnly.length < 6 || digitsOnly.length > 20)) {
      errors.push({
        rowNumber,
        nama,
        reason: `Format nomor telepon tidak valid (${phoneRaw}).`,
      });
      continue;
    }
    if (phoneRaw && namaPenerima.length < 2) {
      errors.push({
        rowNumber,
        nama,
        reason: `Nama penerima/pemilik nomor wajib diisi untuk ${phoneRaw}.`,
      });
      continue;
    }

    const groupKey = (
      explicitId ||
      noRegistrasi ||
      `${nama}|${blok}|${kamar}`
    ).toLowerCase();

    const existingGroup = groupedByKey.get(groupKey);
    if (!existingGroup) {
      if (explicitId && existingIds.has(explicitId.toLowerCase())) {
        skippedDuplicates.push({
          rowNumber,
          nama,
          noRegistrasi,
          reason: `ID WBP "${explicitId}" sudah terdaftar di sistem.`,
        });
        continue;
      }
      if (
        !explicitId &&
        noRegistrasi.length >= 3 &&
        existingNoReg.has(noRegistrasi.toLowerCase())
      ) {
        skippedDuplicates.push({
          rowNumber,
          nama,
          noRegistrasi,
          reason: `No. Registrasi "${noRegistrasi}" sudah terdaftar di sistem.`,
        });
        continue;
      }

      const wbpId = explicitId ? explicitId.slice(0, 64) : generateUniqueWbpId();
      groupedByKey.set(groupKey, {
        wbpId,
        noRegistrasi: (noRegistrasi || wbpId).slice(0, 40),
        nama: nama.slice(0, 100),
        blok,
        kamar,
        status,
        phones:
          phoneRaw && namaPenerima.length >= 2
            ? [
                {
                  nomorTelepon: phoneRaw.slice(0, 25),
                  namaPenerima: namaPenerima.slice(0, 100),
                  hubungan,
                },
              ]
            : [],
      });
    } else if (phoneRaw && namaPenerima.length >= 2) {
      // Group additional phone numbers under the same WBP
      const alreadyHasPhone = existingGroup.phones.some(
        (p) => normalizePhoneNumber(p.nomorTelepon) === phoneNorm
      );
      if (!alreadyHasPhone) {
        existingGroup.phones.push({
          nomorTelepon: phoneRaw.slice(0, 25),
          namaPenerima: namaPenerima.slice(0, 100),
          hubungan,
        });
      }
    }
  }

  const validEntries = Array.from(groupedByKey.values());
  const totalPhones = validEntries.reduce((sum, e) => sum + e.phones.length, 0);

  return {
    validEntries,
    skippedDuplicates,
    errors,
    totalRows: rows.length - 1,
    totalPhones,
  };
}

export function downloadWbpCsvTemplate(sampleBlok = 'Anggrek'): void {
  const header = [
    'nama',
    'no_registrasi',
    'blok',
    'kamar',
    'nomor_telepon',
    'nama_penerima',
    'hubungan',
    'status',
  ].join(',');

  const sampleRows = [
    `Ahmad Contoh,BI.04-2026-9001,${sampleBlok},${sampleBlok}-01,0812-3456-7890,Siti Contoh,Istri,Aktif`,
    `Ahmad Contoh,BI.04-2026-9001,${sampleBlok},${sampleBlok}-01,0813-9876-5432,H. Budi Contoh,Bapak,Aktif`,
    `Rendra Pratama,BI.04-2026-9002,${sampleBlok},${sampleBlok}-04,0852-1122-3344,Dewi Lestari,Ibu,Aktif`,
  ];

  const csvContent = `\uFEFF${[header, ...sampleRows].join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'template-import-wbp-wartelsus.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
