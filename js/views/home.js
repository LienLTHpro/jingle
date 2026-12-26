// Trang chủ bản 2 (docs/PRODUCT_V2.md 8.2): thoáng — hôm nay tiêu được bao nhiêu, mic, việc sắp đến hạn,
// 1 gợi ý duy nhất, 3 khoản gần đây, các hũ thu gọn 1 dòng. Không hiện khối rỗng.
import { money, moneyShort, dateLabel, greeting, monthLabel, escapeHTML } from '../format.js';
import { upcomingOf, monthPlanOf, forecastOf, warningText, shownWarnings } from './reports.js';
import { marketTeaser } from './market.js';

const WD = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const has = (store, fn) => typeof store[fn] === 'function';
const INCOME_ICON = { luong: '💼', thuong: '🎁', 'luong-13': '🧧', 'phu-cap': '🍱', 'lam-them': '✨', 'kinh-doanh': '🏪', 'cho-thue': '🏠', 'lai-co-tuc': '📈', 'luong-huu': '👵', 'duoc-cho': '💝', khac: '🪙' };
let lastHero = null;     // để số tiền "đếm" nhẹ khi đổi
let bootDone = false;
let jarsOpen = false;    // chạy tự ghi định kỳ / chụp tháng 1 lần mỗi phiên (dự phòng nếu app.js chưa gọi)

