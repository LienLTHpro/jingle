// Chạy: node tests/goals.test.mjs
import assert from 'node:assert/strict';
import {
  ASSUMPTIONS, fv, pmtToReach, loanPayment, monthlyRate, planRetirement, planHouse, planStudyAbroad,
  planEmergency, planCar, suggestFormula, planGoal, defaultInputs, GOAL_QUESTIONS, summarizePlan,
  monthsToReach, suggestBudgets, RISK_RETURN, HABIT_PRICES_DEFAULT,
  onRoadFees, emergencyChips, questionChips, adjustInputs, carAreaOf, estExpense,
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

// Đổi có chủ đích theo H6 (NT-15): đích gom trước ngày đi = năm 1 + dự phòng 15% (không còn gom đủ mọi năm).
test('du học: lạm phát giáo dục 5%, đích = năm 1 + dự phòng 15%', () => {
  const r = planStudyAbroad({ annualCost: 1e9, studyYears: 2, yearsUntilStart: 3, currentSavings: 0 });
  const y1 = 1e9 * Math.pow(1.05, 3), y2 = 1e9 * Math.pow(1.05, 4);
  near(r.totalCost, y1 + y2, 2);
  near(r.targetCorpus, y1 * 1.15, 3);
  assert.equal(r.upfront, r.targetCorpus);
  near(r.laterYearsMonthly, y2 / 12, 1);
  near(fv(monthlyRate(6), 36, r.monthlySaving, 0), r.targetCorpus, 50);
});

test('NT-15: du học 1,5 tỷ/năm, 4 năm, đi sau 1 năm, đã có 300tr → theo giai đoạn, < 150tr/tháng', () => {
  const now = new Date(2026, 11, 26);
  const r = planStudyAbroad({ annualCost: 1.5e9, studyYears: 4, yearsUntilStart: 1, currentSavings: 300e6, now });
  assert.equal(r.phases.length, 4);
  assert.deepEqual(r.phases.map((p) => p.year), [1, 2, 3, 4]);
  assert.equal(r.phases[0].date, '2027-12-01');
  assert.equal(r.phases[3].date, '2030-12-01');
  r.phases.forEach((p) => assert.match(p.date, /^\d{4}-\d{2}-01$/));
  near(r.phases[0].amount, 1.575e9, 1);
  near(r.targetCorpus, 1.575e9 * 1.15, 2);
  assert.ok(r.monthlySaving < 150e6, `monthlySaving ${r.monthlySaving}`);
  assert.ok(r.monthlySaving > 50e6);
  near(r.laterYearsMonthly, r.phases[1].amount / 12, 1);
  near(fv(monthlyRate(6), 12, r.monthlySaving, 300e6), r.targetCorpus, 50);
  near(r.totalCost, r.phases.reduce((s, p) => s + p.amount, 0), 4);
  // tóm tắt nói rõ năm 2 trở đi đóng dần, cảnh báo khi > 50% thu nhập
  const s = summarizePlan(r, { monthlyIncome: 45e6, fmt: (n) => String(n) });
  assert.ok(s.notes.some((n) => /Năm 2 trở đi đóng dần/.test(n)));
  assert.equal(s.overHalf, true);
  assert.equal(s.laterMonthly, r.laterYearsMonthly);
  assert.equal(summarizePlan(r, { monthlyIncome: 400e6 }).overHalf, false);
  // học 1 năm: không có phần đóng dần
  const one = planStudyAbroad({ annualCost: 1e9, studyYears: 1, yearsUntilStart: 2 });
  assert.equal(one.phases.length, 1); assert.equal(one.laterYearsMonthly, 0);
});

test('quỹ dự phòng & mua xe', () => {
  const e = planEmergency({ monthlyExpense: 10e6, months: 6, currentSavings: 12e6, buildMonths: 12 });
  assert.equal(e.targetCorpus, 60e6);
  assert.equal(e.monthlySaving, 4e6);
  const c = planCar({ price: 7e8, years: 2 });
  near(c.onRoadPrice, 7e8 * 1.14 + 20e6, 1);
  assert.equal(c.loanAmount, 0);
});

test('NT-30: xe máy 75tr ở TP.HCM — trước bạ 5%, biển số, lăn bánh < 10tr', () => {
  const r = planCar({ vehicle: 'xe-may', price: 75e6, area: 'tp-hcm' });
  assert.equal(r.vehicle, 'xe-may'); assert.equal(r.taxPct, 5);
  assert.ok(r.onRoadFees < 10e6, `phí ${r.onRoadFees}`);
  near(r.onRoadFees, 75e6 * 0.05 + 4e6 + 1e5, 1);
  assert.ok(r.reserves[0].basis.includes('5%'));
  assert.ok(r.runningMonthly < 1e6, 'nuôi xe máy dưới 1tr/tháng');
});

test('NT-30: xe máy ở tỉnh khác trước bạ 2%, biển số trong khoảng 2–4tr', () => {
  const f = onRoadFees({ vehicle: 'xe-may', price: 50e6, area: 'khac' });
  assert.equal(f.taxPct, 2); assert.ok(f.plate >= 2e6 && f.plate <= 4e6);
  const hn = onRoadFees({ vehicle: 'xe-may', price: 50e6, area: 'ha-noi' });
  assert.equal(hn.taxPct, 5); assert.ok(hn.plate >= 2e6 && hn.plate <= 4e6);
});

test('NT-30: ô tô Hà Nội 12%, nơi khác 10%; khu vực hồ sơ quy đổi đúng', () => {
  const hn = planCar({ vehicle: 'o-to', price: 7e8, area: 'ha-noi' });
  assert.equal(hn.taxPct, 12); near(hn.onRoadPrice, 7e8 * 1.14 + 20e6, 1);
  const hcm = planCar({ vehicle: 'o-to', price: 7e8, area: 'tp-hcm' });
  assert.equal(hcm.taxPct, 10); near(hcm.onRoadFees, 7e8 * 0.12 + 20e6, 1);
  const tinh = planCar({ vehicle: 'o-to', price: 7e8, area: 'nong-thon' });
  assert.equal(tinh.taxPct, 10); assert.ok(tinh.onRoadFees < hcm.onRoadFees);
  assert.equal(carAreaOf('do-thi-khac'), 'khac'); assert.equal(carAreaOf('tp-hcm'), 'tp-hcm'); assert.equal(carAreaOf(null), null);
});

test('NT-30: câu hỏi mua xe — hỏi xe máy hay ô tô trước, chip giá theo loại xe, nơi đăng ký lấy từ hồ sơ', () => {
  const qs = GOAL_QUESTIONS['mua-xe'];
  assert.equal(qs[0].key, 'vehicle'); assert.equal(qs[0].type, 'choice');
  const d = defaultInputs('mua-xe', { income: 20e6, area: 'tp-hcm' });
  assert.equal(d.vehicle, 'xe-may'); assert.equal(d.area, 'tp-hcm'); assert.ok(d.price <= 100e6);
  const price = qs.find((q) => q.key === 'price');
  assert.deepEqual(questionChips(price, { inputs: { vehicle: 'xe-may' } }), [30e6, 50e6, 75e6, 100e6]);
  assert.ok(questionChips(price, { inputs: { vehicle: 'o-to' } }).every((v) => v >= 5e8));
  assert.equal(defaultInputs('mua-xe', {}).area, 'ha-noi');
  const r = planGoal('mua-xe', d, { monthlyIncome: 20e6 });
  assert.equal(r.vehicle, 'xe-may'); assert.ok(r.onRoadFees < 10e6);
});

test('NT-30: chip quỹ dự phòng = {3,6,9,12} × 70% thu nhập, làm tròn triệu', () => {
  assert.equal(estExpense(12e6), 8e6);   // 8,4tr → 8tr
  assert.deepEqual(emergencyChips(12e6), [{ months: 3, amount: 25e6 }, { months: 6, amount: 50e6 }, { months: 9, amount: 76e6 }, { months: 12, amount: 101e6 }].map((x) => ({ ...x, amount: Math.round(8e6 * x.months / 1e6) * 1e6 })));
  const ch = emergencyChips(7e6); // lương hưu 7tr
  ch.forEach((c) => assert.equal(c.amount % 1e6, 0));
  assert.equal(ch[1].amount, Math.round(5e6 * 6 / 1e6) * 1e6);
  // chip chi tiêu/tháng không vượt thu nhập
  const q = GOAL_QUESTIONS['quy-du-phong'].find((x) => x.key === 'monthlyExpense');
  questionChips(q, { income: 7e6 }).forEach((v) => assert.ok(v <= 7e6, `chip ${v} > thu nhập`));
  assert.equal(defaultInputs('quy-du-phong', { income: 7e6 }).monthlyExpense, 5e6);
  const m = GOAL_QUESTIONS['quy-du-phong'].find((x) => x.key === 'months');
  assert.match(m.chipLabel(6, { inputs: { monthlyExpense: 5e6 }, income: 7e6 }), /6 tháng · 30tr/);
});

test('NT-15: Lùi hạn 1 năm / Giảm mục tiêu làm giảm khoản cần mỗi tháng', () => {
  const inp = { annualCost: 1.5e9, studyYears: 4, yearsUntilStart: 1, currentSavings: 300e6 };
  const base = planGoal('du-hoc', inp).monthlySaving;
  const later = adjustInputs('du-hoc', inp, 'delay');
  assert.equal(later.yearsUntilStart, 2); assert.equal(inp.yearsUntilStart, 1, 'không sửa bản gốc');
  assert.ok(planGoal('du-hoc', later).monthlySaving < base);
  const less = adjustInputs('du-hoc', inp, 'reduce');
  assert.ok(less.annualCost < inp.annualCost && planGoal('du-hoc', less).monthlySaving < base);
  for (const t of ['mua-nha', 'mua-xe', 'nghi-huu', 'quy-du-phong']) {
    const d = defaultInputs(t, { income: 20e6 });
    const m0 = planGoal(t, d).monthlySaving;
    assert.ok(planGoal(t, adjustInputs(t, d, 'delay')).monthlySaving <= m0, `${t} delay`);
    assert.ok(planGoal(t, adjustInputs(t, d, 'reduce')).monthlySaving <= m0, `${t} reduce`);
  }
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

// ---------------- bản 2
test('monthsToReach: số tháng nhỏ nhất, khớp mô phỏng', () => {
  for (const [r, T, p, v] of [[0.005, 1e8, 1e6, 0], [monthlyRate(7), 6e8, 7.1e6, 2.04e8], [0, 1e7, 3e5, 1e6], [monthlyRate(5), 5e7, 2e6, 0]]) {
    const n = monthsToReach(r, T, p, v);
    assert.ok(simulate(r, n, p, v) >= T - 1e-6, 'đủ sau n tháng');
    assert.ok(n === 1 || simulate(r, n - 1, p, v) < T, 'n − 1 tháng chưa đủ');
  }
  assert.equal(monthsToReach(0, 1e7, 3e5, 1e6), 30);        // tính tay: 9tr / 300k = 30 tháng
  assert.equal(monthsToReach(0.005, 1e8, 1e6, 0), 82);       // 1,005^n ≥ 1,5 ⇒ n = 81,3 → 82
  assert.equal(monthsToReach(0.01, 100, 0, 200), 0, 'đã đủ');
  assert.equal(monthsToReach(0, 100, 0, 0), Infinity, 'không góp, không lãi');
  assert.equal(monthsToReach(0.005, 1e12, 1, 0), Infinity, 'quá 100 năm');
});

test('what-if: góp thêm thì đạt sớm hơn', () => {
  const i = monthlyRate(6);
  const n0 = monthsToReach(i, 1e8, 3e6, 2e7), n1 = monthsToReach(i, 1e8, 3.45e6, 2e7);
  assert.ok(n1 < n0 && n0 - n1 >= 1);
});

test('RISK_RETURN đúng hợp đồng', () => {
  assert.deepEqual({ ...RISK_RETURN }, { 'than-trong': 5, 'can-bang': 7, 'mao-hiem': 9 });
});

test('suggestBudgets: tính theo điểm giữa × 4,33 tuần × đơn giá giả định', () => {
  const me = { id: 'me', isSelf: true, relation: 'ban-than' };
  const r = suggestBudgets({ habits: { eatOutPerWeek: '3-5', coffeePerWeek: '0', transport: 'xe-may', eventsPerMonth: '1-2' }, members: [me] });
  const by = Object.fromEntries(r.map((b) => [b.refId, b]));
  assert.equal(by['an-uong'].amount, Math.round(4 * 4.33 * 60000 / 50000) * 50000);   // 1.039.200 → 1.050.000
  assert.equal(by['di-lai'].amount, 300000);
  assert.equal(by['hieu-hi'].amount, 750000);
  r.forEach((b) => { assert.equal(b.scope, 'category'); assert.ok(b.why.length > 5); assert.equal(b.amount % 50000, 0); });
  // 2 người lớn → ăn ngoài gấp đôi; con không tính người lớn
  const r2 = suggestBudgets({ habits: { eatOutPerWeek: '3-5' }, members: [me, { relation: 'vo-chong' }, { relation: 'con' }] });
  assert.equal(r2[0].amount, Math.round(4 * 4.33 * 60000 * 2 / 50000) * 50000);
  // chưa trả lời gì → không gợi ý
  assert.equal(suggestBudgets({ habits: {} }).length, 0);
  // có số thực tế thì dùng số thực tế
  const r3 = suggestBudgets({ habits: { eatOutPerWeek: '3-5' }, members: [me], actuals: { 'an-uong': 2.2e6 } });
  assert.equal(r3[0].amount, 2.2e6); assert.match(r3[0].why, /thực tế/);
  // vượt 70% thu nhập thì thu nhỏ
  const r4 = suggestBudgets({ habits: { eatOutPerWeek: '10+', onlineShopping: 'ngay', transport: 'o-to' }, members: [me], monthlyIncome: 5e6 });
  assert.ok(r4.reduce((s, b) => s + b.amount, 0) <= 5e6 * 0.7 + 100000);
  assert.ok(HABIT_PRICES_DEFAULT.meal === 60000 && HABIT_PRICES_DEFAULT.eventGift === 500000);
});

console.log(`\n${passed} bài kiểm tra đạt.`);
