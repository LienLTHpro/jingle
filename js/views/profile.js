// Hồ sơ tài chính (#/profile) — thanh % hoàn thiện + danh sách mục. Thu nhập, nơi sống, nợ, tài sản, bảo hiểm,
// thói quen, khẩu vị rủi ro là sheet ngay trong màn này; thành viên, ví, định kỳ, mục tiêu có màn riêng.
import {
  data, esc, money, moneyShort, icon, pageHead, ring, moneyField, textField, chipGroup, bindChips, switchHTML, moneyIn,
  COMPLETION_ITEMS, ymd, monthlyOf, sched, INCOME_KINDS, incomeKind, kindShort, normIncome, mountSchedulePicker, pickSchedule, toSchedule,
  monthStripHTML, whoName, templateOf, incomeAutoName,
} from './pf-kit.js';
import { editRecurring, splitAskHTML, runSplit, INS_KINDS, prefillFromTemplate, dismissSplit } from './recurring.js';

const AREAS = [{ id: 'ha-noi', name: 'Hà Nội' }, { id: 'tp-hcm', name: 'TP.HCM' }, { id: 'do-thi-khac', name: 'Đô thị khác' }, { id: 'nong-thon', name: 'Nông thôn' }];
const HOUSING = [{ id: 'thue', name: 'Thuê nhà' }, { id: 'so-huu', name: 'Nhà của mình' }, { id: 'tra-gop', name: 'Đang trả góp' }, { id: 'o-cung-gia-dinh', name: 'Ở cùng gia đình' }];
const DEBT_KINDS = [{ id: 'vay-ngan-hang', name: 'Vay ngân hàng' }, { id: 'tra-gop', name: 'Trả góp' }, { id: 'vay-the-chap', name: 'Thế chấp' }, { id: 'vay-nguoi-than', name: 'Vay người thân' }, { id: 'khac', name: 'Khác' }];
const ASSET_KINDS = [{ id: 'vang', name: 'Vàng', icon: '🪙' }, { id: 'chung-khoan', name: 'Chứng khoán', icon: '📈' }, { id: 'chung-chi-quy', name: 'Chứng chỉ quỹ', icon: '📊' }, { id: 'tien-gui-co-ky-han', name: 'Tiền gửi kỳ hạn', icon: '🏦' }, { id: 'bat-dong-san', name: 'Bất động sản', icon: '🏡' }, { id: 'xe', name: 'Xe', icon: '🚗' }, { id: 'bao-hiem-tich-luy', name: 'BH tích lũy', icon: '🛡️' }, { id: 'khac', name: 'Khác', icon: '💎' }];
const RISK = [
  { id: 'than-trong', name: 'Thận trọng', desc: 'Ưu tiên an toàn: gửi tiết kiệm, trái phiếu. Giả định ~5%/năm.' },
  { id: 'can-bang', name: 'Cân bằng', desc: 'Kết hợp tiết kiệm và chứng chỉ quỹ. Giả định ~7%/năm.' },
  { id: 'mao-hiem', name: 'Mạo hiểm', desc: 'Chấp nhận lên xuống để lời nhiều hơn. Giả định ~9%/năm.' },
];
export const HABIT_QS = [
  { key: 'eatOutPerWeek', q: 'Một tuần nhà mình ăn ngoài, gọi đồ ăn mấy bữa?', opts: [['0', '0'], ['1-2', '1–2'], ['3-5', '3–5'], ['6-10', '6–10'], ['10+', '>10']] },
  { key: 'onlineShopping', q: 'Bạn mua sắm online thường xuyên cỡ nào?', opts: [['hiem', 'Hiếm khi'], ['thang', 'Vài lần/tháng'], ['tuan', 'Vài lần/tuần'], ['ngay', 'Gần như ngày nào']] },
  { key: 'coffeePerWeek', q: 'Cà phê, trà sữa một tuần mấy lần?', opts: [['0', '0'], ['1-3', '1–3'], ['4-7', '4–7'], ['7+', '>7']] },
  { key: 'transport', q: 'Đi lại chủ yếu bằng gì?', opts: [['xe-may', 'Xe máy'], ['o-to', 'Ô tô'], ['xe-cong-nghe', 'Xe công nghệ'], ['cong-cong', 'Công cộng']] },
  { key: 'eventsPerMonth', q: 'Một tháng thường có mấy đám hiếu hỉ?', opts: [['0', '0'], ['1-2', '1–2'], ['3+', '3+']] },
];
const ICONS = { members: '👨‍👩‍👧', home: '🏠', incomes: '💼', accounts: '👛', recurring: '🔁', debts: '🧾', assets: '💎', insurance: '🛡️', goals: '🎯', habits: '☕', risk: '🧭' };
const num = (v) => Number(v) || 0;

const AUTOLOG_IN = [{ id: 'ask', name: 'Hỏi tôi' }, { id: 'auto', name: 'Tự ghi' }, { id: 'off', name: 'Chỉ để dự báo' }];
/**
 * Form nguồn thu đầy đủ (sheet), dùng ở Hồ sơ và khởi tạo ("Thêm chi tiết").
 * Thứ tự: Loại → Của ai → Tên → Số tiền (+ Dao động) → Lịch → Ví nhận → Thêm chi tiết.
 * opts: { preset, onDone(income), onDelete }
 */
