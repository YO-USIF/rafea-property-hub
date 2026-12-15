import { displayPaymentDate } from './paymentSchedule';
import { installmentTotals, type Installment } from './extractInstallments';
import { companyInfo } from './contractPrint';
import type { ContractorWork } from './contractorDues';

const HEADERS = ['م', 'المقاول', 'رقم المستخلص', 'التاريخ', 'المشروع', 'بيان الأعمال', 'قيمة المستخلص', 'الدفعات المعمّدة', 'المدفوع', 'المتبقي'];
const MONEY = '#,##0.00 "ر.س"';
const NAVY = 'FF1F3A5F', GOLD = 'FFB8862B', LIGHT = 'FFF3F6FA', LINE = 'FFC9D1DB';
const HEADER_ROW = 10;
type Key = 'total' | 'paid' | 'remaining';

/** Same content as the printed contractor payments report, as one right-to-left sheet grouped by contractor under the company letterhead. */
export async function contractorPaymentsWorkbook(works: ContractorWork[], contractor?: string) {
  const { Workbook } = await import('exceljs');
  const company = companyInfo.tamlik;
  const wb = new Workbook();
  wb.creator = company.name;
  const ws = wb.addWorksheet('دفعات المقاولين', {
    views: [{ rightToLeft: true, state: 'frozen', ySplit: HEADER_ROW, showGridLines: false }],
    pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: `${HEADER_ROW}:${HEADER_ROW}`, horizontalCentered: true, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.6, header: 0.2, footer: 0.3 } },
    headerFooter: { oddFooter: `&C${company.name} — صفحة &P من &N` },
  });
  ws.columns = [6, 26, 18, 13, 24, 42, 20, 34, 20, 20].map(width => ({ width }));
  const fill = (argb: string) => ({ type: 'pattern' as const, pattern: 'solid' as const, fgColor: { argb } });
  const thin = { style: 'thin' as const, color: { argb: LINE } };
  const border = { top: thin, bottom: thin, left: thin, right: thin };
  const band = (row: number, text: string, style: { size: number; bold?: boolean; color?: string; bg?: string; height: number }) => {
    ws.mergeCells(row, 1, row, 10);
    const c = ws.getCell(row, 1);
    c.value = text;
    c.font = { name: 'Arial', size: style.size, bold: style.bold, color: { argb: style.color || 'FF17212B' } };
    c.alignment = { horizontal: 'center', vertical: 'middle', readingOrder: 'rtl' };
    if (style.bg) c.fill = fill(style.bg);
    ws.getRow(row).height = style.height;
  };

  // Letterhead
  band(1, company.name, { size: 18, bold: true, color: 'FFFFFFFF', bg: NAVY, height: 34 });
  band(2, [company.address, company.cr && `سجل تجاري: ${company.cr}`].filter(Boolean).join('  •  '), { size: 10, color: 'FFFFFFFF', bg: NAVY, height: 20 });
  band(3, '', { size: 4, bg: GOLD, height: 5 });
  band(4, `كشف دفعات المقاولين — ${contractor || 'كل المقاولين'}`, { size: 14, bold: true, color: NAVY, height: 28 });
  band(5, `تاريخ الإصدار: ${new Date().toLocaleDateString('en-GB')}   •   عدد المستخلصات غير المدفوعة: ${works.length}`, { size: 10, color: 'FF5B6775', height: 18 });

  // Summary cards
  const all = works.map(w => installmentTotals(w));
  const grand = (k: Key) => all.reduce((a, t) => a + t[k], 0);
  ([['قيمة المستخلصات', 'total', NAVY, 1, 4], ['المدفوع (دفعات معمّدة)', 'paid', 'FF166534', 5, 7], ['المتبقي المستحق', 'remaining', 'FF9A1C1C', 8, 10]] as const).forEach(([label, k, color, from, to]) => {
    ws.mergeCells(7, from, 7, to); ws.mergeCells(8, from, 8, to);
    const l = ws.getCell(7, from), v = ws.getCell(8, from);
    l.value = label; l.font = { name: 'Arial', size: 10, color: { argb: 'FF5B6775' } };
    v.value = grand(k); v.numFmt = MONEY; v.font = { name: 'Arial', size: 14, bold: true, color: { argb: color } };
    for (const r of [7, 8]) for (let c = from; c <= to; c++) {
      const cell = ws.getCell(r, c);
      cell.fill = fill(LIGHT); cell.alignment = { horizontal: 'center', vertical: 'middle', readingOrder: 'rtl' };
      cell.border = { top: r === 7 ? thin : undefined, bottom: r === 8 ? thin : undefined, left: thin, right: thin };
    }
  });
  ws.getRow(7).height = 20; ws.getRow(8).height = 26;

  // Table
  const head = ws.getRow(HEADER_ROW);
  head.values = HEADERS; head.height = 26;
  head.eachCell(c => { c.font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = fill(NAVY); c.border = border; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true, readingOrder: 'rtl' }; });
  const styleRow = (rowNo: number, opts: { bold?: boolean; bg?: string; color?: string }) => {
    for (let col = 1; col <= 10; col++) {
      const c = ws.getCell(rowNo, col);
      const money = [7, 9, 10].includes(col);
      c.font = { name: 'Arial', size: 10, bold: opts.bold || col === 10, color: { argb: opts.color || (col === 9 ? 'FF166534' : col === 10 ? 'FF9A1C1C' : 'FF17212B') } };
      if (opts.bg) c.fill = fill(opts.bg);
      c.border = border;
      c.alignment = { horizontal: money ? 'left' : [1, 3, 4].includes(col) ? 'center' : 'right', vertical: 'middle', wrapText: true, readingOrder: 'rtl' };
      if (money) c.numFmt = MONEY;
    }
  };
  const names = [...new Set(works.map(w => w.contractor_name.trim()))].sort((a, b) => a.localeCompare(b, 'ar'));
  const subtotalRows: number[] = [];
  for (const name of names) {
    const docs = works.filter(w => w.contractor_name.trim() === name).map(w => ({ w, t: installmentTotals(w) }));
    const first = ws.rowCount + 1;
    docs.forEach(({ w, t }, i) => {
      const approved: Installment[] = w.payment_type === 'دفعات' && Array.isArray(w.installments_approvals) ? (w.installments_approvals as Installment[]).filter(p => p.approved) : [];
      const payments = approved.map(p => `دفعة ${p.index}: ${Number(p.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}${p.approved_at ? ` — ${new Date(p.approved_at).toLocaleDateString('en-GB')}` : ''}`).join('\n');
      const row = ws.addRow([i + 1, name, String(w.number), displayPaymentDate(w.date), w.project_name || '—', w.description || '—', t.total === 0 ? 'لم تُحدَّد بعد' : t.total, payments || '—', t.paid, t.total === 0 ? '—' : t.remaining]);
      styleRow(row.number, { bg: i % 2 ? LIGHT : undefined });
    });
    const last = ws.rowCount;
    const f = (col: string, k: Key) => ({ formula: `SUM(${col}${first}:${col}${last})`, result: docs.reduce((a, d) => a + d.t[k], 0) });
    const row = ws.addRow(['', '', '', '', '', '', f('G', 'total'), '', f('I', 'paid'), f('J', 'remaining')]);
    ws.mergeCells(row.number, 1, row.number, 6);
    ws.getCell(row.number, 1).value = `إجمالي ${name} (${docs.length} مستخلص)`;
    styleRow(row.number, { bold: true, bg: 'FFE3E9F1' });
    row.height = 22;
    subtotalRows.push(row.number);
  }
  if (names.length > 1) {
    const f = (col: string, k: Key) => ({ formula: subtotalRows.map(r => `${col}${r}`).join('+'), result: grand(k) });
    const row = ws.addRow(['', '', '', '', '', '', f('G', 'total'), '', f('I', 'paid'), f('J', 'remaining')]);
    ws.mergeCells(row.number, 1, row.number, 6);
    ws.getCell(row.number, 1).value = 'الإجمالي الكلي';
    styleRow(row.number, { bold: true, bg: NAVY, color: 'FFFFFFFF' });
    row.height = 24;
  }
  return wb;
}

export async function exportContractorPaymentsExcel(works: ContractorWork[], contractor?: string) {
  const wb = await contractorPaymentsWorkbook(works, contractor);
  const blob = new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `دفعات-${(contractor || 'كل-المقاولين').replace(/[\\/:*?"<>|]/g, '-')}-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
