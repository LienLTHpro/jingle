// Màn hình chính: lời chào, thẻ tổng tháng, khu ghi nhanh, các hũ, giao dịch gần đây.
import { money, moneyShort, dateLabel, greeting, monthLabel, escapeHTML } from '../format.js';

const WD = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
const pad = (n) => String(n).padStart(2, '0');
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
let lastExpense = null; // để số tiền "đếm" nhẹ khi đổi

export function render(root, ctx) {
  const { store, ui } = ctx;
  root.classList.add('home');
  // tải sẵn luồng ghi nhận để mở nhanh (giữ được "cú chạm" cho mic trên Safari)
  import('./capture.js').catch(() => {});

  function draw() {
    const now = new Date();
    const ym = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
    const s = store.settings();
    const f = store.activeFormula();
    const sum = store.monthSummary(ym);
    const buckets = f?.buckets || [];
    const totalLimit = buckets.reduce((a, b) => a + (sum.byBucket[b.id]?.limit || 0), 0);
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const daysLeft = daysInMonth - now.getDate() + 1;
    const remaining = totalLimit - sum.expense;
    const pct = totalLimit ? Math.min(100, (sum.expense / totalLimit) * 100) : 0;
    const level = !totalLimit ? '' : sum.expense > totalLimit ? 'is-over' : sum.expense / totalLimit >= 0.8 ? 'is-warn' : '';
    const name = (s.name || '').trim();
    const recent = store.transactions().slice(0, 5);

    const heroMeta = !totalLimit
      ? `<a class="home-hero__setup" href="#/settings">Nhập thu nhập tháng để Khéo Chi chia hũ giúp bạn ${ui.icon('chevron', 16)}</a>`
      : remaining >= 0
        ? `<p class="home-hero__meta">Còn lại <b>${moneyShort(remaining)}</b> · ${daysLeft} ngày nữa hết tháng · có thể tiêu <b>~${moneyShort(remaining / daysLeft)}</b>/ngày</p>`
        : `<p class="home-hero__meta">Đã vượt hạn mức <b>${moneyShort(-remaining)}</b> · còn ${daysLeft} ngày, mình chậm lại chút nhé</p>`;

    root.innerHTML = `
      <header class="home-head">
        <div class="home-head__text">
          <p class="home-hello">${escapeHTML(greeting(now))}${name ? `, <b>${escapeHTML(name)}</b>` : ''} 👋</p>
          <p class="home-date">${WD[now.getDay()]}, ${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}</p>
        </div>
        <a class="icon-btn" href="#/settings" aria-label="Cài đặt">${ui.icon('settings', 22)}</a>
      </header>

      <section class="card card--hero home-hero ${level}" aria-label="Tổng chi tiêu tháng này">
        <div class="home-hero__glow" aria-hidden="true"></div>
        <p class="home-hero__label">${escapeHTML(monthLabel(ym))} · đã chi</p>
        <p class="home-hero__amt money" data-expense>${money(sum.expense)}</p>
        ${totalLimit ? `<p class="home-hero__of">trên hạn mức ${moneyShort(totalLimit)} · ${Math.round((sum.expense / totalLimit) * 100)}%</p>` : ''}
        ${totalLimit ? `<div class="home-hero__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(pct)}"><span style="width:${pct}%"></span></div>` : ''}
        ${heroMeta}
        <div class="home-hero__foot">
          <span class="home-hero__in"><span class="home-hero__dot"></span>Thu tháng này</span>
          <b class="money">${money(sum.income, { sign: true })}</b>
        </div>
      </section>

      <section class="home-quick" aria-label="Ghi nhanh">
        <button class="home-mic" data-cap="voice">
          <span class="home-mic__ring" aria-hidden="true"></span>
          <span class="home-mic__icon">${ui.icon('mic', 30)}</span>
          <span class="home-mic__text"><b>Nhấn để nói khoản chi</b><small>VD: “Nộp BHYT cho con 700k”</small></span>
        </button>
        <div class="home-alt">
          <button class="home-alt__btn" data-cap="text"><span class="home-alt__ic">${ui.icon('keyboard', 22)}</span>Gõ</button>
          <button class="home-alt__btn" data-cap="photo"><span class="home-alt__ic">${ui.icon('image', 22)}</span>Ảnh</button>
          <button class="home-alt__btn" data-cap="paste"><span class="home-alt__ic">${ui.icon('paste', 22)}</span>Dán</button>
        </div>
      </section>

      ${buckets.length ? `
      <div class="home-sec">
        <h2 class="section-title">Các hũ tháng này</h2>
        <a class="home-link" href="#/formulas">${escapeHTML(f.name)} ${ui.icon('chevron', 14)}</a>
      </div>
      <div class="home-jars" role="list">
        ${buckets.map((b) => jarHTML(b, sum.byBucket[b.id] || { spent: 0, limit: 0 })).join('')}
      </div>` : ''}

      <div class="home-sec">
        <h2 class="section-title">Gần đây</h2>
        ${recent.length ? `<a class="home-link" href="#/history">Xem tất cả ${ui.icon('chevron', 14)}</a>` : ''}
      </div>
      ${recent.length ? `
      <div class="card card--flush home-recent"><ul class="list">
        ${recent.map((t) => rowHTML(t, store)).join('')}
      </ul></div>` : `
      <div class="card home-empty">
        <div class="empty">
          <div class="empty__art">🎙️</div>
          <h3>Chưa có khoản nào</h3>
          <p>Thử nói: <b>“Ăn phở 45k”</b> — Khéo Chi tự hiểu và ghi giúp bạn.</p>
          <button class="btn btn--soft" data-cap="voice">${ui.icon('mic', 18)}<span>Thử ngay</span></button>
        </div>
      </div>`}
    `;

    root.querySelectorAll('[data-cap]').forEach((b) => b.addEventListener('click', () => { ui.vibrate(8); ui.emit('capture:open', b.dataset.cap); }));
    root.querySelectorAll('[data-tx]').forEach((b) => b.addEventListener('click', async () => {
      const tx = store.transactions().find((t) => t.id === b.dataset.tx);
      if (!tx) return;
      try { (await import('./capture.js')).openEditor(ctx, tx); } catch (e) { console.error(e); ui.toast('Chưa mở được khoản này', { type: 'err' }); }
    }));
    root.querySelectorAll('[data-jar]').forEach((b) => b.addEventListener('click', () => ctx.navigate('reports')));

    countUp(root.querySelector('[data-expense]'), lastExpense, sum.expense);
    lastExpense = sum.expense;
  }

  function jarHTML(b, { spent, limit }) {
    const ratio = limit ? spent / limit : 0;
    const cls = !limit ? '' : ratio > 1 ? 'is-over' : ratio >= 0.8 ? 'is-warn' : '';
    const color = /^b[1-8]$/.test(b.color) ? b.color : 'b1';
    const left = limit - spent;
    const sub = !limit ? 'Chưa đặt hạn mức' : left >= 0 ? `Còn ${moneyShort(left)}` : `Vượt ${moneyShort(-left)}`;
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

function rowHTML(t, store) {
  const c = store.category(t.categoryId);
  const title = t.note || c?.name || (t.type === 'thu' ? 'Khoản thu' : 'Khoản chi');
  const sub = [c && t.note ? c.name : null, dateLabel(t.date), t.time].filter(Boolean).join(' · ');
  const amt = t.type === 'thu' ? '+' + money(t.amount) : '−' + money(t.amount);
  return `<li><button class="row row--tap" data-tx="${escapeHTML(t.id)}">
    <span class="row__icon home-row__icon home-row__icon--${t.type === 'thu' ? 'thu' : 'chi'}">${escapeHTML(c?.icon || '•')}</span>
    <span class="row__main"><span class="row__title">${escapeHTML(title)}</span><span class="row__sub">${escapeHTML(sub)}</span></span>
    <span class="row__end money ${t.type === 'thu' ? 'amt-thu' : 'amt-chi'}">${amt}</span>
  </button></li>`;
}

function countUp(el, from, to) {
  if (!el || from == null || from === to || reduceMotion()) return;
  const t0 = performance.now(), dur = 650;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    if (!el.isConnected) return;
    el.textContent = money(from + (to - from) * e);
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
