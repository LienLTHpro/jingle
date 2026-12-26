// Test thu nhập V2 (docs/ba/INCOME_V2_CB_SPEC.md §6): thu nhập nền, 3 kịch bản, thu thêm + gợi ý chia, sổ tiết kiệm, lệch dự kiến, quá hạn.
// Chạy: node tests/income-v2.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

class MemStorage {
  constructor() { this.m = new Map(); }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
  clear() { this.m.clear(); }
}
globalThis.localStorage = new MemStorage();

const { store, _reload } = await import('../js/store.js');
const { forecast12 } = await import('../js/analysis.js');
const P = await import('../js/data/presets.js');

let pass = 0, fail = 0;
function check(name, fn) {
  try { fn(); pass++; console.log(`  ✓ ${name}`); } catch (e) { fail++; console.log(`✗ ${name}\n   ${String(e.stack || e.message).split('\n').slice(0, 5).join('\n   ')}`); }
}
const S1 = readFileSync(new URL('./fixtures/state-income.json', import.meta.url), 'utf8');
const V2 = readFileSync(new URL('./fixtures/state-income-v2.json', import.meta.url), 'utf8');
const J27 = new Date(2027, 0, 1, 9);
const tr = (x) => Math.round(x / 1e5) / 10; // triệu, 1 chữ số thập phân
const ins = (m) => m.map((x) => tr(x.in));

console.log('Thu nhập nền, mirror, thẻ tổng (AC-V1, V2, V4, V6)');
check('AC-V2: S1 → incomeBase 45tr, settings.monthlyIncome 45tr, monthlyIncome() 48,75tr (avg nội bộ), regular 45tr', () => {
  store.importJSON(S1);
  assert.equal(store.incomeBase(), 45e6);
  assert.equal(store.settings().monthlyIncome, 45e6);
  assert.equal(store.monthlyIncome(), 48750000);
  assert.equal(store.monthlyIncome({ mode: 'regular' }), 45e6);
  assert.equal(store.monthlyIncome({ mode: 'base' }), 45e6);
});
check('AC-V1: S1 thẻ tổng "Thu nhập nền ~45tr/tháng · Thưởng & thu khác dự kiến 45tr/năm (T1, T2)"', () => {
  store.importJSON(S1);
  const s = store.incomeSummary({ now: new Date(2026, 11, 26) });
  assert.equal(s.text, 'Thu nhập nền ~45tr/tháng · Thưởng & thu khác dự kiến 45tr/năm (T1, T2)');
  assert.deepEqual(s.extraMonths, [1, 2]);
  assert.equal(s.extrasYear, 45e6);
});
check('AC-V4: V2 → nền 45tr; thưởng & thu khác 158tr/năm, chắc chắn 70tr, chưa chắc 3tr; tháng [1,3,6,9,12]; kinh doanh TB 4tr; câu chuẩn', () => {
  store.importJSON(V2);
  assert.equal(store.incomeBase(), 45e6);
  const s = store.incomeSummary({ now: J27 });
  assert.equal(s.extrasYear, 158e6); assert.equal(s.extrasCertain, 70e6); assert.equal(s.extrasUnsure, 3e6);
  assert.deepEqual(s.extraMonths, [1, 3, 6, 9, 12]);
  assert.equal(s.variableMonthly[0].avg, 4e6);
  assert.equal(s.text, 'Thu nhập nền ~45tr/tháng · Thưởng & thu khác dự kiến 158tr/năm (T1, T3, T6, T9, T12; kinh doanh ~4tr/tháng) · chưa tính 3tr chưa chắc');
  // cách cũ (bình quân năm) ~58,4tr chỉ còn nội bộ
  assert.equal(Math.round(store.monthlyIncome() / 1e5) / 10, 58.4);
});
check('AC-V6: V2 ngày 26/1/2027 → spendPlan().base = 45tr (không phải ~58,4tr)', () => {
  store.importJSON(V2);
  const p = store.spendPlan('2027-01', new Date(2027, 0, 26));
  assert.equal(p.base, 45e6); assert.equal(p.incomeBase, 45e6);
});
check('monthIncome V2 tháng 1: dự kiến 94tr = nền 45tr + thêm 49tr', () => {
  store.importJSON(V2);
  const m = store.monthIncome('2027-01', { now: J27 });
  assert.equal(m.base, 45e6); assert.equal(m.extra, 49e6); assert.equal(m.expected, 94e6);
  assert.equal(store.monthIncome('2027-01', { now: J27, scenario: 'than-trong' }).expected, 90e6);
});
check('isBaseIncome: lãi lĩnh hằng tháng không vào nền khi chưa bật; loại ◐ có sàn khi bật; nguồn tắt/kết thúc không vào', () => {
  const base = { type: 'thu', freq: 'month', interval: 1, day: 5, amount: 10e6, startDate: '2026-01-01' };
  assert.equal(P.isBaseIncomeOf({ ...base, incomeKind: 'luong' }), true);
  assert.equal(P.isBaseIncomeOf({ ...base, incomeKind: 'lai-tiet-kiem', certainty: 'chac-chan' }), false);
  assert.equal(P.isBaseIncomeOf({ ...base, incomeKind: 'lai-tiet-kiem', certainty: 'chac-chan', inBase: true }), true);
  const hh = { ...base, incomeKind: 'hoa-hong', variable: true, amountMin: 2e6, certainty: 'chac-chan', inBase: true };
  assert.equal(P.baseAmountOf(hh), 2e6);
  assert.equal(P.isBaseIncomeOf({ ...hh, inBase: null, certainty: 'du-kien' }), false);
  assert.equal(P.isBaseIncomeOf({ ...base, incomeKind: 'luong', endDate: '2026-06-30' }, { today: '2026-12-26' }), false);
  assert.equal(P.isBaseIncomeOf({ ...base, incomeKind: 'luong', certainty: 'du-kien' }), false);
});

