import { installmentTotals } from './extractInstallments';
import { partyBalances, type ScheduledPayment } from './paymentSchedule';
export interface ContractorWork {
  id: string; contractor_name: string; project_id: string | null; project_name: string;
  amount: number; number: string; date: string; description: string | null; kind: 'extract'; status: string;
  payment_type?: string | null; installments_approvals?: unknown;
}
// The statement covers extracts only: assignment orders never enter contractor dues.
export function contractorDues(names: string[], works: ContractorWork[], payments: ScheduledPayment[]) {
  const extracts = works.filter(w => w.kind === 'extract');
  const balances = partyBalances(extracts.map(w => ({ kind: 'contractor', name: w.contractor_name, amount: Number(w.amount) })), payments.filter(p => p.kind === 'contractor'));
  const paidExtracts = new Map<string, number>();
  // Paid extracts count in full; approved payments of an extract count as paid.
  extracts.forEach(w => {
    const name = w.contractor_name.trim();
    paidExtracts.set(name, (paidExtracts.get(name) || 0) + Math.round(installmentTotals(w).paid * 100));
  });
  const allNames = [...new Set([...names.map(n => n.trim()), ...balances.map(b => b.name)])].filter(Boolean);
  return allNames.map(name => {
    const documents = extracts.filter(w => w.contractor_name.trim() === name);
    const projects = new Map<string, { key: string; name: string; due: number; count: number }>();
    documents.forEach(w => {
      const key = w.project_id || `external:${w.project_name.trim()}`;
      const p = projects.get(key) || { key, name: w.project_name || 'غير محدد', due: 0, count: 0 };
      p.due += Math.round(Number(w.amount) * 100); p.count++; projects.set(key, p);
    });
    const b = balances.find(b => b.name === name);
    const due = b?.due || 0;
    const transferred = Math.round(((paidExtracts.get(name) || 0) + (b?.transferred || 0) * 100)) / 100;
    return { name, due, transferred, remaining: Math.round((due - transferred) * 100) / 100, documents,
      projects: [...projects.values()].map(p => ({ ...p, due: p.due / 100 })) };
  }).sort((a, b) => b.remaining - a.remaining || a.name.localeCompare(b.name, 'ar'));
}
export type ContractorDue = ReturnType<typeof contractorDues>[number];
