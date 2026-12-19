import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatTanggalID, formatTimestampID } from '../utils/formatters';
import { TransaksiWartelsus, WbpRecord } from '../types';

function savePdfBlob(doc: jsPDF, filename: string): void {
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function svgElementToPngDataUrl(
  svgEl: SVGElement,
  pixelSize = 320
): Promise<string | null> {
  const serializer = new XMLSerializer();
  const rawSvg = serializer.serializeToString(svgEl);
  const svgBlob = new Blob([rawSvg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Gagal merender SVG QR.'));
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = pixelSize;
    canvas.height = pixelSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pixelSize, pixelSize);
    ctx.drawImage(img, 0, 0, pixelSize, pixelSize);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function exportKartuQrPdf(
  cards: WbpRecord[],
  namaInstansi: string
): Promise<void> {
  if (cards.length === 0) return;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const marginX = 13;
  const startY = 24;
  const colGap = 8;
  const rowGap = 7;
  const cardW = (pageW - marginX * 2 - colGap) / 2; // ~88mm
  const cardH = 56;
  const cardsPerPage = 8; // 2 cols x 4 rows

  const drawPageHeader = (pageNum: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(17, 17, 17); // Swiss Ink #111111
    doc.text('WARTELSUS DIGITAL — KARTU IDENTITAS QR WBP', marginX, 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(92, 92, 92);
    doc.text(
      `${namaInstansi} · Halaman ${pageNum}`,
      pageW - marginX,
      13,
      { align: 'right' }
    );

    doc.setDrawColor(17, 17, 17);
    doc.setLineWidth(0.5);
    doc.line(marginX, 16.5, pageW - marginX, 16.5);
  };

  drawPageHeader(1);

  for (let i = 0; i < cards.length; i++) {
    if (i > 0 && i % cardsPerPage === 0) {
      doc.addPage();
      drawPageHeader(Math.floor(i / cardsPerPage) + 1);
    }

    const wbp = cards[i];
    const indexOnPage = i % cardsPerPage;
    const col = indexOnPage % 2;
    const row = Math.floor(indexOnPage / 2);
    const x = marginX + col * (cardW + colGap);
    const y = startY + row * (cardH + rowGap);

    // Outer sharp Swiss card surface & ink border
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(17, 17, 17);
    doc.setLineWidth(0.35);
    doc.rect(x, y, cardW, cardH, 'FD');

    // Ink Black Header Strip + Swiss Vermilion Accent Rule
    doc.setFillColor(17, 17, 17);
    doc.rect(x, y, cardW, 10.5, 'F');
    doc.setFillColor(201, 42, 42); // #C92A2A
    doc.rect(x, y + 10.5, cardW, 0.9, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text('WARTELSUS DIGITAL', x + 3.5, y + 4.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(212, 212, 207);
    doc.text('Kartu Identitas QR', x + 3.5, y + 8.3);

    doc.setFont('courier', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(255, 255, 255);
    doc.text(wbp.id, x + cardW - 3.5, y + 6.4, { align: 'right' });

    // QR Code Image
    const qrBoxSize = 27;
    const qrX = x + 3.5;
    const qrY = y + 14;
    doc.setDrawColor(17, 17, 17);
    doc.setFillColor(255, 255, 255);
    doc.rect(qrX, qrY, qrBoxSize, qrBoxSize, 'FD');

    const svgEl = document.getElementById(`qr-svg-${wbp.id}`);
    if (svgEl instanceof SVGElement) {
      const pngDataUrl = await svgElementToPngDataUrl(svgEl, 320);
      if (pngDataUrl) {
        doc.addImage(
          pngDataUrl,
          'PNG',
          qrX + 1.5,
          qrY + 1.5,
          qrBoxSize - 3,
          qrBoxSize - 3
        );
      }
    }

    doc.setFont('courier', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(92, 92, 92);
    doc.text(wbp.id, qrX + qrBoxSize / 2, qrY + qrBoxSize + 3.5, {
      align: 'center',
    });

    // Identity Details
    const infoX = qrX + qrBoxSize + 4;
    const infoW = cardW - (infoX - x) - 3.5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(92, 92, 92);
    doc.text('Nama Warga Binaan', infoX, y + 16.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(17, 17, 17);
    const wrappedName = doc.splitTextToSize(wbp.nama, infoW).slice(0, 2);
    doc.text(wrappedName, infoX, y + 21);

    const regY = y + 21 + wrappedName.length * 4 + 1;
    doc.setFont('courier', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(64, 64, 64);
    doc.text(`Reg: ${wbp.noRegistrasi || wbp.id}`, infoX, regY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(17, 17, 17);
    doc.text(
      `Blok ${wbp.blok} · ${wbp.kamar || '-'}`,
      infoX,
      y + 39.5
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    if (wbp.status === 'Aktif') {
      doc.setTextColor(22, 91, 56);
    } else {
      doc.setTextColor(166, 30, 30);
    }
    doc.text(`Status: ${wbp.status}`, infoX, y + 44);

    // Footer Strip
    doc.setFillColor(243, 242, 238);
    doc.rect(x + 0.2, y + cardH - 6.5, cardW - 0.4, 6.3, 'F');
    doc.setDrawColor(212, 212, 207);
    doc.line(x, y + cardH - 6.5, x + cardW, y + cardH - 6.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(64, 64, 64);
    doc.text('QR Permanen (ID Unik WBP)', x + 3.5, y + cardH - 2.3);
  }

  const filename =
    cards.length === 1
      ? `kartu-qr-${cards[0].id}.pdf`
      : `kartu-qr-wbp-${cards.length}-kartu.pdf`;
  savePdfBlob(doc, filename);
}

export interface LaporanPdfInput {
  namaInstansi: string;
  periodeLabel: string;
  blokLabel: string;
  tanggalPembuatan: string;
  dateStart: string;
  dateEnd: string;
  totalTransaksi: number;
  uniqueWbpCount: number;
  uniquePhoneCount: number;
  topBlok: string;
  activeTab:
    | 'semua'
    | 'harian'
    | 'mingguan'
    | 'bulanan'
    | 'blok'
    | 'wbp'
    | 'nomor'
    | 'rincian';
  harianSummary: Array<{
    tanggal: string;
    wbpUnik: number;
    nomorUnik: number;
    total: number;
  }>;
  mingguanSummary: Array<{
    periodeLabel: string;
    wbpUnik: number;
    nomorUnik: number;
    total: number;
  }>;
  bulananSummary: Array<{
    label: string;
    wbpUnik: number;
    nomorUnik: number;
    total: number;
  }>;
  blokSummaryRows: Array<{
    blok: string;
    wbpUnik: number;
    nomorUnik: number;
    total: number;
  }>;
  wbpSummary: Array<{
    namaWbp: string;
    blok: string;
    kamar: string;
    nomorUnik: number;
    total: number;
    terakhir: string;
  }>;
  nomorSummary: Array<{
    nomorTujuan: string;
    namaPenerima: string;
    hubungan: string;
    namaWbp: string;
    total: number;
    terakhir: string;
  }>;
  reportData: TransaksiWartelsus[];
}

export function exportLaporanPdf(input: LaporanPdfInput): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = doc.internal.pageSize.getWidth();
  const marginX = 14;

  // Swiss Editorial Institutional Header
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(17, 17, 17);
  doc.text('WARTELSUS DIGITAL', marginX, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(64, 64, 64);
  doc.text(`Laporan Penggunaan Wartelsus · ${input.namaInstansi}`, marginX, 22);

  doc.setFontSize(8.5);
  doc.text(
    `Periode Laporan: ${input.periodeLabel} · ${input.blokLabel}`,
    marginX,
    27.5
  );
  doc.text(
    `Tanggal Pembuatan: ${input.tanggalPembuatan}`,
    marginX,
    32.2
  );

  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.7);
  doc.line(marginX, 35.5, pageW - marginX, 35.5);
  doc.setDrawColor(201, 42, 42);
  doc.setLineWidth(0.6);
  doc.line(marginX, 36.5, marginX + 36, 36.5);

  // Summary strip
  autoTable(doc, {
    startY: 40,
    margin: { left: marginX, right: marginX },
    head: [
      [
        'Total Transaksi',
        'WBP Unik',
        'Nomor Telepon Unik',
        'Blok Aktivitas Tertinggi',
      ],
    ],
    body: [
      [
        String(input.totalTransaksi),
        String(input.uniqueWbpCount),
        String(input.uniquePhoneCount),
        input.topBlok,
      ],
    ],
    theme: 'grid',
    styles: { lineColor: [212, 212, 207], lineWidth: 0.25 },
    headStyles: {
      fillColor: [243, 242, 238],
      textColor: [64, 64, 64],
      fontStyle: 'bold',
      fontSize: 8,
    },
    bodyStyles: {
      textColor: [17, 17, 17],
      fontStyle: 'bold',
      fontSize: 10.5,
    },
  });

  const getNextStartY = () => {
    const last = (doc as unknown as { lastAutoTable?: { finalY?: number } })
      .lastAutoTable;
    return (last?.finalY ?? 55) + 7;
  };

  const addSectionTitle = (title: string) => {
    let y = getNextStartY();
    if (y > 265) {
      doc.addPage();
      y = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(17, 17, 17);
    doc.text(title, marginX, y);
    return y + 2.5;
  };

  const show = (tab: Exclude<LaporanPdfInput['activeTab'], 'semua'>) =>
    input.activeTab === 'semua' || input.activeTab === tab;

  const pctStr = (val: number) =>
    input.totalTransaksi > 0
      ? `${((val / input.totalTransaksi) * 100).toFixed(1)}%`
      : '0.0%';

  if (show('harian') && input.harianSummary.length > 0) {
    const startY = addSectionTitle('Rekap Harian');
    autoTable(doc, {
      startY,
      margin: { left: marginX, right: marginX },
      head: [
        ['Tanggal', 'WBP Unik', 'Nomor Unik', 'Jumlah Transaksi', 'Persentase'],
      ],
      body: input.harianSummary.map((r) => [
        formatTanggalID(r.tanggal),
        String(r.wbpUnik),
        String(r.nomorUnik),
        String(r.total),
        pctStr(r.total),
      ]),
      styles: { fontSize: 8, cellPadding: 2.2, lineColor: [232, 232, 228] },
      headStyles: { fillColor: [17, 17, 17], textColor: 255 },
    });
  }

  if (show('mingguan') && input.mingguanSummary.length > 0) {
    const startY = addSectionTitle('Rekap Mingguan');
    autoTable(doc, {
      startY,
      margin: { left: marginX, right: marginX },
      head: [
        [
          'Rentang Minggu',
          'WBP Unik',
          'Nomor Unik',
          'Jumlah Transaksi',
          'Persentase',
        ],
      ],
      body: input.mingguanSummary.map((r) => [
        r.periodeLabel,
        String(r.wbpUnik),
        String(r.nomorUnik),
        String(r.total),
        pctStr(r.total),
      ]),
      styles: { fontSize: 8, cellPadding: 2.2, lineColor: [232, 232, 228] },
      headStyles: { fillColor: [17, 17, 17], textColor: 255 },
    });
  }

  if (show('bulanan') && input.bulananSummary.length > 0) {
    const startY = addSectionTitle('Rekap Bulanan');
    autoTable(doc, {
      startY,
      margin: { left: marginX, right: marginX },
      head: [
        ['Bulan', 'WBP Unik', 'Nomor Unik', 'Jumlah Transaksi', 'Persentase'],
      ],
      body: input.bulananSummary.map((r) => [
        r.label,
        String(r.wbpUnik),
        String(r.nomorUnik),
        String(r.total),
        pctStr(r.total),
      ]),
      styles: { fontSize: 8, cellPadding: 2.2, lineColor: [232, 232, 228] },
      headStyles: { fillColor: [17, 17, 17], textColor: 255 },
    });
  }

  if (show('blok')) {
    const startY = addSectionTitle('Rekapitulasi Per Blok (A-E)');
    autoTable(doc, {
      startY,
      margin: { left: marginX, right: marginX },
      head: [
        [
          'Blok Hunian',
          'WBP Unik',
          'Nomor Unik',
          'Jumlah Transaksi',
          'Persentase',
        ],
      ],
      body: [
        ...input.blokSummaryRows.map((r) => [
          `Blok ${r.blok}`,
          String(r.wbpUnik),
          String(r.nomorUnik),
          String(r.total),
          pctStr(r.total),
        ]),
        [
          'Total Keseluruhan',
          String(input.uniqueWbpCount),
          String(input.uniquePhoneCount),
          String(input.totalTransaksi),
          '100%',
        ],
      ],
      styles: { fontSize: 8, cellPadding: 2.2, lineColor: [232, 232, 228] },
      headStyles: { fillColor: [17, 17, 17], textColor: 255 },
    });
  }

  if (show('wbp') && input.wbpSummary.length > 0) {
    const startY = addSectionTitle('Rekapitulasi Per WBP');
    autoTable(doc, {
      startY,
      margin: { left: marginX, right: marginX },
      head: [
        [
          'Nama WBP',
          'Blok / Kamar',
          'Nomor Unik',
          'Jumlah Transaksi',
          'Terakhir',
        ],
      ],
      body: input.wbpSummary.map((r) => [
        r.namaWbp,
        `Blok ${r.blok} · ${r.kamar}`,
        String(r.nomorUnik),
        String(r.total),
        formatTanggalID(r.terakhir),
      ]),
      styles: { fontSize: 8, cellPadding: 2.2, lineColor: [232, 232, 228] },
      headStyles: { fillColor: [17, 17, 17], textColor: 255 },
    });
  }

  if (show('nomor') && input.nomorSummary.length > 0) {
    const startY = addSectionTitle('Rekapitulasi Per Nomor Telepon');
    autoTable(doc, {
      startY,
      margin: { left: marginX, right: marginX },
      head: [
        [
          'Nomor Telepon',
          'Pemilik Nomor',
          'Nama WBP',
          'Jumlah Transaksi',
          'Terakhir',
        ],
      ],
      body: input.nomorSummary.map((r) => [
        r.nomorTujuan,
        `${r.namaPenerima} (${r.hubungan})`,
        r.namaWbp,
        String(r.total),
        formatTanggalID(r.terakhir),
      ]),
      styles: { fontSize: 8, cellPadding: 2.2, lineColor: [232, 232, 228] },
      headStyles: { fillColor: [17, 17, 17], textColor: 255 },
    });
  }

  if (show('rincian') && input.reportData.length > 0) {
    const startY = addSectionTitle('Rincian Transaksi Periode Terpilih');
    autoTable(doc, {
      startY,
      margin: { left: marginX, right: marginX },
      head: [
        [
          'Tanggal',
          'Nama WBP',
          'Blok',
          'Nomor Telepon',
          'Pemilik Nomor',
          'Petugas',
          'Keterangan',
        ],
      ],
      body: input.reportData.map((r) => [
        formatTimestampID(r.createdAtIso, r.tanggal),
        r.namaWbp,
        `Blok ${r.blok} (${r.kamar})`,
        r.nomorTujuan,
        `${r.namaPenerima} (${r.hubungan})`,
        r.petugas,
        r.keterangan || '-',
      ]),
      styles: { fontSize: 7.5, cellPadding: 2, lineColor: [232, 232, 228] },
      headStyles: { fillColor: [17, 17, 17], textColor: 255 },
    });
  }

  const filename = `laporan-wartelsus-${input.dateStart || 'awal'}-sd-${
    input.dateEnd || 'akhir'
  }.pdf`;
  savePdfBlob(doc, filename);
}