console.log('Ba kịch bản (AC-V5, §2.3)');
check('AC-V5: forecast12 V2 đúng bảng 6.1 ở cả 3 kịch bản; tổng 610 / 698 / 749tr (store và dữ liệu thuần)', () => {
  store.importJSON(V2);
  const want = {
    'than-trong': [90, 45, 45, 45, 45, 57.5, 45, 45, 45, 45, 45, 57.5],
    thuong: [94, 49, 59, 49, 49, 71.5, 49, 49, 59, 49, 49, 71.5],
    'lac-quan': [98, 53, 63, 53, 53, 75.5, 56, 53, 63, 53, 53, 75.5],
  };
  const tot = { 'than-trong': 610e6, thuong: 698e6, 'lac-quan': 749e6 };
  for (const sc of Object.keys(want)) {
    for (const src of [store, JSON.parse(V2)]) {
      const f = forecast12({ store: src, now: J27, scenario: sc });
      assert.deepEqual(ins(f.months), want[sc], sc);
      assert.ok(Math.abs(f.totals.in - tot[sc]) <= 1000, sc);
      for (const m of f.months) assert.equal(m.in, m.inBase + m.inExtra);
    }
  }
  const f = forecast12({ store, now: J27 });
  assert.equal(f.months[0].inBase, 45e6); assert.equal(f.months[0].inExtra, 49e6);
  assert.ok(f.cautious && f.cautious.months.length === 12);
  assert.deepEqual(ins(f.cautious.months), want['than-trong']);
});
check('expectedAmount theo bảng §2.3 (chắc chắn / dự kiến / chưa chắc)', () => {
  const x = { type: 'thu', freq: 'months', months: [3], amount: 10e6, amountMin: 6e6, amountMax: 14e6 };
  const e = (c, sc, o = {}) => P.expectedAmountOf({ ...x, certainty: c, ...o }, '2027-03-31', { scenario: sc });
  assert.deepEqual(['than-trong', 'thuong', 'lac-quan'].map((sc) => e('chac-chan', sc)), [10e6, 10e6, 14e6]);
  assert.equal(e('chac-chan', 'than-trong', { variable: true }), 6e6);
  assert.deepEqual(['than-trong', 'thuong', 'lac-quan'].map((sc) => e('du-kien', sc)), [6e6, 10e6, 14e6]);
  assert.equal(e('du-kien', 'than-trong', { amountMin: null }), 0);
  assert.deepEqual(['than-trong', 'thuong', 'lac-quan'].map((sc) => e('chua-chac', sc)), [0, 0, 14e6]);
  assert.equal(P.expectedAmountOf({ ...x, incomeKind: 'lai-dau-tu' }, '2027-03-31', { scenario: 'lac-quan' }), 0);
});

