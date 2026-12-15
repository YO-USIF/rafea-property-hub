import { addDays, format, startOfWeek } from 'date-fns';

export const DEFAULT_WEEKLY_BUDGET = 200_000;
export type PaymentKind = 'contractor' | 'supplier';
export interface ScheduledPayment {
  id: string;
  kind: PaymentKind;
  party_id: string;
  name: string;
  amount: number;
  notes: string;
  transferred?: boolean;
  transferred_at?: string | null;
  transferred_by?: string | null;
}
export function weekStart(date: string | Date): string {
  return format(startOfWeek(typeof date === 'string' ? new Date(`${date}T12:00:00`) : date, { weekStartsOn: 0 }), 'yyyy-MM-dd');
}
export const weekEnd = (date: string) => format(addDays(new Date(`${date}T12:00:00`), 6), 'yyyy-MM-dd');
export const displayPaymentDate = (date: string) => format(new Date(`${date}T12:00:00`), 'dd/MM/yyyy');
export const money = (amount: number) => amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cents = (n: number) => Math.round(n * 100);
export function paymentSummary(payments: ScheduledPayment[], budget: number) {
  const contractors = payments.filter(p => p.kind === 'contractor').reduce((sum, p) => sum + cents(p.amount), 0);
  const suppliers = payments.filter(p => p.kind === 'supplier').reduce((sum, p) => sum + cents(p.amount), 0);
  return { contractors: contractors / 100, suppliers: suppliers / 100, total: (contractors + suppliers) / 100, remaining: (cents(budget) - contractors - suppliers) / 100 };
}
export function validatePayments(payments: ScheduledPayment[], budget: number): string | null {
  if (!Number.isFinite(budget) || budget < 0) return 'أدخل ميزانية صالحة';
  const seen = new Set<string>();
  for (const p of payments) {
    if (!p.party_id || !p.name.trim()) return 'اختر المقاول أو المورد لكل دفعة';
    if (!Number.isFinite(p.amount) || p.amount <= 0 || Math.abs(p.amount * 100 - cents(p.amount)) > 0.00001) return 'أدخل مبلغاً موجباً وبمنزلتين عشريتين كحد أقصى لكل دفعة';
    const key = `${p.kind}:${p.party_id}`;
    if (seen.has(key)) return 'المستفيد مكرر؛ عدّل مبلغ دفعته الحالية';
    seen.add(key);
  }
  return null;
}

export interface PartyBalance { kind: PaymentKind; name: string; due: number; transferred: number; remaining: number }
/** Approved (transferred) scheduled payments are deducted from each party's dues; untransferred ones are not. */
export function partyBalances(dues: { kind: PaymentKind; name: string; amount: number; paid?: number }[], payments: ScheduledPayment[]): PartyBalance[] {
  const map = new Map<string, { kind: PaymentKind; name: string; due: number; paid: number }>();
  const get = (kind: PaymentKind, name: string) => {
    const key = `${kind}:${name.trim()}`;
    if (!map.has(key)) map.set(key, { kind, name: name.trim(), due: 0, paid: 0 });
    return map.get(key)!;
  };
  // `paid` is what a document already records as paid (paid extracts, approved extract payments).
  dues.forEach(d => { if (d.name?.trim()) { const b = get(d.kind, d.name); b.due += cents(Number(d.amount) || 0); b.paid += cents(Number(d.paid) || 0); } });
  payments.filter(p => p.transferred).forEach(p => { get(p.kind, p.name).paid += cents(p.amount); });
  return [...map.values()].filter(b => b.paid > 0 || b.due > 0).map(b => ({ kind: b.kind, name: b.name, due: b.due / 100, transferred: b.paid / 100, remaining: (b.due - b.paid) / 100 }));
}
