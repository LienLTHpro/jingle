// Chạy: node tests/analysis.test.mjs
// Dùng dữ liệu thuần (không import store.js vì store cần localStorage).
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { DEFAULT_CATEGORIES, PRESET_FORMULAS } from '../js/data/presets.js';
import { covers, periodRange, shiftAnchor, summarize, compare, insights, suggestCuts, benchmarks, review, bucketUsage, _internal,
  byMember, byNecessity, fixedFlex, byPlace, cashflow, emergencyMonths, goalProgress, whatIf, detectRecurring, moodStats, coverage, childCosts,
  duesBetween, netWorth, budgetStatus, toData, monthsToReach,
  isSaving, isRealIncome, spreadIn, monthShare, prevCompareRange, bucketOfTx, isFlexibleTx, otherShare, forecast12 } from '../js/analysis.js';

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
  // H1 (đổi có chủ đích, đợt 2.1): để dành không bao giờ nằm trong expense/consume
  assert.equal(s.expense, s.consume);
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
  // NT-32 (đổi có chủ đích): tháng chưa hết thì so cùng số ngày của tháng trước
  assert.match(titles, /Ăn uống tăng \d+% so với cùng kỳ tháng trước \(tới ngày 20\) \(\+[\d,]+tr\)/);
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


// ===================================================================== Bản 2
console.log('v2: dữ liệu mẫu');
let k = 0;
const T = (o) => ({ id: 'v' + (++k), type: 'chi', time: '12:00', tags: [], auto: [], forWho: null, necessity: null, fixed: null, place: null, split: null, recurringId: null, goalId: null, mood: null, accountId: 'nh', ...o });
function makeV2() {
  const tx = [];
  const members = [
    { id: 'me', name: 'Mình', relation: 'ban-than', isSelf: true, icon: '🙂' },
    { id: 'c1', name: 'Bé Na', relation: 'con', birthYear: 2021, icon: '👧' },
    { id: 'c2', name: 'Bin', relation: 'con', birthYear: 2012, icon: '👦' },
    { id: 'm1', name: 'Mẹ', relation: 'bo-me', icon: '👵' },
  ];
  // 6 tháng 7/2026 → 12/2026
  for (let mo = 7; mo <= 12; mo++) {
    const ym = `2026-${String(mo).padStart(2, '0')}`;
    tx.push(T({ type: 'thu', amount: 30000000, categoryId: 'luong', note: 'Lương', date: `${ym}-05` }));
    tx.push(T({ amount: 6000000, categoryId: 'nha-cua', note: 'Tiền nhà', date: `${ym}-03`, forWho: 'ca-nha', necessity: 'thiet-yeu', fixed: true, recurringId: 'r-nha' }));
    tx.push(T({ amount: mo >= 10 ? 4500000 : 3500000, categoryId: 'con-cai', note: 'Học phí Bin', date: `${ym}-10`, forWho: 'c2', necessity: 'thiet-yeu' }));
    tx.push(T({ amount: 800000, categoryId: 'con-cai', note: 'Sữa cho Na', date: `${ym}-12`, forWho: 'c1', necessity: 'thiet-yeu' }));
    tx.push(T({ amount: 2000000, categoryId: 'hieu-hi', note: 'Biếu mẹ', date: `${ym}-06`, forWho: 'm1', necessity: 'nen-co' }));
    tx.push(T({ amount: 45000, categoryId: 'hoa-don', note: 'Google One', place: 'Google One', date: `${ym}-15`, forWho: 'me' }));
    for (let d = 1; d <= 28; d += 2) tx.push(T({ amount: 55000, categoryId: 'an-uong', note: 'Cà phê Highlands', place: 'Highlands', date: `${ym}-${String(d).padStart(2, '0')}`, forWho: 'me', necessity: 'mong-muon' }));
    tx.push(T({ amount: 1000000, categoryId: 'tiet-kiem', note: 'Góp quỹ dự phòng', date: `${ym}-06`, goalId: 'g1' }));
  }
  // tháng 12: chia tiền, chuyển ví, bốc đồng khuya
  tx.push(T({ amount: 600000, categoryId: 'an-uong', note: 'Lẩu chia đôi', date: '2026-12-08', split: { total: 600000, mine: 300000, people: [{ name: 'Lan', amount: 300000, settled: false }] }, forWho: 'me', necessity: 'mong-muon' }));
  tx.push(T({ type: 'chuyen', amount: 5000000, categoryId: null, note: 'Chuyển sang MoMo', date: '2026-12-09', accountId: 'nh', toAccountId: 'momo' }));
  tx.push(T({ amount: 900000, categoryId: 'mua-sam', note: 'Son Shopee', place: 'Shopee', date: '2026-12-11', time: '23:10', forWho: 'me', necessity: 'boc-dong' }));
  tx.push(T({ amount: 700000, categoryId: 'mua-sam', note: 'Váy Shopee', place: 'Shopee', date: '2026-12-14', time: '23:40', forWho: 'me', necessity: 'boc-dong' }));
  return {
    transactions: tx, members, categories: DEFAULT_CATEGORIES, formula: null,
    settings: { monthlyIncome: 30000000, impulseTarget: 0.05 },
    accounts: [
      { id: 'nh', name: 'Ngân hàng', kind: 'ngan-hang', openingBalance: 5000000, openingDate: '2026-07-01', spendable: true, emergency: false },
      { id: 'momo', name: 'MoMo', kind: 'vi-dien-tu', openingBalance: 0, openingDate: '2026-07-01', spendable: true, emergency: false },
      { id: 'tk', name: 'Sổ tiết kiệm', kind: 'tiet-kiem', openingBalance: 20000000, openingDate: '2026-07-01', spendable: false, emergency: true },
    ],
    recurrings: [
      { id: 'r-nha', type: 'chi', name: 'Tiền nhà', kind: 'bill', amount: 6000000, categoryId: 'nha-cua', freq: 'month', interval: 1, day: 3, startDate: '2026-07-01', endDate: null, active: true, skipped: [], lastLoggedDue: '2026-12-03' },
      { id: 'r-hp', type: 'chi', name: 'Học phí Bin', kind: 'bill', amount: 4500000, categoryId: 'con-cai', freq: 'month', interval: 1, day: 10, startDate: '2026-07-01', endDate: null, active: true, skipped: [], lastLoggedDue: null },
      { id: 'r-nf', type: 'chi', name: 'Netflix', kind: 'subscription', amount: 260000, categoryId: 'giai-tri', freq: 'month', interval: 1, day: 20, startDate: '2026-07-01', active: true, skipped: [], usage: null, usageAskedAt: null },
    ],
    debts: [{ id: 'd1', name: 'Vay mua xe', direction: 'no', balance: 50000000, monthlyPayment: 4000000, closed: false }],
    assets: [{ id: 'a1', name: 'Vàng', kind: 'vang', value: 30000000, emergency: false }],
    goals: [{ id: 'g1', title: 'Quỹ dự phòng', icon: '🛟', priority: 1, targetAmount: 15000000, targetDate: '2027-12-01', startAmount: 0, status: 'active', createdAt: '2026-07-01', linkedAccountIds: [], linkedAssetIds: [], assumptions: { returnRate: 0 } }],
    budgets: [{ id: 'b1', scope: 'category', refId: 'mua-sam', amount: 1000000, period: 'month' }],
    profile: { incomes: [{ id: 'i1', name: 'Lương', amount: 30000000, day: 5, recurringId: null }] },
  };
}
const V = makeV2();
const DEC = { from: '2026-12-01', to: '2026-12-31' };