console.log('Ngân sách tháng chỉ dựa thu nhập nền, thu thêm và gợi ý chia (AC-V3, V7, V8, V16)');
check('AC-V3: S1, 50/30/20, 25/1/2027, đã ghi lương 25tr + "thưởng Tết 25 triệu" → base 45tr (không phải 70tr), limit 36tr; windfalls có 25tr', () => {
  store.importJSON(S1);
  const l = store.addTransaction({ type: 'thu', amount: 25e6, categoryId: 'luong', note: 'Nhận lương', date: '2027-01-05', accountId: 'ngan-hang' });
  assert.equal(l.incomeId, 'i-li');
  const t = store.addTransaction({ type: 'thu', amount: 25e6, categoryId: 'luong', note: 'thưởng Tết', incomeKindHint: 'thuong-tet', date: '2027-01-25', accountId: 'ngan-hang' });
  assert.equal(t.incomeId, 'i-tet-li');
  assert.equal(store.isExtraIncomeTx(t), true); assert.equal(store.isExtraIncomeTx(l), false);
  const p = store.spendPlan('2027-01', new Date(2027, 0, 25));
  assert.equal(p.base, 45e6); assert.equal(p.limit, 36e6); assert.equal(p.extraLogged, 25e6); assert.equal(p.incomeLogged, 50e6);
  const w = store.windfalls({ now: new Date(2027, 0, 25) });
  assert.equal(w.length, 1); assert.equal(w[0].tx.id, t.id); assert.equal(w[0].amount, 25e6);
  assert.ok(Array.isArray(w[0].suggested) && w[0].suggested.reduce((s, x) => s + x.amount, 0) === 25e6);
});
const withGoals = () => {
  store.importJSON(V2);
  store.saveGoal({ id: 'g-dp', type: 'quy-du-phong', title: 'Quỹ dự phòng', targetAmount: 90e6, startAmount: 60e6, monthlyNeed: 0, priority: 1 });
  store.saveGoal({ id: 'g-dh', type: 'du-hoc', title: 'Du học', targetAmount: 600e6, startAmount: 0, monthlyNeed: 0, priority: 2 });
};
const N20 = new Date(2027, 0, 20, 12);
check('AC-V7: lương 13 hai người 45tr → Để tiêu 9tr · Quỹ dự phòng 30tr · Du học 6tr; chia → 2 giao dịch để dành, hạn mức tháng 1 tăng 9tr', () => {
  withGoals();
  const t = store.addTransaction({ type: 'thu', amount: 45e6, categoryId: 'luong', note: 'Lương tháng 13 hai vợ chồng', date: '2027-01-20', accountId: 'ngan-hang', incomeId: 'i-13-li', incomeDue: '2027-01-20' });
  assert.equal(store.isExtraIncomeTx(t), true);
  const f = forecast12({ store, now: N20, months: 4, scenario: 'than-trong' });
  assert.equal(f.warnings.length, 0, 'không có tháng căng Thận trọng trong 3 tháng tới');
  const sug = store.suggestAllocation(45e6, { now: N20 });
  assert.deepEqual(sug.map((x) => [x.key, x.amount]), [['spend', 9e6], ['emergency', 30e6], ['goal', 6e6]]);
  assert.deepEqual(sug.map((x) => x.label), ['Để tiêu cho vui', 'Quỹ dự phòng', 'Du học']);
  assert.ok(sug.every((x) => x.reason));
  const before = store.spendPlan('2027-01', N20).limit;
  const made = store.allocateWindfall(t.id, sug);
  assert.equal(made.length, 2);
  assert.ok(made.every((x) => x.type === 'de-danh' && x.goalId && x.fromTxId === t.id));
  assert.deepEqual(made.map((x) => [x.goalId, x.amount]), [['g-dp', 30e6], ['g-dh', 6e6]]);
  assert.equal(store.spendPlan('2027-01', N20).limit, before + 9e6);
  assert.equal(store.spendPlan('2027-01', N20).boost, 9e6);
  assert.ok(store.transaction(t.id).allocation.parts.length === 3);
  assert.equal(store.windfalls({ now: N20 }).length, 0);
  assert.equal(store.windfalls({ now: N20, status: 'done' }).length, 1);
});
check('AC-V8: tháng 2 Thận trọng thiếu 12tr chưa có nguồn bù → Quỹ khoản lớn 12tr, rồi Để tiêu 6,6tr, Dự phòng 26,4tr', () => {
  withGoals();
  store.addTransaction({ type: 'thu', amount: 45e6, categoryId: 'luong', note: 'Lương tháng 13 hai vợ chồng', date: '2027-01-20', accountId: 'ngan-hang', incomeId: 'i-13-li', incomeDue: '2027-01-20' });
  // khoản lớn tháng 2; chỉnh số tiền để phần thiếu không có nguồn bù đúng 12tr
  const r = store.saveRecurring({ name: 'Học phí Uyên kỳ 2', amount: 150e6, categoryId: 'con-cai', freq: 'once', startDate: '2027-02-10' });
  const unfunded = () => forecast12({ store, now: N20, months: 4, scenario: 'than-trong' }).warnings.reduce((s, w) => s + w.unfunded, 0);
  store.saveRecurring({ id: r.id, amount: 150e6 - (unfunded() - 12e6) });
  const w = forecast12({ store, now: N20, months: 4, scenario: 'than-trong' }).warnings;
  assert.equal(w.length, 1); assert.equal(w[0].ym, '2027-02'); assert.equal(w[0].unfunded, 12e6);
  const sug = store.suggestAllocation(45e6, { now: N20 });
  assert.deepEqual(sug.slice(0, 3).map((x) => [x.key, x.amount]), [['big-fund', 12e6], ['spend', 6.6e6], ['emergency', 26.4e6]]);
  assert.equal(sug[0].label, 'Quỹ khoản lớn');
  assert.equal(sug.reduce((s, x) => s + x.amount, 0), 45e6);
});
check('AC-V16: "bán cổ phiếu lãi 5 triệu" → thu extra, không khớp nguồn, không đổi dự báo các tháng sau, có trong windfalls', () => {
  store.importJSON(V2);
  const now = new Date(2027, 1, 11, 9);
  const before = forecast12({ store, now }).months.map((m) => m.in);
  const t = store.addTransaction({ type: 'thu', amount: 5e6, categoryId: 'dau-tu-thu', note: 'bán cổ phiếu lãi', incomeKindHint: 'lai-dau-tu', extra: true, date: '2027-02-10', accountId: 'ngan-hang' });
  assert.equal(t.incomeId || null, null); assert.equal(t.extra, true);
  assert.deepEqual(forecast12({ store, now }).months.map((m) => m.in), before);
  assert.ok(store.windfalls({ now }).some((x) => x.tx.id === t.id && x.amount === 5e6));
  // không đánh dấu extra nhưng có gợi ý lãi đầu tư → vẫn là thu thêm, không khớp nguồn kinh doanh
  const u = store.addTransaction({ type: 'thu', amount: 5e6, categoryId: 'dau-tu-thu', note: 'chốt lời coin', incomeKindHint: 'lai-dau-tu', date: '2027-02-10', accountId: 'ngan-hang' });
  assert.equal(u.incomeId || null, null); assert.equal(store.isExtraIncomeTx(u), true);
});
check('windfalls: thu biến động hằng tháng chỉ hỏi khi vượt sàn ≥ max(2tr, 10% nền); "Để sau" nhắc lại 1 lần sau 7 ngày', () => {
  store.importJSON(V2);
  const a = store.addTransaction({ type: 'thu', amount: 4e6, categoryId: 'thu-them', note: 'lợi nhuận shop', date: '2027-02-27', accountId: 'ngan-hang', incomeId: 'i-shop', incomeDue: '2027-02-28' });
  assert.equal(store.isExtraIncomeTx(a), true);
  assert.equal(store.windfalls({ ym: '2027-02', now: new Date(2027, 1, 28) }).length, 0); // 4tr < 4,5tr (10% của 45tr)
  store.addTransaction({ type: 'thu', amount: 3e6, categoryId: 'thu-them', note: 'lợi nhuận shop đợt 2', date: '2027-02-28', accountId: 'ngan-hang', incomeId: 'i-shop', incomeDue: '2027-02-28' });
  assert.equal(store.windfalls({ ym: '2027-02', now: new Date(2027, 1, 28), suggest: false }).length, 2); // 7tr ≥ 4,5tr
  const t = store.addTransaction({ type: 'thu', amount: 12.5e6, categoryId: 'dau-tu-thu', note: 'Lãi sổ VCB', date: '2027-06-15', accountId: 'ngan-hang' });
  assert.equal(t.incomeId, 'i-lai-vcb');
  store.deferWindfall(t.id, { now: new Date(2027, 5, 15) });
  assert.equal(store.windfalls({ ym: '2027-06', now: new Date(2027, 5, 16), suggest: false }).length, 0);
  assert.equal(store.windfalls({ ym: '2027-06', now: new Date(2027, 5, 23), suggest: false }).length, 1);
  store.deferWindfall(t.id, { now: new Date(2027, 5, 23) });
  assert.equal(store.windfalls({ ym: '2027-06', now: new Date(2027, 6, 30), suggest: false }).length, 0);
  // để sau: tiền vẫn trong ví nhưng không cộng vào "có thể tiêu"
  assert.equal(store.spendPlan('2027-06', new Date(2027, 5, 23)).base, 45e6);
});

