import { describe, expect, it } from 'bun:test';
import { DEFAULT_WEEKLY_BUDGET, paymentSummary, validatePayments, weekStart, weekEnd } from '../src/lib/paymentSchedule.ts';
const payment = (kind, amount, id = kind) => ({ id, kind, party_id: id, name: id, amount, notes: '' });
describe('weekly manual payments', () => {
  it('starts with the requested SAR 200,000 proposed budget', () => expect(DEFAULT_WEEKLY_BUDGET).toBe(200000));
  it('preserves manually allocated contractor and supplier amounts', () => {
    expect(paymentSummary([payment('contractor', 125000), payment('supplier', 50000)], 200000)).toEqual({ contractors: 125000, suppliers: 50000, total: 175000, remaining: 25000 });
  });
  it('treats the budget as proposed rather than a mandatory ceiling', () => {
    const rows = [payment('contractor', 210000)];
    expect(validatePayments(rows, 200000)).toBeNull();
    expect(paymentSummary(rows, 200000).remaining).toBe(-10000);
  });
  it('keeps each schedule within a seven-day Sunday-to-Saturday week', () => {
    expect(weekStart('2026-12-09')).toBe('2026-12-06');
    expect(weekEnd('2026-12-06')).toBe('2026-12-12');
  });
  it('rejects duplicate beneficiaries', () => expect(validatePayments([payment('supplier', 100), payment('supplier', 200)], 200000)).not.toBeNull());
  it('rejects zero or negative allocations', () => {
    expect(validatePayments([payment('supplier', 0)], 200000)).not.toBeNull();
    expect(validatePayments([payment('supplier', -1)], 200000)).not.toBeNull();
  });
  it('calculates decimal allocations without floating-point drift', () => expect(paymentSummary([payment('contractor', 0.1), payment('supplier', 0.2)], 1).remaining).toBe(0.7));
});
