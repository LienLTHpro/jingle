// Lịch sử giao dịch: tìm kiếm, lọc Chi/Thu, tháng, hạng mục; nhóm theo ngày; chạm để sửa.
// Nhận params từ hash (tùy chọn): #/history?cat=an-uong&month=2026-12&type=chi
import { money, dateLabel, escapeHTML as esc } from '../format.js';

const PAGE = 200;
// Giữ bộ lọc trong phiên (quay lại tab vẫn như cũ)
const state = { q: '', type: '', month: null, cat: '', limit: PAGE };

const pad = (n) => String(n).padStart(2, '0');
const ymOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

function monthsBack(n, now = new Date()) {
  return Array.from({ length: n }, (_, i) => ymOf(new Date(now.getFullYear(), now.getMonth() - i, 1)));
}
function lastDay(ym) { const [y, m] = ym.split('-').map(Number); return `${ym}-${pad(new Date(y, m, 0).getDate())}`; }

export function render(root, ctx) {
  const { store, ui } = ctx;
  const now = new Date();
  if (state.month === null) state.month = ymOf(now);
  if (ctx.params?.cat) state.cat = ctx.params.cat;
  if (ctx.params?.month) state.month = ctx.params.month === 'all' ? '' : ctx.params.month;
  if (ctx.params?.type) state.type = ctx.params.type === 'all' ? '' : ctx.params.type;
  state.limit = PAGE;

  const months = monthsBack(12, now);
  root.classList.add('hi');
  root.innerHTML = `
    <header class="page-head"><h1>Lịch sử</h1></header>
    <label class="hi-search">
      <span class="sr-only">Tìm giao dịch</span>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input class="input hi-search__input" type="search" enterkeyhint="search" placeholder="Tìm theo ghi chú, hạng mục…" value="${esc(state.q)}">
    </label>
    <div class="hi-filters">
      <div class="chips" role="group" aria-label="Loại giao dịch">
        <button class="chip" data-type="">Tất cả</button>
        <button class="chip" data-type="chi">Chi</button>
        <button class="chip" data-type="thu">Thu</button>
      </div>
      <button class="chip hi-catbtn" data-catbtn></button>
    </div>
    <div class="chips chips--scroll hi-months" role="group" aria-label="Chọn tháng">
      ${months.map((m) => `<button class="chip" data-month="${m}">${m.slice(0, 4) === String(now.getFullYear()) ? 'Tháng ' + Number(m.slice(5)) : 'T' + Number(m.slice(5)) + '/' + m.slice(0, 4)}</button>`).join('')}
      <button class="chip" data-month="">Mọi lúc</button>
    </div>
    <div class="hi-body" aria-live="polite"></div>`;

  const body = root.querySelector('.hi-body');
  const input = root.querySelector('.hi-search__input');

  function syncChips() {
    root.querySelectorAll('[data-type]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === state.type)));
    root.querySelectorAll('[data-month]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.month === state.month)));
    const c = state.cat && store.category(state.cat);
    const btn = root.querySelector('[data-catbtn]');
    btn.setAttribute('aria-pressed', String(!!c));
    btn.innerHTML = c ? `${esc(c.icon)} ${esc(c.name)} <span aria-hidden="true">✕</span>` : 'Hạng mục <span aria-hidden="true">▾</span>';
  }

  function filtered() {
    const q = fold(state.q.trim());
    const opts = {};
    if (state.month) { opts.from = state.month + '-01'; opts.to = lastDay(state.month); }
    if (state.type) opts.type = state.type;
    if (state.cat) opts.categoryId = state.cat;
    let txs = store.transactions(opts);
    if (q) {
      txs = txs.filter((t) => {
        const c = store.category(t.categoryId);
        return fold([t.note, t.purpose, t.raw, c?.name].join(' ')).includes(q) || String(t.amount).includes(q.replace(/\D/g, '') || '¤');
      });
    }
    return txs;
  }

  function sourceName(id) { return (store.settings().sources || []).find((s) => s.id === id)?.name || ''; }

  function rowHTML(t) {
    const c = store.category(t.categoryId) || { name: t.type === 'thu' ? 'Thu khác' : 'Chi khác', icon: t.type === 'thu' ? '🪙' : '📦' };
    const title = t.note || c.name;
    const sub = [t.note ? c.name : null, t.time, sourceName(t.sourceId)].filter(Boolean).join(' · ');
    const sign = t.type === 'thu' ? '+' : '−';
    return `<li><button class="row row--tap hi-row" data-id="${esc(t.id)}">
      <span class="row__icon" aria-hidden="true">${esc(c.icon)}</span>
      <span class="row__main"><span class="row__title">${esc(title)}</span><span class="row__sub">${esc(sub)}</span></span>
      <span class="row__end ${t.type === 'thu' ? 'amt-thu' : 'amt-chi'}">${sign}${esc(money(t.amount))}</span>
    </button></li>`;
  }

  function draw() {
    syncChips();
    const txs = filtered();
    const income = txs.filter((t) => t.type === 'thu').reduce((s, t) => s + t.amount, 0);
    const expense = txs.filter((t) => t.type === 'chi').reduce((s, t) => s + t.amount, 0);
    const anyData = store.transactions().length > 0;

    if (!txs.length) {
      const filteredOut = anyData;
      body.innerHTML = `<div class="empty hi-empty">
        <div class="empty__art" aria-hidden="true">${filteredOut ? '🔍' : '🌱'}</div>
        <h3>${filteredOut ? 'Không có khoản nào khớp' : 'Sổ còn trống trơn'}</h3>
        <p>${filteredOut ? 'Thử đổi tháng, bỏ bớt bộ lọc hoặc từ khóa nhé.' : 'Nhấn mic và nói như: “Ăn trưa 45k”. Khéo Chi ghi giúp bạn.'}</p>
        ${filteredOut ? '<button class="btn btn--soft btn--sm" data-reset>Bỏ bộ lọc</button>' : '<button class="btn btn--primary" data-capture>🎤 Ghi khoản đầu tiên</button>'}
      </div>`;
      return;
    }

    // nhóm theo ngày
    const groups = [];
    let shown = 0;
    for (const t of txs) {
      if (shown >= state.limit) break;
      let g = groups[groups.length - 1];
      if (!g || g.date !== t.date) { g = { date: t.date, items: [], net: 0 }; groups.push(g); }
      g.items.push(t); shown++;
    }
    // tổng ngày tính trên mọi giao dịch của ngày (kể cả phần chưa hiện)
    const dayNet = new Map();
    for (const t of txs) dayNet.set(t.date, (dayNet.get(t.date) || 0) + (t.type === 'thu' ? t.amount : -t.amount));

    body.innerHTML = `
      <div class="card hi-totals">
        <div class="hi-totals__item"><span>Đã chi</span><strong class="num amt-chi">−${esc(money(expense))}</strong></div>
        <div class="hi-totals__item"><span>Đã thu</span><strong class="num amt-thu">+${esc(money(income))}</strong></div>
        <div class="hi-totals__item"><span>${txs.length} khoản</span><strong class="num">${esc(money(income - expense, { sign: true }))}</strong></div>
      </div>
      ${groups.map((g) => `<section class="hi-day">
        <h2 class="hi-day__head"><span>${esc(dateLabel(g.date, now))}</span><span class="num">${esc(money(dayNet.get(g.date), { sign: true }))}</span></h2>
        <ul class="list card card--flush">${g.items.map(rowHTML).join('')}</ul>
      </section>`).join('')}
      ${txs.length > state.limit ? `<button class="btn btn--soft btn--block hi-more" data-more>Xem thêm (${txs.length - state.limit} khoản)</button>` : ''}`;
  }

  async function openTx(id) {
    const tx = store.transactions().find((t) => t.id === id);
    if (!tx) return;
    try {
      const m = await import('./capture.js');
      if (typeof m.openEditor !== 'function') throw new Error('Chưa có openEditor');
      m.openEditor(ctx, tx);
    } catch (e) {
      console.warn('openEditor', e);
      fallbackDetail(tx);
    }
  }

  // Dự phòng khi màn sửa chưa sẵn sàng: xem chi tiết + xoá
  function fallbackDetail(tx) {
    const c = store.category(tx.categoryId);
    const s = ui.sheet({
      title: 'Chi tiết khoản ' + (tx.type === 'thu' ? 'thu' : 'chi'),
      content: `<div class="hi-detail">
        <div class="hi-detail__amt num ${tx.type === 'thu' ? 'amt-thu' : 'amt-chi'}">${tx.type === 'thu' ? '+' : '−'}${esc(money(tx.amount))}</div>
        <dl>
          <dt>Hạng mục</dt><dd>${esc(c ? c.icon + ' ' + c.name : '—')}</dd>
          ${tx.note ? `<dt>Ghi chú</dt><dd>${esc(tx.note)}</dd>` : ''}
          ${tx.purpose ? `<dt>Mục đích</dt><dd>${esc(tx.purpose)}</dd>` : ''}
          <dt>Thời gian</dt><dd>${esc(dateLabel(tx.date, now))}${tx.time ? ' · ' + esc(tx.time) : ''}</dd>
          ${sourceName(tx.sourceId) ? `<dt>Nguồn tiền</dt><dd>${esc(sourceName(tx.sourceId))}</dd>` : ''}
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
      ui.toast('Đã xoá', { action: 'Hoàn tác', onAction: () => store.addTransaction(rest) });
    };
  }

  function openCatSheet() {
    const cats = store.categories();
    const group = (kind, title) => `<p class="section-title">${title}</p><div class="chips">${cats.filter((c) => c.kind === kind)
      .map((c) => `<button class="chip" data-pick="${esc(c.id)}" aria-pressed="${c.id === state.cat}">${esc(c.icon)} ${esc(c.name)}</button>`).join('')}</div>`;
    const s = ui.sheet({
      title: 'Lọc theo hạng mục',
      content: `<button class="btn btn--soft btn--block" data-pick="">Tất cả hạng mục</button>${group('chi', 'Chi')}${group('thu', 'Thu')}`,
    });
    s.body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pick]'); if (!b) return;
      state.cat = b.dataset.pick; state.limit = PAGE; s.close(); draw();
    });
  }

  // ---- sự kiện
  let tmr;
  input.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { state.q = input.value; state.limit = PAGE; draw(); }, 160); });
  root.addEventListener('click', (e) => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.type !== undefined) { state.type = t.dataset.type; state.limit = PAGE; draw(); }
    else if (t.dataset.month !== undefined) { state.month = t.dataset.month; state.limit = PAGE; draw(); }
    else if (t.hasAttribute('data-catbtn')) { if (state.cat) { state.cat = ''; draw(); } else openCatSheet(); }
    else if (t.dataset.id) openTx(t.dataset.id);
    else if (t.hasAttribute('data-more')) { state.limit += PAGE; draw(); }
    else if (t.hasAttribute('data-reset')) { Object.assign(state, { q: '', type: '', cat: '', month: ymOf(now), limit: PAGE }); input.value = ''; draw(); }
    else if (t.hasAttribute('data-capture')) ui.emit('capture:open', 'voice');
  });
  // chip tháng đang chọn cuộn vào tầm nhìn
  requestAnimationFrame(() => root.querySelector('.hi-months [aria-pressed="true"]')?.scrollIntoView?.({ inline: 'center', block: 'nearest' }));

  draw();
  const unsub = store.subscribe(() => draw());
  return () => { unsub(); clearTimeout(tmr); };
}