console.log('Sổ tiết kiệm → lãi đáo hạn (AC-V9)');
const SAVE = { kind: 'tien-gui-co-ky-han', name: 'Sổ BIDV', bank: 'BIDV', value: 500e6, ratePct: 5, termMonths: 6, openDate: '2026-12-15', onMaturity: 'rut-lai' };
const freshV2 = () => { store.importJSON(V2); store.deleteAsset('s-vcb'); assert.equal(store.income('i-lai-vcb'), null); };
check('AC-V9: sổ 500tr 6 tháng 5% → đáo hạn 15/6/2027, lãi 12,5tr, đúng 1 nguồn lãi, hạn 15/6 và 15/12; đổi 6% → 15tr', () => {
  freshV2();
  const a = store.saveAsset(SAVE);
  assert.equal(a.maturityDate, '2027-06-15'); assert.equal(store.maturityOf(a), '2027-06-15');
  assert.equal(store.savingsInterest(a), 12.5e6);
  const li = store.incomes().filter((x) => x.incomeKind === 'lai-tiet-kiem');
  assert.equal(li.length, 1); assert.equal(li[0].linkedAssetId, a.id); assert.equal(li[0].autoFromAsset, true); assert.equal(li[0].certainty, 'chac-chan');
  assert.equal(li[0].amount, 12.5e6); assert.equal(li[0].name, 'Lãi sổ BIDV');
  assert.deepEqual(store.dueDates(li[0], '2027-01-01', '2027-12-31'), ['2027-06-15', '2027-12-15']);
  store.saveAsset({ id: a.id, ratePct: 6 });
  const li2 = store.incomes().filter((x) => x.incomeKind === 'lai-tiet-kiem');
  assert.equal(li2.length, 1); assert.equal(li2[0].amount, 15e6); assert.equal(li2[0].id, li[0].id);
  // kỳ 12 tháng → hằng năm
  store.saveAsset({ id: a.id, ratePct: 5, termMonths: 12 });
  assert.equal(store.income(li[0].id).freq, 'year'); assert.equal(store.income(li[0].id).amount, 25e6);
});
check('AC-V9: lĩnh lãi hằng tháng → 2.083.000/tháng, không vào nền khi chưa bật', () => {
  freshV2();
  const a = store.saveAsset({ ...SAVE, payout: 'hang-thang' });
  const x = store.income(a.incomeId);
  assert.equal(x.amount, 2083000); assert.equal(x.freq, 'month'); assert.equal(x.interval, 1);
  assert.equal(store.isBaseIncome(x), false); assert.equal(store.incomeBase(), 45e6);
  store.saveIncome({ id: x.id, inBase: true });
  assert.equal(store.incomeBase(), 45e6 + 2083000);
});
check('AC-V9: gửi tiếp cả gốc lẫn lãi → T6 không có lãi trong thu, có sự kiện grow; rút hết → T6 có xfer 500tr (số dư tăng), thu chỉ tăng 12,5tr', () => {
  freshV2();
  const base = forecast12({ store, now: J27 });
  const a = store.saveAsset({ ...SAVE, onMaturity: 'tai-tuc-goc-lai' });
  const g = forecast12({ store, now: J27 });
  assert.equal(g.months[5].in, base.months[5].in);
  assert.ok(g.months[5].events.some((e) => e.kind === 'grow' && e.amount === 12.5e6));
  assert.equal(g.months[5].grow, 12.5e6); assert.equal(g.months[5].balance, base.months[5].balance);
  store.saveAsset({ id: a.id, onMaturity: 'rut-het' });
  const h = forecast12({ store, now: J27 });
  assert.equal(h.months[5].in, base.months[5].in + 12.5e6);
  assert.equal(h.months[5].xfer, 500e6);
  assert.equal(h.months[5].balance - base.months[5].balance, 512.5e6);
  assert.equal(h.months[5].net, h.months[5].in - h.months[5].fix - h.months[5].flex - h.months[5].goal);
  assert.equal(h.months[11].in, base.months[11].in); // rút hết: không còn kỳ 12
});
check('logMaturity: rút lãi gửi tiếp gốc → thu lãi khớp nguồn, sổ sang kỳ mới; rút hết → chuyển gốc về ví, đóng sổ; xoá sổ → xoá nguồn lãi', () => {
  store.importJSON(V2);
  const bal0 = store.balance('ngan-hang');
  const r = store.logMaturity('s-vcb', { date: '2027-06-15' });
  assert.equal(r.incomeTx.incomeId, 'i-lai-vcb'); assert.equal(r.incomeTx.amount, 12.5e6); assert.equal(r.transferTx, null);
  const a = store.asset('s-vcb');
  assert.equal(a.openDate, '2027-06-15'); assert.equal(a.maturityDate, '2027-12-15');
  assert.equal(store.incomes().filter((x) => x.linkedAssetId === 's-vcb').length, 1);
  assert.equal(store.isExtraIncomeTx(r.incomeTx), true);
  const r2 = store.logMaturity('s-vcb', { action: 'rut-het', date: '2027-12-15' });
  assert.equal(r2.transferTx.amount, 500e6); assert.equal(r2.transferTx.type, 'chuyen');
  assert.equal(store.balance('ngan-hang'), bal0 + 12.5e6 + 12.5e6 + 500e6);
  assert.equal(store.asset('s-vcb').closed, true);
  assert.equal(store.windfalls({ ym: '2027-12', now: new Date(2027, 11, 15), suggest: false }).length, 1); // chỉ phần lãi, không phải gốc
});

