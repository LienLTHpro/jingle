// Test bộ tính lịch duy nhất js/schedule.js (INCOME_SCHEDULE_SPEC §5.2, AC-I11, AC-I23). Chạy: node tests/schedule.test.mjs
import assert from 'node:assert/strict';
import * as S from '../js/schedule.js';
import { duesBetween } from '../js/analysis.js';

let pass = 0, fail = 0;
function check(name, fn) {
  try { fn(); pass++; } catch (e) { fail++; console.log(`✗ ${name}\n   ${String(e.stack || e.message).split('\n').slice(0, 4).join('\n   ')}`); }
}

const Y = ['2027-01-01', '2027-12-31'];
check('AC-I11: học phí months [8,1] ngày 10 trong năm 2027 → 10/1, 10/8', () => {
  assert.deepEqual(S.dueDates({ freq: 'months', months: [8, 1], day: 10 }, ...Y), ['2027-01-10', '2027-08-10']);
});
check('AC-I11: days [5,20] → 24 hạn/năm', () => {
  const d = S.dueDates({ freq: 'month', days: [5, 20], day: 5 }, ...Y);
  assert.equal(d.length, 24); assert.equal(d[0], '2027-01-05'); assert.equal(d[1], '2027-01-20');
});
check('AC-I11: month interval 4 neo T3 → T3, T7, T11', () => {
  assert.deepEqual(S.dueDates({ freq: 'month', interval: 4, month: 3, day: 1, startDate: '2026-01-01' }, ...Y), ['2027-03-01', '2027-07-01', '2027-11-01']);
  // không có month thì neo theo tháng của startDate
  assert.deepEqual(S.dueDates({ freq: 'month', interval: 4, day: 1, startDate: '2026-03-15' }, ...Y), ['2027-03-01', '2027-07-01', '2027-11-01']);
});
check('AC-I11: once → 1 hạn; ngày 31 tháng 2 → cuối tháng', () => {
  assert.deepEqual(S.dueDates({ freq: 'once', startDate: '2027-01-20' }, '2026-01-01', '2030-12-31'), ['2027-01-20']);
  assert.deepEqual(S.dueDates({ freq: 'month', day: 31 }, '2027-02-01', '2027-02-28'), ['2027-02-28']);
  assert.deepEqual(S.dueDates({ freq: 'month', days: [30, 31] }, '2027-02-01', '2027-02-28'), ['2027-02-28']);
});
check('day null: thu → cuối tháng, chi → ngày 1', () => {
  assert.deepEqual(S.dueDates({ type: 'thu', freq: 'month', day: null }, '2027-02-01', '2027-02-28'), ['2027-02-28']);
  assert.deepEqual(S.dueDates({ type: 'chi', freq: 'month', day: null }, '2027-02-01', '2027-02-28'), ['2027-02-01']);
});
check('startDate/endDate cắt khoảng; quý, năm, tuần như bản cũ', () => {
  assert.deepEqual(S.dueDates({ freq: 'month', day: 5, startDate: '2027-03-06', endDate: '2027-05-05' }, ...Y), ['2027-04-05', '2027-05-05']);
  assert.deepEqual(S.dueDates({ freq: 'quarter', day: 5, month: 1, startDate: '2026-01-01' }, '2026-01-01', '2026-12-31'), ['2026-01-05', '2026-04-05', '2026-07-05', '2026-10-05']);
  assert.deepEqual(S.dueDates({ freq: 'year', day: 29, month: 2, startDate: '2024-01-01' }, '2027-01-01', '2028-12-31'), ['2027-02-28', '2028-02-29']);
  assert.deepEqual(S.dueDates({ freq: 'week', day: 1, startDate: '2026-12-01' }, '2026-12-01', '2026-12-20'), ['2026-12-07', '2026-12-14']);
  assert.deepEqual(S.dueDates({ freq: 'week', day: 1, interval: 2, startDate: '2026-12-07' }, '2026-12-01', '2026-12-31'), ['2026-12-07', '2026-12-21']);
});
const CASES = [
  { freq: 'months', months: [8, 1], day: 10 }, { freq: 'month', days: [5, 20], day: 5 }, { freq: 'month', interval: 4, month: 3, day: 1, startDate: '2026-01-01' },
  { freq: 'once', startDate: '2027-01-20' }, { freq: 'month', day: 31 }, { freq: 'quarter', day: 10, month: 1, startDate: '2026-01-01' },
  { freq: 'year', day: 29, month: 2, startDate: '2025-01-01' }, { freq: 'week', day: 1 }, { freq: 'month', interval: 6, day: 30, startDate: '2026-06-30' },
  { freq: 'year', day: 15, month: 8 }, { type: 'thu', freq: 'month', day: null },
];
check('perMonth (§4.1)', () => {
  assert.equal(S.perMonth({ freq: 'month', amount: 12e6, day: 5 }), 12e6);
  assert.equal(S.perMonth({ freq: 'month', days: [5, 20], amount: 1e6 }), 2e6);
  assert.equal(S.perMonth({ freq: 'month', interval: 6, amount: 48e6 }), 8e6);
  assert.equal(S.perMonth({ freq: 'quarter', amount: 3e6 }), 1e6);
  assert.equal(S.perMonth({ freq: 'year', amount: 18e6 }), 1.5e6);
  assert.equal(S.perMonth({ freq: 'months', months: [8, 1], amount: 48e6 }), 8e6);
  assert.equal(Math.round(S.perMonth({ freq: 'week', amount: 120000 })), 520000);
  assert.equal(S.perMonth({ freq: 'once', amount: 5e6, startDate: '2027-01-20' }), 0);
  assert.equal(S.perMonth({ freq: 'month', amount: 5e6, active: false }), 0);
  assert.equal(S.perMonth({ freq: 'month', amount: 5e6, endDate: '2026-01-31' }, { today: '2026-12-26' }), 0);
  assert.equal(S.perMonth({ amount: 4e6 }), 4e6); // dữ liệu cũ thiếu freq = hằng tháng
});
check('gapMonths: T8→T1 = 5, T1→T8 = 7; once = 1; năm = 12', () => {
  const hp = { freq: 'months', months: [8, 1], day: 10 };
  assert.equal(S.gapMonths(hp, '2027-08-10'), 5); assert.equal(S.gapMonths(hp, '2027-01-10'), 7);
  assert.equal(S.gapMonths({ freq: 'once' }), 1); assert.equal(S.gapMonths({ freq: 'year' }), 12); assert.equal(S.gapMonths({ freq: 'month', interval: 6 }), 6);
});
check('nextDue/prevDue với handled', () => {
  const r = { freq: 'months', months: [8, 1], day: 10, startDate: '2026-01-01' };
  assert.equal(S.nextDue(r, '2027-01-11'), '2027-08-10');
  assert.equal(S.nextDue(r, '2027-01-01', (d) => d === '2027-01-10'), '2027-08-10');
  assert.equal(S.prevDue(r, '2027-08-10'), '2027-01-10');
  assert.equal(S.nextDue({ freq: 'year', interval: 2, month: 3, day: 1, startDate: '2027-01-01' }, '2027-04-01'), '2029-03-01');
  assert.equal(S.nextDue({ freq: 'once', startDate: '2027-01-20' }, '2027-01-21'), null);
});
check('scheduleLabel', () => {
  assert.equal(S.scheduleLabel({ freq: 'year', month: 8, day: 15 }), 'Hằng năm · 15/8');
  assert.equal(S.scheduleLabel({ freq: 'months', months: [8, 1], day: 10 }), 'Theo tháng · 10/8, 10/1');
  assert.equal(S.scheduleLabel({ freq: 'month', days: [5, 20] }), '2 lần/tháng · 5, 20');
  assert.equal(S.scheduleLabel({ freq: 'month', day: 5 }), 'Hằng tháng · ngày 5');
  assert.equal(S.scheduleLabel({ freq: 'quarter', month: 1, day: 15 }), 'Hằng quý · T1, T4, T7, T10 · ngày 15');
  assert.equal(S.scheduleLabel({ freq: 'month', interval: 4, month: 3, day: 1 }), 'Mỗi 4 tháng · T3, T7, T11 · ngày 1');
  assert.equal(S.scheduleLabel({ freq: 'once', startDate: '2027-01-20' }), 'Một lần · 20/01/2027');
});
check('AC-I23: toRRule', () => {
  assert.equal(S.toRRule({ freq: 'months', months: [8, 1], day: 10 }), 'FREQ=YEARLY;BYMONTH=8,1;BYMONTHDAY=10');
  assert.equal(S.toRRule({ freq: 'month', days: [5, 20] }), 'FREQ=MONTHLY;BYMONTHDAY=5,20');
  assert.equal(S.toRRule({ freq: 'once', startDate: '2027-01-20' }), '');
  assert.equal(S.toRRule({ freq: 'month', day: 10 }), 'FREQ=MONTHLY;BYMONTHDAY=10');
  assert.equal(S.toRRule({ freq: 'month', day: 31 }), 'FREQ=MONTHLY;BYMONTHDAY=-1');
});
check('FREQ_OPTIONS: toSchedule ↔ freqOptionOf khớp nhau', () => {
  const f = { day: 10, days: [5, 20], month: 8, months: [8, 1], interval: 4, startDate: '2027-01-20', weekday: 1 };
  for (const o of S.FREQ_OPTIONS) assert.equal(S.freqOptionOf(o.toSchedule(f)), o.id, o.id);
  assert.deepEqual(S.FREQ_OPTIONS.find((o) => o.id === 'months').fromSchedule({ freq: 'months', months: [8, 1], day: 10 }), { day: 10, months: [8, 1] });
});
check('daysToNext > 300 khi chọn tháng đã qua (AC-I22)', () => {
  assert.ok(S.daysToNext({ freq: 'year', month: 12, day: 1, startDate: '2026-01-01' }, '2026-12-26') > 300);
  assert.ok(S.daysToNext({ freq: 'year', month: 1, day: 15, startDate: '2026-01-01' }, '2026-12-26') < 30);
});