test('AC24 byMember cộng lại bằng tổng chi tiêu (gồm Cả nhà, Chưa rõ)', () => {
  const rows = byMember({ store: V, ...DEC });
  const s = summarize(V.transactions, DEC);
  assert.equal(rows.reduce((a, r) => a + r.amount, 0), s.consume);
  assert.ok(rows.find((r) => r.id === 'ca-nha'));
  assert.equal(rows.find((r) => r.id === 'c2').topCategoryId, 'con-cai');
  assert.ok(Math.abs(rows.reduce((a, r) => a + r.pct, 0) - 1) < 1e-9);
});
test('AC29 khoản split chỉ tính phần của tôi; chuyển ví không tính', () => {
  const s = summarize(V.transactions, DEC);
  const an = s.byCategory.find((c) => c.id === 'an-uong');
  assert.equal(an.amount, 14 * 55000 + 300000);
  assert.ok(!s.byCategory.some((c) => c.id == null));
  assert.equal(s.income, 30000000);
});
test('byNecessity & coverage', () => {
  const n = byNecessity({ store: V, ...DEC });
  assert.equal(n['boc-dong'], 1600000);
  assert.equal(n.unknown, 45000);
  const c = coverage({ store: V, ...DEC });
  assert.ok(c.necessity > 0.9 && c.forWho > 0.9 && c.useWho);
});
test('fixedFlex: fixed=true và suy theo hạng mục khi null', () => {
  const f = fixedFlex({ store: V, ...DEC });
  assert.equal(f.fixed, 6000000 + 45000); // tiền nhà + hoa-don (null → FIXED_CATS)
  assert.equal(f.topFixed.label, 'Tiền nhà');
  assert.ok(Math.abs(f.fixedPctIncome - 6045000 / 30000000) < 1e-9);
});
test('byPlace', () => {
  const p = byPlace({ store: V, ...DEC });
  assert.equal(p[0].place, 'Shopee'); assert.equal(p[1].place, 'Highlands'); assert.equal(p[1].count, 14);
});

console.log('v2: định kỳ & dòng tiền');
test('duesBetween: ngày 31 → cuối tháng, quý, năm, tuần', () => {
  assert.deepEqual(duesBetween({ freq: 'month', day: 31 }, '2027-01-01', '2027-03-31'), ['2027-01-31', '2027-02-28', '2027-03-31']);
  assert.deepEqual(duesBetween({ freq: 'quarter', day: 10, month: 1, startDate: '2026-01-01' }, '2026-01-01', '2026-12-31'), ['2026-01-10', '2026-04-10', '2026-07-10', '2026-10-10']);
  assert.deepEqual(duesBetween({ freq: 'year', day: 29, month: 2, startDate: '2025-01-01' }, '2027-01-01', '2027-12-31'), ['2027-02-28']);
  assert.deepEqual(duesBetween({ freq: 'week', day: 1 }, '2026-12-01', '2026-12-15'), ['2026-12-07', '2026-12-14']);
  assert.deepEqual(duesBetween({ freq: 'month', day: 5, endDate: '2026-12-31', active: false }, '2026-12-01', '2027-01-31'), []);
});
test('AC26 cashflow không tính 2 lần khoản định kỳ đã ghi trong tháng', () => {
  const now = new Date(2026, 11, 20, 9);
  // Học phí ngày 10/12 đã ghi bằng giao dịch có recurringId → chỉ còn hạn 10/1
  const d = makeV2(); d.transactions.push(T({ amount: 4500000, categoryId: 'con-cai', note: 'Học phí', date: '2026-12-09', recurringId: 'r-hp' }));
  const ev = cashflow({ store: d, now }).events.filter((e) => e.recurringId === 'r-hp');
  assert.deepEqual(ev.map((e) => e.due), ['2027-01-10']);
  // Chưa ghi → hạn 10/12 hiện như quá hạn (đúng 1 lần) + hạn 10/1
  const ev2 = cashflow({ store: makeV2(), now }).events.filter((e) => e.recurringId === 'r-hp');
  assert.deepEqual(ev2.map((e) => e.due), ['2026-12-10', '2027-01-10']);
  // Tiền nhà đã lastLoggedDue 3/12 → chỉ hạn 3/1
  assert.deepEqual(cashflow({ store: d, now }).events.filter((e) => e.recurringId === 'r-nha').map((e) => e.due), ['2027-01-03']);
});
test('cashflow: chuỗi 31 điểm, lương ngày 5 cộng vào, điểm thấp nhất', () => {
  const now = new Date(2026, 11, 20, 9);
  const cf = cashflow({ store: V, now });
  assert.ok(cf.ok);
  assert.equal(cf.series.length, 31);
  assert.ok(cf.events.some((e) => e.income && e.date === '2027-01-05' && e.amount === 30000000));
  assert.equal(cf.low.balance, Math.min(...cf.series.map((x) => x.balance)));
  assert.ok(cf.dailyFlex > 0);
  // số dư khởi điểm = ngân hàng + momo (sổ tiết kiệm không spendable)
  const nh = _internal.balanceOf(V, V.accounts[0]), mm = _internal.balanceOf(V, V.accounts[1]);
  assert.equal(mm, 5000000);
  assert.equal(cf.start, nh + mm);
});
test('cashflow âm → insight cảnh báo ưu tiên 90', () => {
  const d = makeV2(); d.accounts[0].openingBalance = -100000000;
  const ins = insights({ store: d, now: new Date(2026, 11, 20, 9) });
  const c = ins.find((i) => i.id === 'cashflow');
  assert.ok(c); assert.equal(c.kind, 'warn'); assert.equal(c.priority, 90); assert.match(c.title, /Có thể hụt ~/);
  assert.equal(ins[0].id, 'cashflow');
});
test('detectRecurring: Google One mỗi tháng; cà phê không phải định kỳ', () => {
  const r = detectRecurring({ store: V, now: new Date(2026, 11, 20) });
  const g = r.find((x) => x.label === 'Google One');
  assert.ok(g); assert.equal(g.freq, 'month'); assert.ok(g.txIds.length >= 2);
  assert.ok(!r.some((x) => x.label === 'Highlands'));
  assert.ok(!r.some((x) => /Tiền nhà/.test(x.label))); // đã gắn recurringId
});