/** ISO week key: 2026-W52 */
function weekKey(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-W${pad(Math.ceil(((t - y0) / 86400000 + 1) / 7))}`;
}

export function render(root, ctx) {
  const { store, ui } = ctx;
  root.classList.add('home');
  // tải sẵn luồng ghi nhận để mở nhanh (giữ được "cú chạm" cho mic trên Safari)
  import('./capture.js').catch(() => {});

  if (!bootDone) {
    bootDone = true;
    try { if (has(store, 'runAutoLog')) store.runAutoLog(); } catch (e) { console.warn('runAutoLog', e); }
    try {
      if (has(store, 'snapshotMonth') && has(store, 'snapshots')) {
        const d = new Date(); const prev = new Date(d.getFullYear(), d.getMonth() - 1, 1);
        const key = `${prev.getFullYear()}-${pad(prev.getMonth() + 1)}`;
        if (!store.snapshots()[key] && store.transactions({ to: ymd(new Date(d.getFullYear(), d.getMonth(), 0)) }).length) store.snapshotMonth(key);
      }
    } catch (e) { console.warn('snapshot', e); }
  }

  // ---------------------------------------------------------------- số liệu
  function budgetOf(sum) {
    const s = store.settings();
    const total = has(store, 'budgets') ? store.budgets().find((b) => b.scope === 'total' && b.period !== 'event') : null;
    if (total?.amount) return { limit: total.amount, kind: 'hạn mức' };
    const f = store.activeFormula();
    const jars = (f?.buckets || []).reduce((a, b) => a + (sum.byBucket[b.id]?.limit || 0), 0);
    if (jars) return { limit: jars, kind: 'hạn mức' };
    const inc = has(store, 'monthlyIncome') ? store.monthlyIncome() : Number(s.monthlyIncome) || 0;
    return inc ? { limit: inc, kind: 'thu nhập' } : { limit: 0, kind: null };
  }
  /** Định kỳ chi chưa trả từ hôm nay tới cuối tháng (trừ trước khỏi tiền tiêu được). */
  function unpaidRest(now) {
    if (!has(store, 'upcoming')) return 0;
    const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const left = dim - now.getDate();
    try {
      return store.upcoming({ days: left, now })
        .filter((u) => u.recurring.type === 'chi' && u.due.slice(0, 7) === ymd(now).slice(0, 7))
        .reduce((a, u) => a + (Number(u.recurring.amount) || 0), 0);
    } catch { return 0; }
  }

  // ---------------------------------------------------------------- gợi ý duy nhất (AC9)
  function pickTip(now, sum) {
    const s = store.settings();
    const snoozed = (k) => (has(store, 'isSnoozed') ? store.isSnoozed(k, now) : false);
    // 1) tổng kết tuần / tháng đã sẵn sàng
    if (s.reports?.monthly && now.getDate() <= 3) {
      const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const key = `home-tip:month:${prev.getFullYear()}-${pad(prev.getMonth() + 1)}`;
      if (!snoozed(key) && store.transactions({ from: ymd(prev), to: ymd(new Date(now.getFullYear(), now.getMonth(), 0)) }).length) {
        return { key, icon: '🗓️', title: `Tổng kết ${monthLabel(ymd(prev).slice(0, 7)).toLowerCase()} đã sẵn sàng`, body: 'Xem tiền đã đi đâu và nên chỉnh gì cho tháng này.', label: 'Xem', href: '#/reports?period=month&offset=-1' };
      }
    }
    if (s.reports?.weekly && now.getDay() === 1) {
      const key = `home-tip:week:${weekKey(now)}`;
      if (!snoozed(key) && store.transactions({ from: ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7)) }).length >= 3) {
        return { key, icon: '📊', title: 'Tổng kết tuần trước đã sẵn sàng', body: 'Một phút xem lại tuần qua mình tiêu thế nào.', label: 'Xem', href: '#/reports?period=week&offset=-1' };
      }
    }
    // 2) dọn sổ
    if (has(store, 'transactions')) {
      const miss = store.transactions({ from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), missing: 'necessity' }).filter((t) => t.categoryId !== 'tiet-kiem').length;
      if (miss >= 5 && !snoozed('home-tip:review')) {
        return { key: 'home-tip:review', icon: '🧹', title: `Dọn sổ: ${miss} khoản chưa có mức cần thiết`, body: 'Gắn nhanh khoảng 1 phút để gợi ý cắt giảm chính xác hơn.', label: 'Dọn sổ', href: '#/history?review=1&missing=necessity' };
      }
    }
    // 3) hoàn thiện hồ sơ (< 80%)
    if (has(store, 'profileCompletion')) {
      const pc = store.profileCompletion();
      if (pc.pct < 80) {
        const item = pc.items.filter((i) => !i.done && !snoozed(i.key)).sort((a, b) => b.weight - a.weight)[0];
        if (item) return { key: item.key, icon: '🧩', title: `Hoàn thiện hồ sơ · ${pc.pct}%`, body: item.why, label: 'Thêm', href: item.route, later: true };
      }
    }
    // 4) nhắc sao lưu
    const every = Number(s.reminders?.backupEveryDays) || 30;
    const last = has(store, 'meta') ? store.meta().lastBackupAt : null;
    const first = store.transactions().slice(-1)[0]?.date;
    const since = last ? (now - new Date(last)) / 86400000 : first ? (now - new Date(first)) / 86400000 : 0;
    if (since >= every && !snoozed('home-tip:backup')) {
      return { key: 'home-tip:backup', icon: '💾', title: last ? `Đã ${Math.floor(since)} ngày chưa sao lưu` : 'Sao lưu dữ liệu lần đầu', body: 'Dữ liệu chỉ nằm trên máy này. Sao lưu để không lỡ mất.', label: 'Sao lưu', href: '#/settings' };
    }
    return null;
  }

  // ---------------------------------------------------------------- vẽ
  function draw() {
    const now = new Date();
    const ym = ymd(now).slice(0, 7);
    const s = store.settings();
    const sum = store.monthSummary(ym);
    const name = (s.name || '').trim();
    const allTx = store.transactions();
    const isNew = !allTx.length && !(has(store, 'monthlyIncome') ? store.monthlyIncome() : s.monthlyIncome);

    // Thẻ chính: hôm nay có thể tiêu (H3 — store.spendPlan; dự phòng cách tính cũ nếu store chưa có)
    const plan = planOf(ym, now, sum);

    // Sắp đến hạn
    const daysBefore = Number(s.reminders?.daysBefore ?? 2);
    let upcoming = [];
    try { upcoming = upcomingOf(store, { days: daysBefore, now }); } catch (e) { console.warn(e); }
    const overdue = upcoming.filter((u) => u.status === 'qua-han' || u.status === 'tre').length;
    try { if ('setAppBadge' in navigator) { if (overdue) navigator.setAppBadge(overdue); else navigator.clearAppBadge?.(); } } catch { /* bỏ qua */ }

    const tip = isNew || !allTx.length ? null : pickTip(now, sum);
    const recent = allTx.slice(0, 3);
    const demo = has(store, 'isDemo') && store.isDemo();

    root.innerHTML = `
      ${demo ? `<div class="banner banner--brand home-strip" role="status"><span class="banner__msg">Đang xem dữ liệu mẫu</span><button type="button" class="banner__action" data-exit-demo>Thoát</button></div>` : ''}
      ${storageStripHTML()}
      <header class="home-head">
        <div class="home-head__text">
          <p class="home-hello">${escapeHTML(greeting(now))}${name ? `, <b>${escapeHTML(name)}</b>` : ''}</p>
          <p class="home-date">${WD[now.getDay()]}, ${pad(now.getDate())}/${pad(now.getMonth() + 1)}</p>
        </div>
        <a class="icon-btn" href="#/settings" aria-label="Cài đặt">${ui.icon('settings', 22)}</a>
      </header>

      ${isNew ? '' : heroHTML({ ym, sum, plan })}

      <section class="home-quick" aria-label="Ghi nhanh">
        <button class="home-mic" data-cap="voice">
          <span class="home-mic__ring" aria-hidden="true"></span>
          <span class="home-mic__icon">${ui.icon('mic', 30)}</span>
          <span class="home-mic__text"><b>Nhấn để nói khoản chi</b><small>VD: “${escapeHTML(exampleSentence())}”</small></span>
        </button>
        <div class="home-alt">
          <button class="home-alt__btn" data-cap="text"><span class="home-alt__ic">${ui.icon('keyboard', 22)}</span>Gõ</button>
          <button class="home-alt__btn" data-cap="photo"><span class="home-alt__ic">${ui.icon('image', 22)}</span>Ảnh</button>
          <button class="home-alt__btn" data-cap="paste"><span class="home-alt__ic">${ui.icon('paste', 22)}</span>Dán</button>
        </div>
        ${isNew ? '<p class="home-guide">Thử nói <b>“Ăn phở 45k”</b>. Kipi tự hiểu số tiền, hạng mục và ghi giúp bạn.</p>' : ''}
      </section>

      ${upcoming.length ? `
      <section class="home-sec-wrap" aria-label="Sắp đến hạn">
        <div class="home-sec"><h2 class="section-title">Sắp đến hạn</h2>
          ${upcoming.length >= 3 ? `<a class="home-link" href="#/recurring">Xem tất cả (${upcoming.length}) ${ui.icon('chevron', 14)}</a>` : ''}</div>
        <div class="card card--flush home-due"><ul class="list">${upcoming.slice(0, 2).map(dueHTML).join('')}</ul></div>
      </section>` : ''}

      ${isNew ? '' : monthCardHTML(ym, now)}

      ${tip ? tipHTML(tip) : ''}

      ${recent.length ? `
      <section aria-label="Gần đây">
        <div class="home-sec"><h2 class="section-title">Gần đây</h2>
          <a class="home-link" href="#/history">Xem tất cả ${ui.icon('chevron', 14)}</a></div>
        <div class="card card--flush home-recent"><ul class="list">${recent.map(rowHTML).join('')}</ul></div>
      </section>` : ''}

      ${!isNew && allTx.length ? jarsHTML(sum) : ''}

      ${marketTeaser({ store })}
    `;

    // ---- sự kiện
    root.querySelectorAll('[data-cap]').forEach((b) => b.addEventListener('click', () => { ui.vibrate(8); ui.emit('capture:open', b.dataset.cap); }));
    root.querySelectorAll('[data-tx]').forEach((b) => b.addEventListener('click', async () => {
      const tx = has(store, 'transaction') ? store.transaction(b.dataset.tx) : store.transactions().find((t) => t.id === b.dataset.tx);
      if (!tx) return;
      try { (await import('./capture.js')).openEditor(ctx, tx); } catch (e) { console.error(e); ui.toast('Chưa mở được khoản này', { type: 'err' }); }
    }));
    root.querySelector('[data-hero]')?.addEventListener('click', (e) => { if (!e.target.closest('a')) ctx.navigate('reports'); });
    root.querySelectorAll('[data-paid]').forEach((b) => b.addEventListener('click', () => (b.dataset.in ? markReceived(b.dataset.paid, b.dataset.due) : markPaid(b.dataset.paid, b.dataset.due))));
    root.querySelectorAll('[data-more]').forEach((b) => b.addEventListener('click', () => (b.dataset.in ? incomeMenu(b.dataset.more, b.dataset.due) : dueMenu(b.dataset.more, b.dataset.due))));
    root.querySelector('[data-tip-close]')?.addEventListener('click', (e) => {
      const k = e.currentTarget.dataset.tipClose;
      if (has(store, 'snooze')) store.snooze(k, 7);
      ui.toast('Đã ẩn gợi ý này 7 ngày');
    });
    root.querySelectorAll('[data-jar]').forEach((b) => b.addEventListener('click', () => ctx.navigate('reports')));
    root.querySelector('[data-exit-demo]')?.addEventListener('click', () => {
      try { store.exitDemo(); ui.toast('Đã thoát dữ liệu mẫu'); ctx.navigate(store.settings().onboarded ? 'home' : 'onboarding'); } catch (e) { console.warn(e); }
    });
    const jd = root.querySelector('.home-jarsum');
    if (jd) { jd.open = jarsOpen; jd.addEventListener('toggle', () => { jarsOpen = jd.open; }); }
    root.querySelector('[data-hero]')?.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ctx.navigate('reports'); } });

    const heroEl = root.querySelector('[data-hero-amt]');
    if (heroEl) { const v = Number(heroEl.dataset.v); countUp(heroEl, lastHero, v, heroEl.dataset.prefix || ''); lastHero = v; }
  }

  /** Số liệu thẻ chính. Ưu tiên store.spendPlan (H3); store cũ thì tính như trước. */
  function planOf(ym, now, sum) {
    if (has(store, 'spendPlan')) { try { return store.spendPlan(ym, now); } catch (e) { console.warn('spendPlan', e); } }
    const { limit } = budgetOf(sum);
    const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysLeft = dim - now.getDate() + 1;
    const unpaid = unpaidRest(now);
    const room = limit - sum.expense - unpaid;
    return { base: limit, limit, spent: sum.expense, unpaid, room, daysLeft, perDay: Math.max(0, Math.round(room / daysLeft / 1000) * 1000),
      over: !!limit && room < 0, overReason: null, source: limit ? 'income' : 'none', enoughData: true, incomeLogged: sum.income };
  }

  /** NT-34: câu ví dụ theo hồ sơ. */
  function exampleSentence() {
    try {
      const kids = (has(store, 'members') ? store.members() : []).filter((m) => m.relation === 'con' && !m.archived);
      const age = has(store, 'memberAge') ? store.memberAge('me') : null;
      if (age != null && age >= 55) return 'Đi chợ 200 nghìn';
      // chỉ gợi "mua sữa" cho con nhỏ có tên thật (con tên mặc định "Con" hoặc đã lớn thì không hợp)
      const y = new Date().getFullYear();
      const kid = kids.find((k) => k.name && k.name !== 'Con' && (!k.birthYear || y - Number(k.birthYear) <= 12));
      if (kid) return `Mua sữa cho ${kid.name} 300k`;
      if (kids.length) return 'Đi chợ 200 nghìn';
    } catch { /* bỏ qua */ }
    return 'Cà phê 35k';
  }

  /** NT-10: dải cảnh báo dung lượng / lưu lỗi. */
  function storageStripHTML() {
    let err = null, pct = 0;
    try { err = has(store, 'lastSaveError') ? store.lastSaveError() : null; } catch { /* bỏ qua */ }
    try { pct = has(store, 'storageInfo') ? Number(store.storageInfo().pct) || 0 : 0; } catch { /* bỏ qua */ }
    if (!err && pct < 60) return '';
    const text = err ? (err.reason === 'quota' ? 'Chưa lưu được vì bộ nhớ đầy' : 'Chưa lưu được dữ liệu vào máy') : `Bộ nhớ của app đã dùng ${Math.round(pct)}%`;
    return `<div class="banner ${err ? 'banner--danger' : 'banner--warn'} home-strip" role="alert"><span class="banner__msg">${escapeHTML(text)}</span><a class="banner__action" href="#/settings?backup=1">Sao lưu ngay</a></div>`;
  }

  function heroHTML({ ym, sum, plan }) {
    const saved = Number(sum.saved) || 0;
    const income = Number(plan.incomeLogged ?? sum.income) || 0;
    const foot = income || saved ? `<div class="home-hero__foot">
        ${income ? `<span class="home-hero__in"><span class="home-hero__dot"></span>Thu tháng này <b class="money">${money(income, { sign: true })}</b></span>` : ''}
        ${saved ? `<span class="home-hero__save">Để dành <b class="money">→${moneyShort(saved)}</b></span>` : ''}
      </div>` : '';
    // Chưa đủ dữ liệu (chưa có thu nhập và < 3 khoản)
    if (plan.enoughData === false) {
      return `<section class="card card--hero home-hero" aria-label="Chi tiêu tháng này">
        <p class="home-hero__label">${escapeHTML(monthLabel(ym))}</p>
        <p class="home-hero__wait">Đang tính, ghi thêm vài khoản nhé</p>
        ${plan.spent ? `<p class="home-hero__meta">Đã chi <b>${moneyShort(plan.spent)}</b> tháng này</p>` : ''}
        <a class="home-hero__setup" href="#/profile?section=incomes">Nhập thu nhập để tính nhanh hơn ${ui.icon('chevron', 16)}</a>
      </section>`;
    }
    // Có dữ liệu nhưng chưa có thu nhập/hạn mức nào
    if (!plan.limit || plan.source === 'none') {
      return `<section class="card card--hero home-hero" aria-label="Chi tiêu tháng này">
        <p class="home-hero__label">${escapeHTML(monthLabel(ym))} · đã chi</p>
        <p class="home-hero__amt money" data-hero-amt data-v="${Math.round(plan.spent)}">${money(Math.round(plan.spent))}</p>
        <a class="home-hero__setup" href="#/profile?section=incomes">Nhập thu nhập để biết mỗi ngày tiêu được bao nhiêu ${ui.icon('chevron', 16)}</a>
        ${foot}
      </section>`;
    }
    const pct = Math.min(100, (plan.spent / plan.limit) * 100);
    const over = !!plan.over;
    const level = over ? 'is-over' : plan.spent / plan.limit >= 0.85 ? 'is-warn' : '';
    const reasonCat = over && plan.overReason ? store.category(plan.overReason.categoryId) : null;
    const left = Math.max(0, plan.limit - plan.spent);
    return `<section class="card card--hero home-hero ${level}" data-hero role="link" tabindex="0" aria-label="${over ? `Tháng này đã chi hơn dự kiến ${moneyShort(-plan.room)}` : `Hôm nay có thể tiêu khoảng ${moneyShort(plan.perDay)}`}. Chạm để xem báo cáo">
      ${over ? '<p class="home-hero__badge"><span class="badge badge--gold">Tháng này đã chi hơn dự kiến</span></p>' : '<p class="home-hero__label">Hôm nay có thể tiêu</p>'}
      <p class="home-hero__amt money${over ? ' home-hero__amt--over' : ''}" data-hero-amt data-prefix="${over ? '' : '~'}" data-v="${over ? Math.round(-plan.room) : plan.perDay}">${over ? money(Math.round(-plan.room)) : '~' + money(plan.perDay)}</p>
      ${reasonCat ? `<p class="home-hero__reason">Nhiều nhất: ${escapeHTML(reasonCat.icon || '')} ${escapeHTML(reasonCat.name)} ${moneyShort(plan.overReason.amount)}</p>` : ''}
      <div class="home-hero__bar" role="progressbar" aria-label="Đã chi so với ${moneyShort(plan.limit)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><span style="width:${pct}%"></span></div>
      <p class="home-hero__meta">Đã chi <b>${moneyShort(plan.spent)}</b> / ${moneyShort(plan.limit)} tháng này${!over ? ` · còn ${moneyShort(left)}` : ''}${plan.unpaid ? ` · đã trừ trước ${moneyShort(plan.unpaid)} sắp đến hạn` : ''}</p>
      ${foot}
    </section>`;
  }

  /** Một dòng "Sắp đến hạn": khoản chi định kỳ hoặc khoản thu sắp về (u đã chuẩn hóa bởi upcomingOf). */
  function dueHTML(u) {
    const r = u.source;
    const inc = u.kind === 'in';
    const c = store.category(r.categoryId);
    const late = u.status === 'qua-han' || u.status === 'tre' || u.daysLeft < 0;
    const when = late ? `${inc ? 'trễ' : 'quá hạn'} ${-u.daysLeft} ngày` : u.daysLeft === 0 ? 'hôm nay' : u.daysLeft === 1 ? 'ngày mai' : `còn ${u.daysLeft} ngày`;
    const varies = r.amountVaries || r.variable;
    const amt = (varies ? '~' : '') + moneyShort(u.amount || r.amount);
    const icon = inc ? (r.icon || INCOME_ICON[r.incomeKind] || c?.icon || '💼') : (c?.icon || '🔁');
    return `<li class="home-due__row${late ? ' is-late' : ''}${inc ? ' is-in' : ''}">
      <span class="row__icon${inc ? ' home-row__icon--thu' : ''}" aria-hidden="true">${escapeHTML(icon)}</span>
      <span class="row__main"><span class="row__title">${escapeHTML(r.name || (inc ? 'Khoản thu' : 'Khoản chi'))}</span>
        <span class="row__sub"><span class="money${inc ? ' amt-thu' : ''}">${inc ? '+' : ''}${amt}</span> · <span class="home-due__when">${when}</span></span></span>
      <button class="btn btn--soft btn--sm home-due__paid" data-paid="${escapeHTML(r.id)}" data-due="${u.due}"${inc ? ' data-in="1"' : ''}>${inc ? 'Đã nhận' : 'Đã trả'}</button>
      <button class="home-due__more" data-more="${escapeHTML(r.id)}" data-due="${u.due}"${inc ? ' data-in="1"' : ''} aria-label="Thêm lựa chọn cho ${escapeHTML(r.name || '')}">⋯</button>
    </li>`;
  }

  // ---------------------------------------------------------------- Khoản thu (nguồn thu trong Hồ sơ)
  function incomeById(id) {
    if (has(store, 'income')) { try { const x = store.income(id); if (x) return x; } catch { /* bỏ qua */ } }
    return (store.profile?.().incomes || []).find((x) => x.id === id) || null;
  }
  /** Dự phòng khi store chưa có logIncome/skipIncome: sửa thẳng mảng incomes trong hồ sơ. */
  function patchIncome(id, patch) {
    const list = (store.profile?.().incomes || []).map((x) => (x.id === id ? { ...x, ...patch } : x));
    store.saveProfile({ incomes: list });
  }
  async function markReceived(id, due) {
    const inc = incomeById(id); if (!inc) return;
    const today = ymd(new Date());
    const date = due > today ? today : due;
    if (inc.variable || inc.amountVaries) {
      try {
        (await import('./capture.js')).openPrefilled(ctx, { type: 'thu', amount: null, categoryId: inc.categoryId || 'luong', note: inc.name, accountId: inc.accountId || null,
          incomeId: inc.id, incomeDue: due, date, input: 'recurring' });
      } catch (e) { console.error(e); }
      return;
    }
    const prevDue = inc.lastLoggedDue ?? null;
    let tx;
    if (has(store, 'logIncome')) tx = store.logIncome(id, { due });
    else {
      tx = store.addTransaction({ type: 'thu', amount: inc.amount, categoryId: inc.categoryId || 'luong', note: inc.name, date, time: null, accountId: inc.accountId || undefined,
        incomeId: inc.id, incomeDue: due, input: 'recurring', raw: '' }, { learn: false });
      if (!prevDue || due > prevDue) patchIncome(id, { lastLoggedDue: due });
    }
    if (!tx) return;
    ui.vibrate(15);
    ui.toast(`Đã ghi nhận +${money(tx.amount)} · ${inc.name}`, { type: 'ok', action: 'Hoàn tác', duration: 4500, onAction: () => {
      store.deleteTransaction(tx.id);
      if (incomeById(id)?.lastLoggedDue !== prevDue) {
        if (has(store, 'saveIncome')) store.saveIncome({ id, lastLoggedDue: prevDue }); else patchIncome(id, { lastLoggedDue: prevDue });
      }
    } });
  }
  function incomeMenu(id, due) {
    const inc = incomeById(id); if (!inc) return;
    const s = ui.sheet({ title: inc.name, content: `<div class="sheet__actions">
      <button class="btn btn--outline btn--block" data-skip>Kỳ này không nhận (${due.slice(8, 10)}/${due.slice(5, 7)})</button>
      <a class="btn btn--ghost btn--block" href="#/profile?section=incomes" data-edit>Sửa nguồn thu</a></div>` });
    s.body.querySelector('[data-skip]').addEventListener('click', () => {
      const before = [...(inc.skipped || [])];
      if (has(store, 'skipIncome')) store.skipIncome(id, due); else patchIncome(id, { skipped: [...before, due] });
      s.close();
      ui.toast('Đã bỏ qua kỳ này', { action: 'Hoàn tác', onAction: () => { if (has(store, 'saveIncome')) store.saveIncome({ id, skipped: before }); else patchIncome(id, { skipped: before }); } });
    });
    s.body.querySelector('[data-edit]').addEventListener('click', () => s.close());
  }

  // ---------------------------------------------------------------- Thẻ "Tháng này" (thu, chi cố định theo lịch)
  function monthCardHTML(ym, now) {
    let incomes = [];
    try { incomes = has(store, 'incomes') ? store.incomes({ active: true }) : (store.profile?.().incomes || []).filter((x) => x.active !== false && Number(x.amount) > 0); } catch { /* bỏ qua */ }
    const fixed = has(store, 'recurrings') ? store.recurrings({ active: true }).filter((r) => r.type !== 'thu' && r.categoryId !== 'tiet-kiem') : [];
    if (!incomes.length || !fixed.length) return '';
    let p;
    try { p = monthPlanOf(store, ym, now); } catch (e) { console.warn(e); return ''; }
    if (!p || (!p.incomeExpected && !p.fixedExpected && !p.incomeReceived)) return '';
    let warn = null;
    try {
      const fc = forecastOf(store, now);
      const limit = fc.months[Math.min(3, fc.months.length - 1)]?.ym;
      const w = shownWarnings(fc).find((x) => x.ym <= limit);
      if (w) warn = warningText(w, fc).short;
    } catch (e) { console.warn('forecast', e); }
    const line = (label, total, done, doneLabel, kind) => {
      const pct = total > 0 ? Math.min(100, (done / total) * 100) : done > 0 ? 100 : 0;
      return `<div class="home-mp__row home-mp__row--${kind}">
        <p class="home-mp__line"><span class="home-mp__label">${label} <b class="home-mp__val money">${moneyShort(total)}</b></span>
          <span class="home-mp__sub">${doneLabel} <span class="money">${moneyShort(done)}</span></span></p>
        <div class="home-mp__bar" role="progressbar" aria-label="${escapeHTML(`${label} ${moneyShort(total)}, ${doneLabel} ${moneyShort(done)}`)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><span style="width:${pct}%"></span></div>
      </div>`;
    };
    return `<section class="home-sec-wrap" aria-label="Tháng này dự kiến">
      <div class="home-sec"><h2 class="section-title">Tháng này dự kiến</h2>
        <a class="home-link" href="#/reports?dim=forecast">12 tháng tới ${ui.icon('chevron', 14)}</a></div>
      <div class="card home-mp">
        ${line('Thu dự kiến', p.incomeExpected, p.incomeReceived, 'đã nhận', 'in')}
        ${line('Cố định', p.fixedExpected, p.fixedPaid, 'đã trả', 'out')}
        ${warn ? `<a class="home-mp__warn" href="#/reports?dim=forecast"><span class="home-mp__warnic" aria-hidden="true">!</span><span>${escapeHTML(warn)}</span>${ui.icon('chevron', 14)}</a>` : ''}
      </div>
    </section>`;
  }

  async function markPaid(id, due) {
    const r = store.recurring(id); if (!r) return;
    if (r.amountVaries) {
      try {
        (await import('./capture.js')).openPrefilled(ctx, {
          type: r.type, amount: null, categoryId: r.categoryId, note: r.name, accountId: r.accountId, forWho: r.forWho ?? null,
          necessity: r.necessity ?? null, fixed: true, planned: true, recurringId: r.id, date: due > ymd(new Date()) ? ymd(new Date()) : due, input: 'recurring',
        });
      } catch (e) { console.error(e); }
      return;
    }
    const prevDue = r.lastLoggedDue;
    const tx = store.logRecurring(id, { due });
    ui.vibrate(15);
    ui.toast(`Đã ghi ${money(tx.amount)} · ${r.name}`, { type: 'ok', action: 'Hoàn tác', duration: 4500, onAction: () => {
      store.deleteTransaction(tx.id);
      const rr = store.recurring(id);
      if (rr) store.saveRecurring({ id, lastLoggedDue: prevDue });
    } });
  }

  function dueMenu(id, due) {
    const r = store.recurring(id); if (!r) return;
    const s = ui.sheet({ title: r.name, content: `<div class="sheet__actions">
      <button class="btn btn--outline btn--block" data-skip>Bỏ qua kỳ này (${due.slice(8, 10)}/${due.slice(5, 7)})</button>
      <a class="btn btn--ghost btn--block" href="#/recurring?id=${encodeURIComponent(id)}" data-edit>Sửa khoản định kỳ</a></div>` });
    s.body.querySelector('[data-skip]').addEventListener('click', () => {
      store.skipRecurring(id, due); s.close();
      ui.toast('Đã bỏ qua kỳ này', { action: 'Hoàn tác', onAction: () => { const rr = store.recurring(id); if (rr) store.saveRecurring({ id, skipped: (rr.skipped || []).filter((d) => d !== due) }); } });
    });
    s.body.querySelector('[data-edit]').addEventListener('click', () => s.close());
  }

  function tipHTML(t) {
    return `<section class="card card--tint home-tip" aria-label="Gợi ý">
      <span class="home-tip__ic" aria-hidden="true">${t.icon}</span>
      <div class="home-tip__main"><p class="home-tip__title">${escapeHTML(t.title)}</p><p class="home-tip__body">${escapeHTML(t.body)}</p>
        <a class="home-tip__go" href="${escapeHTML(t.href)}">${escapeHTML(t.label)} ${ui.icon('chevron', 14)}</a></div>
      <button class="home-tip__x" data-tip-close="${escapeHTML(t.key)}" aria-label="${t.later ? 'Để sau' : 'Ẩn gợi ý'}">${ui.icon('close', 16)}</button>
    </section>`;
  }

  function whoBadge(t) {
    if (!t.forWho || t.forWho === 'me' || t.type !== 'chi') return '';
    if (has(store, 'members') && store.members().length < 2) return '';
    let ic = '👤', nm = 'Người khác';
    if (t.forWho === 'ca-nha') { ic = '🏠'; nm = 'Cả nhà'; }
    else if (t.forWho !== 'khac') { const m = has(store, 'member') ? store.member(t.forWho) : null; ic = m?.icon || '👤'; nm = m?.name || ''; }
    return `<span class="home-row__who" title="${escapeHTML(nm)}" aria-label="cho ${escapeHTML(nm)}">${escapeHTML(ic)}</span>`;
  }

  function rowHTML(t) {
    const save = t.type === 'de-danh' || (t.type === 'chi' && t.categoryId === 'tiet-kiem');
    const c = store.category(t.categoryId);
    const g = save && t.goalId && has(store, 'goal') ? store.goal(t.goalId) : null;
    const title = t.note || (save ? 'Để dành' : c?.name) || (t.type === 'thu' ? 'Khoản thu' : 'Khoản chi');
    const label = save ? (g ? `Để dành · ${g.title}` : 'Để dành') : t.settlesTxId ? 'Nhận lại tiền chia' : c && t.note ? c.name : null;
    const sub = [label, dateLabel(t.date)].filter(Boolean).join(' · ');
    const amt = (t.type === 'thu' ? '+' : save ? '→' : '−') + money(has(store, 'effectiveAmount') ? store.effectiveAmount(t) : t.amount);
    const kind = t.type === 'thu' ? 'thu' : save ? 'save' : 'chi';
    return `<li><button class="row row--tap" data-tx="${escapeHTML(t.id)}">
      <span class="row__icon home-row__icon home-row__icon--${kind}">${escapeHTML(save ? (g?.icon || c?.icon || '🐷') : c?.icon || '•')}${whoBadge(t)}</span>
      <span class="row__main"><span class="row__title">${escapeHTML(title)}</span><span class="row__sub">${escapeHTML(sub)}</span></span>
      <span class="row__end money ${kind === 'thu' ? 'amt-thu' : kind === 'save' ? 'amt-save' : 'amt-chi'}">${amt}</span>
    </button></li>`;
  }

  function jarsHTML(sum) {
    const f = store.activeFormula();
    const buckets = f?.buckets || [];
    if (!buckets.length) return '';
    let ok = 0, warn = 0, over = 0, withLimit = 0;
    // hũ gộp có 'tiet-kiem' (VD 50/30/20 'Tiết kiệm & trả nợ') cũng là hũ để dành: góp nhiều không phải "vượt"
    const savingJar = (b) => (has(store, 'isSavingBucket') && store.isSavingBucket(b)) || (b.categoryIds || []).includes('tiet-kiem');
    buckets.forEach((b) => {
      const { spent = 0, limit = 0 } = sum.byBucket[b.id] || {};
      if (!limit) return;
      withLimit++;
      const r = spent / limit;
      if (savingJar(b)) { ok++; return; } // hũ để dành: góp nhiều hơn là tốt, không tính "vượt"
      if (r > 1) over++; else if (r >= 0.8) warn++; else ok++;
    });
    const parts = [withLimit ? `${ok}/${withLimit} hũ ổn` : `${buckets.length} hũ`];
    if (warn) parts.push(`${warn} sắp chạm`);
    if (over) parts.push(`${over} vượt`);
    return `<details class="home-jarsum">
      <summary><span class="home-jarsum__ic" aria-hidden="true">🫙</span>
        <span class="home-jarsum__text"><b>${escapeHTML(f.name)}</b> · ${parts.join(' · ')}</span>
        <span class="home-jarsum__chev" aria-hidden="true">${ui.icon('chevron', 16)}</span></summary>
      <div class="home-jars" role="list">${buckets.map((b) => jarHTML(b, sum.byBucket[b.id] || { spent: 0, limit: 0 }, savingJar(b))).join('')}</div>
      <a class="home-link home-jarsum__edit" href="#/formulas">Đổi công thức ${ui.icon('chevron', 14)}</a>
    </details>`;
  }

  function jarHTML(b, { spent, limit }, saving = false) {
    const ratio = limit ? spent / limit : 0;
    const cls = !limit || saving ? (saving && ratio >= 1 ? 'is-done' : '') : ratio > 1 ? 'is-over' : ratio >= 0.8 ? 'is-warn' : '';
    const color = /^b[1-8]$/.test(b.color) ? b.color : 'b1';
    const left = limit - spent;
    const sub = !limit ? 'Chưa đặt hạn mức' : saving ? (left > 0 ? `Còn ${moneyShort(left)} để đạt` : 'Đã đạt tháng này') : left >= 0 ? `Còn ${moneyShort(left)}` : `Vượt ${moneyShort(-left)}`;
    return `<button class="home-jar ${cls}" role="listitem" data-jar="${escapeHTML(b.id)}" style="--jar: var(--${color}); --jar-50: var(--${color}-50)">
      <span class="home-jar__top"><span class="home-jar__ic">${escapeHTML(b.icon || '🫙')}</span>
        ${limit ? `<span class="home-jar__pct">${Math.round(ratio * 100)}%</span>` : ''}</span>
      <span class="home-jar__name">${escapeHTML(b.name)}</span>
      <span class="home-jar__nums money"><b>${moneyShort(spent)}</b>${limit ? ` / ${moneyShort(limit)}` : ''}</span>
      <span class="progress ${cls}"><span style="width:${limit ? Math.min(100, ratio * 100) : 0}%"></span></span>
      <span class="home-jar__sub">${sub}</span>
    </button>`;
  }

  draw();
  const unsub = store.subscribe(() => { if (root.isConnected) draw(); });
  return () => { try { unsub?.(); } catch { /* bỏ qua */ } };
}

function countUp(el, from, to, prefix = '') {
  if (!el || from == null || from === to || reduceMotion()) return;
  const t0 = performance.now(), dur = 650;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    if (!el.isConnected) return;
    const v = from + (to - from) * e;
    el.textContent = prefix + money(k < 1 ? v : (prefix ? Math.round(to / 1000) * 1000 : to));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