// store và analysis dùng chung schedule.dueDates
const mem = new Map();
globalThis.localStorage = { get length() { return mem.size; }, key: (i) => [...mem.keys()][i], getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { store } = await import('../js/store.js');
check('AC-I11: store.dueDates ≡ analysis.duesBetween ≡ schedule.dueDates', () => {
  for (const c of CASES) {
    const a = S.dueDates(c, '2026-06-01', '2028-06-30');
    assert.deepEqual(store.dueDates(c, '2026-06-01', '2028-06-30'), a, JSON.stringify(c));
    assert.deepEqual(duesBetween(c, '2026-06-01', '2028-06-30'), a, JSON.stringify(c));
  }
});

// ---- V2 (INCOME_V2_CB_SPEC §4.1): số tiền từng kỳ, hạn đã lùi
check('V2 amountAt: lương 2 kỳ (tạm ứng 15 + quyết toán 30) mỗi kỳ một số; ngày 30 tháng 2 → 28/2 vẫn đúng kỳ 2; không có dayAmounts → amount', () => {
  const s = { freq: 'month', days: [15, 30], day: 15, amount: 10e6, dayAmounts: [8e6, 12e6] };
  assert.equal(S.amountAt(s, '2027-01-15'), 8e6); assert.equal(S.amountAt(s, '2027-01-30'), 12e6); assert.equal(S.amountAt(s, '2027-02-28'), 12e6);
  assert.equal(S.amountAt({ freq: 'month', day: 5, amount: 25e6 }, '2027-01-05'), 25e6);
  assert.equal(S.dueDates(s, '2027-02-01', '2027-02-28').map((d) => S.amountAt(s, d)).reduce((a, b) => a + b, 0), 20e6);
});
check('V2 dueDatesShifted: hạn 31/3 lùi sang 30/4 → bỏ 31/3, thêm 30/4; không có shifted → như dueDates', () => {
  const s = { type: 'thu', freq: 'months', months: [3, 6, 9, 12], day: null, startDate: '2027-01-01', shifted: { '2027-03-31': '2027-04-30' } };
  assert.deepEqual(S.dueDatesShifted(s, '2027-01-01', '2027-06-30'), ['2027-04-30', '2027-06-30']);
  assert.deepEqual(S.dueDatesShifted(s, '2027-03-01', '2027-03-31'), []);
  assert.deepEqual(S.dueDatesShifted({ ...s, shifted: {} }, '2027-03-01', '2027-03-31'), ['2027-03-31']);
});

console.log(`schedule: ${pass} đạt, ${fail} lỗi`);
if (fail) process.exit(1);