export function openIncomeForm(ctx, inc, { preset = null, onDone, onDelete } = {}) {
  const { store, ui } = ctx;
  const D = data(store);
  const x = normIncome(inc ? { ...inc } : { incomeKind: 'luong', memberId: 'me', amount: 0, ...(preset || {}) });
  if (!inc && !preset?.freq) Object.assign(x, toSchedule(incomeKind(x.incomeKind).sched.freq === 'months' ? 'months' : incomeKind(x.incomeKind).sched.freq, { day: incomeKind(x.incomeKind).sched.day, months: incomeKind(x.incomeKind).sched.months }));
  if (!inc && !preset?.name) x.name = incomeAutoName(x.incomeKind, x.memberId, D, x.months);
  let autoName = !inc || x.name === incomeAutoName(x.incomeKind, x.memberId, D, x.months);
  if (!inc) x.variable = !!(incomeKind(x.incomeKind).variable ?? incomeKind(x.incomeKind).varies);
  const mems = D.members();
  const accs = D.accounts();
  const sh = ui.sheet({ title: inc ? 'Sửa nguồn thu' : 'Nguồn thu mới', content: '<form class="pf-form" novalidate></form>' });
  const form = sh.body.querySelector('form');
  let picker = null, getAmt = () => x.amount, getMin = () => x.amountMin, getMax = () => x.amountMax, getGross = () => x.gross;
  const read = () => {
    x.name = form.querySelector('#inc-name')?.value.trim() || x.name;
    x.amount = getAmt() || 0;
    if (x.variable) { x.amountMin = getMin() || null; x.amountMax = getMax() || null; }
    x.gross = getGross() || null;
    if (picker) Object.assign(x, picker.get());
    const sd = form.querySelector('#inc-start')?.value; const ed = form.querySelector('#inc-end')?.value;
    if (sd) x.startDate = sd; if (form.querySelector('#inc-end')) x.endDate = ed || null;
  };
  const draw = () => {
    if (picker) Object.assign(x, picker.get());
    form.innerHTML = `${chipGroup('kind', INCOME_KINDS.map((k) => ({ id: k.id, name: k.id === 'thuong' ? 'Thưởng' : k.name, icon: k.icon })), x.incomeKind, { label: 'Loại' })}
      ${mems.length > 1 ? chipGroup('who', [...mems.map((m) => ({ id: m.id, name: m.isSelf ? 'Tôi' : m.name, icon: m.icon })), { id: 'ca-nha', name: 'Chung cả nhà', icon: '🏠' }], x.memberId, { label: 'Của ai' }) : ''}
      ${textField('inc-name', 'Tên', x.name, { placeholder: 'VD: Lương công ty', max: 50 })}
      ${moneyField('inc-amt', x.variable ? 'Thường khoảng (thực nhận)' : 'Số tiền thực nhận mỗi lần', x.amount, { hint: 'Số tiền về tài khoản, gần đúng là được.' })}
      <div class="row pf-switch-row"><span class="row__main"><span class="row__title">Số tiền dao động</span><span class="row__sub">Thưởng, hoa hồng, kinh doanh</span></span>${switchHTML('variable', x.variable, 'Số tiền dao động')}</div>
      ${x.variable ? `<div class="pf-2col">${moneyField('inc-min', 'Thấp nhất', x.amountMin || 0)}${moneyField('inc-max', 'Cao nhất', x.amountMax || 0)}</div>` : ''}
      <div class="field"><span class="field-label">Nhận</span><div data-sched></div></div>
      ${accs.length ? chipGroup('acc', accs.map((a) => ({ id: a.id, name: a.name, icon: a.icon })), x.accountId, { label: 'Nhận vào ví' }) : ''}
      <details class="collapse pf-more"><summary>Thêm chi tiết</summary>
        <div class="pf-2col"><div class="field"><label for="inc-start">Bắt đầu</label><input id="inc-start" class="input" type="date" value="${esc(x.startDate || '')}"></div>
          <div class="field"><label for="inc-end">Kết thúc (nếu có)</label><input id="inc-end" class="input" type="date" value="${esc(x.endDate || '')}"></div></div>
        ${chipGroup('autolog', AUTOLOG_IN, x.autoLog || 'ask', { label: 'Khi đến ngày nhận' })}
        ${chipGroup('remind', [0, 1, 2, 3].map((d) => ({ id: String(d), name: d ? `${d} ngày` : 'Đúng ngày' })), String(x.remindDaysBefore ?? 0), { label: 'Báo trước' })}
        ${moneyField('inc-gross', 'Số trước thuế (chỉ ghi chú)', x.gross || 0)}
      </details>
      <div class="sheet__actions"><button class="btn btn--primary btn--block" type="submit">Lưu</button>
        ${inc ? '<button class="btn btn--danger btn--block" type="button" data-del>Xoá nguồn thu</button>' : ''}</div>`;
    getAmt = moneyIn(form, '#inc-amt'); getGross = moneyIn(form, '#inc-gross');
    if (x.variable) { getMin = moneyIn(form, '#inc-min'); getMax = moneyIn(form, '#inc-max'); }
    picker = mountSchedulePicker(form.querySelector('[data-sched]'), x, { type: 'thu', name: x.name, keepStart: !!inc, dayChips: x.freq === 'month' ? [1, 5, 10, 15, 20, 25] : null,
      onChange: (s) => { if (autoName && x.incomeKind === 'thuong') { x.months = s.months; const n = incomeAutoName(x.incomeKind, x.memberId, D, s.months); form.querySelector('#inc-name').value = n; x.name = n; } } });
    bindChips(form, 'kind', (v) => {
      read(); x.incomeKind = v; const k = incomeKind(v);
      x.categoryId = k.categoryId; x.kind = k.legacy || x.kind;
      if (!inc) { Object.assign(x, toSchedule(k.sched.freq === 'months' ? 'months' : k.sched.freq, { day: k.sched.day, months: k.sched.months })); x.variable = !!(k.variable ?? k.varies); }
      if (autoName) x.name = incomeAutoName(v, x.memberId, D, x.months);
      draw();
    });
    bindChips(form, 'who', (v) => { x.memberId = v; if (autoName) { x.name = incomeAutoName(x.incomeKind, v, D, x.months); form.querySelector('#inc-name').value = x.name; } });
    bindChips(form, 'acc', (v) => { x.accountId = v; });
    bindChips(form, 'autolog', (v) => { x.autoLog = v; });
    bindChips(form, 'remind', (v) => { x.remindDaysBefore = Number(v); });
    form.querySelector('#inc-name').addEventListener('input', () => { autoName = false; });
    form.querySelector('[data-switch="variable"]').addEventListener('click', () => { read(); x.variable = !x.variable; draw(); });
    form.querySelector('[data-del]')?.addEventListener('click', async () => {
      sh.close(); if (await ui.confirm({ title: 'Xoá nguồn thu?', message: 'Khoản thu đã ghi vẫn được giữ.', okText: 'Xoá', danger: true })) { D.deleteIncome(x.id); ui.toast('Đã xoá'); onDelete?.(x); }
    });
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault(); read();
    if (!x.name) x.name = incomeAutoName(x.incomeKind, x.memberId, D, x.months);
    const saved = D.saveIncome({ ...x, variable: !!x.variable, amountVaries: !!x.variable });
    if (x.memberId && x.memberId !== 'me' && D.profile().singleEarner) D.saveProfile({ singleEarner: false });
    sh.close(); ui.toast('Đã lưu', { type: 'ok' }); onDone?.(saved);
  });
  draw();
  return sh;
}

