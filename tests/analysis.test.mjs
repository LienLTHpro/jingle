// Chạy: node tests/analysis.test.mjs
// Dùng dữ liệu thuần (không import store.js vì store cần localStorage).
import assert from 'node:assert/strict';
import { DEFAULT_CATEGORIES, PRESET_FORMULAS } from '../js/data/presets.js';
import { covers, periodRange, shiftAnchor, summarize, compare, insights, suggestCuts, benchmarks, review, bucketUsage, _internal } from '../js/analysis.js';

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ✓', name); } catch (e) { fail++; console.log('  ✗', name, '\n    ', e.message); }
}

const NOW = new Date(2026, 11, 20, 21, 0); // 20/12/2026 (Chủ nhật)
const formula = PRESET_FORMULAS.find((f) => f.id === 'preset-50-30-20');
let n = 0;
const tx = (date, amount, categoryId, note = '', type = 'chi') => ({ id: 't' + (++n), type, amount, categoryId, note, date, time: '09:00', createdAt: date + 'T09:00:00Z' });

function makeData({ income = 20000000, goal = null } = {}) {
  const t = [];
  // Tháng 11: chi vừa phải
  t.push(tx('2026-11-01', 20000000, 'luong', 'Lương', 'thu'));
  t.push(tx('2026-11-02', 5000000, 'nha-cua', 'Tiền nhà'));
  for (let d = 3; d <= 28; d += 3) t.push(tx(`2026-11-${String(d).padStart(2, '0')}`, 100000, 'an-uong', 'Ăn trưa'));
  t.push(tx('2026-11-10', 800000, 'mua-sam', 'Quần áo'));
  t.push(tx('2026-11-15', 2000000, 'tiet-kiem', 'Gửi tiết kiệm'));
  // Tháng 12: ăn uống tăng mạnh, cà phê nhiều lần, mua sắm vượt
  t.push(tx('2026-12-01', 20000000, 'luong', 'Lương', 'thu'));
  t.push(tx('2026-12-02', 5000000, 'nha-cua', 'Tiền nhà'));
  t.push(tx('2026-12-03', 700000, 'bao-hiem', 'Nộp BHYT cho con'));
  for (let d = 1; d <= 20; d++) {
    const ds = `2026-12-${String(d).padStart(2, '0')}`;
    t.push(tx(ds, 45000, 'an-uong', 'Cà phê'));
    if (d % 2 === 0) t.push(tx(ds, 150000, 'an-uong', 'Ăn trưa'));
    if (new Date(2026, 11, d).getDay() === 6) t.push(tx(ds, 1500000, 'giai-tri', 'Đi chơi cuối tuần'));
  }
  t.push(tx('2026-12-08', 4500000, 'mua-sam', 'Shopee'));
  t.push(tx('2026-12-10', 1000000, 'tiet-kiem', 'Gửi tiết kiệm'));
  return { transactions: t, settings: { monthlyIncome: income, goal }, formula, categories: DEFAULT_CATEGORIES };
}

console.log('periodRange');
test('tháng', () => {
  const r = periodRange('month', NOW);
  assert.equal(r.from, '2026-12-01'); assert.equal(r.to, '2026-12-31');
  assert.equal(r.prevFrom, '2026-11-01'); assert.equal(r.prevTo, '2026-11-30');
  assert.equal(r.label, 'Tháng 12/2026');
});
test('tuần (Thứ 2 → Chủ nhật)', () => {
  const r = periodRange('week', NOW);
  assert.equal(r.from, '2026-12-14'); assert.equal(r.to, '2026-12-20');
  assert.equal(r.prevFrom, '2026-12-07'); assert.equal(r.prevTo, '2026-12-13');
});
test('ngày', () => { const r = periodRange('day', NOW); assert.equal(r.from, '2026-12-20'); assert.equal(r.prevFrom, '2026-12-19'); });
test('3/6/9/12 tháng', () => {
  assert.deepEqual([periodRange('3m', NOW).from, periodRange('3m', NOW).to, periodRange('3m', NOW).prevFrom, periodRange('3m', NOW).prevTo], ['2026-10-01', '2026-12-31', '2026-07-01', '2026-09-30']);
  assert.equal(periodRange('12m', NOW).from, '2026-01-01');
  assert.equal(periodRange('9m', NOW).from, '2026-04-01');
  assert.equal(periodRange('6m', NOW).prevTo, '2026-06-30');
});
test('đầu năm lùi sang năm trước', () => { const r = periodRange('month', new Date(2026, 0, 5)); assert.equal(r.prevFrom, '2025-12-01'); });
test('shiftAnchor', () => {
  assert.equal(periodRange('month', shiftAnchor('month', NOW, -1)).from, '2026-11-01');
  assert.equal(periodRange('week', shiftAnchor('week', NOW, 1)).from, '2026-12-21');
  assert.equal(periodRange('3m', shiftAnchor('3m', NOW, -1)).from, '2026-07-01');
});

