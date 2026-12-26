// Khởi tạo lần đầu — dạng trò chuyện, mỗi màn một câu hỏi, lưu dần từng bước.
// Cũng export phần giao diện mục tiêu (câu hỏi + kết quả) để trang Cài đặt dùng lại.
import { escapeHTML, money, moneyShort } from '../format.js';
import { icon } from '../ui.js';
import { GOAL_TYPES } from '../data/presets.js';
import { GOAL_QUESTIONS, defaultInputs, planGoal, summarizePlan, suggestFormula, suggestBudgets, DISCLAIMER, withAssumptions, RISK_RETURN, questionChips, adjustInputs } from '../goals.js';
import { bindMoneyInput, fmtMoneyInput, parseMoney, formulaBarHTML, formulaLegendHTML, openEditorOverlay } from './formulas.js';
import {
  data as pfData, COMMON_FIXED, ymd, sched, toSchedule, pickSchedule, mountSchedulePicker, defaultScheduleFor, templateOf, slugOf, isMultiTemplate,
  monthStripHTML, NAME_HINT, INCOME_KINDS, incomeKind, incomeAutoName, whoName,
  CERTAINTY, CERTAINTY_HINT, certaintyOf, defaultCertainty, isBonusKind, incomeSummaryLocal, incomeCardHTML, kindScheduleDefault, scheduleForMonth,
  savingsIncomeOf, savingsInterestLocal, maturityLocal, fmtDMY, TERM_CHIPS, MONTHS_VN,
} from './pf-kit.js';
import { HABIT_QS, openIncomeForm, openAssetForm, kindGridHTML } from './profile.js';
import { aliasSuggest } from './members.js';
import { openCategoryEditor, openCategoriesManager } from './category-editor.js';
import * as voice from '../voice.js';
import { BRAND } from '../brand.js';

const esc = escapeHTML;

// ---------------------------------------------------------------- câu chữ màn hoàn tất (2.3, phương án C chủ sản phẩm đã chốt)
// {name}: tên gọi (trống thì "bạn"), {app}: BRAND.name, {flex}: tiền chi linh hoạt/tháng
// = thu nhập tháng − khoản cố định quy ra tháng − để dành cho mục tiêu (xem flexMonthly()).
export const DONE_COPY = {
  title: 'Chào mừng {name} đến với {app}!',
  sub: 'Tháng này nhà mình có khoảng {flex} để chi tiêu linh hoạt, sau khi đã để riêng tiền cố định. Cùng giữ nhịp nhé!',
  subNoIncome: 'Nhập thu nhập để {app} tính giúp mỗi tháng còn bao nhiêu để tiêu nhé.',
  primary: 'Vào trang chủ',
  secondary: 'Ghi khoản đầu tiên bằng giọng nói',
  example: 'Ví dụ: “ăn phở 45k”, “đi chợ 320k”',
};
/** Điền {name}/{app}/{flex} vào câu (giá trị đã là chuỗi thuần, chưa escape). */
export const fillCopy = (tpl, vars = {}) => tpl.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
/** Tiền chi linh hoạt mỗi tháng sau khi để riêng tiền cố định và tiền để dành mục tiêu (không âm). null khi chưa có thu nhập. */
export function flexMonthly({ income, fixedMonthly = 0, goalMonthly = 0 } = {}) {
  const inc = Number(income) || 0;
  if (inc <= 0) return null;
  return Math.max(0, Math.round(inc - (Number(fixedMonthly) || 0) - (Number(goalMonthly) || 0)));
}
/** Tiêu đề + dòng phụ màn hoàn tất theo phương án C. */
export function doneCopy({ name, appName, income, fixedMonthly, goalMonthly } = {}) {
  const nm = String(name || '').trim() || 'bạn';
  const flex = flexMonthly({ income, fixedMonthly, goalMonthly });
  return {
    title: fillCopy(DONE_COPY.title, { name: nm, app: appName }),
    // Dùng đúng số như dòng "Còn lại cho chi linh hoạt" ở thẻ tổng hợp (không làm tròn để hai chỗ khớp nhau)
    sub: flex == null ? fillCopy(DONE_COPY.subNoIncome, { app: appName }) : fillCopy(DONE_COPY.sub, { flex: money(flex) }),
    flex,
  };
}
// Câu nhận xét ở thẻ tổng hợp khoản cố định (theo % thu nhập)
const FIXED_NOTE = {
  noIncome: 'Nhập thu nhập ở bước trước để Kipi so sánh giúp.',
  light: 'Vừa phải: còn nhiều chỗ cho chi tiêu linh hoạt và để dành.',
  mid: 'Khá ổn, nhưng khoản cố định đã gần một nửa thu nhập. Chi linh hoạt nên dè dặt hơn.',
  heavy: 'Hơi nặng: hơn một nửa thu nhập là khoản cố định. Xem có khoản nào giảm được không nhé.',
};
const FIXED_ICONS = ['📌', '🏠', '💡', '🚰', '🌐', '📱', '🎒', '🛡️', '💳', '🅿️', '🧹', '🧒', '👵', '🏋️', '🎵', '📺', '☁️', '🚗', '⛽', '🐶', '🕯️', '📚', '💊', '🎁'];
// Tải sẵn màn ghi nhận để nút mic ở màn "Xong" mở được ngay trong cùng lần chạm (NT-35)
let capMod = null;
import('./capture.js').then((m) => { capMod = m; }).catch(() => {});
const goalOf = (id) => GOAL_TYPES.find((g) => g.id === id) || null;

// ================================================================ UI mục tiêu dùng chung

/** Các ô câu hỏi của 1 mục tiêu. ctx: { income } để tính chip gợi ý theo thu nhập. */
export function goalFieldsHTML(type, inputs = {}, ctx = {}) {
  const cx = { income: Number(ctx.income) || 0, inputs };
  return (GOAL_QUESTIONS[type] || []).map((q) => {
    const v = inputs[q.key] ?? '';
    if (q.type === 'choice') {
      return `<div class="ob-q" data-q="${q.key}">
        <p class="ob-q__label" id="gq-${q.key}">${esc(q.label)}</p>
        <div class="chips ob-q__chips" role="group" aria-labelledby="gq-${q.key}">${(q.options || []).map((o) => `<button type="button" class="chip" data-goal-choice="${q.key}" data-v="${esc(o.id)}" aria-pressed="${String(v) === o.id}">${o.icon ? `${o.icon} ` : ''}${esc(o.name)}</button>`).join('')}</div>
        ${q.hint ? `<p class="hint">${esc(q.hint)}</p>` : ''}
      </div>`;
    }
    const isMoney = q.type === 'money';
    const chips = questionChips(q, cx);
    const lab = (c) => (q.chipLabel ? q.chipLabel(c, cx) : isMoney ? moneyShort(c) : `${c} ${q.unit || ''}`);
    return `<div class="ob-q" data-q="${q.key}">
      <label class="ob-q__label" for="gq-${q.key}">${esc(q.label)}</label>
      <div class="ob-q__box">
        <input id="gq-${q.key}" class="input num ob-q__input" data-goal="${q.key}" data-type="${q.type}"
          ${isMoney ? 'inputmode="numeric"' : `inputmode="numeric" min="${q.min ?? 0}" max="${q.max ?? ''}"`}
          value="${isMoney ? fmtMoneyInput(Number(v) || 0) : esc(v)}" placeholder="${isMoney ? '0' : ''}" autocomplete="off">
        <span class="ob-q__unit">${isMoney ? 'đ' : esc(q.unit || '')}</span>
      </div>
      ${q.hint ? `<p class="hint">${esc(q.hint)}</p>` : ''}
      ${chips.length ? `<div class="chips ob-q__chips">${chips.map((c) => `<button type="button" class="chip" data-goal-chip="${q.key}" data-v="${c}" aria-pressed="${Number(v) === c}">${esc(lab(c))}</button>`).join('')}</div>` : ''}
    </div>`;
  }).join('');
}

/**
 * Gắn sự kiện cho các ô câu hỏi; cập nhật `inputs` tại chỗ rồi gọi onChange().
 * opts: { type, income } — có type thì vẽ lại khi câu trả lời làm đổi chip (VD: xe máy ↔ ô tô).
 */
export function bindGoalFields(container, inputs, onChange, opts = {}) {
  const host = container.matches?.('.ob-qs, .pf-goal-fields') ? container : container.querySelector('.ob-qs, .pf-goal-fields') || container;
  const type = opts.type;
  const qs = type ? GOAL_QUESTIONS[type] || [] : [];
  const relabel = () => {
    if (!type) return;
    const cx = { income: Number(opts.income) || 0, inputs };
    for (const q of qs) if (q.chipLabel) host.querySelectorAll(`[data-goal-chip="${q.key}"]`).forEach((c) => { c.textContent = q.chipLabel(Number(c.dataset.v), cx); });
  };
  const redraw = () => { host.innerHTML = goalFieldsHTML(type, inputs, opts); wire(); };
  function wire() {
    host.querySelectorAll('[data-goal]').forEach((inp) => {
      const k = inp.dataset.goal;
      const sync = () => host.querySelectorAll(`[data-goal-chip="${k}"]`).forEach((c) => c.setAttribute('aria-pressed', String(Number(c.dataset.v) === inputs[k])));
      if (inp.dataset.type === 'money') bindMoneyInput(inp, (n) => { inputs[k] = n; sync(); relabel(); onChange?.(); });
      else inp.addEventListener('input', () => { const n = parseFloat(String(inp.value).replace(',', '.')); inputs[k] = Number.isFinite(n) ? n : 0; sync(); relabel(); onChange?.(); });
    });
    host.querySelectorAll('[data-goal-chip]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const k = chip.dataset.goalChip; const v = Number(chip.dataset.v);
        inputs[k] = v;
        const inp = host.querySelector(`[data-goal="${k}"]`);
        inp.value = inp.dataset.type === 'money' ? fmtMoneyInput(v) : String(v);
        host.querySelectorAll(`[data-goal-chip="${k}"]`).forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
        relabel(); onChange?.();
      });
    });
    host.querySelectorAll('[data-goal-choice]').forEach((chip) => {
      chip.addEventListener('click', () => {
        const k = chip.dataset.goalChoice; const v = chip.dataset.v; const prev = inputs[k];
        inputs[k] = v;
        host.querySelectorAll(`[data-goal-choice="${k}"]`).forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
        // đổi loại xe: giá đang là mặc định của loại cũ thì đổi sang mặc định của loại mới, rồi vẽ lại chip giá
        if (k === 'vehicle' && type && prev !== v) {
          const pq = qs.find((q) => q.key === 'price');
          if (pq) {
            const oldDef = pq.def({ inputs: { ...inputs, vehicle: prev } });
            const looksOld = !inputs.price || inputs.price === oldDef || (v === 'xe-may' ? inputs.price > 300e6 : inputs.price < 150e6);
            if (looksOld) inputs.price = pq.def({ inputs });
          }
          redraw();
        }
        onChange?.();
      });
    });
  }
  wire();
}

/** Cảnh báo khi khoản cần để dành > 50% thu nhập, hiện ngay (không giấu), kèm 2 nút điều chỉnh. */
export function goalWarnHTML(type, result, income = 0) {
  if (!result) return '';
  const s = summarizePlan(result, { monthlyIncome: income, fmt: money });
  if (!s.overHalf) return '';
  const pct = Math.round(s.savingPct * 100);
  return `<div class="goal-warn" role="alert">
      <p class="goal-warn__msg"><b>Khoản này bằng khoảng ${pct}% thu nhập</b>, khá nặng. Lùi hạn hoặc giảm mục tiêu để nhẹ nhàng hơn nhé.</p>
      <div class="goal-warn__acts"><button type="button" class="btn btn--soft btn--sm" data-goal-adjust="delay">Lùi hạn 1 năm</button><button type="button" class="btn btn--soft btn--sm" data-goal-adjust="reduce">Giảm mục tiêu</button></div>
    </div>`;
}

/** Dòng phụ cho du học: năm 2 trở đi đóng dần. */
export function goalLaterHTML(result) {
  if (!result || result.type !== 'du-hoc' || !result.laterYearsMonthly) return '';
  return `<p class="goal-later">Năm 2 trở đi đóng dần: khoảng <b class="money">${esc(moneyShort(result.laterYearsMonthly))}</b>/tháng trong lúc học, không cần gom trước.</p>`;
}

/** Áp nút "Lùi hạn 1 năm" / "Giảm mục tiêu": trả bộ inputs mới hoặc null nếu không phải nút đó. */
export function goalAdjustFromClick(e, type, inputs) {
  const b = e.target.closest?.('[data-goal-adjust]');
  if (!b) return null;
  return adjustInputs(type, inputs, b.dataset.goalAdjust);
}

/** Kết quả tính mục tiêu, dễ hiểu. */
export function goalResultHTML(type, result, income = 0) {
  const g = goalOf(type);
  if (!result) {
    return `<div class="card ob-result ob-result--simple"><div class="ob-result__art">${g?.icon || '⚖️'}</div>
      <p>Không sao cả! Kipi sẽ giúp bạn tiêu cân đối mỗi tháng và để dành đều đặn. Khi có mục tiêu lớn, bạn đặt ở <b>Cài đặt</b> nhé.</p></div>`;
  }
  const s = summarizePlan(result, { monthlyIncome: income, fmt: money });
  const pct = s.savingPct != null ? Math.round(s.savingPct * 100) : null;
  const A = result.assumptions;
  return `<div class="card card--hero ob-result">
      <p class="ob-result__label">${esc(s.targetLabel)}</p>
      <p class="ob-result__big money">${esc(moneyShort(s.target))}</p>
      <p class="ob-result__exact money">${esc(money(s.target))}</p>
      <div class="ob-result__monthly">
        <span>Mỗi tháng để dành</span>
        <b class="money">${esc(money(s.monthly))}</b>
        ${pct != null ? `<em>≈ ${pct}% thu nhập</em>` : ''}
      </div>
      ${goalLaterHTML(result)}
    </div>
    ${goalWarnHTML(type, result, income)}
    <details class="collapse ob-how"><summary>Xem cách tính và các khoản</summary>${goalHowHTML(type, result, income)}</details>`;
}

/** Phần giải thích (ghi chú, các khoản, giả định) — để trong khối thu gọn. */
export function goalHowHTML(type, result, income = 0) {
  if (!result) return '';
  const s = summarizePlan(result, { monthlyIncome: income, fmt: money });
  const A = result.assumptions;
  return `<ul class="ob-notes">${s.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
    ${result.reserves?.length ? `<h3 class="section-title">${type === 'nghi-huu' ? 'Các quỹ dự phòng' : 'Gồm những khoản'}</h3>
    <div class="card card--flush"><ul class="list">${result.reserves.map((r) => `<li class="row ob-reserve">
      <span class="row__icon">${r.icon || '•'}</span>
      <div class="row__main"><div class="ob-reserve__name">${esc(r.name)}${r.when === 'now' ? ' <span class="badge badge--warn">Nên có ngay</span>' : ''}</div>
        <div class="ob-reserve__why">${esc(r.why)}${r.basis ? ` <span class="ob-reserve__basis">(${esc(r.basis)})</span>` : ''}</div></div>
      <b class="row__end money">${r.kind === 'cover' ? '<small>bảo vệ</small><br>' : ''}${esc(moneyShort(r.amount))}</b></li>`).join('')}</ul></div>` : ''}
    ${A ? `<p class="ob-assume">Giả định: lạm phát ${A.inflation}%/năm${type === 'du-hoc' ? `, học phí tăng ${A.eduInflation}%/năm` : ''}, lợi suất tích lũy ${A.returnRate}%/năm${type === 'nghi-huu' ? `, rút ${A.withdrawalRate}%/năm, tuổi thọ kế hoạch ${A.lifeExpectancy}` : ''}. ${esc(DISCLAIMER)}</p>` : `<p class="ob-assume">${esc(DISCLAIMER)}</p>`}`;
}

