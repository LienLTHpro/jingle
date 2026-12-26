// Khởi tạo lần đầu — dạng trò chuyện, mỗi màn một câu hỏi, lưu dần từng bước.
// Cũng export phần giao diện mục tiêu (câu hỏi + kết quả) để trang Cài đặt dùng lại.
import { escapeHTML, money, moneyShort } from '../format.js';
import { icon } from '../ui.js';
import { GOAL_TYPES } from '../data/presets.js';
import { GOAL_QUESTIONS, defaultInputs, planGoal, summarizePlan, suggestFormula, suggestBudgets, DISCLAIMER, withAssumptions, RISK_RETURN, questionChips, adjustInputs } from '../goals.js';
import { bindMoneyInput, fmtMoneyInput, parseMoney, formulaBarHTML, formulaLegendHTML, openEditorOverlay } from './formulas.js';
import { data as pfData, COMMON_FIXED, ymd, FIXED_FREQS, fixedFreqOf, fixedSchedule } from './pf-kit.js';
import { HABIT_QS } from './profile.js';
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
const FREQ_DIV = { month: 1, ky: 6, quarter: 3, year: 12 };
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
const n0 = (v) => Number(v) || 0;

export function render(root, ctx) {
  const { store, ui, navigate, params } = ctx;
  const D = pfData(store);
  const s0 = store.settings();
  const p0 = D.profile() || {};
  const mems0 = D.members();
  const accs0 = D.accounts({ includeArchived: true });
  const inc0 = (p0.incomes || []).find((x) => x.kind === 'luong') || (p0.incomes || [])[0] || null;
  const st = {
    name: s0.name || '',
    house: new Set([...(p0.livesAlone ? ['mot-minh'] : []), ...mems0.filter((m) => !m.isSelf).map((m) => (m.relation === 'ong-ba' ? 'bo-me' : ['vo-chong', 'con', 'bo-me'].includes(m.relation) ? m.relation : 'khac'))]),
    spouse: mems0.find((m) => m.relation === 'vo-chong') || null,
    parents: mems0.find((m) => m.relation === 'bo-me') || null,
    kids: mems0.filter((m) => m.relation === 'con').map((m) => ({ id: m.id, name: m.name, year: m.birthYear || '' })),
    income: inc0 ? n0(inc0.amount) : n0(s0.monthlyIncome), payday: inc0?.day ?? 5, incomeId: inc0?.id || null,
    wallets: new Map(accs0.filter((a) => !a.archived).map((a) => [WALLETS.some((w) => w.id === a.kind) ? a.kind : a.id, { id: a.id, bal: n0(a.openingBalance) }])),
    fixed: new Map(), openFixed: null,
    habits: { ...(p0.habits || {}) },
    goalType: null, goalInputs: null, goalId: null,
    split: 'budgets', presetId: null, budgetRows: null,
  };
  // dữ liệu mới tinh: chỉ chọn sẵn tiền mặt + ngân hàng
  const fresh = !accs0.some((a) => n0(a.openingBalance)) && !store.transactions({ includeTransfers: true }).length;
  if (fresh || !st.wallets.size) { st.wallets.clear(); WALLETS.slice(0, 2).forEach((w) => { const a = accs0.find((x) => x.kind === w.id); st.wallets.set(w.id, { id: a?.id || null, bal: 0 }); }); }
  // khoản cố định đã tạo trước (quay lại khởi tạo) → giữ để không tạo trùng
  // 2.2: khoản tự thêm (không có trong gợi ý) cũng nạp lại, khoá 'r:<id>'; khoản hằng tuần để nguyên ở màn Định kỳ
  st.removedRec = new Set();
  D.recurrings().forEach((r) => {
    if (r.type === 'thu' || r.freq === 'week' || r.active === false) return;
    const c = COMMON_FIXED.find((x) => x.name === r.name);
    const m = r.month || (r.startDate ? Number(r.startDate.slice(5, 7)) : null);
    const v = { amount: n0(r.amount), day: r.day, recId: r.id, freq: fixedFreqOf(r), month: m };
    if (c) st.fixed.set(c.id, v);
    else st.fixed.set(`r:${r.id}`, { ...v, custom: true, name: r.name, icon: r.icon || store.category(r.categoryId)?.icon || '📌', categoryId: r.categoryId || 'khac-chi' });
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
      alt: D.hasEnterDemo ? '<button class="btn btn--ghost btn--block" data-demo>Xem thử với dữ liệu mẫu</button>' : '',
      html: `<div class="ob-welcome">
        <div class="brand-splash__logo ob-splash-logo"><img src="./icons/icon.svg" alt="" width="120" height="120"></div>
        <h1 class="brand-splash__title ob-splash-title">${esc(BRAND.name)}</h1>
        ${BRAND.slogan ? `<p class="brand-splash__tagline ob-splash-tag">${esc(BRAND.slogan)}</p>` : ''}
        <ul class="ob-perks">
          <li><span>🗣️</span>Nói “ăn phở 50k” là ghi xong</li>
          <li><span>🔔</span>Nhắc trước hạn tiền nhà, học phí</li>
          <li><span>💡</span>Biết tiền đi đâu, nên bớt khoản nào</li>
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
      html: `${head('💼', `${st.name ? esc(st.name) + ' ơi, thu' : 'Thu'} nhập mỗi tháng khoảng bao nhiêu?`, 'Gồm lương và thu nhập thêm, số gần đúng là được.')}
        <label class="ob-money"><input class="ob-money__input num" data-income inputmode="numeric" placeholder="0" value="${fmtMoneyInput(st.income)}" enterkeyhint="next" aria-label="Thu nhập mỗi tháng"><span>đ</span></label>
        <p class="field-label ob-label">Nhận vào ngày</p>
        ${chipsHTML('payday', PAYDAYS.map((d) => ({ id: String(d), name: `Ngày ${d}` })), PAYDAYS.includes(st.payday) ? String(st.payday) : '')}
        <div class="ob-inline"><span class="muted small">Ngày khác:</span><input class="input ob-day" data-day inputmode="numeric" maxlength="2" placeholder="1–31" value="${PAYDAYS.includes(st.payday) || !st.payday ? '' : st.payday}" aria-label="Ngày nhận lương khác"></div>
        <p class="hint ob-hint">Có thêm thu nhập của vợ/chồng, lương hưu…? <a href="#/profile?section=incomes" data-more-income>Thêm sau trong Hồ sơ</a></p>`,
      bind: (el) => {
        bindMoneyInput(el.querySelector('[data-income]'), (n) => { st.income = n; });
        // rời khởi tạo để thêm nguồn thu: lưu bước này và đánh dấu đã khởi tạo để không bị đưa về màn Chào
        el.querySelector('[data-more-income]')?.addEventListener('click', () => { try { cur?.next?.(curEl); } catch (err) { console.warn(err); } store.saveSettings({ onboarded: true }); });
        onChips(el, 'payday', (v) => { st.payday = Number(v); el.querySelector('[data-day]').value = ''; });
        el.querySelector('[data-day]').addEventListener('input', (e) => {
          const d = parseInt(e.target.value, 10);
          if (d >= 1 && d <= 31) { st.payday = d; el.querySelectorAll('[data-chips="payday"] [data-v]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.v) === d))); }
        });
      },
      next: () => {
        if (!st.income) return;
        const list = [...(D.profile().incomes || [])];
        const item = { id: st.incomeId || `inc-${Date.now().toString(36)}`, name: 'Lương', kind: 'luong', amount: st.income, day: st.payday || null, variable: false, accountId: null, recurringId: null };
        const i = list.findIndex((x) => x.id === item.id);
        if (i >= 0) list[i] = { ...list[i], amount: item.amount, day: item.day }; else list.unshift(item);
        st.incomeId = item.id;
        D.saveProfile({ incomes: list });
        store.saveSettings({ monthlyIncome: list.reduce((a, x) => a + n0(x.amount), 0) });
      },
      focus: '[data-income]',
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
      html: `${head('🔁', 'Khoản cố định', 'Chọn khoản nhà mình có, kể cả khoản đóng theo kỳ, quý, năm. Số tiền bỏ trống được, Kipi sẽ nhắc trước hạn.')}
        <div class="chips ob-chips ob-fx-sug" data-fixed role="group" aria-label="Khoản gợi ý">${fixedChips()}</div>
        <div class="ob-fx" data-fixed-list>${fixedList()}</div>`,
      bind: (el) => {
        el.querySelector('[data-fixed]').addEventListener('click', (e) => {
          if (e.target.closest('[data-fx-add]')) { readOpenFixed(el); addCustomFixed(el); return; }
          if (e.target.closest('[data-fx-more]')) { st.fxMore = true; el.querySelector('[data-fixed]').innerHTML = fixedChips(); return; }
          const b = e.target.closest('[data-f]'); if (!b) return;
          readOpenFixed(el);
          const c = COMMON_FIXED.find((x) => x.id === b.dataset.f);
          if (st.fixed.has(c.id)) removeFixed(c.id);
          else {
            const fq = c.defaultFreq || 'month';
            st.fixed.set(c.id, { amount: 0, day: c.defaultDay, recId: null, freq: fq, month: fq === 'month' ? null : (c.id === 'hoc-phi' ? 9 : new Date().getMonth() + 1) });
            st.openFixed = c.id;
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
    rows.push(['income', '💼', 'Thu nhập', st.income ? `${money(st.income)}/tháng` : 'Chưa nhập']);
    const ws = [...st.wallets.entries()];
    const bal = ws.reduce((a, [k, v]) => a + (k === 'the-tin-dung' ? -n0(v?.bal) : n0(v?.bal)), 0);
    rows.push(['accounts', '👛', `${ws.length || 1} ví`, ws.some(([, v]) => n0(v?.bal)) ? `Đang có ${money(bal)}` : 'Chưa nhập số dư']);
    const nFx = fxIds().length; const { g, gg, fixed: m, goal } = doneNumbers();
    rows.push(['fixed', '🔁', nFx ? `${nFx} khoản cố định` : 'Khoản cố định', nFx ? (m ? `≈ ${money(m)}/tháng` : 'Chưa có số tiền') : 'Chưa có']);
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

  // ---------------- khoản cố định dạng danh sách co gọn (2.2): mỗi lúc chỉ 1 khoản mở để nhập
  const fxMeta = (id) => {
    const v = st.fixed.get(id); const c = COMMON_FIXED.find((x) => x.id === id);
    if (v?.custom) return { id, name: v.name, icon: v.icon || '📌', categoryId: v.categoryId || 'khac-chi', kind: 'bill', custom: true };
    return c ? { ...c, custom: false } : null;
  };
  const fxIds = () => [...st.fixed.keys()].filter((id) => fxMeta(id));
  const monthlyOfFx = (v) => n0(v.amount) / (FREQ_DIV[v.freq || 'month'] || 1);
  function freqText(v) {
    const d = v.day || 1; const dd = d >= 31 ? 'cuối tháng' : `ngày ${d}`;
    const f = v.freq || 'month';
    if (f === 'year') return `Hằng năm · ${d >= 31 ? 'cuối' : `ngày ${d}`}/${v.month || '?'}`;
    if (f === 'quarter') return `Hằng quý · ${dd}`;
    if (f === 'ky') return `Mỗi kỳ · ${v.month && d < 31 ? `ngày ${d}/${v.month}` : dd}`;
    return `Hằng tháng · ${dd}`;
  }
  const FX_FIRST = 9; // gợi ý hiện sẵn; còn lại sau nút "Gợi ý khác"
  function fixedChips() {
    const list = st.fxMore ? COMMON_FIXED : COMMON_FIXED.filter((c, i) => i < FX_FIRST || st.fixed.has(c.id));
    const rest = COMMON_FIXED.length - list.length;
    return `${list.map((c) => `<button type="button" class="chip" data-f="${c.id}" aria-pressed="${st.fixed.has(c.id)}">${c.icon} ${esc(c.name)}</button>`).join('')}
      ${rest > 0 ? `<button type="button" class="chip chip--ghost" data-fx-more aria-label="Xem ${rest} gợi ý khác">+${rest} gợi ý khác</button>` : ''}
      <button type="button" class="chip chip--add" data-fx-add>${icon('plus', 16)} Thêm khoản khác</button>`;
  }
  function fixedRowHTML(id) {
    const m = fxMeta(id); const v = st.fixed.get(id);
    if (st.openFixed === id) return fixedOpenHTML(id, m, v);
    return `<li class="ob-fx__item"><div class="row ob-fx__row">
        <button type="button" class="ob-fx__tap" data-fx-open="${esc(id)}" aria-label="Sửa ${esc(m.name)}: ${v.amount ? esc(money(v.amount)) : 'chưa có số tiền'}, ${esc(freqText(v))}">
          <span class="row__icon" aria-hidden="true">${esc(m.icon)}</span>
          <span class="row__main"><span class="row__title">${esc(m.name)}</span><span class="row__sub">${esc(freqText(v))}</span></span>
          <span class="row__end ob-fx__amt${v.amount ? '' : ' is-empty'}">${v.amount ? esc(money(v.amount)) : 'Chưa có số tiền'}</span>
        </button>
        <button type="button" class="icon-btn ob-fx__del" data-fx-del="${esc(id)}" aria-label="Bỏ ${esc(m.name)}">${icon('close', 18)}</button>
      </div></li>`;
  }
  function fixedOpenHTML(id, m, v) {
    const fq = v.freq || 'month';
    return `<li class="ob-fx__item is-open" data-fx="${esc(id)}">
      <div class="ob-fx__head"><span class="row__icon" aria-hidden="true">${esc(m.icon)}</span><span class="ob-fx__name">${esc(m.name)}</span>
        ${m.custom ? `<button type="button" class="btn btn--ghost btn--sm" data-fx-edit="${esc(id)}">Đổi tên</button>` : ''}
        <button type="button" class="icon-btn ob-fx__del" data-fx-del="${esc(id)}" aria-label="Bỏ ${esc(m.name)}">${icon('trash', 18)}</button></div>
      <label class="field-label" for="fx-amt-${esc(id)}">Số tiền mỗi lần đóng</label>
      <span class="pf-money ob-fx__money"><input id="fx-amt-${esc(id)}" class="input num" data-famt inputmode="numeric" placeholder="Bỏ trống nếu chưa rõ" value="${v.amount ? fmtMoneyInput(v.amount) : ''}"><span>đ</span></span>
      <p class="field-label ob-fx__lbl">Đóng</p>
      <div class="chips ob-fixed__freq" data-ffreq role="group" aria-label="Chu kỳ ${esc(m.name)}">${FIXED_FREQS.map((f) => `<button type="button" class="chip chip--sm" data-fq="${f.id}" aria-pressed="${fq === f.id}">${esc(f.name)}</button>`).join('')}</div>
      <div class="ob-fixed__when">
        <label class="ob-fixed__lbl">Ngày<input class="input ob-fixed__day" data-fday inputmode="numeric" maxlength="2" placeholder="1–31" value="${v.day || ''}" aria-label="Ngày đóng ${esc(m.name)}"></label>
        <label class="ob-fixed__lbl" data-fmonth-box ${fq === 'month' ? 'hidden' : ''}>Tháng<input class="input ob-fixed__day" data-fmonth inputmode="numeric" maxlength="2" placeholder="1–12" value="${v.month || ''}" aria-label="Tháng đóng ${esc(m.name)}"></label>
      </div>
      <button type="button" class="btn btn--soft btn--block ob-fx__done" data-fx-done>${icon('check', 18)} Xong</button>
    </li>`;
  }
  function fixedSummaryHTML() {
    const ids = fxIds(); if (!ids.length) return '';
    const vs = ids.map((id) => st.fixed.get(id));
    const total = Math.round(vs.reduce((a, v) => a + monthlyOfFx(v), 0));
    const noAmt = vs.filter((v) => !n0(v.amount)).length;
    const spread = vs.some((v) => (v.freq || 'month') !== 'month' && n0(v.amount));
    const pct = st.income > 0 ? Math.round((total / st.income) * 100) : null;
    const note = pct == null ? FIXED_NOTE.noIncome : pct > 50 ? FIXED_NOTE.heavy : pct >= 35 ? FIXED_NOTE.mid : FIXED_NOTE.light;
    // kiểm hợp lý (hội đồng R3): tổng > 80% thu nhập → hỏi lại khoản hằng tháng lớn nhất, 1 chạm, không chặn nút Tiếp tục
    const ask = suspectFixed(total);
    return `<div class="card ob-fx-sum" aria-live="polite">
      ${ask ? `<div class="ob-fx-ask" role="group" aria-label="Kiểm tra chu kỳ">
        <p class="ob-fx-ask__q">Khoản <b>${esc(fxMeta(ask).name)}</b> ${esc(money(st.fixed.get(ask).amount))} có phải đóng <b>hằng tháng</b> không?</p>
        <div class="chips"><button type="button" class="chip" data-fx-ok="${esc(ask)}">Đúng, hằng tháng</button>${['ky', 'quarter', 'year'].map((f) => `<button type="button" class="chip" data-fx-setfq="${f}" data-id="${esc(ask)}">${esc(FIXED_FREQS.find((x) => x.id === f).name)}</button>`).join('')}</div>
      </div>` : ''}
      <p class="ob-fx-sum__label">Khoản cố định mỗi tháng</p>
      <p class="ob-fx-sum__big money">${esc(money(total))}</p>
      <div class="kpi-row ob-fx-sum__kpis">
        <div class="kpi"><span class="kpi__label">Số khoản</span><span class="kpi__value">${ids.length}</span></div>
        <div class="kpi"><span class="kpi__label">So với thu nhập</span><span class="kpi__value">${pct == null ? '—' : `${pct}%`}</span></div>
      </div>
      <p class="ob-fx-sum__note">${esc(note)}</p>
      ${spread || noAmt ? `<p class="ob-fx-sum__foot">${[spread ? 'Khoản theo kỳ, quý, năm đã chia đều ra tháng.' : '', noAmt ? `${noAmt} khoản chưa có số tiền, chưa tính vào tổng.` : ''].filter(Boolean).join(' ')}</p>` : ''}
    </div>`;
  }
  /** Khoản hằng tháng lớn nhất khi tổng cố định quy tháng > 80% thu nhập (có thể nhập nhầm chu kỳ), hoặc null. */
  function suspectFixed(total) {
    if (!(st.income > 0) || total <= st.income * 0.8) return null;
    st.fxChecked = st.fxChecked || new Set();
    const cand = fxIds().filter((id) => (st.fixed.get(id).freq || 'month') === 'month' && n0(st.fixed.get(id).amount) && !st.fxChecked.has(id))
      .sort((a, b) => n0(st.fixed.get(b).amount) - n0(st.fixed.get(a).amount));
    return cand[0] || null;
  }
  /** Dòng tổng gọn dính trên nút Tiếp tục. */
  function fixedFootText() {
    const ids = fxIds(); if (!ids.length) return '';
    const total = fixedMonthly(); const pct = st.income > 0 ? Math.round((total / st.income) * 100) : null;
    return `<span>${ids.length} khoản cố định</span><b class="money">≈ ${esc(moneyShort(total))}/tháng</b>${pct != null ? `<span class="ob-foot__pct">${pct}% thu nhập</span>` : ''}`;
  }
  function fixedList() {
    const ids = fxIds();
    if (!ids.length) return '<p class="hint ob-fx__empty">Chạm vào khoản gợi ý ở trên, hoặc “Thêm khoản khác”.</p>';
    return `<ul class="card card--flush ob-fx__list">${ids.map(fixedRowHTML).join('')}</ul>${fixedSummaryHTML()}`;
  }
  function redrawFixed(el, focusId) {
    el.querySelector('[data-fixed]').innerHTML = fixedChips();
    el.querySelector('[data-fixed-list]').innerHTML = fixedList();
    setFootSum(fixedFootText());
    bindOpenFixed(el);
    if (focusId) {
      const it = el.querySelector(`[data-fx="${CSS.escape(focusId)}"]`);
      if (it) {
        it.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        if (window.matchMedia('(hover: hover)').matches) setTimeout(() => it.querySelector('[data-famt]')?.focus({ preventScroll: true }), 250);
      }
    } else if (focusId === null) { /* không cuộn */ }
  }
  function bindOpenFixed(el) {
    const it = el.querySelector('[data-fx]'); if (!it) return;
    const v = st.fixed.get(it.dataset.fx); if (!v) return;
    bindMoneyInput(it.querySelector('[data-famt]'), (n) => { v.amount = n; refreshFixedSummary(el); });
    it.querySelector('[data-ffreq]').addEventListener('click', (e) => {
      const b = e.target.closest('[data-fq]'); if (!b) return;
      v.freq = b.dataset.fq;
      it.querySelectorAll('[data-fq]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const mb = it.querySelector('[data-fmonth-box]'); mb.hidden = v.freq === 'month';
      if (v.freq !== 'month' && !v.month) { v.month = new Date().getMonth() + 1; mb.querySelector('input').value = String(v.month); }
      refreshFixedSummary(el);
    });
    it.querySelectorAll('[data-fday], [data-fmonth]').forEach((i) => i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); closeOpenFixed(el); } }));
    it.querySelector('[data-famt]').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); it.querySelector('[data-fday]')?.focus(); } });
  }
  function refreshFixedSummary(el) {
    setFootSum(fixedFootText());
    const old = el.querySelector('.ob-fx-sum'); if (!old) return;
    const t = document.createElement('div'); t.innerHTML = fixedSummaryHTML();
    if (t.firstElementChild) old.replaceWith(t.firstElementChild);
  }
  function readOpenFixed(el) {
    const r = el.querySelector('[data-fx]'); if (!r) return;
    const v = st.fixed.get(r.dataset.fx); if (!v) return;
    v.amount = parseMoney(r.querySelector('[data-famt]').value);
    const d = parseInt(r.querySelector('[data-fday]').value, 10); v.day = d >= 1 && d <= 31 ? d : v.day;
    const m = parseInt(r.querySelector('[data-fmonth]')?.value, 10); if (m >= 1 && m <= 12) v.month = m;
  }
  function closeOpenFixed(el) { readOpenFixed(el); st.openFixed = null; redrawFixed(el, null); }
  function removeFixed(id) {
    const v = st.fixed.get(id);
    if (v?.recId) st.removedRec.add(v.recId);
    st.fixed.delete(id);
    if (st.openFixed === id) st.openFixed = null;
  }
  function onFixedClick(el, e) {
    const del = e.target.closest('[data-fx-del]');
    if (del) {
      readOpenFixed(el);
      const id = del.dataset.fxDel; const m = fxMeta(id); const snap = { ...st.fixed.get(id) };
      removeFixed(id); redrawFixed(el, null);
      ui.toast(`Đã bỏ “${m?.name || ''}”`, { action: 'Hoàn tác', duration: 4000, onAction: () => { if (snap.recId) st.removedRec.delete(snap.recId); st.fixed.set(id, snap); redrawFixed(el, null); } });
      return;
    }
    const op = e.target.closest('[data-fx-open]');
    if (op) { readOpenFixed(el); st.openFixed = op.dataset.fxOpen; redrawFixed(el, st.openFixed); return; }
    if (e.target.closest('[data-fx-done]')) { closeOpenFixed(el); return; }
    const okb = e.target.closest('[data-fx-ok]');
    if (okb) { readOpenFixed(el); st.fxChecked.add(okb.dataset.fxOk); redrawFixed(el, null); return; }
    const sf = e.target.closest('[data-fx-setfq]');
    if (sf) {
      readOpenFixed(el);
      const v = st.fixed.get(sf.dataset.id);
      if (v) { v.freq = sf.dataset.fxSetfq; if (!v.month) v.month = new Date().getMonth() + 1; st.fxChecked.add(sf.dataset.id); }
      redrawFixed(el, null);
      ui.toast(`Đã đổi “${fxMeta(sf.dataset.id)?.name}” sang ${FIXED_FREQS.find((x) => x.id === sf.dataset.fxSetfq).name.toLowerCase()}`, { type: 'ok' });
      return;
    }
    const ed = e.target.closest('[data-fx-edit]');
    if (ed) { readOpenFixed(el); addCustomFixed(el, ed.dataset.fxEdit); }
  }
  /** Sheet thêm/sửa khoản tự đặt: tên (gõ hoặc nói), biểu tượng, hạng mục (hoặc tạo mới). Xong thì mở khoản đó để nhập số tiền, chu kỳ. */
  function addCustomFixed(el, editId = null) {
    const cur = editId ? st.fixed.get(editId) : null;
    const f = { name: cur?.name || '', icon: cur?.icon || '📌', categoryId: cur?.categoryId || 'khac-chi' };
    const cats = () => store.categories('chi', { visible: true }).filter((c) => c.id !== 'tiet-kiem');
    const catChips = () => `${cats().map((c) => `<button type="button" class="chip" data-cat="${esc(c.id)}" aria-pressed="${c.id === f.categoryId}">${esc(c.icon)} ${esc(c.name)}</button>`).join('')}
      <button type="button" class="chip chip--add" data-newcat>${icon('plus', 16)} Hạng mục mới</button>`;
    const canTalk = voice.isSupported?.();
    const sh = ui.sheet({
      title: editId ? 'Sửa khoản cố định' : 'Thêm khoản cố định',
      content: `<div class="field"><label for="fx-name">Tên khoản</label>
          <div class="ob-fx-name"><input id="fx-name" class="input" maxlength="40" placeholder="VD: Tiền học đàn, Phí chung cư" value="${esc(f.name)}" autocomplete="off" enterkeyhint="done">
          ${canTalk ? `<button type="button" class="icon-btn ob-fx-name__mic" data-talk aria-label="Nói tên khoản">${icon('mic', 20)}</button>` : ''}</div></div>
        <p class="field-label">Biểu tượng</p>
        <div class="set-emoji-row set-emoji-row--wrap ob-fx-emoji" role="radiogroup" aria-label="Biểu tượng">${[...new Set([f.icon, ...FIXED_ICONS])].map((e) => `<button type="button" role="radio" data-e="${esc(e)}" aria-pressed="${e === f.icon}" aria-checked="${e === f.icon}">${esc(e)}</button>`).join('')}</div>
        <p class="field-label">Thuộc hạng mục</p>
        <div class="chips ob-fx-cats" data-cats>${catChips()}</div>
        <div class="sheet__actions"><button type="button" class="btn btn--primary btn--block" data-ok>${editId ? 'Lưu' : 'Thêm và nhập số tiền'}</button></div>`,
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
      const same = fxIds().find((id) => id !== editId && fxMeta(id).name.toLowerCase() === nm.toLowerCase());
      if (same) { ui.toast(`Đã có “${fxMeta(same).name}” trong danh sách`, { type: 'err' }); return; }
      stop?.();
      if (editId) Object.assign(st.fixed.get(editId), { name: nm, icon: f.icon, categoryId: f.categoryId });
      else {
        const id = `cx-${Date.now().toString(36)}`;
        st.fixed.set(id, { custom: true, name: nm, icon: f.icon, categoryId: f.categoryId, amount: 0, day: 5, recId: null, freq: 'month', month: null });
        st.openFixed = id;
      }
      sh.close();
      redrawFixed(el, st.openFixed);
    };
    b.querySelector('[data-ok]').addEventListener('click', ok);
    nameI.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
    if (!editId) setTimeout(() => { try { nameI.focus({ preventScroll: true }); } catch { /* bỏ qua */ } }, 320);
  }
  function saveFixed() {
    // khoản đã lưu mà giờ bỏ: chưa ghi lần nào thì xoá, đã ghi thì tắt để giữ lịch sử
    for (const rid of st.removedRec) {
      const r = D.recurring(rid); if (!r) continue;
      if (r.lastLoggedDue) D.saveRecurring({ ...r, active: false }); else D.deleteRecurring(rid);
    }
    st.removedRec.clear();
    const rem = store.settings().reminders?.daysBefore ?? 2;
    for (const id of fxIds()) {
      const v = st.fixed.get(id); const c = fxMeta(id);
      const prev = v.recId ? D.recurring(v.recId) : null;
      const sch = fixedSchedule(v.freq || 'month', v.day || c.defaultDay || 1, v.month);
      const sameSchedule = prev && fixedFreqOf(prev) === (v.freq || 'month') && Number(prev.day) === sch.day && (sch.freq === 'month' && sch.interval === 1 ? true : Number(prev.month || 0) === Number(sch.month || 0));
      const r = D.saveRecurring({
        ...(prev || {}), type: 'chi', name: c.name, kind: c.kind || 'bill', amount: v.amount, amountVaries: !!c.amountVaries || !v.amount, categoryId: c.categoryId,
        ...(c.custom ? { icon: c.icon } : {}),
        accountId: prev?.accountId || defAcc(), forWho: ['nha-cua', 'hoa-don'].includes(c.categoryId) ? 'ca-nha' : (prev?.forWho ?? null), necessity: 'thiet-yeu',
        freq: sch.freq, interval: sch.interval, day: sch.day, month: sch.month, startDate: sameSchedule && prev?.startDate ? prev.startDate : sch.startDate, endDate: null, remindDaysBefore: prev?.remindDaysBefore ?? rem,
        autoLog: prev?.autoLog || 'ask', lastLoggedDue: prev?.lastLoggedDue ?? null, skipped: prev?.skipped || [], usage: null, usageAskedAt: null, active: true,
      });
      v.recId = r?.id || v.recId;
    }
  }
  /** Tổng khoản cố định quy ra tháng (cho màn hoàn tất). */
  function fixedMonthly() { return Math.round(fxIds().reduce((a, id) => a + monthlyOfFx(st.fixed.get(id)), 0)); }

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
    if (key !== 'fixed') setFootSum('');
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
    try { cur?.next?.(curEl); } catch (e) { console.error(e); }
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
