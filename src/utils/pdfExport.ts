import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatTanggalID, formatTimestampID } from '../utils/formatters';
import { KartuQrLayoutOption, TransaksiWartelsus, WbpRecord } from '../types';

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

interface QrLayoutMetrics {
  cols: number;
  rows: number;
  marginX: number;
  startY: number;
  colGap: number;
  rowGap: number;
  cardH: number;
  headerH: number;
  footerH: number;
  qrBoxSize: number;
  nameFontSize: number;
  metaFontSize: number;
  titleFontSize: number;
}

function getQrLayoutMetrics(layout: KartuQrLayoutOption): QrLayoutMetrics {
  if (layout === 6) {
    return {
      cols: 2,
      rows: 3,
      marginX: 13,
      startY: 23,
      colGap: 8,
      rowGap: 8,
      cardH: 79,
      headerH: 13,
      footerH: 7.5,
      qrBoxSize: 38,
      nameFontSize: 11.5,
      metaFontSize: 8.2,
      titleFontSize: 9,
    };
  }
  if (layout === 10) {
    return {
      cols: 2,
      rows: 5,
      marginX: 12,
      startY: 21,
      colGap: 7,
      rowGap: 5,
      cardH: 48,
      headerH: 9,
      footerH: 5.5,
      qrBoxSize: 22,
      nameFontSize: 8.5,
      metaFontSize: 6.8,
      titleFontSize: 7.2,
    };
  }
  // Default: 8 kartu / lembar A4 (2 x 4)
  return {
    cols: 2,
    rows: 4,
    marginX: 13,
    startY: 23,
    colGap: 8,
    rowGap: 7,
    cardH: 56,
    headerH: 10.5,
    footerH: 6.5,
    qrBoxSize: 27,
    nameFontSize: 9.5,
    metaFontSize: 7.5,
    titleFontSize: 8,
  };
}

