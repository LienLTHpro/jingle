// Hồ sơ tài chính (#/profile) — thanh % hoàn thiện + danh sách mục. Thu nhập, nơi sống, nợ, tài sản, bảo hiểm,
// thói quen, khẩu vị rủi ro là sheet ngay trong màn này; thành viên, ví, định kỳ, mục tiêu có màn riêng.
import {
  data, esc, money, moneyShort, icon, pageHead, ring, moneyField, textField, chipGroup, bindChips, switchHTML, moneyIn,
  COMPLETION_ITEMS, rid, ymd, monthlyOf,
} from './pf-kit.js';

const INCOME_KINDS = [{ id: 'luong', name: 'Lương' }, { id: 'kinh-doanh', name: 'Kinh doanh' }, { id: 'thu-them', name: 'Thu thêm' }, { id: 'cho-thue', name: 'Cho thuê' }, { id: 'luong-huu', name: 'Lương hưu' }, { id: 'khac', name: 'Khác' }];
const AREAS = [{ id: 'ha-noi', name: 'Hà Nội' }, { id: 'tp-hcm', name: 'TP.HCM' }, { id: 'do-thi-khac', name: 'Đô thị khác' }, { id: 'nong-thon', name: 'Nông thôn' }];
const HOUSING = [{ id: 'thue', name: 'Thuê nhà' }, { id: 'so-huu', name: 'Nhà của mình' }, { id: 'tra-gop', name: 'Đang trả góp' }, { id: 'o-cung-gia-dinh', name: 'Ở cùng gia đình' }];
const DEBT_KINDS = [{ id: 'vay-ngan-hang', name: 'Vay ngân hàng' }, { id: 'tra-gop', name: 'Trả góp' }, { id: 'vay-the-chap', name: 'Thế chấp' }, { id: 'vay-nguoi-than', name: 'Vay người thân' }, { id: 'khac', name: 'Khác' }];
const ASSET_KINDS = [{ id: 'vang', name: 'Vàng', icon: '🪙' }, { id: 'chung-khoan', name: 'Chứng khoán', icon: '📈' }, { id: 'chung-chi-quy', name: 'Chứng chỉ quỹ', icon: '📊' }, { id: 'tien-gui-co-ky-han', name: 'Tiền gửi kỳ hạn', icon: '🏦' }, { id: 'bat-dong-san', name: 'Bất động sản', icon: '🏡' }, { id: 'xe', name: 'Xe', icon: '🚗' }, { id: 'bao-hiem-tich-luy', name: 'BH tích lũy', icon: '🛡️' }, { id: 'khac', name: 'Khác', icon: '💎' }];
const INS_KINDS = [{ id: 'bhyt', name: 'BHYT' }, { id: 'bhxh', name: 'BHXH' }, { id: 'nhan-tho', name: 'Nhân thọ' }, { id: 'suc-khoe', name: 'Sức khỏe' }, { id: 'xe', name: 'Xe' }, { id: 'nha', name: 'Nhà' }, { id: 'khac', name: 'Khác' }];
const PAY_FREQ = [{ id: 'month', name: 'Tháng' }, { id: 'quarter', name: 'Quý' }, { id: 'year', name: 'Năm' }];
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

