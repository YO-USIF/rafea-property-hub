import { escapeHtml } from '@/lib/utils';
import { RIYAL, RIYAL_FONT_CSS } from '@/lib/riyal';
import { resolvePreparerName } from '@/lib/preparerName';
import { displayPaymentDate, weekEnd, money, paymentSummary, type ScheduledPayment } from './paymentSchedule';

export async function printPaymentSchedule(schedule: { week_start: string; budget: number; payments: ScheduledPayment[]; notes: string; user_id: string }) {
  const w = window.open('', '_blank');
  if (!w) throw new Error('يرجى السماح بفتح نافذة الطباعة');
  w.document.write('<html lang="ar" dir="rtl"><body>جارٍ تجهيز تقرير الدفعات…</body></html>');
  const preparer = await resolvePreparerName(schedule.user_id);
  if (w.closed) return;
  const summary = paymentSummary(schedule.payments, schedule.budget);
  const style = getComputedStyle(document.documentElement);
  const token = (name: string) => style.getPropertyValue(name).trim();
  const colors = { ink: token('--foreground'), accent: token('--primary'), border: token('--border'), muted: token('--muted'), paper: token('--card') };
  const rows = schedule.payments.map((p, i) => `<tr><td>${i + 1}</td><td>${p.kind === 'contractor' ? 'مقاول' : 'مورد'}</td><td>${escapeHtml(p.name)}</td><td class="amount">${money(p.amount)} ${RIYAL}</td><td>${escapeHtml(p.notes)}</td></tr>`).join('');
  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>جدولة الدفعات ${schedule.week_start}</title><meta name="viewport" content="width=device-width,initial-scale=1"><style>
${RIYAL_FONT_CSS}
:root{--ink:${colors.ink};--accent:${colors.accent};--line:${colors.border};--muted:${colors.muted};--paper:${colors.paper}}
@page{size:A4 portrait;margin:12mm}body{font-family:Tahoma,Arial,saudi_riyal,sans-serif;font-size:12px;color:hsl(var(--ink));background:hsl(var(--paper));margin:0}h1{font-size:22px;margin:0 0 10px;color:hsl(var(--accent))}header{border-bottom:3px double hsl(var(--accent));padding-bottom:14px}.summary{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;padding:18px 0}.summary b{display:block;font-size:16px;margin-top:7px}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid hsl(var(--line));padding:8px;text-align:right;overflow-wrap:anywhere}th{background:hsl(var(--muted))}thead{display:table-header-group}tr{break-inside:avoid}.amount{white-space:nowrap}footer{margin-top:28px;border-top:1px solid hsl(var(--line));padding-top:12px}.notes{white-space:pre-wrap}h2{font-size:15px} @media screen{body{max-width:760px;margin:24px auto;padding:20px}}
</style></head><body><header><h1>جدولة دفعات المقاولين والموردين</h1><div>الأسبوع: ${displayPaymentDate(schedule.week_start)} — ${displayPaymentDate(weekEnd(schedule.week_start))}</div><div>تاريخ التقرير: ${new Date().toLocaleDateString('en-GB')}</div></header>
<div class="summary"><div>الميزانية المقترحة<b>${money(schedule.budget)} ${RIYAL}</b></div><div>إجمالي الدفعات المجدولة<b>${money(summary.total)} ${RIYAL}</b></div><div>${summary.remaining < 0 ? 'تجاوز المقترح' : 'المتبقي'}<b>${money(Math.abs(summary.remaining))} ${RIYAL}</b></div></div>
<p>المقاولون: ${money(summary.contractors)} ${RIYAL} &nbsp; | &nbsp; الموردون: ${money(summary.suppliers)} ${RIYAL}</p>
<table><colgroup><col style="width:7%"><col style="width:12%"><col style="width:28%"><col style="width:23%"><col style="width:30%"></colgroup><thead><tr><th>#</th><th>النوع</th><th>المستفيد</th><th>المبلغ المقترح</th><th>البيان / الملاحظات</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><th colspan="3">الإجمالي</th><th class="amount">${money(summary.total)} ${RIYAL}</th><th>${schedule.payments.length} مستفيد</th></tr></tfoot></table>
${schedule.notes ? `<h2>ملاحظات الأسبوع</h2><p class="notes">${escapeHtml(schedule.notes)}</p>` : ''}<footer>إعداد: ${escapeHtml(preparer)}<p>دفعات مقترحة — لا يُعد هذا الجدول إثباتاً للصرف.</p></footer></body></html>`;
  w.document.open(); w.document.write(html); w.document.close();
  await w.document.fonts.ready;
  w.focus(); w.print();
}
