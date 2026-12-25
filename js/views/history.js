// Lịch sử giao dịch: tìm kiếm, lọc (loại, tháng, hạng mục + "Lọc ▾": ví, cho ai, mức cần thiết, nơi chi, thẻ, thiếu thông tin),
// chọn nhiều để sửa hàng loạt (nhấn giữ một dòng), và "Dọn sổ" (?review=1) gắn nhanh thông tin còn thiếu.
// Params: cat, month (YYYY-MM | all), from, to, type, member, necessity, place, tag, account, missing, review
import { money, dateLabel, escapeHTML as esc } from '../format.js';
import { coverage } from '../analysis.js';

const PAGE = 30;
const NEC = [['thiet-yeu', 'Thiết yếu', '🟢'], ['nen-co', 'Nên có', '🔵'], ['mong-muon', 'Mong muốn', '🟡'], ['boc-dong', 'Bốc đồng', '🔴']];
const NEC_MAP = Object.fromEntries(NEC.map(([id, n, i]) => [id, { n, i }]));
const MISSING = [['necessity', 'Chưa có mức cần thiết'], ['forWho', 'Chưa rõ chi cho ai'], ['place', 'Chưa có nơi chi'], ['category', 'Hạng mục "Khác"']];
const FILTER_KEYS = ['member', 'necessity', 'place', 'tag', 'account', 'missing'];
// Giữ bộ lọc trong phiên (quay lại tab vẫn như cũ)
const state = { q: '', type: '', month: null, cat: '', from: '', to: '', member: '', necessity: '', place: '', tag: '', account: '', missing: '', limit: PAGE };

const pad = (n) => String(n).padStart(2, '0');
const ymOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const fn = (o, k) => typeof o?.[k] === 'function';
const eff = (store, t) => (fn(store, 'effectiveAmount') ? store.effectiveAmount(t) : (t.split && t.split.mine != null ? t.split.mine : t.amount));

function monthsBack(n, now = new Date()) { return Array.from({ length: n }, (_, i) => ymOf(new Date(now.getFullYear(), now.getMonth() - i, 1))); }
function lastDay(ym) { const [y, m] = ym.split('-').map(Number); return `${ym}-${pad(new Date(y, m, 0).getDate())}`; }

