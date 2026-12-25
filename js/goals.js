// Bộ tính mục tiêu tài chính của Jingle — thuần logic, không đụng DOM, chạy được cả trong Node (test).
//
// QUY ƯỚC
// - Mọi số tiền là VND (số nguyên khi trả ra). Tỷ lệ % nhập dạng số phần trăm (4 = 4%/năm).
// - Lãi kép tích lũy: lợi suất năm r được quy ra lãi tháng tương đương i = (1 + r)^(1/12) − 1,
//   để 12 tháng gộp lại đúng bằng r/năm (không thổi phồng như cách chia r/12).
// - Khoản vay ngân hàng (nhà, xe) theo thông lệ ngân hàng Việt Nam: lãi tháng = lãi năm / 12, trả góp đều (niên kim).
// - Số tiền người dùng nhập là "giá hôm nay". Kết quả quy ra giá trị tương lai bằng lạm phát giả định.
// - Đây là GIẢ ĐỊNH THAM KHẢO để có con số định hướng, KHÔNG PHẢI TƯ VẤN TÀI CHÍNH.

import { DEFAULT_CATEGORIES, GOAL_TYPES } from './data/presets.js';
import * as PRESETS from './data/presets.js';

export const DISCLAIMER = 'Giả định tham khảo — không phải tư vấn tài chính.';

/** Giả định mặc định. Người dùng chỉnh được (lưu kèm settings.goal.assumptions). */
export const ASSUMPTIONS = Object.freeze({
  inflation: 4,          // lạm phát chung, %/năm
  eduInflation: 5,       // lạm phát học phí/chi phí du học, %/năm
  returnRate: 6,         // lợi suất danh nghĩa của danh mục tích lũy thận trọng (tiết kiệm + trái phiếu + quỹ), %/năm
  emergencyMonths: 6,    // quỹ dự phòng khẩn cấp = số tháng chi phí
  withdrawalRate: 4,     // tỷ lệ rút an toàn mỗi năm khi nghỉ hưu (quy tắc 4% ⇔ cần 25 lần chi tiêu năm)
  lifeExpectancy: 85,    // tuổi thọ dùng để lập kế hoạch
});

/** Nhãn hiển thị cho từng giả định (dùng ở màn "Giả định" có thể chỉnh). */
export const ASSUMPTION_FIELDS = [
  { key: 'inflation', label: 'Lạm phát', unit: '%/năm', min: 0, max: 15, step: 0.5, why: 'Giá cả tăng dần mỗi năm, tiền hôm nay sẽ mua được ít hơn.' },
  { key: 'eduInflation', label: 'Tăng học phí', unit: '%/năm', min: 0, max: 15, step: 0.5, why: 'Học phí thường tăng nhanh hơn lạm phát chung.' },
  { key: 'returnRate', label: 'Lợi suất tích lũy', unit: '%/năm', min: 0, max: 15, step: 0.5, why: 'Mức sinh lời thận trọng của tiền để dành (gửi tiết kiệm, trái phiếu, chứng chỉ quỹ).' },
  { key: 'emergencyMonths', label: 'Quỹ dự phòng', unit: 'tháng', min: 1, max: 24, step: 1, why: 'Đủ sống bấy nhiêu tháng nếu mất thu nhập.' },
  { key: 'withdrawalRate', label: 'Tỷ lệ rút an toàn', unit: '%/năm', min: 2, max: 8, step: 0.5, why: 'Mỗi năm rút bấy nhiêu % quỹ hưu để quỹ khó cạn. 4% ⇔ cần 25 lần chi tiêu năm.' },
  { key: 'lifeExpectancy', label: 'Tuổi thọ kế hoạch', unit: 'tuổi', min: 60, max: 110, step: 1, why: 'Lập kế hoạch đủ tiền tới tuổi này.' },
];

/** Tỷ lệ các quỹ dự phòng khi nghỉ hưu, tính trên quỹ sinh hoạt (livingCorpus). Ghi rõ để hiển thị. */
export const RETIRE_RESERVE_PCT = Object.freeze({ health: 10, home: 4, family: 3, travel: 3 });

// ---------------------------------------------------------------- tiện ích tài chính