export function render(root, ctx) {
  const { store, ui, navigate, params } = ctx;
  const D = data(store);

  function summary(key) {
    const p = D.profile() || {};
    switch (key) {
      case 'members': { const m = D.members().filter((x) => !x.isSelf); return m.length ? m.map((x) => x.name).slice(0, 3).join(', ') + (m.length > 3 ? '…' : '') : p.livesAlone ? 'Sống một mình' : ''; }
      case 'home': { const h = p.housing || {}; const st = HOUSING.find((x) => x.id === h.status); return st ? `${st.name}${h.monthlyCost ? ` · ${moneyShort(h.monthlyCost)}/tháng` : ''}${p.area ? ` · ${AREAS.find((a) => a.id === p.area)?.name || ''}` : ''}` : ''; }
      case 'incomes': { const inc = p.incomes || []; return inc.length ? `${inc.length} nguồn · ${moneyShort(D.monthlyIncome())}/tháng` : ''; }
      case 'accounts': { const a = D.accounts(); return a.length ? `${a.length} ví · có thể tiêu ${moneyShort(D.spendableTotal())}` : ''; }
      case 'recurring': { const r = D.recurrings({ active: true }); return r.length ? `${r.length} khoản · ~${moneyShort(r.filter((x) => x.type !== 'thu').reduce((s, x) => s + monthlyOf(x), 0))}/tháng` : ''; }
      case 'debts': { const d = D.debts().filter((x) => x.direction !== 'cho-vay'); return d.length ? `${d.length} khoản · dư nợ ${moneyShort(d.reduce((s, x) => s + num(x.balance), 0))}` : p.noDebt ? 'Không có khoản nợ' : ''; }
      case 'assets': { const a = D.assets(); return a.length ? `${a.length} tài sản · ${moneyShort(a.reduce((s, x) => s + num(x.value), 0))}` : p.noAssets ? 'Chưa có tài sản' : ''; }
      case 'insurance': { const i = p.insurances || []; return i.length ? `${i.length} hợp đồng` : p.noInsurance ? 'Chưa có bảo hiểm' : ''; }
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
          <p class="pf-comp__why">${next ? `${esc(next.why)}.` : 'Tuyệt vời! Jingle đã đủ thông tin để phân tích chính xác.'}</p>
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
    const sh = ui.sheet({ title: 'Tên gọi', content: `${textField('pf-name', 'Jingle gọi bạn là', store.settings().name, { placeholder: 'Tên hoặc biệt danh', max: 30 })}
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

  // --- thu nhập
  function incomesSheet() {
    const p = D.profile() || {};
    listSheet({
      title: 'Thu nhập', items: p.incomes || [], addLabel: 'Thêm nguồn thu', empty: 'Chưa có nguồn thu nào. Thêm lương kèm ngày nhận để Jingle dự báo dòng tiền.',
      rowHTML: (x) => `<span class="row__icon set-ic">💼</span><span class="row__main"><span class="row__title">${esc(x.name)}</span><span class="row__sub">${x.day ? `Nhận ngày ${x.day}` : 'Chưa có ngày nhận'}${x.variable ? ' · dao động' : ''}</span></span><span class="row__end money">${esc(moneyShort(x.amount))}</span>`,
      onAdd: () => incomeForm(null), onOpen: (x) => incomeForm(x),
    });
  }
  function incomeForm(inc, { onDone } = {}) {
    const x = inc ? { ...inc } : { id: rid('inc'), name: 'Lương', kind: 'luong', amount: 0, day: 5, variable: false, accountId: null, recurringId: null };
    const accs = D.accounts();
    const { form } = formSheet({
      title: inc ? 'Sửa nguồn thu' : 'Nguồn thu mới',
      html: `${textField('inc-name', 'Tên', x.name, { placeholder: 'VD: Lương công ty' })}
        ${chipGroup('kind', INCOME_KINDS, x.kind, { label: 'Loại' })}
        ${moneyField('inc-amt', 'Số tiền mỗi tháng', x.amount)}
        ${textField('inc-day', 'Nhận vào ngày (1–31)', x.day ?? '', { inputmode: 'numeric', max: 2, placeholder: 'VD: 5' })}
        <div class="row pf-switch-row"><span class="row__main"><span class="row__title">Số tiền dao động</span><span class="row__sub">Thưởng, hoa hồng, kinh doanh</span></span>${switchHTML('variable', x.variable, 'Số tiền dao động')}</div>
        ${accs.length ? chipGroup('acc', accs.map((a) => ({ id: a.id, name: a.name, icon: a.icon })), x.accountId, { label: 'Nhận vào ví' }) : ''}`,
      onSave: (f) => {
        x.name = val(f, '#inc-name') || 'Thu nhập'; x.amount = getAmt(); const d = intVal(f, '#inc-day'); x.day = d && d >= 1 && d <= 31 ? d : null;
        const list = [...(D.profile().incomes || [])]; const i = list.findIndex((y) => y.id === x.id);
        if (i >= 0) list[i] = x; else list.push(x);
        D.saveProfile({ incomes: list }); onDone?.(); return true;
      },
      onDelete: inc ? () => D.saveProfile({ incomes: (D.profile().incomes || []).filter((y) => y.id !== x.id) }) : null, deleteLabel: 'Xoá nguồn thu',
    });
    const getAmt = moneyIn(form, '#inc-amt');
    bindChips(form, 'kind', (v) => { x.kind = v; });
    bindChips(form, 'acc', (v) => { x.accountId = v; });
    form.querySelector('[data-switch]').addEventListener('click', (e) => { x.variable = !x.variable; e.currentTarget.setAttribute('aria-checked', String(x.variable)); });
  }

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
        ${moneyField('home-cost', 'Tiền nhà mỗi tháng (thuê hoặc trả góp)', h.monthlyCost, { hint: 'Jingle tự tạo khoản định kỳ "Tiền nhà" để nhắc hạn.' })}`,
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

  // --- bảo hiểm
  function insuranceSheet() {
    const p = D.profile() || {};
    listSheet({
      title: 'Bảo hiểm', items: p.insurances || [], addLabel: 'Thêm hợp đồng', empty: 'Thêm bảo hiểm đang có để Jingle nhắc ngày tái tục và xem ai trong nhà chưa có bảo hiểm.',
      noneKey: 'noInsurance', noneLabel: 'Nhà mình chưa có bảo hiểm',
      rowHTML: (x) => `<span class="row__icon set-ic">🛡️</span><span class="row__main"><span class="row__title">${esc(x.name)}</span><span class="row__sub">${(x.memberIds || []).map((id) => D.member(id)?.name).filter(Boolean).join(', ') || INS_KINDS.find((k) => k.id === x.kind)?.name || ''}${x.renewDate ? ` · tái tục ${x.renewDate.slice(8, 10)}/${x.renewDate.slice(5, 7)}` : ''}</span></span><span class="row__end money">${esc(moneyShort(x.premium))}</span>`,
      onAdd: () => insuranceForm(null), onOpen: (x) => insuranceForm(x),
    });
  }
  function insuranceForm(ins) {
    const x = ins ? { ...ins } : { id: rid('ins'), name: '', kind: 'nhan-tho', memberIds: ['me'], premium: 0, freq: 'year', renewDate: null, coverage: null, recurringId: null };
    let remind = !ins;
    const mems = D.members();
    const { form } = formSheet({
      title: ins ? 'Sửa bảo hiểm' : 'Bảo hiểm mới',
      html: `${chipGroup('kind', INS_KINDS, x.kind, { label: 'Loại' })}
        ${textField('i-name', 'Tên hợp đồng', x.name, { placeholder: 'VD: Nhân thọ Prudential' })}
        ${mems.length > 1 ? chipGroup('mem', mems.map((m) => ({ id: m.id, name: m.name, icon: m.icon })), x.memberIds, { multi: true, label: 'Người được bảo hiểm' }) : ''}
        ${moneyField('i-prem', 'Phí mỗi kỳ', x.premium)}
        ${chipGroup('freq', PAY_FREQ, x.freq, { label: 'Đóng theo' })}
        <div class="field"><label for="i-renew">Ngày đóng phí / tái tục tiếp theo</label><input id="i-renew" class="input" type="date" value="${esc(x.renewDate || '')}"></div>
        ${!x.recurringId ? `<div class="row pf-switch-row"><span class="row__main"><span class="row__title">Nhắc đóng phí</span><span class="row__sub">Tạo khoản định kỳ</span></span>${switchHTML('remind', remind, 'Nhắc đóng phí')}</div>` : ''}`,
      onSave: (f) => {
        x.name = val(f, '#i-name') || `Bảo hiểm ${INS_KINDS.find((k) => k.id === x.kind)?.name || ''}`.trim(); x.premium = getPrem(); x.renewDate = val(f, '#i-renew') || null;
        if (remind && !x.recurringId && x.premium && x.renewDate) {
          const rd = x.renewDate;
          const r = D.saveRecurring({ type: 'chi', name: x.name, kind: 'insurance', amount: x.premium, amountVaries: false, categoryId: 'bao-hiem', accountId: store.settings().defaultAccountId || store.settings().defaultSourceId || null,
            forWho: x.memberIds?.length === 1 ? x.memberIds[0] : null, necessity: 'thiet-yeu', freq: x.freq, interval: 1, day: Number(rd.slice(8, 10)), month: Number(rd.slice(5, 7)), startDate: ymd(new Date()), endDate: null,
            remindDaysBefore: Math.max(7, store.settings().reminders?.daysBefore ?? 2), autoLog: 'ask', lastLoggedDue: null, skipped: [], usage: null, usageAskedAt: null, active: true });
          x.recurringId = r?.id || null;
        }
        const list = [...(D.profile().insurances || [])]; const i = list.findIndex((y) => y.id === x.id);
        if (i >= 0) list[i] = x; else list.push(x);
        D.saveProfile({ insurances: list, noInsurance: false }); return true;
      },
      onDelete: ins ? () => D.saveProfile({ insurances: (D.profile().insurances || []).filter((y) => y.id !== x.id) }) : null, deleteLabel: 'Xoá hợp đồng',
    });
    const getPrem = moneyIn(form, '#i-prem');
    bindChips(form, 'kind', (v) => { x.kind = v; });
    bindChips(form, 'freq', (v) => { x.freq = v; });
    bindChips(form, 'mem', (v) => { x.memberIds = v; });
    form.querySelector('[data-switch="remind"]')?.addEventListener('click', (e) => { remind = !remind; e.currentTarget.setAttribute('aria-checked', String(remind)); });
  }

  // --- thói quen
  function habitsSheet() {
    const habits = { ...(D.profile()?.habits || {}) };
    const sh = ui.sheet({
      title: 'Thói quen chi tiêu',
      content: `<p class="hint pf-sheet-intro">Trả lời nhanh để Jingle gợi ý hạn mức hợp với nhà mình.</p>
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