export function render(root, ctx) {
  const { store, ui } = ctx;
  const P = ctx.params || {};
  const now = new Date();
  if (state.month === null) state.month = ymOf(now);
  // Params từ link (báo cáo, gợi ý) ghi đè bộ lọc trong phiên
  if (Object.keys(P).some((k) => ['cat', 'month', 'from', 'to', 'type', ...FILTER_KEYS].includes(k))) {
    Object.assign(state, { cat: '', from: '', to: '', member: '', necessity: '', place: '', tag: '', account: '', missing: '' });
    if (P.cat) state.cat = P.cat;
    if (P.month) state.month = P.month === 'all' ? '' : P.month;
    if (P.from && P.to) { state.from = P.from; state.to = P.to; state.month = ''; }
    state.type = P.type && P.type !== 'all' ? P.type : '';
    for (const k of FILTER_KEYS) if (P[k]) state[k] = P[k];
  }
  state.limit = PAGE;
  if (P.review) return renderReview(root, ctx, P.missing === 'forWho' ? 'forWho' : 'necessity');

  const months = monthsBack(12, now);
  const sel = new Set(); // chọn nhiều
  root.classList.add('hi');
  root.innerHTML = `
    <header class="page-head"><h1>Lịch sử</h1></header>
    <label class="hi-search">
      <span class="sr-only">Tìm giao dịch</span>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input class="input hi-search__input" type="search" enterkeyhint="search" placeholder="Tìm theo ghi chú, nơi chi, hạng mục…" value="${esc(state.q)}">
    </label>
    <div class="chips chips--scroll hi-filters">
      <span class="hi-filters__grp" role="group" aria-label="Loại giao dịch">
        <button class="chip" data-type="">Tất cả</button>
        <button class="chip" data-type="chi">Chi</button>
        <button class="chip" data-type="thu">Thu</button>
      </span>
      <span class="hi-filters__sep" aria-hidden="true"></span>
      <button class="chip hi-catbtn" data-catbtn></button>
      <button class="chip" data-filterbtn></button>
    </div>
    <div class="chips hi-active" data-active hidden></div>
    <div class="chips chips--scroll hi-months" role="group" aria-label="Chọn tháng">
      ${months.map((m) => `<button class="chip" data-month="${m}">${m.slice(0, 4) === String(now.getFullYear()) ? 'Tháng ' + Number(m.slice(5)) : 'T' + Number(m.slice(5)) + '/' + m.slice(0, 4)}</button>`).join('')}
      <button class="chip" data-month="">Mọi lúc</button>
    </div>
    <div class="hi-body" aria-live="polite"></div>
    <div class="hi-bulk" data-bulk hidden role="toolbar" aria-label="Sửa nhiều khoản"></div>`;

  const body = root.querySelector('.hi-body');
  const input = root.querySelector('.hi-search__input');
  const bulk = root.querySelector('[data-bulk]');

  const members = () => (fn(store, 'members') ? store.members() : []);
  const whoName = (id) => (fn(store, 'memberLabel') ? store.memberLabel(id) : id === 'ca-nha' ? 'Cả nhà' : id === 'khac' ? 'Người ngoài' : members().find((m) => m.id === id)?.name || id);
  const whoIcon = (id) => (id === 'ca-nha' ? '🏠' : id === 'khac' ? '🤝' : members().find((m) => m.id === id)?.icon || '🙂');
  const accName = (id) => (fn(store, 'account') ? store.account(id)?.name : null) || (store.settings().sources || []).find((s) => s.id === id)?.name || id;

  function activeFilters() {
    const out = [];
    if (state.from && state.to) out.push(['range', `${dateLabel(state.from, now)} – ${dateLabel(state.to, now)}`]);
    if (state.member) out.push(['member', `${whoIcon(state.member)} ${whoName(state.member)}`]);
    if (state.necessity) out.push(['necessity', `${NEC_MAP[state.necessity]?.i || ''} ${NEC_MAP[state.necessity]?.n || state.necessity}`]);
    if (state.place) out.push(['place', `🏪 ${state.place}`]);
    if (state.tag) out.push(['tag', `#${state.tag}`]);
    if (state.account) out.push(['account', `💳 ${accName(state.account)}`]);
    if (state.missing) out.push(['missing', MISSING.find(([k]) => k === state.missing)?.[1] || 'Thiếu thông tin']);
    return out;
  }

  function syncChips() {
    root.querySelectorAll('[data-type]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === state.type)));
    root.querySelectorAll('[data-month]').forEach((b) => b.setAttribute('aria-pressed', String(!state.from && b.dataset.month === state.month)));
    const c = state.cat && store.category(state.cat);
    const btn = root.querySelector('[data-catbtn]');
    btn.setAttribute('aria-pressed', String(!!c));
    btn.innerHTML = c ? `${esc(c.icon)} ${esc(c.name)} <span aria-hidden="true">✕</span>` : 'Hạng mục <span aria-hidden="true">▾</span>';
    const act = activeFilters();
    const fb = root.querySelector('[data-filterbtn]');
    fb.setAttribute('aria-pressed', String(act.length > 0));
    fb.innerHTML = `Lọc${act.length ? ' · ' + act.length : ''} <span aria-hidden="true">▾</span>`;
    const box = root.querySelector('[data-active]');
    box.hidden = !act.length;
    box.innerHTML = act.map(([k, l]) => `<button class="chip" aria-pressed="true" data-clear="${k}" aria-label="Bỏ lọc ${esc(l)}">${esc(l)} <span aria-hidden="true">✕</span></button>`).join('');
  }

  function filtered() {
    const q = fold(state.q.trim());
    const opts = {};
    if (state.from && state.to) { opts.from = state.from; opts.to = state.to; }
    else if (state.month) { opts.from = state.month + '-01'; opts.to = lastDay(state.month); }
    if (state.type) opts.type = state.type;
    if (state.cat) opts.categoryId = state.cat;
    let txs = store.transactions(opts);
    // lọc tại chỗ (chạy được cả khi store chưa hỗ trợ các bộ lọc mới)
    if (state.member) txs = txs.filter((t) => t.forWho === state.member);
    if (state.necessity) txs = txs.filter((t) => t.necessity === state.necessity);
    if (state.place) txs = txs.filter((t) => fold(t.place) === fold(state.place));
    if (state.tag) txs = txs.filter((t) => (t.tags || []).includes(state.tag));
    if (state.account) txs = txs.filter((t) => (t.accountId || t.sourceId) === state.account || t.toAccountId === state.account);
    if (state.missing === 'necessity') txs = txs.filter((t) => t.type === 'chi' && !t.necessity);
    if (state.missing === 'forWho') txs = txs.filter((t) => t.type === 'chi' && !t.forWho);
    if (state.missing === 'place') txs = txs.filter((t) => t.type === 'chi' && !t.place);
    if (state.missing === 'category') txs = txs.filter((t) => !t.categoryId || t.categoryId === 'khac-chi' || t.categoryId === 'khac-thu');
    if (q) {
      txs = txs.filter((t) => {
        const c = store.category(t.categoryId);
        return fold([t.note, t.purpose, t.raw, t.place, c?.name, ...(t.tags || [])].join(' ')).includes(q) || String(t.amount).includes(q.replace(/\D/g, '') || '¤');
      });
    }
    return txs;
  }

  function rowHTML(t) {
    const c = store.category(t.categoryId) || { name: t.type === 'thu' ? 'Thu khác' : 'Chi khác', icon: t.type === 'thu' ? '🪙' : '📦' };
    const isMove = t.type === 'chuyen' || t.type === 'dieu-chinh';
    const title = t.note || (isMove ? (t.type === 'chuyen' ? 'Chuyển ví' : 'Điều chỉnh số dư') : c.name);
    const sub = [t.note ? c.name : null, t.time].filter(Boolean).join(' · ');
    const sign = t.type === 'thu' ? '+' : t.type === 'chi' ? '−' : '';
    const who = t.forWho && t.forWho !== 'me' && !members().find((m) => m.id === t.forWho)?.isSelf ? `<span class="hi-who" title="${esc(whoName(t.forWho))}" aria-label="Cho ${esc(whoName(t.forWho))}">${esc(whoIcon(t.forWho))}</span>` : '';
    const nec = NEC_MAP[t.necessity] ? `<span class="hi-nec hi-nec--${t.necessity}" aria-label="${esc(NEC_MAP[t.necessity].n)}" title="${esc(NEC_MAP[t.necessity].n)}"></span>` : '';
    const v = t.type === 'chi' ? eff(store, t) : t.amount;
    const on = sel.has(t.id);
    return `<li><button class="row row--tap hi-row${on ? ' is-sel' : ''}" data-id="${esc(t.id)}" ${sel.size ? `aria-pressed="${on}"` : ''}>
      <span class="row__icon hi-ic" aria-hidden="true">${on ? '✓' : esc(c.icon)}${who}</span>
      <span class="row__main"><span class="row__title">${nec}${esc(title)}</span><span class="row__sub">${esc(sub)}${t.split ? ' · phần của bạn' : ''}</span></span>
      <span class="row__end ${t.type === 'thu' ? 'amt-thu' : 'amt-chi'}">${sign}${esc(money(v))}</span>
    </button></li>`;
  }

  function draw() {
    syncChips();
    const txs = filtered();
    const income = txs.filter((t) => t.type === 'thu').reduce((s, t) => s + t.amount, 0);
    const expense = txs.filter((t) => t.type === 'chi').reduce((s, t) => s + eff(store, t), 0);
    const anyData = store.transactions().length > 0;
    drawBulk();
    if (!txs.length) {
      const filteredOut = anyData;
      body.innerHTML = `<div class="empty hi-empty">
        <div class="empty__art" aria-hidden="true">${filteredOut ? '🔍' : '🌱'}</div>
        <h3>${filteredOut ? 'Không có khoản nào khớp' : 'Sổ còn trống trơn'}</h3>
        <p>${filteredOut ? 'Thử đổi tháng, bỏ bớt bộ lọc hoặc từ khóa nhé.' : 'Nhấn mic và nói như: “Ăn trưa 45k”. Jingle ghi giúp bạn.'}</p>
        ${filteredOut ? '<button class="btn btn--soft btn--sm" data-reset>Bỏ bộ lọc</button>' : '<button class="btn btn--primary" data-capture>Ghi khoản đầu tiên</button>'}
      </div>`;
      return;
    }
    const groups = [];
    let shown = 0;
    for (const t of txs) {
      if (shown >= state.limit) break;
      let g = groups[groups.length - 1];
      if (!g || g.date !== t.date) { g = { date: t.date, items: [] }; groups.push(g); }
      g.items.push(t); shown++;
    }
    const dayNet = new Map();
    for (const t of txs) dayNet.set(t.date, (dayNet.get(t.date) || 0) + (t.type === 'thu' ? t.amount : t.type === 'chi' ? -eff(store, t) : 0));
    const needReview = state.missing === 'necessity' || state.missing === 'forWho' ? txs.length : 0;
    body.innerHTML = `
      <div class="kpi-row hi-totals">
        <div class="kpi"><span class="kpi__label">Đã chi · ${txs.length} khoản</span><span class="kpi__value num">${esc(money(expense))}</span></div>
        <div class="kpi"><span class="kpi__label">Đã thu</span><span class="kpi__value num amt-thu">+${esc(money(income))}</span></div>
      </div>
      ${needReview ? `<a class="btn btn--soft btn--block hi-review-cta" href="#/history?review=1&missing=${state.missing}">Dọn sổ nhanh ${needReview} khoản</a>` : ''}
      ${groups.map((g) => `<section class="hi-day">
        <h2 class="hi-day__head"><span>${esc(dateLabel(g.date, now))}</span><span class="num">${esc(money(dayNet.get(g.date), { sign: true }))}</span></h2>
        <ul class="list card card--flush">${g.items.map(rowHTML).join('')}</ul>
      </section>`).join('')}
      ${txs.length > state.limit ? `<button class="btn btn--soft btn--block hi-more" data-more>Xem thêm (${txs.length - state.limit} khoản)</button>` : ''}
      ${!sel.size && txs.length > 1 ? '<p class="hint hi-tip">Mẹo: nhấn giữ một dòng để chọn nhiều khoản và sửa cùng lúc.</p>' : ''}`;
  }

  // ---------------------------------------------------------------- Chọn nhiều & sửa hàng loạt
  function drawBulk() {
    bulk.hidden = !sel.size;
    root.classList.toggle('hi--bulk', sel.size > 0);
    if (!sel.size) { bulk.innerHTML = ''; return; }
    const hasWho = members().length >= 2;
    bulk.innerHTML = `<div class="hi-bulk__top"><b>Đã chọn ${sel.size}</b><button class="btn btn--ghost btn--sm" data-bulk-cancel>Huỷ</button></div>
      <div class="hi-bulk__acts">
        ${hasWho ? '<button class="btn btn--outline btn--sm" data-bulk="forWho">Cho ai</button>' : ''}
        <button class="btn btn--outline btn--sm" data-bulk="necessity">Mức cần thiết</button>
        <button class="btn btn--outline btn--sm" data-bulk="categoryId">Hạng mục</button>
        <button class="btn btn--outline btn--sm" data-bulk="tags">Thẻ</button>
        <button class="btn btn--danger btn--sm" data-bulk="delete">Xoá</button>
      </div>`;
  }
  function applyBulk(patch, label) {
    const ids = [...sel];
    let n = 0;
    if (fn(store, 'updateTransactions')) n = store.updateTransactions(ids, patch);   // 1 lần persist (AC28)
    else for (const id of ids) { if (store.updateTransaction(id, patch)) n++; }
    sel.clear();
    ui.toast(`Đã cập nhật ${n} khoản${label ? ' · ' + label : ''}`, { type: 'ok' });
    draw();
  }
  function bulkSheet(field) {
    if (field === 'delete') {
      ui.confirm({ title: `Xoá ${sel.size} khoản?`, message: 'Không hoàn tác được.', okText: 'Xoá', danger: true }).then((ok) => {
        if (!ok) return;
        const ids = [...sel];
        if (fn(store, 'deleteTransactions')) store.deleteTransactions(ids); else ids.forEach((id) => store.deleteTransaction(id));
        sel.clear(); ui.toast(`Đã xoá ${ids.length} khoản`); draw();
      });
      return;
    }
    let content = '', title = '';
    if (field === 'necessity') { title = 'Mức cần thiết'; content = `<div class="chips">${NEC.map(([id, n, i]) => `<button class="chip" data-v="${id}" data-l="${esc(n)}">${i} ${esc(n)}</button>`).join('')}</div>`; }
    if (field === 'forWho') { title = 'Chi cho ai'; content = `<div class="chips">${whoOptions().map(([id, n, i]) => `<button class="chip" data-v="${esc(id)}" data-l="${esc(n)}">${esc(i)} ${esc(n)}</button>`).join('')}</div>`; }
    if (field === 'categoryId') { title = 'Đổi hạng mục'; content = `<div class="chips">${store.categories('chi').map((c) => `<button class="chip" data-v="${esc(c.id)}" data-l="${esc(c.name)}">${esc(c.icon)} ${esc(c.name)}</button>`).join('')}</div>`; }
    if (field === 'tags') {
      const tags = fn(store, 'tags') ? store.tags() : [];
      title = 'Gắn thẻ';
      content = `<form class="hi-tagform" data-tagform><input class="input" name="tag" placeholder="vd: tet-2027, du-lich-da-nang" autocomplete="off" enterkeyhint="done"><button class="btn btn--primary" type="submit">Gắn</button></form>
        ${tags.length ? `<p class="section-title">Thẻ đã dùng</p><div class="chips">${tags.slice(0, 12).map((t) => `<button class="chip" data-v="${esc(t.name)}" data-l="#${esc(t.name)}">#${esc(t.name)}</button>`).join('')}</div>` : ''}`;
    }
    const s = ui.sheet({ title, content });
    s.body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      const v = b.dataset.v;
      s.close();
      applyBulk(field === 'tags' ? { tags: { add: [v] } } : { [field]: v }, b.dataset.l);
    });
    s.body.querySelector('[data-tagform]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = String(new FormData(e.target).get('tag') || '').trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, '-');
      if (!v) return;
      s.close(); applyBulk({ tags: { add: [v] } }, '#' + v);
    });
  }
  function whoOptions() {
    const ms = members().filter((m) => !m.archived);
    return [...ms.map((m) => [m.id, m.isSelf ? 'Mình' : m.name, m.icon || '🙂']), ['ca-nha', 'Cả nhà', '🏠'], ['khac', 'Người ngoài', '🤝']];
  }

  // ---------------------------------------------------------------- Bộ lọc mở rộng
  function openFilterSheet() {
    const accs = fn(store, 'accounts') ? store.accounts() : (store.settings().sources || []);
    const places = fn(store, 'places') ? store.places({ limit: 12 }) : [];
    const tags = fn(store, 'tags') ? store.tags() : [];
    const grp = (key, title, opts) => (opts.length ? `<p class="section-title">${title}</p><div class="chips">${opts.map(([v, l]) => `<button class="chip" data-f="${key}" data-v="${esc(v)}" aria-pressed="${state[key] === v}">${esc(l)}</button>`).join('')}</div>` : '');
    const s = ui.sheet({
      title: 'Lọc giao dịch',
      content: `<div class="hi-fsheet">
        ${members().length >= 2 ? grp('member', 'Chi cho ai', whoOptions().map(([id, n, i]) => [id, `${i} ${n}`])) : ''}
        ${grp('necessity', 'Mức cần thiết', NEC.map(([id, n, i]) => [id, `${i} ${n}`]))}
        ${grp('account', 'Ví', accs.map((a) => [a.id, `${a.icon || ''} ${a.name}`.trim()]))}
        ${grp('place', 'Nơi chi', places.map((p) => [p.name, p.name]))}
        ${grp('tag', 'Thẻ', tags.slice(0, 16).map((t) => [t.name, '#' + t.name]))}
        ${grp('missing', 'Thiếu thông tin', MISSING.filter(([k]) => k !== 'forWho' || members().length >= 2))}
        <div class="sheet__actions"><button class="btn btn--ghost btn--block" data-fclear>Bỏ hết bộ lọc</button></div></div>`,
    });
    s.body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-f]');
      if (b) { const k = b.dataset.f; state[k] = state[k] === b.dataset.v ? '' : b.dataset.v; state.limit = PAGE; s.close(); draw(); return; }
      if (e.target.closest('[data-fclear]')) { for (const k of FILTER_KEYS) state[k] = ''; state.from = state.to = ''; s.close(); draw(); }
    });
  }

  async function openTx(id) {
    const tx = store.transactions({ includeTransfers: true }).find((t) => t.id === id);
    if (!tx) return;
    try {
      const m = await import('./capture.js');
      if (typeof m.openEditor !== 'function') throw new Error('Chưa có openEditor');
      m.openEditor(ctx, tx);
    } catch (e) { console.warn('openEditor', e); fallbackDetail(tx); }
  }
  function fallbackDetail(tx) {
    const c = store.category(tx.categoryId);
    const s = ui.sheet({
      title: 'Chi tiết khoản ' + (tx.type === 'thu' ? 'thu' : 'chi'),
      content: `<div class="hi-detail">
        <div class="hi-detail__amt num ${tx.type === 'thu' ? 'amt-thu' : 'amt-chi'}">${tx.type === 'thu' ? '+' : '−'}${esc(money(tx.amount))}</div>
        <dl>
          <dt>Hạng mục</dt><dd>${esc(c ? c.icon + ' ' + c.name : '—')}</dd>
          ${tx.note ? `<dt>Ghi chú</dt><dd>${esc(tx.note)}</dd>` : ''}
          <dt>Thời gian</dt><dd>${esc(dateLabel(tx.date, now))}${tx.time ? ' · ' + esc(tx.time) : ''}</dd>
          ${tx.accountId || tx.sourceId ? `<dt>Ví</dt><dd>${esc(accName(tx.accountId || tx.sourceId))}</dd>` : ''}
          ${tx.raw ? `<dt>Câu gốc</dt><dd>“${esc(tx.raw)}”</dd>` : ''}
        </dl></div>
        <div class="sheet__actions"><button class="btn btn--danger btn--block" data-del>Xoá khoản này</button>
        <button class="btn btn--ghost btn--block" data-close>Đóng</button></div>`,
    });
    s.body.querySelector('[data-close]').onclick = s.close;
    s.body.querySelector('[data-del]').onclick = async () => {
      s.close();
      const ok = await ui.confirm({ title: 'Xoá khoản này?', message: `${tx.note || c?.name || ''} · ${money(tx.amount)}`, okText: 'Xoá', danger: true });
      if (!ok) return;
      const { id, createdAt, ...rest } = tx;
      store.deleteTransaction(id);
      ui.toast('Đã xoá', { action: 'Hoàn tác', onAction: () => store.addTransaction(rest, { learn: false }) });
    };
  }
  function openCatSheet() {
    const cats = store.categories();
    const group = (kind, title) => `<p class="section-title">${title}</p><div class="chips">${cats.filter((c) => c.kind === kind)
      .map((c) => `<button class="chip" data-pick="${esc(c.id)}" aria-pressed="${c.id === state.cat}">${esc(c.icon)} ${esc(c.name)}</button>`).join('')}</div>`;
    const s = ui.sheet({ title: 'Lọc theo hạng mục', content: `<button class="btn btn--soft btn--block" data-pick="">Tất cả hạng mục</button>${group('chi', 'Chi')}${group('thu', 'Thu')}` });
    s.body.addEventListener('click', (e) => { const b = e.target.closest('[data-pick]'); if (!b) return; state.cat = b.dataset.pick; state.limit = PAGE; s.close(); draw(); });
  }

  // ---------------------------------------------------------------- Sự kiện
  let tmr, pressTmr = null, pressed = false;
  input.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { state.q = input.value; state.limit = PAGE; draw(); }, 160); });
  const startPress = (e) => {
    const r = e.target.closest('.hi-row'); if (!r) return;
    pressed = false; clearTimeout(pressTmr);
    pressTmr = setTimeout(() => { pressed = true; sel.add(r.dataset.id); ui.vibrate?.(10); draw(); }, 480);
  };
  const cancelPress = () => clearTimeout(pressTmr);
  body.addEventListener('pointerdown', startPress);
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => body.addEventListener(ev, cancelPress));
  body.addEventListener('scroll', cancelPress, { passive: true });
  window.addEventListener('scroll', cancelPress, { passive: true });
  body.addEventListener('contextmenu', (e) => { if (e.target.closest('.hi-row')) e.preventDefault(); });

  root.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.id) {
      if (pressed) { pressed = false; return; }        // vừa nhấn giữ để chọn
      if (sel.size) { sel.has(t.dataset.id) ? sel.delete(t.dataset.id) : sel.add(t.dataset.id); draw(); return; }
      openTx(t.dataset.id); return;
    }
    if (t.dataset.type !== undefined) { state.type = t.dataset.type; state.limit = PAGE; draw(); }
    else if (t.dataset.month !== undefined) { state.month = t.dataset.month; state.from = state.to = ''; state.limit = PAGE; draw(); }
    else if (t.hasAttribute('data-catbtn')) { if (state.cat) { state.cat = ''; draw(); } else openCatSheet(); }
    else if (t.hasAttribute('data-filterbtn')) openFilterSheet();
    else if (t.dataset.clear) { if (t.dataset.clear === 'range') { state.from = state.to = ''; state.month = ymOf(now); } else state[t.dataset.clear] = ''; draw(); }
    else if (t.hasAttribute('data-more')) { state.limit += PAGE; draw(); }
    else if (t.hasAttribute('data-reset')) { Object.assign(state, { q: '', type: '', cat: '', from: '', to: '', member: '', necessity: '', place: '', tag: '', account: '', missing: '', month: ymOf(now), limit: PAGE }); input.value = ''; draw(); }
    else if (t.hasAttribute('data-capture')) ui.emit('capture:open', 'voice');
    else if (t.hasAttribute('data-bulk-cancel')) { sel.clear(); draw(); }
    else if (t.dataset.bulk) bulkSheet(t.dataset.bulk);
  });
  requestAnimationFrame(() => root.querySelector('.hi-months [aria-pressed="true"]')?.scrollIntoView?.({ inline: 'center', block: 'nearest' }));

  draw();
  const unsub = store.subscribe(() => draw());
  return () => { unsub(); clearTimeout(tmr); clearTimeout(pressTmr); window.removeEventListener('scroll', cancelPress); };
}

