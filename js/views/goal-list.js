// Mục tiêu (#/goals) — nhiều mục tiêu xếp theo ưu tiên. Dùng lại câu hỏi và bộ tính của bản 1 (goalFieldsHTML, planGoal),
// thêm loại "Trả nợ" (chọn khoản nợ) và "Tự tạo" (tên, số tiền, hạn).
import { GOAL_TYPES } from '../data/presets.js';
import { defaultInputs, withAssumptions, monthlyRate, pmtToReach, monthsToReach, RISK_RETURN, adjustInputs } from '../goals.js';
import { goalFieldsHTML, bindGoalFields, goalHowHTML, buildGoal, goalV2, goalWarnHTML, goalLaterHTML, goalAdjustFromClick } from './onboarding.js';
import * as analysis from '../analysis.js';
import { data, esc, money, moneyShort, icon, pageHead, ring, moneyField, textField, chipGroup, bindChips, moneyIn, dm, ymd } from './pf-kit.js';

const EXTRA_TYPES = [{ id: 'tra-no', name: 'Trả nợ', icon: '🧾' }, { id: 'tu-tao', name: 'Tự tạo', icon: '✨' }];
const ADD_TYPES = [...GOAL_TYPES.filter((g) => g.id !== 'tu-do'), ...EXTRA_TYPES];
const monthsBetween = (a, b) => (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());

// Số "Cần …/tháng" lấy từ analysis.goalProgress (cùng nguồn với Báo cáo) — import tĩnh để lần vẽ đầu đã khớp (NT-15).
const analysisMod = analysis;

/** Nhãn trạng thái nhịp góp, không bao giờ ra "Chậm  tháng" hay "Infinity" (NT-15). */
export function paceLabel(p) {
  if (!p || p.onTrack == null) return null;
  if (p.onTrack === true) return { cls: 'ok', text: 'Đúng nhịp ✓' };
  const d = p.delayMonths;
  if (d === Infinity) return { cls: 'warn', text: 'Nhịp hiện tại không kịp' };
  if (d == null || !Number.isFinite(Number(d))) return { cls: 'warn', text: Number(p.avgMonthly) > 0 ? 'Chưa đúng nhịp' : 'Chưa có khoản góp' };
  if (Number(d) <= 0) return { cls: 'warn', text: 'Cần góp đều hơn' };
  return { cls: 'warn', text: `Chậm ${Math.round(Number(d))} tháng` };
}

