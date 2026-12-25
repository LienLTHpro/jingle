// Khởi tạo lần đầu — dạng trò chuyện, mỗi màn một câu hỏi, lưu dần từng bước.
// Cũng export phần giao diện mục tiêu (câu hỏi + kết quả) để trang Cài đặt dùng lại.
import { escapeHTML, money, moneyShort } from '../format.js';
import { icon } from '../ui.js';
import { DEFAULT_SOURCES, GOAL_TYPES } from '../data/presets.js';
import { GOAL_QUESTIONS, defaultInputs, planGoal, summarizePlan, suggestFormula, DISCLAIMER, withAssumptions } from '../goals.js';
import { bindMoneyInput, fmtMoneyInput, parseMoney, formulaBarHTML, formulaLegendHTML, openEditorOverlay } from './formulas.js';

const esc = escapeHTML;
const goalOf = (id) => GOAL_TYPES.find((g) => g.id === id) || null;
const rid = () => 'src-' + Math.random().toString(36).slice(2, 8);

// ================================================================ UI mục tiêu dùng chung

/** Các ô câu hỏi của 1 mục tiêu. */
export function goalFieldsHTML(type, inputs = {}) {
  return (GOAL_QUESTIONS[type] || []).map((q) => {
    const v = inputs[q.key] ?? '';
    const isMoney = q.type === 'money';
    return `<div class="ob-q" data-q="${q.key}">
      <label class="ob-q__label" for="gq-${q.key}">${esc(q.label)}</label>
      <div class="ob-q__box">
        <input id="gq-${q.key}" class="input num ob-q__input" data-goal="${q.key}" data-type="${q.type}"
          ${isMoney ? 'inputmode="numeric"' : `inputmode="numeric" min="${q.min ?? 0}" max="${q.max ?? ''}"`}
          value="${isMoney ? fmtMoneyInput(Number(v) || 0) : esc(v)}" placeholder="${isMoney ? '0' : ''}" autocomplete="off">
        <span class="ob-q__unit">${isMoney ? 'đ' : esc(q.unit || '')}</span>
      </div>
      ${q.hint ? `<p class="hint">${esc(q.hint)}</p>` : ''}
      ${q.chips ? `<div class="chips ob-q__chips">${q.chips.map((c) => `<button class="chip" data-goal-chip="${q.key}" data-v="${c}" aria-pressed="${Number(v) === c}">${isMoney ? moneyShort(c) : `${c} ${esc(q.unit || '')}`}</button>`).join('')}</div>` : ''}
    </div>`;
  }).join('');
}

/** Gắn sự kiện cho các ô câu hỏi; cập nhật `inputs` tại chỗ rồi gọi onChange(). */
export function bindGoalFields(container, inputs, onChange) {
  container.querySelectorAll('[data-goal]').forEach((inp) => {
    const k = inp.dataset.goal;
    const sync = () => container.querySelectorAll(`[data-goal-chip="${k}"]`).forEach((c) => c.setAttribute('aria-pressed', String(Number(c.dataset.v) === inputs[k])));
    if (inp.dataset.type === 'money') bindMoneyInput(inp, (n) => { inputs[k] = n; sync(); onChange?.(); });
    else inp.addEventListener('input', () => { const n = parseFloat(String(inp.value).replace(',', '.')); inputs[k] = Number.isFinite(n) ? n : 0; sync(); onChange?.(); });
  });
  container.querySelectorAll('[data-goal-chip]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const k = chip.dataset.goalChip; const v = Number(chip.dataset.v);
      inputs[k] = v;
      const inp = container.querySelector(`[data-goal="${k}"]`);
      inp.value = inp.dataset.type === 'money' ? fmtMoneyInput(v) : String(v);
      container.querySelectorAll(`[data-goal-chip="${k}"]`).forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
      onChange?.();
    });
  });
}

