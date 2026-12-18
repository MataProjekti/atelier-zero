import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import type { B2BQuoteItemDto } from '@atelier-zero/shared-types';

export interface QuotePdfInput {
  quoteNumber: string;
  title: string | null;
  status: string;
  createdAt: Date;
  validUntil: Date | null;
  currency: string;
  subtotal: number;
  discountRate: number;
  discountAmount: number;
  total: number;
  notes: string | null;
  items: B2BQuoteItemDto[];
  companyName: string;
  contactName: string | null;
  email: string;
  vatNumber: string | null;
  projectName: string | null;
}

const INK = rgb(0.067, 0.071, 0.078);
const MUTED = rgb(0.42, 0.43, 0.46);
const LINE = rgb(0.78, 0.77, 0.73);
const PAPER = rgb(0.95, 0.94, 0.91);
const ELECTRIC = rgb(0.12, 0.29, 1);

/** Replace characters that the PDF standard fonts (WinAnsi) cannot encode. */
function clean(text: string): string {
  return text
    .replace(/[\u2212\u2013]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/[^\x00-\xFF\u20AC\u201A\u0192\u201E\u2020\u2021\u02C6\u2030\u0160\u2039\u0152\u017D\u2022\u02DC\u2122\u0161\u203A\u0153\u017E\u0178]/g, '?');
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = clean(text).replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(test, size) > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : [''];
}