console.log('v2: tài sản, mục tiêu, what-if');
test('netWorth & emergencyMonths', () => {
  const nw = netWorth({ store: V });
  assert.equal(nw.liabilities, 50000000);
  assert.equal(nw.receivables, 300000);
  const em = emergencyMonths({ store: V, now: new Date(2026, 11, 20) });
  assert.equal(em.fund, 20000000); assert.equal(em.target, 6); assert.ok(em.marked);
  // chi thiết yếu TB 3 tháng 9–11: nhà 6tr + hoa-don 45k (cố định) + học phí + sữa
  const expect = (6000000 + 45000 + 800000) * 3 + 3500000 + 4500000 * 2;
  assert.equal(em.monthlyEssential, Math.round(expect / 3));
});
test('goalProgress: TB 3 tháng, cần mỗi tháng, đúng nhịp', () => {
  const g = goalProgress({ store: V, now: new Date(2026, 11, 20) })[0];
  assert.equal(g.saved, 6000000);
  assert.equal(g.avgMonthly, 1000000);
  assert.equal(g.monthsLeft, 12);
  assert.equal(g.needMonthly, 750000);
  assert.equal(g.onTrack, true);
});
test('R2/NT-15: hạn mục tiêu dạng YYYY-MM vẫn ra số cần/tháng (không mất "Cần …/tháng")', () => {
  const V2 = JSON.parse(JSON.stringify(V)); V2.goals = V2.goals.map((g) => ({ ...g, targetDate: '2027-12' }));
  const g = goalProgress({ store: V2, now: new Date(2026, 11, 20) })[0];
  assert.equal(g.monthsLeft, 12);
  assert.equal(g.needMonthly, 750000);
});
test('AC25 whatIf khớp tính tay ±1 tháng (3 ca)', () => {
  const now = new Date(2026, 11, 20);
  // Ca 1: lãi 0, còn 9tr, góp 1tr → 9 tháng; thêm 500k → 6 tháng
  let w = whatIf({ store: V, now, cutMonthly: 500000 });
  assert.equal(w.months0, 9); assert.equal(w.months1, 6); assert.equal(w.saved, 3);
  // Ca 2: mục tiêu 30tr, đã có 6tr, góp 1tr → 24 tháng; thêm 1tr → 12 tháng
  const d2 = makeV2(); d2.goals[0].targetAmount = 30000000;
  w = whatIf({ store: d2, now, cutMonthly: 1000000 });
  assert.ok(Math.abs(w.months0 - 24) <= 1 && Math.abs(w.months1 - 12) <= 1);
  // Ca 3: lãi 6%/năm, mục tiêu 18tr, đã có 6tr, góp 1tr: tính tay n≈11.7 → 12 tháng; thêm 1tr → ≈ 5.9 → 6 tháng
  const d3 = makeV2(); d3.goals[0].targetAmount = 18000000; d3.goals[0].assumptions = { returnRate: 6 };
  w = whatIf({ store: d3, now, cutMonthly: 1000000 });
  const r = Math.pow(1.06, 1 / 12) - 1;
  const hand = (pmt) => Math.log((18000000 * r + pmt) / (6000000 * r + pmt)) / Math.log(1 + r);
  assert.ok(Math.abs(w.months0 - hand(1000000)) <= 1, `${w.months0} vs ${hand(1000000)}`);
  assert.ok(Math.abs(w.months1 - hand(2000000)) <= 1, `${w.months1} vs ${hand(2000000)}`);
  assert.equal(monthsToReach(0, 100, 10, 0), 10);
});
test('childCosts: mốc tuổi và xu hướng', () => {
  const c = childCosts({ store: V, now: new Date(2026, 11, 20) });
  const bin = c.find((x) => x.member.id === 'c2'), na = c.find((x) => x.member.id === 'c1');
  assert.equal(bin.age, 14); assert.match(bin.milestone, /lớp 10/);
  assert.equal(na.age, 5); assert.match(na.milestone, /lớp 1/);
  assert.equal(bin.months, 5); // dữ liệu từ 7/2026 → đủ 5 tháng trước tháng 12
  assert.equal(bin.monthlyAvg, Math.round((3500000 * 3 + 4500000 * 2) / 5));
});
test('budgetStatus dự phòng & moodStats', () => {
  const b = budgetStatus({ store: V, ym: '2026-12' });
  assert.equal(b[0].spent, 1600000); assert.equal(b[0].name, 'Mua sắm');
  const d = makeV2(); d.transactions.forEach((t, i) => { if (t.type === 'chi') t.mood = i % 3 ? 'binh-thuong' : 'met'; });
  assert.ok(moodStats({ store: d, ...DEC }).find((m) => m.mood === 'binh-thuong').ratioVsNormal === 1);
});

