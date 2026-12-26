// Thị trường hôm nay: tổng hợp lãi suất, chứng khoán, vàng, tỷ giá, tiền số, tin tức và dự báo đã công bố.
// Dữ liệu: ./data/market/latest.json (docs/market/SCHEMA.md). Số liệu + tiêu đề tin: GitHub Actions hằng ngày ~07:00.
// Tóm tắt tuần, xu hướng, so sánh kênh, bảng lãi suất: Claude viết mỗi sáng thứ Hai. Kipi không tự phân tích hay khuyến nghị.
// Lối vào: thẻ nhỏ cuối Trang chủ (marketTeaser), hàng "Thị trường hôm nay" trong Cài đặt. Route: #/market
import { escapeHTML as esc } from '../format.js';
import {
  dataUrl, normalize, statusLine, weeklyStatus, formatValue, formatChange, unitLabel, shortDate, vnTime, personalHints, teaserItems,
  CATEGORIES, LEVEL_LABEL, SHORT_NAME, DISCLAIMER, safeUrl, fmtNum, fmtVnd,
} from '../market-data.js';

const REFRESH_MS = 10 * 60e3;   // trong một phiên, tải lại tối đa 10 phút/lần
let memo = null;                // { data, fromCache, at }
let inflight = null;

/** Tải dữ liệu (dùng chung cho màn và thẻ Trang chủ). → { data, fromCache, error } */
export function loadMarket({ force = false } = {}) {
  if (!force && memo && Date.now() - memo.at < REFRESH_MS) return Promise.resolve(memo);
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const res = await fetch(dataUrl(new Date()), { cache: 'no-cache' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = normalize(await res.json());
      if (!data) throw new Error('Dữ liệu không đúng dạng');
      memo = { data, fromCache: res.headers.get('X-Kipi-Cache') === 'offline', at: Date.now() };
      return memo;
    } catch (error) {
      console.warn('[market]', error);
      if (memo) return { ...memo, error };
      return { data: null, fromCache: false, error };
    } finally { inflight = null; }
  })();
  return inflight;
}

const arrow = (dir) => (dir === 'up' ? '▲' : dir === 'down' ? '▼' : '');
const ext = (url, text, cls = '') => {
  const u = safeUrl(url);
  return u ? `<a class="${cls}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${text}</a>` : `<span class="${cls}">${text}</span>`;
};
const srcName = (s) => esc(s?.name || '');
const showTeaser = (store) => store?.settings?.().marketOnHome !== false;

// ================================================================ Thẻ nhỏ ở Trang chủ
/**
 * HTML thẻ "Thị trường hôm nay" cho cuối Trang chủ. Gọi đồng bộ trong lúc vẽ Trang chủ:
 * có dữ liệu trong bộ nhớ thì trả thẻ đầy đủ, chưa có thì trả khung ẩn rồi tự điền khi tải xong.
 */
export function marketTeaser({ store } = {}) {
  if (store && !showTeaser(store)) return '';
  if (memo?.data) return teaserHTML(memo);
  loadMarket().then((r) => {
    document.querySelectorAll('[data-market-teaser]').forEach((el) => {
      if (!r.data) { el.remove(); return; }
      el.outerHTML = teaserHTML(r);
    });
  });
  return '<section class="mk-teaser-wrap" data-market-teaser hidden aria-hidden="true"></section>';
}

function teaserHTML({ data, fromCache }) {
  if (!data) return '';
  const st = statusLine(data, new Date(), { fromCache });
  const items = teaserItems(data);
  if (!items.length) return '';
  return `<section class="mk-teaser-wrap" aria-label="Thị trường hôm nay">
    <a class="card mk-teaser" href="#/market">
      <span class="mk-teaser__head">
        <span class="mk-teaser__title">Thị trường hôm nay</span>
        <span class="mk-teaser__more">Xem <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></span>
      </span>
      <span class="mk-teaser__row">
        ${items.map((i) => { const c = formatChange(i); return `<span class="mk-teaser__item">
          <span class="mk-teaser__name">${esc(SHORT_NAME[i.id] || i.name)}</span>
          <span class="mk-teaser__val">${esc(formatValue(i))}</span>
          ${c.text ? `<span class="mk-chg mk-chg--${c.dir}">${arrow(c.dir)} ${esc(i.changePct != null ? `${fmtNum(Math.abs(i.changePct), 2)}%` : c.text)}</span>` : `<span class="mk-teaser__unit">${esc(unitLabel(i))}</span>`}
        </span>`; }).join('')}
      </span>
      <span class="mk-teaser__foot ${st.stale ? 'is-stale' : ''}">${data.sample ? 'Dữ liệu mẫu · ' : ''}${esc(st.offline ? `Bản lưu ngày ${shortDate(data.date)}` : st.stale ? `Chưa cập nhật hôm nay · bản ngày ${shortDate(data.date)}` : `Cập nhật ${vnTime(data.generatedAt)} · ${shortDate(data.date)}`)}</span>
    </a>
  </section>`;
}

