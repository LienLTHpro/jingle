// Chạy: node tests/goals.test.mjs
import assert from 'node:assert/strict';
import {
  ASSUMPTIONS, fv, pmtToReach, loanPayment, monthlyRate, planRetirement, planHouse, planStudyAbroad,
  planEmergency, planCar, suggestFormula, planGoal, defaultInputs, GOAL_QUESTIONS, summarizePlan,
} from '../js/goals.js';
import { DEFAULT_CATEGORIES, GOAL_TYPES } from '../js/data/presets.js';

let passed = 0;
const test = (name, fn) => { try { fn(); passed++; console.log('  ✓', name); } catch (e) { console.error('  ✗', name); throw e; } };
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} ${a} ≉ ${b} (±${tol})`);

console.log('goals.js');

test('giả định mặc định đúng như đã công bố', () => {
  assert.equal(ASSUMPTIONS.inflation, 4);
  assert.equal(ASSUMPTIONS.returnRate, 6);
  assert.equal(ASSUMPTIONS.emergencyMonths, 6);
  assert.equal(ASSUMPTIONS.withdrawalRate, 4);
  assert.equal(ASSUMPTIONS.lifeExpectancy, 85);
});

// Mô phỏng từng tháng — cách tính độc lập để đối chiếu công thức đóng
const simulate = (rate, n, pmt, pv) => { let b = pv; for (let k = 0; k < n; k++) b = b * (1 + rate) + pmt; return b; };

test('FV khớp mô phỏng từng tháng và giá trị tính tay (1,005^120 ≈ 1,8193967)', () => {
  near(fv(0.005, 120, 1e6, 1e7), simulate(0.005, 120, 1e6, 1e7), 1e-3);
  near(fv(0.005, 120, 1e6, 1e7), 182073314.15, 1);
  assert.equal(fv(0, 10, 100, 50), 1050);
});

test('PMT: góp đều đủ để đạt mục tiêu (kiểm bằng mô phỏng)', () => {
  const p0 = pmtToReach(0.005, 120, 1e9, 0);
  near(p0, 1e9 * 0.005 / (Math.pow(1.005, 120) - 1), 1e-6);
  near(simulate(0.005, 120, p0, 0), 1e9, 1e-3);
  // góp PMT đó thì FV đúng bằng mục tiêu
  const p = pmtToReach(0.005, 120, 1e9, 5e7);
  near(fv(0.005, 120, p, 5e7), 1e9, 1);
  assert.equal(pmtToReach(0.005, 120, 1e6, 1e9), 0, 'đã đủ thì không cần góp');
});

test('trả góp vay 2 tỷ, 10%/năm, 20 năm ≈ 19,3 triệu/tháng', () => {
  const m = loanPayment(0.1 / 12, 240, 2e9);
  near(m, 19.3e6, 0.01e6);
  near(simulate(0.1 / 12, 240, -m, 2e9), 0, 1e-2, 'trả hết nợ sau 240 tháng');
});

test('lãi tháng tương đương 6%/năm', () => {
  near(Math.pow(1 + monthlyRate(6), 12), 1.06, 1e-12);
});

test('kế hoạch nghỉ hưu: 35 → 60 tuổi, cần 15tr/tháng, đã có 200tr', () => {
  const r = planRetirement({ currentAge: 35, retireAge: 60, monthlyNeedToday: 15e6, currentSavings: 2e8 });
  assert.equal(r.yearsToRetire, 25);
  const need = 15e6 * Math.pow(1.04, 25);                     // ≈ 39,98 triệu
  near(r.monthlyNeedAtRetire, need, 1);
  near(r.annualGap, need * 12, 2);
  near(r.livingCorpus, need * 12 * 25, 30);                   // ≈ 12 tỷ
  near(r.targetCorpus, need * 12 * 25 * 1.2, 40);             // + 20% quỹ dự phòng tuổi hưu
  near(r.futureValueOfSavings, 2e8 * Math.pow(1.06, 25), 1);
  // tự kiểm: góp monthlySaving trong 300 tháng + vốn ban đầu ⇒ đạt targetCorpus
  near(fv(monthlyRate(6), 300, r.monthlySaving, 2e8), r.targetCorpus, 400);
  assert.equal(r.emergencyFund, 90e6);
  const names = r.reserves.map((x) => x.key);
  for (const k of ['emergency', 'health', 'home', 'family', 'travel', 'insurance']) assert.ok(names.includes(k), k);
  r.reserves.forEach((x) => assert.ok(x.why && x.why.length > 10, 'mỗi quỹ có lý do'));
});

test('nghỉ hưu: lương hưu làm giảm khoản cần', () => {
  const a = planRetirement({ currentAge: 40, retireAge: 60, monthlyNeedToday: 20e6, currentSavings: 0 });
  const b = planRetirement({ currentAge: 40, retireAge: 60, monthlyNeedToday: 20e6, currentSavings: 0, pensionMonthly: 8e6 });
  assert.ok(b.targetCorpus < a.targetCorpus);
  near(b.annualGap, 12e6 * Math.pow(1.04, 20) * 12, 2);
});

test('nghỉ hưu: giả định người dùng chỉnh được', () => {
  const r = planRetirement({ currentAge: 40, retireAge: 60, monthlyNeedToday: 10e6, assumptions: { withdrawalRate: 5, inflation: 0 } });
  assert.equal(r.corpusMultiple, 20);
  near(r.livingCorpus, 10e6 * 12 * 20, 1);
});

test('mua nhà 3 tỷ sau 5 năm, trả trước 30%', () => {
  const r = planHouse({ price: 3e9, years: 5, downPaymentPct: 30, currentSavings: 3e8, monthlyIncome: 40e6 });
  const p = 3e9 * Math.pow(1.04, 5);
  near(r.priceAtPurchase, p, 1);
  near(r.downPayment, p * 0.3, 1);
  near(r.monthlyInstallment, loanPayment(0.1 / 12, 240, p * 0.7), 2);
  near(r.minIncomeForLoan, r.monthlyInstallment / 0.4, 2);
  near(fv(monthlyRate(6), 60, r.monthlySaving, 3e8), r.cashNeeded, 100);
  assert.equal(typeof r.affordable, 'boolean');
});

test('du học: lạm phát giáo dục 5% và dự phòng 15%', () => {
  const r = planStudyAbroad({ annualCost: 1e9, studyYears: 2, yearsUntilStart: 3, currentSavings: 0 });
  const total = 1e9 * (Math.pow(1.05, 3) + Math.pow(1.05, 4));
  near(r.totalCost, total, 2);
  near(r.targetCorpus, total * 1.15, 3);
  near(fv(monthlyRate(6), 36, r.monthlySaving, 0), r.targetCorpus, 50);
});

test('quỹ dự phòng & mua xe', () => {
  const e = planEmergency({ monthlyExpense: 10e6, months: 6, currentSavings: 12e6, buildMonths: 12 });
  assert.equal(e.targetCorpus, 60e6);
  assert.equal(e.monthlySaving, 4e6);
  const c = planCar({ price: 7e8, years: 2 });
  near(c.onRoadPrice, 7e8 * 1.14 + 20e6, 1);
  assert.equal(c.loanAmount, 0);
});

test('planGoal + câu hỏi: mọi mục tiêu chạy được với giá trị mặc định', () => {
  for (const g of GOAL_TYPES) {
    const r = planGoal(g.id, defaultInputs(g.id, { income: 20e6 }), { monthlyIncome: 20e6 });
    if (g.id === 'tu-do') { assert.equal(r, null); continue; }
    assert.ok(GOAL_QUESTIONS[g.id].length >= 2 && GOAL_QUESTIONS[g.id].length <= 5, g.id);
    assert.ok(Number.isFinite(r.targetCorpus) && r.targetCorpus > 0, g.id);
    assert.ok(Number.isFinite(r.monthlySaving) && r.monthlySaving >= 0, g.id);
    assert.ok(summarizePlan(r, { monthlyIncome: 20e6 }).notes.length > 0, g.id);
  }
});

test('suggestFormula: mỗi hạng mục chi đúng 1 lần, tổng 100%', () => {
  const chi = DEFAULT_CATEGORIES.filter((c) => c.kind === 'chi').map((c) => c.id).sort();
  const cases = [
    ['nghi-huu', { monthlyIncome: 30e6, monthlySaving: 4.5e6 }],
    ['nghi-huu', { monthlyIncome: 10e6, monthlySaving: 9e6 }],   // bị giới hạn 40%
    ['mua-nha', { monthlyIncome: 0, monthlySaving: 0 }],
    ['du-hoc', { monthlyIncome: 50e6, monthlySaving: 1e6 }],      // bị nâng lên 10%
    ['quy-du-phong', {}], ['mua-xe', {}], ['tu-do', {}], ['la-hoac', {}],
  ];
  for (const [g, opt] of cases) {
    const f = suggestFormula(g, opt);
    const ids = f.buckets.flatMap((b) => b.categoryIds).sort();
    assert.deepEqual(ids, chi, `${g}: phủ đủ hạng mục`);
    assert.equal(new Set(ids).size, ids.length, `${g}: không trùng`);
    assert.equal(f.buckets.reduce((s, b) => s + b.value, 0), 100, `${g}: tổng 100`);
    f.buckets.forEach((b) => { assert.equal(b.mode, 'percent'); assert.ok(b.value >= 0); });
    assert.ok(new Set(f.buckets.map((b) => b.id)).size === f.buckets.length);
  }
  assert.equal(suggestFormula('nghi-huu', { monthlyIncome: 30e6, monthlySaving: 4.5e6 }).buckets[0].value, 15);
  assert.equal(suggestFormula('nghi-huu', { monthlyIncome: 10e6, monthlySaving: 9e6 }).buckets[0].value, 40);
  assert.equal(suggestFormula('du-hoc', { monthlyIncome: 50e6, monthlySaving: 1e6 }).buckets[0].value, 10);
});

test('suggestFormula: hạng mục tự thêm rơi vào Thiết yếu', () => {
  const cats = [...DEFAULT_CATEGORIES, { id: 'thu-cung', name: 'Thú cưng', icon: '🐶', kind: 'chi', keywords: [] }];
  const f = suggestFormula('tu-do', { categories: cats });
  assert.ok(f.buckets.find((b) => b.id === 'nec').categoryIds.includes('thu-cung'));
});

console.log(`\n${passed} bài kiểm tra đạt.`);