console.log('Lệch dự kiến, thu biến động, quá hạn (AC-V13, V14, V15)');
check('AC-V13: "nhận thưởng quý 15 triệu" 31/3/2027 → khớp KPI anh Tuấn kỳ 31/3; hỏi "Các quý sau cũng khoảng 15tr?"; Cập nhật → T6, T9 dùng 15tr', () => {
  store.importJSON(V2);
  const t = store.addTransaction({ type: 'thu', amount: 15e6, categoryId: 'luong', note: 'nhận thưởng quý', incomeKindHint: 'thuong-quy', date: '2027-03-31' });
  assert.equal(t.incomeId, 'i-kpi-tuan'); assert.equal(t.incomeDue, '2027-03-31');
  const q = store.estimateCheck(t.id);
  assert.equal(q.expected, 10e6); assert.equal(q.actual, 15e6);
  assert.equal(q.question, 'Các quý sau cũng khoảng 15tr?');
  store.reviewEstimate('i-kpi-tuan', 15e6, { apply: true });
  assert.equal(store.income('i-kpi-tuan').estimate.source, 'last');
  const f = forecast12({ store, now: new Date(2027, 3, 1, 9) });
  assert.equal(f.months[2].in, 45e6 + 15e6 + 12.5e6 + 4e6); // T6
  assert.equal(f.months[5].in, 45e6 + 15e6 + 4e6); // T9
  // lệch ≤ 10% → không hỏi; thu biến động hằng tháng → không hỏi
  const u = store.addTransaction({ type: 'thu', amount: 15.5e6, categoryId: 'luong', note: 'nhận thưởng quý', incomeKindHint: 'thuong-quy', date: '2027-06-30' });
  assert.equal(u.incomeId, 'i-kpi-tuan'); assert.equal(store.estimateCheck(u.id), null);
  const v = store.addTransaction({ type: 'thu', amount: 8e6, categoryId: 'thu-them', note: 'lợi nhuận shop', date: '2027-03-31', incomeId: 'i-shop', incomeDue: '2027-03-31' });
  assert.equal(store.estimateCheck(v.id), null);
});
check('AC-V14: kinh doanh nhận 3, 5, 7tr (T2–T4) → T5 kịch bản Thường 5tr (trung bình), Thận trọng 0', () => {
  store.importJSON(V2);
  [['2027-02-28', 3e6], ['2027-03-31', 5e6], ['2027-04-30', 7e6]].forEach(([d, a]) => store.addTransaction({ type: 'thu', amount: a, categoryId: 'thu-them', note: 'lợi nhuận shop', date: d, accountId: 'ngan-hang', incomeId: 'i-shop', incomeDue: d }));
  const now = new Date(2027, 4, 1, 9);
  assert.deepEqual(store.incomeEstimate('i-shop', { now }), { value: 5e6, source: 'avg', n: 3 });
  assert.equal(store.expectedAmount('i-shop', '2027-05-31', { now }), 5e6);
  assert.equal(store.expectedAmount('i-shop', '2027-05-31', { now, scenario: 'than-trong' }), 0);
  assert.equal(forecast12({ store, now }).months[0].in, 45e6 + 5e6);
  assert.equal(forecast12({ store, now, scenario: 'than-trong' }).months[0].in, 45e6);
});
check('AC-V15: KPI hạn 31/3 chưa khớp tới 1/5 → overdueIncomes; Lùi 1 tháng → shifted 30/4, dự báo dời 10tr sang T4; Kỳ này không có → skipped', () => {
  store.importJSON(V2);
  const od = store.overdueIncomes({ now: new Date(2027, 4, 1) });
  const k = od.find((x) => x.income.id === 'i-kpi-tuan');
  assert.ok(k); assert.equal(k.due, '2027-03-31'); assert.equal(k.days, 31);
  assert.equal(store.overdueIncomes({ now: new Date(2027, 3, 29) }).some((x) => x.income.id === 'i-kpi-tuan'), false); // chưa qua 30 ngày
  store.shiftIncomeDue('i-kpi-tuan', '2027-03-31');
  assert.equal(store.income('i-kpi-tuan').shifted['2027-03-31'], '2027-04-30');
  const f = forecast12({ store, now: new Date(2027, 2, 11, 9) }); // tháng 0 = tháng 3 (hạn tháng 2 đã qua > 10 ngày)
  assert.equal(f.months[0].in, 45e6 + 4e6); // T3 không còn thưởng
  assert.equal(f.months[1].in, 45e6 + 10e6 + 4e6); // T4 có 10tr
  assert.equal(store.overdueIncomes({ now: new Date(2027, 4, 1) }).some((x) => x.income.id === 'i-kpi-tuan'), false);
  store.skipIncome('i-kpi-tuan', '2027-06-30');
  assert.ok(store.income('i-kpi-tuan').skipped.includes('2027-06-30'));
  assert.equal(forecast12({ store, now: new Date(2027, 5, 11, 9) }).months[0].in, 45e6 + 12.5e6 + 4e6);
});