export async function exportKartuQrPdf(
  cards: WbpRecord[],
  namaInstansi: string,
  layoutPerPage: KartuQrLayoutOption = 8
): Promise<void> {
  if (cards.length === 0) return;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const m = getQrLayoutMetrics(layoutPerPage);
  const pageW = doc.internal.pageSize.getWidth();
  const cardW = (pageW - m.marginX * 2 - m.colGap * (m.cols - 1)) / m.cols;
  const cardsPerPage = m.cols * m.rows;
  const totalPages = Math.ceil(cards.length / cardsPerPage);

  const drawPageHeader = (pageNum: number) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(17, 17, 17);
    doc.text('WARTELSUS DIGITAL — KARTU IDENTITAS QR WBP', m.marginX, 12.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(92, 92, 92);
    doc.text(
      `${namaInstansi} · Layout ${cardsPerPage}/A4 · Hal. ${pageNum}/${totalPages}`,
      pageW - m.marginX,
      12.5,
      { align: 'right' }
    );

    doc.setDrawColor(17, 17, 17);
    doc.setLineWidth(0.5);
    doc.line(m.marginX, 15.8, pageW - m.marginX, 15.8);
  };

  drawPageHeader(1);

  for (let i = 0; i < cards.length; i++) {
    if (i > 0 && i % cardsPerPage === 0) {
      doc.addPage();
      drawPageHeader(Math.floor(i / cardsPerPage) + 1);
    }

    const wbp = cards[i];
    const indexOnPage = i % cardsPerPage;
    const col = indexOnPage % m.cols;
    const row = Math.floor(indexOnPage / m.cols);
    const x = m.marginX + col * (cardW + m.colGap);
    const y = m.startY + row * (m.cardH + m.rowGap);

    // Outer sharp Swiss card surface & ink border
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(17, 17, 17);
    doc.setLineWidth(0.35);
    doc.rect(x, y, cardW, m.cardH, 'FD');

    // Ink Black Header Strip + Swiss Vermilion Accent Rule
    doc.setFillColor(17, 17, 17);
    doc.rect(x, y, cardW, m.headerH, 'F');
    doc.setFillColor(201, 42, 42);
    doc.rect(x, y + m.headerH, cardW, 0.8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(m.titleFontSize);
    doc.setTextColor(255, 255, 255);
    doc.text('WARTELSUS DIGITAL', x + 3.5, y + m.headerH * 0.48);

    if (layoutPerPage !== 10) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.2);
      doc.setTextColor(212, 212, 207);
      doc.text('Kartu Identitas QR', x + 3.5, y + m.headerH * 0.8);
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.4);
      doc.setTextColor(212, 212, 207);
      doc.text('Identitas QR', x + 3.5, y + m.headerH * 0.83);
    }

    doc.setFont('courier', 'bold');
    doc.setFontSize(layoutPerPage === 10 ? 6.6 : 7.5);
    doc.setTextColor(255, 255, 255);
    doc.text(wbp.id, x + cardW - 3.5, y + m.headerH * 0.62, { align: 'right' });

    // QR Code Image
    const qrX = x + 3.5;
    const qrY = y + m.headerH + (layoutPerPage === 10 ? 2.6 : 3.8);
    doc.setDrawColor(17, 17, 17);
    doc.setFillColor(255, 255, 255);
    doc.rect(qrX, qrY, m.qrBoxSize, m.qrBoxSize, 'FD');

    const svgEl = document.getElementById(`qr-svg-${wbp.id}`);
    if (svgEl instanceof SVGElement) {
      const pngDataUrl = await svgElementToPngDataUrl(svgEl, 320);
      if (pngDataUrl) {
        doc.addImage(
          pngDataUrl,
          'PNG',
          qrX + 1.2,
          qrY + 1.2,
          m.qrBoxSize - 2.4,
          m.qrBoxSize - 2.4
        );
      }
    }

    doc.setFont('courier', 'normal');
    doc.setFontSize(layoutPerPage === 10 ? 5.6 : 6.4);
    doc.setTextColor(92, 92, 92);
    doc.text(
      wbp.id,
      qrX + m.qrBoxSize / 2,
      qrY + m.qrBoxSize + (layoutPerPage === 10 ? 2.8 : 3.5),
      { align: 'center' }
    );

    // Identity Details
    const infoX = qrX + m.qrBoxSize + 3.8;
    const infoW = cardW - (infoX - x) - 3.5;
    const topInfoY = qrY + (layoutPerPage === 10 ? 2.2 : 3);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(layoutPerPage === 10 ? 5.8 : 6.8);
    doc.setTextColor(92, 92, 92);
    doc.text('Nama Warga Binaan', infoX, topInfoY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(m.nameFontSize);
    doc.setTextColor(17, 17, 17);
    const wrappedName = doc.splitTextToSize(wbp.nama, infoW).slice(0, 2);
    const nameY = topInfoY + (layoutPerPage === 10 ? 3.8 : 4.6);
    doc.text(wrappedName, infoX, nameY);

    const lineStep = layoutPerPage === 10 ? 3.5 : layoutPerPage === 6 ? 5 : 4.1;
    const regY = nameY + wrappedName.length * lineStep + (layoutPerPage === 10 ? 0.8 : 1.5);
    doc.setFont('courier', 'normal');
    doc.setFontSize(layoutPerPage === 10 ? 6.2 : 7.1);
    doc.setTextColor(64, 64, 64);
    doc.text(`Reg: ${wbp.noRegistrasi || wbp.id}`, infoX, regY);

    const blokY = regY + (layoutPerPage === 10 ? 4.2 : layoutPerPage === 6 ? 8 : 6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(m.metaFontSize);
    doc.setTextColor(17, 17, 17);
    doc.text(`Blok ${wbp.blok} · ${wbp.kamar || '-'}`, infoX, blokY);

    const statusY = blokY + (layoutPerPage === 10 ? 3.8 : 4.8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(layoutPerPage === 10 ? 6.4 : 7.5);
    if (wbp.status === 'Aktif') {
      doc.setTextColor(22, 91, 56);
    } else {
      doc.setTextColor(166, 30, 30);
    }
    doc.text(`Status: ${wbp.status}`, infoX, statusY);

    // Footer Strip
    doc.setFillColor(243, 242, 238);
    doc.rect(x + 0.2, y + m.cardH - m.footerH, cardW - 0.4, m.footerH - 0.2, 'F');
    doc.setDrawColor(212, 212, 207);
    doc.line(x, y + m.cardH - m.footerH, x + cardW, y + m.cardH - m.footerH);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(layoutPerPage === 10 ? 5.6 : 6.4);
    doc.setTextColor(64, 64, 64);
    doc.text(
      'QR Permanen (ID Unik WBP)',
      x + 3.5,
      y + m.cardH - m.footerH * 0.34
    );

    if (layoutPerPage === 6) {
      doc.setFont('courier', 'normal');
      doc.setFontSize(6.2);
      doc.setTextColor(92, 92, 92);
      doc.text(
        namaInstansi.slice(0, 32),
        x + cardW - 3.5,
        y + m.cardH - m.footerH * 0.34,
        { align: 'right' }
      );
    }
  }

  const filename =
    cards.length === 1
      ? `kartu-qr-${cards[0].id}.pdf`
      : `kartu-qr-wbp-${cards.length}-layout${cardsPerPage}.pdf`;
  savePdfBlob(doc, filename);
}

export interface LaporanOfficialMeta {
  instansiInduk?: string;
  alamatInstansi?: string;
  kotaInstansi?: string;
  kontakInstansi?: string;
  nomorDokumen?: string;
  tanggalSurat?: string;
  jabatanPetugas?: string;
  namaPetugas?: string;
  nipPetugas?: string;
  jabatanPejabat?: string;
  namaPejabat?: string;
  nipPejabat?: string;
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
  officialMeta?: LaporanOfficialMeta;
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
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const meta = input.officialMeta || {};

  // --- Official Institutional Letterhead (Kop Instansi Lengkap) ---
  let cursorY = 12;

  if (meta.instansiInduk && meta.instansiInduk.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(64, 64, 64);
    const parentLines = doc
      .splitTextToSize(meta.instansiInduk.trim().toUpperCase(), pageW - marginX * 2)
      .slice(0, 2);
    doc.text(parentLines, pageW / 2, cursorY, { align: 'center' });
    cursorY += parentLines.length * 4;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(17, 17, 17);
  doc.text(input.namaInstansi.toUpperCase(), pageW / 2, cursorY + 1, {
    align: 'center',
  });
  cursorY += 5.5;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(64, 64, 64);
  const subParts = [
    meta.alamatInstansi?.trim(),
    meta.kontakInstansi?.trim(),
  ].filter(Boolean);
  if (subParts.length > 0) {
    doc.text(subParts.join(' · '), pageW / 2, cursorY, { align: 'center' });
    cursorY += 4.2;
  }

  // Double Swiss editorial rule under letterhead
  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.9);
  doc.line(marginX, cursorY, pageW - marginX, cursorY);
  doc.setDrawColor(201, 42, 42);
  doc.setLineWidth(0.45);
  doc.line(marginX, cursorY + 1.1, pageW - marginX, cursorY + 1.1);
  cursorY += 7;

  // Report title & document metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(17, 17, 17);
  doc.text('LAPORAN PENGGUNAAN WARTELSUS DIGITAL', pageW / 2, cursorY, {
    align: 'center',
  });
  cursorY += 4.8;

  if (meta.nomorDokumen && meta.nomorDokumen.trim()) {
    doc.setFont('courier', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(64, 64, 64);
    doc.text(`Nomor: ${meta.nomorDokumen.trim()}`, pageW / 2, cursorY, {
      align: 'center',
    });
    cursorY += 4.8;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(92, 92, 92);
  doc.text(
    `Periode: ${input.periodeLabel} · ${input.blokLabel}`,
    marginX,
    cursorY
  );
  doc.text(
    `Dicetak: ${input.tanggalPembuatan}`,
    pageW - marginX,
    cursorY,
    { align: 'right' }
  );
  cursorY += 4;

  // Summary strip
  autoTable(doc, {
    startY: cursorY,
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
    return (last?.finalY ?? cursorY + 18) + 7;
  };

  const addSectionTitle = (title: string) => {
    let y = getNextStartY();
    if (y > 265) {
      doc.addPage();
      y = 18;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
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
    const startY = addSectionTitle('Rekapitulasi Per Blok');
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

  // --- Official Signature Block (Blok Tanda Tangan Siap Cetak) ---
  let sigY = getNextStartY() + 8;
  const sigBlockHeight = 46;
  if (sigY + sigBlockHeight > pageH - 12) {
    doc.addPage();
    sigY = 24;
  }

  const colWidth = (pageW - marginX * 2) / 2;
  const leftCenter = marginX + colWidth * 0.5;
  const rightCenter = marginX + colWidth * 1.5;

  const kota = meta.kotaInstansi?.trim() || '';
  const tglSurat =
    meta.tanggalSurat?.trim() ||
    new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(17, 17, 17);

  // Place & date on right column
  doc.text(kota ? `${kota}, ${tglSurat}` : tglSurat, rightCenter, sigY, {
    align: 'center',
  });

  // Role labels
  const labelY = sigY + 5.5;
  doc.text(
    meta.jabatanPetugas?.trim() || 'Petugas Wartelsus',
    leftCenter,
    labelY,
    { align: 'center' }
  );
  doc.text(
    `Mengetahui, ${meta.jabatanPejabat?.trim() || 'Pejabat Penanggung Jawab'}`,
    rightCenter,
    labelY,
    { align: 'center' }
  );

  // Signature lines & names
  const nameY = labelY + 24;
  const leftName = meta.namaPetugas?.trim() || '__________________________';
  const rightName = meta.namaPejabat?.trim() || '__________________________';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(leftName, leftCenter, nameY, { align: 'center' });
  doc.text(rightName, rightCenter, nameY, { align: 'center' });

  doc.setDrawColor(17, 17, 17);
  doc.setLineWidth(0.35);
  doc.line(leftCenter - 32, nameY + 1.2, leftCenter + 32, nameY + 1.2);
  doc.line(rightCenter - 32, nameY + 1.2, rightCenter + 32, nameY + 1.2);

  doc.setFont('courier', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(92, 92, 92);
  doc.text(
    `NIP. ${meta.nipPetugas?.trim() || '____________________'}`,
    leftCenter,
    nameY + 5.2,
    { align: 'center' }
  );
  doc.text(
    `NIP. ${meta.nipPejabat?.trim() || '____________________'}`,
    rightCenter,
    nameY + 5.2,
    { align: 'center' }
  );

  // Subtle footer with page numbers on every page
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFont('courier', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(115, 115, 115);
    const leftFooter = meta.nomorDokumen?.trim()
      ? `Dok: ${meta.nomorDokumen.trim()}`
      : 'Wartelsus Digital';
    doc.text(leftFooter, marginX, pageH - 7);
    doc.text(`Halaman ${p} dari ${pageCount}`, pageW - marginX, pageH - 7, {
      align: 'right',
    });
  }

  const filename = `laporan-wartelsus-${input.dateStart || 'awal'}-sd-${
    input.dateEnd || 'akhir'
  }.pdf`;
  savePdfBlob(doc, filename);
}
