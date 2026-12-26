// Khoản định kỳ (#/recurring) — tiền nhà, điện nước, học phí, bảo hiểm… kèm nhắc hạn và file lịch .ics.
// Bản 2.4 (INCOME_SCHEDULE_SPEC 3.4, 3.5, 6): ba tab Sắp tới · Tất cả · Lịch năm; "Tất cả" gom theo nhóm (templateId),
// nhóm ≥ 2 khoản co thành 1 dòng, mở ra thấy từng hợp đồng + dải lịch 12 tháng; gợi ý tách khoản gộp; nhân bản.
import {
  data, esc, money, moneyShort, icon, pageHead, moneyField, textField, chipGroup, bindChips, switchHTML, moneyIn,
  dm, ymd, parseYmd, download, COMMON_FIXED, NECESSITY, sched, mountSchedulePicker, pickSchedule, defaultScheduleFor, templateOf, groupMeta,
  monthStripHTML, NAME_HINT, isMultiTemplate, whoName, fmtDMY,
} from './pf-kit.js';

const KINDS = [
  { id: 'bill', name: 'Hóa đơn', icon: '🧾' }, { id: 'subscription', name: 'Đăng ký', icon: '📺' }, { id: 'insurance', name: 'Bảo hiểm', icon: '🛡️' },
  { id: 'debt', name: 'Trả nợ', icon: '💳' }, { id: 'saving', name: 'Để dành', icon: '🐷' }, { id: 'other', name: 'Khác', icon: '🔁' },
];
const AUTOLOG = [
  { id: 'ask', name: 'Hỏi tôi', desc: 'Đến hạn hiện "Đã trả?" để bấm 1 chạm' },
  { id: 'auto', name: 'Tự ghi', desc: 'Tự ghi khi đến hạn' },
  { id: 'off', name: 'Chỉ để dự báo', desc: 'Không ghi, chỉ tính dòng tiền' },
];
const USAGE = [{ id: 'thuong-xuyen', name: 'Thường xuyên' }, { id: 'thinh-thoang', name: 'Thỉnh thoảng' }, { id: 'it-dung', name: 'Gần như không' }];
export const INS_KINDS = [{ id: 'nhan-tho', name: 'Nhân thọ' }, { id: 'suc-khoe', name: 'Sức khỏe' }, { id: 'xe', name: 'Xe' }, { id: 'nha', name: 'Nhà' }, { id: 'bhyt', name: 'BHYT' }, { id: 'bhxh', name: 'BHXH' }, { id: 'khac', name: 'Khác' }];
const SPLIT_Q = { 'bao-hiem': 'Nhà mình có mấy hợp đồng bảo hiểm?', 'hoc-phi': 'Nhà mình đóng học phí cho mấy bạn nhỏ?', 'tra-gop': 'Nhà mình đang trả góp mấy khoản?' };
const kindIcon = (r) => r.icon || COMMON_FIXED.find((c) => c.id === templateOf(r))?.icon || KINDS.find((k) => k.id === r.kind)?.icon || '🔁';
/** Khóa nhóm như store.recurringGroups: 't:<templateId>' hoặc 'r:<id>'. */
const groupKey = (r) => (templateOf(r) ? `t:${templateOf(r)}` : `r:${r.id}`);
/** Prefill để thêm khoản giống r (chưa lưu, chỉ lưu khi bấm Lưu): giữ lịch, hạng mục, ví, nhắc; xóa tên, số tiền. */
export function cloneDraft(r) {
  if (!r) return null;
  const { id: _i, lastLoggedDue: _l, skipped: _s, usage: _u, usageAskedAt: _ua, debtId: _d, fromInsuranceId: _f, ...rest } = JSON.parse(JSON.stringify(r));
  return { ...rest, templateId: templateOf(r), name: '', amount: 0, lastLoggedDue: null, skipped: [], splitDismissed: true, active: true };
}
const amtText = (r) => (r.amountVaries && !r.amount ? '~?' : moneyShort(r.amount));
const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };

/** Một khoản mới để trống. */
function blank(store, over = {}) {
  const s = store.settings();
  const t = new Date();
  return { type: 'chi', name: '', kind: 'bill', amount: 0, amountVaries: false, categoryId: 'hoa-don', accountId: s.defaultAccountId || s.defaultSourceId || null, forWho: null, necessity: 'thiet-yeu',
    freq: 'month', interval: 1, day: t.getDate(), month: null, startDate: ymd(t), endDate: null, remindDaysBefore: s.reminders?.daysBefore ?? 2, autoLog: 'ask', lastLoggedDue: null, skipped: [],
    usage: null, usageAskedAt: null, active: true, templateId: null, ...over };
}

