// Trang Cài đặt — nhóm danh sách kiểu iOS nhưng ấm hơn.
import { escapeHTML, money, moneyShort } from '../format.js';
import { icon } from '../ui.js';
import { GOAL_TYPES } from '../data/presets.js';
import { ASSUMPTION_FIELDS, ASSUMPTIONS, DISCLAIMER, defaultInputs, withAssumptions, suggestFormula } from '../goals.js';
import { bindMoneyInput, fmtMoneyInput, formulaBarHTML, formulaLegendHTML, EMOJIS } from './formulas.js';
import { goalFieldsHTML, bindGoalFields, goalResultHTML, buildGoal } from './onboarding.js';

const esc = escapeHTML;
const VERSION = '1.0';
const goalOf = (id) => GOAL_TYPES.find((g) => g.id === id) || null;
const slug = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
// Giả định nào ảnh hưởng tới loại mục tiêu nào
const assumptionFor = (type, key) => ({
  inflation: ['nghi-huu', 'mua-nha'], eduInflation: ['du-hoc'], returnRate: ['nghi-huu', 'mua-nha', 'du-hoc', 'mua-xe'],
  emergencyMonths: ['nghi-huu'], withdrawalRate: ['nghi-huu'], lifeExpectancy: ['nghi-huu'],
}[key] || []).includes(type);
const rid = (p) => `${p}-${Math.random().toString(36).slice(2, 7)}`;

// Module khóa của Team Nền tảng — tải lười, chưa có thì hiện "Sắp có".
let lockMod; let lockTried = false;
async function loadLock() {
  if (lockTried) return lockMod;
  lockTried = true;
  try { lockMod = await import('../lock.js'); } catch (e) { console.warn('lock.js chưa sẵn sàng', e); lockMod = null; }
  return lockMod;
}

