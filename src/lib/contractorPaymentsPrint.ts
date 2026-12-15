import { escapeHtml } from './utils';
import { money, displayPaymentDate } from './paymentSchedule';
import { RIYAL } from './riyal';
import riyalFont from '@emran-alhaddad/saudi-riyal-font/fonts/regular/saudi_riyal.woff2?url';
import { installmentTotals, type Installment } from './extractInstallments';
import type { ContractorWork } from './contractorDues';

const cur = (n: number) => `${money(n)} ${RIYAL}`;

/** One section per contractor: each unpaid extract with its approved payments, paid total and what is left. */
export function contractorPaymentsHtml(works: ContractorWork[]) {
  const fontCss = `@font-face{font-family:saudi_riyal;src:url('${new URL(riyalFont, window.location.origin).href}') format('woff2');font-display:swap}`;
  const names = [...new Set(works.map(w => w.contractor_name.trim()))].sort((a, b) => a.localeCompare(b, 'ar'));
  const sections = names.map(name => {
    const docs = works.filter(w => w.contractor_name.trim() === name).map(w => ({ w, t: installmentTotals(w) }));
    const sum = (k: 'total' | 'paid' | 'remaining') => docs.reduce((a, d) => a + d.t[k], 0);
    const rows = docs.map(({ w, t }, i) => {
      const approved: Installment[] = w.payment_type === 'دفعات' && Array.isArray(w.installments_approvals) ? (w.installments_approvals as Installment[]).filter(p => p.approved) : [];
      const payments = approved.map(p => `<div>دفعة ${p.index}: ${cur(Number(p.amount))}${p.approved_at ? ` — ${new Date(p.approved_at).toLocaleDateString('en-GB')}` : ''}</div>`).join('') || '—';
      return `<tr><td>${i + 1}</td><td>${escapeHtml(String(w.number))}</td><td>${displayPaymentDate(w.date)}</td><td>${escapeHtml(w.project_name || '—')}</td><td>${escapeHtml(w.description || '—')}</td><td>${t.total === 0 ? 'لم تُحدَّد بعد' : cur(t.total)}</td><td>${payments}</td><td>${cur(t.paid)}</td><td><b>${t.total === 0 ? '—' : cur(t.remaining)}</b></td></tr>`;
    }).join('');
    return `<section><h1>دفعات المقاول — ${escapeHtml(name)}</h1><p>تاريخ الطباعة: ${new Date().toLocaleDateString('en-GB')} — عدد المستخلصات غير المدفوعة: ${docs.length}</p>
    <div class="cards"><div class="card">قيمة المستخلصات<b>${cur(sum('total'))}</b></div><div class="card paid">المدفوع منها (دفعات معمّدة)<b>${cur(sum('paid'))}</b></div><div class="card due">المتبقي<b>${cur(sum('remaining'))}</b></div></div>
    <table><thead><tr><th>م</th><th>رقم المستخلص</th><th>التاريخ</th><th>المشروع</th><th>بيان الأعمال</th><th>قيمة المستخلص</th><th>الدفعات المعمّدة</th><th>المدفوع</th><th>المتبقي</th></tr></thead><tbody>${rows}</tbody>
    <tfoot><tr><td colspan="5">الإجمالي</td><td>${cur(sum('total'))}</td><td></td><td>${cur(sum('paid'))}</td><td>${cur(sum('remaining'))}</td></tr></tfoot></table></section>`;
  }).join('');
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>دفعات المقاولين</title><style>${fontCss}
  @page{size:A4 portrait;margin:12mm}body{font:10px Tahoma,Arial,saudi_riyal,sans-serif;color:#17212b}h1{font-size:20px;margin:0 0 6px}section+section{break-before:page}table{width:100%;border-collapse:collapse;margin:14px 0}th,td{border:1px solid #ccd2d8;padding:6px;text-align:right;overflow-wrap:anywhere;vertical-align:top}th{background:#f1f4f6}thead{display:table-header-group}tr{break-inside:avoid}.cards{display:flex;gap:8px;margin:12px 0}.card{flex:1;border:1px solid #ccd2d8;border-radius:6px;padding:10px}.card b{display:block;font-size:15px;margin-top:4px}.paid b{color:#166534}.due b{color:#9a1c1c}tfoot td{font-weight:bold;background:#f8fafc}@media screen{body{max-width:780px;margin:24px auto}section+section{margin-top:48px}}
  </style></head><body>${sections || '<p>لا توجد مستخلصات غير مدفوعة</p>'}</body></html>`;
}

export async function printContractorPayments(works: ContractorWork[]) {
  const w = window.open('', '_blank');
  if (!w) throw new Error('يرجى السماح بفتح نافذة الطباعة');
  w.document.open(); w.document.write(contractorPaymentsHtml(works)); w.document.close();
  // Never let an unavailable font prevent the print dialog from opening.
  await Promise.race([w.document.fonts.ready, new Promise(resolve => setTimeout(resolve, 1500))]);
  w.focus(); w.print();
}
