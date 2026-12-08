import { escapeHtml } from './utils';
import { money, displayPaymentDate } from './paymentSchedule';
import { RIYAL } from './riyal';
import riyalFont from '@emran-alhaddad/saudi-riyal-font/fonts/regular/saudi_riyal.woff2?url';
import { installmentTotals } from './extractInstallments';
import type { ContractorDue } from './contractorDues';
export function contractorDuesHtml(rows: ContractorDue[], detailed = false) {
  const fontCss = `@font-face{font-family:saudi_riyal;src:url('${new URL(riyalFont, window.location.origin).href}') format('woff2');font-display:swap}`;
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>كشف مستخلصات المقاولين</title><style>${fontCss}
  @page{size:A4 portrait;margin:12mm}body{font:12px Tahoma,Arial,saudi_riyal,sans-serif;color:#17212b}h1{font-size:22px}h2{font-size:16px;margin-top:24px}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #ccd2d8;padding:8px;text-align:right;overflow-wrap:anywhere}th{background:#f1f4f6}thead{display:table-header-group}tr{break-inside:avoid}.cards{display:flex;gap:8px;margin:12px 0}.card{flex:1;border:1px solid #ccd2d8;border-radius:6px;padding:10px}.card b{display:block;font-size:15px;margin-top:4px}.unpaid h2,.unpaid th{color:#9a1c1c}.unpaid th{background:#fdecec}.paid h2,.paid th{color:#166534}.paid th{background:#e9f7ee}tfoot td{font-weight:bold;background:#f8fafc}.note{line-height:1.8;color:#4b5563}@media screen{body{max-width:760px;margin:24px auto}}
  </style></head><body><h1>كشف مستخلصات المقاولين${rows.length === 1 ? ` — ${escapeHtml(rows[0].name)}` : ''}</h1><p>تاريخ الكشف: ${new Date().toLocaleDateString('en-GB')}</p><p class="note">المبلغ المستحق = مجموع المستخلصات. المبلغ المدفوع = المستخلصات بحالة «مدفوع» + التحويلات المعمّدة في جدولة الدفعات. الكشف حسب البيانات المتاحة لصلاحيات المستخدم. الربط بالاسم المطابق.</p>
  <table><thead><tr><th>المقاول</th><th>المشاريع</th><th>المبلغ المستحق</th><th>المبلغ المدفوع</th><th>المتبقي</th></tr></thead><tbody>${rows.map(r => `<tr><td>${escapeHtml(r.name)}</td><td>${r.projects.map(p => escapeHtml(p.name)).join('، ') || '—'}</td><td>${money(r.due)} ${RIYAL}</td><td>${money(r.transferred)} ${RIYAL}</td><td>${money(r.remaining)} ${RIYAL}</td></tr>`).join('')}</tbody></table>
  ${detailed ? rows.map(r => `<h2>المستحقات حسب المشاريع</h2><table><thead><tr><th>المشروع</th><th>عدد المستخلصات</th><th>المبلغ المستحق</th></tr></thead><tbody>${r.projects.map(p => `<tr><td>${escapeHtml(p.name)}</td><td>${p.count}</td><td>${money(p.due)} ${RIYAL}</td></tr>`).join('')}</tbody></table><p class="note">التحويلات تخص رصيد المقاول الإجمالي؛ لا تُوزّع على المشاريع لعدم تحديد مشروع للدفعة.</p>${docTables(r)}`).join('') : ''}</body></html>`;
}
export async function printContractorDues(rows: ContractorDue[], detailed = false) {
  const w = window.open('', '_blank');
  if (!w) throw new Error('يرجى السماح بفتح نافذة الطباعة');
  w.document.open();
  w.document.write(contractorDuesHtml(rows, detailed)); w.document.close();
  // Never let an unavailable font prevent the print dialog from opening.
  await Promise.race([w.document.fonts.ready, new Promise(resolve => setTimeout(resolve, 1500))]);
  w.focus(); w.print();
}

function docTables(r: ContractorDue) {
  const docs = r.documents.map(w => ({ w, t: installmentTotals(w) }));
  const unpaid = docs.filter(d => d.t.remaining > 0.009), paid = docs.filter(d => d.t.paid > 0.009);
  const cur = (n: number) => `${money(n)} ${RIYAL}`;
  const head = '<th>م</th><th>المستند</th><th>التاريخ</th><th>المشروع</th><th>بيان الأعمال</th><th>قيمة المستخلص</th>';
  const row = (d: typeof docs[number], i: number, val: number) => `<tr><td>${i + 1}</td><td>مستخلص ${escapeHtml(d.w.number)}</td><td>${displayPaymentDate(d.w.date)}</td><td>${escapeHtml(d.w.project_name)}</td><td>${escapeHtml(d.w.description || '—')}</td><td>${cur(Number(d.w.amount))}</td><td>${escapeHtml(d.w.status)}</td><td><b>${cur(val)}</b></td></tr>`;
  const sum = (list: typeof docs, k: 'paid' | 'remaining') => list.reduce((a, d) => a + d.t[k], 0);
  return `<div class="cards"><div class="card">إجمالي المستخلصات<b>${cur(r.due)}</b></div><div class="card">إجمالي المدفوع<b>${cur(r.transferred)}</b></div><div class="card">المتبقي المستحق<b>${cur(r.remaining)}</b></div></div>
  <section class="unpaid"><h2>أولاً: المستخلصات غير المدفوعة (${unpaid.length})</h2><table><thead><tr>${head}<th>الحالة</th><th>المتبقي</th></tr></thead><tbody>${unpaid.map((d, i) => row(d, i, d.t.remaining)).join('') || '<tr><td colspan="8">لا توجد مستخلصات غير مدفوعة</td></tr>'}</tbody><tfoot><tr><td colspan="7">إجمالي غير المدفوع</td><td>${cur(sum(unpaid, 'remaining'))}</td></tr></tfoot></table></section>
  <section class="paid"><h2>ثانياً: المستخلصات المدفوعة (${paid.length})</h2><table><thead><tr>${head}<th>الحالة</th><th>المدفوع</th></tr></thead><tbody>${paid.map((d, i) => row(d, i, d.t.paid)).join('') || '<tr><td colspan="8">لا توجد مستخلصات مدفوعة</td></tr>'}</tbody><tfoot><tr><td colspan="7">إجمالي المدفوع من المستخلصات</td><td>${cur(sum(paid, 'paid'))}</td></tr></tfoot></table></section>
  <p class="note">المستخلص المدفوع جزئياً يظهر في الجدولين: المدفوع منه في «المدفوعة» والباقي في «غير المدفوعة». تحويلات جدولة الدفعات المعمّدة تُخصم من رصيد المقاول الإجمالي فقط لأنها غير مرتبطة بمستخلص محدد.</p>`;
}