console.log('summarize / compare');
const D = makeData();
test('tổng thu/chi, tiết kiệm', () => {
  const s = summarize(D.transactions, periodRange('month', NOW), { today: '2026-12-20' });
  assert.equal(s.income, 20000000);
  assert.equal(s.saved, 1000000);
  assert.equal(s.expense, s.consume + 1000000);
  assert.ok(s.savingRate < 1 && s.savingRate > -1);
  assert.equal(s.byDay.length, 31);
  assert.equal(s.elapsedDays, 20);
  assert.equal(s.topExpenses.length, 5);
  assert.equal(s.topExpenses[0].amount, 5000000);
  assert.equal(s.byCategory[0].id, 'nha-cua');
  const shares = s.byCategory.reduce((a, c) => a + c.share, 0);
  assert.ok(Math.abs(shares - 1) < 1e-9);
});
test('byMonth cho kỳ 3 tháng', () => {
  const s = summarize(D.transactions, periodRange('3m', NOW), { today: '2026-12-20' });
  assert.deepEqual(s.byMonth.map((m) => m.ym), ['2026-10', '2026-11', '2026-12']);
  assert.equal(s.byMonth[0].expense, 0);
});
test('compare theo hạng mục', () => {
  const r = periodRange('month', NOW);
  const c = compare(summarize(D.transactions, r), summarize(D.transactions, { from: r.prevFrom, to: r.prevTo }));
  const an = c.byCategory.find((x) => x.id === 'an-uong');
  assert.equal(an.prev, 900000);
  assert.ok(an.pct > 100);
  assert.equal(c.byCategory[0].id, c.byCategory.reduce((a, b) => (b.diff > a.diff ? b : a)).id);
});
test('bucketUsage', () => {
  const u = bucketUsage(D, periodRange('month', NOW));
  const wants = u.find((x) => x.bucket.id === 'wants');
  assert.equal(wants.limit, 6000000);
  assert.ok(wants.spent > 0);
});

