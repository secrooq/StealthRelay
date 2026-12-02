/**
 * src/lib/reportPdf.ts
 * Zero-dependency vector PDF-1.4 report exporter using built-in Helvetica fonts.
 * Produces real, multi-page, text-selectable PDF reports directly in the browser.
 */

export interface PdfReportMetric {
  label: string;
  value: string;
}

export interface PdfReportSection {
  heading: string;
  columns: Array<{ label: string; widthChars: number }>;
  rows: string[][];
  emptyText?: string;
}

export interface StructuredPdfReportInput {
  filename: string;
  title: string;
  subtitle: string;
  metrics: PdfReportMetric[];
  sections: PdfReportSection[];
}

function toAscii(value: string): string {
  return String(value ?? '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfText(value: string): string {
  return toAscii(value)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function padCell(value: string, widthChars: number): string {
  const clean = toAscii(value);
  if (clean.length > widthChars) {
    return widthChars > 3 ? `${clean.slice(0, widthChars - 3)}...` : clean.slice(0, widthChars);
  }
  return clean.padEnd(widthChars, ' ');
}

interface DrawLine {
  text: string;
  size: number;
  bold: boolean;
  spacingAfter: number;
  gray?: number;
}

export function downloadStructuredReportPdf(input: StructuredPdfReportInput): void {
  const lines: DrawLine[] = [];

  lines.push({
    text: 'STEALTHRELAY • ZERO-KNOWLEDGE OPERATIONS REPORT',
    size: 8.5,
    bold: true,
    spacingAfter: 12,
    gray: 0.45,
  });
  lines.push({ text: input.title, size: 17, bold: true, spacingAfter: 16 });
  lines.push({
    text: `${input.subtitle}  |  Generated: ${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC`,
    size: 9,
    bold: false,
    spacingAfter: 18,
    gray: 0.35,
  });

  if (input.metrics.length > 0) {
    lines.push({ text: 'EXECUTIVE SUMMARY', size: 10, bold: true, spacingAfter: 13 });
    for (const metric of input.metrics) {
      lines.push({
        text: `${metric.label}: ${metric.value}`,
        size: 9.5,
        bold: false,
        spacingAfter: 13,
      });
    }
    lines.push({ text: '', size: 8, bold: false, spacingAfter: 8 });
  }

  for (const section of input.sections) {
    lines.push({ text: section.heading.toUpperCase(), size: 10.5, bold: true, spacingAfter: 14 });
    if (section.rows.length === 0) {
      lines.push({
        text: section.emptyText || 'No records recorded for this section.',
        size: 9,
        bold: false,
        spacingAfter: 14,
        gray: 0.45,
      });
    } else {
      const headerRow = section.columns.map((c) => padCell(c.label, c.widthChars)).join(' | ');
      lines.push({ text: headerRow, size: 8, bold: true, spacingAfter: 11, gray: 0.2 });
      lines.push({
        text: '-'.repeat(Math.min(104, headerRow.length)),
        size: 8,
        bold: false,
        spacingAfter: 10,
        gray: 0.65,
      });
      for (const row of section.rows) {
        const lineText = section.columns
          .map((c, idx) => padCell(row[idx] ?? '', c.widthChars))
          .join(' | ');
        lines.push({ text: lineText, size: 7.8, bold: false, spacingAfter: 11 });
      }
    }
    lines.push({ text: '', size: 8, bold: false, spacingAfter: 10 });
  }

  // Paginate lines cleanly across Letter portrait pages (612 x 792 pt)
  const pageW = 612;
  const pageH = 792;
  const marginX = 42;
  const startY = 748;
  const bottomY = 48;

  const pages: string[] = [];
  let currentCmds: string[] = [];
  let cursorY = startY;

  for (const line of lines) {
    if (cursorY < bottomY) {
      pages.push(currentCmds.join('\n'));
      currentCmds = [];
      cursorY = startY;
    }
    if (line.text) {
      const fontKey = line.bold ? '/F2' : '/F1';
      const grayVal = typeof line.gray === 'number' ? line.gray : 0.08;
      currentCmds.push(
        `BT ${fontKey} ${line.size} Tf ${grayVal.toFixed(2)} g ${marginX} ${cursorY.toFixed(1)} Td (${escapePdfText(line.text)}) Tj ET`
      );
    }
    cursorY -= line.spacingAfter;
  }
  if (currentCmds.length > 0 || pages.length === 0) {
    pages.push(currentCmds.join('\n'));
  }

  // Build PDF object table cleanly:
  // 1: Catalog, 2: Pages, 3: Helvetica (/F1), 4: Helvetica-Bold (/F2),
  // 5.. : Page + Content objects pairs
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0];
  let byteLen = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    chunks.push(b);
    byteLen += b.length;
  };

  pushStr('%PDF-1.4\n');

  const pageObjIds: number[] = [];
  let nextObjId = 5;
  for (let i = 0; i < pages.length; i++) {
    pageObjIds.push(nextObjId);
    nextObjId += 2;
  }

  offsets.push(byteLen);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets.push(byteLen);
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`);

  offsets.push(byteLen);
  pushStr('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');

  offsets.push(byteLen);
  pushStr('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n');

  for (let i = 0; i < pages.length; i++) {
    const pageObjId = pageObjIds[i];
    const contentObjId = pageObjId + 1;
    const footerCmd = `BT /F1 8 Tf 0.50 g ${marginX} 26 Td (Page ${i + 1} of ${pages.length}  |  Confidential Administrative Report) Tj ET`;
    const streamStr = `${pages[i]}\n${footerCmd}\n`;

    offsets.push(byteLen);
    pushStr(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`
    );

    offsets.push(byteLen);
    pushStr(`${contentObjId} 0 obj\n<< /Length ${streamStr.length} >>\nstream\n${streamStr}endstream\nendobj\n`);
  }

  const totalObjs = nextObjId;
  const xrefPos = byteLen;
  pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
  for (let i = 1; i < totalObjs; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  const blob = new Blob(chunks as BlobPart[], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = input.filename.endsWith('.pdf') ? input.filename : `${input.filename}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}
