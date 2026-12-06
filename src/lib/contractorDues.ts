import { partyBalances, type ScheduledPayment } from './paymentSchedule';
export interface ContractorWork {
  id: string; contractor_name: string; project_id: string | null; project_name: string;
  amount: number; number: string; date: string; description: string | null; kind: 'extract' | 'assignment';
}
export function contractorDues(names: string[], works: ContractorWork[], payments: ScheduledPayment[]) {
  const balances = partyBalances(works.map(w => ({ kind: 'contractor', name: w.contractor_name, amount: Number(w.amount) })), payments.filter(p => p.kind === 'contractor'));
  const allNames = [...new Set([...names.map(n => n.trim()), ...balances.map(b => b.name)])].filter(Boolean);
  return allNames.map(name => {
    const documents = works.filter(w => w.contractor_name.trim() === name);
    const projects = new Map<string, { key: string; name: string; extracts: number; assignments: number; due: number; count: number }>();
    documents.forEach(w => {
      const key = w.project_id || `external:${w.project_name.trim()}`;
      const p = projects.get(key) || { key, name: w.project_name || 'غير محدد', extracts: 0, assignments: 0, due: 0, count: 0 };
      const amount = Math.round(Number(w.amount) * 100);
      if (w.kind === 'extract') p.extracts += amount; else p.assignments += amount;
      p.due += amount; p.count++; projects.set(key, p);
    });
    const b = balances.find(b => b.name === name);
    return { name, due: b?.due || 0, transferred: b?.transferred || 0, remaining: b?.remaining || 0, documents,
      projects: [...projects.values()].map(p => ({ ...p, extracts: p.extracts / 100, assignments: p.assignments / 100, due: p.due / 100 })) };
  }).sort((a, b) => b.remaining - a.remaining || a.name.localeCompare(b.name, 'ar'));
}
export type ContractorDue = ReturnType<typeof contractorDues>[number];