/** Kết quả tính mục tiêu, dễ hiểu. */
export function goalResultHTML(type, result, income = 0) {
  const g = goalOf(type);
  if (!result) {
    return `<div class="card ob-result ob-result--simple"><div class="ob-result__art">${g?.icon || '⚖️'}</div>
      <p>Không sao cả! Khéo Chi sẽ giúp bạn tiêu cân đối mỗi tháng và để dành đều đặn. Khi có mục tiêu lớn, bạn đặt ở <b>Cài đặt</b> nhé.</p></div>`;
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
    </div>
    <ul class="ob-notes">${s.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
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

// ================================================================ màn khởi tạo

const ALL_STEPS = ['welcome', 'name', 'income', 'sources', 'goal', 'goalQ', 'goalResult', 'formula', 'reports', 'done'];

export function render(root, ctx) {
  const { store, ui, navigate, params } = ctx;
  const s0 = store.settings();
  const st = {
    name: s0.name || '',
    income: Number(s0.monthlyIncome) || 0,
    sources: (s0.sources && s0.sources.length ? s0.sources : DEFAULT_SOURCES).map((x) => ({ ...x })),
    selected: new Set((s0.sources && s0.sources.length ? s0.sources : DEFAULT_SOURCES).map((x) => x.id)),
    goalType: s0.goal?.type || null,
    goalInputs: s0.goal?.inputs ? { ...s0.goal.inputs } : null,
    formulaChoice: null,
    savedSuggestId: null,
    reports: { daily: false, weekly: true, monthly: true, reviews: [3, 6, 9, 12], ...(s0.reports || {}) },
  };
  // thêm các nguồn mặc định chưa có để người dùng chọn lại được
  DEFAULT_SOURCES.forEach((d) => { if (!st.sources.some((x) => x.id === d.id)) st.sources.push({ ...d }); });

  const steps = () => ALL_STEPS.filter((k) => !(['goalQ', 'goalResult'].includes(k) && (!st.goalType || st.goalType === 'tu-do')));
  let idx = Math.max(0, steps().indexOf(params.step === 'formula' ? 'formula' : 'welcome'));
  let dir = 'fwd';

  root.classList.add('ob-root');
  root.innerHTML = `<div class="ob">
    <div class="ob-top">
      <button class="icon-btn ob-back" data-back aria-label="Quay lại">${icon('back', 22)}</button>
      <div class="ob-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100"><span></span></div>
      <button class="ob-skip" data-skip>Bỏ qua, dùng mặc định</button>
    </div>
    <div class="ob-stage" aria-live="polite"></div>
    <div class="ob-foot"><button class="btn btn--primary btn--block ob-next" data-next>Tiếp tục</button></div>
  </div>`;
  const stage = root.querySelector('.ob-stage');
  const nextBtn = root.querySelector('[data-next]');
  const backBtn = root.querySelector('[data-back]');
  const bar = root.querySelector('.ob-progress');

  // ---------------- từng bước: { html, bind?, next?, label?, valid? }
  const S = {
    welcome: () => ({
      label: 'Bắt đầu',
      html: `<div class="ob-welcome">
        <div class="ob-logo" aria-hidden="true"><span class="ob-logo__mic">🎙️</span><span class="ob-logo__coin">🪙</span></div>
        <h1 class="ob-brand">Khéo Chi</h1>
        <p class="ob-tagline">Nói là ghi — tiêu khéo mỗi ngày</p>
        <ul class="ob-perks">
          <li><span>🗣️</span>Nói “ăn phở 50k” là ghi xong</li>
          <li><span>📊</span>Cuối tháng tự tổng kết</li>
          <li><span>💡</span>Gợi ý khoản nên bớt</li>
        </ul>
        <p class="ob-private">${icon('lock', 14)} Dữ liệu chỉ lưu trên máy của bạn</p>
      </div>`,
    }),

    name: () => ({
      html: `${head('👋', 'Mình gọi bạn là gì nhỉ?', 'Để Khéo Chi chào bạn mỗi ngày.')}
        <input class="input ob-big-input" data-name maxlength="30" placeholder="Tên hoặc biệt danh" value="${esc(st.name)}" autocomplete="nickname" enterkeyhint="next">`,
      bind: (el) => { const i = el.querySelector('[data-name]'); i.addEventListener('input', () => { st.name = i.value; }); },
      next: () => { st.name = st.name.trim(); store.saveSettings({ name: st.name }); },
      focus: '[data-name]',
    }),

    income: () => ({
      html: `${head('💼', `${st.name ? esc(st.name) + ' ơi, thu' : 'Thu'} nhập mỗi tháng của bạn khoảng bao nhiêu?`, 'Gồm lương và thu nhập thêm. Dùng để tính hạn mức từng hũ.')}
        <label class="ob-money"><input class="ob-money__input num" data-income inputmode="numeric" placeholder="0" value="${fmtMoneyInput(st.income)}" enterkeyhint="next"><span>đ</span></label>
        <div class="chips ob-chips-center">${[10e6, 15e6, 20e6, 30e6, 50e6].map((v) => `<button class="chip" data-inc="${v}" aria-pressed="${st.income === v}">${moneyShort(v)}</button>`).join('')}</div>`,
      bind: (el) => {
        const i = el.querySelector('[data-income]');
        const sync = () => el.querySelectorAll('[data-inc]').forEach((c) => c.setAttribute('aria-pressed', String(Number(c.dataset.inc) === st.income)));
        bindMoneyInput(i, (n) => { st.income = n; sync(); });
        el.querySelectorAll('[data-inc]').forEach((c) => c.addEventListener('click', () => { st.income = Number(c.dataset.inc); i.value = fmtMoneyInput(st.income); sync(); }));
      },
      next: () => { store.saveSettings({ monthlyIncome: st.income }); },
      focus: '[data-income]',
    }),

    sources: () => ({
      html: `${head('👛', 'Bạn hay tiêu tiền từ đâu?', 'Chọn bao nhiêu cũng được, thêm sau vẫn kịp.')}
        <div class="ob-tiles" data-srcs>${st.sources.map((x) => `<button class="ob-tile" data-src="${esc(x.id)}" aria-pressed="${st.selected.has(x.id)}"><span class="ob-tile__icon">${esc(x.icon || '💰')}</span><span class="ob-tile__name">${esc(x.name)}</span><span class="ob-tile__check">${icon('check', 16)}</span></button>`).join('')}</div>
        <form class="ob-add" data-add-src><input class="input" maxlength="30" placeholder="Thêm nguồn khác, VD: Thẻ Techcombank" aria-label="Tên nguồn tiền"><button class="btn btn--soft" type="submit">${icon('plus', 18)} Thêm</button></form>`,
      bind: (el) => {
        el.querySelector('[data-srcs]').addEventListener('click', (e) => {
          const b = e.target.closest('[data-src]'); if (!b) return;
          const id = b.dataset.src;
          if (st.selected.has(id)) st.selected.delete(id); else st.selected.add(id);
          b.setAttribute('aria-pressed', String(st.selected.has(id)));
          refreshNext();
        });
        el.querySelector('[data-add-src]').addEventListener('submit', (e) => {
          e.preventDefault();
          const inp = e.currentTarget.querySelector('input'); const name = inp.value.trim(); if (!name) return;
          const src = { id: rid(), name, icon: '💳' };
          st.sources.push(src); st.selected.add(src.id);
          draw('none');
        });
      },
      valid: () => st.selected.size > 0,
      next: () => {
        const list = st.sources.filter((x) => st.selected.has(x.id));
        const cur = store.settings().defaultSourceId;
        store.saveSettings({ sources: list, defaultSourceId: list.some((x) => x.id === cur) ? cur : list[0].id });
      },
    }),

    goal: () => ({
      html: `${head('🎯', 'Mục tiêu tài chính lớn nhất của bạn?', 'Khéo Chi sẽ tính giúp mỗi tháng cần để dành bao nhiêu.')}
        <div class="ob-goals">${GOAL_TYPES.map((g) => `<button class="ob-goal" data-goal-type="${g.id}" aria-pressed="${st.goalType === g.id}">
          <span class="ob-goal__icon">${g.icon}</span><span class="ob-goal__name">${esc(g.name)}</span><span class="ob-goal__hint">${esc(g.hint)}</span></button>`).join('')}</div>`,
      bind: (el) => el.querySelector('.ob-goals').addEventListener('click', (e) => {
        const b = e.target.closest('[data-goal-type]'); if (!b) return;
        if (st.goalType !== b.dataset.goalType) { st.goalType = b.dataset.goalType; st.goalInputs = null; }
        el.querySelectorAll('[data-goal-type]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        refreshNext(); updateProgress();
      }),
      valid: () => !!st.goalType,
      next: () => {
        if (!st.goalInputs) st.goalInputs = defaultInputs(st.goalType, { income: st.income });
        if (st.goalType === 'tu-do') store.saveSettings({ goal: buildGoal('tu-do', {}, null, st.income) });
      },
    }),

    goalQ: () => {
      const g = goalOf(st.goalType);
      if (!st.goalInputs) st.goalInputs = defaultInputs(st.goalType, { income: st.income });
      return {
        label: 'Xem kết quả',
        html: `${head(g.icon, `Kể thêm chút về mục tiêu “${esc(g.name.toLowerCase())}”`, 'Số gần đúng là được, sau này chỉnh lại trong Cài đặt.')}
          <div class="ob-qs">${goalFieldsHTML(st.goalType, st.goalInputs)}</div>`,
        bind: (el) => bindGoalFields(el, st.goalInputs),
      };
    },

    goalResult: () => {
      const goal = buildGoal(st.goalType, st.goalInputs, store.settings().goal?.assumptions, st.income);
      store.saveSettings({ goal });
      const g = goalOf(st.goalType);
      return {
        label: 'Chọn cách chia tiền',
        html: `${head('✨', `Kế hoạch ${esc(g.name.toLowerCase())} của bạn`, '')}${goalResultHTML(st.goalType, goal.result, st.income)}`,
      };
    },

    formula: () => {
      const goal = store.settings().goal;
      const sug = suggestFormula(st.goalType || goal?.type || 'tu-do', { monthlyIncome: st.income, monthlySaving: goal?.monthlySaving || 0, categories: store.categories() });
      const mine = store.formulas().filter((f) => !f.builtin);
      const presets = store.formulas().filter((f) => f.builtin);
      if (!st.formulaChoice) {
        const act = store.settings().activeFormulaId;
        st.formulaChoice = mine.some((f) => f.id === act) ? act : 'suggest';
      }
      const card = (f, id, extra = '') => `<button class="ob-fcard${extra}" data-fid="${esc(id)}" aria-pressed="${st.formulaChoice === id}">
          <span class="ob-fcard__top"><b>${esc(f.name)}</b>${f.author ? `<small>bởi ${esc(f.author)}</small>` : ''}<span class="ob-fcard__check">${icon('check', 16)}</span></span>
          ${formulaBarHTML(f, st.income)}${formulaLegendHTML(f)}</button>`;
      return {
        html: `${head('🧮', 'Chọn cách chia tiền mỗi tháng', 'Mẫu nổi tiếng chỉ để gợi ý — bạn hoàn toàn có thể tự tạo theo thói quen của mình.')}
          <p class="ob-flabel">⭐ Gợi ý cho mục tiêu của bạn</p>
          ${card(sug, 'suggest', ' ob-fcard--hero')}
          ${mine.length ? `<p class="ob-flabel">Công thức của tôi</p>${mine.map((f) => card(f, f.id)).join('')}` : ''}
          <button class="ob-create" data-create><span class="ob-create__art">✍️</span><span><b>Tự tạo công thức của tôi</b><small>Bắt đầu từ gợi ý, chỉnh theo thói quen của bạn</small></span>${icon('chevron', 20)}</button>
          <p class="ob-flabel">Mẫu nổi tiếng</p>
          ${presets.map((f) => card(f, f.id, ' ob-fcard--compact')).join('')}`,
        bind: (el) => {
          el.addEventListener('click', (e) => {
            const c = e.target.closest('[data-fid]');
            if (c) { st.formulaChoice = c.dataset.fid; el.querySelectorAll('[data-fid]').forEach((x) => x.setAttribute('aria-pressed', String(x === c))); return; }
            if (e.target.closest('[data-create]')) {
              const base = { ...sug, name: st.name ? `Công thức của ${st.name}` : 'Công thức của tôi', author: st.name, description: '' };
              openEditorOverlay(ctx, base, {
                title: 'Công thức của tôi',
                onSaved: (f) => { st.formulaChoice = f.id; store.saveSettings({ activeFormulaId: f.id }); draw('none'); },
              });
            }
          });
        },
        next: () => {
          let id = st.formulaChoice;
          if (id === 'suggest') {
            const saved = store.saveFormula({ ...sug, id: st.savedSuggestId || undefined, author: sug.author });
            st.savedSuggestId = saved.id; id = saved.id;
          }
          store.saveSettings({ activeFormulaId: id });
        },
      };
    },

    reports: () => {
      const r = st.reports;
      const tile = (k, ic, t, sub) => `<button class="ob-tile ob-tile--wide" data-rep="${k}" aria-pressed="${!!r[k]}"><span class="ob-tile__icon">${ic}</span><span class="ob-tile__name">${t}<small>${sub}</small></span><span class="ob-tile__check">${icon('check', 16)}</span></button>`;
      return {
        html: `${head('🔔', 'Bạn muốn xem báo cáo khi nào?', 'Chọn nhịp hợp với bạn, đổi lúc nào cũng được.')}
          <div class="ob-tiles ob-tiles--col">
            ${tile('daily', '☀️', 'Mỗi ngày', 'Tối điểm lại hôm nay tiêu gì')}
            ${tile('weekly', '📅', 'Mỗi tuần', 'Tổng kết sáng thứ Hai')}
            ${tile('monthly', '🗓️', 'Mỗi tháng', 'Tổng kết và gợi ý khoản nên bớt')}
          </div>
          <p class="ob-flabel">Tổng kết dài hạn</p>
          <div class="chips">${[3, 6, 9, 12].map((m) => `<button class="chip" data-rev="${m}" aria-pressed="${r.reviews.includes(m)}">${m} tháng</button>`).join('')}</div>`,
        bind: (el) => el.addEventListener('click', (e) => {
          const t = e.target.closest('[data-rep]');
          if (t) { r[t.dataset.rep] = !r[t.dataset.rep]; t.setAttribute('aria-pressed', String(r[t.dataset.rep])); return; }
          const v = e.target.closest('[data-rev]');
          if (v) { const m = Number(v.dataset.rev); r.reviews = r.reviews.includes(m) ? r.reviews.filter((x) => x !== m) : [...r.reviews, m].sort((a, b) => a - b); v.setAttribute('aria-pressed', String(r.reviews.includes(m))); }
        }),
        next: () => { store.saveSettings({ reports: { ...r } }); },
      };
    },

    done: () => {
      const s = store.settings();
      const f = store.activeFormula();
      const g = s.goal && goalOf(s.goal.type);
      return {
        label: 'Vào app thôi',
        html: `<div class="ob-done">
          <div class="ob-done__art" aria-hidden="true">🎉</div>
          <h1 class="ob-title">Xong rồi${s.name ? `, ${esc(s.name)}` : ''}!</h1>
          <p class="ob-sub">Từ giờ chỉ cần nhấn nút mic và nói, Khéo Chi ghi giúp bạn.</p>
          <div class="card ob-summary">
            <div><span>💼 Thu nhập</span><b class="money">${s.monthlyIncome ? esc(money(s.monthlyIncome)) : 'Chưa nhập'}</b></div>
            <div><span>${g ? g.icon : '🎯'} Mục tiêu</span><b>${g ? esc(g.name) : 'Chưa đặt'}${s.goal?.monthlySaving ? ` · ${esc(moneyShort(s.goal.monthlySaving))}/tháng` : ''}</b></div>
            <div><span>🧮 Công thức</span><b>${esc(f.name)}</b></div>
          </div>
          <div class="ob-try"><span class="ob-try__mic">${icon('mic', 20)}</span><span>Thử nói: <b>“ngày 26.11, 9:19 nộp tiền BHYT 700k”</b></span></div>
        </div>`,
        next: () => finish(),
      };
    },
  };

  function head(emoji, title, sub) {
    return `<div class="ob-head"><div class="ob-emoji" aria-hidden="true">${emoji}</div><h1 class="ob-title">${title}</h1>${sub ? `<p class="ob-sub">${sub}</p>` : ''}</div>`;
  }

  let cur = null;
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
    stage.append(el);
    cur.bind?.(el);
    el.querySelectorAll('input:not([type=checkbox])').forEach((i) => i.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !i.closest('form')) { e.preventDefault(); goNext(); }
    }));
    nextBtn.textContent = cur.label || 'Tiếp tục';
    backBtn.style.visibility = idx === 0 ? 'hidden' : 'visible';
    root.querySelector('[data-skip]').hidden = key === 'done';
    root.querySelector('.ob').dataset.step = key;
    updateProgress(); refreshNext();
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
  function refreshNext() { nextBtn.disabled = cur?.valid ? !cur.valid() : false; }

  function goNext() {
    if (cur?.valid && !cur.valid()) return;
    try { cur?.next?.(); } catch (e) { console.error(e); }
    if (steps()[idx] === 'done') return;
    idx = Math.min(idx + 1, steps().length - 1); dir = 'fwd'; draw('fwd');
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

  async function skipAll() {
    // giữ những gì đã nhập ở bước hiện tại, phần còn lại dùng mặc định
    const key = steps()[idx];
    if (['name', 'income', 'sources', 'reports'].includes(key) && (!cur.valid || cur.valid())) { try { cur.next?.(); } catch { /* bỏ qua */ } }
    if (!store.settings().name && st.name.trim()) store.saveSettings({ name: st.name.trim() });
    ui.toast('Đã dùng cài đặt mặc định — chỉnh lại trong Cài đặt bất cứ lúc nào');
    finish();
  }

  nextBtn.addEventListener('click', goNext);
  backBtn.addEventListener('click', goBack);
  root.querySelector('[data-skip]').addEventListener('click', skipAll);

  draw('none');
  return () => { document.querySelector('.fx-overlay')?.remove(); document.documentElement.classList.remove('fx-lock'); };
}
