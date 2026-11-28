import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calculate, parseNum, validateReading, validateSettings, toCSV, round2 } from '../src/calc.js';

test('calculate: різниця і сума', () => {
  assert.deepEqual(calculate(12000, 12150, 4.32), { diff: 150, sum: 648 });
  assert.deepEqual(calculate(100.5, 101.7, 4.32), { diff: 1.2, sum: 5.18 });
  assert.deepEqual(calculate(500, 500, 4.32), { diff: 0, sum: 0 });
});

test('round2', () => {
  assert.equal(round2(1.005), 1.01);
  assert.equal(round2(0.1 + 0.2), 0.3);
});

test('parseNum приймає кому і пробіли', () => {
  assert.equal(parseNum('4,32'), 4.32);
  assert.equal(parseNum(' 12 150 '), 12150);
  assert.ok(Number.isNaN(parseNum('')));
  assert.ok(Number.isNaN(parseNum('abc')));
});

test('validateReading', () => {
  const ok = { date: '2026-11-28', current: 150, previous: 100, lastDate: '2026-10-28' };
  assert.equal(validateReading(ok), null);
  assert.match(validateReading({ ...ok, date: '' }), /дату/);
  assert.match(validateReading({ ...ok, current: NaN }), /новий показник/i);
  assert.match(validateReading({ ...ok, current: 90 }), /менший/);
  assert.match(validateReading({ ...ok, date: '2026-09-01' }), /раніша/);
  assert.equal(validateReading({ ...ok, current: 100 }), null);
});

test('validateSettings', () => {
  assert.equal(validateSettings({ account: '123', tariff: 4.32, initial: 0 }), null);
  assert.match(validateSettings({ account: ' ', tariff: 4.32, initial: 0 }), /рахунку/);
  assert.match(validateSettings({ account: '1', tariff: 0, initial: 0 }), /Тариф/);
  assert.match(validateSettings({ account: '1', tariff: 4.32, initial: -1 }), /Початковий/);
});

test('toCSV', () => {
  const csv = toCSV({ account: '777', name: 'Дім' }, [
    { date: '2026-11-28', previous: 100, current: 150, diff: 50, tariff: 4.32, sum: 216 },
  ]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.equal(lines[1], '777;Дім;2026-11-28;100;150;50;4.32;216');
});
