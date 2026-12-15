export interface Installment { index: number; amount: number; approved: boolean; approved_at: string | null; approved_by: string | null }

const cents = (n: unknown) => Math.round((Number(n) || 0) * 100);

/**
 * Rebuilds the installment list from manually entered amounts. `origins[i]` is the saved index the row came
 * from (null for a new row), so approval follows the payment itself when rows before it are deleted.
 * Without `origins`, rows map to saved payments by position.
 */
export function buildInstallments(amounts: number[], previous: Installment[] = [], origins?: (number | null)[]): Installment[] {
  return amounts.map((amount, i) => {
    const origin = origins ? origins[i] : i + 1;
    const old = origin == null ? undefined : previous.find(p => p.index === origin);
    return old ? { ...old, index: i + 1, amount: cents(amount) / 100 } : { index: i + 1, amount: cents(amount) / 100, approved: false, approved_at: null, approved_by: null };
  });
}

/** Approved payments are what has been paid on the extract; the rest stays due. */
export function installmentTotals(extract: { amount?: number | null; payment_type?: string | null; status?: string | null; installments_approvals?: any }) {
  const total = cents(extract.amount);
  const list: Installment[] = extract.payment_type === 'دفعات' && Array.isArray(extract.installments_approvals) ? extract.installments_approvals : [];
  const paid = extract.status === 'مدفوع' ? total : list.filter(i => i.approved).reduce((s, i) => s + cents(i.amount), 0);
  const entered = list.reduce((s, i) => s + cents(i.amount), 0);
  return { total: total / 100, paid: Math.min(paid, total) / 100, remaining: Math.max(0, total - paid) / 100, unentered: Math.max(0, total - entered) / 100 };
}

/** Figures for the extract issued for one approved payment: earlier approved payments count as previously paid. */
export function installmentExtract(extract: { amount?: number | null; installments_approvals?: any }, index: number) {
  const list: Installment[] = Array.isArray(extract.installments_approvals) ? extract.installments_approvals : [];
  const current = list.find(i => i.index === index);
  const previousList = list.filter(i => i.approved && i.index !== index && (i.index < index));
  const previous = previousList.reduce((s, i) => s + cents(i.amount), 0);
  const now = cents(current?.amount);
  const total = cents(extract.amount);
  return { current: now / 100, previous: previous / 100, previousList, remaining: Math.max(0, total - previous - now) / 100 };
}