function money(amount: number, currency: string): string {
  return `${currency} ${amount.toLocaleString('en-IE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(date: Date | null): string {
  if (!date) return '—';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export async function buildQuotePdf(input: QuotePdfInput): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`ATELIER ZERO — Quotation ${input.quoteNumber}`);
  doc.setAuthor('ATELIER ZERO');
  doc.setSubject('B2B quotation for configured architectural objects');

  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const italic = await doc.embedFont(StandardFonts.TimesRomanItalic);

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const margin = 46;
  const contentWidth = pageWidth - margin * 2;

  let page: PDFPage = doc.addPage([pageWidth, pageHeight]);
  let y = pageHeight - 52;

  const drawText = (text: string, x: number, yPos: number, size: number, font: PDFFont = regular, color = INK) => {
    page.drawText(clean(text), { x, y: yPos, size, font, color });
  };

  const drawHeaderStrip = () => {
    drawText('ATELIER ZERO', margin, y, 11, bold);
    drawText('STUDIO FOR LIGHT, FORM AND OBJECT', pageWidth - margin - 158, y + 1, 6.5, regular, MUTED);
    y -= 12;
    page.drawLine({ start: { x: margin, y }, end: { x: pageWidth - margin, y }, thickness: 1, color: INK });
    y -= 34;
    drawText('Quotation', margin, y, 34, regular);
    y -= 16;
    drawText('PRIVATE COMMISSION · ARCHITECT & STUDIO PROGRAMME', margin, y, 7, regular, MUTED);
    drawText(input.quoteNumber, pageWidth - margin - bold.widthOfTextAtSize(input.quoteNumber, 10), y + 20, 10, bold, ELECTRIC);
    y -= 28;
  };

  const drawTableHead = () => {
    page.drawRectangle({ x: margin, y: y - 6, width: contentWidth, height: 22, color: PAPER });
    drawText('OBJECT / CONFIGURATION', margin + 8, y, 7, bold, MUTED);
    drawText('QTY', 322, y, 7, bold, MUTED);
    drawText('LIST', 362, y, 7, bold, MUTED);
    drawText('B2B UNIT', 430, y, 7, bold, MUTED);
    drawText('LINE TOTAL', 504, y, 7, bold, MUTED);
    y -= 22;
  };

  const drawFooter = (pageNumber: number) => {
    page.drawLine({ start: { x: margin, y: 44 }, end: { x: pageWidth - margin, y: 44 }, thickness: 0.6, color: LINE });
    drawText('ATELIER ZERO · Rua das Janelas Verdes 00, Lisbon · studio@atelierzero.studio', margin, 32, 6.5, regular, MUTED);
    drawText(`${pageNumber}`, pageWidth - margin - 8, 32, 7, regular, MUTED);
  };

  drawHeaderStrip();

  // Client + meta
  const metaTop = y;
  drawText('PREPARED FOR', margin, y, 7, bold, MUTED);
  y -= 15;
  drawText(input.companyName, margin, y, 12, bold);
  y -= 14;
  if (input.contactName) {
    drawText(input.contactName, margin, y, 9, regular, MUTED);
    y -= 12;
  }
  drawText(input.email, margin, y, 9, regular, MUTED);
  if (input.vatNumber) {
    y -= 12;
    drawText(`VAT ${input.vatNumber}`, margin, y, 8, regular, MUTED);
  }

  const rightX = 356;
  let ry = metaTop;
  drawText('ISSUED', rightX, ry, 7, bold, MUTED);
  drawText(formatDate(input.createdAt), rightX + 64, ry, 9, regular);
  ry -= 16;
  drawText('VALID UNTIL', rightX, ry, 7, bold, MUTED);
  drawText(formatDate(input.validUntil), rightX + 64, ry, 9, regular);
  ry -= 16;
  drawText('STATUS', rightX, ry, 7, bold, MUTED);
  drawText(input.status, rightX + 64, ry, 9, bold, ELECTRIC);
  if (input.projectName) {
    ry -= 16;
    drawText('PROJECT', rightX, ry, 7, bold, MUTED);
    drawText(input.projectName.slice(0, 36), rightX + 64, ry, 9, regular);
  }

  y = Math.min(y, ry) - 30;
  if (input.title) {
    drawText(input.title, margin, y, 14, italic, INK);
    y -= 22;
  }

  drawTableHead();

  // Items
  let grandQuantity = 0;
  input.items.forEach((item) => {
    const summaryLines = wrapText(item.configurationSummary || 'Standard configuration', regular, 7.5, 240);
    const productLines = wrapText(item.productName, bold, 10, 240);
    const rowHeight = 16 + productLines.length * 12 + summaryLines.length * 10 + 12;

    if (y - rowHeight < 150) {
      drawFooter(doc.getPageCount());
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - 56;
      drawText('ATELIER ZERO — QUOTATION CONTINUED', margin, y, 8, bold, MUTED);
      y -= 24;
      drawTableHead();
    }

    let ty = y;
    for (const line of productLines) {
      drawText(line, margin + 8, ty, 10, bold);
      ty -= 12;
    }
    for (const line of summaryLines) {
      drawText(line, margin + 8, ty, 7.5, regular, MUTED);
      ty -= 10;
    }
    drawText(String(item.quantity), 322, y, 9, regular);
    drawText(money(item.listUnitPrice, input.currency), 362, y, 8.5, regular, MUTED);
    drawText(money(item.b2bUnitPrice, input.currency), 430, y, 8.5, regular);
    drawText(money(item.lineTotal, input.currency), 504, y, 9, bold);
    grandQuantity += item.quantity;
    y = ty - 10;
    page.drawLine({ start: { x: margin, y }, end: { x: pageWidth - margin, y }, thickness: 0.5, color: LINE });
    y -= 14;
  });

  // Totals
  if (y < 190) {
    drawFooter(doc.getPageCount());
    page = doc.addPage([pageWidth, pageHeight]);
    y = pageHeight - 60;
  }
  const totalsX = 356;
  const drawTotalRow = (label: string, value: string, isFinal = false) => {
    if (isFinal) {
      page.drawLine({ start: { x: totalsX, y: y + 12 }, end: { x: pageWidth - margin, y: y + 12 }, thickness: 1, color: INK });
      drawText(label, totalsX, y, 9, bold);
      drawText(value, pageWidth - margin - bold.widthOfTextAtSize(value, 13), y - 3, 13, bold);
      y -= 26;
    } else {
      drawText(label, totalsX, y, 9, regular, MUTED);
      drawText(value, pageWidth - margin - regular.widthOfTextAtSize(value, 9), y, 9, regular);
      y -= 16;
    }
  };
  drawText(`OBJECTS · ${grandQuantity} UNIT${grandQuantity === 1 ? '' : 'S'}`, margin, y, 7, bold, MUTED);
  drawTotalRow('Trade subtotal', money(input.subtotal, input.currency));
  drawTotalRow(`Studio partner discount (${Math.round(input.discountRate * 100)}%)`, `- ${money(input.discountAmount, input.currency)}`);
  drawTotalRow('Total (excl. VAT & delivery)', money(input.total, input.currency), true);

  if (input.notes) {
    const notesLines = wrapText(input.notes, regular, 8.5, contentWidth - 16);
    const notesHeight = 28 + notesLines.length * 11;
    if (y - notesHeight < 70) {
      drawFooter(doc.getPageCount());
      page = doc.addPage([pageWidth, pageHeight]);
      y = pageHeight - 60;
    }
    y -= 8;
    drawText('NOTES', margin, y, 7, bold, MUTED);
    y -= 14;
    for (const line of notesLines) {
      drawText(line, margin, y, 8.5, regular, INK);
      y -= 11;
    }
  }

  y -= 16;
  drawText('Quotation generated by the ATELIER ZERO studio system. Prices are derived from server-validated 3D configurations and include partner pricing at the rate shown above.', margin, y, 7, regular, MUTED);
  drawFooter(doc.getPageCount());

  return doc.save();
}