const num = (v, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
const round = (v) => Math.round(num(v));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Gộp giả định người dùng với mặc định, ép kiểu số. */
export function withAssumptions(a = {}) {
  const out = { ...ASSUMPTIONS };
  for (const k of Object.keys(ASSUMPTIONS)) if (a && a[k] != null && Number.isFinite(Number(a[k]))) out[k] = Number(a[k]);
  return out;
}

/** Lãi tháng tương đương từ lãi năm (%). 6 → ≈ 0,4868%/tháng. */
export function monthlyRate(annualPct) { return Math.pow(1 + num(annualPct) / 100, 1 / 12) - 1; }

/** Giá trị tương lai sau `years` năm với tăng trưởng `pct`%/năm. */
export function grow(amount, pct, years) { return num(amount) * Math.pow(1 + num(pct) / 100, Math.max(0, num(years))); }

/**
 * FV — giá trị tương lai: vốn ban đầu pv + góp đều pmt cuối mỗi kỳ, lãi kỳ `rate`, `n` kỳ.
 * FV = pv·(1+i)^n + pmt·((1+i)^n − 1)/i
 */
export function fv(rate, n, pmt = 0, pv = 0) {
  if (n <= 0) return pv;
  if (!rate) return pv + pmt * n;
  const g = Math.pow(1 + rate, n);
  return pv * g + pmt * (g - 1) / rate;
}

/**
 * PMT — số tiền góp đều mỗi kỳ (cuối kỳ) để từ vốn `pv` đạt mục tiêu `target` sau `n` kỳ, lãi kỳ `rate`.
 * pmt = (target − pv·(1+i)^n) · i / ((1+i)^n − 1). Không âm: đã đủ thì trả 0.
 */
export function pmtToReach(rate, n, target, pv = 0) {
  if (n <= 0) return Math.max(0, target - pv);
  const g = rate ? Math.pow(1 + rate, n) : 1;
  const gap = target - pv * g;
  if (gap <= 0) return 0;
  return rate ? gap * rate / (g - 1) : gap / n;
}

/** Trả góp đều mỗi kỳ cho khoản vay `principal`, lãi kỳ `rate`, `n` kỳ (niên kim). */
export function loanPayment(rate, n, principal) {
  if (principal <= 0 || n <= 0) return 0;
  if (!rate) return principal / n;
  const g = Math.pow(1 + rate, n);
  return principal * rate * g / (g - 1);
}

/** Giá trị hiện tại của dòng tiền đều `pmt`/kỳ trong `n` kỳ (đầu kỳ — rút tiền đầu mỗi năm). */
export function pvAnnuityDue(rate, n, pmt) {
  if (n <= 0) return 0;
  if (!rate) return pmt * n;
  return pmt * (1 - Math.pow(1 + rate, -n)) / rate * (1 + rate);
}

// ---------------------------------------------------------------- NGHỈ HƯU

/**
 * Kế hoạch nghỉ hưu.
 * @param {object} p
 * @param {number} p.currentAge          tuổi hiện tại
 * @param {number} p.retireAge           tuổi muốn nghỉ
 * @param {number} p.monthlyNeedToday    chi tiêu/tháng mong muốn khi nghỉ hưu, tính theo GIÁ HÔM NAY
 * @param {number} p.currentSavings      đã tích lũy được cho hưu trí
 * @param {number} [p.pensionMonthly=0]  lương hưu dự kiến/tháng theo giá hôm nay (lương hưu VN được điều chỉnh theo giá)
 * @param {object} [p.assumptions]
 *
 * Cách tính:
 * 1. Chi tiêu lúc nghỉ = chi tiêu hôm nay × (1 + lạm phát)^số năm.
 * 2. Thiếu hụt mỗi năm = (chi tiêu − lương hưu) × 12, đều quy về thời điểm nghỉ.
 * 3. Quỹ sinh hoạt = thiếu hụt năm ÷ tỷ lệ rút an toàn (4% ⇒ ×25).
 * 4. Cộng các quỹ dự phòng tuổi hưu (y tế, nhà cửa, gia đình, du lịch) = % của quỹ sinh hoạt ⇒ targetCorpus.
 * 5. Khoản đã có lớn lên theo lợi suất; phần còn thiếu chia đều mỗi tháng (PMT).
 * Quỹ dự phòng khẩn cấp (6 tháng chi phí hiện tại) và bảo hiểm là việc cần làm NGAY, tính riêng, không cộng vào quỹ hưu.
 */
export function planRetirement({ currentAge, retireAge, monthlyNeedToday, currentSavings = 0, pensionMonthly = 0, monthlyExpenseToday, assumptions } = {}) {
  const A = withAssumptions(assumptions);
  const age = clamp(round(currentAge) || 30, 15, 100);
  const rAge = clamp(round(retireAge) || 60, age, 100);
  const years = rAge - age;
  const need = Math.max(0, num(monthlyNeedToday));
  const pension = Math.max(0, num(pensionMonthly));

  const monthlyNeedAtRetire = grow(need, A.inflation, years);
  const pensionAtRetire = grow(pension, A.inflation, years);
  const annualGap = Math.max(0, (monthlyNeedAtRetire - pensionAtRetire) * 12);
  const multiple = A.withdrawalRate > 0 ? 100 / A.withdrawalRate : 25;
  const livingCorpus = annualGap * multiple;

  const retirementYears = Math.max(0, A.lifeExpectancy - rAge);
  // Tham khảo: nếu chỉ cần đủ tới tuổi thọ kế hoạch (tiêu dần cả vốn), với lợi suất thực = (1+r)/(1+π) − 1
  const realReturn = (1 + A.returnRate / 100) / (1 + A.inflation / 100) - 1;
  const corpusToLifeExpectancy = pvAnnuityDue(realReturn, retirementYears, annualGap);

  const P = RETIRE_RESERVE_PCT;
  const healthFund = livingCorpus * P.health / 100;
  const homeFund = livingCorpus * P.home / 100;
  const familyFund = livingCorpus * P.family / 100;
  const travelFund = livingCorpus * P.travel / 100;
  const targetCorpus = livingCorpus + healthFund + homeFund + familyFund + travelFund;

  const i = monthlyRate(A.returnRate);
  const n = years * 12;
  const savings = Math.max(0, num(currentSavings));
  const futureValueOfSavings = fv(i, n, 0, savings);
  const monthlySaving = pmtToReach(i, n, targetCorpus, savings);

  const expenseNow = Math.max(0, num(monthlyExpenseToday, need) || need);
  const emergencyFund = expenseNow * A.emergencyMonths;
  const insuranceCover = expenseNow * 12 * 10;

  const reserves = [
    { key: 'emergency', icon: '🛟', name: 'Quỹ dự phòng khẩn cấp', amount: round(emergencyFund), when: 'now',
      basis: `${A.emergencyMonths} tháng chi phí hiện tại`,
      why: 'Để ở nơi rút được ngay, giúp bạn không phải bán tài sản hay vay khi mất việc, ốm đau.' },
    { key: 'health', icon: '🩺', name: 'Quỹ y tế, sức khỏe khi về già', amount: round(healthFund), when: 'retire',
      basis: `${P.health}% quỹ sinh hoạt hưu trí`,
      why: 'Chi phí khám chữa bệnh tăng mạnh sau 60 tuổi và bảo hiểm y tế không chi trả hết.' },
    { key: 'home', icon: '🔧', name: 'Quỹ sửa nhà, thay đồ dùng lớn', amount: round(homeFund), when: 'retire',
      basis: `${P.home}% quỹ sinh hoạt hưu trí`,
      why: 'Mái nhà, điều hòa, tủ lạnh, xe… đều cần sửa hoặc thay trong 20–25 năm nghỉ hưu.' },
    { key: 'family', icon: '👨‍👩‍👧', name: 'Quỹ hỗ trợ gia đình, con cháu', amount: round(familyFund), when: 'retire',
      basis: `${P.family}% quỹ sinh hoạt hưu trí`,
      why: 'Để giúp con cháu, cưới hỏi, hiếu hỉ mà không động vào tiền sinh hoạt.' },
    { key: 'travel', icon: '✈️', name: 'Quỹ du lịch, hưởng thụ tuổi hưu', amount: round(travelFund), when: 'retire',
      basis: `${P.travel}% quỹ sinh hoạt hưu trí`,
      why: 'Những năm đầu nghỉ hưu là lúc còn khỏe để đi chơi, làm điều mình thích.' },
    { key: 'insurance', icon: '🛡️', name: 'Bảo hiểm nhân thọ, sức khỏe', amount: round(insuranceCover), when: 'now', kind: 'cover',
      basis: 'Số tiền bảo vệ ≈ 10 năm chi tiêu; phí nên dưới 10% thu nhập',
      why: 'Bảo vệ kế hoạch nếu có rủi ro lớn trước khi quỹ hưu kịp đủ.' },
  ];

  return {
    type: 'nghi-huu',
    yearsToRetire: years,
    retirementYears,
    monthlyNeedAtRetire: round(monthlyNeedAtRetire),
    pensionAtRetire: round(pensionAtRetire),
    annualGap: round(annualGap),
    corpusMultiple: multiple,
    livingCorpus: round(livingCorpus),
    corpusToLifeExpectancy: round(corpusToLifeExpectancy),
    targetCorpus: round(targetCorpus),
    futureValueOfSavings: round(futureValueOfSavings),
    monthlySaving: round(monthlySaving),
    emergencyFund: round(emergencyFund),
    reserves,
    assumptions: A,
    alreadyThere: years === 0,
  };
}

// ---------------------------------------------------------------- MUA NHÀ

/**
 * Kế hoạch mua nhà.
 * price: giá nhà HÔM NAY. Giá lúc mua = giá × (1 + tăng giá)^năm (mặc định tăng theo lạm phát; giá nhà Hà Nội thực tế có thể tăng nhanh hơn).
 * Cần có lúc mua = trả trước + chi phí thủ tục (~2,5%: lệ phí trước bạ 0,5%, phí bảo trì 2% với chung cư mới, công chứng)
 *                 + nội thất, sửa sang (~5%) + dự phòng 6 tháng trả góp.
 * Trả góp: vay phần còn lại, lãi `loanRate`%/năm (thả nổi sau ưu đãi — nên tính ở mức cao), `loanYears` năm.
 * Ngưỡng an toàn: trả góp ≤ 40% thu nhập hằng tháng.
 */
export function planHouse({ price, downPaymentPct = 30, years = 5, currentSavings = 0, loanRate = 10, loanYears = 20, monthlyIncome = 0, priceGrowth, assumptions } = {}) {
  const A = withAssumptions(assumptions);
  const y = clamp(num(years, 5), 0, 50);
  const g = priceGrowth == null ? A.inflation : num(priceGrowth);
  const dp = clamp(num(downPaymentPct, 30), 0, 100);
  const priceAtPurchase = grow(Math.max(0, num(price)), g, y);
  const downPayment = priceAtPurchase * dp / 100;
  const closingCosts = priceAtPurchase * 0.025;
  const furnishing = priceAtPurchase * 0.05;
  const loanAmount = Math.max(0, priceAtPurchase - downPayment);
  const monthlyInstallment = loanPayment(num(loanRate) / 100 / 12, clamp(round(loanYears), 0, 40) * 12, loanAmount);
  const installmentReserve = monthlyInstallment * 6;
  const cashNeeded = downPayment + closingCosts + furnishing + installmentReserve;
  const n = round(y * 12);
  const monthlySaving = pmtToReach(monthlyRate(A.returnRate), n, cashNeeded, Math.max(0, num(currentSavings)));
  const minIncome = monthlyInstallment / 0.4;
  const income = Math.max(0, num(monthlyIncome));
  const installmentRatio = income > 0 ? monthlyInstallment / income : null;

  return {
    type: 'mua-nha',
    years: y,
    priceAtPurchase: round(priceAtPurchase),
    downPayment: round(downPayment),
    loanAmount: round(loanAmount),
    monthlyInstallment: round(monthlyInstallment),
    cashNeeded: round(cashNeeded),
    targetCorpus: round(cashNeeded),
    monthlySaving: round(monthlySaving),
    maxInstallmentRatio: 0.4,
    minIncomeForLoan: round(minIncome),
    installmentRatio,
    affordable: installmentRatio == null ? null : installmentRatio <= 0.4,
    reserves: [
      { key: 'down', icon: '🏡', name: `Tiền trả trước ${dp}%`, amount: round(downPayment), why: 'Ngân hàng thường cho vay tối đa 70% giá trị nhà.' },
      { key: 'closing', icon: '📝', name: 'Thủ tục, phí sang tên', amount: round(closingCosts), basis: '≈ 2,5% giá nhà', why: 'Lệ phí trước bạ, phí bảo trì, công chứng phải trả ngay khi mua.' },
      { key: 'furnish', icon: '🛋️', name: 'Nội thất, sửa sang', amount: round(furnishing), basis: '≈ 5% giá nhà', why: 'Nhà mới gần như luôn cần thêm đồ đạc và sửa chút ít.' },
      { key: 'reserve', icon: '🛟', name: 'Dự phòng 6 tháng trả góp', amount: round(installmentReserve), why: 'Giữ nhịp trả nợ nếu thu nhập gián đoạn, tránh bị phạt hay mất nhà.' },
    ],
    assumptions: { ...A, priceGrowth: g, loanRate: num(loanRate), loanYears: round(loanYears) },
  };
}

// ---------------------------------------------------------------- DU HỌC

/**
 * Kế hoạch du học.
 * annualCost: học phí + sinh hoạt phí 1 năm theo GIÁ HÔM NAY (VND).
 * Năm học thứ k (k = 0..studyYears−1) tốn annualCost × (1 + lạm phát học phí)^(yearsUntilStart + k).
 * Dự phòng mặc định 15% (khoảng khuyên dùng 10–15%): visa, vé máy bay, bảo hiểm du học, biến động tỷ giá.
 * Thận trọng: coi như cần đủ toàn bộ trước ngày lên đường.
 */
export function planStudyAbroad({ annualCost, studyYears = 4, yearsUntilStart = 3, currentSavings = 0, bufferPct = 15, assumptions } = {}) {
  const A = withAssumptions(assumptions);
  const sy = clamp(round(studyYears) || 1, 1, 10);
  const yu = clamp(num(yearsUntilStart, 0), 0, 30);
  const cost = Math.max(0, num(annualCost));
  const perYear = [];
  for (let k = 0; k < sy; k++) perYear.push(round(grow(cost, A.eduInflation, yu + k)));
  const totalCost = perYear.reduce((s, v) => s + v, 0);
  const bp = clamp(num(bufferPct, 15), 0, 50);
  const buffer = totalCost * bp / 100;
  const target = totalCost + buffer;
  const monthlySaving = pmtToReach(monthlyRate(A.returnRate), round(yu * 12), target, Math.max(0, num(currentSavings)));
  return {
    type: 'du-hoc',
    yearsUntilStart: yu,
    perYear,
    totalCost: round(totalCost),
    buffer: round(buffer),
    bufferPct: bp,
    targetCorpus: round(target),
    monthlySaving: round(monthlySaving),
    reserves: [
      { key: 'tuition', icon: '🎓', name: `Học phí & sinh hoạt ${sy} năm`, amount: round(totalCost), basis: `tăng ${A.eduInflation}%/năm`, why: 'Đã tính học phí tăng mỗi năm tới lúc học.' },
      { key: 'buffer', icon: '🛟', name: `Dự phòng ${bp}%`, amount: round(buffer), why: 'Cho visa, vé máy bay, bảo hiểm du học và tỷ giá ngoại tệ tăng.' },
    ],
    assumptions: A,
  };
}

// ---------------------------------------------------------------- QUỸ DỰ PHÒNG

/** Quỹ dự phòng: `months` tháng chi phí. Để ở tài khoản tiết kiệm linh hoạt nên không tính lãi. */
export function planEmergency({ monthlyExpense, months = 6, currentSavings = 0, buildMonths = 12 } = {}) {
  const m = clamp(round(months) || 6, 1, 36);
  const target = Math.max(0, num(monthlyExpense)) * m;
  const gap = Math.max(0, target - Math.max(0, num(currentSavings)));
  const bm = clamp(round(buildMonths) || 12, 1, 120);
  return {
    type: 'quy-du-phong',
    months: m,
    targetCorpus: round(target),
    gap: round(gap),
    buildMonths: bm,
    monthlySaving: round(gap / bm),
    reserves: [
      { key: 'cash', icon: '💵', name: 'Phần để sẵn tiền mặt / tài khoản thanh toán', amount: round(target / m), basis: '≈ 1 tháng', why: 'Dùng ngay trong ngày đầu có việc gấp.' },
      { key: 'saving', icon: '🏦', name: 'Phần gửi tiết kiệm rút trước hạn được', amount: round(target - target / m), why: 'Vẫn có chút lãi mà rút được trong vài ngày.' },
    ],
  };
}

// ---------------------------------------------------------------- MUA XE

/**
 * Kế hoạch mua ô tô (tham khảo Hà Nội). Giá xe niêm yết coi như không tăng.
 * Lăn bánh = giá + lệ phí trước bạ 12% (Hà Nội) + biển số 20 triệu + ~2% (bảo hiểm năm đầu, đăng kiểm, phí đường bộ).
 * Nuôi xe ≈ 10% giá xe/năm (xăng, gửi xe, bảo dưỡng, bảo hiểm, phí đường bộ).
 * downPaymentPct = 100 nghĩa là trả thẳng, không vay.
 */
export function planCar({ price, years = 2, currentSavings = 0, downPaymentPct = 100, loanRate = 9, loanYears = 5, assumptions } = {}) {
  const A = withAssumptions(assumptions);
  const p = Math.max(0, num(price));
  const y = clamp(num(years, 2), 0, 30);
  const onRoadExtra = p * 0.12 + 20e6 + p * 0.02;
  const onRoad = p + onRoadExtra;
  const dp = clamp(num(downPaymentPct, 100), 0, 100);
  const loanAmount = p * (100 - dp) / 100;
  const cashNeeded = onRoad - loanAmount;
  const monthlyInstallment = loanPayment(num(loanRate) / 100 / 12, clamp(round(loanYears), 0, 10) * 12, loanAmount);
  const runningMonthly = p * 0.10 / 12;
  return {
    type: 'mua-xe',
    years: y,
    onRoadPrice: round(onRoad),
    cashNeeded: round(cashNeeded),
    targetCorpus: round(cashNeeded),
    loanAmount: round(loanAmount),
    monthlyInstallment: round(monthlyInstallment),
    runningMonthly: round(runningMonthly),
    monthlySaving: round(pmtToReach(monthlyRate(A.returnRate), round(y * 12), cashNeeded, Math.max(0, num(currentSavings)))),
    reserves: [
      { key: 'fees', icon: '📝', name: 'Thuế phí lăn bánh', amount: round(onRoadExtra), basis: 'trước bạ 12% + biển số + phí khác', why: 'Ở Hà Nội tiền lăn bánh cao hơn giá niêm yết khá nhiều.' },
      { key: 'running', icon: '⛽', name: 'Chi phí nuôi xe mỗi tháng', amount: round(runningMonthly), basis: '≈ 10% giá xe/năm', why: 'Xăng, gửi xe, bảo dưỡng, bảo hiểm — cần có trong ngân sách hằng tháng.' },
    ],
    assumptions: A,
  };
}

// ---------------------------------------------------------------- câu hỏi cho từng mục tiêu

/**
 * Câu hỏi cụ thể cho từng loại mục tiêu (dùng ở khởi tạo và trang Cài đặt).
 * type: 'money' (ô tiền) | 'number'. chips: gợi ý chọn nhanh. def(ctx): giá trị mặc định theo thu nhập.
 */
export const GOAL_QUESTIONS = {
  'nghi-huu': [
    { key: 'currentAge', label: 'Năm nay bạn bao nhiêu tuổi?', type: 'number', unit: 'tuổi', min: 18, max: 80, def: () => 35 },
    { key: 'retireAge', label: 'Bạn muốn nghỉ hưu năm bao nhiêu tuổi?', type: 'number', unit: 'tuổi', min: 40, max: 80, def: () => 60, chips: [50, 55, 60, 62] },
    { key: 'monthlyNeedToday', label: 'Khi nghỉ hưu, mỗi tháng bạn muốn tiêu bao nhiêu?', hint: 'Tính theo giá hôm nay, app tự cộng lạm phát.', type: 'money', def: ({ income }) => (income ? Math.round(income * 0.7 / 1e6) * 1e6 : 15e6), chips: [10e6, 15e6, 20e6, 30e6] },
    { key: 'currentSavings', label: 'Bạn đã để dành được bao nhiêu cho tuổi hưu?', type: 'money', def: () => 0 },
    { key: 'pensionMonthly', label: 'Lương hưu dự kiến mỗi tháng (nếu có)?', hint: 'Theo giá hôm nay. Chưa rõ thì để 0.', type: 'money', def: () => 0 },
  ],
  'mua-nha': [
    { key: 'price', label: 'Căn nhà bạn muốn mua giá khoảng bao nhiêu?', hint: 'Theo giá hôm nay.', type: 'money', def: () => 3e9, chips: [2e9, 3e9, 5e9, 8e9] },
    { key: 'years', label: 'Bao nhiêu năm nữa bạn muốn mua?', type: 'number', unit: 'năm', min: 0, max: 30, def: () => 5, chips: [2, 3, 5, 10] },
    { key: 'currentSavings', label: 'Bạn đã để dành được bao nhiêu cho việc này?', type: 'money', def: () => 0 },
    { key: 'downPaymentPct', label: 'Bạn muốn trả trước bao nhiêu %?', hint: 'Phần còn lại vay ngân hàng (giả định lãi 10%/năm, 20 năm).', type: 'number', unit: '%', min: 10, max: 100, def: () => 30, chips: [30, 50, 70, 100] },
  ],
  'du-hoc': [
    { key: 'annualCost', label: 'Học phí + sinh hoạt 1 năm khoảng bao nhiêu?', hint: 'Theo giá hôm nay, quy ra tiền Việt.', type: 'money', def: () => 1e9, chips: [5e8, 1e9, 1.5e9, 2e9] },
    { key: 'studyYears', label: 'Học trong mấy năm?', type: 'number', unit: 'năm', min: 1, max: 8, def: () => 4, chips: [1, 2, 4] },
    { key: 'yearsUntilStart', label: 'Bao nhiêu năm nữa thì lên đường?', type: 'number', unit: 'năm', min: 0, max: 25, def: () => 3, chips: [1, 2, 3, 5] },
    { key: 'currentSavings', label: 'Đã chuẩn bị được bao nhiêu rồi?', type: 'money', def: () => 0 },
  ],
  'quy-du-phong': [
    { key: 'monthlyExpense', label: 'Mỗi tháng bạn tiêu hết khoảng bao nhiêu?', type: 'money', def: ({ income }) => (income ? Math.round(income * 0.7 / 1e6) * 1e6 : 10e6), chips: [8e6, 10e6, 15e6, 20e6] },
    { key: 'months', label: 'Bạn muốn quỹ đủ sống mấy tháng?', type: 'number', unit: 'tháng', min: 1, max: 24, def: () => 6, chips: [3, 6, 9, 12] },
    { key: 'buildMonths', label: 'Muốn gom đủ trong bao lâu?', type: 'number', unit: 'tháng', min: 1, max: 60, def: () => 12, chips: [6, 12, 18, 24] },
    { key: 'currentSavings', label: 'Hiện đã có bao nhiêu?', type: 'money', def: () => 0 },
  ],
  'mua-xe': [
    { key: 'price', label: 'Chiếc xe bạn muốn giá niêm yết bao nhiêu?', type: 'money', def: () => 7e8, chips: [5e8, 7e8, 1e9, 1.5e9] },
    { key: 'years', label: 'Bao nhiêu năm nữa bạn muốn mua?', type: 'number', unit: 'năm', min: 0, max: 15, def: () => 2, chips: [1, 2, 3, 5] },
    { key: 'currentSavings', label: 'Đã để dành được bao nhiêu?', type: 'money', def: () => 0 },
  ],
  'tu-do': [],
};

/** Giá trị mặc định cho bộ câu hỏi của 1 mục tiêu. */
export function defaultInputs(type, { income = 0 } = {}) {
  const out = {};
  for (const q of GOAL_QUESTIONS[type] || []) out[q.key] = q.def({ income });
  return out;
}

/** Chạy đúng bộ tính theo loại mục tiêu. Trả về null với 'tu-do'. */
export function planGoal(type, inputs = {}, { assumptions, monthlyIncome = 0 } = {}) {
  switch (type) {
    case 'nghi-huu': return planRetirement({ ...inputs, assumptions });
    case 'mua-nha': return planHouse({ ...inputs, monthlyIncome, assumptions });
    case 'du-hoc': return planStudyAbroad({ ...inputs, assumptions });
    case 'quy-du-phong': return planEmergency({ ...inputs });
    case 'mua-xe': return planCar({ ...inputs, assumptions });
    default: return null;
  }
}

/**
 * Tóm tắt dễ hiểu để hiển thị: { headline, targetLabel, target, monthly, notes[] }.
 * fmt: hàm định dạng tiền (truyền từ format.js để file này không phụ thuộc Intl).
 */
export function summarizePlan(result, { monthlyIncome = 0, fmt = (n) => String(n) } = {}) {
  if (!result) return null;
  const notes = [];
  const monthly = result.monthlySaving || 0;
  let targetLabel = 'Bạn cần tích lũy khoảng';
  if (result.type === 'nghi-huu') {
    if (result.alreadyThere) notes.push('Bạn đã tới tuổi nghỉ hưu mong muốn — con số dưới là khoản cần có ngay.');
    else notes.push(`Sau ${result.yearsToRetire} năm, ${fmt(result.monthlyNeedAtRetire)}/tháng mới bằng sức mua bạn muốn hôm nay.`);
    if (result.pensionAtRetire) notes.push(`Lương hưu bù được ${fmt(result.pensionAtRetire)}/tháng.`);
    notes.push(`Quỹ sinh hoạt = ${result.corpusMultiple} lần khoản thiếu mỗi năm (quy tắc rút ${result.assumptions.withdrawalRate}%/năm), cộng các quỹ dự phòng tuổi hưu.`);
  } else if (result.type === 'mua-nha') {
    targetLabel = 'Lúc mua bạn cần có sẵn khoảng';
    notes.push(`Giá nhà lúc mua ước ${fmt(result.priceAtPurchase)}; vay ${fmt(result.loanAmount)}, trả góp khoảng ${fmt(result.monthlyInstallment)}/tháng.`);
    notes.push(`Nên giữ trả góp ≤ 40% thu nhập — tức thu nhập từ ${fmt(result.minIncomeForLoan)}/tháng.`);
    if (result.affordable === false) notes.push('Trả góp đang vượt 40% thu nhập hiện tại: cân nhắc trả trước nhiều hơn hoặc vay dài hơn.');
  } else if (result.type === 'du-hoc') {
    notes.push(`Đã tính học phí tăng ${result.assumptions.eduInflation}%/năm và dự phòng ${result.bufferPct}%.`);
  } else if (result.type === 'quy-du-phong') {
    targetLabel = 'Quỹ dự phòng nên có';
    notes.push(`Gom đủ trong ${result.buildMonths} tháng.`);
  } else if (result.type === 'mua-xe') {
    targetLabel = 'Bạn cần có sẵn khoảng';
    notes.push(`Giá lăn bánh ước ${fmt(result.onRoadPrice)}. Nuôi xe thêm khoảng ${fmt(result.runningMonthly)}/tháng.`);
  }
  if (monthlyIncome > 0 && monthly > monthlyIncome * 0.5) notes.push('Khoản để dành khá cao so với thu nhập — có thể lùi thời hạn hoặc giảm mục tiêu cho nhẹ nhàng hơn.');
  return { targetLabel, target: result.targetCorpus || 0, monthly, notes, savingPct: monthlyIncome > 0 ? monthly / monthlyIncome : null };
}

// ---------------------------------------------------------------- CÔNG THỨC GỢI Ý THEO MỤC TIÊU

const GOAL_BUCKET = {
  'nghi-huu': { name: 'Tích lũy hưu trí', icon: '🌅', def: 15 },
  'mua-nha': { name: 'Quỹ mua nhà', icon: '🏡', def: 25 },
  'du-hoc': { name: 'Quỹ du học', icon: '🎓', def: 20 },
  'quy-du-phong': { name: 'Quỹ dự phòng', icon: '🛟', def: 20 },
  'mua-xe': { name: 'Quỹ mua xe', icon: '🚗', def: 15 },
  'tu-do': { name: 'Tiết kiệm', icon: '🐷', def: 15 },
};

// Hạng mục chi → nhóm. Hạng mục người dùng tự thêm (không có ở đây) mặc định vào "Thiết yếu".
const CAT_GROUP = {
  'an-uong': 'nec', 'di-cho': 'nec', 'nha-cua': 'nec', 'hoa-don': 'nec', 'di-lai': 'nec', 'con-cai': 'nec',
  'bao-hiem': 'nec', 'suc-khoe': 'nec', 'tra-no': 'nec', 'khac-chi': 'nec',
  'tiet-kiem': 'goal', 'hoc-tap': 'grow', 'mua-sam': 'play', 'giai-tri': 'play', 'hieu-hi': 'give', 'tu-thien': 'give',
};
// Tỷ trọng phần còn lại sau khi trừ hũ mục tiêu (thiết yếu : phát triển bản thân : hưởng thụ : cho đi).
const REST_WEIGHTS = { nec: 55, grow: 10, play: 12, give: 8 };

/**
 * Gợi ý công thức chi tiêu theo mục tiêu.
 * Hũ mục tiêu = monthlySaving / monthlyIncome (giới hạn 10–40%); không có số liệu thì dùng mức mặc định theo mục tiêu.
 * Phần còn lại chia theo tỷ trọng thiết yếu 55 : phát triển 10 : hưởng thụ 12 : cho đi 8.
 * Mỗi hạng mục chi thuộc đúng 1 hũ; tổng = 100%.
 */
export function suggestFormula(goalType, { monthlyIncome = 0, monthlySaving = 0, categories } = {}) {
  const gb = GOAL_BUCKET[goalType] || GOAL_BUCKET['tu-do'];
  const goalName = (GOAL_TYPES.find((g) => g.id === goalType) || GOAL_TYPES.find((g) => g.id === 'tu-do')).name;
  const income = Math.max(0, num(monthlyIncome));
  const saving = Math.max(0, num(monthlySaving));
  const raw = income > 0 && saving > 0 ? Math.round(saving / income * 100) : gb.def;
  const goalPct = clamp(raw, 10, 40);
  const rest = 100 - goalPct;
  const wSum = Object.values(REST_WEIGHTS).reduce((s, v) => s + v, 0);
  const pct = {};
  for (const [k, w] of Object.entries(REST_WEIGHTS)) pct[k] = Math.round(rest * w / wSum);
  pct.nec += rest - (pct.nec + pct.grow + pct.play + pct.give); // dồn phần lẻ làm tròn vào thiết yếu

  const cats = (categories || DEFAULT_CATEGORIES).filter((c) => c.kind === 'chi');
  const ids = { nec: [], goal: [], grow: [], play: [], give: [] };
  for (const c of cats) ids[CAT_GROUP[c.id] || 'nec'].push(c.id);

  const capped = raw !== goalPct;
  return {
    name: `Công thức ${goalName.toLowerCase()}`,
    author: 'Jingle gợi ý',
    goalType: GOAL_BUCKET[goalType] ? goalType : 'tu-do',
    description: `Ưu tiên ${goalPct}% cho ${gb.name.toLowerCase()}${capped ? ` (đã giới hạn trong khoảng 10–40% cho dễ theo)` : ''}, phần còn lại chia cho thiết yếu, phát triển bản thân, hưởng thụ và cho đi.`,
    builtin: false,
    buckets: [
      { id: 'goal', name: gb.name, icon: gb.icon, color: 'b2', mode: 'percent', value: goalPct, categoryIds: ids.goal },
      { id: 'nec', name: 'Thiết yếu', icon: '🏠', color: 'b1', mode: 'percent', value: pct.nec, categoryIds: ids.nec },
      { id: 'grow', name: 'Phát triển bản thân', icon: '📚', color: 'b3', mode: 'percent', value: pct.grow, categoryIds: ids.grow },
      { id: 'play', name: 'Hưởng thụ', icon: '🎉', color: 'b5', mode: 'percent', value: pct.play, categoryIds: ids.play },
      { id: 'give', name: 'Cho đi', icon: '🤲', color: 'b6', mode: 'percent', value: pct.give, categoryIds: ids.give },
    ],
  };
}

// ---------------------------------------------------------------- BẢN 2: nhiều mục tiêu, khẩu vị rủi ro, gợi ý hạn mức

/** Lợi suất năm giả định theo khẩu vị rủi ro (%, giả định tham khảo). */
export const RISK_RETURN = Object.freeze({ 'than-trong': 5, 'can-bang': 7, 'mao-hiem': 9 });

/**
 * Số tháng nhỏ nhất để fv(rate, n, pmt, pv) ≥ target. Đã đủ → 0. Không bao giờ đạt (hoặc quá 100 năm) → Infinity.
 * rate là lãi tháng (dùng monthlyRate(%/năm) để quy đổi).
 */
export function monthsToReach(rate, target, pmt, pv = 0) {
  const r = num(rate), T = num(target), p = num(pmt), v = num(pv);
  if (v >= T) return 0;
  const MAX = 1200;
  let n;
  if (!r) {
    if (p <= 0) return Infinity;
    n = Math.ceil((T - v) / p - 1e-9);
  } else {
    const a = T * r + p, b = v * r + p;
    if (b <= 0 || a / b <= 0) return Infinity;
    n = Math.ceil(Math.log(a / b) / Math.log(1 + r) - 1e-9);
  }
  if (!Number.isFinite(n) || n > MAX) return Infinity;
  n = Math.max(1, n);
  while (n > 1 && fv(r, n - 1, p, v) >= T) n -= 1;
  while (n <= MAX && fv(r, n, p, v) < T) n += 1;
  return n > MAX ? Infinity : n;
}

/** Đơn giá giả định cho gợi ý hạn mức. Ưu tiên HABIT_PRICES trong presets.js (Gói A) nếu đã có. */
export const HABIT_PRICES_DEFAULT = Object.freeze({
  meal: 60000, coffee: 35000, motorbikeMonth: 300000, eventGift: 500000,
  onlineOrder: 250000, carMonth: 3000000, rideHailMonth: 1200000, publicMonth: 300000,
});
const WEEKS_PER_MONTH = 4.33;
const MID = {
  eatOutPerWeek: { 0: 0, '1-2': 1.5, '3-5': 4, '6-10': 8, '10+': 12 },
  coffeePerWeek: { 0: 0, '1-3': 2, '4-7': 5.5, '7+': 9 },
  onlinePerMonth: { hiem: 1, thang: 3, tuan: 10, ngay: 25 },
  eventsPerMonth: { 0: 0, '1-2': 1.5, '3+': 3.5 },
};
const ADULT_REL = new Set(['ban-than', 'vo-chong', 'bo-me', 'ong-ba', 'anh-chi-em']);
const round50k = (v) => Math.round(v / 50000) * 50000;
const vnd = (n) => new Intl.NumberFormat('vi-VN').format(Math.round(n)) + 'đ';

/**
 * Gợi ý hạn mức theo hạng mục từ câu trả lời thói quen (profile.habits).
 * Tần suất lấy điểm giữa khoảng × 4,33 tuần × đơn giá giả định. Có `actuals` ({ categoryId: trung bình tháng thực tế },
 * từ ≥ 30 ngày dữ liệu) thì dùng số thực tế thay cho giả định.
 * @returns {{scope:'category', refId:string, amount:number, why:string}[]}
 */
export function suggestBudgets({ habits = {}, members = [], monthlyIncome = 0, actuals = null, prices } = {}) {
  const P = { ...HABIT_PRICES_DEFAULT, ...(PRESETS.HABIT_PRICES || {}), ...(prices || {}) };
  const h = habits || {};
  const adults = Math.max(1, (members || []).filter((m) => m && !m.archived && ADULT_REL.has(m.relation || (m.isSelf ? 'ban-than' : ''))).length || 1);
  const out = [];
  const push = (refId, amount, why) => {
    const real = actuals && Number(actuals[refId]) > 0 ? Number(actuals[refId]) : null;
    const amt = round50k(real ?? amount);
    if (amt > 0) out.push({ scope: 'category', refId, amount: amt, why: real ? `Theo trung bình thực tế của bạn (${vnd(real)}/tháng)` : why });
  };
  const ppl = adults > 1 ? ` × ${adults} người lớn` : '';
  const meals = (MID.eatOutPerWeek[h.eatOutPerWeek] ?? 0) * WEEKS_PER_MONTH;
  const cups = (MID.coffeePerWeek[h.coffeePerWeek] ?? 0) * WEEKS_PER_MONTH;
  if (h.eatOutPerWeek != null || h.coffeePerWeek != null) {
    const parts = [];
    if (meals) parts.push(`~${Math.round(meals)} bữa ăn ngoài × ${vnd(P.meal)}${ppl}`);
    if (cups) parts.push(`~${Math.round(cups)} ly cà phê/trà sữa × ${vnd(P.coffee)}`);
    push('an-uong', meals * P.meal * adults + cups * P.coffee, parts.length ? `${parts.join(' + ')} mỗi tháng` : 'Ít ăn ngoài');
  }
  if (h.onlineShopping) {
    const n = MID.onlinePerMonth[h.onlineShopping] ?? 0;
    push('mua-sam', n * P.onlineOrder, `~${n} đơn online/tháng × ${vnd(P.onlineOrder)}`);
  }
  if (h.transport) {
    const t = h.transport;
    const [amt, label] = t === 'o-to' ? [P.carMonth, 'Xăng, gửi ô tô'] : t === 'xe-cong-nghe' ? [P.rideHailMonth * adults, `Xe công nghệ${ppl}`]
      : t === 'cong-cong' ? [P.publicMonth * adults, `Vé xe công cộng${ppl}`] : [P.motorbikeMonth * adults, `Xăng, gửi xe máy${ppl}`];
    push('di-lai', amt, `${label}, khoảng ${vnd(amt)}/tháng`);
  }
  if (h.eventsPerMonth != null) {
    const n = MID.eventsPerMonth[h.eventsPerMonth] ?? 0;
    push('hieu-hi', n * P.eventGift, `~${String(n).replace('.', ',')} đám/tháng × ${vnd(P.eventGift)}`);
  }
  const total = out.reduce((s, b) => s + b.amount, 0);
  if (monthlyIncome > 0 && total > monthlyIncome * 0.7) {
    const k = monthlyIncome * 0.7 / total;
    out.forEach((b) => { b.amount = round50k(b.amount * k); b.why += ' (đã thu nhỏ cho vừa thu nhập)'; });
  }
  return out;
}