console.log('v2: insights');
test('I-1, I-3, I-8, I-10, I-15 có mặt, có id/priority, sắp theo priority', () => {
  const ins = insights({ store: V, now: new Date(2026, 11, 20, 21) });
  const ids = ins.map((i) => i.id);
  for (const id of ['by-member', 'impulse', 'goal:g1', 'sub-ask:r-nf', 'budget:b1', 'detect:p:google one']) assert.ok(ids.includes(id), id + ' trong ' + ids.join(','));
  for (let i = 1; i < ins.length; i++) assert.ok(ins[i - 1].priority >= ins[i].priority);
  for (const i of ins) { assert.ok(typeof i.priority === 'number' && i.id && i.title && i.body !== undefined); assert.ok(!/NaN|undefined|Infinity/.test(i.title + i.body), i.title + i.body); }
  const imp = ins.find((i) => i.id === 'impulse');
  assert.equal(imp.kind, 'warn'); assert.match(imp.body, /sau 22 giờ/);
  console.log('     ' + ins.map((i) => `[${i.priority} ${i.kind}] ${i.title} — ${i.body}`).join('\n     '));
});
test('I-14 độ chi tiết: thiếu mức cần thiết → gợi ý dọn sổ', () => {
  const d = makeV2(); d.transactions.forEach((t) => { t.necessity = null; });
  const c = insights({ store: d, now: new Date(2026, 11, 20, 21) }).find((i) => i.id === 'coverage');
  assert.ok(c); assert.equal(c.action.href, '#/history?review=1&missing=necessity');
});
test('I-9 what-if xuất hiện khi mục tiêu chậm và có khoản cắt linh hoạt', () => {
  const d = makeV2(); d.goals[0].targetAmount = 40000000;
  const ins = insights({ store: d, now: new Date(2026, 11, 20, 21) });
  const w = ins.find((i) => i.id === 'what-if');
  assert.ok(w, ins.map((i) => i.id).join(','));
  assert.match(w.title, /xong sớm \d+ tháng/);
  assert.ok(ins.find((i) => i.id === 'goal:g1').kind === 'warn');
});
test('benchmarks v2: nợ ≤ 35%, quỹ dự phòng theo tháng, 50/30/20 theo mức cần thiết', () => {
  const b = benchmarks({ store: V, now: new Date(2026, 11, 20) });
  assert.equal(b.splitBasis, 'necessity');
  const debt = b.items.find((i) => i.id === 'debt');
  assert.ok(debt); assert.ok(Math.abs(debt.actual - 4000000 / 30000000) < 1e-9);
  assert.equal(b.items.find((i) => i.id === 'emergency').unit, 'tháng');
  assert.match(b.note, /không phải tư vấn tài chính/);
});
test('store thật (giả lập API v2) được feature-detect', () => {
  const api = { transactions: () => V.transactions, settings: () => V.settings, categories: () => V.categories, members: () => V.members,
    effectiveAmount: (t) => (t.split ? t.split.mine : t.amount), goalSaved: () => 123, accounts: () => V.accounts };
  const D2 = toData(api);
  assert.equal(D2.members.length, 4);
  assert.equal(goalProgress({ store: { ...api, goals: () => V.goals }, now: new Date(2026, 11, 20) })[0].saved, 123);
  // store bản 1 (không có hàm v2) vẫn chạy
  const v1 = { transactions: () => D.transactions, settings: () => D.settings, categories: () => D.categories, activeFormula: () => D.formula };
  assert.ok(insights({ store: v1, now: NOW }).length > 2);
});