console.log('Migrate income-v2-cb (AC-V17) và lương 13 theo tháng lương');
check('AC-V17: S1 → thưởng [1] thành thuong-tet "Dự kiến", lương "Chắc chắn"; có meta.migrations; chạy lần 2 không đổi gì', () => {
  store.importJSON(S1);
  const t = store.income('i-tet-li');
  assert.equal(t.incomeKind, 'thuong-tet'); assert.equal(t.certainty, 'du-kien');
  assert.equal(store.income('i-tet-tuan').incomeKind, 'thuong-tet');
  assert.equal(store.income('i-li').certainty, 'chac-chan');
  assert.equal(t.inBase, null); assert.equal(t.basis, 'fixed'); assert.equal(t.cashflow, true); assert.deepEqual(t.shifted, {});
  assert.ok(store.meta().migrations.includes('income-v2-cb'));
  const snap = () => JSON.stringify(JSON.parse(store.exportJSON()).profile.incomes);
  const once = snap();
  store.importJSON(store.exportJSON()); assert.equal(snap(), once);
  _reload(); assert.equal(snap(), once);
});
check('AC-V17: S1 sau migrate, qua store: dự báo vẫn đúng bảng S1 (AC-I12: In 70/65/45…, Net, B; AC-I13 cảnh báo T1, T8)', () => {
  store.importJSON(S1);
  const f = forecast12({ store, now: J27 });
  const m = (k) => f.months.map((x) => Math.round(x[k] / 1e6));
  assert.deepEqual(m('in'), [70, 65, 45, 45, 45, 45, 45, 45, 45, 45, 45, 45]);
  assert.deepEqual(m('net'), [-15, 31, 11, 8, 11, 11, 8, -76, 11, 8, 3, 11]);
  assert.deepEqual(m('balance'), [-5, 26, 37, 45, 56, 67, 75, -1, 10, 18, 21, 32]);
  assert.deepEqual(f.warnings.map((w) => [w.ym, w.unfunded]), [['2027-01', 5e6], ['2027-08', 0]]);
  // Thận trọng: thưởng "Dự kiến" không có mức thấp nhất → 0 (kể cả khi thưởng không về)
  assert.deepEqual(f.cautious.months.slice(0, 2).map((x) => Math.round(x.in / 1e6)), [45, 45]);
});
check('migrate: thưởng 4 tháng → quý; 2 tháng cách 6 → nửa năm; lãi cổ tức "lãi sổ" → lãi tiết kiệm, còn lại → cổ tức', () => {
  const d = JSON.parse(S1);
  d.meta = { nudges: {}, migrations: ['income-schedule-1'] };
  d.profile.incomes.push(
    { id: 'q', name: 'Thưởng', incomeKind: 'thuong', type: 'thu', freq: 'months', months: [3, 6, 9, 12], amount: 5e6, variable: false, startDate: '2027-01-01' },
    { id: 'h6', name: 'Thưởng', incomeKind: 'thuong', type: 'thu', freq: 'months', months: [6, 12], amount: 5e6, variable: true, startDate: '2027-01-01' },
    { id: 'ls', name: 'Lãi sổ ACB', incomeKind: 'lai-co-tuc', type: 'thu', freq: 'year', month: 9, amount: 5e6, startDate: '2027-01-01' },
    { id: 'ct', name: 'Cổ tức VNM', incomeKind: 'lai-co-tuc', type: 'thu', freq: 'year', month: 7, amount: 1e6, startDate: '2027-01-01' },
    { id: 'kd', name: 'Bán hàng', incomeKind: 'kinh-doanh', type: 'thu', freq: 'month', day: 31, amount: 5e6, variable: true, amountMin: 1e6, startDate: '2027-01-01' });
  store.importJSON(JSON.stringify(d));
  assert.equal(store.income('q').incomeKind, 'thuong-quy'); assert.equal(store.income('q').certainty, 'chac-chan');
  assert.equal(store.income('h6').incomeKind, 'thuong-nua-nam'); assert.equal(store.income('h6').certainty, 'du-kien');
  assert.equal(store.income('ls').incomeKind, 'lai-tiet-kiem'); assert.equal(store.income('ls').autoFromAsset, false);
  assert.equal(store.income('ct').incomeKind, 'co-tuc'); assert.equal(store.income('ct').certainty, 'chua-chac');
  assert.equal(store.income('kd').certainty, 'du-kien'); assert.equal(store.income('kd').basis, 'avg');
});
check('presets V2: loại có nhóm/certainty/inBase; thưởng quý [3,6,9,12], nửa năm [6,12]; lương 13 mặc định tháng trước Tết (2027 → T1)', () => {
  for (const k of P.INCOME_KINDS) { assert.ok(k.group && k.nature && k.certainty && 'inBase' in k && k.basis, k.id); }
  assert.ok(P.INCOME_KINDS.find((k) => k.id === 'thuong').hidden && P.INCOME_KINDS.find((k) => k.id === 'lai-co-tuc').hidden);
  store.importJSON(V2);
  assert.deepEqual(store.saveIncome({ incomeKind: 'thuong-quy', amount: 1e6 }).months, [3, 6, 9, 12]);
  assert.deepEqual(store.saveIncome({ incomeKind: 'thuong-nua-nam', amount: 1e6 }).months, [6, 12]);
  assert.equal(P.tetBonusMonth('2026-12-26'), 1); assert.equal(P.tetBonusMonth('2027-03-01'), 1); assert.equal(P.tetBonusMonth('2029-01-01'), 2);
  const l13 = store.saveIncome({ incomeKind: 'luong-13', memberId: 'h', basis: 'salary-months', salaryRefId: 'i-tuan', salaryMonths: 1, startDate: '2026-12-26' });
  assert.equal(l13.amount, 20e6); assert.deepEqual(l13.months, [1]); assert.equal(l13.certainty, 'du-kien');
  // lương đổi → lương 13 theo tháng lương đổi theo trong dự kiến
  store.saveIncome({ id: 'i-tuan', amount: 22e6 });
  assert.equal(store.expectedAmount(l13, '2027-01-31'), 22e6);
});
check('upcoming/monthPlan/calendar: số tiền qua ước tính kỳ; nguồn "Chưa chắc" gắn cờ unsure, không cộng vào tổng thu; gửi tiếp cả gốc lẫn lãi không cộng', () => {
  store.importJSON(V2);
  const cal = store.calendar({ from: '2027-07', months: 1 });
  const fpt = cal[0].items.find((i) => i.id === 'i-fpt');
  assert.equal(fpt.unsure, true); assert.equal(fpt.amount, 3e6);
  assert.equal(cal[0].totalIn, 45e6 + 4e6);
  const mp = store.monthPlan('2027-07', new Date(2027, 6, 1));
  assert.equal(mp.incomeExpected, 49e6);
  store.saveAsset({ id: 's-vcb', onMaturity: 'tai-tuc-goc-lai' });
  assert.equal(store.calendar({ from: '2027-06', months: 1 })[0].totalIn, 45e6 + 10e6 + 4e6);
  const up = store.upcoming({ days: 3, now: new Date(2027, 5, 10), includeIncome: true });
  const m = up.find((u) => u.assetId === 's-vcb');
  assert.ok(m && m.maturity && m.amount === 12.5e6 && m.cashflow === false); // báo trước 7 ngày
});

console.log(`\nincome-v2: ${pass} đạt, ${fail} lỗi`);
if (fail) process.exit(1);