// ================================================================ Màn Thị trường
const ui0 = { cat: 'all' };

export function render(root, ctx) {
  const { store, ui } = ctx;
  root.classList.add('mk');
  root.innerHTML = headHTML() + `<div class="mk-loading" aria-busy="true"><div class="mk-skel mk-skel--lg"></div><div class="mk-skel-row"><div class="mk-skel"></div><div class="mk-skel"></div><div class="mk-skel"></div></div><div class="mk-skel mk-skel--md"></div></div>`;
  let state = memo;

  function headHTML() {
    return `<header class="page-head"><a class="icon-btn" href="#/home" aria-label="Quay lại Trang chủ">${ui.icon('back', 20)}</a><h1>Thị trường hôm nay</h1></header>`;
  }

  function draw() {
    if (!root.isConnected) return;
    const r = state;
    if (!r?.data) {
      root.innerHTML = headHTML() + `<div class="empty"><div class="empty__art">📡</div><h3>Chưa tải được tin thị trường</h3>
        <p>Bạn kiểm tra kết nối mạng rồi thử lại nhé.</p><button type="button" class="btn btn--soft" data-retry>Thử lại</button></div>`;
      root.querySelector('[data-retry]').onclick = () => refresh(true);
      return;
    }
    const d = r.data;
    const now = new Date();
    const st = statusLine(d, now, { fromCache: r.fromCache });
    const hints = personalHints(d, { assets: safe(() => store.assets(), []), accounts: safe(() => store.accounts(), []) });
    const rate = d.indicators.find((i) => i.id === 'lai-suat-12t');
    const w = d.weekly; const ws = weeklyStatus(d, now);
    const cats = [...new Set(d.news.map((n) => n.category))];
    if (ui0.cat !== 'all' && !cats.includes(ui0.cat)) ui0.cat = 'all';

    root.innerHTML = `${headHTML()}
      ${d.sample ? `<div class="banner banner--info mk-banner" role="status"><span class="banner__msg">Đang hiện dữ liệu mẫu, chưa phải số liệu thật</span></div>` : ''}
      <p class="mk-status ${st.stale ? 'is-stale' : ''}"><span class="mk-status__dot" aria-hidden="true"></span>${esc(st.text)}</p>
      ${hints.length ? `<div class="card card--tint mk-hints">${hints.map((h) => `<p>💡 ${esc(h)}</p>`).join('')}</div>` : ''}

      <section class="mk-sec" aria-label="Chỉ số chính">
        <h2 class="section-title">Chỉ số chính</h2>
        <div class="mk-inds" role="list">${d.indicators.map(indHTML).join('')}</div>
      </section>

      ${rate?.banks?.length ? ratesHTML(rate) : ''}

      ${d.news.length ? `<section class="mk-sec" aria-label="Tin đáng chú ý">
        <h2 class="section-title">Tin đáng chú ý <span class="mk-sec__sub">tiêu đề từ các báo</span></h2>
        ${cats.length > 2 ? `<div class="mk-chips" role="group" aria-label="Lọc theo chủ đề">
          ${[['all', 'Tất cả'], ...cats.map((c) => [c, CATEGORIES[c]])].map(([k, l]) => `<button type="button" class="chip" data-cat="${esc(k)}" aria-pressed="${ui0.cat === k}">${esc(l)}</button>`).join('')}
        </div>` : ''}
        <ul class="card card--flush mk-news">${d.news.filter((n) => ui0.cat === 'all' || n.category === ui0.cat).map((n) => newsHTML(n, now)).join('')}</ul>
      </section>` : ''}

      <section class="mk-week" aria-label="Tóm tắt tuần">
        <div class="mk-week__head">
          <h2 class="section-title">Tóm tắt tuần</h2>
          <p class="mk-week__status ${ws.stale ? 'is-stale' : ''}">${esc(ws.text)}</p>
        </div>
        ${w ? `<div class="card mk-week__card">
          <p class="mk-summary">${esc(w.summary)}</p>
          ${w.highlights.length ? `<ul class="mk-hl">${w.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
        </div>` : `<p class="mk-meta mk-week__empty">Mỗi sáng thứ Hai, Kipi tổng hợp diễn biến tuần, xu hướng các tổ chức đã công bố và bảng so sánh kênh.</p>`}

        ${w?.outlook.length ? `<div class="mk-sub">
          <h3 class="mk-sub__title">Xu hướng & dự báo <span class="mk-sec__sub">theo các tổ chức</span></h3>
          <div class="mk-outlook">${w.outlook.map((o) => `<article class="card mk-out">
            <span class="badge badge--neutral">${esc(o.topic)}</span>
            <p class="mk-out__text">${esc(o.text)}</p>
            <p class="mk-meta">Theo ${ext(o.source?.url, srcName(o.source) || 'nguồn', 'mk-src')}${o.date ? ` · ${esc(shortDate(o.date, now))}` : ''}</p>
          </article>`).join('')}</div>
        </div>` : ''}

        ${w?.channels.length ? `<details class="card mk-channels">
          <summary class="mk-channels__sum"><span class="mk-sub__title">So sánh kênh đầu tư</span><span class="mk-sec__sub">Rủi ro, thanh khoản</span></summary>
          <ul class="mk-ch-list">${w.channels.map((c) => `<li class="mk-ch">
            <p class="mk-ch__name">${esc(c.name)}</p>
            <p class="mk-ch__tags"><span class="mk-lv mk-lv--${esc(c.risk || 'na')}">Rủi ro: ${esc(LEVEL_LABEL[c.risk] || '—')}</span><span class="mk-lv mk-lv--plain">Thanh khoản: ${esc(LEVEL_LABEL[c.liquidity] || '—')}</span></p>
            ${c.note ? `<p class="mk-ch__note">${esc(c.note)}</p>` : ''}
          </li>`).join('')}</ul>
          <p class="mk-meta mk-ch__foot">So sánh chung để tham khảo. Mức phù hợp tuỳ mục tiêu và thời gian của từng người.</p>
        </details>` : ''}
      </section>

      <footer class="mk-foot">
        <p class="mk-disclaimer">${esc(DISCLAIMER)}</p>
        <div class="mk-foot__row"><span class="mk-foot__text"><span class="mk-foot__title">Hiện ở Trang chủ</span><span class="mk-foot__sub">Thẻ nhỏ 3 chỉ số ở cuối Trang chủ</span></span>
          <button type="button" class="switch" role="switch" aria-checked="${showTeaser(store)}" data-teaser-toggle aria-label="Hiện thẻ thị trường ở Trang chủ"><span></span></button></div>
      </footer>`;

    root.querySelectorAll('[data-ind]').forEach((b) => b.addEventListener('click', () => indSheet(d.indicators.find((i) => i.id === b.dataset.ind))));
    root.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => { ui0.cat = b.dataset.cat; draw(); }));
    root.querySelector('[data-teaser-toggle]')?.addEventListener('click', (e) => {
      const on = e.currentTarget.getAttribute('aria-checked') !== 'true';
      e.currentTarget.setAttribute('aria-checked', String(on));
      try { store.saveSettings({ marketOnHome: on }); } catch (err) { console.warn(err); }
      ui.toast(on ? 'Đã hiện thẻ thị trường ở Trang chủ' : 'Đã ẩn thẻ thị trường khỏi Trang chủ');
    });
  }

  function indHTML(i) {
    const c = formatChange(i);
    return `<button type="button" class="card mk-ind" role="listitem" data-ind="${esc(i.id)}" aria-label="${esc(`${i.name}: ${formatValue(i)} ${unitLabel(i)}${c.text ? `, ${c.dir === 'up' ? 'tăng' : c.dir === 'down' ? 'giảm' : ''} ${c.text}` : ''}. Chạm để xem chi tiết`)}">
      <span class="mk-ind__name">${esc(SHORT_NAME[i.id] || i.name)}</span>
      <span class="mk-ind__val">${esc(formatValue(i))}</span>
      <span class="mk-ind__unit">${esc(unitLabel(i))}</span>
      ${c.text ? `<span class="mk-chg mk-chg--${c.dir}">${arrow(c.dir)} ${esc(c.text)}</span>` : `<span class="mk-chg mk-chg--none">${i.value == null && !i.range ? 'Chưa có số' : '\u00a0'}</span>`}
      <span class="mk-ind__src">${srcName(i.source) || '—'}${i.asOf ? ` · ${esc(shortDate(i.asOf))}` : ''}</span>
    </button>`;
  }

  function ratesHTML(rate) {
    const banks = [...rate.banks].sort((a, b) => (b.term12 ?? -1) - (a.term12 ?? -1));
    const rowB = (b) => `<tr><th scope="row">${ext(b.url, esc(b.bank), 'mk-src')}</th><td>${b.term6 != null ? fmtNum(b.term6, 1) + '%' : '—'}</td><td><b>${b.term12 != null ? fmtNum(b.term12, 1) + '%' : '—'}</b></td></tr>`;
    const head = '<thead><tr><th scope="col">Ngân hàng</th><th scope="col">6 tháng</th><th scope="col">12 tháng</th></tr></thead>';
    return `<section class="mk-sec" aria-label="Lãi suất tiết kiệm">
      <h2 class="section-title">Lãi suất tiết kiệm <span class="mk-sec__sub">%/năm</span></h2>
      <div class="card card--flush mk-rates">
        <table class="mk-table">${head}<tbody>${banks.slice(0, 3).map(rowB).join('')}</tbody></table>
        ${banks.length > 3 ? `<details class="collapse mk-rates__more"><summary>Xem thêm ${banks.length - 3} ngân hàng</summary>
          <table class="mk-table">${head.replace('<thead>', '<thead class="sr-only">')}<tbody>${banks.slice(3).map(rowB).join('')}</tbody></table></details>` : ''}
        <p class="mk-meta mk-rates__note">Cập nhật hằng tuần${rate.asOf ? `, số liệu ngày ${esc(shortDate(rate.asOf))}` : ''}.${rate.note ? ` ${esc(rate.note)}` : ''}</p>
      </div>
    </section>`;
  }

  function newsHTML(n, now) {
    const when = n.publishedAt ? (shortDate(n.publishedAt, now) === shortDate(now.toISOString(), now) && vnTime(n.publishedAt) ? vnTime(n.publishedAt) : shortDate(n.publishedAt, now)) : '';
    const url = safeUrl(n.source?.url);
    const body = `<span class="mk-news__top"><span class="mk-tag mk-tag--${esc(n.category)}">${esc(CATEGORIES[n.category])}</span></span>
      <span class="mk-news__title">${esc(n.title)}</span>
      ${n.summary ? `<span class="mk-news__sum">${esc(n.summary)}</span>` : ''}
      <span class="mk-meta">${srcName(n.source)}${when ? ` · ${esc(when)}` : ''}${url ? ' <span class="mk-ext" aria-hidden="true">↗</span>' : ''}</span>`;
    return `<li class="mk-news__item">${url
      ? `<a class="mk-news__link" href="${esc(url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(n.title)} (mở trang ${srcName(n.source)} ở tab mới)">${body}</a>`
      : `<div class="mk-news__link">${body}</div>`}</li>`;
  }

  function indSheet(i) {
    if (!i) return;
    const c = formatChange(i);
    const rows = [];
    if (i.buy != null || i.sell != null) {
      const f = i.unit === 'VND/USD' ? (v) => fmtNum(v, 0) : fmtVnd;
      rows.push(['Mua vào', i.buy != null ? f(i.buy) : '—'], ['Bán ra', i.sell != null ? f(i.sell) : '—']);
    }
    if (c.text) rows.push(['Thay đổi', `${arrow(c.dir)} ${c.text}`]);
    if (i.asOf) rows.push(['Số liệu lúc', /T/.test(i.asOf) ? `${vnTime(i.asOf)} ngày ${shortDate(i.asOf)}` : `ngày ${shortDate(i.asOf)}`]);
    const s = ui.sheet({
      title: i.name,
      content: `<div class="mk-sheet">
        <p class="mk-sheet__val">${esc(formatValue(i))} <small>${esc(unitLabel(i))}</small></p>
        ${rows.length ? `<dl class="mk-dl">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd class="${k === 'Thay đổi' ? `mk-chg mk-chg--${c.dir}` : ''}">${esc(v)}</dd></div>`).join('')}</dl>` : ''}
        ${i.note ? `<p class="mk-sheet__note">${esc(i.note)}</p>` : ''}
        ${i.source ? `<p class="mk-meta">Nguồn: ${ext(i.source.url, `${srcName(i.source)}${safeUrl(i.source.url) ? ' ↗' : ''}`, 'mk-src')}</p>` : ''}
        <p class="mk-meta">${esc(DISCLAIMER)}</p>
        <div class="sheet__actions"><button type="button" class="btn btn--ghost btn--block" data-close>Đóng</button></div>
      </div>`,
    });
    s.body.querySelector('[data-close]').onclick = () => s.close();
  }

  async function refresh(force = false) {
    state = await loadMarket({ force });
    draw();
  }

  if (state?.data) draw();
  refresh(false);
}

function safe(fn, d) { try { return fn() ?? d; } catch { return d; } }
