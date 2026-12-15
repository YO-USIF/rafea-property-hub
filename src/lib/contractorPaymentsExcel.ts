import { displayPaymentDate } from './paymentSchedule';
import { installmentTotals, type Installment } from './extractInstallments';
import type { ContractorWork } from './contractorDues';

const HEADERS = ['م', 'المقاول', 'رقم المستخلص', 'التاريخ', 'بيان الأعمال', 'قيمة المستخلص', 'الدفعات المعمّدة', 'المدفوع', 'المتبقي'];
const MONEY = '#,##0.00';

/** Same content as the printed contractor payments report, as one right-to-left sheet grouped by contractor. */
export async function contractorPaymentsWorkbook(works: ContractorWork[]) {
  const { Workbook } = await import('exceljs');
  const wb = new Workbook();
  const ws = wb.addWorksheet('دفعات المقاولين', { views: [{ rightToLeft: true, state: 'frozen', ySplit: 1 }], pageSetup: { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  ws.columns = [6, 26, 18, 13, 48, 18, 34, 18, 18].map(width => ({ width }));
  ws.addRow(HEADERS);
  const names = [...new Set(works.map(w => w.contractor_name.trim()))].sort((a, b) => a.localeCompare(b, 'ar'));
  const subtotalRows: number[] = [];
  for (const name of names) {
    const docs = works.filter(w => w.contractor_name.trim() === name).map(w => ({ w, t: installmentTotals(w) }));
    const first = ws.rowCount + 1;
    docs.forEach(({ w, t }, i) => {
      const approved: Installment[] = w.payment_type === 'دفعات' && Array.isArray(w.installments_approvals) ? (w.installments_approvals as Installment[]).filter(p => p.approved) : [];
      const payments = approved.map(p => `دفعة ${p.index}: ${Number(p.amount).toFixed(2)}${p.approved_at ? ` — ${new Date(p.approved_at).toLocaleDateString('en-GB')}` : ''}`).join('\n');
      ws.addRow([i + 1, name, String(w.number), displayPaymentDate(w.date), w.description || '', t.total === 0 ? 'لم تُحدَّد بعد' : t.total, payments, t.paid, t.total === 0 ? '' : t.remaining]);
    });
    const last = ws.rowCount;
    const sum = (k: 'total' | 'paid' | 'remaining') => docs.reduce((a, d) => a + d.t[k], 0);
    const f = (col: string, k: 'total' | 'paid' | 'remaining') => ({ formula: `SUM(${col}${first}:${col}${last})`, result: sum(k) });
    const row = ws.addRow(['', `إجمالي ${name}`, '', '', '', f('F', 'total'), '', f('H', 'paid'), f('I', 'remaining')]);
    row.eachCell({ includeEmpty: true }, c => { c.font = { bold: true }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F4F6' } }; });
    subtotalRows.push(row.number);
  }
  if (names.length > 1) {
    const all = works.map(w => installmentTotals(w));
    const f = (col: string, k: 'total' | 'paid' | 'remaining') => ({ formula: subtotalRows.map(r => `${col}${r}`).join('+'), result: all.reduce((a, t) => a + t[k], 0) });
    const row = ws.addRow(['', 'الإجمالي الكلي', '', '', '', f('F', 'total'), '', f('H', 'paid'), f('I', 'remaining')]);
    row.eachCell({ includeEmpty: true }, c => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF17212B' } }; });
  }
  ws.getRow(1).eachCell(c => { c.font = { bold: true }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDDE3E8' } }; });
  ws.eachRow(r => r.eachCell({ includeEmpty: true }, (c, col) => {
    c.alignment = { horizontal: 'right', vertical: 'top', wrapText: true, readingOrder: 'rtl' };
    c.border = { top: { style: 'thin' }, bottom: { style: 'thin' }, left: { style: 'thin' }, right: { style: 'thin' } };
    if ([6, 8, 9].includes(col)) c.numFmt = MONEY;
  }));
  return wb;
}

export async function exportContractorPaymentsExcel(works: ContractorWork[], contractor?: string) {
  const wb = await contractorPaymentsWorkbook(works);
  const blob = new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `دفعات-${(contractor || 'كل-المقاولين').replace(/[\\/:*?"<>|]/g, '-')}-${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