/** Ngày mục tiêu 'YYYY-MM' từ kết quả. */
function targetDateOf(type, inputs, now = new Date()) {
  const months = type === 'nghi-huu' ? ((Number(inputs.retireAge) || 60) - (Number(inputs.currentAge) || 30)) * 12
    : type === 'du-hoc' ? (Number(inputs.yearsUntilStart) || 0) * 12
      : type === 'quy-du-phong' ? Number(inputs.buildMonths) || 12
        : type === 'mua-nha' || type === 'mua-xe' ? (Number(inputs.years) || 0) * 12 : 0;
  if (!months) return null;
  const d = new Date(now.getFullYear(), now.getMonth() + Math.max(0, Math.round(months)), 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Gói mục tiêu để lưu vào settings.goal. */
export function buildGoal(type, inputs, assumptions, income) {
  const g = goalOf(type) || goalOf('tu-do');
  const A = withAssumptions(assumptions);
  const result = planGoal(type, inputs, { assumptions: A, monthlyIncome: income });
  return {
    type: g.id, title: g.name, icon: g.icon,
    inputs: { ...inputs }, assumptions: A,
    targetAmount: result?.targetCorpus || 0,
    monthlySaving: result?.monthlySaving || 0,
    monthlyNeed: inputs.monthlyNeedToday || inputs.monthlyExpense || null,
    targetDate: result ? targetDateOf(type, inputs) : null,
    result, updatedAt: new Date().toISOString(),
  };
}

/**
 * Mục tiêu v2 (Goal trong PRODUCT_V2 6.1) từ loại + câu trả lời. extra ghi đè (id, priority, linkedAccountIds…).
 * targetDate dạng 'YYYY-MM-01'. monthlyNeed = số cần để dành mỗi tháng.
 */
export function goalV2(type, inputs, assumptions, income, extra = {}) {
  const b = buildGoal(type, inputs || {}, assumptions, income);
  return {
    type: b.type, title: extra.title || b.title, icon: b.icon,
    targetAmount: b.targetAmount, targetDate: b.targetDate ? `${b.targetDate}-01` : null, monthlyNeed: b.monthlySaving || 0,
    startAmount: Number(inputs?.currentSavings) || 0, linkedAccountIds: [], linkedAssetIds: [],
    inputs: b.inputs, assumptions: b.assumptions, plan: b.result, status: 'active',
    ...extra,
  };
}

// ================================================================ màn khởi tạo

// Bản 2 (PRODUCT_V2 4.2): mỗi màn 1 câu hỏi, "Để sau" ở góc trên phải, lưu ngay sau mỗi bước.
const ALL_STEPS = ['welcome', 'name', 'household', 'income', 'accounts', 'fixed', 'habits', 'goal', 'goalQ', 'formula', 'done'];
const HOUSE = [
  { id: 'mot-minh', name: 'Một mình', icon: '🙋' }, { id: 'vo-chong', name: 'Vợ/chồng', icon: '💑' },
  { id: 'con', name: 'Con', icon: '🧒' }, { id: 'bo-me', name: 'Bố mẹ (kể cả không sống cùng)', icon: '👵' }, { id: 'khac', name: 'Khác', icon: '👥' },
];
const WALLETS = [
  { id: 'tien-mat', name: 'Tiền mặt', icon: '💵' }, { id: 'ngan-hang', name: 'Ngân hàng', icon: '🏦' },
  { id: 'vi-dien-tu', name: 'Ví điện tử', icon: '📱' }, { id: 'the-tin-dung', name: 'Thẻ tín dụng', icon: '💳' }, { id: 'tiet-kiem', name: 'Tiết kiệm', icon: '🐷' },
];
const PAYDAYS = [1, 5, 10, 15, 20, 25];
const BONUS_MONTHS = [12, 1, 2];
/** Chip loại thưởng ở thẻ mở (§3.1 bước 1), cuộn ngang. */
const BONUS_QUICK = [
  { id: 'luong-13', name: 'Lương 13 / Tết' }, { id: 'thuong-quy', name: 'Quý' }, { id: 'thuong-nua-nam', name: 'Nửa năm' },
  { id: 'thuong-kpi', name: 'KPI năm' }, { id: 'thuong-du-an', name: 'Dự án' }, { id: 'hoa-hong', name: 'Hoa hồng' },
];
const SALARY_N = [0.5, 1, 1.5, 2];
const BONUS_HINT_SHORT = 'Tháng có thưởng thường bị trừ thuế nhiều hơn nên thực nhận có thể thấp hơn. Nhập số về tài khoản, gần đúng là được.';
const n0 = (v) => Number(v) || 0;

export function render(root, ctx) {
  const { store, ui, navigate, params } = ctx;
  const D = pfData(store);
  const s0 = store.settings();
  const p0 = D.profile() || {};
  const mems0 = D.members();
  const accs0 = D.accounts({ includeArchived: true });
  const incs0 = D.incomes();
  const st = {
    name: s0.name || '',
    house: new Set([...(p0.livesAlone ? ['mot-minh'] : []), ...mems0.filter((m) => !m.isSelf).map((m) => (m.relation === 'ong-ba' ? 'bo-me' : ['vo-chong', 'con', 'bo-me'].includes(m.relation) ? m.relation : 'khac'))]),
    spouse: mems0.find((m) => m.relation === 'vo-chong') || null,
    parents: mems0.find((m) => m.relation === 'bo-me') || null,
    kids: mems0.filter((m) => m.relation === 'con').map((m) => ({ id: m.id, name: m.name, year: m.birthYear || '' })),
    income: 0, incomes: [], openInc: null, removedInc: new Set(), removedAsset: new Set(), incMore: false,
    wallets: new Map(accs0.filter((a) => !a.archived).map((a) => [WALLETS.some((w) => w.id === a.kind) ? a.kind : a.id, { id: a.id, bal: n0(a.openingBalance) }])),
    fixed: [], openFixed: null, openGroup: null, customMeta: {}, askedCount: new Set(),
    habits: { ...(p0.habits || {}) },
    goalType: null, goalInputs: null, goalId: null,
    split: 'budgets', presetId: null, budgetRows: null,
  };
  // dữ liệu mới tinh: chỉ chọn sẵn tiền mặt + ngân hàng
  const fresh = !accs0.some((a) => n0(a.openingBalance)) && !store.transactions({ includeTransfers: true }).length;
  if (fresh || !st.wallets.size) { st.wallets.clear(); WALLETS.slice(0, 2).forEach((w) => { const a = accs0.find((x) => x.kind === w.id); st.wallets.set(w.id, { id: a?.id || null, bal: 0 }); }); }
  // nguồn thu đã có (quay lại khởi tạo): nạp theo id (2.4 mục 6); chưa có thì mở sẵn "Lương của tôi"
  let rowSeq = 0;
  const newKey = (p = 'k') => `${p}${++rowSeq}`;
  const incRow = (x) => ({ key: newKey('i'), id: x.id || null, memberId: x.memberId || 'me', incomeKind: x.incomeKind || 'luong', name: x.name || '', amount: n0(x.amount),
    variable: !!x.variable, amountMin: x.amountMin ?? null, amountMax: x.amountMax ?? null, accountId: x.accountId || null, ...pickSchedule(x), type: 'thu', active: true,
    certainty: certaintyOf(x), certaintyTouched: !!x.id, basis: x.basis || 'fixed', salaryMonths: x.salaryMonths ?? null, inBase: x.inBase ?? null,
    dayAmounts: x.dayAmounts || null, ticker: x.ticker || null, fromAsset: !!(x.autoFromAsset && x.linkedAssetId), monthPicked: true,
    autoName: !x.name || x.name === incomeAutoName(x.incomeKind || 'luong', x.memberId || 'me', D, x.months), explicit: !!x.id });
  incs0.forEach((x) => st.incomes.push(incRow(x)));
  if (!st.incomes.length) st.incomes.push(incRow({ incomeKind: 'luong', memberId: 'me', amount: n0(s0.monthlyIncome), ...toSchedule('month', { day: 5 }) }));
  if (!incs0.length || st.incomes.length === 1) st.openInc = st.incomes[0].key;
  // st.income = THU NHẬP NỀN (INCOME_V2_CB_SPEC §2.5): cơ sở cho gợi ý hạn mức, mục tiêu, công thức, màn Xong
  st.income = (incs0.length ? D.incomeBase() : 0) || (incs0.length ? 0 : n0(s0.monthlyIncome));

  // khoản cố định đã tạo trước (quay lại khởi tạo): mỗi Recurring một dòng, nạp theo recId (3.3, AC-I9); khoản hằng tuần để nguyên ở màn Định kỳ
  st.removedRec = new Set();
  const baseName = (n) => String(n || '').replace(/\s+\d+$/, '');
  const isAutoName = (n, g) => n === g || (String(n || '').startsWith(`${g} `) && /^\d+$/.test(String(n).slice(g.length + 1)));
  D.recurrings().forEach((r) => {
    if (r.type === 'thu' || r.freq === 'week' || r.active === false) return;
    let tid = templateOf(r);
    if (!tid || !COMMON_FIXED.some((c) => c.id === tid)) {
      tid = tid && String(tid).startsWith('custom:') ? tid : `custom:${slugOf(baseName(r.name))}`;
      if (!st.customMeta[tid]) st.customMeta[tid] = { name: baseName(r.name) || 'Khoản', icon: r.icon || store.category(r.categoryId)?.icon || '📌', categoryId: r.categoryId || 'khac-chi' };
    }
    const gName = COMMON_FIXED.find((c) => c.id === tid)?.name || st.customMeta[tid].name;
    st.fixed.push({ key: newKey('f'), templateId: tid, recId: r.id, name: isAutoName(r.name, gName) ? '' : r.name, forWho: r.forWho ?? null, amount: n0(r.amount), ...pickSchedule(r),
      accountId: r.accountId || null, remindDaysBefore: r.remindDaysBefore ?? null, type: 'chi', active: true });
  });
  const g1 = D.goals({ status: 'active' })[0];
  if (g1) { st.goalType = g1.type; st.goalInputs = { ...(g1.inputs || {}) }; st.goalId = g1.id; }

  const steps = () => ALL_STEPS.filter((k) => !(k === 'goalQ' && (!st.goalType || st.goalType === 'tu-do' || !(GOAL_QUESTIONS[st.goalType] || []).length)));
  let idx = Math.max(0, steps().indexOf(params.step || 'welcome'));
  let dir = 'fwd';

  root.classList.add('ob-root');
  root.innerHTML = `<div class="ob">
    <div class="ob-top">
      <button class="icon-btn ob-back" data-back aria-label="Quay lại">${icon('back', 22)}</button>
      <div class="ob-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="Tiến độ khởi tạo"><span></span></div>
      <button class="ob-skip" data-later>Để sau</button>
    </div>
    <div class="ob-stage" aria-live="polite"></div>
    <div class="ob-foot"><div class="ob-foot__sum" data-foot-sum aria-live="polite" hidden></div><button class="btn btn--primary btn--block ob-next" data-next>Tiếp tục</button><div class="ob-foot__alt" data-alt></div></div>
  </div>`;
  const stage = root.querySelector('.ob-stage');
  const nextBtn = root.querySelector('[data-next]');
  const backBtn = root.querySelector('[data-back]');
  const laterBtn = root.querySelector('[data-later]');
  const altBox = root.querySelector('[data-alt]');
  const footSum = root.querySelector('[data-foot-sum]');
  const setFootSum = (html) => { footSum.innerHTML = html || ''; footSum.hidden = !html; };
  const bar = root.querySelector('.ob-progress');
  const head = (emoji, title, sub) => `<div class="ob-head"><div class="ob-emoji" aria-hidden="true">${emoji}</div><h1 class="ob-title">${title}</h1>${sub ? `<p class="ob-sub">${sub}</p>` : ''}</div>`;
  const chipsHTML = (name, opts, sel, multi = false) => `<div class="chips ob-chips" data-chips="${name}" ${multi ? 'data-multi' : ''}>${opts.map((o) => `<button type="button" class="chip" data-v="${esc(o.id)}" aria-pressed="${multi ? sel.has(o.id) : String(sel) === String(o.id)}">${o.icon ? `${o.icon} ` : ''}${esc(o.name)}</button>`).join('')}</div>`;
  const onChips = (el, name, fn) => el.querySelector(`[data-chips="${name}"]`)?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    const box = e.currentTarget;
    if (box.hasAttribute('data-multi')) b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'));
    else box.querySelectorAll('[data-v]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    fn(b.dataset.v, b.getAttribute('aria-pressed') === 'true', b);
  });
  const catsSub = () => `Không bắt buộc · ${store.categories('chi', { visible: true }).length} mục chi, thêm, ẩn, đổi tên tùy nhà mình`;
  const defAcc = () => store.settings().defaultAccountId || store.settings().defaultSourceId || D.accounts()[0]?.id || null;

  // ---------------- từng bước: { html, bind?, next?, label?, alt? }
  const S = {
    welcome: () => ({
      label: 'Bắt đầu',
      alt: '', // Nút xem dữ liệu mẫu đã bỏ theo yêu cầu chủ sản phẩm (26/12)
      html: `<div class="ob-welcome">
        <div class="brand-splash__logo ob-splash-logo"><img src="./icons/icon.svg" alt="" width="120" height="120"></div>
        <h1 class="brand-splash__title ob-splash-title">${esc(BRAND.name)}</h1>
        ${BRAND.slogan ? `<p class="brand-splash__tagline ob-splash-tag">${esc(BRAND.slogan)}</p>` : ''}
        <ul class="ob-perks">
          <li><span>🗣️</span>Nói là ghi, không cần gõ</li>
          <li><span>🔔</span>Nhắc trước hạn tiền nhà, học phí</li>
          <li><span>💡</span>Tổng kết tháng, gợi ý tiết kiệm</li>
        </ul>
        <p class="ob-private">${icon('lock', 14)} Dữ liệu chỉ lưu trên máy của bạn</p>
      </div>`,
    }),

    name: () => ({
      html: `${head('👋', 'Mình gọi bạn là gì nhỉ?', 'Để Kipi chào bạn mỗi ngày.')}
        <input class="input ob-big-input" data-name maxlength="30" placeholder="Tên hoặc biệt danh" value="${esc(st.name)}" autocomplete="nickname" enterkeyhint="next" aria-label="Tên gọi">`,
      bind: (el) => { const i = el.querySelector('[data-name]'); i.addEventListener('input', () => { st.name = i.value; }); },
      next: () => {
        st.name = st.name.trim(); store.saveSettings({ name: st.name });
        const me = D.members().find((m) => m.isSelf); if (me && st.name) D.saveMember({ ...me, name: st.name });
      },
      focus: '[data-name]',
    }),

    household: () => ({
      html: `${head('🏡', 'Gia đình bạn có những ai?', 'Chọn bao nhiêu cũng được, gồm cả bố mẹ bạn hay hỗ trợ dù không sống cùng. Kipi dùng để biết chi cho ai.')}
        ${chipsHTML('house', HOUSE, st.house, true)}
        <div class="ob-sub-block" data-spouse ${st.house.has('vo-chong') ? '' : 'hidden'}>
          <label class="field-label" for="ob-spouse">Gọi vợ/chồng là</label>
          <input id="ob-spouse" class="input" maxlength="30" placeholder="VD: Anh Tuấn, Bà xã" value="${esc(st.spouse?.name && st.spouse.name !== 'Vợ/chồng' ? st.spouse.name : '')}">
        </div>
        <div class="ob-sub-block" data-kids ${st.house.has('con') ? '' : 'hidden'}>
          <p class="field-label">Các con <span class="muted">(bỏ trống được)</span></p>
          <div class="ob-kids">${(st.kids.length ? st.kids : [{ name: '', year: '' }]).map((k, i) => kidRow(k, i)).join('')}</div>
          <button type="button" class="btn btn--ghost btn--sm" data-add-kid>${icon('plus', 16)} Thêm con</button>
        </div>`,
      bind: (el) => {
        onChips(el, 'house', (v, on) => {
          if (on) st.house.add(v); else st.house.delete(v);
          if (v === 'mot-minh' && on) { ['vo-chong', 'con', 'bo-me', 'khac'].forEach((k) => st.house.delete(k)); el.querySelectorAll('[data-chips="house"] [data-v]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === 'mot-minh'))); }
          if (v !== 'mot-minh' && on) { st.house.delete('mot-minh'); el.querySelector('[data-chips="house"] [data-v="mot-minh"]').setAttribute('aria-pressed', 'false'); }
          el.querySelector('[data-spouse]').hidden = !st.house.has('vo-chong');
          el.querySelector('[data-kids]').hidden = !st.house.has('con');
        });
        el.querySelector('[data-add-kid]').addEventListener('click', () => {
          readKids(el); st.kids.push({ name: '', year: '' });
          el.querySelector('.ob-kids').innerHTML = st.kids.map((k, i) => kidRow(k, i)).join('');
        });
      },
      next: (el) => { readKids(el); saveHousehold(el); },
    }),

    income: () => ({
      html: `${head('💼', 'Nhà mình có những khoản thu nào?', 'Số tiền về tài khoản, gần đúng là được.')}
        <div class="chips ob-chips ob-inc-sug" data-inc-chips role="group" aria-label="Nguồn thu gợi ý">${incChips()}</div>
        <div class="ob-fx" data-inc-list>${incList()}</div>`,
      bind: (el) => {
        el.querySelector('[data-inc-chips]').addEventListener('click', (e) => onIncChip(el, e));
        el.querySelector('[data-inc-list]').addEventListener('click', (e) => onIncClick(el, e));
        bindOpenInc(el);
        setFootSum(incFootText());
      },
      next: (el) => { if (st.openInc && !tryClose(el)) return false; st.openInc = null; saveIncomes(); return true; },
      focus: '[data-iamt]',
    }),

    accounts: () => ({
      html: `${head('👛', 'Tiền của bạn đang ở đâu?', 'Chọn các ví bạn dùng. Ví chọn đầu tiên là ví mặc định khi ghi.')}
        <div class="ob-tiles" data-wallets>${WALLETS.map((w) => walletTile(w)).join('')}</div>
        <div class="ob-bals" data-bals>${balList()}</div>`,
      bind: (el) => {
        el.querySelector('[data-wallets]').addEventListener('click', (e) => {
          const b = e.target.closest('[data-w]'); if (!b) return;
          const id = b.dataset.w;
          if (st.wallets.has(id)) st.wallets.delete(id); else st.wallets.set(id, { id: null, bal: 0 });
          el.querySelector('[data-wallets]').innerHTML = WALLETS.map((w) => walletTile(w)).join('');
          el.querySelector('[data-bals]').innerHTML = balList(); bindBal(el);
        });
        bindBal(el);
      },
      next: () => { saveWallets(); },
    }),

    fixed: () => ({
      html: `${head('🔁', 'Khoản cố định', 'Chọn khoản nhà mình có, kể cả khoản đóng theo kỳ, quý, năm. Nhiều hợp đồng cùng loại thì thêm từng cái để Kipi nhắc đúng ngày.')}
        <div class="chips ob-chips ob-fx-sug" data-fixed role="group" aria-label="Khoản gợi ý">${fixedChips()}</div>
        <div class="ob-fx" data-fixed-list>${fixedList()}</div>`,
      bind: (el) => {
        el.querySelector('[data-fixed]').addEventListener('click', (e) => {
          if (e.target.closest('[data-fx-add]')) { readOpenFixed(el); addCustomFixed(el); return; }
          if (e.target.closest('[data-fx-more]')) { st.fxMore = true; el.querySelector('[data-fixed]').innerHTML = fixedChips(); return; }
          const b = e.target.closest('[data-f]'); if (!b) return;
          readOpenFixed(el);
          const tid = b.dataset.f;
          const rows = rowsOf(tid);
          // chạm chip đã chọn: không bỏ chọn nữa mà mở nhóm (3.3, AC-I7)
          if (rows.length) { st.openGroup = tid; st.openFixed = rows.length === 1 ? rows[0].key : null; }
          else {
            const c = COMMON_FIXED.find((x) => x.id === tid);
            const row = { key: newKey('f'), templateId: tid, recId: null, name: '', forWho: null, amount: 0, ...defaultScheduleFor(c), accountId: null, remindDaysBefore: null, type: 'chi', active: true };
            st.fixed.push(row); st.openFixed = row.key; st.openGroup = tid;
          }
          redrawFixed(el, st.openFixed);
        });
        el.querySelector('[data-fixed-list]').addEventListener('click', (e) => onFixedClick(el, e));
        bindOpenFixed(el);
        setFootSum(fixedFootText());
      },
      next: (el) => { readOpenFixed(el); st.openFixed = null; saveFixed(); },
    }),

    habits: () => ({
      html: `${head('☕', 'Thói quen chi tiêu', 'Ba câu nhanh để Kipi gợi ý hạn mức hợp với nhà mình.')}
        ${HABIT_QS.slice(0, 3).map((q) => `<div class="ob-habit"><p class="ob-habit__q">${esc(q.q)}</p>${chipsHTML(q.key, q.opts.map(([id, name]) => ({ id, name })), st.habits[q.key] ?? '')}</div>`).join('')}
        <button type="button" class="ob-create ob-cats-link" data-custom-cats>
          <span class="ob-create__art" aria-hidden="true">🏷️</span>
          <span><b>Tùy chỉnh danh mục chi tiêu</b><small data-cats-sub>${catsSub()}</small></span>${icon('chevron', 18)}</button>`,
      bind: (el) => {
        HABIT_QS.slice(0, 3).forEach((q) => onChips(el, q.key, (v) => { st.habits[q.key] = v; }));
        el.querySelector('[data-custom-cats]').addEventListener('click', () => openCategoriesManager(ctx, {
          title: 'Danh mục chi tiêu', onChanged: () => { const x = el.querySelector('[data-cats-sub]'); if (x) x.textContent = catsSub(); },
        }));
      },
      next: () => { D.saveProfile({ habits: { ...(D.profile().habits || {}), ...st.habits } }); },
    }),

    goal: () => ({
      html: `${head('🎯', 'Mục tiêu quan trọng nhất?', 'Kipi tính giúp mỗi tháng cần để dành bao nhiêu. Thêm mục tiêu khác sau.')}
        <div class="ob-goals">${GOAL_TYPES.map((g) => `<button class="ob-goal" data-goal-type="${g.id}" aria-pressed="${st.goalType === g.id}">
          <span class="ob-goal__icon">${g.icon}</span><span class="ob-goal__name">${esc(g.name)}</span><span class="ob-goal__hint">${esc(g.hint)}</span></button>`).join('')}</div>`,
      bind: (el) => el.querySelector('.ob-goals').addEventListener('click', (e) => {
        const b = e.target.closest('[data-goal-type]'); if (!b) return;
        if (st.goalType !== b.dataset.goalType) { st.goalType = b.dataset.goalType; st.goalInputs = null; }
        el.querySelectorAll('[data-goal-type]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        updateProgress();
      }),
      next: () => { if (st.goalType && !st.goalInputs) st.goalInputs = defaultInputs(st.goalType, { income: st.income, area: D.profile()?.area }); },
    }),

    goalQ: () => {
      const g = goalOf(st.goalType);
      if (!st.goalInputs) st.goalInputs = defaultInputs(st.goalType, { income: st.income, area: D.profile()?.area });
      const gopt = { type: st.goalType, income: st.income };
      return {
        label: 'Lưu mục tiêu',
        html: `${head(g.icon, `Mục tiêu “${esc(g.name.toLowerCase())}”`, 'Số gần đúng là được, chỉnh lại sau trong Mục tiêu.')}
          <div class="ob-qs">${goalFieldsHTML(st.goalType, st.goalInputs, gopt)}</div>
          <div data-goal-res></div>`,
        bind: (el) => {
          const upd = () => { el.querySelector('[data-goal-res]').innerHTML = goalMini(); };
          bindGoalFields(el, st.goalInputs, upd, gopt); upd();
          el.querySelector('[data-goal-res]').addEventListener('click', (e) => {
            const next = goalAdjustFromClick(e, st.goalType, st.goalInputs); if (!next) return;
            Object.assign(st.goalInputs, next);
            el.querySelector('.ob-qs').innerHTML = goalFieldsHTML(st.goalType, st.goalInputs, gopt);
            bindGoalFields(el, st.goalInputs, upd, gopt); upd();
            ui.toast(e.target.closest('[data-goal-adjust]').dataset.goalAdjust === 'delay' ? 'Đã lùi hạn 1 năm' : 'Đã giảm mục tiêu khoảng 20%');
          });
        },
        next: () => saveGoal(),
      };
    },

    formula: () => {
      if (!st.budgetRows) st.budgetRows = suggestBudgets({ habits: { ...(D.profile().habits || {}), ...st.habits }, members: D.members(), monthlyIncome: st.income });
      const presets = store.formulas().filter((f) => f.builtin);
      if (!st.presetId) st.presetId = store.settings().activeFormulaId || presets[0]?.id;
      const opt = (id, ic, t, sub) => `<button class="ob-tile ob-tile--wide ob-split" data-split="${id}" aria-pressed="${st.split === id}"><span class="ob-tile__icon">${ic}</span><span class="ob-tile__name">${t}<small>${sub}</small></span><span class="ob-tile__check">${icon('check', 16)}</span></button>`;
      return {
        html: `${head('🧮', 'Bạn muốn chia tiền thế nào?', 'Đổi lúc nào cũng được trong Cài đặt.')}
          <div class="ob-tiles ob-tiles--col">
            ${opt('budgets', '✨', 'Để Kipi gợi ý hạn mức', 'Từ thói quen của bạn, xem và sửa ngay')}
            ${opt('custom', '✍️', 'Tự tạo công thức của tôi', 'Chia hũ theo cách của bạn')}
            ${opt('preset', '📚', 'Dùng công thức mẫu', '50/30/20, 6 hũ…')}
          </div>
          <div class="ob-sub-block" data-split-detail>${splitDetail(presets)}</div>`,
        bind: (el) => {
          el.addEventListener('click', (e) => {
            const o = e.target.closest('[data-split]');
            if (o) {
              readBudgetRows(el); st.split = o.dataset.split;
              el.querySelectorAll('[data-split]').forEach((x) => x.setAttribute('aria-pressed', String(x === o)));
              el.querySelector('[data-split-detail]').innerHTML = splitDetail(presets);
              el.querySelectorAll('[data-bamt]').forEach((i) => bindMoneyInput(i, () => {}));
              if (st.split === 'custom') openCustom();
              return;
            }
            const pf = e.target.closest('[data-fid]');
            if (pf) { st.presetId = pf.dataset.fid; el.querySelectorAll('[data-fid]').forEach((x) => x.setAttribute('aria-pressed', String(x === pf))); }
            if (e.target.closest('[data-open-custom]')) openCustom();
          });
          el.querySelectorAll('[data-bamt]').forEach((i) => bindMoneyInput(i, () => {}));
        },
        next: (el) => { readBudgetRows(el); saveSplit(); },
      };
    },

    done: () => ({
      label: DONE_COPY.primary,
      alt: `<button type="button" class="btn btn--soft btn--block ob-done__voice" data-try-mic>${icon('mic', 20)} ${esc(DONE_COPY.secondary)}</button>`,
      html: `<div class="ob-done">
          <div class="ob-done__art" aria-hidden="true"><img src="./icons/icon.svg" alt="" width="72" height="72"></div>
          ${doneHeadHTML()}
          ${doneSummaryHTML()}
          <p class="ob-try">${esc(DONE_COPY.example)}</p>
        </div>`,
      bind: (el) => el.querySelector('.ob-done__sum')?.addEventListener('click', (e) => {
        const b = e.target.closest('[data-edit-step]'); if (!b) return;
        const i = steps().indexOf(b.dataset.editStep); if (i < 0) return;
        idx = i; dir = 'back'; draw('back');
      }),
      next: () => finish(),
    }),
  };

  /** Số liệu cho màn hoàn tất: khoản cố định quy tháng + tiền để dành/tháng của mục tiêu đang đặt. */
  function doneNumbers() {
    const g = st.goalType && st.goalType !== 'tu-do' ? goalOf(st.goalType) : null;
    const gg = g ? D.goals({ status: 'active' })[0] : null;
    return { g, gg, fixed: fixedMonthly(), goal: n0(gg?.monthlyNeed) };
  }
  /** Tiêu đề + dòng phụ (phương án C): "Chào mừng {tên} đến với Kipi!" + số tiền chi linh hoạt. */
  function doneHeadHTML() {
    const { fixed, goal } = doneNumbers();
    const c = doneCopy({ name: st.name || store.settings().name, appName: BRAND.name, income: st.income, fixedMonthly: fixed, goalMonthly: goal });
    return `<h1 class="ob-title">${esc(c.title)}</h1><p class="ob-sub ob-done__lead">${esc(c.sub)}</p>`;
  }

  /** Thẻ tổng hợp những gì vừa thiết lập: thu nhập, ví, khoản cố định/tháng, mục tiêu. Mỗi dòng có ✎ để quay lại bước đó. */
  function doneSummaryHTML() {
    const rows = [];
    rows.push(['income', '💼', 'Thu nhập', incSumText() || 'Chưa nhập']);
    const ws = [...st.wallets.entries()];
    const bal = ws.reduce((a, [k, v]) => a + (k === 'the-tin-dung' ? -n0(v?.bal) : n0(v?.bal)), 0);
    rows.push(['accounts', '👛', `${ws.length || 1} ví`, ws.some(([, v]) => n0(v?.bal)) ? `Đang có ${money(bal)}` : 'Chưa nhập số dư']);
    const nFx = st.fixed.length; const { g, gg, fixed: m, goal } = doneNumbers();
    rows.push(['fixed', '🔁', nFx ? `${nFx} khoản cố định` : 'Khoản cố định', nFx ? (m ? `Bình quân ~${moneyShort(m)}/tháng` : 'Chưa có số tiền') : 'Chưa có']);
    rows.push(['goal', g?.icon || '🎯', 'Mục tiêu', g ? (gg?.monthlyNeed ? `${g.name} · ${moneyShort(gg.monthlyNeed)}/tháng` : g.name) : 'Chưa đặt']);
    const flex = flexMonthly({ income: st.income, fixedMonthly: m, goalMonthly: goal });
    if (flex != null && (m || goal)) rows.push([null, '✨', 'Còn lại cho chi linh hoạt', `≈ ${money(flex)}/tháng`]);
    return `<ul class="card ob-done__sum">${rows.map(([step, ic, k, v]) => `<li><span class="ob-done__ic" aria-hidden="true">${ic}</span>
      <span class="ob-done__txt"><span class="ob-done__k">${esc(k)}</span><b class="ob-done__v money">${esc(v)}</b></span>
      ${step ? `<button type="button" class="icon-btn ob-done__edit" data-edit-step="${step}" aria-label="Sửa ${esc(k.toLowerCase())}">${icon('edit', 18)}</button>` : '<span class="ob-done__edit" aria-hidden="true"></span>'}</li>`).join('')}</ul>`;
  }

  // ---------------- mảnh giao diện & lưu từng bước
  function kidRow(k, i) {
    return `<div class="ob-kid" data-kid="${i}"><input class="input" data-kname maxlength="20" placeholder="Tên gọi, VD: Bé Na" value="${esc(k.name)}" aria-label="Tên con ${i + 1}">
      <input class="input ob-kid__year" data-kyear inputmode="numeric" maxlength="4" placeholder="Năm sinh" value="${esc(k.year || '')}" aria-label="Năm sinh con ${i + 1}"></div>`;
  }
  function readKids(el) {
    const rows = [...el.querySelectorAll('[data-kid]')]; if (!rows.length) return;
    st.kids = rows.map((r, i) => ({ id: st.kids[i]?.id || null, name: r.querySelector('[data-kname]').value.trim(), year: r.querySelector('[data-kyear]').value.trim() }));
  }
  function saveHousehold(el) {
    const now = new Date().getFullYear();
    if (st.house.has('mot-minh')) D.saveProfile({ livesAlone: true });
    else if (st.house.size) D.saveProfile({ livesAlone: false });
    if (st.house.has('vo-chong')) {
      const nm = el.querySelector('#ob-spouse')?.value.trim() || st.spouse?.name || 'Vợ/chồng';
      st.spouse = D.saveMember({ ...(st.spouse || { relation: 'vo-chong', icon: '💑', color: 'b6', birthYear: null }), name: nm, aliases: nm === 'Vợ/chồng' ? ['vợ', 'chồng', 'ông xã', 'bà xã'] : aliasSuggest(nm, 'vo-chong') });
    }
    if (st.house.has('con')) {
      let n = 0;
      st.kids = st.kids.map((k) => {
        if (!k.name && !k.year && !k.id) return k;
        n++;
        const y = parseInt(k.year, 10);
        const name = k.name || `Con ${n}`;
        const prev = k.id ? D.member(k.id) : null;
        const m = D.saveMember({ ...(prev || { relation: 'con', icon: '🧒', color: ['b2', 'b3', 'b5', 'b7'][n % 4] }), name, birthYear: y >= 1950 && y <= now ? y : null, aliases: k.name ? aliasSuggest(k.name, 'con') : [] });
        return { ...k, id: m?.id || k.id };
      });
      if (!n && !D.members().some((m) => m.relation === 'con')) D.saveMember({ name: 'Con', relation: 'con', icon: '🧒', color: 'b2', birthYear: null, aliases: ['con'] });
    }
    if (st.house.has('bo-me') && !st.parents) st.parents = D.saveMember({ name: 'Bố mẹ', relation: 'bo-me', icon: '👵', color: 'b4', birthYear: null, aliases: ['bố mẹ', 'ba mẹ', 'bố', 'mẹ', 'ba', 'má'] });
  }

  function walletTile(w) {
    const on = st.wallets.has(w.id);
    const first = on && [...st.wallets.keys()].find((k) => k !== 'tiet-kiem') === w.id;
    return `<button class="ob-tile" data-w="${w.id}" aria-pressed="${on}"><span class="ob-tile__icon">${w.icon}</span><span class="ob-tile__name">${esc(w.name)}${first ? '<small>Ví mặc định</small>' : ''}</span><span class="ob-tile__check">${icon('check', 16)}</span></button>`;
  }
  /** Mỗi ví đã chọn một ô số dư (không bắt buộc). */
  function balList() {
    const sel = WALLETS.filter((w) => st.wallets.has(w.id));
    if (!sel.length) return '<p class="hint">Chưa chọn ví nào: Kipi ghi vào <b>Tiền mặt</b>.</p>';
    return `<p class="field-label">Số dư hiện tại <span class="muted">(không bắt buộc)</span></p>
      ${sel.map((w) => { const v = st.wallets.get(w.id); return `<div class="ob-bal"><label class="ob-bal__name" for="ob-bal-${w.id}">${w.icon} ${esc(w.id === 'the-tin-dung' ? 'Đang nợ thẻ' : w.name)}</label>
        <span class="pf-money"><input id="ob-bal-${w.id}" class="input num" data-bal="${w.id}" inputmode="numeric" placeholder="0" value="${v?.bal ? fmtMoneyInput(v.bal) : ''}"><span>đ</span></span></div>`; }).join('')}
      <p class="ob-bal-total" data-bal-total aria-live="polite">${balTotalText()}</p>`;
  }
  /** 2.2: dòng tổng gọn dưới danh sách ví (thẻ tín dụng tính là nợ). */
  function balTotalText() {
    let sum = 0, any = false;
    for (const [k, v] of st.wallets) { if (!v?.bal) continue; any = true; sum += k === 'the-tin-dung' ? -v.bal : v.bal; }
    return any ? `Tổng tiền đang có: <b class="money">${esc(money(sum))}</b>` : '';
  }
  function bindBal(el) {
    el.querySelectorAll('[data-bal]').forEach((i) => bindMoneyInput(i, (n) => {
      const v = st.wallets.get(i.dataset.bal); if (v) v.bal = n;
      const t = el.querySelector('[data-bal-total]'); if (t) t.innerHTML = balTotalText();
    }, { tools: true }));
  }
  function saveWallets() {
    const all = D.accounts({ includeArchived: true });
    const today = ymd(new Date());
    let any = false;
    if (!st.wallets.size) st.wallets.set('tien-mat', { id: null, bal: 0 });
    for (const w of WALLETS) {
      const sel = st.wallets.get(w.id);
      const ex = all.find((a) => a.id === (sel?.id || w.id)) || all.find((a) => a.kind === w.id);
      if (sel) {
        const bal = w.id === 'the-tin-dung' ? -sel.bal : sel.bal;
        const patch = { ...(ex || { kind: w.id, icon: w.icon, name: w.id === 'ngan-hang' ? 'Tài khoản ngân hàng' : w.name }), archived: false };
        if (sel.bal) { patch.openingBalance = bal; patch.openingDate = today; any = true; }
        const a = D.saveAccount(patch); sel.id = a?.id || patch.id;
      } else if (ex && !ex.archived && !store.transactions({ accountId: ex.id, includeTransfers: true }).length) D.archiveAccount(ex.id);
    }
    if (any) D.saveProfile({ accountsConfirmed: true });
    // NT-36: ví mặc định = ví người dùng chọn đầu tiên (bỏ qua sổ tiết kiệm); không chọn ví nào thì là Tiền mặt
    const firstKey = [...st.wallets.keys()].find((k) => k !== 'tiet-kiem') || [...st.wallets.keys()][0];
    const first = firstKey ? st.wallets.get(firstKey)?.id : null;
    if (first) store.saveSettings({ defaultAccountId: first, defaultSourceId: first });
  }

  // ---------------- nguồn thu 2 tầng (INCOME_V2_CB_SPEC §3.1): tầng nhanh = loại → số tiền → tháng/ngày nhận, mỗi lúc 1 nguồn mở
  const spouseM = () => st.spouse || D.members().find((m) => m.relation === 'vo-chong') || null;
  const incName = (r) => {
    if (r.incomeKind === 'lai-tiet-kiem' && r.asset) return `Lãi sổ ${r.asset.bank || 'tiết kiệm'}`;
    if (r.incomeKind === 'co-tuc' && r.ticker && (r.autoName || !r.name)) return `Cổ tức ${r.ticker}`;
    return r.autoName || !r.name ? incomeAutoName(r.incomeKind, r.memberId, D, r.months) : r.name;
  };
  const isRegular = (r) => r.freq === 'month' && (Number(r.interval) || 1) === 1;
  const incHas = (fn) => st.incomes.find(fn) || null;
  const rowOf = (key) => st.incomes.find((x) => x.key === key) || null;
  const twinOf = (r) => (r?.twinKey ? rowOf(r.twinKey) : null);
  const peers = (r) => [r, twinOf(r)].filter(Boolean);
  const salaryRow = (mid) => incHas((x) => x.incomeKind === 'luong' && x.memberId === mid && n0(x.amount));
  const salaryAmt = (r) => { const s = salaryRow(r.memberId); return s ? Math.round(n0(r.salaryMonths) * n0(s.amount)) : 0; };
  /** Bản nháp → nguồn thu (cho thẻ tổng và lưu). Sổ tiết kiệm nháp → nguồn lãi tính từ sổ. */
  const draftIncome = (r) => {
    if (r.incomeKind === 'lai-tiet-kiem' && r.asset) return savingsIncomeOf({ id: r.assetId || r.key, ...r.asset, payout: 'cuoi-ky', onMaturity: 'rut-lai' }) || { ...r, amount: 0 };
    return { ...r, amount: r.basis === 'salary-months' ? salaryAmt(r) || n0(r.amount) : n0(r.amount) };
  };
  const incLive = () => st.incomes.filter((r) => (r.fromAsset ? true : r.incomeKind === 'lai-tiet-kiem' ? savingsInterestLocal(r.asset || {}) > 0 : n0(r.amount) || (r.basis === 'salary-months' && salaryAmt(r))));
  const incSum = () => incomeSummaryLocal(incLive().map(draftIncome));
  /** Dòng tổng ở màn Xong: incomeSummary().text (§5). */
  function incSumText() { const l = incLive(); return l.length ? incSum().text : ''; }
  function incFootText() {
    const l = incLive(); if (!l.length) return '';
    const s = incSum();
    return `<span>${l.length} nguồn</span><b class="money">nền ${esc(moneyShort(s.base))}/tháng</b>${s.extrasYear > 0 ? `<span class="ob-foot__pct">+${esc(moneyShort(s.extrasYear))} thưởng/năm</span>` : ''}`;
  }
  function incChips() {
    const sp = spouseM();
    const mine = incHas((r) => r.memberId === 'me' && r.incomeKind === 'luong');
    const his = sp ? incHas((r) => r.memberId === sp.id && r.incomeKind === 'luong') : incHas((r) => r.memberId === 'ca-nha' && r.incomeKind === 'luong');
    const nB = st.incomes.filter((r) => isBonusKind(r.incomeKind)).length;
    return `<button type="button" class="chip" data-ichip="me" aria-pressed="${!!mine}">💼 Lương của tôi</button>
      <button type="button" class="chip" data-ichip="spouse" aria-pressed="${!!his}">${sp ? `💑 Lương của ${esc(sp.name)}` : '👥 Lương người khác'}</button>
      <button type="button" class="chip" data-ichip="bonus" aria-pressed="${nB > 0}">🎁 Thưởng${nB > 1 ? ` · ${nB}` : ''}</button>
      <button type="button" class="chip chip--add" data-ichip="more" aria-expanded="${st.incMore}">${icon('plus', 16)} Nguồn khác</button>
      ${st.incMore ? `<div class="ob-inc-kinds">${kindGridHTML(null, { exclude: ['luong', 'lai-dau-tu'], attr: 'data-ikind' })}</div>` : ''}`;
  }
  function incRowHTML(r) {
    if (st.openInc === r.key) return incOpenHTML(r);
    if (twinOf(rowOf(st.openInc))?.key === r.key) return ''; // dòng "Cả hai" đang nhập chung trong thẻ mở
    const k = incomeKind(r.incomeKind); const nm = incName(r); const d = draftIncome(r);
    const cw = CERTAINTY.find((c) => c.id === (r.certainty || certaintyOf(r)));
    const sub = r.incomeKind === 'lai-tiet-kiem' && r.asset ? (maturityLocal(r.asset) ? `Đáo hạn ${fmtDMY(maturityLocal(r.asset))}` : 'Chưa đủ thông tin sổ')
      : `${sched.label(d)}${isBonusKind(r.incomeKind) && cw && cw.id !== 'chac-chan' ? ` · ${cw.word}` : ''}`;
    const amt = n0(d.amount);
    return `<li class="ob-fx__item"><div class="row ob-fx__row">
        <button type="button" class="ob-fx__tap" data-inc-open="${esc(r.key)}" aria-label="Sửa ${esc(nm)}: ${amt ? esc(money(amt)) : 'chưa có số tiền'}, ${esc(sub)}">
          <span class="row__icon" aria-hidden="true">${k.icon}</span>
          <span class="row__main"><span class="row__title">${esc(nm)}</span><span class="row__sub">${esc(sub)}</span></span>
          <span class="row__end ob-fx__amt${amt ? ' amt-thu' : ' is-empty'}">${amt ? esc(moneyShort(amt)) : 'Chưa có số tiền'}</span>
        </button>
        <button type="button" class="icon-btn ob-fx__del" data-inc-del="${esc(r.key)}" aria-label="Bỏ ${esc(nm)}">${icon('close', 18)}</button>
      </div></li>`;
  }
  const chip = (attr, v, on, label) => `<button type="button" class="chip chip--sm" ${attr}="${esc(v)}" aria-pressed="${!!on}">${esc(label)}</button>`;
  const moneyBox = (key, label, val, { attr = 'data-iamt', ph = 'Bỏ trống nếu chưa rõ' } = {}) => `<label class="field-label" for="inc-${attr}-${esc(key)}">${esc(label)}</label>
      <span class="pf-money ob-fx__money"><input id="inc-${attr}-${esc(key)}" class="input num" ${attr} inputmode="numeric" placeholder="${esc(ph)}" value="${val ? fmtMoneyInput(val) : ''}" enterkeyhint="done"><span>đ</span></span>`;
  /** Chip tháng nhận theo loại thưởng (§3.1 bước 3). */
  function monthPickHTML(r) {
    const nm = incName(r);
    const ms = r.freq === 'months' ? (r.months || []).map(Number) : r.month ? [Number(r.month)] : [];
    const same = (a) => a.length === ms.length && a.every((m) => ms.includes(m));
    const opt = (id, arr, label) => chip('data-mset', arr.join(','), same(arr), label);
    let body;
    if (r.incomeKind === 'thuong-quy') body = `${opt('q', [3, 6, 9, 12], 'Cuối quý · T3, 6, 9, 12')}${opt('q2', [1, 4, 7, 10], 'Tháng sau quý · T1, 4, 7, 10')}`;
    else if (r.incomeKind === 'thuong-nua-nam') body = `${opt('h', [6, 12], 'T6, T12')}${opt('h2', [1, 7], 'T7, T1')}`;
    else if (incomeKind(r.incomeKind).askMonth) body = MONTHS_VN.map((t, i) => chip('data-m', i + 1, r.monthPicked && ms.includes(i + 1), t)).join('');
    else body = `${BONUS_MONTHS.map((m) => chip('data-m', m, ms.includes(m), `T${m}`)).join('')}<input class="input ob-fixed__day" data-imonth-other inputmode="numeric" maxlength="2" placeholder="Tháng khác" value="${ms[0] && !BONUS_MONTHS.includes(ms[0]) ? ms[0] : ''}" aria-label="Tháng nhận khác">`;
    const k = incomeKind(r.incomeKind);
    const hint = k.askMonth && !r.monthPicked ? (k.suggestMonths?.length > 1 ? `Thường T${k.suggestMonths[0]}–T${k.suggestMonths[k.suggestMonths.length - 1]}` : k.suggestMonths ? `Thường T${k.suggestMonths[0]}` : 'Chạm để chọn') : '';
    return `<p class="field-label ob-fx__lbl">Nhận tháng${hint ? ` <span class="muted">· ${esc(hint)}</span>` : ''}</p>
      <div class="chips ob-inc-days${k.askMonth ? ' ob-inc-m12' : ''}" data-imonth role="group" aria-label="Tháng nhận ${esc(nm)}">${body}</div>`;
  }
  const dayPickHTML = (r, nm) => `<p class="field-label ob-fx__lbl">Nhận ngày</p>
        <div class="chips ob-inc-days" data-iday role="group" aria-label="Ngày nhận ${esc(nm)}">${PAYDAYS.map((d) => chip('data-d', d, Number(r.day) === d, `Ngày ${d}`)).join('')}
          <input class="input ob-fixed__day" data-iday-other inputmode="numeric" maxlength="2" placeholder="Khác" value="${r.day && !PAYDAYS.includes(Number(r.day)) ? r.day : ''}" aria-label="Ngày nhận khác"></div>`;
  const certHTML = (r) => `<p class="field-label ob-fx__lbl">Mức chắc chắn</p><div class="chips" data-icert role="group" aria-label="Mức chắc chắn">${CERTAINTY.map((c) => chip('data-c', c.id, r.certainty === c.id, c.name)).join('')}</div>
      <p class="hint ob-fx__hint">${esc(CERTAINTY_HINT)}</p>`;
  /** Thẻ mở của Thưởng (§3.1): loại → số tiền (theo tháng lương) → tháng nhận → của ai → mức chắc chắn. */
  function bonusOpenHTML(r) {
    const sp = spouseM(); const tw = twinOf(r); const nm = incName(r);
    const salOk = r.incomeKind !== 'hoa-hong' && peers(r).every((p) => salaryRow(p.memberId));
    const sm = r.basis === 'salary-months' ? n0(r.salaryMonths) : null;
    const who = sp ? [{ id: 'me', name: 'Tôi' }, { id: sp.id, name: sp.name }, { id: 'both', name: 'Cả hai' }] : null;
    const whoSel = tw ? 'both' : r.memberId;
    const amtLbl = (p) => (tw ? `Của ${p.memberId === 'me' ? 'tôi' : whoName(D, p.memberId)}` : 'Số tiền thưởng thực nhận');
    return `<div class="chips ob-bkind" data-ibkind role="group" aria-label="Loại thưởng">${BONUS_QUICK.map((b) => chip('data-bk', b.id, r.incomeKind === b.id || (b.id === 'luong-13' && ['thuong-tet', 'thuong'].includes(r.incomeKind)), b.name)).join('')}</div>
      ${r.incomeKind === 'hoa-hong' ? `<div class="pf-2col">${'<div>' + moneyBox(r.key, 'Thường khoảng', r.amount) + '</div>'}<div>${moneyBox(r.key, 'Thấp nhất', r.amountMin, { attr: 'data-imin', ph: '0' })}</div></div>`
      : `${salOk ? `<p class="field-label ob-fx__lbl">Số tiền</p><div class="chips ob-sal" data-isal role="group" aria-label="Theo tháng lương">${SALARY_N.map((n) => chip('data-n', n, sm === n, n === 0.5 ? '½ tháng lương' : n === 1 ? '1 tháng lương' : String(n).replace('.', ','))).join('')}${chip('data-n', 'x', r.basis !== 'salary-months' && r.amountTouched, 'Số khác')}</div>` : ''}
        ${peers(r).map((p) => `<div class="ob-bamt">${moneyBox(p.key, amtLbl(p), p.basis === 'salary-months' ? salaryAmt(p) : p.amount)}</div>`).join('')}`}
      <p class="hint ob-fx__hint">${esc(BONUS_HINT_SHORT)}</p>
      ${r.incomeKind === 'hoa-hong' ? dayPickHTML(r, nm) : monthPickHTML(r)}
      ${who ? `<p class="field-label ob-fx__lbl">Của ai</p><div class="chips" data-iwho role="group" aria-label="Của ai">${who.map((w) => chip('data-w', w.id, whoSel === w.id, w.name)).join('')}</div>` : ''}
      ${certHTML(r)}`;
  }
  /** Mini-form sổ tiết kiệm (§3.1): số gửi, lãi suất, kỳ hạn, ngày gửi → dòng xem trước lãi. */
  function savingsOpenHTML(r) {
    const a = r.asset || {};
    return `${moneyBox(r.key, 'Số tiền gửi', a.value, { attr: 'data-sval' })}
      <div class="pf-2col"><div><label class="field-label" for="inc-rate-${esc(r.key)}">Lãi suất %/năm</label><input id="inc-rate-${esc(r.key)}" class="input" data-srate inputmode="decimal" maxlength="5" placeholder="VD: 5,2" value="${a.ratePct ? String(a.ratePct).replace('.', ',') : ''}"></div>
        <div><label class="field-label" for="inc-open-${esc(r.key)}">Ngày gửi</label><input id="inc-open-${esc(r.key)}" class="input" type="date" data-sopen value="${esc(a.openDate || '')}"></div></div>
      <p class="field-label ob-fx__lbl">Kỳ hạn</p><div class="chips" data-sterm role="group" aria-label="Kỳ hạn">${TERM_CHIPS.map((t) => chip('data-t', t, n0(a.termMonths) === t, `${t} tháng`)).join('')}</div>
      <p class="ob-sav-prev" data-sprev aria-live="polite">${esc(savPrev(a))}</p>`;
  }
  const savPrev = (a) => { const it = savingsInterestLocal(a); const m = maturityLocal(a); return it && m ? `Lãi ~${moneyShort(it)} về ${fmtDMY(m)}` : 'Nhập số gửi và lãi suất để xem tiền lãi.'; };
  function incOpenHTML(r) {
    const k = incomeKind(r.incomeKind); const nm = incName(r); const mems = D.members();
    const bonus = isBonusKind(r.incomeKind);
    const twice = Array.isArray(r.days) && r.days.length > 1;
    const whoChips = !bonus && r.incomeKind !== 'luong' && r.incomeKind !== 'lai-tiet-kiem' && mems.length > 1 ? [...mems.map((m) => ({ id: m.id, name: m.isSelf ? 'Tôi' : m.name })), { id: 'ca-nha', name: 'Chung' }] : null;
    let body;
    if (bonus) body = bonusOpenHTML(r);
    else if (r.incomeKind === 'lai-tiet-kiem') body = savingsOpenHTML(r);
    else {
      const ask = k.askMonth;
      body = `${r.incomeKind === 'co-tuc' ? `<label class="field-label" for="inc-tk-${esc(r.key)}">Mã hoặc tên</label><input id="inc-tk-${esc(r.key)}" class="input" data-iticker maxlength="12" placeholder="VD: FPT" value="${esc(r.ticker || '')}">` : ''}
        ${twice ? `<div class="pf-2col">${r.days.map((d, i) => `<div>${moneyBox(`${r.key}-${i}`, `Kỳ ngày ${d}`, r.dayAmounts?.[i], { attr: `data-iday-amt="${i}"` })}</div>`).join('')}</div>`
        : r.variable ? `<div class="pf-2col"><div>${moneyBox(r.key, 'Thường khoảng', r.amount)}</div><div>${moneyBox(r.key, 'Thấp nhất', r.amountMin, { attr: 'data-imin', ph: '0' })}</div></div>`
        : moneyBox(r.key, r.incomeKind === 'co-tuc' ? 'Ước nhận mỗi năm (sau thuế)' : 'Số tiền về tài khoản mỗi lần', r.amount)}
        ${k.hint && !twice ? `<p class="hint ob-fx__hint">${esc(k.hint)}</p>` : ''}
        <div data-ifloor>${floorHTML(r)}</div>
        ${ask ? monthPickHTML(r) : isRegular(r) && !twice ? dayPickHTML(r, nm) : `<p class="hint ob-inc-sched">Nhận: <b>${esc(sched.label(r))}</b></p>`}`;
    }
    return `<li class="ob-fx__item is-open" data-inc="${esc(r.key)}">
      <div class="ob-fx__head"><span class="row__icon" aria-hidden="true">${k.icon}</span><span class="ob-fx__name">${esc(nm)}</span>
        <button type="button" class="icon-btn ob-fx__del" data-inc-del="${esc(r.key)}" aria-label="Bỏ ${esc(nm)}">${icon('trash', 18)}</button></div>
      ${body}
      ${whoChips ? `<p class="field-label ob-fx__lbl">Của ai</p><div class="chips" data-iwho role="group" aria-label="Của ai">${whoChips.map((w) => chip('data-w', w.id, r.memberId === w.id, w.name)).join('')}</div>` : ''}
      <div class="ob-fx__acts"><button type="button" class="btn btn--ghost btn--sm" data-inc-more>Thêm chi tiết</button>
        <button type="button" class="btn btn--soft btn--sm ob-fx__done" data-inc-done>${icon('check', 18)} Xong</button></div>
    </li>`;
  }
  /** Loại có sàn (kinh doanh, làm thêm, hoa hồng): gợi ý tính phần thấp nhất vào thu nhập nền (§2.2). */
  const floorHTML = (r) => (incomeKind(r.incomeKind).inBase === 'floor' && n0(r.amountMin) > 0 && isRegular(r)
    ? (r.inBase ? `<p class="hint ob-fx__hint">✓ ${esc(moneyShort(r.amountMin))} mỗi tháng tính vào thu nhập nền.</p>` : `<p class="pf-floor">Mỗi tháng ít nhất ${esc(moneyShort(r.amountMin))}? <button type="button" class="btn btn--soft btn--sm" data-ifloor-yes>Tính ${esc(moneyShort(r.amountMin))} này vào thu nhập nền</button></p>`) : '');
  function incSummaryHTML() {
    if (!incLive().length) return '';
    return incomeCardHTML(incSum(), { cls: 'ob-inc-sum' });
  }
  function incList() {
    if (!st.incomes.length) return '<p class="hint ob-fx__empty">Chạm vào nguồn gợi ý ở trên, hoặc “Nguồn khác”.</p>';
    return `<ul class="card card--flush ob-fx__list">${st.incomes.map(incRowHTML).join('')}</ul>${incSummaryHTML()}`;
  }
  function redrawInc(el, focusAmt = false) {
    el.querySelector('[data-inc-chips]').innerHTML = incChips();
    el.querySelector('[data-inc-list]').innerHTML = incList();
    setFootSum(incFootText());
    bindOpenInc(el);
    const it = el.querySelector('[data-inc]');
    if (it && focusAmt) { try { it.querySelector('[data-iamt], [data-sval]')?.focus({ preventScroll: true }); } catch { /* bỏ qua */ } it.scrollIntoView({ block: 'nearest' }); }
  }
  function refreshIncSummary(el) {
    setFootSum(incFootText());
    const old = el.querySelector('.ob-inc-sum'); const t = document.createElement('div'); t.innerHTML = incSummaryHTML();
    if (old && t.firstElementChild) old.replaceWith(t.firstElementChild);
    else if (!old && t.firstElementChild) el.querySelector('[data-inc-list]').append(t.firstElementChild);
    else if (old && !t.firstElementChild) old.remove();
  }
  /** Gán cho cả dòng đang mở và dòng "Cả hai" đi kèm. */
  const setAll = (r, patch) => peers(r).forEach((p) => Object.assign(p, typeof patch === 'function' ? patch(p) : patch));
  function bindOpenInc(el) {
    const it = el.querySelector('[data-inc]'); if (!it) return;
    const r = rowOf(it.dataset.inc); if (!r) return;
    const reopen = () => { readOpenInc(el); redrawInc(el); };
    // số tiền: mỗi ô gắn với một dòng (dòng "Cả hai" có ô riêng)
    it.querySelectorAll('[data-iamt]').forEach((inp) => {
      const key = inp.id.replace(/^inc-data-iamt-/, ''); const p = rowOf(key) || r;
      bindMoneyInput(inp, (n) => {
        p.amount = n; p.explicit = true;
        if (p.basis === 'salary-months' && n !== salaryAmt(p)) { p.basis = 'fixed'; p.salaryMonths = null; p.amountTouched = true; it.querySelectorAll('[data-isal] [data-n]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.n === 'x'))); }
        refreshIncSummary(el);
      });
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); tryClose(el); } });
    });
    const mi = it.querySelector('[data-imin]');
    if (mi) bindMoneyInput(mi, (n) => { r.amountMin = n || null; const f = it.querySelector('[data-ifloor]'); if (f) f.innerHTML = floorHTML(r); refreshIncSummary(el); });
    it.querySelectorAll('[data-iday-amt]').forEach((inp) => bindMoneyInput(inp, (n) => { const i = Number(inp.dataset.idayAmt); r.dayAmounts = [...(r.dayAmounts || [0, 0])]; r.dayAmounts[i] = n; r.amount = r.dayAmounts.reduce((a, b) => a + n0(b), 0); r.explicit = true; refreshIncSummary(el); }));
    it.querySelector('[data-iticker]')?.addEventListener('input', (e) => { r.ticker = e.target.value.trim().toUpperCase() || null; it.querySelector('.ob-fx__name').textContent = incName(r); });
    it.addEventListener('click', (e) => {
      const t = e.target;
      const bk = t.closest('[data-bk]');
      if (bk) { readOpenInc(el); setAll(r, (p) => bonusKindPatch(bk.dataset.bk, p)); redrawInc(el); return; }
      const n = t.closest('[data-n]');
      if (n) {
        readOpenInc(el);
        if (n.dataset.n === 'x') { setAll(r, { basis: 'fixed', salaryMonths: null, amountTouched: true }); redrawInc(el); el.querySelector('[data-inc] [data-iamt]')?.focus(); return; }
        setAll(r, (p) => ({ basis: 'salary-months', salaryMonths: Number(n.dataset.n), amount: Math.round(Number(n.dataset.n) * n0(salaryRow(p.memberId)?.amount)), explicit: true }));
        redrawInc(el); return;
      }
      const ms = t.closest('[data-mset]');
      if (ms) { setAll(r, (p) => ({ ...toSchedule('months', { day: null, months: ms.dataset.mset.split(',').map(Number), startDate: p.startDate }), monthPicked: true })); markPressed(it, '[data-mset]', ms); refreshIncSummary(el); return; }
      const m = t.closest('[data-imonth] [data-m]');
      if (m) { setMonth(r, Number(m.dataset.m)); markPressed(it, '[data-imonth] [data-m]', m); const o = it.querySelector('[data-imonth-other]'); if (o) o.value = ''; it.querySelector('.ob-fx__name').textContent = incName(r); refreshIncSummary(el); return; }
      const d = t.closest('[data-iday] [data-d]');
      if (d) { Object.assign(r, toSchedule('month', { day: d.dataset.d, startDate: r.startDate })); markPressed(it, '[data-iday] [data-d]', d); const o = it.querySelector('[data-iday-other]'); if (o) o.value = ''; refreshIncSummary(el); return; }
      const c = t.closest('[data-icert] [data-c]');
      if (c) { setAll(r, { certainty: c.dataset.c, certaintyTouched: true }); markPressed(it, '[data-icert] [data-c]', c); refreshIncSummary(el); return; }
      const tm = t.closest('[data-sterm] [data-t]');
      if (tm) { r.asset = { ...(r.asset || {}), termMonths: Number(tm.dataset.t) }; markPressed(it, '[data-sterm] [data-t]', tm); updSav(it, r, el); return; }
      if (t.closest('[data-ifloor-yes]')) { r.inBase = true; r.certainty = 'chac-chan'; const f = it.querySelector('[data-ifloor]'); if (f) f.innerHTML = floorHTML(r); refreshIncSummary(el); return; }
      const w = t.closest('[data-iwho] [data-w]');
      if (w) { onWho(el, r, w.dataset.w); return; }
    });
    it.querySelector('[data-iday-other]')?.addEventListener('input', (e) => {
      const dd = parseInt(e.target.value, 10); if (!(dd >= 1 && dd <= 31)) return;
      Object.assign(r, toSchedule('month', { day: dd, startDate: r.startDate }));
      it.querySelectorAll('[data-iday] [data-d]').forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.d) === dd)));
    });
    it.querySelector('[data-imonth-other]')?.addEventListener('input', (e) => {
      const mm = parseInt(e.target.value, 10); if (!(mm >= 1 && mm <= 12)) return;
      setMonth(r, mm); it.querySelectorAll('[data-imonth] [data-m]').forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.m) === mm))); refreshIncSummary(el);
    });
    const sv = it.querySelector('[data-sval]');
    if (sv) bindMoneyInput(sv, (v) => { r.asset = { ...(r.asset || {}), value: v }; r.explicit = true; updSav(it, r, el); });
    it.querySelector('[data-srate]')?.addEventListener('input', (e) => { const v = parseFloat(String(e.target.value).replace(',', '.')); r.asset = { ...(r.asset || {}), ratePct: Number.isFinite(v) && v > 0 ? v : null }; updSav(it, r, el); });
    it.querySelector('[data-sopen]')?.addEventListener('input', (e) => { r.asset = { ...(r.asset || {}), openDate: e.target.value || r.asset?.openDate }; updSav(it, r, el); });
    void reopen;
  }
  const markPressed = (it, sel, on) => it.querySelectorAll(sel).forEach((x) => x.setAttribute('aria-pressed', String(x === on)));
  function updSav(it, r, el) { const p = it.querySelector('[data-sprev]'); if (p) p.textContent = savPrev(r.asset || {}); refreshIncSummary(el); }
  function setMonth(r, m) {
    setAll(r, (p) => ({ ...(incomeKind(p.incomeKind).askMonth ? scheduleForMonth(p.incomeKind, m) : toSchedule('months', { day: p.day ?? null, months: [m], startDate: p.startDate })), monthPicked: true }));
  }
  /** Đổi loại thưởng: lịch, mức chắc chắn mặc định theo loại; giữ số tiền đã nhập. */
  function bonusKindPatch(kid, p) {
    const k = incomeKind(kid);
    const out = { incomeKind: kid, ...kindScheduleDefault(kid), monthPicked: !k.askMonth, variable: !!k.variable, inBase: null };
    if (!p.certaintyTouched) out.certainty = defaultCertainty(kid, out);
    if (kid === 'hoa-hong') { out.basis = 'fixed'; out.salaryMonths = null; }
    return out;
  }
  /** Của ai: "Cả hai" tạo dòng song song cho vợ/chồng (cùng loại, tháng, mức chắc chắn; số theo lương của người đó). */
  function onWho(el, r, w) {
    readOpenInc(el);
    const sp = spouseM();
    const bonus = isBonusKind(r.incomeKind);
    if (bonus && w === 'both' && sp) {
      r.memberId = 'me';
      if (!twinOf(r)) {
        const twin = { ...r, key: newKey('i'), id: null, memberId: sp.id, twinKey: null, autoName: true, explicit: true, name: '' };
        twin.amount = r.basis === 'salary-months' ? salaryAmt(twin) : 0;
        r.twinKey = twin.key;
        st.incomes.splice(st.incomes.indexOf(r) + 1, 0, twin);
      }
      r.explicit = true; redrawInc(el); return;
    }
    const tw = twinOf(r);
    if (tw) { if (!tw.id) st.incomes = st.incomes.filter((x) => x !== tw); r.twinKey = null; }
    r.memberId = w; r.explicit = true;
    if (r.basis === 'salary-months') r.amount = salaryAmt(r);
    redrawInc(el);
  }
  function readOpenInc(el) {
    const it = el?.querySelector?.('[data-inc]'); if (!it) return;
    const r = rowOf(it.dataset.inc); if (!r) return;
    it.querySelectorAll('[data-iamt]').forEach((inp) => {
      const p = rowOf(inp.id.replace(/^inc-data-iamt-/, '')) || r;
      const v = parseMoney(inp.value);
      if (p.basis === 'salary-months' && v === salaryAmt(p)) return;
      if (p.basis === 'salary-months' && inp.value) { p.basis = 'fixed'; p.salaryMonths = null; }
      p.amount = v;
    });
    const mi = it.querySelector('[data-imin]'); if (mi) r.amountMin = parseMoney(mi.value) || null;
  }
  /** "Xong": loại bắt chạm tháng (KPI, dự án, cổ tức, trái phiếu) chưa chọn thì báo "Chọn tháng nhận". */
  function openInvalid() {
    const r = rowOf(st.openInc); if (!r) return null;
    if (incomeKind(r.incomeKind).askMonth && !r.monthPicked) return 'Chọn tháng nhận';
    return null;
  }
  function tryClose(el) {
    readOpenInc(el);
    const err = openInvalid();
    if (err) { ui.toast(err, { type: 'err' }); el.querySelector('[data-imonth]')?.classList.add('is-hl'); return false; }
    st.openInc = null; redrawInc(el); return true;
  }
  function closeOpenInc(el) { return tryClose(el); }
  function openIncRow(el, r) { if (st.openInc && st.openInc !== r.key && !tryClose(el)) return; readOpenInc(el); st.openInc = r.key; redrawInc(el, true); }
  function addIncRow(el, x) {
    if (st.openInc && !tryClose(el)) return;
    const k = incomeKind(x.incomeKind);
    const sch = x.freq ? {} : kindScheduleDefault(x.incomeKind);
    const r = { key: newKey('i'), id: null, memberId: 'me', amount: 0, variable: !!k.variable, amountMin: null, amountMax: null, accountId: null, type: 'thu', active: true,
      autoName: true, explicit: true, name: '', basis: 'fixed', salaryMonths: null, inBase: null, monthPicked: !k.askMonth, ...sch, ...x };
    if (!r.certainty) r.certainty = defaultCertainty(r.incomeKind, r);
    if (r.incomeKind === 'lai-tiet-kiem') r.asset = { value: 0, ratePct: null, termMonths: 6, openDate: ymd(new Date()), bank: null, ...(x.asset || {}) };
    st.incomes.push(r); st.openInc = r.key; redrawInc(el, true);
  }
  function onIncChip(el, e) {
    const kb = e.target.closest('[data-ikind]');
    if (kb) {
      st.incMore = false;
      const v = kb.dataset.ikind;
      if (v === 'luong-2-ky') addIncRow(el, { incomeKind: 'luong', memberId: 'me', ...toSchedule('twice', { day: 15, day2: 30 }), dayAmounts: [0, 0], name: 'Lương 2 kỳ của tôi', autoName: false });
      else addIncRow(el, { incomeKind: v });
      return;
    }
    const b = e.target.closest('[data-ichip]'); if (!b) return;
    const sp = spouseM();
    switch (b.dataset.ichip) {
      case 'me': { const r = incHas((x) => x.memberId === 'me' && x.incomeKind === 'luong'); if (r) openIncRow(el, r); else addIncRow(el, { incomeKind: 'luong', memberId: 'me', ...toSchedule('month', { day: 5 }) }); return; }
      case 'spouse': {
        const who = sp ? sp.id : 'ca-nha';
        const r = incHas((x) => x.memberId === who && x.incomeKind === 'luong');
        if (r) openIncRow(el, r); else addIncRow(el, { incomeKind: 'luong', memberId: who, ...(sp ? {} : { name: 'Lương người thân', autoName: false }), ...toSchedule('month', { day: 5 }) });
        return;
      }
      case 'bonus': addIncRow(el, { incomeKind: 'luong-13', memberId: 'me' }); return;
      case 'more': if (st.openInc && !tryClose(el)) return; st.incMore = !st.incMore; el.querySelector('[data-inc-chips]').innerHTML = incChips(); return;
      default:
    }
  }
  function onIncClick(el, e) {
    const del = e.target.closest('[data-inc-del]');
    if (del) {
      readOpenInc(el);
      const r = rowOf(del.dataset.incDel); if (!r) return;
      const gone = [r, ...(twinOf(r) && !twinOf(r).id ? [twinOf(r)] : [])];
      const pos = gone.map((g) => st.incomes.indexOf(g));
      st.incomes = st.incomes.filter((x) => !gone.includes(x));
      st.incomes.forEach((x) => { if (x.twinKey === r.key) x.twinKey = null; });
      gone.forEach((g) => { if (g.id) st.removedInc.add(g.id); if (g.assetId) st.removedAsset.add(g.assetId); });
      if (gone.some((g) => g.key === st.openInc)) st.openInc = null;
      redrawInc(el);
      ui.toast(`Đã bỏ “${incName(r)}”`, { action: 'Hoàn tác', duration: 4000, onAction: () => { gone.forEach((g, i) => { if (g.id) st.removedInc.delete(g.id); if (g.assetId) st.removedAsset.delete(g.assetId); st.incomes.splice(Math.min(pos[i], st.incomes.length), 0, g); }); redrawInc(el); } });
      return;
    }
    const op = e.target.closest('[data-inc-open]');
    if (op) {
      const r = rowOf(op.dataset.incOpen); if (!r) return;
      if (r.fromAsset) { const x = D.income(r.id); if (x) openIncomeForm(ctx, x, { onDone: () => redrawInc(el) }); return; }
      openIncRow(el, r); return;
    }
    if (e.target.closest('[data-inc-done]')) { tryClose(el); return; }
    if (e.target.closest('[data-inc-more]')) {
      // "Thêm chi tiết": lưu nguồn này rồi mở form tầng chi tiết (dao động, mức chắc chắn, nền, ví, bắt đầu/kết thúc)
      readOpenInc(el);
      const r = rowOf(st.openInc); if (!r) return;
      if (incomeKind(r.incomeKind).askMonth && !r.monthPicked) { ui.toast('Chọn tháng nhận', { type: 'err' }); return; }
      if (r.incomeKind === 'lai-tiet-kiem') {
        const a = saveSavingsRow(r);
        openAssetForm(ctx, a ? D.assets().find((y) => y.id === a.id) || a : null, { preset: { kind: 'tien-gui-co-ky-han', ...(r.asset || {}) }, onDone: (sa) => { if (sa) { r.assetId = sa.id; r.asset = pickAsset(sa); r.id = sa.incomeId || r.id; } redrawInc(el); } });
        return;
      }
      const saved = saveIncRow(r);
      openIncomeForm(ctx, D.income(saved.id) || saved, { onDone: (x) => { Object.assign(r, incRow(x), { key: r.key, twinKey: r.twinKey }); st.income = incSum().base; redrawInc(el); }, onDelete: () => { st.incomes = st.incomes.filter((y) => y !== r); st.openInc = null; redrawInc(el); } });
    }
  }
  const pickAsset = (a) => ({ value: n0(a.value), ratePct: a.ratePct ?? null, termMonths: a.termMonths ?? 6, openDate: a.openDate || ymd(new Date()), bank: a.bank || null });
  function saveSavingsRow(r) {
    const a = r.asset || {};
    if (!(n0(a.value) > 0)) return null;
    const prev = r.assetId ? D.assets().find((y) => y.id === r.assetId) : null;
    const saved = D.saveAssetSynced({ ...(prev || {}), id: r.assetId || undefined, kind: 'tien-gui-co-ky-han', name: prev?.name || `Sổ ${a.bank || 'tiết kiệm'}`, value: n0(a.value), valueDate: ymd(new Date()),
      ratePct: a.ratePct ?? null, termMonths: a.termMonths ?? 6, openDate: a.openDate || ymd(new Date()), bank: a.bank || null,
      payout: prev?.payout || 'cuoi-ky', onMaturity: prev?.onMaturity || 'rut-lai', payoutAccountId: prev?.payoutAccountId || defAcc(), liquid: true, emergency: !!prev?.emergency, note: prev?.note || '' });
    r.assetId = saved?.id || r.assetId; r.id = saved?.incomeId || r.id;
    if (D.profile().noAssets) D.saveProfile({ noAssets: false });
    return saved;
  }
  function saveIncRow(r) {
    if (r.fromAsset) return D.income(r.id) || r;
    if (r.incomeKind === 'lai-tiet-kiem') { saveSavingsRow(r); return r; }
    const k = incomeKind(r.incomeKind);
    const prev = r.id ? D.income(r.id) : null;
    const ref = r.basis === 'salary-months' ? salaryRow(r.memberId) : null;
    if (ref && !ref.id) saveIncRow(ref);
    const saved = D.saveIncome({
      ...(prev || {}), id: r.id || undefined, type: 'thu', incomeKind: r.incomeKind, kind: k.legacy || prev?.kind || 'khac', categoryId: prev?.categoryId || k.categoryId,
      name: incName(r), memberId: r.memberId || 'me', amount: r.basis === 'salary-months' ? salaryAmt(r) || n0(r.amount) : n0(r.amount),
      variable: !!r.variable, amountVaries: !!r.variable, amountMin: r.amountMin ?? null, amountMax: r.amountMax ?? null,
      accountId: r.accountId || prev?.accountId || null, ...pickSchedule(r), active: true,
      certainty: r.certainty || certaintyOf(r), certaintyConfirmed: true, inBase: r.inBase ?? prev?.inBase ?? null,
      basis: ref ? 'salary-months' : r.basis === 'salary-months' ? 'fixed' : (r.basis || 'fixed'), salaryRefId: ref?.id || null, salaryMonths: ref ? n0(r.salaryMonths) : null,
      dayAmounts: Array.isArray(r.days) && r.days.length > 1 && r.dayAmounts ? r.dayAmounts.map(n0) : null, ticker: r.ticker || null,
    });
    r.id = saved?.id || r.id;
    return saved || r;
  }
  function saveIncomes() {
    for (const id of st.removedInc) { try { D.deleteIncome(id); } catch (e) { console.warn(e); } }
    for (const id of st.removedAsset) { try { const linked = D.incomes({ active: null }).filter((y) => y.linkedAssetId === id); D.deleteAsset(id); if (typeof store.syncAssetIncome !== 'function') linked.forEach((y) => D.deleteIncome(y.id)); } catch (e) { console.warn(e); } }
    st.removedInc.clear(); st.removedAsset.clear();
    // lương trước để thưởng "theo tháng lương" gắn được salaryRefId
    const order = [...st.incomes].sort((a, b) => (a.incomeKind === 'luong' ? 0 : 1) - (b.incomeKind === 'luong' ? 0 : 1));
    for (const r of order) {
      if (incomeKind(r.incomeKind).askMonth && !r.monthPicked && !r.id) continue;
      if (n0(r.amount) || r.id || r.assetId || (r.basis === 'salary-months' && salaryAmt(r)) || (r.incomeKind === 'lai-tiet-kiem' && n0(r.asset?.value)) || (r.explicit && isBonusKind(r.incomeKind))) saveIncRow(r);
    }
    st.income = Math.round(incSum().base);
  }

  // ---------------- khoản cố định (3.3): mỗi hợp đồng một dòng; nhóm ≥ 2 dòng co thành 1 dòng nhóm; mỗi lúc 1 dòng mở
  const tMeta = (tid) => {
    const c = COMMON_FIXED.find((x) => x.id === tid);
    if (c) return { ...c, custom: false };
    const m = st.customMeta[tid]; if (!m) return null;
    return { id: tid, name: m.name, icon: m.icon || '📌', categoryId: m.categoryId || 'khac-chi', kind: 'bill', custom: true };
  };
  const rowsOf = (tid) => st.fixed.filter((r) => r.templateId === tid);
  const groupIds = () => [...new Set(st.fixed.map((r) => r.templateId))].filter((t) => tMeta(t));
  const rowByKey = (k) => st.fixed.find((r) => r.key === k) || null;
  const pm = (r) => sched.perMonth({ ...r, active: true });
  /** Tên hiển thị của dòng: tên riêng, hoặc "{Nhóm} {i}" khi nhóm nhiều dòng (3.3 saveFixed). */
  function fxName(r) {
    if (r.name) return r.name;
    const rows = rowsOf(r.templateId); const g = tMeta(r.templateId);
    return rows.length > 1 ? `${g.name} ${rows.indexOf(r) + 1}` : g.name;
  }
  const FX_FIRST = 9; // gợi ý hiện sẵn; còn lại sau nút "Gợi ý khác"
  function fixedChips() {
    const list = st.fxMore ? COMMON_FIXED : COMMON_FIXED.filter((c, i) => i < FX_FIRST || rowsOf(c.id).length);
    const rest = COMMON_FIXED.length - list.length;
    return `${list.map((c) => { const n = rowsOf(c.id).length; return `<button type="button" class="chip" data-f="${c.id}" aria-pressed="${n > 0}">${c.icon} ${esc(c.name)}${n > 1 ? ` · ${n}` : ''}</button>`; }).join('')}
      ${rest > 0 ? `<button type="button" class="chip chip--ghost" data-fx-more aria-label="Xem ${rest} gợi ý khác">+${rest} gợi ý khác</button>` : ''}
      <button type="button" class="chip chip--add" data-fx-add>${icon('plus', 16)} Thêm khoản khác</button>`;
  }
  function fixedRowHTML(r, { child = false } = {}) {
    if (st.openFixed === r.key) return fixedOpenHTML(r);
    const m = tMeta(r.templateId); const nm = fxName(r); const who = whoName(D, r.forWho);
    return `<li class="ob-fx__item${child ? ' ob-fx__child' : ''}"><div class="row ob-fx__row">
        <button type="button" class="ob-fx__tap" data-fx-open="${esc(r.key)}" aria-label="Sửa ${esc(nm)}: ${r.amount ? esc(money(r.amount)) : 'chưa có số tiền'}, ${esc(sched.label(r))}">
          ${child ? '' : `<span class="row__icon" aria-hidden="true">${esc(m.icon)}</span>`}
          <span class="row__main"><span class="row__title">${esc(nm)}</span><span class="row__sub">${esc(sched.label(r))}${who && child ? ` · ${esc(who)}` : ''}</span></span>
          <span class="row__end ob-fx__amt${r.amount ? '' : ' is-empty'}">${r.amount ? esc(moneyShort(r.amount)) : 'Chưa có số tiền'}</span>
        </button>
        <button type="button" class="icon-btn ob-fx__del" data-fx-del="${esc(r.key)}" aria-label="Bỏ ${esc(nm)}">${icon('close', 18)}</button>
      </div></li>`;
  }
  function fixedOpenHTML(r) {
    const m = tMeta(r.templateId); const multi = isMultiTemplate(r.templateId); const rows = rowsOf(r.templateId);
    const mems = D.members(); const accs = D.accounts();
    const askN = multi && rows.length === 1 && !n0(r.amount) && !st.askedCount.has(r.templateId) && !r.recId;
    const rem = r.remindDaysBefore ?? (['bao-hiem', 'hoc-phi'].includes(r.templateId) ? 7 : store.settings().reminders?.daysBefore ?? 2);
    return `<li class="ob-fx__item is-open" data-fx="${esc(r.key)}">
      <div class="ob-fx__head"><span class="row__icon" aria-hidden="true">${esc(m.icon)}</span><span class="ob-fx__name">${esc(fxName(r))}</span>
        ${m.custom ? `<button type="button" class="btn btn--ghost btn--sm" data-fx-edit="${esc(r.templateId)}">Đổi tên</button>` : ''}
        <button type="button" class="icon-btn ob-fx__del" data-fx-del="${esc(r.key)}" aria-label="Bỏ ${esc(fxName(r))}">${icon('trash', 18)}</button></div>
      ${askN ? `<div class="ob-fx-count" role="group" aria-label="Số hợp đồng"><p class="field-label">Nhà mình có mấy hợp đồng?</p>
        <div class="chips">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="chip chip--sm" data-fx-count="${n}">${n === 5 ? '5+' : n}</button>`).join('')}</div></div>` : ''}
      ${multi ? `<label class="field-label" for="fx-nm-${esc(r.key)}">Tên / ghi chú</label>
        <input id="fx-nm-${esc(r.key)}" class="input" data-fname maxlength="60" placeholder="${esc(NAME_HINT[r.templateId] || `VD: ${m.name} của ai, ở đâu`)}" value="${esc(r.name || '')}" autocomplete="off">
        ${mems.length > 1 ? `<div class="chips ob-fx-who" data-fwho role="group" aria-label="Của ai">${[...mems.map((x) => ({ id: x.id, name: x.isSelf ? 'Tôi' : x.name })), { id: 'ca-nha', name: 'Cả nhà' }].map((w) => `<button type="button" class="chip chip--sm" data-w="${esc(w.id)}" aria-pressed="${r.forWho === w.id}">${esc(w.name)}</button>`).join('')}</div>` : ''}` : ''}
      <label class="field-label" for="fx-amt-${esc(r.key)}">Số tiền mỗi lần đóng</label>
      <span class="pf-money ob-fx__money"><input id="fx-amt-${esc(r.key)}" class="input num" data-famt inputmode="numeric" placeholder="Bỏ trống nếu chưa rõ" value="${r.amount ? fmtMoneyInput(r.amount) : ''}"><span>đ</span></span>
      <p class="field-label ob-fx__lbl">Đóng</p>
      <div data-fsched></div>
      <details class="collapse ob-fx__more"><summary>Thêm chi tiết</summary>
        <div class="pf-2col"><div class="field"><label for="fx-s-${esc(r.key)}">Bắt đầu</label><input id="fx-s-${esc(r.key)}" class="input" type="date" data-fstart value="${esc(r.startDate || '')}"></div>
          <div class="field"><label for="fx-e-${esc(r.key)}">${r.templateId === 'bao-hiem' ? 'Hết hạn hợp đồng' : 'Kết thúc'}</label><input id="fx-e-${esc(r.key)}" class="input" type="date" data-fend value="${esc(r.endDate || '')}"></div></div>
        ${accs.length > 1 ? `<p class="field-label">Trả từ ví</p><div class="chips" data-facc role="group">${accs.map((a) => `<button type="button" class="chip chip--sm" data-a="${esc(a.id)}" aria-pressed="${(r.accountId || defAcc()) === a.id}">${esc(a.icon || '')} ${esc(a.name)}</button>`).join('')}</div>` : ''}
        <p class="field-label">Nhắc trước</p><div class="chips" data-frem role="group">${[0, 1, 3, 7, 14].map((d) => `<button type="button" class="chip chip--sm" data-rd="${d}" aria-pressed="${Number(rem) === d}">${d ? `${d} ngày` : 'Đúng ngày'}</button>`).join('')}</div>
      </details>
      <div class="ob-fx__acts">${multi ? `<button type="button" class="btn btn--ghost btn--sm" data-fx-clone>${icon('plus', 16)} Thêm hợp đồng nữa</button>` : '<span></span>'}
        <button type="button" class="btn btn--soft btn--sm ob-fx__done" data-fx-done>${icon('check', 18)} Xong</button></div>
    </li>`;
  }
  function groupHTML(tid) {
    const rows = rowsOf(tid); const m = tMeta(tid);
    if (rows.length === 1) return fixedRowHTML(rows[0]);
    const open = st.openGroup === tid || rows.some((r) => r.key === st.openFixed);
    const monthly = rows.reduce((a, r) => a + pm(r), 0);
    const unit = tid === 'bao-hiem' || tid === 'tra-gop' ? 'hợp đồng' : 'khoản';
    return `<li class="ob-fx__item ob-fx__grp${open ? ' is-expanded' : ''}"><div class="row ob-fx__row">
        <button type="button" class="ob-fx__tap" data-fx-grp="${esc(tid)}" aria-expanded="${open}">
          <span class="row__icon" aria-hidden="true">${esc(m.icon)}</span>
          <span class="row__main"><span class="row__title">${esc(m.name)} · ${rows.length} ${unit}</span><span class="row__sub"><b class="money">~${esc(moneyShort(monthly))}/tháng</b> · ${open ? 'chạm để thu gọn' : 'chạm để xem từng ' + unit}</span></span>
          <span class="ob-fx__chev" aria-hidden="true">${icon('chevron', 18)}</span>
        </button></div>
      ${open ? `<ul class="ob-fx__sub">${rows.map((r) => fixedRowHTML(r, { child: true })).join('')}</ul>
        <div class="ob-fx__strip">${monthStripHTML(rows.map((r) => ({ ...r, active: true })))}</div>
        ${isMultiTemplate(tid) && !rows.some((r) => r.key === st.openFixed) ? `<button type="button" class="btn btn--ghost btn--sm ob-fx__grp-add" data-fx-clone-last="${esc(tid)}">${icon('plus', 16)} Thêm ${unit} nữa</button>` : ''}` : ''}
    </li>`;
  }
  function fixedSummaryHTML() {
    if (!st.fixed.length) return '';
    const total = fixedMonthly();
    const noAmt = st.fixed.filter((r) => !n0(r.amount)).length;
    const spread = st.fixed.some((r) => !(r.freq === 'month' && (Number(r.interval) || 1) === 1) && n0(r.amount));
    const pct = st.income > 0 ? Math.round((total / st.income) * 100) : null;
    const note = pct == null ? FIXED_NOTE.noIncome : pct > 50 ? FIXED_NOTE.heavy : pct >= 35 ? FIXED_NOTE.mid : FIXED_NOTE.light;
    // kiểm hợp lý (hội đồng R3): tổng > 80% thu nhập → hỏi lại khoản hằng tháng lớn nhất, 1 chạm, không chặn nút Tiếp tục
    const ask = suspectFixed(total);
    const askR = ask ? rowByKey(ask) : null;
    return `<div class="card ob-fx-sum" aria-live="polite">
      ${askR ? `<div class="ob-fx-ask" role="group" aria-label="Kiểm tra chu kỳ">
        <p class="ob-fx-ask__q">Khoản <b>${esc(fxName(askR))}</b> ${esc(money(askR.amount))} có phải đóng <b>hằng tháng</b> không?</p>
        <div class="chips"><button type="button" class="chip" data-fx-ok="${esc(ask)}">Đúng, hằng tháng</button>${[['ky', 'Mỗi kỳ (6 tháng)'], ['quarter', 'Hằng quý'], ['year', 'Hằng năm']].map(([f, n]) => `<button type="button" class="chip" data-fx-setfq="${f}" data-id="${esc(ask)}">${n}</button>`).join('')}</div>
      </div>` : ''}
      <p class="ob-fx-sum__label">Khoản cố định bình quân mỗi tháng</p>
      <p class="ob-fx-sum__big money">${esc(money(total))}</p>
      <div class="kpi-row ob-fx-sum__kpis">
        <div class="kpi"><span class="kpi__label">Số khoản</span><span class="kpi__value">${st.fixed.length}</span></div>
        <div class="kpi"><span class="kpi__label">So với thu nhập</span><span class="kpi__value">${pct == null ? '—' : `${pct}%`}</span></div>
      </div>
      <p class="ob-fx-sum__note">${esc(note)}</p>
      ${spread || noAmt ? `<p class="ob-fx-sum__foot">${[spread ? 'Khoản theo kỳ, quý, năm đã tính bình quân theo tháng.' : '', noAmt ? `${noAmt} khoản chưa có số tiền, chưa tính vào tổng.` : ''].filter(Boolean).join(' ')}</p>` : ''}
    </div>`;
  }
  /** Dòng hằng tháng lớn nhất khi tổng cố định quy tháng > 80% thu nhập (có thể nhập nhầm chu kỳ), hoặc null. */
  function suspectFixed(total) {
    if (!(st.income > 0) || total <= st.income * 0.8) return null;
    st.fxChecked = st.fxChecked || new Set();
    const cand = st.fixed.filter((r) => r.freq === 'month' && (Number(r.interval) || 1) === 1 && !(r.days || []).length && n0(r.amount) && !st.fxChecked.has(r.key))
      .sort((a, b) => n0(b.amount) - n0(a.amount));
    return cand[0]?.key || null;
  }
  /** Dòng tổng gọn dính trên nút Tiếp tục. */
  function fixedFootText() {
    if (!st.fixed.length) return '';
    const total = fixedMonthly(); const pct = st.income > 0 ? Math.round((total / st.income) * 100) : null;
    return `<span>${st.fixed.length} khoản cố định</span><b class="money">≈ ${esc(moneyShort(total))}/tháng</b>${pct != null ? `<span class="ob-foot__pct">${pct}% thu nhập</span>` : ''}`;
  }
  function fixedList() {
    const ids = groupIds();
    if (!ids.length) return '<p class="hint ob-fx__empty">Chạm vào khoản gợi ý ở trên, hoặc “Thêm khoản khác”.</p>';
    return `<ul class="card card--flush ob-fx__list">${ids.map(groupHTML).join('')}</ul>${fixedSummaryHTML()}`;
  }
  let fxPicker = null;
  function redrawFixed(el, focusKey, { focusName = false } = {}) {
    el.querySelector('[data-fixed]').innerHTML = fixedChips();
    el.querySelector('[data-fixed-list]').innerHTML = fixedList();
    setFootSum(fixedFootText());
    bindOpenFixed(el);
    if (focusKey) {
      const it = el.querySelector(`[data-fx="${CSS.escape(focusKey)}"]`);
      if (it) {
        it.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        const target = focusName ? it.querySelector('[data-fname]') : it.querySelector('[data-famt]');
        if (focusName || window.matchMedia('(hover: hover)').matches) { try { target?.focus({ preventScroll: true }); } catch { /* bỏ qua */ } }
      }
    }
  }
  function bindOpenFixed(el) {
    fxPicker = null;
    const it = el.querySelector('[data-fx]'); if (!it) return;
    const r = rowByKey(it.dataset.fx); if (!r) return;
    bindMoneyInput(it.querySelector('[data-famt]'), (n) => { r.amount = n; refreshFixedSummary(el); });
    fxPicker = mountSchedulePicker(it.querySelector('[data-fsched]'), r, { compact: true, type: 'chi', name: fxName(r), onChange: (s) => { Object.assign(r, s); refreshFixedSummary(el); } });
    it.querySelector('[data-fname]')?.addEventListener('input', (e) => { r.name = e.target.value.trim(); it.querySelector('.ob-fx__name').textContent = fxName(r); });
    it.querySelector('[data-fwho]')?.addEventListener('click', (e) => { const b = e.target.closest('[data-w]'); if (!b) return; r.forWho = b.dataset.w; it.querySelectorAll('[data-fwho] [data-w]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
    it.querySelector('[data-facc]')?.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; r.accountId = b.dataset.a; it.querySelectorAll('[data-a]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
    it.querySelector('[data-frem]')?.addEventListener('click', (e) => { const b = e.target.closest('[data-rd]'); if (!b) return; r.remindDaysBefore = Number(b.dataset.rd); it.querySelectorAll('[data-rd]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
    it.querySelector('[data-famt]').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); closeOpenFixed(el); } });
    it.querySelector('[data-fname]')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); it.querySelector('[data-famt]')?.focus(); } });
  }
  function refreshFixedSummary(el) {
    setFootSum(fixedFootText());
    const old = el.querySelector('.ob-fx-sum'); if (!old) return;
    const t = document.createElement('div'); t.innerHTML = fixedSummaryHTML();
    if (t.firstElementChild) old.replaceWith(t.firstElementChild);
  }
  function readOpenFixed(el) {
    const it = el?.querySelector?.('[data-fx]'); if (!it) return;
    const r = rowByKey(it.dataset.fx); if (!r) return;
    r.amount = parseMoney(it.querySelector('[data-famt]').value);
    const nm = it.querySelector('[data-fname]'); if (nm) r.name = nm.value.trim();
    if (fxPicker) Object.assign(r, fxPicker.get());
    const sd = it.querySelector('[data-fstart]')?.value; const ed = it.querySelector('[data-fend]');
    if (sd) r.startDate = sd; if (ed) r.endDate = ed.value || null;
  }
  function closeOpenFixed(el) { readOpenFixed(el); st.openFixed = null; redrawFixed(el, null); }
  function removeFixedRow(r) {
    if (r.recId) st.removedRec.add(r.recId);
    st.fixed = st.fixed.filter((x) => x !== r);
    if (st.openFixed === r.key) st.openFixed = null;
  }
  /** Nhân bản dòng: giữ lịch, hạng mục, ví, nhắc; xóa số tiền và tên (AC-I8). Chèn sau dòng cuối của nhóm. */
  function cloneRow(r) {
    const c = { ...r, key: newKey('f'), recId: null, name: '', amount: 0, forWho: null };
    const rows = rowsOf(r.templateId); const last = rows[rows.length - 1];
    st.fixed.splice(st.fixed.indexOf(last) + 1, 0, c);
    return c;
  }
  function onFixedClick(el, e) {
    const del = e.target.closest('[data-fx-del]');
    if (del) {
      readOpenFixed(el);
      const r = rowByKey(del.dataset.fxDel); if (!r) return;
      const i = st.fixed.indexOf(r); const nm = fxName(r);
      removeFixedRow(r); redrawFixed(el, null);
      ui.toast(`Đã bỏ “${nm}”`, { action: 'Hoàn tác', duration: 4000, onAction: () => { if (r.recId) st.removedRec.delete(r.recId); st.fixed.splice(i, 0, r); redrawFixed(el, null); } });
      return;
    }
    const grp = e.target.closest('[data-fx-grp]');
    if (grp) { readOpenFixed(el); const t = grp.dataset.fxGrp; const wasOpen = st.openGroup === t || rowsOf(t).some((r) => r.key === st.openFixed); st.openFixed = null; st.openGroup = wasOpen ? null : t; redrawFixed(el, null); return; }
    const op = e.target.closest('[data-fx-open]');
    if (op) { readOpenFixed(el); st.openFixed = op.dataset.fxOpen; st.openGroup = rowByKey(st.openFixed)?.templateId || null; redrawFixed(el, st.openFixed); return; }
    if (e.target.closest('[data-fx-done]')) { closeOpenFixed(el); return; }
    const cnt = e.target.closest('[data-fx-count]');
    if (cnt) {
      readOpenFixed(el);
      const r = rowByKey(el.querySelector('[data-fx]')?.dataset.fx); if (!r) return;
      const n = Number(cnt.dataset.fxCount);
      st.askedCount.add(r.templateId);
      for (let i = 1; i < n; i++) cloneRow(r);
      st.openGroup = r.templateId; st.openFixed = r.key;
      redrawFixed(el, r.key, { focusName: n > 1 });
      if (n >= 5) ui.toast('Có hơn 5 hợp đồng thì bấm “Thêm hợp đồng nữa” nhé', { duration: 3500 });
      return;
    }
    const cl = e.target.closest('[data-fx-clone]');
    if (cl) {
      readOpenFixed(el);
      const r = rowByKey(el.querySelector('[data-fx]')?.dataset.fx); if (!r) return;
      st.askedCount.add(r.templateId);
      const c = cloneRow(r); st.openFixed = c.key; st.openGroup = r.templateId;
      redrawFixed(el, c.key, { focusName: true });
      return;
    }
    const cll = e.target.closest('[data-fx-clone-last]');
    if (cll) {
      readOpenFixed(el);
      const rows = rowsOf(cll.dataset.fxCloneLast); if (!rows.length) return;
      const c = cloneRow(rows[rows.length - 1]); st.openFixed = c.key; st.openGroup = c.templateId;
      redrawFixed(el, c.key, { focusName: true });
      return;
    }
    const okb = e.target.closest('[data-fx-ok]');
    if (okb) { readOpenFixed(el); st.fxChecked.add(okb.dataset.fxOk); redrawFixed(el, null); return; }
    const sf = e.target.closest('[data-fx-setfq]');
    if (sf) {
      readOpenFixed(el);
      const r = rowByKey(sf.dataset.id);
      if (r) { Object.assign(r, toSchedule(sf.dataset.fxSetfq, { day: r.day, month: ((new Date().getMonth() + 1) % 12) + 1, startDate: r.startDate })); st.fxChecked.add(r.key); }
      redrawFixed(el, null);
      if (r) ui.toast(`Đã đổi “${fxName(r)}” sang ${sched.label(r).split(' · ')[0].toLowerCase()}`, { type: 'ok' });
      return;
    }
    const ed = e.target.closest('[data-fx-edit]');
    if (ed) { readOpenFixed(el); addCustomFixed(el, ed.dataset.fxEdit); }
  }
  /** Sheet thêm/sửa khoản tự đặt: tên (gõ hoặc nói), biểu tượng, hạng mục (hoặc tạo mới). Xong thì mở khoản đó để nhập số tiền, chu kỳ. */
  function addCustomFixed(el, editTid = null) {
    const cur = editTid ? st.customMeta[editTid] : null;
    const f = { name: cur?.name || '', icon: cur?.icon || '📌', categoryId: cur?.categoryId || 'khac-chi' };
    const cats = () => store.categories('chi', { visible: true }).filter((c) => c.id !== 'tiet-kiem');
    const catChips = () => `${cats().map((c) => `<button type="button" class="chip" data-cat="${esc(c.id)}" aria-pressed="${c.id === f.categoryId}">${esc(c.icon)} ${esc(c.name)}</button>`).join('')}
      <button type="button" class="chip chip--add" data-newcat>${icon('plus', 16)} Hạng mục mới</button>`;
    const canTalk = voice.isSupported?.();
    const sh = ui.sheet({
      title: editTid ? 'Sửa khoản cố định' : 'Thêm khoản cố định',
      content: `<div class="field"><label for="fx-name">Tên khoản</label>
          <div class="ob-fx-name"><input id="fx-name" class="input" maxlength="40" placeholder="VD: Tiền học đàn, Phí chung cư" value="${esc(f.name)}" autocomplete="off" enterkeyhint="done">
          ${canTalk ? `<button type="button" class="icon-btn ob-fx-name__mic" data-talk aria-label="Nói tên khoản">${icon('mic', 20)}</button>` : ''}</div></div>
        <p class="field-label">Biểu tượng</p>
        <div class="set-emoji-row set-emoji-row--wrap ob-fx-emoji" role="radiogroup" aria-label="Biểu tượng">${[...new Set([f.icon, ...FIXED_ICONS])].map((e) => `<button type="button" role="radio" data-e="${esc(e)}" aria-pressed="${e === f.icon}" aria-checked="${e === f.icon}">${esc(e)}</button>`).join('')}</div>
        <p class="field-label">Thuộc hạng mục</p>
        <div class="chips ob-fx-cats" data-cats>${catChips()}</div>
        <div class="sheet__actions"><button type="button" class="btn btn--primary btn--block" data-ok>${editTid ? 'Lưu' : 'Thêm và nhập số tiền'}</button></div>`,
    });
    const b = sh.body; const nameI = b.querySelector('#fx-name');
    b.addEventListener('click', (e) => {
      const em = e.target.closest('[data-e]');
      if (em) { f.icon = em.dataset.e; b.querySelectorAll('[data-e]').forEach((x) => { x.setAttribute('aria-pressed', String(x === em)); x.setAttribute('aria-checked', String(x === em)); }); return; }
      const c = e.target.closest('[data-cat]');
      if (c) { f.categoryId = c.dataset.cat; b.querySelectorAll('[data-cat]').forEach((x) => x.setAttribute('aria-pressed', String(x === c))); return; }
      if (e.target.closest('[data-newcat]')) {
        openCategoryEditor(ctx, { kind: 'chi', onSaved: (cat) => { f.categoryId = cat.id; b.querySelector('[data-cats]').innerHTML = catChips(); } });
        return;
      }
      if (e.target.closest('[data-talk]')) talkName(b.querySelector('[data-talk]'));
    });
    let stop = null;
    function talkName(btn) {
      if (stop) { stop(); return; }
      btn.classList.add('is-on'); btn.setAttribute('aria-label', 'Dừng nghe');
      const prev = nameI.value;
      try {
        const h = voice.listen({
          onPartial: (t) => { if (t) nameI.value = t; },
          onError: (code, msg) => { ui.toast(msg || 'Chưa nghe được, bạn gõ giúp nhé', { type: 'err' }); },
          onEnd: (t) => {
            nameI.value = (t || prev).trim().replace(/^./, (x) => x.toUpperCase()).slice(0, 40);
            btn.classList.remove('is-on'); btn.setAttribute('aria-label', 'Nói tên khoản'); stop = null;
          },
        });
        stop = () => { try { h?.stop?.(); } catch { /* bỏ qua */ } };
      } catch { btn.classList.remove('is-on'); ui.toast('Chưa dùng được micro, bạn gõ giúp nhé', { type: 'err' }); }
    }
    const ok = () => {
      const nm = nameI.value.trim();
      if (!nm) { ui.toast('Nhập tên khoản nhé', { type: 'err' }); nameI.focus(); return; }
      const same = groupIds().find((t) => t !== editTid && tMeta(t).name.toLowerCase() === nm.toLowerCase());
      if (same) { ui.toast(`Đã có “${tMeta(same).name}” trong danh sách`, { type: 'err' }); return; }
      stop?.();
      if (editTid) Object.assign(st.customMeta[editTid], { name: nm, icon: f.icon, categoryId: f.categoryId });
      else {
        let tid = `custom:${slugOf(nm)}`; if (st.customMeta[tid]) tid += `-${Date.now().toString(36)}`;
        st.customMeta[tid] = { name: nm, icon: f.icon, categoryId: f.categoryId };
        const r = { key: newKey('f'), templateId: tid, recId: null, name: '', forWho: null, amount: 0, ...toSchedule('month', { day: 5 }), accountId: null, remindDaysBefore: null, type: 'chi', active: true };
        st.fixed.push(r); st.openFixed = r.key; st.openGroup = tid;
      }
      sh.close();
      redrawFixed(el, st.openFixed);
    };
    b.querySelector('[data-ok]').addEventListener('click', ok);
    nameI.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
    if (!editTid) setTimeout(() => { try { nameI.focus({ preventScroll: true }); } catch { /* bỏ qua */ } }, 320);
  }
  function saveFixed() {
    // khoản đã lưu mà giờ bỏ: chưa ghi lần nào thì xoá, đã ghi thì tắt để giữ lịch sử
    for (const id of st.removedRec) {
      const r = D.recurring(id); if (!r) continue;
      if (r.lastLoggedDue) D.saveRecurring({ ...r, active: false }); else D.deleteRecurring(id);
    }
    st.removedRec.clear();
    const rem = store.settings().reminders?.daysBefore ?? 2;
    for (const r of [...st.fixed]) {
      const c = tMeta(r.templateId); if (!c) continue;
      const prev = r.recId ? D.recurring(r.recId) : null;
      const saved = D.saveRecurring({
        ...(prev || {}), type: 'chi', templateId: r.templateId, name: fxName(r), kind: c.kind || 'bill', amount: n0(r.amount), amountVaries: !!c.amountVaries || !n0(r.amount), categoryId: c.categoryId,
        ...(c.custom ? { icon: c.icon } : {}),
        accountId: r.accountId || prev?.accountId || defAcc(), forWho: r.forWho ?? (['nha-cua', 'hoa-don'].includes(c.categoryId) ? 'ca-nha' : (prev?.forWho ?? null)), necessity: prev?.necessity || 'thiet-yeu',
        ...pickSchedule(r), remindDaysBefore: r.remindDaysBefore ?? prev?.remindDaysBefore ?? (['bao-hiem', 'hoc-phi'].includes(r.templateId) ? Math.max(7, rem) : rem),
        autoLog: prev?.autoLog || 'ask', lastLoggedDue: prev?.lastLoggedDue ?? null, skipped: prev?.skipped || [], usage: prev?.usage ?? null, usageAskedAt: prev?.usageAskedAt ?? null, active: true,
      });
      r.recId = saved?.id || r.recId;
    }
  }
  /** Tổng khoản cố định quy ra tháng (cho thẻ tổng, màn hoàn tất). */
  function fixedMonthly() { return Math.round(st.fixed.reduce((a, r) => a + pm(r), 0)); }

  function riskAssume() { const r = D.profile()?.riskProfile; return r && RISK_RETURN[r] ? { returnRate: RISK_RETURN[r] } : null; }
  function goalMini() {
    const b = buildGoal(st.goalType, st.goalInputs, riskAssume(), st.income);
    if (!b.result) return '';
    return `<div class="card card--hero ob-result"><p class="ob-result__label">Mỗi tháng cần để dành</p><p class="ob-result__big money">${esc(money(b.monthlySaving))}</p>
      <p class="ob-result__exact">để có ${esc(moneyShort(b.targetAmount))}${b.targetDate ? ` vào ${esc(b.targetDate.slice(5))}/${esc(b.targetDate.slice(0, 4))}` : ''}${b.result.type === 'du-hoc' ? ' (năm học đầu và dự phòng)' : ''}</p>${goalLaterHTML(b.result)}</div>
      ${goalWarnHTML(st.goalType, b.result, st.income)}
      <details class="collapse ob-how"><summary>Xem cách tính</summary>${goalHowHTML(st.goalType, b.result, st.income)}</details>`;
  }
  function saveGoal() {
    if (!st.goalType || st.goalType === 'tu-do') return;
    const g = goalV2(st.goalType, st.goalInputs || defaultInputs(st.goalType, { income: st.income, area: D.profile()?.area }), riskAssume(), st.income, st.goalId ? { id: st.goalId } : { priority: 1 });
    const saved = D.saveGoal(g); st.goalId = saved?.id || st.goalId;
    store.saveSettings({ goal: buildGoal(st.goalType, st.goalInputs, riskAssume(), st.income) });
  }

  function splitDetail(presets) {
    if (st.split === 'budgets') {
      if (!st.budgetRows.length) return '<p class="hint">Chưa có câu trả lời thói quen nên Kipi dùng công thức 50/30/20 trước. Bạn đặt hạn mức sau trong Cài đặt.</p>';
      return `<p class="field-label">Hạn mức gợi ý mỗi tháng <span class="muted">(giả định tham khảo, sửa được)</span></p>
        <div class="card card--flush">${st.budgetRows.map((b, i) => { const c = store.category(b.refId); return `<div class="row ob-brow"><span class="row__main"><span class="row__title">${esc(c ? `${c.icon} ${c.name}` : b.refId)}</span><span class="row__sub">${esc(b.why)}</span></span>
          <span class="pf-money ob-bamt"><input class="input num" data-bamt="${i}" inputmode="numeric" value="${fmtMoneyInput(b.amount)}" aria-label="Hạn mức ${esc(c?.name || '')}"><span>đ</span></span></div>`; }).join('')}</div>`;
    }
    if (st.split === 'custom') {
      const mine = store.formulas().filter((f) => !f.builtin);
      return mine.length ? `<p class="hint">Đang dùng: <b>${esc(store.activeFormula().name)}</b></p><button class="btn btn--soft btn--sm" data-open-custom>Sửa công thức</button>` : '<button class="btn btn--soft btn--block" data-open-custom>Mở trình tạo công thức</button>';
    }
    const goal = D.goals({ status: 'active' })[0];
    const sug = suggestFormula(st.goalType || 'tu-do', { monthlyIncome: st.income, monthlySaving: goal?.monthlyNeed || 0, categories: store.categories() });
    return `${[{ ...sug, id: 'suggest' }, ...presets].map((f) => `<button class="ob-fcard ob-fcard--compact" data-fid="${esc(f.id)}" aria-pressed="${st.presetId === f.id}">
      <span class="ob-fcard__top"><b>${esc(f.name)}</b>${f.author ? `<small>${esc(f.author)}</small>` : ''}<span class="ob-fcard__check">${icon('check', 16)}</span></span>${formulaBarHTML(f, st.income)}</button>`).join('')}`;
  }
  function readBudgetRows(el) {
    el?.querySelectorAll?.('[data-bamt]').forEach((i) => { const b = st.budgetRows[Number(i.dataset.bamt)]; if (b) b.amount = parseMoney(i.value); });
  }
  function openCustom() {
    const goal = D.goals({ status: 'active' })[0];
    const sug = suggestFormula(st.goalType || 'tu-do', { monthlyIncome: st.income, monthlySaving: goal?.monthlyNeed || 0, categories: store.categories() });
    const act = store.activeFormula();
    const base = !act.builtin ? act : { ...sug, name: st.name ? `Công thức của ${st.name}` : 'Công thức của tôi', author: st.name, description: '' };
    openEditorOverlay(ctx, base, { title: 'Công thức của tôi', onSaved: (f) => { store.saveSettings({ activeFormulaId: f.id }); draw('none'); } });
  }
  function saveSplit() {
    if (st.split === 'budgets') {
      const ex = D.budgets();
      for (const b of st.budgetRows || []) {
        if (!b.amount) continue;
        const cur = ex.find((x) => x.scope === 'category' && x.refId === b.refId);
        D.saveBudget(cur ? { ...cur, amount: b.amount } : { scope: 'category', refId: b.refId, amount: b.amount, period: 'month', rollover: false });
      }
    } else if (st.split === 'preset') {
      let id = st.presetId;
      if (id === 'suggest') {
        const goal = D.goals({ status: 'active' })[0];
        const saved = store.saveFormula(suggestFormula(st.goalType || 'tu-do', { monthlyIncome: st.income, monthlySaving: goal?.monthlyNeed || 0, categories: store.categories() }));
        id = saved.id;
      }
      if (id && store.formula(id)) store.saveSettings({ activeFormulaId: id });
    }
  }

  // ---------------- điều khiển
  let cur = null; let curEl = null;
  function draw(direction = dir) {
    const list = steps();
    idx = Math.min(idx, list.length - 1);
    const key = list[idx];
    cur = S[key]();
    const el = document.createElement('section');
    el.className = `ob-step ob-step--${key}` + (direction === 'none' ? '' : ` is-in-${direction}`);
    el.innerHTML = cur.html;
    stage.querySelectorAll('.ob-step').forEach((old) => {
      if (direction === 'none' || old.classList.contains('is-leaving')) { old.remove(); return; }
      old.classList.add('is-leaving', `is-out-${direction}`); old.setAttribute('aria-hidden', 'true'); old.inert = true;
      setTimeout(() => old.remove(), 360);
    });
    stage.append(el); curEl = el;
    cur.bind?.(el);
    el.querySelectorAll('input').forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !i.closest('form')) { e.preventDefault(); goNext(); } }));
    if (key !== 'fixed' && key !== 'income') setFootSum('');
    nextBtn.textContent = cur.label || 'Tiếp tục';
    altBox.innerHTML = cur.alt || '';
    backBtn.style.visibility = idx === 0 ? 'hidden' : 'visible';
    laterBtn.hidden = key === 'welcome' || key === 'done';
    root.querySelector('.ob').dataset.step = key;
    root.querySelector('.ob').classList.toggle('brand-splash', key === 'welcome'); // màn chào nền Rừng đêm (D, NT-16)
    updateProgress();
    if (cur.focus && direction !== 'none' && window.matchMedia('(hover: hover)').matches) setTimeout(() => el.querySelector(cur.focus)?.focus({ preventScroll: true }), 300);
    window.scrollTo(0, 0);
  }
  function updateProgress() {
    const list = steps();
    const p = Math.round((idx / (list.length - 1)) * 100);
    bar.querySelector('span').style.width = p + '%';
    bar.setAttribute('aria-valuenow', String(p));
    bar.style.visibility = idx === 0 ? 'hidden' : 'visible';
  }
  function advance() {
    if (steps()[idx] === 'done') return;
    idx = Math.min(idx + 1, steps().length - 1); dir = 'fwd'; draw('fwd');
  }
  function goNext() {
    let ok;
    try { ok = cur?.next?.(curEl); } catch (e) { console.error(e); }
    if (ok === false) return;
    if (steps()[idx] === 'done') return;
    advance();
  }
  function later() {
    const key = steps()[idx];
    if (key === 'goal') { st.goalType = null; st.goalInputs = null; }
    advance();
  }
  function goBack() { if (idx === 0) return; idx -= 1; dir = 'back'; draw('back'); }

  function finish() {
    const s = store.settings();
    const patch = { onboarded: true };
    if (!store.formula(s.activeFormulaId)) patch.activeFormulaId = 'preset-50-30-20';
    store.saveSettings(patch);
    ui.vibrate?.([10, 40, 10]);
    navigate('home');
  }
  /**
   * NT-35: mic ở màn Xong — 1 chạm là nghe. Đổi màn bằng replaceState + phát hashchange đồng bộ (router dọn sheet ngay lúc đó),
   * rồi mở ghi nhận trong cùng lần chạm để trình duyệt cho phép bật mic. Không có capture sẵn thì quay về cách cũ.
   */
  function finishAndListen() {
    const s = store.settings();
    const patch = { onboarded: true };
    if (!store.formula(s.activeFormulaId)) patch.activeFormulaId = 'preset-50-30-20';
    store.saveSettings(patch);
    if (!capMod?.openCapture) { navigate('home'); setTimeout(() => ui.emit('capture:voice'), 250); return; }
    try {
      history.replaceState(history.state, '', '#/home');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } catch { navigate('home'); }
    capMod.openCapture({ store, ui, navigate, params: {} }, 'voice');
  }
  async function demo() {
    try {
      let res = await fetch('./data/demo.json').catch(() => null);
      if (!res?.ok) res = await fetch('./tests/fixtures/state-v2.json'); // dự phòng khi bản dựng chưa có data/demo.json
      if (!res.ok) throw new Error(res.status);
      store.enterDemo(await res.json());
      ui.toast('Đang xem dữ liệu mẫu. Thoát trong Cài đặt khi muốn bắt đầu thật', { duration: 5000 });
      navigate('home');
    } catch (e) { console.warn(e); ui.toast('Chưa tải được dữ liệu mẫu', { type: 'err' }); }
  }

  nextBtn.addEventListener('click', goNext);
  backBtn.addEventListener('click', goBack);
  laterBtn.addEventListener('click', later);
  altBox.addEventListener('click', (e) => { if (e.target.closest('[data-demo]')) demo(); if (e.target.closest('[data-try-mic]')) finishAndListen(); });

  draw('none');
  return () => { document.querySelector('.fx-overlay')?.remove(); document.documentElement.classList.remove('fx-lock'); };
}
