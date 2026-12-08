import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Printer } from 'lucide-react';
import { money, displayPaymentDate } from '@/lib/paymentSchedule';
import { installmentTotals } from '@/lib/extractInstallments';
import type { ContractorDue } from '@/lib/contractorDues';
import { printContractorDues } from '@/lib/contractorDuesPrint';
import { RIYAL } from '@/lib/riyal';
import { useToast } from '@/hooks/use-toast';

export default function ContractorDuesSection({ rows, loading, error, onRefresh, requestedName, onClose }: {
  rows: ContractorDue[]; loading: boolean; error: unknown; onRefresh: () => void; requestedName: string | null; onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [localName, setLocalName] = useState<string | null>(null);
  const [unpaidOnly, setUnpaidOnly] = useState(true);
  const [dueOnly, setDueOnly] = useState(false);
  const { toast } = useToast();
  const visible = rows.filter(r => !dueOnly || r.remaining > 0.009).filter(r => r.name.includes(search.trim()) || r.projects.some(p => p.name.includes(search.trim())));
  const selected = rows.find(r => r.name === (requestedName?.trim() || localName));
  const ready = !loading && !error;
  const print = async (data: ContractorDue[], detailed = false) => {
    try { await printContractorDues(data, detailed); }
    catch (e) { toast({ title: 'تعذر فتح الطباعة', description: e instanceof Error ? e.message : '', variant: 'destructive' }); }
  };
  return <>
    <Card>
      <CardHeader><CardTitle>كشف المستخلصات — المبلغ المدفوع والمستحق</CardTitle><CardDescription>المبلغ المستحق = مجموع المستخلصات. المبلغ المدفوع = المستخلصات بحالة «مدفوع» + التحويلات المعمّدة في جدولة الدفعات. حسب البيانات المتاحة لصلاحياتك، والربط بالاسم المطابق.</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2"><Input className="flex-1 min-w-56" aria-label="بحث كشف المستحقات" placeholder="بحث باسم المقاول أو المشروع" value={search} onChange={e => setSearch(e.target.value)} /><Button variant="outline" onClick={onRefresh} disabled={loading}>تحديث الكشف</Button><Button variant={dueOnly ? 'default' : 'outline'} onClick={() => setDueOnly(v => !v)} aria-pressed={dueOnly}>{dueOnly ? 'عرض كل المقاولين' : 'المقاولون الذين لهم مستحقات فقط'}</Button><Button variant="outline" disabled={!ready || !visible.length} onClick={() => print(visible)}><Printer className="h-4 w-4 ml-2" />طباعة كشف المستحقات</Button></div>
        {loading ? <p>جارٍ تحميل كشف المستحقات…</p> : error ? <p role="alert" className="text-destructive">تعذر تحميل الكشف كاملاً؛ تحقق من صلاحيات المستخلصات وجدولة الدفعات ثم اضغط تحديث الكشف.</p> : <>
          <div className="grid gap-3 sm:grid-cols-3">{[['المبلغ المستحق', 'due'], ['المبلغ المدفوع', 'transferred'], ['المتبقي', 'remaining']].map(([title, key]) => <div key={key} className="rounded-lg border p-4"><p className="text-sm text-muted-foreground">{title}</p><p className="text-xl font-bold mt-2">{money(visible.reduce((sum, r) => sum + r[key as 'due'], 0))} {RIYAL}</p></div>)}</div>
          <div className="overflow-x-auto border rounded-lg"><Table className="min-w-[850px]"><TableHeader><TableRow>{['المقاول', 'المشاريع المرتبطة', 'المبلغ المستحق', 'المبلغ المدفوع', 'المتبقي', 'الكشف'].map(h => <TableHead key={h} className="text-right">{h}</TableHead>)}</TableRow></TableHeader><TableBody>{visible.map(r => <TableRow key={r.name}><TableCell className="font-medium">{r.name}</TableCell><TableCell className="min-w-56">{r.projects.map(p => p.name).join('، ') || '—'}</TableCell><TableCell>{money(r.due)} {RIYAL}</TableCell><TableCell>{money(r.transferred)} {RIYAL}</TableCell><TableCell className={r.remaining < 0 ? 'font-bold text-destructive' : 'font-bold'}>{money(r.remaining)} {RIYAL}</TableCell><TableCell><Button size="sm" variant="outline" onClick={() => setLocalName(r.name)} aria-label={`كشف مستحقات ${r.name}`}>المستخلصات غير المدفوعة</Button></TableCell></TableRow>)}{!visible.length && <TableRow><TableCell colSpan={6} className="text-center py-8">لا توجد نتائج</TableCell></TableRow>}</TableBody></Table></div>
        </>}
      </CardContent>
    </Card>
    <Dialog open={!!selected && ready} onOpenChange={open => { if (!open) { setLocalName(null); onClose(); } }}><DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto" dir="rtl"><DialogHeader><DialogTitle>كشف مستخلصات {selected?.name}</DialogTitle><DialogDescription>المستخلصات والمبالغ المدفوعة والمستحقة حسب المشروع</DialogDescription></DialogHeader>{selected && <div className="space-y-4">
      <p>المبلغ المستحق: <b>{money(selected.due)} {RIYAL}</b> — المبلغ المدفوع: <b>{money(selected.transferred)} {RIYAL}</b> — المتبقي: <b>{money(selected.remaining)} {RIYAL}</b></p>
      <h3 className="font-bold">المستحقات حسب المشاريع</h3><div className="overflow-x-auto"><Table className="min-w-[600px]"><TableHeader><TableRow>{['المشروع', 'عدد المستخلصات', 'المبلغ المستحق'].map(h => <TableHead key={h} className="text-right">{h}</TableHead>)}</TableRow></TableHeader><TableBody>{selected.projects.map(p => <TableRow key={p.key}><TableCell>{p.name}</TableCell><TableCell>{p.count}</TableCell><TableCell className="font-bold">{money(p.due)} {RIYAL}</TableCell></TableRow>)}</TableBody></Table></div>
      <p className="text-sm text-muted-foreground">التحويلات تخص رصيد المقاول الإجمالي؛ لا تُوزّع على المشاريع لعدم تحديد مشروع للدفعة.</p>
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">{unpaidOnly ? 'المستخلصات غير المدفوعة' : 'كل المستخلصات'}</h3><Button size="sm" variant="outline" onClick={() => setUnpaidOnly(v => !v)}>{unpaidOnly ? 'عرض كل المستخلصات' : 'غير المدفوعة فقط'}</Button></div>
      {(() => { const docs = selected.documents.map(w => ({ w, t: installmentTotals(w) })).filter(d => !unpaidOnly || d.t.remaining > 0.009); const sum = docs.reduce((a, d) => a + d.t.remaining, 0); return <div className="overflow-x-auto"><Table className="min-w-[900px]"><TableHeader><TableRow>{['المستند', 'التاريخ', 'المشروع', 'بيان الأعمال', 'الحالة', 'قيمة المستخلص', 'المدفوع', 'المتبقي'].map(h => <TableHead key={h} className="text-right">{h}</TableHead>)}</TableRow></TableHeader><TableBody>{docs.map(({ w, t }) => <TableRow key={`${w.kind}:${w.id}`}><TableCell>مستخلص {w.number}</TableCell><TableCell>{displayPaymentDate(w.date)}</TableCell><TableCell>{w.project_name}</TableCell><TableCell>{w.description || '—'}</TableCell><TableCell>{w.status}</TableCell><TableCell>{money(Number(w.amount))} {RIYAL}</TableCell><TableCell>{money(t.paid)} {RIYAL}</TableCell><TableCell className="font-bold">{money(t.remaining)} {RIYAL}</TableCell></TableRow>)}{!docs.length ? <TableRow><TableCell colSpan={8}>{unpaidOnly ? 'لا توجد مستخلصات غير مدفوعة' : 'لا توجد مستخلصات مسجلة'}</TableCell></TableRow> : <TableRow><TableCell colSpan={7} className="font-bold">إجمالي المتبقي من المستخلصات ({docs.length})</TableCell><TableCell className="font-bold">{money(sum)} {RIYAL}</TableCell></TableRow>}</TableBody></Table></div>; })()}
      <p className="text-sm text-muted-foreground">المتبقي هنا لكل مستخلص قبل خصم تحويلات جدولة الدفعات، لأنها غير مرتبطة بمستخلص محدد.</p>
      <Button onClick={() => print([selected], true)}><Printer className="h-4 w-4 ml-2" />طباعة كشف المقاول</Button>
    </div>}</DialogContent></Dialog>
  </>;
}