/** Prefill theo khoản gợi ý (COMMON_FIXED). */
export function prefillFromTemplate(store, tid) {
  const c = COMMON_FIXED.find((x) => x.id === tid); if (!c) return {};
  const rem = store.settings().reminders?.daysBefore ?? 2;
  return { templateId: c.id, name: c.name, categoryId: c.categoryId, kind: c.kind || 'bill', amountVaries: !!c.amountVaries, ...defaultScheduleFor(c),
    remindDaysBefore: ['bao-hiem', 'hoc-phi'].includes(c.id) ? Math.max(7, rem) : rem };
}

/**
 * Form thêm/sửa khoản định kỳ (dùng ở màn Định kỳ và Hồ sơ → Bảo hiểm).
 * Thứ tự: Tên → Số tiền → Lịch (+ kỳ tới) → Thêm chi tiết. Chọn "Khoản thu" thì chuyển sang form nguồn thu.
 */
export function editRecurring(ctx, r0, prefill = null, { onSaved, insurance = false } = {}) {
  const { store, ui, navigate } = ctx;
  const D = data(store);
  const isNew = !r0;
  const r = r0 ? { ...r0 } : blank(store, prefill || {});
  if (!r.templateId) r.templateId = templateOf(r);
  const cats = () => store.categories('chi').filter((c) => !c.hidden || c.id === r.categoryId);
  const accs = D.accounts();
  const mems = D.members();
  const sh = ui.sheet({ title: isNew ? (insurance || r.kind === 'insurance' ? 'Hợp đồng bảo hiểm mới' : 'Khoản định kỳ mới') : (r.kind === 'insurance' ? 'Sửa hợp đồng bảo hiểm' : 'Sửa khoản định kỳ'), content: '<form class="pf-form" novalidate></form>' });
  const f = sh.body.querySelector('form');
  let getAmt = () => r.amount, getMin = () => r.amountMin, getMax = () => r.amountMax, getCov = () => r.coverage;
  let picker = null;
  const isDebt = () => r.kind === 'debt' || r.templateId === 'tra-gop';
  const isIns = () => r.kind === 'insurance';
  const drawForm = () => {
    if (picker) Object.assign(r, picker.get());
    const catList = cats();
    const memOpts = [...mems.map((m) => ({ id: m.id, name: m.name, icon: m.icon })), { id: 'ca-nha', name: 'Cả nhà', icon: '🏠' }];
    f.innerHTML = `
      ${insurance ? '' : `<div class="segmented pf-seg" data-type><button type="button" data-v="chi" aria-pressed="true">Khoản chi</button><button type="button" data-v="thu" aria-pressed="false">Khoản thu</button></div>`}
      ${textField('r-name', isIns() ? 'Tên hợp đồng' : 'Tên', r.name, { placeholder: NAME_HINT[r.templateId] || (isIns() ? NAME_HINT['bao-hiem'] : 'VD: Học phí bé Na, Netflix'), max: 60 })}
      ${moneyField('r-amt', r.amountVaries ? 'Số tiền thường khoảng' : (isIns() ? 'Phí mỗi kỳ' : 'Số tiền mỗi kỳ'), r.amount)}
      <div class="row pf-switch-row"><span class="row__main"><span class="row__title">Số tiền thay đổi mỗi kỳ</span><span class="row__sub">Điện, nước: Kipi hỏi số tiền khi ghi</span></span>${switchHTML('amountVaries', r.amountVaries, 'Số tiền thay đổi mỗi kỳ')}</div>
      ${r.amountVaries ? `<div class="pf-2col">${moneyField('r-min', 'Thấp nhất', r.amountMin || 0)}${moneyField('r-max', 'Cao nhất', r.amountMax || 0)}</div>` : ''}
      <div class="field"><span class="field-label">Đóng</span><div data-sched></div></div>
      ${mems.length > 1 ? chipGroup('who', memOpts, r.forWho, { label: isIns() ? 'Người được bảo hiểm chính' : 'Chi cho ai' }) : ''}
      <details class="collapse pf-more"${isNew && !isIns() ? '' : ' open'}><summary>Thêm chi tiết</summary>
        ${isIns() ? `${chipGroup('inskind', INS_KINDS, r.insKind || null, { label: 'Loại bảo hiểm' })}
          ${mems.length > 1 ? chipGroup('insured', mems.map((m) => ({ id: m.id, name: m.name, icon: m.icon })), r.insuredIds || (r.forWho && r.forWho !== 'ca-nha' ? [r.forWho] : []), { multi: true, label: 'Ai được bảo hiểm (gói gia đình chọn nhiều)' }) : ''}
          ${textField('r-prov', 'Công ty bảo hiểm', r.provider || '', { placeholder: 'VD: Prudential, Bảo Việt' })}
          ${moneyField('r-cov', 'Số tiền bảo hiểm (quyền lợi)', r.coverage || 0)}` : ''}
        ${insurance ? '' : chipGroup('kind', KINDS, r.kind, { label: 'Loại' })}
        ${chipGroup('cat', catList.map((c) => ({ id: c.id, name: c.name, icon: c.icon })), r.categoryId, { label: 'Hạng mục' })}
        ${accs.length ? chipGroup('acc', accs.map((a) => ({ id: a.id, name: a.name, icon: a.icon })), r.accountId, { label: 'Trả từ ví' }) : ''}
        ${chipGroup('nec', NECESSITY.filter((n) => n.id !== 'boc-dong'), r.necessity, { label: 'Mức cần thiết' })}
        ${r.kind === 'subscription' ? chipGroup('usage', USAGE, r.usage, { label: 'Bạn dùng dịch vụ này thế nào?' }) : ''}
        <div class="pf-2col"><div class="field"><label for="r-start">Bắt đầu</label><input id="r-start" class="input" type="date" value="${esc(r.startDate || '')}"></div>
          <div class="field"><label for="r-end">${isIns() ? 'Hết hạn hợp đồng' : 'Kết thúc (nếu có)'}</label><input id="r-end" class="input" type="date" value="${esc(r.endDate || '')}"></div></div>
        ${isDebt() ? `<div class="field"><label for="r-left">Còn mấy kỳ</label><input id="r-left" class="input" inputmode="numeric" maxlength="3" placeholder="VD: 18 (tự tính ngày kết thúc)"><p class="hint" data-left-hint></p></div>` : ''}
        ${chipGroup('remind', [0, 1, 2, 3, 5, 7, 14].map((d) => ({ id: String(d), name: d ? `${d} ngày` : 'Đúng ngày' })), String(r.remindDaysBefore ?? 2), { label: 'Báo trước' })}
        ${chipGroup('autolog', AUTOLOG, r.autoLog, { label: 'Khi đến hạn' })}
        <p class="hint" data-autolog-desc>${esc(AUTOLOG.find((a) => a.id === r.autoLog)?.desc || '')}</p>
      </details>
      <div class="sheet__actions"><button class="btn btn--primary btn--block" type="submit">Lưu</button>
        ${!isNew ? `<button type="button" class="btn btn--soft btn--block" data-dup>${icon('plus', 18)} Thêm khoản giống thế này</button>
        <button type="button" class="btn btn--ghost btn--block" data-ics>📅 Thêm vào Lịch điện thoại</button>
        <button type="button" class="btn btn--ghost btn--block" data-toggle>${r.active === false ? 'Bật lại' : 'Tạm tắt'}</button>
        <button type="button" class="btn btn--danger btn--block" data-del>Xoá khoản này</button>` : ''}</div>`;
    getAmt = moneyIn(f, '#r-amt');
    if (r.amountVaries) { getMin = moneyIn(f, '#r-min'); getMax = moneyIn(f, '#r-max'); }
    if (isIns()) getCov = moneyIn(f, '#r-cov');
    picker = mountSchedulePicker(f.querySelector('[data-sched]'), r, { week: true, type: 'chi', name: r.name, keepStart: !isNew });
    bindChips(f, 'kind', (v) => { readText(); r.kind = v; drawForm(); });
    bindChips(f, 'cat', (v) => { r.categoryId = v; });
    bindChips(f, 'acc', (v) => { r.accountId = v; });
    bindChips(f, 'who', (v) => { r.forWho = v; });
    bindChips(f, 'insured', (v) => { r.insuredIds = v; });
    bindChips(f, 'inskind', (v) => { r.insKind = v; });
    bindChips(f, 'nec', (v) => { r.necessity = v; });
    bindChips(f, 'usage', (v) => { r.usage = v; r.usageAskedAt = ymd(new Date()); });
    bindChips(f, 'remind', (v) => { r.remindDaysBefore = Number(v); });
    bindChips(f, 'autolog', (v) => { r.autoLog = v; f.querySelector('[data-autolog-desc]').textContent = AUTOLOG.find((a) => a.id === v)?.desc || ''; });
    f.querySelector('[data-switch="amountVaries"]').addEventListener('click', () => { readText(); r.amountVaries = !r.amountVaries; drawForm(); });
    f.querySelector('#r-left')?.addEventListener('input', (e) => {
      const n = parseInt(e.target.value, 10); const hint = f.querySelector('[data-left-hint]');
      if (!(n > 0)) { hint.textContent = ''; return; }
      const s = { ...r, ...picker.get(), endDate: null };
      const dues = sched.dueDates(s, ymd(new Date()), addDays(ymd(new Date()), 365 * 30)).slice(0, n);
      const end = dues[dues.length - 1];
      if (end) { f.querySelector('#r-end').value = end; hint.textContent = `Kỳ cuối: ${fmtDMY(end)}`; }
    });
    f.querySelector('[data-type]')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-v]'); if (!b || b.dataset.v !== 'thu') return;
      sh.close(); setTimeout(() => navigate('profile?section=incomes&new=1'), 120);
    });
    f.querySelector('[data-ics]')?.addEventListener('click', () => { readText(); downloadIcs(ctx, [r.id]); });
    f.querySelector('[data-dup]')?.addEventListener('click', () => {
      readText(); sh.close();
      setTimeout(() => editRecurring(ctx, null, cloneDraft({ ...r0, ...pickSchedule(r) }), { onSaved, insurance }), 140);
    });
    f.querySelector('[data-toggle]')?.addEventListener('click', () => { D.saveRecurring({ ...r0, active: r0.active === false }); sh.close(); ui.toast(r0.active === false ? 'Đã bật lại' : 'Đã tạm tắt'); });
    f.querySelector('[data-del]')?.addEventListener('click', async () => {
      sh.close(); if (await ui.confirm({ title: `Xoá "${r.name}"?`, message: 'Các khoản đã ghi vẫn được giữ.', okText: 'Xoá', danger: true })) { D.deleteRecurring(r.id); ui.toast('Đã xoá'); onSaved?.(); }
    });
  };
  function readText() {
    r.name = f.querySelector('#r-name')?.value.trim() ?? r.name; r.amount = getAmt();
    if (r.amountVaries) { r.amountMin = getMin() || null; r.amountMax = getMax() || null; }
    if (isIns()) { r.provider = f.querySelector('#r-prov')?.value.trim() || null; r.coverage = getCov() || null; }
    if (picker) Object.assign(r, picker.get());
    if (f.querySelector('#r-start')) { r.startDate = f.querySelector('#r-start').value || r.startDate; r.endDate = f.querySelector('#r-end').value || null; }
  }
  f.addEventListener('submit', (e) => {
    e.preventDefault(); readText();
    if (!r.name) { const g = r.templateId ? groupMeta(r.templateId, r) : null; if (g && COMMON_FIXED.some((c) => c.id === r.templateId)) r.name = g.name; }
    if (!r.name) { ui.toast('Nhập tên khoản nhé', { type: 'err' }); return; }
    if (!r.amount && !r.amountVaries) { ui.toast('Nhập số tiền, hoặc bật "Số tiền thay đổi mỗi kỳ"', { type: 'err' }); return; }
    if (r.kind === 'insurance') r.templateId = r.templateId || 'bao-hiem';
    const saved = D.saveRecurring(r); sh.close(); ui.toast(isNew ? 'Đã thêm khoản định kỳ' : 'Đã lưu', { type: 'ok' });
    onSaved?.(saved);
  });
  drawForm();
  return sh;
}