console.log('insights');
test('ít dữ liệu → 1 nhận xét', () => {
  const ins = insights({ store: { ...D, transactions: D.transactions.slice(0, 3) }, now: NOW });
  assert.equal(ins.length, 1);
  assert.match(ins[0].title, /Ghi thêm vài ngày/);
});
test('có căn cứ: tăng so với tháng trước, khoản lặp lại, dự báo', () => {
  const ins = insights({ store: D, now: NOW, period: 'month' });
  const titles = ins.map((i) => i.title).join('\n');
  assert.ok(ins.length >= 3, titles);
  assert.match(titles, /Ăn uống tăng \d+% so với tháng trước \(\+[\d,]+tr\)/);
  assert.match(titles, /Cà phê 20 lần, tổng 900k/);
  assert.ok(!/Nhà cửa/.test(titles));
  assert.match(titles, /Với nhịp này, tháng sẽ chi khoảng/);
  for (const i of ins) { assert.ok(['warn', 'good', 'tip'].includes(i.kind)); assert.ok(i.icon && i.title && i.body); }
  // warn đứng trước
  const kinds = ins.map((i) => i.kind);
  assert.ok(kinds.indexOf('warn') <= (kinds.indexOf('tip') === -1 ? 99 : kinds.indexOf('tip')));
  console.log('     ' + ins.map((i) => `[${i.kind}] ${i.title} — ${i.body}`).join('\n     '));
});
test('hũ vượt hạn mức khi thu nhập thấp', () => {
  const ins = insights({ store: makeData({ income: 10000000 }), now: NOW });
  assert.ok(ins.some((i) => /vượt hạn mức/.test(i.title)));
});
test('không có thu nhập → gợi ý nhập thu nhập, không bịa tỉ lệ tiết kiệm', () => {
  const d = makeData({ income: 0 });
  d.transactions = d.transactions.filter((t) => t.type !== 'thu');
  const ins = insights({ store: d, now: NOW });
  assert.ok(ins.some((i) => /Nhập thu nhập/.test(i.title)));
  assert.ok(!ins.some((i) => /giữ lại/.test(i.title)));
});
test('tiến độ mục tiêu', () => {
  const ins = insights({ store: makeData({ goal: { title: 'Nghỉ hưu', monthlySaving: 3000000 } }), now: NOW });
  const g = ins.find((i) => /Nghỉ hưu/.test(i.title));
  assert.ok(g); assert.match(g.title, /33%/); assert.match(g.body, /2tr/);
});
test('ngày trong tuần tiêu nhiều nhất', () => {
  const ins = insights({ store: D, now: NOW });
  assert.ok(ins.some((i) => /Thứ 7 là ngày bạn tiêu nhiều nhất/.test(i.title)));
});

console.log('suggestCuts');
test('sắp theo số tiền, có con số và hành động', () => {
  const s = suggestCuts({ store: D, now: NOW });
  assert.ok(s.length >= 2);
  for (let i = 1; i < s.length; i++) assert.ok(s[i - 1].saving >= s[i].saving);
  for (const x of s) { assert.ok(x.saving > 0); assert.match(x.action, /\d/); }
  console.log('     ' + s.map((x) => `${x.title} → ${x.action} (~${x.saving})`).join('\n     '));
});
test('ít dữ liệu → rỗng', () => assert.deepEqual(suggestCuts({ store: { ...D, transactions: [] }, now: NOW }), []));

console.log('benchmarks');
test('50/30/20 + quỹ dự phòng + nhà ở', () => {
  const b = benchmarks({ store: D, now: NOW });
  assert.match(b.note, /không phải tư vấn tài chính/);
  const ids = b.items.map((i) => i.id);
  assert.deepEqual(ids.slice(0, 3), ['needs', 'wants', 'savings']);
  assert.ok(ids.includes('emergency') && ids.includes('housing'));
  const sumSplit = b.split.needs + b.split.wants + b.split.savings;
  assert.ok(sumSplit <= 1.0001);
  const h = b.items.find((i) => i.id === 'housing');
  assert.ok(h.actual >= 0.25 && h.actual <= 0.3);
});
test('đầu tháng dùng tháng trước làm căn cứ', () => {
  const b = benchmarks({ store: D, now: new Date(2026, 11, 3) });
  assert.equal(b.basis, 'Tháng 11/2026');
});

test('không so với kỳ trước khi mới bắt đầu ghi', () => {
  const d = makeData();
  d.transactions = d.transactions.filter((t) => t.date >= '2026-11-20');
  assert.equal(covers(d.transactions, '2026-11-01'), false);
  const ins = insights({ store: d, now: NOW });
  assert.ok(!ins.some((i) => /so với tháng trước/.test(i.title)));
});

console.log('review');
test('tổng kết 3 tháng', () => {
  const r = review({ store: D, now: NOW, period: '3m' });
  assert.equal(r.months, 2);
  assert.equal(r.topMonth.ym, '2026-12');
  assert.equal(r.topCategory.id, 'nha-cua');
  assert.equal(r.avgExpense, Math.round(r.totalExpense / 2));
});
test('normNote gom ghi chú', () => {
  assert.equal(_internal.normNote('Cà phê sáng 45k'), 'cà phê');
  assert.equal(_internal.normNote('cà phê'), 'cà phê');
});

console.log(`\n${pass} đạt, ${fail} lỗi`);
if (fail) process.exit(1);