export function render(root, ctx) {
  const { store, ui, navigate, params } = ctx;
  const D = data(store);

  function summary(key) {
    const p = D.profile() || {};
    switch (key) {
      case 'members': { const m = D.members().filter((x) => !x.isSelf); return m.length ? m.map((x) => x.name).slice(0, 3).join(', ') + (m.length > 3 ? '…' : '') : p.livesAlone ? 'Sống một mình' : ''; }
      case 'home': { const h = p.housing || {}; const st = HOUSING.find((x) => x.id === h.status); return st ? `${st.name}${h.monthlyCost ? ` · ${moneyShort(h.monthlyCost)}/tháng` : ''}${p.area ? ` · ${AREAS.find((a) => a.id === p.area)?.name || ''}` : ''}` : ''; }
      case 'incomes': { const inc = D.incomes(); const ppl = new Set(inc.map((x) => x.memberId)).size; return inc.length ? `${ppl > 1 ? `${ppl} người · ` : ''}${inc.length} nguồn · ~${moneyShort(D.monthlyIncome())}/tháng` : ''; }
      case 'accounts': { const a = D.accounts(); return a.length ? `${a.length} ví · có thể tiêu ${moneyShort(D.spendableTotal())}` : ''; }
      case 'recurring': { const r = D.recurrings({ active: true }).filter((x) => x.type !== 'thu'); return r.length ? `${r.length} khoản · ~${moneyShort(r.reduce((s, x) => s + monthlyOf(x), 0))}/tháng` : ''; }
      case 'debts': { const d = D.debts().filter((x) => x.direction !== 'cho-vay'); return d.length ? `${d.length} khoản · dư nợ ${moneyShort(d.reduce((s, x) => s + num(x.balance), 0))}` : p.noDebt ? 'Không có khoản nợ' : ''; }
      case 'assets': { const a = D.assets(); return a.length ? `${a.length} tài sản · ${moneyShort(a.reduce((s, x) => s + num(x.value), 0))}` : p.noAssets ? 'Chưa có tài sản' : ''; }
      case 'insurance': { const i = insList(); return i.length ? `${i.length} hợp đồng · ~${moneyShort(i.reduce((s, x) => s + monthlyOf(x), 0))}/tháng` : p.noInsurance ? 'Chưa có bảo hiểm' : ''; }
      case 'goals': { const g = D.goals({ status: 'active' }); return g.length ? `${g.length} mục tiêu · ưu tiên 1: ${g[0].title}` : ''; }
      case 'habits': { const n = Object.values(p.habits || {}).filter((v) => v != null).length; return n ? `Đã trả lời ${n}/5 câu` : ''; }
      case 'risk': return RISK.find((r) => r.id === p.riskProfile)?.name || '';
      default: return '';
    }
  }

  function draw() {
    const comp = D.profileCompletion();
    const byKey = Object.fromEntries(comp.items.map((i) => [i.key, i]));
    const items = COMPLETION_ITEMS.map((it) => ({ ...it, ...(byKey[it.key] || {}) }));
    const next = items.filter((i) => !i.done).sort((a, b) => b.weight - a.weight)[0];
    const s = store.settings();
    root.innerHTML = `${pageHead('Hồ sơ tài chính')}
      <div class="card card--hero pf-comp">
        ${ring(comp.pct / 100, { size: 64 })}
        <div class="pf-comp__main">
          <p class="pf-comp__label">Hoàn thiện ${comp.pct}%</p>
          <p class="pf-comp__why">${next ? `${esc(next.why)}.` : 'Tuyệt vời! Kipi đã đủ thông tin để phân tích chính xác.'}</p>
          ${next ? `<a class="btn btn--primary btn--sm pf-comp__cta" href="${next.route}">Thêm ${esc(next.label.toLowerCase())}</a>` : ''}
        </div>
      </div>
      <p class="hint pf-note">Câu nào cũng bỏ qua được. Điền tới đâu, phân tích chính xác tới đó.</p>

      <div class="card card--flush set-group pf-list">
        <button class="row row--tap set-row" data-sec="name"><span class="row__icon set-ic">🙂</span>
          <span class="row__main"><span class="row__title">Tên gọi</span><span class="row__sub">${esc(s.name || 'Chưa đặt')}</span></span>
          <span class="set-chev">${icon('chevron', 18)}</span></button>
        ${items.map((it) => {
          const sum = summary(it.key);
          return `<button class="row row--tap set-row" data-sec="${it.key}">
            <span class="row__icon set-ic">${ICONS[it.key]}</span>
            <span class="row__main"><span class="row__title">${esc(it.label)}</span><span class="row__sub">${sum ? esc(sum) : `Chưa có, thêm để ${esc(it.why.charAt(0).toLowerCase() + it.why.slice(1))}`}</span></span>
            ${it.done ? `<span class="pf-done" aria-label="Đã có">${icon('check', 16)}</span>` : ''}
            <span class="set-chev">${icon('chevron', 18)}</span></button>`;
        }).join('')}
      </div>`;
  }

  // ------------------------------------------------------------ sheets
  function nameSheet() {
    const sh = ui.sheet({ title: 'Tên gọi', content: `${textField('pf-name', 'Kipi gọi bạn là', store.settings().name, { placeholder: 'Tên hoặc biệt danh', max: 30 })}
      <div class="sheet__actions"><button class="btn btn--primary btn--block" data-save>Lưu</button></div>` });
    sh.body.querySelector('[data-save]').onclick = () => {
      const name = sh.body.querySelector('#pf-name').value.trim();
      store.saveSettings({ name });
      const me = D.members().find((m) => m.isSelf); if (me && name) D.saveMember({ ...me, name });
      sh.close();
    };
  }

  /** Sheet danh sách + nút thêm, chạm 1 dòng thì mở form. */
  function listSheet({ title, items, rowHTML, onAdd, onOpen, empty, noneKey, noneLabel, addLabel }) {
    const p = D.profile() || {};
    const sh = ui.sheet({
      title,
      content: `${items.length ? `<div class="card card--flush set-group pf-sheet-list">${items.map((it, i) => `<button class="row row--tap set-row" data-i="${i}">${rowHTML(it)}<span class="set-chev">${icon('chevron', 18)}</span></button>`).join('')}</div>`
        : `<p class="hint pf-empty">${esc(empty)}</p>`}
        <div class="sheet__actions"><button class="btn btn--soft btn--block" data-add>${icon('plus', 18)} ${esc(addLabel)}</button>
        ${noneKey && !items.length ? `<button class="btn btn--ghost btn--block" data-none aria-pressed="${!!p[noneKey]}">${p[noneKey] ? '✓ ' : ''}${esc(noneLabel)}</button>` : ''}</div>`,
    });
    sh.body.addEventListener('click', (e) => {
      const r = e.target.closest('[data-i]'); if (r) { sh.close(); setTimeout(() => onOpen(items[Number(r.dataset.i)]), 120); return; }
      if (e.target.closest('[data-add]')) { sh.close(); setTimeout(onAdd, 120); return; }
      if (e.target.closest('[data-none]')) { D.saveProfile({ [noneKey]: !p[noneKey] }); sh.close(); ui.toast('Đã ghi nhận', { type: 'ok' }); }
    });
    return sh;
  }
  function formSheet({ title, html, onSave, onDelete, deleteLabel = 'Xoá' }) {
    const sh = ui.sheet({ title, content: `<form class="pf-form" novalidate>${html}
      <div class="sheet__actions"><button class="btn btn--primary btn--block" type="submit">Lưu</button>
      ${onDelete ? `<button class="btn btn--danger btn--block" type="button" data-del>${esc(deleteLabel)}</button>` : ''}</div></form>` });
    const form = sh.body.querySelector('form');
    form.addEventListener('submit', (e) => { e.preventDefault(); if (onSave(form) !== false) { sh.close(); ui.toast('Đã lưu', { type: 'ok' }); } });
    form.querySelector('[data-del]')?.addEventListener('click', async () => {
      sh.close(); const ok = await ui.confirm({ title: `${deleteLabel}?`, okText: deleteLabel, danger: true }); if (ok) { onDelete(); ui.toast('Đã xoá'); }
    });
    return { sh, form };
  }
  const val = (form, sel) => form.querySelector(sel)?.value.trim() ?? '';
  const intVal = (form, sel) => { const n = parseInt(val(form, sel), 10); return Number.isFinite(n) ? n : null; };

  // --- thu nhập (INCOME_SCHEDULE_SPEC 2.6): thẻ tổng quy đều, nhóm theo người, form đầy đủ
  function incomesSheet() {
    const all = D.incomes({ active: null });
    const live = all.filter((x) => x.active !== false && !(x.endDate && x.endDate < ymd(new Date())));
    const ended = all.filter((x) => !live.includes(x));
    const avg = D.monthlyIncome();
    const reg = live.filter((x) => x.freq === 'month' && (Number(x.interval) || 1) === 1).reduce((s, x) => s + sched.perMonth(x), 0);
    const yearly = live.filter((x) => !(x.freq === 'month' && (Number(x.interval) || 1) === 1)).reduce((s, x) => s + sched.perMonth(x) * 12, 0);
    const mems = D.members();
    const spouse = mems.find((m) => m.relation === 'vo-chong');
    const p = D.profile() || {};
    const askSpouse = spouse && !p.singleEarner && live.length && !live.some((x) => x.memberId === spouse.id);
    const people = [...new Set(live.map((x) => x.memberId))];
    const personName = (id) => (id === 'me' ? (whoName(D, 'me') === 'Tôi' ? 'Tôi' : whoName(D, 'me')) : whoName(D, id) || 'Người khác');
    const rowHTML = (x) => `<button class="row row--tap set-row${ended.includes(x) ? ' pf-archived' : ''}" data-inc="${esc(x.id)}"><span class="row__icon set-ic">${incomeKind(x.incomeKind).icon}</span>
      <span class="row__main"><span class="row__title">${esc(x.name)}</span><span class="row__sub">${esc(sched.label(x))}${x.variable ? ' · dao động' : ''}${ended.includes(x) ? ' · đã kết thúc' : ''}</span></span>
      <span class="row__end money amt-thu">${esc(moneyShort(x.amount))}</span><span class="set-chev">${icon('chevron', 18)}</span></button>`;
    const sh = ui.sheet({
      title: 'Thu nhập',
      content: `${live.length ? `<div class="card pf-inc-sum"><p class="pf-inc-sum__label">Thu nhập nhà mình</p><p class="pf-inc-sum__big money">~${esc(moneyShort(avg))}<small>/tháng</small></p>
          <p class="pf-inc-sum__sub">Hằng tháng ${esc(moneyShort(reg))}${yearly ? ` · Thưởng, khoản theo năm ${esc(moneyShort(yearly))}/năm` : ''}${yearly ? '<br>Đã chia đều ra 12 tháng.' : ''}</p></div>` : ''}
        ${askSpouse ? `<div class="pf-split pf-inc-ask"><p class="pf-split__q"><b>Thêm thu nhập của ${esc(spouse.name)}?</b> Nhập đủ các nguồn để Kipi tính đúng thu chi tháng.</p>
          <div class="pf-split__acts"><button type="button" class="btn btn--soft btn--sm" data-add-spouse>Thêm</button><button type="button" class="btn btn--ghost btn--sm" data-single>Chỉ mình tôi có thu nhập</button></div></div>` : ''}
        ${people.map((pid) => { const xs = live.filter((x) => x.memberId === pid); return `<section class="pf-inc-grp"><h3 class="pf-inc-grp__t">${esc(personName(pid))} · ${xs.length} nguồn · ~${esc(moneyShort(xs.reduce((s, x) => s + sched.perMonth(x), 0)))}/tháng</h3>
          <div class="card card--flush set-group">${xs.map(rowHTML).join('')}</div></section>`; }).join('')}
        ${ended.length ? `<section class="pf-inc-grp"><h3 class="pf-inc-grp__t">Đã kết thúc</h3><div class="card card--flush set-group">${ended.map(rowHTML).join('')}</div></section>` : ''}
        ${!all.length ? '<p class="hint pf-empty">Chưa có nguồn thu nào. Thêm lương kèm ngày nhận, cả lương của vợ/chồng và thưởng Tết, để Kipi tính đúng thu nhập tháng.</p>' : ''}
        <div class="sheet__actions"><button class="btn btn--soft btn--block" data-add>${icon('plus', 18)} Thêm nguồn thu</button></div>`,
    });
    sh.body.addEventListener('click', (e) => {
      const r = e.target.closest('[data-inc]'); if (r) { sh.close(); setTimeout(() => incomeForm(D.income(r.dataset.inc)), 120); return; }
      if (e.target.closest('[data-add]')) { sh.close(); setTimeout(() => incomeForm(null), 120); return; }
      if (e.target.closest('[data-add-spouse]')) { sh.close(); setTimeout(() => incomeForm(null, { preset: { memberId: spouse.id, incomeKind: 'luong' } }), 120); return; }
      if (e.target.closest('[data-single]')) { D.saveProfile({ singleEarner: true }); sh.close(); ui.toast('Đã ghi nhận', { type: 'ok' }); }
    });
  }
  function incomeForm(inc, opts = {}) { return openIncomeForm(ctx, inc, { ...opts, onDone: () => { opts.onDone?.(); } }); }

  // --- nơi sống
  function homeSheet() {
    const p = D.profile() || {};
    const h = { status: null, monthlyCost: 0, recurringId: null, ...(p.housing || {}) };
    let area = p.area || null;
    const { form } = formSheet({
      title: 'Nơi sống',
      html: `${chipGroup('area', AREAS, area, { label: 'Bạn sống ở' })}
        ${textField('home-city', 'Thành phố, tỉnh (không bắt buộc)', p.city || '', { placeholder: 'VD: Hà Nội' })}
        ${chipGroup('status', HOUSING, h.status, { label: 'Nhà ở' })}
        ${moneyField('home-cost', 'Tiền nhà mỗi tháng (thuê hoặc trả góp)', h.monthlyCost, { hint: 'Kipi tự tạo khoản định kỳ "Tiền nhà" để nhắc hạn.' })}`,
      onSave: (f) => {
        const cost = getCost();
        const housing = { ...h, monthlyCost: cost };
        if (cost > 0 && ['thue', 'tra-gop'].includes(h.status) && !(h.recurringId && D.recurring?.(h.recurringId))) {
          const r = D.saveRecurring({ type: 'chi', name: h.status === 'thue' ? 'Tiền thuê nhà' : 'Trả góp nhà', kind: h.status === 'thue' ? 'bill' : 'debt', amount: cost, amountVaries: false,
            categoryId: h.status === 'thue' ? 'nha-cua' : 'tra-no', accountId: store.settings().defaultAccountId || store.settings().defaultSourceId || null, forWho: 'ca-nha', necessity: 'thiet-yeu',
            freq: 'month', interval: 1, day: 5, startDate: ymd(new Date()), endDate: null, remindDaysBefore: store.settings().reminders?.daysBefore ?? 2, autoLog: 'ask', lastLoggedDue: null, skipped: [], usage: null, usageAskedAt: null, active: true });
          housing.recurringId = r?.id || null;
          ui.toast('Đã thêm khoản định kỳ tiền nhà (ngày 5, sửa trong Khoản định kỳ)', { duration: 4200 });
        }
        D.saveProfile({ area, city: val(f, '#home-city') || null, housing }); return true;
      },
    });
    const getCost = moneyIn(form, '#home-cost');
    bindChips(form, 'area', (v) => { area = v; });
    bindChips(form, 'status', (v) => { h.status = v; });
  }

  // --- nợ
  function debtsSheet() {
    listSheet({
      title: 'Khoản nợ', items: D.debts({ includeClosed: true }), addLabel: 'Thêm khoản nợ', empty: 'Thêm khoản vay, trả góp để theo dõi dư nợ và nhắc ngày trả.',
      noneKey: 'noDebt', noneLabel: 'Tôi không có khoản nợ nào',
      rowHTML: (d) => `<span class="row__icon set-ic">${d.direction === 'cho-vay' ? '🤝' : '🧾'}</span><span class="row__main"><span class="row__title">${esc(d.name)}</span><span class="row__sub">${d.direction === 'cho-vay' ? 'Cho vay' : DEBT_KINDS.find((k) => k.id === d.kind)?.name || ''}${d.ratePct ? ` · ${String(d.ratePct).replace('.', ',')}%/năm` : ''}${d.closed ? ' · đã tất toán' : ''}</span></span><span class="row__end money">${esc(moneyShort(d.balance))}</span>`,
      onAdd: () => debtForm(null), onOpen: (d) => debtForm(d),
    });
  }
  function debtForm(debt) {
    const d = debt ? { ...debt } : { name: '', direction: 'no', kind: 'vay-ngan-hang', principal: 0, balance: 0, balanceDate: ymd(new Date()), ratePct: 0, termMonths: null, monthlyPayment: null, dueDay: null, counterpart: null, recurringId: null, note: '', closed: false };
    let remind = !debt;
    const { form } = formSheet({
      title: debt ? 'Sửa khoản nợ' : 'Khoản nợ mới',
      html: `<div class="segmented pf-seg" data-dir><button type="button" data-v="no" aria-pressed="${d.direction === 'no'}">Mình đang nợ</button><button type="button" data-v="cho-vay" aria-pressed="${d.direction === 'cho-vay'}">Mình cho vay</button></div>
        ${textField('d-name', 'Tên khoản', d.name, { placeholder: 'VD: Trả góp xe, Vay mua nhà' })}
        ${chipGroup('kind', DEBT_KINDS, d.kind, { label: 'Loại' })}
        ${moneyField('d-bal', 'Dư nợ hiện tại', d.balance)}
        <details class="collapse pf-more"><summary>Thêm chi tiết (lãi suất, kỳ trả)</summary>
          ${moneyField('d-pri', 'Số tiền vay ban đầu', d.principal)}
          ${textField('d-rate', 'Lãi suất năm (%)', d.ratePct || '', { inputmode: 'decimal', max: 5, placeholder: 'VD: 9,5' })}
          ${textField('d-term', 'Kỳ hạn (tháng)', d.termMonths ?? '', { inputmode: 'numeric', max: 3 })}
          ${textField('d-cp', 'Vay của / cho ai vay', d.counterpart || '', { placeholder: 'VD: Techcombank, chị Lan' })}
        </details>
        ${moneyField('d-pay', 'Trả mỗi tháng', d.monthlyPayment || 0)}
        ${textField('d-due', 'Ngày trả hằng tháng (1–31)', d.dueDay ?? '', { inputmode: 'numeric', max: 2 })}
        ${!d.recurringId ? `<div class="row pf-switch-row"><span class="row__main"><span class="row__title">Nhắc trả hằng tháng</span><span class="row__sub">Tạo khoản định kỳ để nhắc và tự giảm dư nợ</span></span>${switchHTML('remind', remind, 'Nhắc trả hằng tháng')}</div>` : ''}
        ${debt ? `<div class="row pf-switch-row"><span class="row__main"><span class="row__title">Đã tất toán</span></span>${switchHTML('closed', d.closed, 'Đã tất toán')}</div>` : ''}`,
      onSave: (f) => {
        d.name = val(f, '#d-name'); if (!d.name) { ui.toast('Nhập tên khoản nợ nhé', { type: 'err' }); return false; }
        d.balance = getBal(); d.principal = getPri() || d.principal || d.balance; d.monthlyPayment = getPay() || null;
        d.ratePct = parseFloat(val(f, '#d-rate').replace(',', '.')) || 0; d.termMonths = intVal(f, '#d-term'); d.dueDay = intVal(f, '#d-due');
        d.counterpart = val(f, '#d-cp') || null; d.balanceDate = ymd(new Date());
        const saved = D.saveDebt(d) || d;
        if (remind && !d.recurringId && d.monthlyPayment && d.dueDay && d.direction === 'no') {
          const r = D.saveRecurring({ type: 'chi', name: d.name, kind: 'debt', amount: d.monthlyPayment, amountVaries: false, categoryId: 'tra-no', accountId: store.settings().defaultAccountId || store.settings().defaultSourceId || null,
            forWho: null, necessity: 'thiet-yeu', freq: 'month', interval: 1, day: Math.min(31, Math.max(1, d.dueDay)), startDate: ymd(new Date()), endDate: null, remindDaysBefore: store.settings().reminders?.daysBefore ?? 2,
            autoLog: 'ask', lastLoggedDue: null, skipped: [], usage: null, usageAskedAt: null, debtId: saved.id, active: true });
          if (r?.id) D.saveDebt({ ...saved, recurringId: r.id });
        }
        if (D.profile().noDebt) D.saveProfile({ noDebt: false });
        return true;
      },
      onDelete: debt ? () => D.deleteDebt(debt.id) : null, deleteLabel: 'Xoá khoản nợ',
    });
    const getBal = moneyIn(form, '#d-bal'), getPri = moneyIn(form, '#d-pri'), getPay = moneyIn(form, '#d-pay');
    bindChips(form, 'kind', (v) => { d.kind = v; });
    form.querySelector('[data-dir]').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; d.direction = b.dataset.v; form.querySelectorAll('[data-dir] [data-v]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
    form.querySelectorAll('[data-switch]').forEach((sw) => sw.addEventListener('click', () => {
      const k = sw.dataset.switch; if (k === 'remind') remind = !remind; else d.closed = !d.closed;
      sw.setAttribute('aria-checked', String(k === 'remind' ? remind : d.closed));
    }));
  }

  // --- tài sản
  function assetsSheet() {
    listSheet({
      title: 'Tài sản', items: D.assets(), addLabel: 'Thêm tài sản', empty: 'Vàng, chứng khoán, tiền gửi có kỳ hạn, nhà, xe… Cập nhật giá trị bằng tay khi cần.',
      noneKey: 'noAssets', noneLabel: 'Tôi chưa có tài sản nào',
      rowHTML: (a) => `<span class="row__icon set-ic">${ASSET_KINDS.find((k) => k.id === a.kind)?.icon || '💎'}</span><span class="row__main"><span class="row__title">${esc(a.name)}</span><span class="row__sub">${a.emergency ? 'Quỹ dự phòng · ' : ''}${a.liquid ? 'rút nhanh được' : 'khó bán nhanh'}</span></span><span class="row__end money">${esc(moneyShort(a.value))}</span>`,
      onAdd: () => assetForm(null), onOpen: (a) => assetForm(a),
    });
  }
  function assetForm(asset) {
    const a = asset ? { ...asset } : { name: '', kind: 'vang', value: 0, valueDate: ymd(new Date()), liquid: true, emergency: false, note: '' };
    const { form } = formSheet({
      title: asset ? 'Sửa tài sản' : 'Tài sản mới',
      html: `${chipGroup('kind', ASSET_KINDS, a.kind, { label: 'Loại' })}
        ${textField('a-name', 'Tên', a.name, { placeholder: 'VD: 2 chỉ vàng SJC' })}
        ${moneyField('a-val', 'Giá trị hiện tại', a.value, { hint: 'Tiền ra vào thường xuyên thì khai báo là Ví, không phải tài sản.' })}
        <div class="row pf-switch-row"><span class="row__main"><span class="row__title">Rút nhanh được</span><span class="row__sub">Bán hoặc rút trong vài ngày</span></span>${switchHTML('liquid', a.liquid, 'Rút nhanh được')}</div>
        <div class="row pf-switch-row"><span class="row__main"><span class="row__title">Là quỹ dự phòng</span><span class="row__sub">Tính vào số tháng dự phòng</span></span>${switchHTML('emergency', a.emergency, 'Là quỹ dự phòng')}</div>`,
      onSave: (f) => {
        a.name = val(f, '#a-name') || ASSET_KINDS.find((k) => k.id === a.kind)?.name || 'Tài sản'; a.value = getVal(); a.valueDate = ymd(new Date());
        D.saveAsset(a); if (D.profile().noAssets) D.saveProfile({ noAssets: false }); return true;
      },
      onDelete: asset ? () => D.deleteAsset(asset.id) : null, deleteLabel: 'Xoá tài sản',
    });
    const getVal = moneyIn(form, '#a-val');
    bindChips(form, 'kind', (v) => { a.kind = v; if (['vang', 'chung-khoan', 'chung-chi-quy', 'tien-gui-co-ky-han'].includes(v)) a.liquid = true; });
    form.querySelectorAll('[data-switch]').forEach((sw) => sw.addEventListener('click', () => { const k = sw.dataset.switch; a[k] = !a[k]; sw.setAttribute('aria-checked', String(a[k])); }));
  }

  // --- bảo hiểm (3.4): chỉ còn một nơi lưu là Recurring kind 'insurance'; Hồ sơ là góc nhìn lên các khoản đó
  function insList() { return D.recurrings().filter((r) => r.kind === 'insurance' || templateOf(r) === 'bao-hiem'); }
  function insuranceSheet() {
    const p = D.profile() || {};
    const list = insList();
    const live = list.filter((r) => r.active !== false);
    const monthly = live.reduce((s, r) => s + monthlyOf(r), 0);
    const sugg = new Set((D.suggestSplits() || []).map((x) => x.recurringId));
    const mems = D.members();
    const ins = (r) => (r.insuredIds?.length ? r.insuredIds : r.forWho ? [r.forWho] : []);
    const byWho = [...mems.map((m) => m.id), 'ca-nha', '']
      .map((id) => ({ id, items: live.filter((r) => (id ? ins(r)[0] === id : !ins(r).length)) })).filter((g) => g.items.length);
    const legacy = (p.insurances || []).filter((x) => !x.recurringId || !D.recurring(x.recurringId));
    const sh = ui.sheet({
      title: 'Bảo hiểm',
      content: `${live.length ? `<div class="card pf-inc-sum"><p class="pf-inc-sum__label">Phí bảo hiểm tính đều</p><p class="pf-inc-sum__big money">~${esc(moneyShort(monthly))}<small>/tháng</small></p>
          <p class="pf-inc-sum__sub">${live.length} hợp đồng · cả năm ${esc(moneyShort(monthly * 12))}</p>${monthStripHTML(live)}</div>` : ''}
        ${byWho.map((g) => `<section class="pf-inc-grp">${byWho.length > 1 || g.id ? `<h3 class="pf-inc-grp__t">${esc(g.id ? whoName(D, g.id) : 'Chưa chọn người được bảo hiểm')}</h3>` : ''}
          <div class="card card--flush set-group">${g.items.map((r) => `<button class="row row--tap set-row" data-ins="${esc(r.id)}"><span class="row__icon set-ic">🛡️</span>
            <span class="row__main"><span class="row__title">${esc(r.name)}</span><span class="row__sub">${esc(sched.label(r))}${r.provider ? ` · ${esc(r.provider)}` : ''}${ins(r).length > 1 ? ` · ${ins(r).length} người` : ''}</span></span>
            <span class="row__end money">${esc(moneyShort(r.amount))}</span><span class="set-chev">${icon('chevron', 18)}</span></button>${sugg.has(r.id) ? splitAskHTML(r) : ''}`).join('')}</div></section>`).join('')}
        ${legacy.length ? `<p class="hint">${legacy.length} hợp đồng nhập ở bản cũ đang được chuyển sang Khoản định kỳ.</p>` : ''}
        ${!list.length ? '<p class="hint pf-empty">Thêm từng hợp đồng bảo hiểm (nhân thọ, sức khỏe, xe…) để Kipi nhắc đúng ngày đóng phí của từng cái.</p>' : ''}
        <div class="sheet__actions"><button class="btn btn--soft btn--block" data-add>${icon('plus', 18)} Thêm hợp đồng</button>
        ${list.length ? '<a class="btn btn--ghost btn--block" href="#/recurring?tab=all&group=bao-hiem">Xem trong Khoản định kỳ</a>' : ''}
        ${!list.length ? `<button class="btn btn--ghost btn--block" data-none aria-pressed="${!!p.noInsurance}">${p.noInsurance ? '✓ ' : ''}Nhà mình chưa có bảo hiểm</button>` : ''}</div>`,
    });
    sh.body.addEventListener('click', (e) => {
      const r = e.target.closest('[data-ins]'); if (r) { sh.close(); setTimeout(() => insuranceForm(D.recurring(r.dataset.ins)), 120); return; }
      if (e.target.closest('[data-add]')) { sh.close(); setTimeout(() => insuranceForm(null), 120); return; }
      const sp = e.target.closest('[data-split]'); if (sp) { sh.close(); setTimeout(() => runSplit(ctx, sp.dataset.split, {}), 120); return; }
      const no = e.target.closest('[data-split-no]'); if (no) { dismissSplit(store, D, no.dataset.splitNo); no.closest('[data-split-box]')?.remove(); return; }
      if (e.target.closest('[data-none]')) { D.saveProfile({ noInsurance: !p.noInsurance }); sh.close(); ui.toast('Đã ghi nhận', { type: 'ok' }); }
    });
  }
  function insuranceForm(r) {
    const pre = r ? null : { ...prefillFromTemplate(store, 'bao-hiem'), name: '', kind: 'insurance', categoryId: 'bao-hiem' };
    editRecurring(ctx, r, pre, { insurance: true, onSaved: () => { if (D.profile().noInsurance) D.saveProfile({ noInsurance: false }); } });
  }

  // --- thói quen
  function habitsSheet() {
    const habits = { ...(D.profile()?.habits || {}) };
    const sh = ui.sheet({
      title: 'Thói quen chi tiêu',
      content: `<p class="hint pf-sheet-intro">Trả lời nhanh để Kipi gợi ý hạn mức hợp với nhà mình.</p>
        ${HABIT_QS.map((q) => chipGroup(q.key, q.opts.map(([id, name]) => ({ id, name })), habits[q.key] ?? null, { label: q.q })).join('')}
        <div class="sheet__actions"><button class="btn btn--primary btn--block" data-save>Lưu</button></div>`,
    });
    HABIT_QS.forEach((q) => bindChips(sh.body, q.key, (v) => { habits[q.key] = v; }));
    sh.body.querySelector('[data-save]').onclick = () => { D.saveProfile({ habits }); sh.close(); ui.toast('Đã lưu thói quen', { type: 'ok', action: 'Gợi ý hạn mức', onAction: () => navigate('budgets?suggest=1') }); };
  }

  // --- khẩu vị rủi ro
  function riskSheet() {
    const cur = D.profile()?.riskProfile;
    const sh = ui.sheet({
      title: 'Khẩu vị rủi ro',
      content: `<p class="hint pf-sheet-intro">Dùng để chọn mức lợi nhuận giả định khi tính mục tiêu. Giả định tham khảo, không phải tư vấn đầu tư.</p>
        <div class="card card--flush set-pick">${RISK.map((r) => `<button class="row row--tap set-row" data-v="${r.id}" aria-pressed="${cur === r.id}">
          <span class="row__main"><span class="row__title">${r.name}</span><span class="row__sub set-pick__desc">${r.desc}</span></span>${cur === r.id ? `<span class="set-lock-on">${icon('check', 20)}</span>` : ''}</button>`).join('')}</div>`,
    });
    sh.body.addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (!b) return; D.saveProfile({ riskProfile: b.dataset.v }); sh.close(); });
  }

  function open(sec, { isNew = false } = {}) {
    switch (sec) {
      case 'name': return nameSheet();
      case 'members': return navigate('members');
      case 'accounts': return navigate('accounts');
      case 'recurring': return navigate('recurring');
      case 'goals': return navigate('goals');
      case 'incomes': return isNew ? incomeForm(null) : incomesSheet();
      case 'home': return homeSheet();
      case 'debts': return isNew ? debtForm(null) : debtsSheet();
      case 'assets': return isNew ? assetForm(null) : assetsSheet();
      case 'insurance': return isNew ? insuranceForm(null) : insuranceSheet();
      case 'habits': return habitsSheet();
      case 'risk': return riskSheet();
      default: return null;
    }
  }

  root.addEventListener('click', (e) => { const b = e.target.closest('[data-sec]'); if (b) open(b.dataset.sec); });
  draw();
  if (params.section) setTimeout(() => open(params.section, { isNew: params.new === '1' }), 60);
  return store.subscribe(() => draw());
}
