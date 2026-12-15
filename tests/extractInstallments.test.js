import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildInstallments, installmentTotals, installmentExtract } from '../src/lib/extractInstallments.ts';

test('approved payment counts as paid and is deducted', () => {
  const r = installmentTotals({ amount: 100000, payment_type: 'دفعات', status: 'قيد المراجعة', installments_approvals: [
    { index: 1, amount: 60000, approved: true }, { index: 2, amount: 40000, approved: false }] });
  assert.equal(r.paid, 60000); assert.equal(r.remaining, 40000);
});
test('no approved payment means nothing paid', () => {
  const r = installmentTotals({ amount: 5000, payment_type: 'دفعات', installments_approvals: [{ index: 1, amount: 5000, approved: false }] });
  assert.equal(r.paid, 0); assert.equal(r.remaining, 5000);
});
test('editing amounts keeps approval of existing payment', () => {
  const r = buildInstallments([70000, 30000], [{ index: 1, amount: 100000, approved: true, approved_at: 'x', approved_by: 'u' }]);
  assert.equal(r[0].approved, true); assert.equal(r[0].amount, 70000); assert.equal(r[1].approved, false);
});

test('approved payment extract shows only its amount and earlier paid payments as previous', () => {
  const e = { amount: 100000, installments_approvals: [
    { index: 1, amount: 40000, approved: true, approved_at: null, approved_by: null },
    { index: 2, amount: 30000, approved: true, approved_at: null, approved_by: null },
    { index: 3, amount: 30000, approved: false, approved_at: null, approved_by: null }] };
  const r = installmentExtract(e, 2);
  assert.equal(r.current, 30000); assert.equal(r.previous, 40000); assert.equal(r.remaining, 30000);
});

test('deleting an unapproved payment keeps the approval of the payment after it', () => {
  const prev = [{ index: 1, amount: 40000, approved: false, approved_at: null, approved_by: null },
    { index: 2, amount: 60000, approved: true, approved_at: 'x', approved_by: 'u' }];
  const r = buildInstallments([60000], prev, [2]);
  assert.deepEqual(r, [{ index: 1, amount: 60000, approved: true, approved_at: 'x', approved_by: 'u' }]);
  assert.equal(installmentTotals({ amount: 100000, payment_type: 'دفعات', installments_approvals: r }).paid, 60000);
});
test('a new payment added after a deletion starts unapproved', () => {
  const prev = [{ index: 1, amount: 40000, approved: true, approved_at: 'x', approved_by: 'u' }, { index: 2, amount: 60000, approved: false, approved_at: null, approved_by: null }];
  const r = buildInstallments([40000, 10000], prev, [1, null]);
  assert.equal(r[0].approved, true); assert.equal(r[1].approved, false);
});
