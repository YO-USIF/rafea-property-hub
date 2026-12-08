export interface Installment { index: number; amount: number; approved: boolean; approved_at: string | null; approved_by: string | null }

const cents = (n: unknown) => Math.round((Number(n) || 0) * 100);

/** Rebuilds the installment list from manually entered amounts, keeping approval state per index. */
export function buildInstallments(amounts: number[], previous: Installment[] = []): Installment[] {
  return amounts.map((amount, i) => {
    const old = previous.find(p => p.index === i + 1);
    return old ? { ...old, amount: cents(amount) / 100 } : { index: i + 1, amount: cents(amount) / 100, approved: false, approved_at: null, approved_by: null };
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
