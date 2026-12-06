import { escapeHtml } from './utils';
import { money, displayPaymentDate } from './paymentSchedule';
import { RIYAL } from './riyal';
import riyalFont from '@emran-alhaddad/saudi-riyal-font/fonts/regular/saudi_riyal.woff2?url';
import type { ContractorDue } from './contractorDues';
export function contractorDuesHtml(rows: ContractorDue[], detailed = false) {
  const fontCss = `@font-face{font-family:saudi_riyal;src:url('${new URL(riyalFont, window.location.origin).href}') format('woff2');font-display:swap}`;
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>كشف مستحقات المقاولين</title><style>${fontCss}
  @page{size:A4 portrait;margin:12mm}body{font:12px Tahoma,Arial,saudi_riyal,sans-serif;color:#17212b}h1{font-size:22px}h2{font-size:16px;margin-top:24px}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #ccd2d8;padding:8px;text-align:right;overflow-wrap:anywhere}th{background:#f1f4f6}thead{display:table-header-group}tr{break-inside:avoid}.note{line-height:1.8;color:#4b5563}@media screen{body{max-width:760px;margin:24px auto}}
  </style></head><body><h1>كشف مستحقات المقاولين${rows.length === 1 ? ` — ${escapeHtml(rows[0].name)}` : ''}</h1><p>تاريخ الكشف: ${new Date().toLocaleDateString('en-GB')}</p><p class="note">المستحق = المستخلصات + أوامر التكليف. يُخصم فقط ما تم تعميد تحويله في جدولة الدفعات. الكشف حسب البيانات المتاحة لصلاحيات المستخدم. الربط بالاسم المطابق.</p>
  <table><thead><tr><th>المقاول</th><th>المشاريع</th><th>المستحق</th><th>المحوّل المعمّد</th><th>المتبقي</th></tr></thead><tbody>${rows.map(r => `<tr><td>${escapeHtml(r.name)}</td><td>${r.projects.map(p => escapeHtml(p.name)).join('، ') || '—'}</td><td>${money(r.due)} ${RIYAL}</td><td>${money(r.transferred)} ${RIYAL}</td><td>${money(r.remaining)} ${RIYAL}</td></tr>`).join('')}</tbody></table>
  ${detailed ? rows.map(r => `<h2>المستحقات حسب المشاريع</h2><table><thead><tr><th>المشروع</th><th>المستخلصات</th><th>أوامر التكليف</th><th>الإجمالي</th></tr></thead><tbody>${r.projects.map(p => `<tr><td>${escapeHtml(p.name)}</td><td>${money(p.extracts)}</td><td>${money(p.assignments)}</td><td>${money(p.due)} ${RIYAL}</td></tr>`).join('')}</tbody></table><p class="note">التحويلات تخص رصيد المقاول الإجمالي؛ لا تُوزّع على المشاريع لعدم تحديد مشروع للدفعة.</p><h2>تفاصيل الأعمال</h2><table><thead><tr><th>المستند</th><th>التاريخ</th><th>المشروع</th><th>بيان الأعمال</th><th>المبلغ</th></tr></thead><tbody>${r.documents.map(w => `<tr><td>${w.kind === 'extract' ? 'مستخلص' : 'أمر تكليف'} ${escapeHtml(w.number)}</td><td>${displayPaymentDate(w.date)}</td><td>${escapeHtml(w.project_name)}</td><td>${escapeHtml(w.description || '')}</td><td>${money(Number(w.amount))} ${RIYAL}</td></tr>`).join('')}</tbody></table>`).join('') : ''}</body></html>`;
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