export function render(root, ctx) {
  const { store, ui, navigate, params } = ctx;
  const D = data(store);
  const income = () => D.monthlyIncome();
  const riskA = () => { const r = D.profile()?.riskProfile; return r && RISK_RETURN[r] ? { returnRate: RISK_RETURN[r] } : {}; };

  function progress() {
    const goals = D.goals();
    let ext = null;
    if (analysisMod && typeof analysisMod.goalProgress === 'function') {
      try { ext = Object.fromEntries(analysisMod.goalProgress({ store, now: new Date() }).map((p) => [p.goal.id, p])); } catch (e) { console.warn(e); }
    }
    const now = new Date();
    return goals.map((g) => {
      if (ext?.[g.id]) return { goal: g, ...ext[g.id] };
      const saved = D.goalSaved(g.id);
      const target = Number(g.targetAmount) || 0;
      const left = g.targetDate ? Math.max(0, monthsBetween(now, new Date(g.targetDate))) : null;
      const rate = monthlyRate(Number(g.assumptions?.returnRate) || 0);
      const need = left != null ? Math.round(pmtToReach(rate, left, target, saved)) : Number(g.monthlyNeed) || 0;
      return { goal: g, saved, pct: target ? Math.min(1, saved / target) : 0, needMonthly: need, onTrack: null, delayMonths: 0 };
    });
  }

  function draw() {
    const list = progress();
    const active = list.filter((p) => p.goal.status !== 'done');
    const done = list.filter((p) => p.goal.status === 'done');
    root.innerHTML = `${pageHead('Mục tiêu', { action: `<button class="icon-btn" data-new aria-label="Thêm mục tiêu">${icon('plus', 20)}</button>` })}
      ${list.length ? `<p class="muted small pf-intro">Xếp theo ưu tiên. Tiền để dành được ưu tiên cho mục tiêu ở trên trước.</p>
        <div class="stack">${active.map((p, i) => cardHTML(p, i, active.length)).join('')}</div>
        ${done.length ? `<details class="collapse"><summary>${done.length} mục tiêu đã xong</summary><div class="stack">${done.map((p) => cardHTML(p, -1, 0)).join('')}</div></details>` : ''}
        <a class="btn btn--ghost btn--block pf-link" href="#/reports?dim=goals">Xem phân tích mục tiêu ${icon('chevron', 16)}</a>`
      : `<div class="empty"><div class="empty__art">🎯</div><h3>Chưa có mục tiêu nào</h3><p>Đặt mục tiêu để biết mỗi tháng cần để dành bao nhiêu.</p><button class="btn btn--soft" data-new>Đặt mục tiêu đầu tiên</button></div>`}`;
  }
  function cardHTML(p, i, n) {
    const g = p.goal;
    const pace = paceLabel(p);
    const status = g.status === 'done' ? '<span class="badge badge--ok">Đã xong</span>' : g.status === 'paused' ? '<span class="badge badge--neutral">Tạm dừng</span>'
      : pace ? `<span class="badge badge--${pace.cls}">${esc(pace.text)}</span>` : '';
    const inc = income();
    const heavy = g.status !== 'done' && inc > 0 && Number(p.needMonthly) > inc * 0.5;
    return `<div class="card pf-goal" data-goal="${esc(g.id)}">
      <button class="pf-goal__main" data-open="${esc(g.id)}">
        ${ring(p.pct, { size: 48 })}
        <span class="pf-goal__text"><span class="pf-goal__title">${esc(g.icon || '🎯')} ${esc(g.title)}</span>
          <span class="pf-goal__sub">${esc(moneyShort(p.saved))} / ${esc(moneyShort(g.targetAmount))}${g.targetDate ? ` · hạn ${esc(g.targetDate.slice(5, 7))}/${esc(g.targetDate.slice(0, 4))}` : ''}</span>
          <span class="pf-goal__need">${p.needMonthly ? `Cần <b class="money">${esc(moneyShort(p.needMonthly))}</b>/tháng` : ''} ${status}</span>
          ${heavy ? `<span class="pf-goal__heavy">⚠️ Bằng ${Math.round(p.needMonthly / inc * 100)}% thu nhập, nên lùi hạn hoặc giảm mục tiêu</span>` : ''}</span>
      </button>
      ${heavy && GOAL_TYPES.some((t) => t.id === g.type) && g.inputs && Object.keys(g.inputs).length ? `<div class="goal-warn__acts pf-goal__acts"><button type="button" class="btn btn--soft btn--sm" data-quick-adjust="delay" data-gid="${esc(g.id)}">Lùi hạn 1 năm</button><button type="button" class="btn btn--soft btn--sm" data-quick-adjust="reduce" data-gid="${esc(g.id)}">Giảm mục tiêu</button></div>` : ''}
      ${i >= 0 && n > 1 ? `<span class="pf-goal__order"><span class="pf-prio" aria-label="Ưu tiên ${i + 1}">${i + 1}</span>
        <button class="icon-btn pf-mini" data-up="${esc(g.id)}" aria-label="Ưu tiên cao hơn" ${i === 0 ? 'disabled' : ''}>↑</button>
        <button class="icon-btn pf-mini" data-down="${esc(g.id)}" aria-label="Ưu tiên thấp hơn" ${i === n - 1 ? 'disabled' : ''}>↓</button></span>` : ''}
    </div>`;
  }

  function move(id, dir) {
    const ids = D.goals().filter((g) => g.status !== 'done').map((g) => g.id);
    const i = ids.indexOf(id), j = i + dir; if (i < 0 || j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    const doneIds = D.goals().filter((g) => g.status === 'done').map((g) => g.id);
    D.reorderGoals([...ids, ...doneIds]);
  }

  /** Du học: các năm học và số tiền từng năm (plan.phases, H6). */
  function phasesHTML(g) {
    const ph = (g.plan?.phases || []).filter((x) => x && Number(x.amount) > 0);
    if (ph.length < 2) return '';
    return `<p class="field-label pf-gap">Theo từng năm học</p><div class="card card--flush set-group pf-phases">${ph.map((x, i) => `<div class="row"><span class="row__main"><span class="row__title">Năm ${x.year}${i === 0 ? ' · cần trước khi đi' : ' · đóng dần'}</span><span class="row__sub">${esc(String(x.date).slice(5, 7))}/${esc(String(x.date).slice(0, 4))}</span></span><span class="row__end money">${esc(moneyShort(x.amount))}</span></div>`).join('')}</div>
      ${g.plan?.laterYearsMonthly ? `<p class="hint pf-hint-tight">Từ năm 2: khoảng ${esc(moneyShort(g.plan.laterYearsMonthly))}/tháng trong lúc học.</p>` : ''}`;
  }

  // ------------------------------------------------ chi tiết
  function detail(id) {
    const g = D.goal(id); if (!g) return;
    const p = progress().find((x) => x.goal.id === id);
    const accs = D.accounts();
    const contrib = store.transactions({ includeTransfers: true }).filter((t) => t.goalId === id).slice(0, 5);
    const sh = ui.sheet({
      title: `${g.icon || '🎯'} ${g.title}`,
      content: `<div class="pf-gd">
        <div class="pf-gd__top">${ring(p.pct, { size: 64 })}<div><p class="pf-hero__label">Mỗi tháng cần để dành</p><p class="pf-gd__big money">${p.needMonthly ? esc(money(Math.round(p.needMonthly / 1000) * 1000)) : (p.saved >= g.targetAmount ? 'Đã đủ 🎉' : 'Chưa tính được')}</p>
          <p class="small muted">Đã có ${esc(money(p.saved))} / ${esc(money(g.targetAmount))}${g.targetDate ? ` · hạn ${esc(g.targetDate.slice(5, 7))}/${esc(g.targetDate.slice(0, 4))}` : ''}</p></div></div>
        ${phasesHTML(g)}
        ${accs.length ? `${chipGroup('link', accs.map((a) => ({ id: a.id, name: a.name, icon: a.icon })), g.linkedAccountIds || [], { multi: true, label: 'Ví để dành cho mục tiêu này' })}<p class="hint pf-hint-tight">Số dư các ví được chọn tính vào tiến độ.</p>` : ''}
        ${contrib.length ? `<p class="field-label pf-gap">Đóng góp gần đây</p><div class="card card--flush set-group pf-contrib">${contrib.map((t) => `<div class="row"><span class="row__main"><span class="row__title">${esc(t.note || 'Để dành')}</span><span class="row__sub">${dm(t.date)}</span></span><span class="row__end money">${esc(moneyShort(t.amount))}</span></div>`).join('')}</div>` : '<p class="hint pf-gap">Ghi "gửi tiết kiệm cho ' + esc(g.title.toLowerCase()) + ' 2 triệu" là Jingle tính vào mục tiêu này.</p>'}
        <div class="sheet__actions">
          <button class="btn btn--primary btn--block" data-edit>Sửa kế hoạch</button>
          <button class="btn btn--soft btn--block" data-status="${g.status === 'paused' ? 'active' : 'paused'}">${g.status === 'paused' ? 'Tiếp tục mục tiêu' : 'Tạm dừng'}</button>
          ${g.status !== 'done' ? '<button class="btn btn--ghost btn--block" data-status="done">Đánh dấu đã xong 🎉</button>' : '<button class="btn btn--ghost btn--block" data-status="active">Mở lại</button>'}
          <button class="btn btn--danger btn--block" data-del>Xoá mục tiêu</button>
        </div></div>`,
    });
    bindChips(sh.body, 'link', (v) => { D.saveGoal({ ...D.goal(id), linkedAccountIds: v }); });
    sh.body.querySelector('[data-edit]').onclick = () => { sh.close(); setTimeout(() => edit(D.goal(id)), 150); };
    sh.body.querySelectorAll('[data-status]').forEach((b) => b.addEventListener('click', () => {
      D.saveGoal({ ...D.goal(id), status: b.dataset.status }); sh.close();
      if (b.dataset.status === 'done') { ui.vibrate?.([10, 40, 10]); ui.toast('Chúc mừng! Thêm một mục tiêu hoàn thành 🎉', { type: 'ok' }); }
    }));
    sh.body.querySelector('[data-del]').onclick = async () => {
      sh.close(); if (await ui.confirm({ title: `Xoá "${g.title}"?`, message: 'Các khoản đã ghi vẫn được giữ.', okText: 'Xoá', danger: true })) { D.deleteGoal(id); ui.toast('Đã xoá mục tiêu'); }
    };
  }

  // ------------------------------------------------ thêm / sửa
  function edit(g0, preType) {
    const isNew = !g0;
    let type = g0?.type || preType || 'quy-du-phong';
    let inputs = g0?.inputs && Object.keys(g0.inputs).length ? { ...defaultInputs(type, { income: income(), area: D.profile()?.area }), ...g0.inputs } : defaultInputs(type, { income: income(), area: D.profile()?.area });
    const A = withAssumptions({ ...riskA(), ...(g0?.assumptions || {}) });
    const custom = { title: g0?.title || '', target: g0?.targetAmount || 0, start: g0?.startAmount || 0, date: g0?.targetDate ? g0.targetDate.slice(0, 7) : '', debtId: g0?.debtId || null, months: g0?.inputs?.months || 12 };
    const sh = ui.sheet({ title: isNew ? 'Mục tiêu mới' : 'Sửa mục tiêu', content: '<div class="pf-ge"></div>' });
    const box = sh.body.querySelector('.pf-ge');
    let getT = () => 0, getS = () => 0;

    function body() {
      if (type === 'tu-tao') {
        return `${textField('g-title', 'Tên mục tiêu', custom.title, { placeholder: 'VD: Du lịch Nhật Bản' })}
          ${moneyField('g-target', 'Cần bao nhiêu', custom.target)}
          <div class="field"><label for="g-date">Muốn có vào tháng</label><input id="g-date" class="input" type="month" value="${esc(custom.date)}"></div>
          ${moneyField('g-start', 'Đã có sẵn', custom.start)}
          <p class="small muted" data-calc></p>`;
      }
      if (type === 'tra-no') {
        const debts = D.debts().filter((d) => d.direction !== 'cho-vay');
        if (!debts.length) return `<p class="hint pf-empty">Chưa có khoản nợ nào.</p><a class="btn btn--soft btn--block" href="#/profile?section=debts&new=1" data-close>Thêm khoản nợ trước</a>`;
        return `${chipGroup('debt', debts.map((d) => ({ id: d.id, name: `${d.name} · ${moneyShort(d.balance)}` })), custom.debtId || debts[0].id, { label: 'Trả hết khoản nợ' })}
          ${chipGroup('months', [6, 12, 24, 36].map((m) => ({ id: String(m), name: `${m} tháng` })), String(custom.months), { label: 'Muốn trả xong trong' })}
          <p class="small muted" data-calc></p>`;
      }
      return `<div class="pf-goal-fields">${goalFieldsHTML(type, inputs, { income: income() })}</div><div data-result></div>`;
    }
    function drawE() {
      box.innerHTML = `${isNew ? `<div class="chips chips--scroll pf-types">${ADD_TYPES.map((t) => `<button class="chip" data-gt="${t.id}" aria-pressed="${t.id === type}">${t.icon} ${esc(t.name)}</button>`).join('')}</div>` : ''}
        ${body()}
        <div class="sheet__actions"><button class="btn btn--primary btn--block" data-save>${isNew ? 'Thêm mục tiêu' : 'Lưu'}</button></div>`;
      if (type === 'tu-tao') { getT = moneyIn(box, '#g-target'); getS = moneyIn(box, '#g-start'); box.addEventListener('input', calc); }
      else if (type === 'tra-no') { bindChips(box, 'debt', (v) => { custom.debtId = v; calc(); }); bindChips(box, 'months', (v) => { custom.months = Number(v); calc(); }); if (!custom.debtId) custom.debtId = D.debts().find((d) => d.direction !== 'cho-vay')?.id || null; }
      else bindGoalFields(box.querySelector('.pf-goal-fields'), inputs, refresh, { type, income: income() });
      refresh(); calc();
    }
    function refresh() {
      const el = box.querySelector('[data-result]'); if (!el) return;
      const res = buildGoal(type, inputs, A, income()).result;
      el.innerHTML = res ? `<div class="card card--tint pf-ge__res"><span class="muted small">${type === 'du-hoc' ? 'Trước khi đi cần' : 'Cần tích lũy'}</span> <b class="money">${esc(moneyShort(res.targetCorpus))}</b> · <span class="muted small">mỗi tháng</span> <b class="money pf-accent">${esc(moneyShort(res.monthlySaving))}</b>${goalLaterHTML(res)}</div>
        ${goalWarnHTML(type, res, income())}
        <details class="collapse"><summary>Xem cách tính</summary>${goalHowHTML(type, res, income())}</details>` : '';
    }
    function customPlan() {
      if (type === 'tu-tao') {
        custom.title = box.querySelector('#g-title')?.value.trim() || custom.title; custom.target = getT(); custom.start = getS(); custom.date = box.querySelector('#g-date')?.value || '';
        const n = custom.date ? Math.max(1, monthsBetween(new Date(), new Date(`${custom.date}-01`))) : 12;
        return { need: Math.round(pmtToReach(monthlyRate(A.returnRate), n, custom.target, custom.start)), n };
      }
      const d = D.debts().find((x) => x.id === custom.debtId);
      const bal = Number(d?.balance) || 0, i = (Number(d?.ratePct) || 0) / 100 / 12, n = custom.months;
      const need = i ? bal * i / (1 - Math.pow(1 + i, -n)) : bal / n;
      return { need: Math.round(need), n, debt: d };
    }
    function calc() {
      const el = box.querySelector('[data-calc]'); if (!el) return;
      const { need, n } = customPlan();
      if (type === 'tu-tao' && custom.target) {
        const months = monthsToReach(monthlyRate(A.returnRate), custom.target, need, custom.start);
        el.textContent = `Để dành khoảng ${money(need)}/tháng trong ${Number.isFinite(months) ? months : n} tháng (giả định lợi suất ${A.returnRate}%/năm).`;
      } else if (type === 'tra-no') el.textContent = need ? `Trả khoảng ${money(need)}/tháng (đã tính lãi).` : '';
      else el.textContent = '';
    }
    box.addEventListener('click', (e) => {
      const gt = e.target.closest('[data-gt]');
      if (gt) { type = gt.dataset.gt; inputs = defaultInputs(type, { income: income(), area: D.profile()?.area }); drawE(); return; }
      const adj = goalAdjustFromClick(e, type, inputs);
      if (adj) {
        Object.assign(inputs, adj);
        const fb = box.querySelector('.pf-goal-fields');
        fb.innerHTML = goalFieldsHTML(type, inputs, { income: income() });
        bindGoalFields(fb, inputs, refresh, { type, income: income() }); refresh();
        return;
      }
      if (e.target.closest('[data-close]')) { sh.close(); return; }
      if (!e.target.closest('[data-save]')) return;
      const base = isNew ? {} : { id: g0.id, priority: g0.priority, linkedAccountIds: g0.linkedAccountIds || [], linkedAssetIds: g0.linkedAssetIds || [], status: g0.status, createdAt: g0.createdAt };
      let goal;
      if (type === 'tu-tao' || type === 'tra-no') {
        const { need, n, debt } = customPlan();
        if (type === 'tu-tao' && (!custom.title || !custom.target)) { ui.toast('Nhập tên và số tiền cần nhé', { type: 'err' }); return; }
        if (type === 'tra-no' && !debt) { ui.toast('Chọn khoản nợ nhé', { type: 'err' }); return; }
        const t = new Date(); const td = type === 'tu-tao' && custom.date ? `${custom.date}-01` : ymd(new Date(t.getFullYear(), t.getMonth() + n, 1));
        goal = { ...base, type, title: type === 'tu-tao' ? custom.title : `Trả hết ${debt.name}`, icon: type === 'tu-tao' ? '✨' : '🧾',
          targetAmount: type === 'tu-tao' ? custom.target : Number(debt.balance) || 0, targetDate: td, monthlyNeed: need, startAmount: type === 'tu-tao' ? custom.start : 0,
          inputs: type === 'tra-no' ? { months: n } : {}, assumptions: A, plan: null, ...(type === 'tra-no' ? { debtId: debt.id } : {}) };
        if (isNew) goal.linkedAccountIds = []; if (isNew) goal.linkedAssetIds = [];
      } else {
        goal = goalV2(type, inputs, A, income(), base);
      }
      if (isNew) { goal.status = 'active'; goal.createdAt = new Date().toISOString(); goal.priority = D.goals().length + 1; }
      D.saveGoal(goal);
      sh.close(); ui.toast(isNew ? 'Đã thêm mục tiêu' : 'Đã lưu mục tiêu', { type: 'ok' });
    });
    drawE();
  }

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-new]')) return edit(null);
    const qa = e.target.closest('[data-quick-adjust]');
    if (qa) {
      const g = D.goal(qa.dataset.gid); if (!g) return;
      const inputs = adjustInputs(g.type, { ...defaultInputs(g.type, { income: income(), area: D.profile()?.area }), ...(g.inputs || {}) }, qa.dataset.quickAdjust);
      const A = withAssumptions({ ...riskA(), ...(g.assumptions || {}) });
      D.saveGoal(goalV2(g.type, inputs, A, income(), { id: g.id, priority: g.priority, linkedAccountIds: g.linkedAccountIds || [], linkedAssetIds: g.linkedAssetIds || [], status: g.status, createdAt: g.createdAt, title: g.title }));
      ui.toast(qa.dataset.quickAdjust === 'delay' ? `Đã lùi hạn "${g.title}" 1 năm` : `Đã giảm mục tiêu "${g.title}" khoảng 20%`, { type: 'ok' });
      return;
    }
    const up = e.target.closest('[data-up]'); if (up) return move(up.dataset.up, -1);
    const dn = e.target.closest('[data-down]'); if (dn) return move(dn.dataset.down, 1);
    const o = e.target.closest('[data-open]'); if (o) detail(o.dataset.open);
  });
  draw();
  if (params.new === '1') setTimeout(() => edit(null, params.type), 60);
  else if (params.id) setTimeout(() => detail(params.id), 60);
  const un = store.subscribe(() => draw());
  return () => { un?.(); };
}