console.log('đợt 2.1: H1 để dành, NT-07 tiền chia trả lại, H2 chia đều, NT-15/31/32');
const D26 = new Date(2026, 11, 26, 20, 0);
const lanBase = () => {
  const t = [];
  let k = 0; const T = (o) => ({ id: 'l' + (++k), time: '09:00', ...o });
  t.push(T({ type: 'thu', amount: 45e6, categoryId: 'luong', date: '2026-12-01', note: 'Lương' }));
  for (let d = 2; d <= 21; d++) t.push(T({ type: 'chi', amount: 1e6, categoryId: d % 2 ? 'an-uong' : 'di-cho', date: `2026-12-${String(d).padStart(2, '0')}`, note: d % 2 ? 'Ăn uống' : 'Đi chợ' }));
  t.push(T({ type: 'de-danh', amount: 25e6, categoryId: 'tiet-kiem', date: '2026-12-05', goalId: 'g1', note: 'Chuyển vào quỹ du học' }));
  return t;
};
const lanFormula = { id: 'f', name: 'Nhà mình', buckets: [
  { id: 'need', name: 'Thiết yếu', mode: 'percent', value: 50, categoryIds: ['an-uong', 'di-cho', 'nha-cua', 'hoa-don', 'con-cai', 'hoc-tap', 'bao-hiem'] },
  { id: 'want', name: 'Hưởng thụ', mode: 'percent', value: 20, categoryIds: ['mua-sam', 'giai-tri', 'khac-chi'] },
  { id: 'edu', name: 'Quỹ du học', mode: 'percent', value: 20, categoryIds: [], goalIds: ['g1'] },
  { id: 'ret', name: 'Quỹ nghỉ hưu', mode: 'percent', value: 10, categoryIds: ['tiet-kiem'], goalIds: ['g3'] },
] };
test('NT-04: thu 45tr, chi 20tr, để dành 25tr → consume 20tr, saved 25tr, tỉ lệ ≈ 0,556, không "vượt thu"', () => {
  const txs = lanBase();
  const s = summarize(txs, periodRange('month', D26), { today: '2026-12-26' });
  assert.equal(s.consume, 20e6); assert.equal(s.expense, 20e6); assert.equal(s.saved, 25e6);
  assert.ok(Math.abs(s.savingRate - 0.5556) < 0.001, String(s.savingRate));
  assert.ok(!s.byCategory.some((c) => c.id === 'tiet-kiem'));
  assert.deepEqual(s.savedByGoal, [{ goalId: 'g1', amount: 25e6 }]);
  const ins = insights({ store: { transactions: txs, categories: DEFAULT_CATEGORIES, settings: { monthlyIncome: 45e6 } }, now: D26 });
  assert.ok(!ins.some((i) => /vượt thu/.test(i.title)), ins.map((i) => i.title).join('|'));
  assert.ok(ins.some((i) => /giữ lại được 56% thu nhập \(kể cả 25tr đã để dành\)/.test(i.title)), ins.map((i) => i.title).join('|'));
});
test('H1: dữ liệu cũ chi + tiet-kiem vẫn là để dành (không phải chi)', () => {
  const txs = lanBase().map((t) => (t.type === 'de-danh' ? { ...t, type: 'chi' } : t));
  const s = summarize(txs, periodRange('month', D26), { today: '2026-12-26' });
  assert.equal(s.consume, 20e6); assert.equal(s.saved, 25e6);
  assert.ok(isSaving({ type: 'chi', categoryId: 'tiet-kiem' }) && isSaving({ type: 'de-danh' }) && !isSaving({ type: 'chi', categoryId: 'an-uong' }));
});
test('NT-07: tiền chia được trả lại (settlesTxId) không phải thu nhập, tỉ lệ không đổi', () => {
  const base = lanBase();
  const R = periodRange('month', D26);
  const before = summarize(base, R, { today: '2026-12-26' });
  const withSplit = [...base, { id: 's1', type: 'chi', amount: 300000, split: { mine: 100000, people: [{ name: 'Lan', amount: 200000 }] }, categoryId: 'an-uong', date: '2026-12-22' },
    { id: 's2', type: 'thu', amount: 100000, categoryId: 'khac-thu', settlesTxId: 's1', date: '2026-12-23' }];
  const after = summarize(withSplit, R, { today: '2026-12-26' });
  assert.equal(after.income, before.income);
  assert.equal(after.refunds, 100000);
  assert.equal(after.consume, before.consume + 100000);
  assert.ok(!isRealIncome({ type: 'thu', settlesTxId: 's1' }));
  const D2 = { transactions: withSplit, categories: DEFAULT_CATEGORIES };
  assert.equal(fixedFlex({ store: D2, from: R.from, to: R.to }).income, 45e6);
});
test('H2: học phí kỳ 48tr (spreadMonths 6) → 8tr/tháng × 6 tháng, tháng 7 bằng 0; tiền mặt tháng đóng vẫn 48tr', () => {
  const t = { id: 'hp', type: 'chi', amount: 48e6, categoryId: 'hoc-tap', date: '2026-12-10', spreadMonths: 6 };
  assert.equal(monthShare(t, '2026-12'), 8e6); assert.equal(monthShare(t, '2027-05'), 8e6); assert.equal(monthShare(t, '2027-06'), 0);
  const s = summarize([t], periodRange('month', D26), { today: '2026-12-26' });
  assert.equal(s.expense, 48e6); assert.equal(s.consumeSpread, 8e6);
  assert.equal(s.spread.length, 1); assert.equal(s.spread[0].perMonth, 8e6);
  const may = summarize([t], periodRange('month', new Date(2027, 4, 15)), { today: '2027-05-31' });
  assert.equal(may.expense, 0); assert.equal(may.consumeSpread, 8e6);
  const jun = summarize([t], periodRange('month', new Date(2027, 5, 15)), { today: '2027-06-30' });
  assert.equal(jun.consumeSpread, 0);
  // tuần: theo tỉ lệ ngày
  const w = periodRange('week', D26);
  assert.ok(Math.abs(spreadIn(t, w.from, w.to) - 8e6 * 7 / 31) < 1);
});
test('H2: bảo hiểm năm qua recurringId (freq year) → chia 12; hũ Thiết yếu không vượt chỉ vì khoản kỳ/năm', () => {
  const rec = [{ id: 'bh', name: 'Bảo hiểm', type: 'chi', freq: 'year', amount: 24e6, day: 5, month: 12, categoryId: 'bao-hiem' }];
  const txs = [...lanBase(), { id: 'b1', type: 'chi', amount: 24e6, categoryId: 'bao-hiem', recurringId: 'bh', date: '2026-12-05' },
    { id: 'h1', type: 'chi', amount: 48e6, categoryId: 'hoc-tap', spreadMonths: 6, date: '2026-12-10' }];
  const f70 = { ...lanFormula, buckets: lanFormula.buckets.map((b) => (b.id === 'need' ? { ...b, value: 70 } : b)) }; // 31,5tr
  const S2 = { transactions: txs, recurrings: rec, formula: f70, categories: DEFAULT_CATEGORIES, settings: { monthlyIncome: 45e6 } };
  const need = bucketUsage(S2, periodRange('month', D26)).find((u) => u.bucket.id === 'need');
  assert.equal(need.spent, 20e6 + 2e6 + 8e6);
  assert.ok(need.spent <= need.limit, `${need.spent} > ${need.limit}`);
  const ins = insights({ store: S2, now: D26 });
  assert.ok(!ins.some((i) => /Thiết yếu đã vượt/.test(i.title)), ins.map((i) => i.title).join('|'));
  assert.ok(!ins.some((i) => /vượt thu nhập/.test(i.title)));
  for (const i of ins) assert.ok(!/NaN|undefined|Infinity/.test(i.title + i.body), i.title + i.body);
});
test('H1.5/NT-29: để dành có goalId vào đúng hũ quỹ; "mua sách cho Bin" không vào quỹ nghỉ hưu', () => {
  const B = lanFormula.buckets;
  assert.equal(bucketOfTx({ type: 'de-danh', categoryId: 'tiet-kiem', goalId: 'g3' }, B).id, 'ret');
  assert.equal(bucketOfTx({ type: 'de-danh', categoryId: 'tiet-kiem', goalId: 'g1' }, B).id, 'edu');
  assert.equal(bucketOfTx({ type: 'de-danh', categoryId: 'tiet-kiem' }, B).id, 'ret');
  assert.equal(bucketOfTx({ type: 'chi', categoryId: 'hoc-tap', note: 'mua sách cho Bin' }, B).id, 'need');
  const txs = [...lanBase(), { id: 'r1', type: 'de-danh', amount: 15e6, categoryId: 'tiet-kiem', goalId: 'g3', date: '2026-12-20' }];
  const u = bucketUsage({ transactions: txs, formula: lanFormula, settings: { monthlyIncome: 45e6 } }, periodRange('month', D26));
  assert.equal(u.find((x) => x.bucket.id === 'ret').spent, 15e6);
  assert.equal(u.find((x) => x.bucket.id === 'edu').spent, 25e6);
  assert.ok(u.find((x) => x.bucket.id === 'ret').saving && u.find((x) => x.bucket.id === 'edu').saving && !u.find((x) => x.bucket.id === 'need').saving);
});
test('NT-06(5)/NT-32: suggestCuts không bao giờ nhắm khoản cố định, định kỳ, chia đều, để dành, hay cả hũ', () => {
  const t = []; let k = 0; const T = (o) => t.push({ id: 'c' + (++k), time: '10:00', ...o });
  T({ type: 'thu', amount: 20e6, categoryId: 'luong', date: '2026-12-01' });
  T({ type: 'chi', amount: 15e6, categoryId: 'nha-cua', date: '2026-12-02', note: 'Tiền nhà', fixed: true });
  T({ type: 'chi', amount: 6e6, categoryId: 'mua-sam', date: '2026-12-03', note: 'Trả góp', recurringId: 'tg' });
  T({ type: 'chi', amount: 12e6, categoryId: 'giai-tri', date: '2026-12-04', note: 'Gói gym năm', spreadMonths: 12 });
  T({ type: 'de-danh', amount: 5e6, categoryId: 'tiet-kiem', date: '2026-12-05' });
  for (let d = 6; d <= 12; d++) T({ type: 'chi', amount: 50000, categoryId: 'hoa-don', date: `2026-12-${String(d).padStart(2, '0')}`, note: 'Điện' });
  const cuts = suggestCuts({ store: { transactions: t, formula, categories: DEFAULT_CATEGORIES, settings: { monthlyIncome: 20e6 } }, now: D26 });
  assert.ok(!cuts.some((c) => /^bucket:/.test(c.id) || /hũ|Nhu cầu/.test(c.title)), JSON.stringify(cuts));
  assert.ok(!cuts.some((c) => ['nha-cua', 'hoa-don', 'mua-sam', 'giai-tri', 'tiet-kiem'].includes(c.categoryId)), JSON.stringify(cuts.map((c) => c.title)));
  assert.ok(!isFlexibleTx({ type: 'chi', categoryId: 'an-uong', spreadMonths: 3, amount: 1, date: '2026-12-01' }));
  assert.ok(isFlexibleTx({ type: 'chi', categoryId: 'an-uong', amount: 1, date: '2026-12-01' }));
});
test('NT-32: kỳ chưa hết thì so cùng số ngày, nhãn "tới ngày 26"', () => {
  const R = periodRange('month', D26);
  const p = prevCompareRange(R, '2026-12-26');
  assert.deepEqual([p.from, p.to, p.partial], ['2026-11-01', '2026-11-26', true]);
  assert.match(p.label, /tới ngày 26/);
  const full = prevCompareRange(R, '2027-01-05');
  assert.deepEqual([full.to, full.partial], ['2026-11-30', false]);
  // 31/3 → tháng 2 không có ngày 31: dừng ở cuối tháng 2
  const m = periodRange('month', new Date(2027, 2, 30));
  assert.equal(prevCompareRange(m, '2027-03-30').to, '2027-02-28');
});
test('NT-32: "để dành thêm" không vượt thu − chi thiết yếu đã chia đều', () => {
  const t = []; let k = 0; const T = (o) => t.push({ id: 'e' + (++k), time: '10:00', ...o });
  T({ type: 'thu', amount: 10e6, categoryId: 'luong', date: '2026-12-01' });
  T({ type: 'chi', amount: 8e6, categoryId: 'nha-cua', date: '2026-12-02', fixed: true });
  for (let d = 3; d <= 20; d++) T({ type: 'chi', amount: 100000, categoryId: 'giai-tri', date: `2026-12-${String(d).padStart(2, '0')}`, note: 'Xem phim' });
  const ins = insights({ store: { transactions: t, categories: DEFAULT_CATEGORIES }, now: D26 });
  const low = ins.find((i) => i.id === 'saving-low');
  assert.ok(low, ins.map((i) => i.title).join('|'));
  assert.ok(!low.amount || low.amount <= 10e6 - 8e6, String(low.amount));
});
test('NT-15: goalProgress delayMonths null khi chưa góp, Infinity khi không kịp; không bao giờ "Cần 0đ"; whatIf null khi không có nhịp', () => {
  const goals = [{ id: 'g1', title: 'Du học', targetAmount: 500e6, targetDate: '2027-09-01', status: 'active', priority: 1 }];
  const S0 = { transactions: lanBase().filter((t) => t.type !== 'de-danh'), goals, categories: DEFAULT_CATEGORIES };
  const p0 = goalProgress({ store: S0, now: D26 })[0];
  assert.equal(p0.delayMonths, null); assert.equal(p0.avgMonthly, 0); assert.ok(p0.needMonthly > 0);
  const S1 = { ...S0, transactions: [...S0.transactions, { id: 'x', type: 'de-danh', amount: 1000, categoryId: 'tiet-kiem', goalId: 'g1', date: '2026-12-02' }] };
  const p1 = goalProgress({ store: S1, now: D26 })[0];
  assert.equal(p1.saved, 1000);
  assert.ok(p1.delayMonths >= 1, String(p1.delayMonths));
  // không có hạn và không có monthlyNeed → needMonthly null, whatIf null, insight không có chữ lạ
  const S2 = { ...S0, goals: [{ id: 'g2', title: 'Mua xe', targetAmount: 100e6, status: 'active' }] };
  const p2 = goalProgress({ store: S2, now: D26 })[0];
  assert.equal(p2.needMonthly, null);
  assert.equal(whatIf({ store: S2, now: D26, cutMonthly: 500000 }), null);
  for (const i of insights({ store: S1, now: D26 })) assert.ok(!/NaN|undefined|Infinity|Cần 0đ/.test(i.title + i.body), i.title + i.body);
  // có phases (H6) thì trả lại cho UI
  const S3 = { ...S0, goals: [{ ...goals[0], plan: { phases: [{ year: 1, date: '2027-09-01', amount: 1.5e9 }, { year: 2, date: '2028-09-01', amount: 1.5e9 }] } }] };
  assert.equal(goalProgress({ store: S3, now: D26 })[0].phases.length, 2);
});
test('NT-13 nhãn "Người khác"; số dư: để dành trừ ví nguồn, cộng ví nhận', () => {
  const t = [{ id: 'a', type: 'chi', amount: 500000, categoryId: 'hieu-hi', forWho: 'khac', date: '2026-12-02' }];
  assert.equal(byMember({ store: { transactions: t }, now: D26 })[0].name, 'Người khác');
  const accs = [{ id: 'cash', name: 'Tiền mặt', openingBalance: 10e6 }, { id: 'sav', name: 'Sổ', openingBalance: 0 }];
  const tx2 = [{ id: 'd', type: 'de-danh', amount: 3e6, categoryId: 'tiet-kiem', accountId: 'cash', toAccountId: 'sav', date: '2026-12-03' }];
  assert.equal(_internal.balanceOf({ transactions: tx2, accounts: accs }, accs[0]), 7e6);
  assert.equal(_internal.balanceOf({ transactions: tx2, accounts: accs }, accs[1]), 3e6);
});
test('NT-08: dữ liệu hỏng (null, thiếu ngày, số tiền chữ) không làm vỡ phân tích', () => {
  const bad = { transactions: [null, 'x', { id: 1 }, { id: 2, type: 'chi', amount: 'abc', date: '2026-12-01' }, { id: 3, type: 'chi', amount: 1000, date: null }, ...lanBase()], accounts: 'abc', goals: [null] };
  const ins = insights({ store: bad, now: D26 });
  assert.ok(ins.length >= 1);
  assert.doesNotThrow(() => suggestCuts({ store: bad, now: D26 }));
  assert.doesNotThrow(() => benchmarks({ store: bad, now: D26 }));
  assert.doesNotThrow(() => summarize(toData(bad).transactions, periodRange('month', D26)));
});
test('NT-31: tỉ lệ "Chi khác" + chưa có hạng mục', () => {
  const t = [...lanBase(), { id: 'o1', type: 'chi', amount: 3e6, categoryId: 'khac-chi', date: '2026-12-10' }, { id: 'o2', type: 'chi', amount: 1e6, categoryId: null, date: '2026-12-11' }];
  const o = otherShare({ store: { transactions: t }, now: D26 });
  assert.equal(o.count, 2); assert.equal(o.amount, 4e6);
  assert.ok(Math.abs(o.share - 4 / 24) < 1e-9);
});
test('NT-18: kỳ trước (offset −1) của tuần/tháng', () => {
  assert.equal(periodRange('week', shiftAnchor('week', D26, -1)).from, '2026-12-14');
  assert.equal(periodRange('month', shiftAnchor('month', D26, -1)).label, 'Tháng 11/2026');
});