export function render(root, ctx) {
  const { store, ui, navigate } = ctx;
  let lockReady = null; // null = đang kiểm, true/false

  function row({ act, ic, iconBg, title, sub, end = '', chevron = true, extra = '' }) {
    return `<button class="row row--tap set-row" data-act="${act}"${extra}>
      <span class="row__icon set-ic" ${iconBg ? `style="background:var(--${iconBg})"` : ''}>${ic}</span>
      <span class="row__main"><span class="row__title">${title}</span>${sub ? `<span class="row__sub">${sub}</span>` : ''}</span>
      ${end ? `<span class="set-end">${end}</span>` : ''}${chevron ? `<span class="set-chev">${icon('chevron', 18)}</span>` : ''}
    </button>`;
  }
  const sw = (key, on, label) => `<button class="switch" role="switch" aria-checked="${!!on}" data-switch="${key}" aria-label="${esc(label)}"><span></span></button>`;

  function draw() {
    const s = store.settings();
    const f = store.activeFormula();
    const goal = s.goal; const g = goal && goalOf(goal.type);
    const lockType = s.lock?.type || 'none';
    const lockLabel = lockType === 'passkey' ? 'Face ID / vân tay' : lockType === 'pin' ? 'Mã PIN' : 'Đang tắt';
    const r = s.reports || {};
    const reviews = r.reviews || [];
    const initial = (s.name || 'K').trim().charAt(0).toUpperCase() || 'K';

    root.innerHTML = `
      <header class="page-head"><h1>Cài đặt</h1></header>

      <button class="card set-profile" data-act="profile">
        <span class="set-avatar" aria-hidden="true">${esc(initial)}</span>
        <span class="set-profile__main"><b>${esc(s.name || 'Bạn')}</b>
          <span>Thu nhập ${s.monthlyIncome ? `<b class="money">${esc(money(s.monthlyIncome))}</b>/tháng` : 'chưa nhập'}</span></span>
        <span class="set-chev">${icon('edit', 18)}</span>
      </button>

      <h2 class="section-title">Mục tiêu</h2>
      ${g && goal.type !== 'tu-do' ? `
      <button class="card set-goal" data-act="goal">
        <span class="set-goal__icon">${g.icon}</span>
        <span class="set-goal__main">
          <span class="set-goal__title">${esc(g.name)}${goal.targetDate ? ` · ${esc(goal.targetDate.slice(5))}/${esc(goal.targetDate.slice(0, 4))}` : ''}</span>
          <span class="set-goal__big money">${esc(moneyShort(goal.targetAmount))}</span>
          <span class="set-goal__sub">Để dành <b class="money">${esc(moneyShort(goal.monthlySaving))}</b>/tháng</span>
        </span>
        <span class="set-goal__cta">Xem / chỉnh ${icon('chevron', 16)}</span>
      </button>` : `
      <button class="card set-goal set-goal--empty" data-act="goal">
        <span class="set-goal__icon">${g ? g.icon : '🎯'}</span>
        <span class="set-goal__main"><span class="set-goal__title">${g ? esc(g.name) : 'Chưa đặt mục tiêu'}</span>
          <span class="set-goal__sub">Đặt mục tiêu để biết mỗi tháng cần để dành bao nhiêu</span></span>
        <span class="set-goal__cta">Đặt ${icon('chevron', 16)}</span>
      </button>`}

      <h2 class="section-title">Chi tiêu</h2>
      <div class="card card--flush set-group">
        <button class="row row--tap set-row set-row--formula" data-act="formulas">
          <span class="row__icon set-ic" style="background:var(--b2-50)">🧮</span>
          <span class="row__main"><span class="row__title">Công thức đang dùng</span><span class="row__sub">${esc(f.name)}</span>
            ${formulaBarHTML(f, Number(s.monthlyIncome) || 0)}</span>
          <span class="set-chev">${icon('chevron', 18)}</span>
        </button>
        ${row({ act: 'categories', ic: '🏷️', iconBg: 'b4-50', title: 'Hạng mục', sub: `${store.categories('chi').length} hạng mục chi · ${store.categories('thu').length} hạng mục thu` })}
      </div>

      <h2 class="section-title">Nguồn tiền</h2>
      <div class="card card--flush set-group">
        ${(s.sources || []).map((x) => row({ act: 'source', ic: esc(x.icon || '💰'), title: esc(x.name), end: x.id === s.defaultSourceId ? '<span class="badge badge--neutral">Mặc định</span>' : '', extra: ` data-id="${esc(x.id)}"` })).join('')}
        <button class="row row--tap set-row set-add" data-act="add-source"><span class="row__icon set-ic">${icon('plus', 20)}</span><span class="row__main"><span class="row__title">Thêm nguồn tiền</span></span></button>
      </div>

      <h2 class="section-title">Báo cáo</h2>
      <div class="card card--flush set-group">
        ${[['daily', '☀️', 'Mỗi ngày', 'Tối điểm lại hôm nay'], ['weekly', '📅', 'Mỗi tuần', 'Tổng kết sáng thứ Hai'], ['monthly', '🗓️', 'Mỗi tháng', 'Tổng kết + gợi ý khoản nên bớt']].map(([k, ic, t, sub]) => `
          <div class="row set-row"><span class="row__icon set-ic">${ic}</span><span class="row__main"><span class="row__title">${t}</span><span class="row__sub">${sub}</span></span>${sw(k, r[k], t)}</div>`).join('')}
        <div class="row set-row set-row--stack"><span class="row__main"><span class="row__title">Tổng kết dài hạn</span>
          <span class="chips set-reviews">${[3, 6, 9, 12].map((m) => `<button class="chip" data-review="${m}" aria-pressed="${reviews.includes(m)}">${m} tháng</button>`).join('')}</span></span></div>
      </div>

      <h2 class="section-title">Bảo mật</h2>
      <div class="card card--flush set-group">
        ${row({ act: 'lock', ic: icon('face', 22), iconBg: 'primary-50', title: 'Khóa ứng dụng', sub: lockReady === false ? 'Mở app bằng Face ID, vân tay hoặc mã PIN' : lockLabel, end: lockReady === false ? '<span class="badge badge--neutral">Sắp có</span>' : '' })}
      </div>

      <h2 class="section-title">Dữ liệu</h2>
      <div class="card card--flush set-group">
        ${row({ act: 'export', ic: icon('download', 20), iconBg: 'b2-50', title: 'Sao lưu', sub: 'Tải về file dữ liệu (.json)', chevron: false })}
        ${row({ act: 'import', ic: icon('upload', 20), iconBg: 'b7-50', title: 'Khôi phục', sub: 'Mở file sao lưu đã tải trước đó', chevron: false })}
        ${row({ act: 'reset', ic: icon('trash', 20), iconBg: 'danger-50', title: '<span class="set-danger">Xoá toàn bộ dữ liệu</span>', chevron: false })}
      </div>
      <input type="file" accept="application/json,.json" hidden data-file>

      <div class="set-about">
        <div class="set-about__logo">Khéo Chi</div>
        <p>Nói là ghi — tiêu khéo mỗi ngày · Phiên bản ${VERSION}</p>
        <p>${icon('lock', 14)} Dữ liệu chỉ lưu trên máy của bạn</p>
      </div>`;
  }

  // ------------------------------------------------ sheets

  function profileSheet() {
    const s = store.settings();
    let income = Number(s.monthlyIncome) || 0;
    const sh = ui.sheet({
      title: 'Hồ sơ của bạn',
      content: `<div class="field"><label for="set-name">Tên gọi</label><input id="set-name" class="input" maxlength="30" value="${esc(s.name)}"></div>
        <div class="field"><label for="set-inc">Thu nhập mỗi tháng</label>
          <div class="set-money"><input id="set-inc" class="input num" value="${fmtMoneyInput(income)}" placeholder="0"><span>đ</span></div>
          <p class="hint">Dùng để tính hạn mức các hũ theo %.</p></div>
        <div class="sheet__actions"><button class="btn btn--primary btn--block" data-save>Lưu</button></div>`,
    });
    bindMoneyInput(sh.body.querySelector('#set-inc'), (n) => { income = n; });
    sh.body.querySelector('[data-save]').onclick = () => {
      store.saveSettings({ name: sh.body.querySelector('#set-name').value.trim(), monthlyIncome: income });
      ui.toast('Đã lưu hồ sơ', { type: 'ok' }); sh.close();
    };
  }

  function goalSheet() {
    const s = store.settings();
    const income = Number(s.monthlyIncome) || 0;
    let type = s.goal?.type || 'nghi-huu';
    let inputs = s.goal?.inputs && s.goal.type === type ? { ...s.goal.inputs } : defaultInputs(type, { income });
    let A = withAssumptions(s.goal?.assumptions);
    const sh = ui.sheet({ title: 'Mục tiêu tài chính', content: '<div class="set-goal-sheet"></div>' });
    const box = sh.body.querySelector('.set-goal-sheet');

    function drawSheet() {
      box.innerHTML = `
        <div class="chips chips--scroll set-goal-types">${GOAL_TYPES.map((g) => `<button class="chip" data-gt="${g.id}" aria-pressed="${g.id === type}">${g.icon} ${esc(g.name)}</button>`).join('')}</div>
        <div class="set-goal-fields">${goalFieldsHTML(type, inputs)}</div>
        <div data-result>${goalResultHTML(type, buildGoal(type, inputs, A, income).result, income)}</div>
        ${type !== 'tu-do' && type !== 'quy-du-phong' ? `
        <details class="set-assume">
          <summary>${icon('spark', 18)} Giả định tính toán <span class="hint">— chỉnh được</span></summary>
          <p class="hint">${esc(DISCLAIMER)}</p>
          ${ASSUMPTION_FIELDS.filter((a) => assumptionFor(type, a.key)).map((a) => `<label class="set-assume__row">
            <span><b>${esc(a.label)}</b><small>${esc(a.why)}</small></span>
            <span class="set-assume__in"><input class="input num" type="number" inputmode="decimal" data-as="${a.key}" min="${a.min}" max="${a.max}" step="${a.step}" value="${A[a.key]}"><em>${esc(a.unit)}</em></span>
          </label>`).join('')}
          <button class="btn btn--ghost btn--sm" data-reset-as>Về mặc định</button>
        </details>` : ''}
        <div class="sheet__actions"><button class="btn btn--primary btn--block" data-save>Lưu mục tiêu</button>
          <button class="btn btn--soft btn--block" data-suggest-formula>${icon('spark', 18)} Xem công thức hợp mục tiêu</button></div>`;
      bindGoalFields(box.querySelector('.set-goal-fields'), inputs, refresh);
    }
    function refresh() { box.querySelector('[data-result]').innerHTML = goalResultHTML(type, buildGoal(type, inputs, A, income).result, income); }

    box.addEventListener('click', (e) => {
      const gt = e.target.closest('[data-gt]');
      if (gt) { type = gt.dataset.gt; inputs = s.goal?.type === type && s.goal.inputs ? { ...s.goal.inputs } : defaultInputs(type, { income }); drawSheet(); return; }
      if (e.target.closest('[data-reset-as]')) { A = { ...ASSUMPTIONS }; box.querySelectorAll('[data-as]').forEach((i) => { i.value = A[i.dataset.as]; }); refresh(); return; }
      if (e.target.closest('[data-save]')) {
        store.saveSettings({ goal: buildGoal(type, inputs, A, income) });
        ui.toast('Đã lưu mục tiêu', { type: 'ok' }); sh.close(); return;
      }
      if (e.target.closest('[data-suggest-formula]')) {
        store.saveSettings({ goal: buildGoal(type, inputs, A, income) });
        sh.close(); suggestFormulaSheet();
      }
    });
    box.addEventListener('input', (e) => {
      const k = e.target.dataset.as; if (!k) return;
      const f = ASSUMPTION_FIELDS.find((x) => x.key === k);
      const v = parseFloat(String(e.target.value).replace(',', '.'));
      if (Number.isFinite(v)) { A = { ...A, [k]: Math.min(f.max, Math.max(f.min, v)) }; refresh(); }
    });
    drawSheet();
  }

  function suggestFormulaSheet() {
    const s = store.settings();
    const fsug = suggestFormula(s.goal?.type || 'tu-do', { monthlyIncome: s.monthlyIncome, monthlySaving: s.goal?.monthlySaving, categories: store.categories() });
    const sh = ui.sheet({
      title: 'Công thức gợi ý',
      content: `<p class="set-sug-name"><b>${esc(fsug.name)}</b></p><p class="hint">${esc(fsug.description)}</p>
        ${formulaBarHTML(fsug, Number(s.monthlyIncome) || 0)}${formulaLegendHTML(fsug)}
        <div class="sheet__actions"><button class="btn btn--primary btn--block" data-use>Lưu và dùng ngay</button>
        <button class="btn btn--ghost btn--block" data-close>Để sau</button></div>`,
    });
    sh.body.querySelector('[data-use]').onclick = () => {
      const saved = store.saveFormula(fsug); store.saveSettings({ activeFormulaId: saved.id });
      ui.toast(`Đang dùng "${saved.name}"`, { type: 'ok' }); sh.close();
    };
    sh.body.querySelector('[data-close]').onclick = () => sh.close();
  }

  function sourceSheet(id) {
    const s = store.settings();
    const list = [...(s.sources || [])];
    const src = id ? list.find((x) => x.id === id) : { id: null, name: '', icon: '💳' };
    if (!src) return;
    let ic = src.icon || '💳';
    const SRC_EMOJI = ['💵', '🏦', '📱', '💳', '👛', '🐷', '💰', '🪙', '🧧', '🏧'];
    const sh = ui.sheet({
      title: id ? 'Sửa nguồn tiền' : 'Thêm nguồn tiền',
      content: `<div class="field"><label for="src-name">Tên nguồn</label><input id="src-name" class="input" maxlength="30" placeholder="VD: Thẻ Vietcombank" value="${esc(src.name)}"></div>
        <div class="field-label">Biểu tượng</div><div class="set-emoji-row">${SRC_EMOJI.map((e) => `<button data-e="${e}" aria-pressed="${e === ic}">${e}</button>`).join('')}</div>
        <div class="sheet__actions">
          <button class="btn btn--primary btn--block" data-save>Lưu</button>
          ${id && id !== s.defaultSourceId ? '<button class="btn btn--soft btn--block" data-default>Đặt làm mặc định</button>' : ''}
          ${id ? '<button class="btn btn--danger btn--block" data-del>Xoá nguồn này</button>' : ''}
        </div>`,
    });
    const b = sh.body;
    b.querySelector('.set-emoji-row').addEventListener('click', (e) => {
      const t = e.target.closest('[data-e]'); if (!t) return; ic = t.dataset.e;
      b.querySelectorAll('[data-e]').forEach((x) => x.setAttribute('aria-pressed', String(x === t)));
    });
    b.querySelector('[data-save]').onclick = () => {
      const name = b.querySelector('#src-name').value.trim();
      if (!name) { ui.toast('Nhập tên nguồn tiền nhé', { type: 'err' }); return; }
      if (id) Object.assign(list.find((x) => x.id === id), { name, icon: ic });
      else list.push({ id: rid('src'), name, icon: ic });
      store.saveSettings({ sources: list, defaultSourceId: s.defaultSourceId && list.some((x) => x.id === s.defaultSourceId) ? s.defaultSourceId : list[0].id });
      ui.toast('Đã lưu nguồn tiền', { type: 'ok' }); sh.close();
    };
    b.querySelector('[data-default]')?.addEventListener('click', () => { store.saveSettings({ defaultSourceId: id }); ui.toast('Đã đặt làm nguồn mặc định', { type: 'ok' }); sh.close(); });
    b.querySelector('[data-del]')?.addEventListener('click', async () => {
      if (list.length <= 1) { ui.toast('Cần giữ ít nhất 1 nguồn tiền', { type: 'err' }); return; }
      sh.close();
      const ok = await ui.confirm({ title: `Xoá "${src.name}"?`, message: 'Các khoản đã ghi từ nguồn này vẫn được giữ.', okText: 'Xoá', danger: true });
      if (!ok) return;
      const rest = list.filter((x) => x.id !== id);
      store.saveSettings({ sources: rest, defaultSourceId: s.defaultSourceId === id ? rest[0].id : s.defaultSourceId });
      ui.toast('Đã xoá nguồn tiền');
    });
  }

  function categoriesSheet(kind = 'chi') {
    const sh = ui.sheet({ title: 'Hạng mục', content: '<div class="set-cats"></div>' });
    const box = sh.body.querySelector('.set-cats');
    let k = kind;
    const drawCats = () => {
      const list = store.categories(k);
      box.innerHTML = `<div class="segmented set-cats__seg"><button data-k="chi" aria-pressed="${k === 'chi'}">Chi</button><button data-k="thu" aria-pressed="${k === 'thu'}">Thu</button></div>
        <ul class="list set-cats__list">${list.map((c) => {
          const b = k === 'chi' ? store.bucketOf(c.id) : null;
          return `<li><button class="row row--tap" data-cat="${esc(c.id)}"><span class="row__icon">${esc(c.icon)}</span>
            <span class="row__main"><span class="row__title">${esc(c.name)}</span><span class="row__sub">${b ? `Hũ ${esc(b.name)} · ` : (k === 'chi' ? 'Chưa thuộc hũ nào · ' : '')}${esc((c.keywords || []).slice(0, 4).join(', ') || 'chưa có từ khóa')}</span></span>
            <span class="set-chev">${icon('chevron', 18)}</span></button></li>`;
        }).join('')}</ul>
        <button class="btn btn--soft btn--block" data-new>${icon('plus', 18)} Thêm hạng mục ${k === 'chi' ? 'chi' : 'thu'}</button>`;
    };
    box.addEventListener('click', (e) => {
      const seg = e.target.closest('[data-k]'); if (seg) { k = seg.dataset.k; drawCats(); return; }
      const c = e.target.closest('[data-cat]'); if (c) { sh.close(); setTimeout(() => categoryEditSheet(store.category(c.dataset.cat), k), 200); return; }
      if (e.target.closest('[data-new]')) { sh.close(); setTimeout(() => categoryEditSheet(null, k), 200); }
    });
    drawCats();
  }

  function categoryEditSheet(cat, kind) {
    const isNew = !cat;
    const c = cat ? { ...cat } : { id: null, name: '', icon: '🏷️', kind, keywords: [] };
    const CAT_EMOJI = [...new Set(['🏷️', '🐶', '🎮', '☕', '🧘', '💇', '🎨', '⚽', '🍼', '🚌', ...EMOJIS])].slice(0, 30);
    const sh = ui.sheet({
      title: isNew ? 'Hạng mục mới' : 'Sửa hạng mục',
      content: `<div class="field"><label for="cat-name">Tên hạng mục</label><input id="cat-name" class="input" maxlength="30" placeholder="VD: Thú cưng" value="${esc(c.name)}"></div>
        <div class="field-label">Biểu tượng</div><div class="set-emoji-row set-emoji-row--wrap">${CAT_EMOJI.map((e) => `<button data-e="${e}" aria-pressed="${e === c.icon}">${e}</button>`).join('')}</div>
        <div class="field"><span class="field-label">Loại</span><div class="segmented" data-kind><button data-v="chi" aria-pressed="${c.kind === 'chi'}">Khoản chi</button><button data-v="thu" aria-pressed="${c.kind === 'thu'}">Khoản thu</button></div></div>
        <div class="field"><label for="cat-kw">Từ khóa nhận diện</label><textarea id="cat-kw" class="textarea" placeholder="VD: thức ăn chó, pate, thú y">${esc((c.keywords || []).join(', '))}</textarea>
          <p class="hint">Cách nhau bằng dấu phẩy. Khi bạn nói có từ này, Khéo Chi tự xếp vào hạng mục.</p></div>
        ${isNew ? '<p class="hint set-cat-note">💡 Hạng mục chi mới cần được gán vào một hũ trong <b>Công thức</b> để tính hạn mức.</p>' : ''}
        <div class="sheet__actions"><button class="btn btn--primary btn--block" data-save>Lưu</button></div>`,
    });
    const b = sh.body;
    b.addEventListener('click', (e) => {
      const em = e.target.closest('[data-e]'); if (em) { c.icon = em.dataset.e; b.querySelectorAll('[data-e]').forEach((x) => x.setAttribute('aria-pressed', String(x === em))); return; }
      const kv = e.target.closest('[data-kind] [data-v]'); if (kv) { c.kind = kv.dataset.v; b.querySelectorAll('[data-kind] [data-v]').forEach((x) => x.setAttribute('aria-pressed', String(x === kv))); }
    });
    b.querySelector('[data-save]').onclick = () => {
      const name = b.querySelector('#cat-name').value.trim();
      if (!name) { ui.toast('Nhập tên hạng mục nhé', { type: 'err' }); return; }
      const keywords = [...new Set(b.querySelector('#cat-kw').value.split(/[,;\n]/).map((x) => x.trim().toLowerCase()).filter(Boolean))].slice(0, 40);
      let id = c.id;
      if (!id) { const base = slug(name) || 'hang-muc'; id = base; let n = 2; while (store.category(id)) id = `${base}-${n++}`; }
      store.saveCategory({ ...c, id, name, keywords });
      ui.toast(isNew ? 'Đã thêm hạng mục' : 'Đã lưu hạng mục', { type: 'ok' });
      sh.close();
      if (isNew && c.kind === 'chi') {
        ui.toast('Nhớ gán hạng mục mới vào một hũ nhé', { action: 'Mở công thức', onAction: () => openFormulaForEdit(), duration: 5000 });
      }
    };
  }

  function openFormulaForEdit() {
    const f = store.activeFormula();
    navigate(f.builtin ? `formulas?copy=${encodeURIComponent(f.id)}` : `formulas?id=${encodeURIComponent(f.id)}`);
  }

  async function lockSheet() {
    const lock = await loadLock();
    if (!lock) { ui.toast('Khóa bằng Face ID / mã PIN sắp có, bạn chờ chút nhé'); lockReady = false; draw(); return; }
    let passkeyOK = false;
    try { passkeyOK = !!(await lock.isPasskeySupported?.()); } catch { passkeyOK = false; }
    const type = store.settings().lock?.type || 'none';
    const opt = (k, ic, t, sub, disabled = false) => `<button class="row row--tap set-lock-opt" data-lock="${k}" aria-pressed="${type === k}" ${disabled ? 'disabled' : ''}>
      <span class="row__icon">${ic}</span><span class="row__main"><span class="row__title">${t}</span><span class="row__sub">${sub}</span></span>
      ${type === k ? `<span class="set-lock-on">${icon('check', 20)}</span>` : ''}</button>`;
    const sh = ui.sheet({
      title: 'Khóa ứng dụng',
      content: `<p class="hint">Mỗi lần mở Khéo Chi sẽ cần xác thực, để người khác không xem được chi tiêu của bạn.</p>
        <div class="card card--flush set-lock-list">
          ${opt('passkey', icon('face', 22), 'Face ID / vân tay', passkeyOK ? 'Nhanh nhất, dùng khóa của điện thoại' : 'Máy hoặc trình duyệt này chưa hỗ trợ', !passkeyOK)}
          ${opt('pin', icon('lock', 22), 'Mã PIN', 'Dãy số chỉ bạn biết')}
          ${opt('none', '🔓', 'Không khóa', 'Mở app là vào ngay')}
        </div>`,
    });
    sh.body.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-lock]'); if (!t || t.disabled) return;
      const k = t.dataset.lock; if (k === type) { sh.close(); return; }
      sh.close();
      try {
        if (k === 'passkey') await lock.setupPasskey(ctx);
        else if (k === 'pin') await lock.setupPin(ctx);
        else await lock.disable(ctx);
      } catch (err) { console.error(err); ui.toast('Chưa cài được khóa, bạn thử lại nhé', { type: 'err' }); }
      draw();
    });
  }

  function exportData() {
    try {
      const blob = new Blob([store.exportJSON()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `khéo-chi-${store.todayStr()}.json`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      ui.toast('Đã tải file sao lưu', { type: 'ok' });
    } catch (e) { console.error(e); ui.toast('Chưa sao lưu được', { type: 'err' }); }
  }

  async function importData(file) {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { ui.toast('File quá lớn', { type: 'err' }); return; }
    const ok = await ui.confirm({ title: 'Khôi phục từ file này?', message: `Dữ liệu hiện tại trên máy sẽ được thay bằng nội dung trong "${file.name}".`, okText: 'Khôi phục', danger: true });
    if (!ok) return;
    try {
      store.importJSON(await file.text());
      ui.toast('Đã khôi phục dữ liệu', { type: 'ok' });
      navigate(store.settings().onboarded ? 'home' : 'onboarding');
    } catch (e) { console.error(e); ui.toast('File sao lưu không hợp lệ', { type: 'err' }); }
  }

  async function resetData() {
    const ok1 = await ui.confirm({ title: 'Xoá toàn bộ dữ liệu?', message: 'Mọi khoản thu chi, công thức và cài đặt sẽ bị xoá khỏi máy này. Bạn nên sao lưu trước.', okText: 'Tiếp tục', danger: true });
    if (!ok1) return;
    const ok2 = await ui.confirm({ title: 'Lần cuối nhé', message: 'Không thể hoàn tác. Xoá hẳn toàn bộ dữ liệu?', okText: 'Xoá hẳn', cancelText: 'Giữ lại', danger: true });
    if (!ok2) return;
    store.resetAll();
    ui.toast('Đã xoá toàn bộ dữ liệu');
    navigate('onboarding');
  }

  // ------------------------------------------------ sự kiện
  root.addEventListener('click', (e) => {
    const swi = e.target.closest('[data-switch]');
    if (swi) { const k = swi.dataset.switch; const r = { ...store.settings().reports }; r[k] = !r[k]; store.saveSettings({ reports: r }); return; }
    const rv = e.target.closest('[data-review]');
    if (rv) {
      const m = Number(rv.dataset.review); const r = { ...store.settings().reports }; const list = r.reviews || [];
      r.reviews = list.includes(m) ? list.filter((x) => x !== m) : [...list, m].sort((a, b) => a - b);
      store.saveSettings({ reports: r }); return;
    }
    const t = e.target.closest('[data-act]'); if (!t) return;
    switch (t.dataset.act) {
      case 'profile': profileSheet(); break;
      case 'goal': goalSheet(); break;
      case 'formulas': navigate('formulas'); break;
      case 'categories': categoriesSheet(); break;
      case 'source': sourceSheet(t.dataset.id); break;
      case 'add-source': sourceSheet(null); break;
      case 'lock': lockSheet(); break;
      case 'export': exportData(); break;
      case 'import': root.querySelector('[data-file]').click(); break;
      case 'reset': resetData(); break;
      default:
    }
  });
  root.addEventListener('change', (e) => {
    if (e.target.matches('[data-file]')) { const f = e.target.files?.[0]; e.target.value = ''; importData(f); }
  });

  draw();
  loadLock().then((m) => { lockReady = !!m; draw(); });
  return store.subscribe(() => draw());
}