// ==================================================================== Dọn sổ (?review=1&missing=necessity|forWho)
function renderReview(root, ctx, field) {
  const { store, ui } = ctx;
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 89);
  const range = { from: `${from.getFullYear()}-${pad(from.getMonth() + 1)}-${pad(from.getDate())}`, to: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}` };
  const members = fn(store, 'members') ? store.members().filter((m) => !m.archived) : [];
  const covOf = () => coverage({ store, ...range, now });
  const covKey = (c) => c.overall;
  const before = covKey(covOf());
  const queue = store.transactions({ from: range.from, to: range.to, type: 'chi' })
    .filter((t) => t.categoryId !== 'tiet-kiem' && (field === 'forWho' ? !t.forWho : !t.necessity));
  let i = 0, done = 0;
  root.classList.add('hi', 'hi-rv');
  const LABEL = field === 'forWho' ? 'chi cho ai' : 'mức cần thiết';
  const options = field === 'forWho'
    ? [...members.map((m) => [m.id, m.isSelf ? 'Mình' : m.name, m.icon || '🙂']), ['ca-nha', 'Cả nhà', '🏠'], ['khac', 'Người ngoài', '🤝']]
    : NEC.map(([id, n, ic]) => [id, n, ic]);

  function draw() {
    const head = `<header class="page-head"><a class="icon-btn" href="#/history" aria-label="Quay lại">${ui.icon('back', 20)}</a><h1>Dọn sổ</h1>
      ${i < queue.length ? `<span class="hi-rv__count num">${i + 1}/${queue.length}</span>` : ''}</header>`;
    if (i >= queue.length) {
      const after = covKey(covOf());
      const other = field === 'necessity' && members.length >= 2 ? store.transactions({ from: range.from, to: range.to, type: 'chi' }).filter((t) => !t.forWho && t.categoryId !== 'tiet-kiem').length : 0;
      root.innerHTML = head + `<div class="empty hi-rv__done">
        <div class="empty__art" aria-hidden="true">🎉</div>
        <h3>${queue.length ? 'Sổ đã gọn' : 'Không còn khoản nào thiếu'}</h3>
        <p>${queue.length ? `Đã gắn ${done} khoản. Độ chi tiết ${Math.round(before * 100)}% → ${Math.round(after * 100)}%.` : `Mọi khoản chi 90 ngày qua đã có ${LABEL}.`}</p>
        ${other ? `<a class="btn btn--soft btn--sm" href="#/history?review=1&missing=forWho">Gắn tiếp "chi cho ai" (${other} khoản)</a>` : `<a class="btn btn--soft btn--sm" href="#/reports">Xem báo cáo</a>`}
      </div>`;
      return;
    }
    const t = queue[i];
    const c = store.category(t.categoryId) || { name: 'Chi khác', icon: '📦' };
    root.innerHTML = head + `
      <div class="progress hi-rv__bar" role="progressbar" aria-valuemin="0" aria-valuemax="${queue.length}" aria-valuenow="${i}"><span style="width:${(i / queue.length) * 100}%"></span></div>
      <article class="card hi-rv__card">
        <div class="hi-rv__icon" aria-hidden="true">${esc(c.icon)}</div>
        <div class="hi-rv__amt num">${esc(money(eff(store, t)))}</div>
        <div class="hi-rv__note">${esc(t.note || c.name)}</div>
        <div class="hi-rv__meta">${esc(c.name)} · ${esc(dateLabel(t.date, now))}${t.place ? ' · ' + esc(t.place) : ''}</div>
      </article>
      <p class="hi-rv__q">Khoản này ${field === 'forWho' ? 'chi cho ai' : 'là'}?</p>
      <div class="hi-rv__opts">${options.map(([v, l, ic]) => `<button class="btn btn--outline hi-rv__opt" data-v="${esc(v)}"><span aria-hidden="true">${esc(ic)}</span> ${esc(l)}</button>`).join('')}</div>
      <button class="btn btn--ghost btn--block" data-skip>Bỏ qua</button>`;
  }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v) { store.updateTransaction(queue[i].id, { [field]: b.dataset.v }); done++; i++; ui.vibrate?.(8); draw(); }
    else if (b.hasAttribute('data-skip')) { i++; draw(); }
  });
  draw();
}
