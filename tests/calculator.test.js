import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculate } from '../lib/calculator.js';

const order = { basePrice: 10000, quantity: 2, buyerType: 'regular', daysBefore: 14 };

test('regular: 2 × 10,000 + 1,000 fee', () => {
  assert.deepEqual(calculate(order), {
    category: 'regular', discounts: [], pricePerTicket: 10000,
    subtotal: 20000, serviceFee: 1000, total: 21000
  });
});

test('student: 2 × 8,000 + 800 fee', () => {
  assert.deepEqual(calculate({ ...order, buyerType: 'student' }), {
    category: 'student', discounts: [{ label: 'Student', percent: 20 }],
    pricePerTicket: 8000, subtotal: 16000, serviceFee: 800, total: 16800
  });
});

test('senior: 30% replaces the student discount', () => {
  const result = calculate({ ...order, buyerType: 'senior' });
  assert.equal(result.category, 'senior');
  assert.equal(result.total, 14700);
  assert.deepEqual(result.discounts, [{ label: 'Senior', percent: 30 }]);
});

test('29 days and 9 tickets qualify for neither extra discount', () => {
  const result = calculate({ ...order, daysBefore: 29, quantity: 9 });
  assert.deepEqual(result.discounts, []);
  assert.equal(result.total, 94500);
});

test('exactly 30 days qualifies for early bird', () => {
  assert.equal(calculate({ ...order, daysBefore: 30 }).total, 17850);
});

test('exactly 10 tickets qualifies for group pricing', () => {
  assert.equal(calculate({ ...order, quantity: 10 }).total, 94500);
});

test('student + early bird + group: 10,000 × .8 × .85 × .9 = 6,120', () => {
  const result = calculate({ ...order, buyerType: 'student', daysBefore: 30, quantity: 10 });
  assert.deepEqual(result.discounts.map(d => d.percent), [20, 15, 10]);
  assert.equal(result.pricePerTicket, 6120);
  assert.equal(result.serviceFee, 3060);
  assert.equal(result.total, 64260);
});

test('fractions are retained until rendering', () => {
  const result = calculate({ basePrice: 1.01, buyerType: 'senior', daysBefore: 35, quantity: 12 });
  assert.ok(Math.abs(result.total - 6.814773) < 1e-10);
});

test('one free ticket on the event day has no fee', () => {
  const result = calculate({ ...order, basePrice: 0, quantity: 1, daysBefore: 0 });
  assert.equal(result.total, 0);
  assert.equal(result.serviceFee, 0);
});
