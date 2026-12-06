import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Printer } from 'lucide-react';
import { money, displayPaymentDate } from '@/lib/paymentSchedule';
import type { ContractorDue } from '@/lib/contractorDues';
import { printContractorDues } from '@/lib/contractorDuesPrint';
import { RIYAL } from '@/lib/riyal';
import { useToast } from '@/hooks/use-toast';

export default function ContractorDuesSection({ rows, loading, error, onRefresh, requestedName, onClose }: {
  rows: ContractorDue[]; loading: boolean; error: unknown; onRefresh: () => void; requestedName: string | null; onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const [localName, setLocalName] = useState<string | null>(null);
  const { toast } = useToast();
  const visible = rows.filter(r => r.name.includes(search.trim()) || r.projects.some(p => p.name.includes(search.trim())));
  const selected = rows.find(r => r.name === (requestedName?.trim() || localName));
  const ready = !loading && !error;
  const print = async (data: ContractorDue[], detailed = false) => {
    try { await printContractorDues(data, detailed); }
    catch (e) { toast({ title: 'تعذر فتح الطباعة', description: e instanceof Error ? e.message : '', variant: 'destructive' }); }
  };
  return <>
    <Card>
      <CardHeader><CardTitle>كشف المبالغ المستحقة للمقاولين والمشاريع</CardTitle><CardDescription>المستحق = المستخلصات + أوامر التكليف؛ المتبقي بعد خصم التحويلات المعمّدة فقط. حسب البيانات المتاحة لصلاحياتك، والربط بالاسم المطابق.</CardDescription></CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2"><Input className="flex-1 min-w-56" aria-label="بحث كشف المستحقات" placeholder="بحث باسم المقاول أو المشروع" value={search} onChange={e => setSearch(e.target.value)} /><Button variant="outline" onClick={onRefresh} disabled={loading}>تحديث الكشف</Button><Button variant="outline" disabled={!ready || !visible.length} onClick={() => print(visible)}><Printer className="h-4 w-4 ml-2" />طباعة كشف المستحقات</Button></div>
        {loading ? <p>جارٍ تحميل كشف المستحقات…</p> : error ? <p role="alert" className="text-destructive">تعذر تحميل الكشف كاملاً؛ تحقق من صلاحيات المستخلصات وأوامر التكليف وجدولة الدفعات ثم اضغط تحديث الكشف.</p> : <>
          <div className="grid gap-3 sm:grid-cols-3">{[['إجمالي المستحق', 'due'], ['المحوّل المعمّد', 'transferred'], ['المتبقي للمقاولين', 'remaining']].map(([title, key]) => <div key={key} className="rounded-lg border p-4"><p className="text-sm text-muted-foreground">{title}</p><p className="text-xl font-bold mt-2">{money(visible.reduce((sum, r) => sum + r[key as 'due'], 0))} {RIYAL}</p></div>)}</div>
          <div className="overflow-x-auto border rounded-lg"><Table className="min-w-[850px]"><TableHeader><TableRow>{['المقاول', 'المشاريع المرتبطة', 'إجمالي المستحق', 'المحوّل المعمّد', 'المتبقي', 'الكشف'].map(h => <TableHead key={h} className="text-right">{h}</TableHead>)}</TableRow></TableHeader><TableBody>{visible.map(r => <TableRow key={r.name}><TableCell className="font-medium">{r.name}</TableCell><TableCell className="min-w-56">{r.projects.map(p => p.name).join('، ') || '—'}</TableCell><TableCell>{money(r.due)} {RIYAL}</TableCell><TableCell>{money(r.transferred)} {RIYAL}</TableCell><TableCell className={r.remaining < 0 ? 'font-bold text-destructive' : 'font-bold'}>{money(r.remaining)} {RIYAL}</TableCell><TableCell><Button size="sm" variant="outline" onClick={() => setLocalName(r.name)} aria-label={`كشف مستحقات ${r.name}`}>التفاصيل والمشاريع</Button></TableCell></TableRow>)}{!visible.length && <TableRow><TableCell colSpan={6} className="text-center py-8">لا توجد نتائج</TableCell></TableRow>}</TableBody></Table></div>
        </>}
      </CardContent>
    </Card>
    <Dialog open={!!selected && ready} onOpenChange={open => { if (!open) { setLocalName(null); onClose(); } }}><DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto" dir="rtl"><DialogHeader><DialogTitle>كشف مستحقات {selected?.name}</DialogTitle><DialogDescription>تفصيل الأعمال والمستحقات حسب المشروع</DialogDescription></DialogHeader>{selected && <div className="space-y-4">
      <p>إجمالي المستحق: <b>{money(selected.due)} {RIYAL}</b> — المحوّل المعمّد: <b>{money(selected.transferred)} {RIYAL}</b> — المتبقي: <b>{money(selected.remaining)} {RIYAL}</b></p>
      <h3 className="font-bold">المستحقات حسب المشاريع</h3><div className="overflow-x-auto"><Table className="min-w-[600px]"><TableHeader><TableRow>{['المشروع', 'المستخلصات', 'أوامر التكليف', 'الإجمالي'].map(h => <TableHead key={h} className="text-right">{h}</TableHead>)}</TableRow></TableHeader><TableBody>{selected.projects.map(p => <TableRow key={p.key}><TableCell>{p.name}</TableCell><TableCell>{money(p.extracts)} {RIYAL}</TableCell><TableCell>{money(p.assignments)} {RIYAL}</TableCell><TableCell className="font-bold">{money(p.due)} {RIYAL}</TableCell></TableRow>)}</TableBody></Table></div>
      <p className="text-sm text-muted-foreground">التحويلات تخص رصيد المقاول الإجمالي؛ لا تُوزّع على المشاريع لعدم تحديد مشروع للدفعة.</p>
      <h3 className="font-bold">تفاصيل الأعمال</h3><div className="overflow-x-auto"><Table className="min-w-[700px]"><TableHeader><TableRow>{['المستند', 'التاريخ', 'المشروع', 'بيان الأعمال', 'المبلغ'].map(h => <TableHead key={h} className="text-right">{h}</TableHead>)}</TableRow></TableHeader><TableBody>{selected.documents.map(w => <TableRow key={`${w.kind}:${w.id}`}><TableCell>{w.kind === 'extract' ? 'مستخلص' : 'أمر تكليف'} {w.number}</TableCell><TableCell>{displayPaymentDate(w.date)}</TableCell><TableCell>{w.project_name}</TableCell><TableCell>{w.description || '—'}</TableCell><TableCell>{money(Number(w.amount))} {RIYAL}</TableCell></TableRow>)}{!selected.documents.length && <TableRow><TableCell colSpan={5}>لا توجد أعمال مسجلة</TableCell></TableRow>}</TableBody></Table></div>
      <Button onClick={() => print([selected], true)}><Printer className="h-4 w-4 ml-2" />طباعة كشف المقاول</Button>
    </div>}</DialogContent></Dialog>
  </>;
}
