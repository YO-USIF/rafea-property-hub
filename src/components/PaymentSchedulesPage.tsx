import { useState } from 'react';
import { addWeeks, format } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useUserRole } from '@/hooks/useUserRole';
import { useContractorDues } from '@/hooks/useContractorDues';
import ContractorPaymentsSection from '@/components/ContractorPaymentsSection';
import { useToast } from '@/hooks/use-toast';
import { usePaymentSchedules, type PaymentSchedule } from '@/hooks/usePaymentSchedules';
import { installmentTotals } from '@/lib/extractInstallments';
import { DEFAULT_WEEKLY_BUDGET, displayPaymentDate, money, paymentSummary, validatePayments, partyBalances, weekEnd, weekStart, type ScheduledPayment, type PaymentKind } from '@/lib/paymentSchedule';
import { printPaymentSchedule } from '@/lib/paymentSchedulePrint';
import { RIYAL } from '@/lib/riyal';
import { Button } from '@/components/ui/button';
import { PermissionButton } from '@/components/PermissionButton';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Plus, Printer, Pencil, Trash2, Eye, ChevronRight, ChevronLeft, CalendarDays, Loader2, Search, Save, CheckCircle2, Undo2 } from 'lucide-react';

const PAGE = 'payment_schedules';
export default function PaymentSchedulesPage() {
  const { user } = useAuth();
  const { isAdmin, isManager } = useUserRole();
  const extractWorks = useContractorDues();
  const { toast } = useToast();
  const [week, setWeek] = useState(() => weekStart(new Date()));
  const { schedules, isLoading, error, refetch, save, remove, setTransferred } = usePaymentSchedules(week);
  const [open, setOpen] = useState(false);
  const [editable, setEditable] = useState(false);
  const [existing, setExisting] = useState<PaymentSchedule | null>(null);
  const [budget, setBudget] = useState(DEFAULT_WEEKLY_BUDGET);
  const [payments, setPayments] = useState<ScheduledPayment[]>([]);
  const [notes, setNotes] = useState('');
  const [search, setSearch] = useState('');
  const [printing, setPrinting] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<PaymentSchedule | null>(null);
  const [dirty, setDirty] = useState(false);

  const parties = useQuery({
    queryKey: ['payment-schedule-parties', user?.id, isManager, isAdmin],
    enabled: !!user,
    queryFn: async () => {
      let c = supabase.from('contractors').select('id,name');
      let s = supabase.from('suppliers').select('id,name');
      if (!isAdmin && !isManager && user) { c = c.eq('user_id', user.id); s = s.eq('user_id', user.id); }
      const [contractors, suppliers] = await Promise.all([c.order('name'), s.order('name')]);
      if (contractors.error) throw new Error('تعذر تحميل المقاولين؛ تحقق من صلاحية عرض المقاولين');
      if (suppliers.error) throw new Error('تعذر تحميل الموردين؛ تحقق من صلاحية عرض الموردين');
      return { contractor: contractors.data || [], supplier: suppliers.data || [] };
    },
  });
  const balances = useQuery({
    queryKey: ['payment-party-balances', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [ex, inv, sch] = await Promise.all([
        supabase.from('extracts').select('contractor_name,amount,status,payment_type,installments_approvals'),
        supabase.from('invoices').select('supplier_name,amount'),
        supabase.from('weekly_payment_schedules').select('payments'),
      ]);
      const dues = [
        // Same rule as the contractor dues statement: extracts only, minus what each extract records as paid.
        ...(ex.data || []).map(r => ({ kind: 'contractor' as const, name: r.contractor_name, amount: Number(r.amount), paid: installmentTotals(r).paid })),
        ...(inv.data || []).map(r => ({ kind: 'supplier' as const, name: r.supplier_name, amount: Number(r.amount) })),
      ];
      const all = (sch.data || []).flatMap(r => r.payments as unknown as ScheduledPayment[]);
      return partyBalances(dues, all);
    },
  });
  const [balanceSearch, setBalanceSearch] = useState('');
  const balanceOf = (p: ScheduledPayment) => balances.data?.find(b => b.kind === p.kind && b.name === p.name.trim());
  const canApprove = isAdmin || isManager;
  const toggleTransfer = async (p: ScheduledPayment) => {
    if (!existing) return;
    if (!window.confirm(p.transferred ? `إلغاء تعميد تحويل دفعة ${p.name}؟` : `تعميد تحويل ${money(p.amount)} ريال إلى ${p.name}؟ سيُخصم المبلغ من رصيده.`)) return;
    try {
      const updated = await setTransferred.mutateAsync({ schedule: existing, paymentId: p.id, value: !p.transferred });
      setExisting(updated); setPayments(updated.payments.map(x => ({ ...x })));
      toast({ title: p.transferred ? 'أُلغي تعميد التحويل' : 'تم تعميد التحويل وخصمه من الرصيد' });
    } catch (e) { toast({ title: 'تعذر التعميد', description: e instanceof Error ? e.message : '', variant: 'destructive' }); }
  };
  const summary = paymentSummary(payments, budget);
  const own = schedules.find(s => s.user_id === user?.id);
  const totals = paymentSummary(schedules.flatMap(s => s.payments), schedules.reduce((sum, s) => sum + s.budget, 0));
  const canManage = (s: PaymentSchedule) => isAdmin || isManager || s.user_id === user?.id;
  const start = (schedule: PaymentSchedule | null, edit: boolean) => {
    setExisting(schedule); setEditable(edit); setBudget(schedule?.budget ?? DEFAULT_WEEKLY_BUDGET);
    setPayments(schedule ? schedule.payments.map(p => ({ ...p })) : []); setNotes(schedule?.notes || '');
    setSearch(''); setDirty(false); setOpen(true);
  };
  const close = (value: boolean) => {
    if (save.isPending) return;
    if (!value && dirty && !window.confirm('توجد تغييرات غير محفوظة. هل تريد إغلاق الجدول؟')) return;
    setOpen(value);
  };
  const update = (id: string, patch: Partial<ScheduledPayment>) => {
    setPayments(rows => rows.map(p => p.id === id ? { ...p, ...patch } : p)); setDirty(true);
  };
  const add = () => {
    setPayments(rows => [...rows, { id: crypto.randomUUID(), kind: 'contractor', party_id: '', name: '', amount: 0, notes: '' }]); setDirty(true);
  };
  const submit = async () => {
    const invalid = validatePayments(payments, budget);
    if (invalid) { toast({ title: invalid, variant: 'destructive' }); return; }
    if (summary.remaining < 0 && !window.confirm(`التوزيع يتجاوز الميزانية المقترحة بمبلغ ${money(-summary.remaining)} ريال. هل تريد الحفظ؟`)) return;
    try { await save.mutateAsync({ existing, budget, payments, notes }); setDirty(false); setOpen(false); toast({ title: 'تم حفظ جدول الدفعات الأسبوعية' }); }
    catch (e) { toast({ title: 'تعذر الحفظ', description: e instanceof Error ? e.message : '', variant: 'destructive' }); }
  };
  const print = async (s: PaymentSchedule) => {
    setPrinting(s.id);
    try { await printPaymentSchedule(s); }
    catch (e) { toast({ title: 'تعذرت الطباعة', description: e instanceof Error ? e.message : '', variant: 'destructive' }); }
    finally { setPrinting(null); }
  };
  const moveWeek = (delta: number) => setWeek(format(addWeeks(new Date(`${week}T12:00:00`), delta), 'yyyy-MM-dd'));

  return <div dir="rtl" className="space-y-6 text-foreground">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <h1 className="text-2xl font-bold flex items-center gap-2"><CalendarDays className="h-6 w-6 text-primary" />جدولة الدفعات الأسبوعية</h1>
      <PermissionButton pageName={PAGE} requirePermission="create" onClick={() => start(null, true)} disabled={!!own || isLoading}><Plus className="h-4 w-4 ml-2" />جدول أسبوعي جديد</PermissionButton>
    </div>
    <div className="flex flex-wrap items-center gap-3 border-y py-4">
      <Button size="icon" variant="outline" aria-label="الأسبوع السابق" onClick={() => moveWeek(-1)}><ChevronRight className="h-4 w-4" /></Button>
      <div className="flex items-center gap-2"><Label htmlFor="schedule-week">الأسبوع</Label><Input id="schedule-week" type="date" value={week} onChange={e => { if (e.target.value) setWeek(weekStart(e.target.value)); }} className="w-44" /></div>
      <Button size="icon" variant="outline" aria-label="الأسبوع التالي" onClick={() => moveWeek(1)}><ChevronLeft className="h-4 w-4" /></Button>
      <span className="text-sm text-muted-foreground" dir="ltr">{displayPaymentDate(week)} — {displayPaymentDate(weekEnd(week))}</span>
      <Button variant="ghost" onClick={() => setWeek(weekStart(new Date()))}>الأسبوع الحالي</Button>
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 border-b pb-5">
      {[
        ['المقترح لكل أسبوع', DEFAULT_WEEKLY_BUDGET], ['إجمالي المجدول', totals.total], ['دفعات المقاولين', totals.contractors], ['دفعات الموردين', totals.suppliers],
      ].map(([label, value]) => <div key={label}><p className="text-sm text-muted-foreground mb-2">{label}</p><p className="font-bold text-lg break-words">{money(Number(value))} <span>{RIYAL}</span></p></div>)}
    </div>
    {isLoading ? <p className="py-12 text-center text-muted-foreground">جارٍ تحميل الجداول…</p> : error ? <div className="py-8 space-y-3"><p className="text-destructive">تعذر تحميل جداول الدفعات</p><Button variant="outline" onClick={() => refetch()}>إعادة المحاولة</Button></div> : !schedules.length ? <div className="py-14 text-center space-y-3"><CalendarDays className="h-10 w-10 mx-auto text-muted-foreground" /><h2 className="font-semibold">لا توجد دفعات مجدولة لهذا الأسبوع</h2><PermissionButton pageName={PAGE} requirePermission="create" onClick={() => start(null, true)}><Plus className="h-4 w-4 ml-2" />إضافة جدول الدفعات</PermissionButton></div> : <div className="overflow-x-auto border rounded-lg"><Table className="min-w-[760px]"><TableHeader><TableRow>{['الجدول', 'المستفيدون', 'الميزانية', 'المجدول', 'المتبقي / التجاوز', 'الإجراءات'].map(h => <TableHead key={h} className="text-right">{h}</TableHead>)}</TableRow></TableHeader><TableBody>
      {schedules.map((s, index) => {
        const sum = paymentSummary(s.payments, s.budget);
        return <TableRow key={s.id}><TableCell className="font-medium">{s.user_id === user?.id ? 'جدولي الأسبوعي' : `جدول ${index + 1}`}</TableCell><TableCell>{s.payments.length}</TableCell><TableCell>{money(s.budget)} {RIYAL}</TableCell><TableCell>{money(sum.total)} {RIYAL}</TableCell><TableCell className={sum.remaining < 0 ? 'text-destructive' : 'text-foreground'}>{sum.remaining < 0 ? 'تجاوز: ' : ''}{money(Math.abs(sum.remaining))} {RIYAL}</TableCell><TableCell><div className="flex gap-1">
          <Button variant="ghost" size="icon" title="عرض الدفعات" aria-label="عرض الدفعات" onClick={() => start(s, false)}><Eye className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" title="طباعة / حفظ PDF" aria-label="طباعة / حفظ PDF" disabled={printing !== null} onClick={() => print(s)}>{printing === s.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}</Button>
          {canManage(s) && <><PermissionButton pageName={PAGE} requirePermission="edit" variant="ghost" size="icon" title="تعديل الجدول" aria-label="تعديل الجدول" onClick={() => start(s, true)}><Pencil className="h-4 w-4" /></PermissionButton><PermissionButton pageName={PAGE} requirePermission="delete" variant="ghost" size="icon" title="حذف الجدول" aria-label="حذف الجدول" onClick={() => setDeleting(s)}><Trash2 className="h-4 w-4 text-destructive" /></PermissionButton></>}
        </div></TableCell></TableRow>;
      })}
    </TableBody></Table></div>}

    <ContractorPaymentsSection works={extractWorks.data?.works || []} loading={extractWorks.isLoading} error={extractWorks.error} canApprove={isAdmin} />

    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-bold">أرصدة المقاولين والموردين بعد خصم الدفعات المعمّدة</h2><div className="relative w-full sm:w-64"><Search className="absolute right-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="بحث الأرصدة" className="pr-9" placeholder="بحث بالاسم" value={balanceSearch} onChange={e => setBalanceSearch(e.target.value)} /></div></div>
      <p className="text-sm text-muted-foreground">المستحق للمقاول = المستخلصات فقط، وللمورد = الفواتير. المدفوع = المستخلصات المدفوعة ودفعاتها المعمّدة + التحويلات التي تم تعميدها.</p>
      {balances.isLoading ? <p className="text-muted-foreground">جارٍ حساب الأرصدة…</p> : <div className="overflow-x-auto border rounded-lg max-h-96"><Table className="min-w-[700px]"><TableHeader><TableRow>{['النوع', 'الاسم', 'المستحق', 'المدفوع', 'المتبقي'].map(h => <TableHead key={h} className="text-right">{h}</TableHead>)}</TableRow></TableHeader><TableBody>
        {(balances.data || []).filter(b => b.name.includes(balanceSearch)).sort((a, b) => b.transferred - a.transferred || b.remaining - a.remaining).map(b => <TableRow key={`${b.kind}:${b.name}`}><TableCell><Badge variant="outline">{b.kind === 'contractor' ? 'مقاول' : 'مورد'}</Badge></TableCell><TableCell className="font-medium">{b.name}</TableCell><TableCell>{money(b.due)} {RIYAL}</TableCell><TableCell className="text-green-700">{money(b.transferred)} {RIYAL}</TableCell><TableCell className={b.remaining < 0 ? 'text-destructive font-bold' : 'font-bold'}>{money(b.remaining)} {RIYAL}</TableCell></TableRow>)}
        {!balances.data?.length && <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">لا توجد أرصدة</TableCell></TableRow>}
      </TableBody></Table></div>}
    </div>

    <Dialog open={open} onOpenChange={close}><DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto" dir="rtl"><DialogHeader><DialogTitle>{editable ? existing ? 'تعديل جدول الدفعات' : 'توزيع الدفعات الأسبوعية' : 'تفاصيل الدفعات الأسبوعية'}</DialogTitle><DialogDescription>{displayPaymentDate(week)} — {displayPaymentDate(weekEnd(week))}</DialogDescription></DialogHeader>
      <div className="grid sm:grid-cols-3 gap-4 border-y py-4">
        <div className="space-y-2"><Label htmlFor="weekly-budget">الميزانية المقترحة ({RIYAL})</Label><Input id="weekly-budget" type="number" min="0" step="0.01" value={Number.isNaN(budget) ? '' : budget} disabled={!editable || save.isPending} onChange={e => { setBudget(e.target.valueAsNumber); setDirty(true); }} /></div>
        <div><p className="text-sm text-muted-foreground">المبلغ الموزع</p><p className="font-bold mt-3">{money(summary.total)} {RIYAL}</p></div>
        <div className={summary.remaining < 0 ? 'text-destructive' : ''}><p className="text-sm">{summary.remaining < 0 ? 'تجاوز الميزانية المقترحة' : 'المتبقي للتوزيع'}</p><p className="font-bold mt-3">{money(Math.abs(summary.remaining))} {RIYAL}</p></div>
      </div>
      {parties.isLoading && editable && <p className="text-muted-foreground">جارٍ تحميل المقاولين والموردين…</p>}
      {parties.error && editable && <p className="text-destructive">{parties.error.message}</p>}
      <div className="flex flex-wrap justify-between gap-3"><div className="relative w-full sm:w-64"><Search className="absolute right-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="بحث المستفيدين" className="pr-9" placeholder="بحث باسم المستفيد" value={search} onChange={e => setSearch(e.target.value)} /></div>{editable && <PermissionButton pageName={PAGE} requirePermission={existing ? 'edit' : 'create'} variant="outline" onClick={add} disabled={save.isPending}><Plus className="h-4 w-4 ml-2" />إضافة مستفيد</PermissionButton>}</div>
      <div className="overflow-x-auto"><Table className="min-w-[820px]"><TableHeader><TableRow>{['النوع', 'المقاول / المورد', `المبلغ (${RIYAL})`, 'البيان / الملاحظات', 'التحويل', 'الرصيد المتبقي', ''].map((h, i) => <TableHead key={i} className="text-right">{h}</TableHead>)}</TableRow></TableHeader><TableBody>
        {payments.filter(p => !p.name || p.name.includes(search)).map(p => {
          const options = parties.data?.[p.kind] || [];
          const list = p.party_id && !options.some(x => x.id === p.party_id) ? [{ id: p.party_id, name: p.name }, ...options] : options;
          return <TableRow key={p.id}><TableCell className="w-32">{editable ? <Select value={p.kind} disabled={save.isPending} onValueChange={kind => update(p.id, { kind: kind as PaymentKind, party_id: '', name: '' })}><SelectTrigger aria-label="نوع المستفيد"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="contractor">مقاول</SelectItem><SelectItem value="supplier">مورد</SelectItem></SelectContent></Select> : <Badge variant="outline">{p.kind === 'contractor' ? 'مقاول' : 'مورد'}</Badge>}</TableCell>
          <TableCell className="min-w-56">{editable ? <Select value={p.party_id} disabled={save.isPending} onValueChange={id => { const selected = list.find(x => x.id === id); if (selected) update(p.id, { party_id: id, name: selected.name }); }}><SelectTrigger aria-label="المقاول أو المورد"><SelectValue placeholder="اختر المستفيد" /></SelectTrigger><SelectContent>{list.filter(x => x.id === p.party_id || !payments.some(other => other.id !== p.id && other.kind === p.kind && other.party_id === x.id)).map(x => <SelectItem key={x.id} value={x.id}>{x.name}</SelectItem>)}</SelectContent></Select> : p.name}</TableCell>
          <TableCell className="w-40">{editable ? <Input aria-label="مبلغ الدفعة" type="number" readOnly={!!p.transferred && !canApprove} min="0.01" step="0.01" value={Number.isNaN(p.amount) ? '' : p.amount || ''} disabled={save.isPending} onChange={e => update(p.id, { amount: e.target.valueAsNumber })} /> : `${money(p.amount)} ${RIYAL}`}</TableCell>
          <TableCell>{editable ? <Input aria-label="بيان الدفعة" value={p.notes} disabled={save.isPending} onChange={e => update(p.id, { notes: e.target.value })} /> : p.notes || '—'}</TableCell>
          <TableCell className="whitespace-nowrap">{p.transferred ? <div className="space-y-1"><Badge className="bg-green-600 hover:bg-green-600"><CheckCircle2 className="h-3 w-3 ml-1" />معمّد ومحوّل</Badge>{p.transferred_at && <p className="text-xs text-muted-foreground" dir="ltr">{displayPaymentDate(p.transferred_at.slice(0, 10))}</p>}</div> : <Badge variant="outline">لم يُحوَّل</Badge>}
            {!editable && canApprove && existing && <Button size="sm" variant={p.transferred ? 'ghost' : 'default'} className="mr-2" disabled={setTransferred.isPending} onClick={() => toggleTransfer(p)}>{p.transferred ? <><Undo2 className="h-3 w-3 ml-1" />إلغاء</> : <><CheckCircle2 className="h-3 w-3 ml-1" />تعميد التحويل</>}</Button>}</TableCell>
          <TableCell className="whitespace-nowrap">{(() => { const b = balanceOf(p); return b ? <span className={b.remaining < 0 ? 'text-destructive' : ''}>{money(b.remaining)} {RIYAL}</span> : '—'; })()}</TableCell><TableCell>{editable && !(p.transferred && !canApprove) && <PermissionButton pageName={PAGE} requirePermission={existing ? 'edit' : 'create'} variant="ghost" size="icon" title="إزالة المستفيد من التوزيع" aria-label="إزالة المستفيد من التوزيع" disabled={save.isPending} onClick={() => { setPayments(rows => rows.filter(x => x.id !== p.id)); setDirty(true); }}><Trash2 className="h-4 w-4 text-destructive" /></PermissionButton>}</TableCell></TableRow>;
        })}
        {!payments.length && <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">لم تُضف دفعات بعد</TableCell></TableRow>}
      </TableBody></Table></div>
      <div className="text-sm flex flex-wrap gap-5 border-t pt-3"><span>المقاولون: {money(summary.contractors)} {RIYAL}</span><span>الموردون: {money(summary.suppliers)} {RIYAL}</span><span>{payments.length} مستفيد</span></div>
      <div className="space-y-2"><Label htmlFor="week-notes">ملاحظات الأسبوع</Label><Textarea id="week-notes" value={notes} disabled={!editable || save.isPending} onChange={e => { setNotes(e.target.value); setDirty(true); }} /></div>
      <DialogFooter className="gap-2"><Button variant="outline" onClick={() => close(false)} disabled={save.isPending}>إغلاق</Button>{editable ? <PermissionButton pageName={PAGE} requirePermission={existing ? 'edit' : 'create'} onClick={submit} disabled={save.isPending || !payments.length}>{save.isPending ? <Loader2 className="h-4 w-4 ml-2 animate-spin" /> : <Save className="h-4 w-4 ml-2" />}حفظ الجدول</PermissionButton> : existing && <Button onClick={() => existing && print(existing)} disabled={printing !== null}><Printer className="h-4 w-4 ml-2" />طباعة / حفظ PDF</Button>}</DialogFooter>
    </DialogContent></Dialog>
    <Dialog open={!!deleting} onOpenChange={value => { if (!value && !remove.isPending) setDeleting(null); }}><DialogContent dir="rtl"><DialogHeader><DialogTitle>حذف جدول الدفعات؟</DialogTitle><DialogDescription>سيُحذف التوزيع المحفوظ لهذا الجدول فقط، ولن تتأثر بيانات المقاولين أو الموردين.</DialogDescription></DialogHeader><DialogFooter className="gap-2"><Button variant="outline" disabled={remove.isPending} onClick={() => setDeleting(null)}>إلغاء</Button><PermissionButton pageName={PAGE} requirePermission="delete" variant="destructive" disabled={remove.isPending} onClick={async () => { if (!deleting) return; try { await remove.mutateAsync(deleting); setDeleting(null); toast({ title: 'تم حذف الجدول' }); } catch (e) { toast({ title: 'تعذر الحذف', description: e instanceof Error ? e.message : '', variant: 'destructive' }); } }}>حذف الجدول</PermissionButton></DialogFooter></DialogContent></Dialog>
  </div>;
}
