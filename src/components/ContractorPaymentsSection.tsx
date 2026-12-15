import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { money } from '@/lib/paymentSchedule';
import { installmentTotals } from '@/lib/extractInstallments';
import type { ContractorWork } from '@/lib/contractorDues';
import { RIYAL } from '@/lib/riyal';
import { useExtractPayment } from '@/hooks/useExtractPayment';
import { printContractorPayments } from '@/lib/contractorPaymentsPrint';
import { useToast } from '@/hooks/use-toast';
import { Printer, FileSpreadsheet } from 'lucide-react';
import { exportContractorPaymentsExcel } from '@/lib/contractorPaymentsExcel';

const ALL = '__all__';

/** Unpaid extracts with a "current payment" box; approving a payment deducts it from the extract and the contractor. */
export default function ContractorPaymentsSection({ works, loading, error, canApprove }: {
  works: ContractorWork[]; loading: boolean; error: unknown; canApprove: boolean;
}) {
  const [contractor, setContractor] = useState(ALL);
  const [search, setSearch] = useState('');
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<{ work: ContractorWork; pay: number; after: number | null } | null>(null);
  const pay = useExtractPayment();
  const { toast } = useToast();
  const print = async (list: ContractorWork[]) => {
    try { await printContractorPayments(list); }
    catch (e) { toast({ title: 'تعذر فتح الطباعة', description: e instanceof Error ? e.message : '', variant: 'destructive' }); }
  };

  const [exporting, setExporting] = useState(false);
  const excel = async (list: ContractorWork[]) => {
    setExporting(true);
    try { await exportContractorPaymentsExcel(list, contractor === ALL ? undefined : contractor); }
    catch (e) { toast({ title: 'تعذر تصدير ملف إكسل', description: e instanceof Error ? e.message : '', variant: 'destructive' }); }
    finally { setExporting(false); }
  };

  // Unpaid extracts; an extract whose value is still zero (measured later) stays payable until marked paid.
  const open = useMemo(() => works.map(w => ({ w, t: installmentTotals(w) }))
    .filter(d => d.w.status !== 'مدفوع' && (d.t.remaining > 0.009 || d.t.total === 0))
    .sort((a, b) => a.w.contractor_name.localeCompare(b.w.contractor_name, 'ar') || String(a.w.number).localeCompare(String(b.w.number))), [works]);
  const names = useMemo(() => [...new Set(open.map(d => d.w.contractor_name.trim()))].filter(Boolean), [open]);
  const q = search.trim();
  const rows = open.filter(d => contractor === ALL || d.w.contractor_name.trim() === contractor)
    .filter(d => !q || String(d.w.number).includes(q) || (d.w.description || '').includes(q) || (d.w.project_name || '').includes(q) || d.w.contractor_name.includes(q));
  const totalRemaining = rows.reduce((s, d) => s + d.t.remaining, 0);

  return <Card>
    <CardHeader><CardTitle>دفعات المقاولين — دفعات المستخلصات</CardTitle>
      <CardDescription>اكتب الدفعة الحالية أمام المستخلص ثم اضغط «تعميد الدفعة»، فتُخصم من قيمة المستخلص ومن رصيد المقاول. الدفعات المعمّدة سابقاً لا تتغيّر.{!canApprove && ' تعميد الدفعات لمدير النظام فقط.'}</CardDescription></CardHeader>
    <CardContent className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Select value={contractor} onValueChange={setContractor}><SelectTrigger className="w-full sm:w-64" aria-label="المقاول"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value={ALL}>كل المقاولين</SelectItem>{names.map(n => <SelectItem key={n} value={n}>{n}</SelectItem>)}</SelectContent></Select>
        <Input className="flex-1 min-w-56" aria-label="بحث دفعات المستخلصات" placeholder="بحث برقم المستخلص أو المشروع أو بيان الأعمال" value={search} onChange={e => setSearch(e.target.value)} />
        <Button variant="outline" disabled={loading || !!error || !rows.length} onClick={() => print(rows.map(d => d.w))}><Printer className="h-4 w-4 ml-2" />{contractor === ALL ? 'طباعة كل المقاولين' : 'طباعة دفعات المقاول'}</Button>
        <Button variant="outline" disabled={loading || !!error || !rows.length || exporting} onClick={() => excel(rows.map(d => d.w))}><FileSpreadsheet className="h-4 w-4 ml-2" />{exporting ? 'جارٍ التصدير…' : 'تصدير إكسل'}</Button>
      </div>
      {loading ? <p>جارٍ تحميل المستخلصات…</p> : error ? <p role="alert" className="text-destructive">تعذر تحميل المستخلصات؛ تحقق من الصلاحيات ثم حدّث الصفحة.</p> :
        <div className="overflow-x-auto border rounded-lg max-h-[32rem]"><Table className="min-w-[1200px]"><TableHeader><TableRow>
          {['رقم المستخلص', 'المقاول', 'المشروع', 'بيان الأعمال', 'قيمة المستخلص', 'المدفوع سابقاً', 'الدفعة الحالية', 'المتبقي بعد الدفعة', 'التعميد'].map(h => <TableHead key={h} className="text-right">{h}</TableHead>)}
        </TableRow></TableHeader><TableBody>
          {rows.map(({ w, t }) => {
            const value = parseFloat(amounts[w.id] || '') || 0;
            const unknown = t.total === 0;
            const after = unknown ? null : Math.round((t.remaining - value) * 100) / 100;
            const over = after !== null && after < -0.009;
            return <TableRow key={w.id}>
              <TableCell className="whitespace-nowrap font-medium">{w.number}</TableCell>
              <TableCell>{w.contractor_name}</TableCell>
              <TableCell>{w.project_name || '—'}</TableCell>
              <TableCell className="max-w-xs text-sm">{w.description || '—'}</TableCell>
              <TableCell className="whitespace-nowrap">{unknown ? <Badge variant="outline">لم تُحدَّد بعد</Badge> : <>{money(t.total)} {RIYAL}</>}</TableCell>
              <TableCell className="whitespace-nowrap text-green-700">{money(t.paid)} {RIYAL}</TableCell>
              <TableCell><Input type="number" min="0" step="0.01" className="w-36" aria-label={`الدفعة الحالية ${w.number}`} disabled={!canApprove || pay.isPending}
                placeholder={unknown ? '0' : String(t.remaining)} value={amounts[w.id] || ''} onChange={e => setAmounts(a => ({ ...a, [w.id]: e.target.value }))} /></TableCell>
              <TableCell className={`whitespace-nowrap font-bold ${over ? 'text-destructive' : ''}`}>{after === null ? '—' : over ? `يتجاوز بـ ${money(-after)}` : after < 0.01 ? 'لا يوجد متبقٍ' : <>{money(after)} {RIYAL}</>}</TableCell>
              <TableCell>{canApprove && <Button size="sm" disabled={value <= 0 || over || pay.isPending} onClick={() => setConfirm({ work: w, pay: value, after })}>تعميد الدفعة</Button>}</TableCell>
            </TableRow>;
          })}
          {!rows.length && <TableRow><TableCell colSpan={9} className="text-center py-6 text-muted-foreground">لا توجد مستخلصات غير مدفوعة</TableCell></TableRow>}
          {!!rows.length && <TableRow className="font-bold bg-muted/50"><TableCell colSpan={7}>إجمالي المتبقي على المستخلصات المعروضة</TableCell><TableCell colSpan={2}>{money(totalRemaining)} {RIYAL}</TableCell></TableRow>}
        </TableBody></Table></div>}
    </CardContent>
    <AlertDialog open={!!confirm} onOpenChange={o => { if (!o) setConfirm(null); }}><AlertDialogContent dir="rtl"><AlertDialogHeader>
      <AlertDialogTitle>تأكيد تعميد الدفعة</AlertDialogTitle>
      <AlertDialogDescription>
        تعميد دفعة بمبلغ {confirm && money(confirm.pay)} ريال على المستخلص {confirm?.work.number} للمقاول {confirm?.work.contractor_name}.
        {confirm && confirm.after !== null && (confirm.after < 0.01 ? ' لن يبقى مبلغ على المستخلص بعد هذه الدفعة.' : ` المتبقي بعد الدفعة ${money(confirm.after)} ريال.`)}
      </AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter><AlertDialogCancel>إلغاء</AlertDialogCancel>
        <AlertDialogAction onClick={() => { if (!confirm) return; const { work, pay: amount } = confirm; pay.mutate({ id: work.id, amount }, { onSuccess: () => setAmounts(a => ({ ...a, [work.id]: '' })) }); setConfirm(null); }}>تأكيد التعميد</AlertDialogAction>
      </AlertDialogFooter></AlertDialogContent></AlertDialog>
  </Card>;
}