console.log('Nhiều nguồn thu, dự báo 12 tháng (INCOME_SCHEDULE_SPEC 4.4–4.7)');
const FI = JSON.parse(readFileSync(new URL('./fixtures/state-income.json', import.meta.url), 'utf8'));
const NOW27 = new Date(2027, 0, 1, 9);
const clone = (o) => JSON.parse(JSON.stringify(o));
test('AC-I12: forecast12 trên fixture 4.7 đúng bảng In/Fix/Net/B từng tháng và tổng năm +22tr', () => {
  const f = forecast12({ store: FI, now: NOW27 });
  assert.equal(f.start, 10e6); assert.equal(f.flexMonthly, 15e6); assert.equal(f.flexSource, 'avg3');
  const tr = (x) => Math.round(x / 1e6);
  assert.deepEqual(f.months.map((m) => tr(m.in)), [70, 65, 45, 45, 45, 45, 45, 45, 45, 45, 45, 45]);
  assert.deepEqual(f.months.map((m) => tr(m.fix)), [65, 14, 14, 17, 14, 14, 17, 101, 14, 17, 22, 14]);
  assert.deepEqual(f.months.map((m) => tr(m.flex + m.goal)), Array(12).fill(20));
  assert.deepEqual(f.months.map((m) => tr(m.net)), [-15, 31, 11, 8, 11, 11, 8, -76, 11, 8, 3, 11]);
  assert.deepEqual(f.months.map((m) => tr(m.balance)), [-5, 26, 37, 45, 56, 67, 75, -1, 10, 18, 21, 32]);
  for (const m of f.months) assert.equal(m.net, m.in - m.fix - m.flex - m.goal);
  assert.equal(f.totals.in, 585e6); assert.equal(f.totals.fix, 323e6); assert.equal(f.totals.net, 22e6);
  assert.deepEqual(f.months.filter((m) => m.tight).map((m) => m.ym), ['2027-01', '2027-08']);
  assert.deepEqual(f.months.filter((m) => m.short).map((m) => m.ym), ['2027-01', '2027-08']);
  assert.deepEqual(f.months.filter((m) => m.heavy).map((m) => m.ym), ['2027-08']);
});
test('AC-I13: cảnh báo T1 thiếu 5tr sau khi dùng số dư; T8 76tr, kế hoạch T2 27 · T3 11 · T4 8 · T5 11 · T6 11 · T7 8; không cảnh báo tháng khác', () => {
  const f = forecast12({ store: FI, now: NOW27 });
  assert.equal(f.warnings.length, 2);
  const [a, b] = f.warnings;
  assert.equal(a.ym, '2027-01'); assert.equal(a.shortfall, 15e6); assert.equal(a.fromBalance, 10e6); assert.equal(a.unfunded, 5e6); assert.deepEqual(a.plan, []);
  assert.match(a.text, /^Tháng 1 thiếu ~5tr: Học phí Uyên \(48tr\) đến hạn 10\/1/);
  assert.equal(b.ym, '2027-08'); assert.equal(b.shortfall, 76e6); assert.equal(b.fromBalance, 0); assert.equal(b.unfunded, 0);
  assert.deepEqual(b.plan.map((p) => [p.ym.slice(5), p.amount / 1e6]), [['02', 27], ['03', 11], ['04', 8], ['05', 11], ['06', 11], ['07', 8]]);
  assert.ok(Math.abs(b.perMonth - 12666667) <= 1000); assert.equal(b.slack, 4e6); assert.equal(b.close, true);
  assert.deepEqual(b.causes.map((c) => c.amount / 1e6), [48, 18, 15]);
  assert.match(b.text, /Tháng 8 cần ~101tr: .*thu nhập tháng 8 chỉ 45tr\. Nên để dành ~12,7tr\/tháng từ tháng 2 đến tháng 7/);
  assert.equal(Math.round(f.bigFund.monthly / 1e5) / 10, 12.9); // (96 + 59) / 12
});
test('AC-I15: khoản thu đã khớp trong tháng không cộng lại vào dự báo', () => {
  const d = clone(FI);
  d.transactions.push(T({ type: 'thu', amount: 25e6, categoryId: 'luong', note: 'Lương', date: '2027-01-05', accountId: 'ngan-hang', incomeId: 'i-li', incomeDue: '2027-01-05' }));
  const f = forecast12({ store: d, now: new Date(2027, 0, 6, 9) });
  assert.equal(f.months[0].in, 45e6); // còn lương anh Tuấn 20 + thưởng chị 25
  assert.equal(f.start, 35e6);
  // dữ liệu cũ chưa có incomeId: ghi gần đúng số tiền ± 10 ngày cũng coi như đã nhận
  const e = clone(FI); e.transactions.push(T({ type: 'thu', amount: 25e6, categoryId: 'luong', note: 'Lương', date: '2027-01-04', accountId: 'ngan-hang' }));
  assert.equal(forecast12({ store: e, now: new Date(2027, 0, 6, 9) }).months[0].in, 45e6);
  // hạn đã qua > 10 ngày chưa ghi → bỏ khỏi dự báo, báo "chưa ghi nhận"
  const g = forecast12({ store: FI, now: new Date(2027, 0, 20, 9) });
  assert.ok(g.missed.some((x) => x.id === 'i-li' && x.due === '2027-01-05'));
  assert.equal(g.months[0].in, 20e6 + 25e6); // lương anh 10/1 (≤ 10 ngày, coi là sắp nhận) + thưởng 20/1
});
test('AC-I4: nguồn dao động 3tr (2–6tr): thận trọng dùng 2tr, thường dùng 3tr; lowCons trả kèm', () => {
  const d = clone(FI);
  d.profile.incomes.push({ id: 'i-ft', name: 'Làm thêm', incomeKind: 'lam-them', type: 'thu', memberId: 'me', amount: 3e6, variable: true, amountMin: 2e6, amountMax: 6e6, freq: 'month', interval: 1, day: 20, startDate: '2027-01-01' });
  const n = forecast12({ store: d, now: NOW27 }), c = forecast12({ store: d, now: NOW27, scenario: 'than-trong' });
  assert.equal(n.months[2].in, 48e6); assert.equal(c.months[2].in, 47e6);
  assert.equal(c.months[2].flex, 16.5e6); // chi linh hoạt × 1,1
  assert.ok(n.lowCons && n.lowCons.minBalance < Math.min(...n.months.map((m) => m.balance)));
  assert.equal(c.lowCons, null);
});
test('forecast12: chi linh hoạt dự phòng budget → jars → none; mục tiêu có Recurring để dành không tính 2 lần', () => {
  const d = clone(FI); d.transactions = [];
  d.budgets = [{ id: 'b', scope: 'total', amount: 40e6, period: 'month' }];
  let f = forecast12({ store: d, now: NOW27 });
  assert.equal(f.flexSource, 'budget'); assert.equal(f.flexMonthly, Math.round(40e6 - f.favg));
  d.budgets = []; d.formula = PRESET_FORMULAS.find((x) => x.id === 'preset-50-30-20');
  f = forecast12({ store: d, now: NOW27 });
  assert.equal(f.flexSource, 'jars'); assert.equal(f.flexMonthly, Math.round(48.75e6 * 0.8 - f.favg));
  d.formula = null;
  f = forecast12({ store: d, now: NOW27 });
  assert.equal(f.flexSource, 'none'); assert.equal(f.flexMonthly, 0);
  d.recurrings.push({ id: 'r-sv', name: 'Để dành du học', type: 'chi', kind: 'saving', categoryId: 'tiet-kiem', amount: 5e6, freq: 'month', day: 5, startDate: '2027-01-01', goalId: 'g-duhoc' });
  f = forecast12({ store: d, now: NOW27 });
  assert.equal(f.months[1].goal, 0); assert.equal(f.months[1].fix, 19e6);
});
test('monthlyIncome tính đều cho dữ liệu thuần: thưởng theo năm không cộng thẳng (G3); cashflow đọc nguồn thu mọi tần suất', () => {
  const d = clone(FI); delete d.settings.monthlyIncome;
  const b = benchmarks({ store: d, now: NOW27 });
  assert.ok(b); // không vỡ
  const cf = cashflow({ store: d, now: new Date(2027, 0, 15, 9) });
  assert.ok(cf.events.some((e) => e.incomeId === 'i-tet-li' && e.due === '2027-01-20' && e.amount === 25e6));
  assert.ok(cf.events.some((e) => e.incomeId === 'i-tet-tuan' && e.due === '2027-02-01'));
  assert.ok(cf.events.some((e) => e.recurringId === 'r-gop' && e.due === '2027-01-25'));
});
test('forecast12: sự kiện có source; tháng 0 tính để dành theo phần còn lại của tháng, trừ phần đã để dành', () => {
  const f = forecast12({ store: FI, now: NOW27 });
  const ev = f.months.flatMap((m) => m.events);
  assert.ok(ev.length && ev.every((e) => ['income', 'recurring'].includes(e.source)));
  assert.ok(ev.some((e) => e.source === 'income' && e.kind === 'in')); assert.ok(ev.some((e) => e.source === 'recurring' && e.kind === 'out'));
  // 20/2/2027: còn 9/28 ngày → linh hoạt × 9/28, mục tiêu 5tr × 9/28 (không cộng đủ 5tr)
  const d = clone(FI); d.recurrings = []; d.profile.incomes = [];
  const g = forecast12({ store: d, now: new Date(2027, 1, 20, 9) });
  assert.equal(g.months[0].flex, Math.round(g.flexMonthly * 9 / 28)); assert.equal(g.months[0].goal, Math.round(5e6 * 9 / 28));
  // đã để dành 4tr cho mục tiêu trong tháng → chỉ còn 1tr
  d.transactions.push(T({ type: 'de-danh', amount: 4e6, categoryId: 'tiet-kiem', note: 'Du học', date: '2027-02-03', goalId: 'g-duhoc', accountId: 'ngan-hang', toAccountId: 'tiet-kiem' }));
  assert.equal(forecast12({ store: d, now: new Date(2027, 1, 20, 9) }).months[0].goal, 1e6);
  // ngày 1 của tháng: đủ cả tháng (giữ bảng §4.7)
  assert.equal(f.months[0].goal, 5e6);
});
console.log('v2: fixture Gói A (nếu có)');
const FX = new URL('./fixtures/state-v2.json', import.meta.url);
if (existsSync(FX)) {
  const S = JSON.parse(readFileSync(FX, 'utf8'));
  const last = S.transactions.map((t) => t.date).sort().at(-1);
  const now = new Date(last + 'T20:00:00');
  test('fixture: AC24 byMember = tổng chi tiêu từng tháng; insights không NaN; cashflow chạy', () => {
    for (let i = 0; i < 3; i++) {
      const R = periodRange('month', new Date(now.getFullYear(), now.getMonth() - i, 1));
      const sum = byMember({ store: S, from: R.from, to: R.to }).reduce((a, r) => a + r.amount, 0);
      assert.equal(sum, summarize(S.transactions, R).consume, R.label);
    }
    const ins = insights({ store: S, now });
    assert.ok(ins.length >= 3);
    for (const i of ins) assert.ok(!/NaN|undefined|Infinity/.test(i.title + i.body), i.title + ' ' + i.body);
    const cf = cashflow({ store: S, now });
    assert.equal(cf.series.length, 31);
    // không có hạn định kỳ nào xuất hiện 2 lần
    const keys = cf.events.filter((e) => e.recurringId).map((e) => e.recurringId + e.due);
    assert.equal(new Set(keys).size, keys.length);
  });
}
console.log(`\n${pass} đạt, ${fail} lỗi`);
if (fail) process.exit(1);