function downloadIcs(ctx, ids) {
  const D = data(ctx.store);
  try { download('kipi-nhac-han.ics', D.icsFor(ids), 'text/calendar;charset=utf-8'); ctx.ui.toast('Đã tải file lịch. Mở file để thêm vào Lịch điện thoại', { type: 'ok', duration: 4500 }); }
  catch (e) { console.error(e); ctx.ui.toast('Chưa tạo được file lịch', { type: 'err' }); }
}

/** "Chỉ 1 hợp đồng": không gợi ý tách nữa. */
export function dismissSplit(store, D, id) {
  if (typeof store.dismissSplit === 'function') return store.dismissSplit(id);
  const r = D.recurring(id); if (r) D.saveRecurring({ ...r, splitDismissed: true });
  return r;
}
/** Khối gợi ý tách khoản gộp (3.5). */
export function splitAskHTML(r) {
  const tid = templateOf(r);
  return `<div class="pf-split" data-split-box="${esc(r.id)}"><p class="pf-split__q"><b>${esc(SPLIT_Q[tid] || 'Có mấy khoản như thế này?')}</b> Tách ra để Kipi nhắc đúng ngày từng hợp đồng.</p>
    <div class="pf-split__acts"><button type="button" class="btn btn--soft btn--sm" data-split="${esc(r.id)}">Tách</button><button type="button" class="btn btn--ghost btn--sm" data-split-no="${esc(r.id)}">Chỉ 1 hợp đồng</button></div></div>`;
}
/** Luồng tách: chọn N → splitRecurring → sửa nhanh tên + số tiền từng hợp đồng. */
export function runSplit(ctx, id, { onDone } = {}) {
  const { store, ui } = ctx; const D = data(store);
  const r = D.recurring(id); if (!r) return;
  const before = Number(r.amount) || 0;
  const sh = ui.sheet({ title: 'Tách thành mấy hợp đồng?', content: `<p class="hint">Bản đang có thành hợp đồng 1 (giữ lịch sử đã ghi). Các hợp đồng mới có cùng lịch, bạn sửa sau.</p>
    <div class="chips pf-split-n">${[2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" class="chip" data-n="${n}">${n}</button>`).join('')}</div>` });
  sh.body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-n]'); if (!b) return;
    const list = D.splitRecurring(id, Number(b.dataset.n)) || [];
    sh.close(); setTimeout(() => quickEdit(list), 140);
  });
  function quickEdit(list) {
    const rows = list.map((x) => D.recurring(x.id) || x);
    const q = ui.sheet({ title: 'Từng hợp đồng', content: `<form class="pf-form pf-quick-edit" novalidate>
      ${rows.map((x, i) => `<div class="pf-qe-row"><input class="input" data-qn="${i}" maxlength="60" value="${esc(x.name || '')}" placeholder="${esc(NAME_HINT[templateOf(x)] || 'Tên')}" aria-label="Tên hợp đồng ${i + 1}">
        <span class="pf-money"><input class="input num" data-qa="${i}" inputmode="numeric" placeholder="0" value="${x.amount ? esc(new Intl.NumberFormat('vi-VN').format(x.amount)) : ''}" aria-label="Số tiền hợp đồng ${i + 1}"><span>đ</span></span></div>`).join('')}
      <p class="pf-qe-total" data-qt aria-live="polite"></p>
      <div class="sheet__actions"><button class="btn btn--primary btn--block" type="submit">Lưu</button></div></form>` });
    const form = q.body.querySelector('form');
    const getters = rows.map((_, i) => moneyIn(form, `[data-qa="${i}"]`));
    const total = () => { const t = getters.reduce((s, g) => s + (g() || 0), 0); form.querySelector('[data-qt]').innerHTML = `Tổng các hợp đồng: <b class="money">${esc(moneyShort(t))}</b> · trước đây ghi ${esc(moneyShort(before))}`; };
    form.addEventListener('input', total); total();
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      rows.forEach((x, i) => D.saveRecurring({ ...D.recurring(x.id), name: form.querySelector(`[data-qn="${i}"]`).value.trim() || x.name, amount: getters[i]() || 0, amountVaries: !getters[i]() }));
      q.close(); ui.toast('Đã tách. Chạm từng hợp đồng để chỉnh ngày đóng', { type: 'ok', duration: 4000 }); onDone?.();
    });
  }
}

export function render(root, ctx) {
  const { store, ui, params, navigate } = ctx;
  const D = data(store);
  let tab = ['all', 'cal'].includes(params.tab) ? params.tab : 'next';
  let calType = 'chi';
  const openGroups = new Set(params.group ? [params.group.includes(':') ? params.group : `t:${params.group}`] : []);

  function draw() {
    const all = D.recurrings();
    const active = all.filter((r) => r.active !== false && r.type !== 'thu');
    const outM = active.reduce((s, r) => s + sched.perMonth(r), 0);
    const inc = D.monthlyIncome();
    const pct = inc > 0 ? Math.round((outM / inc) * 100) : null;
    root.innerHTML = `${pageHead('Khoản định kỳ', { action: `<button class="icon-btn" data-new aria-label="Thêm khoản định kỳ">${icon('plus', 20)}</button>` })}
      ${all.length ? `<div class="card card--hero pf-hero">
        <p class="pf-hero__label">Mỗi tháng cố định chi khoảng</p>
        <p class="pf-hero__big money">${esc(money(Math.round(outM / 1000) * 1000))}</p>
        <p class="pf-hero__sub">${active.length} khoản đang theo dõi${pct != null ? ` · ${pct}% thu nhập` : ''}</p>
        <div class="pf-hero__actions"><button class="btn btn--outline btn--sm" data-ics-all>📅 Thêm tất cả vào Lịch</button></div>
      </div>
      <div class="segmented pf-tabs pf-tabs--3" role="tablist"><button role="tab" data-tab="next" aria-pressed="${tab === 'next'}">Sắp tới</button><button role="tab" data-tab="all" aria-pressed="${tab === 'all'}">Tất cả</button><button role="tab" data-tab="cal" aria-pressed="${tab === 'cal'}">Lịch năm</button></div>
      ${tab === 'next' ? nextHTML() : tab === 'all' ? allHTML() : calHTML()}`
      : `<div class="empty"><div class="empty__art">🔁</div><h3>Chưa có khoản định kỳ</h3><p>Thêm tiền nhà, điện nước, học phí… để Kipi nhắc trước hạn và dự báo dòng tiền.</p><button class="btn btn--soft" data-new>Thêm khoản đầu tiên</button></div>
        <div class="chips pf-quick">${COMMON_FIXED.slice(0, 8).map((c) => `<button class="chip" data-quick="${c.id}">${c.icon} ${esc(c.name)}</button>`).join('')}</div>
        ${incomeLinkHTML()}`}`;
  }

  // ---------------- Sắp tới: khoản chi + khoản thu (nút "Đã nhận")
  function upcomingAll() {
    let list = [];
    try { list = D.v3 ? D.upcoming({ days: 31, includeIncome: true }) : D.upcoming({ days: 31 }); } catch (e) { console.warn(e); }
    list = list.map((u) => ({ ...u, src: u.recurring || u.income || u.source, kind: u.kind || ((u.recurring || u.source)?.type === 'thu' ? 'in' : 'out') }));
    if (!D.v3) {
      const today = ymd(new Date());
      for (const x of D.incomes()) {
        for (const due of sched.dueDates(x, addDays(today, -10), addDays(today, 31))) {
          if ((x.lastLoggedDue && due <= x.lastLoggedDue) || (x.skipped || []).includes(due)) continue;
          const daysLeft = Math.round((parseYmd(due) - parseYmd(today)) / 864e5);
          list.push({ src: x, due, daysLeft, kind: 'in', status: daysLeft < 0 ? 'qua-han' : daysLeft === 0 ? 'hom-nay' : 'sap-den' });
        }
      }
    }
    return list.sort((a, b) => a.due.localeCompare(b.due));
  }
  function nextHTML() {
    const up = upcomingAll();
    if (!up.length) return '<p class="hint pf-empty">31 ngày tới không có khoản nào đến hạn.</p>';
    const canLog = typeof store.logRecurring === 'function';
    const canIn = typeof store.logIncome === 'function';
    return `<div class="card card--flush set-group">${up.map((u) => {
      const r = u.src; const isIn = u.kind === 'in';
      const when = u.status === 'qua-han' ? `<span class="badge badge--over">${isIn ? 'Chưa ghi nhận' : 'Quá hạn'} ${-u.daysLeft} ngày</span>` : u.status === 'hom-nay' ? '<span class="badge badge--warn">Hôm nay</span>' : `<span class="muted">${dm(u.due)} · còn ${u.daysLeft} ngày</span>`;
      const btn = isIn ? (canIn && u.status !== 'sap-den' ? `<button class="btn btn--soft btn--sm" data-got="${esc(r.id)}" data-due="${u.due}">Đã nhận</button>` : '')
        : (canLog && u.status !== 'sap-den' ? `<button class="btn btn--soft btn--sm" data-paid="${esc(r.id)}" data-due="${u.due}">Đã trả</button>` : '');
      return `<div class="row set-row pf-due">
        <span class="row__icon set-ic">${isIn ? '💼' : kindIcon(r)}</span>
        <button class="row__main pf-due__main" ${isIn ? `data-open-inc="${esc(r.id)}"` : `data-open="${esc(r.id)}"`}><span class="row__title">${esc(r.name)}</span><span class="row__sub">${when}</span></button>
        <span class="pf-due__end"><b class="money ${isIn ? 'amt-thu' : ''}">${isIn ? '+' : ''}${esc(amtText(r))}</b>${btn}</span>
      </div>`;
    }).join('')}</div>`;
  }

  // ---------------- Tất cả: nhóm theo templateId
  function incomeLinkHTML() {
    const inc = D.incomes();
    return `<div class="card card--flush set-group pf-inc-link"><a class="row row--tap set-row" href="#/profile?section=incomes"><span class="row__icon set-ic">💼</span>
      <span class="row__main"><span class="row__title">Nguồn thu</span><span class="row__sub">${inc.length ? `${inc.length} nguồn · ~${esc(moneyShort(D.monthlyIncome()))}/tháng · sửa trong Hồ sơ` : 'Chưa có, thêm lương và ngày nhận trong Hồ sơ'}</span></span>
      <span class="set-chev">${icon('chevron', 18)}</span></a></div>`;
  }
  function itemRowHTML(r, { child = false } = {}) {
    const nd = r.active === false ? null : sched.nextDue(r);
    const who = whoName(D, r.forWho);
    return `<button class="row row--tap set-row${child ? ' pf-grp__child' : ''}${r.active === false ? ' pf-archived' : ''}" data-open="${esc(r.id)}">${child ? '' : `<span class="row__icon set-ic">${kindIcon(r)}</span>`}
      <span class="row__main"><span class="row__title">${esc(r.name)}</span><span class="row__sub">${esc(sched.label(r))}${!child && nd ? ` · kỳ tới ${dm(nd)}` : ''}${child && who ? ` · ${esc(who)}` : ''}${r.active === false ? ' · đã tắt' : ''}${r.kind === 'subscription' && r.usage === 'it-dung' ? ' · ít dùng' : ''}</span></span>
      <span class="row__end money">${esc(amtText(r))}</span></button>`;
  }
  function allHTML() {
    const sugg = new Set((D.suggestSplits() || []).map((x) => x.recurringId));
    const groups = (D.recurringGroups({ type: 'chi', active: false }) || []).filter((g) => g.items.length)
      .sort((a, b) => (a.items.every((r) => r.active === false) - b.items.every((r) => r.active === false)) || b.monthly - a.monthly);
    const html = groups.map((g) => {
      if (g.items.length === 1) {
        const r = g.items[0];
        return `<li class="pf-grp">${itemRowHTML(r)}${sugg.has(r.id) ? splitAskHTML(r) : ''}</li>`;
      }
      const open = openGroups.has(g.key);
      const nd = g.nextDue;
      return `<li class="pf-grp${open ? ' is-open' : ''}">
        <button class="row row--tap set-row pf-grp__head" data-grp="${esc(g.key)}" aria-expanded="${open}">
          <span class="row__icon set-ic">${esc(g.icon)}</span>
          <span class="row__main"><span class="row__title">${esc(g.name)} · ${g.count} ${esc(g.unit || (g.templateId === 'bao-hiem' ? 'hợp đồng' : 'khoản'))}</span><span class="row__sub"><b class="money">~${esc(moneyShort(g.monthly))}/tháng</b>${nd ? ` · kỳ tới ${dm(nd)}` : ''}</span></span>
          <span class="set-chev pf-grp__chev">${icon('chevron', 18)}</span></button>
        ${open ? `<div class="pf-grp__body">${g.items.map((r) => itemRowHTML(r, { child: true })).join('')}
          ${monthStripHTML(g.items)}
          <button type="button" class="btn btn--ghost btn--sm pf-grp__add" data-dup="${esc(g.items[g.items.length - 1].id)}">${icon('plus', 16)} Thêm ${esc(g.unit || 'khoản')}</button></div>` : ''}
      </li>`;
    }).join('');
    return `<ul class="card card--flush set-group pf-grps">${html}</ul>${incomeLinkHTML()}`;
  }

  // ---------------- Lịch năm: 12 dòng tháng co gọn
  function calHTML() {
    const cal = D.calendar({ from: `${ymd(new Date()).slice(0, 7)}-01`, months: 12, type: calType === 'all' ? undefined : calType }) || [];
    const inc = D.monthlyIncome({ mode: 'regular' }) || D.monthlyIncome();
    const chip = (id, name) => `<button type="button" class="chip chip--sm" data-cal="${id}" aria-pressed="${calType === id}">${name}</button>`;
    return `<div class="chips pf-cal-filter" role="group" aria-label="Lọc lịch năm">${chip('chi', 'Chi')}${chip('thu', 'Thu')}${chip('all', 'Cả hai')}</div>
      <div class="card card--flush pf-cal">${cal.map((m) => {
        const items = m.items.filter((i) => calType === 'all' || (calType === 'thu' ? i.kind === 'in' : i.kind === 'out'));
        const [y, mo] = m.ym.split('-').map(Number);
        const tot = calType === 'thu' ? m.totalIn : m.totalOut;
        const heavy = 'heavy' in m ? !!m.heavy && calType !== 'thu' : (calType !== 'thu' && inc > 0 && m.totalOut > inc * 0.6 && items.some((i) => i.kind === 'out' && (i.source.freq !== 'month' || Number(i.source.interval) > 1)));
        const lbl = calType === 'all' ? `+${moneyShort(m.totalIn)} · −${moneyShort(m.totalOut)}` : moneyShort(tot);
        return `<details class="pf-cal__m${heavy ? ' is-heavy' : ''}"><summary><span class="pf-cal__name">Tháng ${mo}${y !== new Date().getFullYear() ? `/${y}` : ''}</span><span class="pf-cal__n">${items.length} khoản</span><b class="pf-cal__amt money">${esc(lbl)}</b>${heavy ? '<span class="pf-cal__warn" aria-label="Tháng nặng">⚠</span>' : '<span class="pf-cal__warn"></span>'}</summary>
          ${items.length ? `<ul class="pf-cal__items">${items.map((i) => `<li><span class="pf-cal__d">${dm(i.due)}</span><span class="pf-cal__t">${esc(i.source.name)}</span><b class="money${i.kind === 'in' ? ' amt-thu' : ''}">${i.kind === 'in' ? '+' : ''}${esc(moneyShort(i.amount))}</b></li>`).join('')}</ul>` : '<p class="hint pf-cal__none">Không có khoản nào.</p>'}</details>`;
      }).join('')}</div>`;
  }

  function fromTx(id) {
    const tx = store.transactions({ includeTransfers: true }).find((t) => t.id === id);
    if (!tx) return null;
    const d = Number(tx.date.slice(8, 10));
    const name = tx.place || tx.note || store.category(tx.categoryId)?.name || '';
    return { type: 'chi', name: name.charAt(0).toUpperCase() + name.slice(1), amount: tx.amount, categoryId: tx.categoryId, accountId: tx.accountId || tx.sourceId,
      forWho: tx.forWho || null, day: d, startDate: tx.date, kind: /netflix|spotify|youtube|google one|icloud|chatgpt|claude|vieon|fpt play/i.test(name) ? 'subscription' : 'bill' };
  }

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-new]')) return editRecurring(ctx, null);
    if (e.target.closest('[data-ics-all]')) return downloadIcs(ctx, 'all');
    const tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; draw(); return; }
    const cf = e.target.closest('[data-cal]'); if (cf) { calType = cf.dataset.cal; draw(); return; }
    const g = e.target.closest('[data-grp]'); if (g) { const k = g.dataset.grp; if (openGroups.has(k)) openGroups.delete(k); else openGroups.add(k); draw(); return; }
    const q = e.target.closest('[data-quick]'); if (q) return editRecurring(ctx, null, prefillFromTemplate(store, q.dataset.quick));
    const dup = e.target.closest('[data-dup]');
    if (dup) { const r = D.recurring(dup.dataset.dup); if (r) editRecurring(ctx, null, cloneDraft(r)); return; }
    const sp = e.target.closest('[data-split]'); if (sp) { runSplit(ctx, sp.dataset.split, { onDone: () => { const r = D.recurring(sp.dataset.split); if (r) openGroups.add(groupKey(r)); draw(); } }); return; }
    const spn = e.target.closest('[data-split-no]'); if (spn) { dismissSplit(store, D, spn.dataset.splitNo); return; }
    const paid = e.target.closest('[data-paid]');
    if (paid) {
      const r = D.recurring(paid.dataset.paid);
      try { store.logRecurring(r.id, { due: paid.dataset.due }); ui.toast(`Đã ghi ${r.name}`, { type: 'ok' }); } catch (err) { console.warn(err); ui.toast('Chưa ghi được', { type: 'err' }); }
      return;
    }
    const got = e.target.closest('[data-got]');
    if (got) {
      const x = D.income(got.dataset.got);
      try { store.logIncome(x.id, { due: got.dataset.due }); ui.toast(`Đã ghi nhận ${x.name}`, { type: 'ok' }); } catch (err) { console.warn(err); ui.toast('Chưa ghi được', { type: 'err' }); }
      return;
    }
    const oi = e.target.closest('[data-open-inc]'); if (oi) { navigate('profile?section=incomes'); return; }
    const o = e.target.closest('[data-open]'); if (o) editRecurring(ctx, D.recurring(o.dataset.open));
  });
  draw();
  if (params.fromTx) setTimeout(() => editRecurring(ctx, null, fromTx(params.fromTx) || {}), 60);
  else if (params.new === '1') setTimeout(() => editRecurring(ctx, null, params.template ? prefillFromTemplate(store, params.template) : null), 60);
  else if (params.id) setTimeout(() => { const r = D.recurring(params.id); if (r) editRecurring(ctx, r); }, 60);
  return store.subscribe(() => draw());
}
