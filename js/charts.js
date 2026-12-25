// Biểu đồ SVG tự vẽ cho Jingle — không thư viện. Màu lấy từ token qua var(--…).
// Mỗi hàm trả về một HTMLElement để gắn vào thẻ. Chạm vào cột/miếng/điểm → tooltip nhỏ.
import { moneyShort, money, escapeHTML } from './format.js';

const NS = 'http://www.w3.org/2000/svg';
const W = 340; // bề rộng viewBox; SVG co giãn theo khung (360–430px)
// Thứ tự màu hạng mục đã kiểm tra tách biệt tốt cho người mù màu (CVD) với bảng token hiện có.
export const CAT_COLORS = ['var(--b1)', 'var(--b4)', 'var(--b3)', 'var(--b5)', 'var(--b2)', 'var(--b6)'];
export const OTHER_COLOR = 'var(--ink-3)';
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = escapeHTML;

function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

/** Tooltip dùng chung cho một biểu đồ. */
function tooltip(wrap) {
  const tip = document.createElement('div');
  tip.className = 'ch-tip'; tip.setAttribute('role', 'status'); tip.hidden = true;
  wrap.append(tip);
  let timer, current = null;
  return {
    show(key, html, x, y) {
      if (current === key && !tip.hidden) { this.hide(); return; }
      current = key; tip.innerHTML = html; tip.hidden = false;
      const ww = wrap.clientWidth, tw = tip.offsetWidth;
      tip.style.left = Math.max(4, Math.min(ww - tw - 4, x - tw / 2)) + 'px';
      tip.style.top = Math.max(0, y - tip.offsetHeight - 10) + 'px';
      clearTimeout(timer); timer = setTimeout(() => this.hide(), 3000);
    },
    hide() { tip.hidden = true; current = null; wrap.dispatchEvent(new CustomEvent('ch-hide')); },
  };
}
/** Toạ độ viewBox → px trong wrap */
function toPx(svg, wrap, x, y) {
  const r = svg.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
  const vb = svg.viewBox.baseVal, k = r.width / vb.width;
  return { x: r.left - wr.left + x * k, y: r.top - wr.top + y * k };
}

/** Bước trục "đẹp": 0, 500k, 1tr, 2tr, 5tr… */
function niceMax(v) {
  if (v <= 0) return 100000;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}
/** Đường viền cột: bo 4px đầu dữ liệu, vuông ở đáy */
function barPath(x, y, w, hgt) {
  const r = Math.min(4, w / 2, hgt);
  return `M${x},${y + hgt}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + hgt}Z`;
}

// ============================================================ Donut
/**
 * donut(data, { centerTitle, centerValue, legendMax = 6, otherLabel = 'Khác' })
 * data: [{ label, value, color?, icon?, key? }] — tự sắp giảm dần, gộp phần sau top `legendMax` vào "Khác".
 * Chú giải hiện `legendShow` dòng, phần còn lại thu gọn trong <details class="collapse">.
 * onOpen(d): khi có, chọn một lát sẽ hiện nút "Xem các khoản ›" gọi onOpen(d) (d.key là khóa của lát; "Khác" không có key).
 */
export function donut(data, { centerTitle = '', centerValue = '', legendMax = 6, legendShow = 5, otherLabel = 'Khác', size = 200, onOpen = null, openLabel = 'Xem các khoản' } = {}) {
  const rows = data.filter((d) => d.value > 0).sort((a, b) => b.value - a.value);
  let items = rows.slice(0, legendMax).map((d, i) => ({ ...d, color: d.color || CAT_COLORS[i % CAT_COLORS.length] }));
  const rest = rows.slice(legendMax);
  if (rest.length) items.push({ label: `${otherLabel} (${rest.length})`, value: rest.reduce((s, d) => s + d.value, 0), color: OTHER_COLOR, icon: '…' });
  const total = items.reduce((s, d) => s + d.value, 0);
  const wrap = h(`<div class="ch ch-donut"></div>`);
  if (!total) { wrap.append(h(`<p class="ch-none">Chưa có khoản chi nào trong kỳ này.</p>`)); return wrap; }

  const R = 80, SW = 26, C = 2 * Math.PI * R;
  const gap = items.length > 1 ? (2 / C) * 100 * 1.4 : 0; // ≈ khe 2px màu nền giữa các miếng
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 200 200'); svg.setAttribute('class', 'ch-donut__svg' + (reduced() ? '' : ' ch-anim'));
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${centerTitle} ${centerValue}: ` + items.map((d) => `${d.label} ${Math.round((d.value / total) * 100)}%`).join(', '));
  svg.style.width = size + 'px';
  let html = `<circle cx="100" cy="100" r="${R}" fill="none" stroke="var(--surface)" stroke-width="${SW}"/>`;
  let start = 0;
  items.forEach((d, i) => {
    const seg = (d.value / total) * 100;
    const len = Math.max(0.3, seg - gap);
    html += `<circle class="ch-seg" data-i="${i}" cx="100" cy="100" r="${R}" fill="none" stroke="${d.color}" stroke-width="${SW}"
      pathLength="100" stroke-dasharray="${len} ${100 - len}" stroke-dashoffset="${-start}" style="--i:${i}"/>`;
    start += seg;
  });
  svg.innerHTML = `<g transform="rotate(-90 100 100)">${html}</g>`;

  const fig = h(`<div class="ch-donut__fig"></div>`);
  fig.append(svg);
  fig.append(h(`<div class="ch-donut__center"><span class="ch-donut__ct">${esc(centerTitle)}</span><strong class="ch-donut__cv num">${esc(centerValue)}</strong></div>`));
  wrap.append(fig);

  const legend = h(`<ul class="ch-legend"></ul>`);
  const rowEl = (d, i) => {
    const p = Math.round((d.value / total) * 100);
    return h(`<li class="ch-legend__row" data-i="${i}"><span class="ch-sw" style="background:${d.color}"></span>
      <span class="ch-legend__label">${d.icon && d.icon !== '…' ? `<span aria-hidden="true">${esc(d.icon)}</span> ` : ''}${esc(d.label)}</span>
      <span class="ch-legend__pct num">${p < 1 ? '<1' : p}%</span><span class="ch-legend__val num">${esc(moneyShort(d.value))}</span></li>`);
  };
  items.slice(0, legendShow).forEach((d, i) => legend.append(rowEl(d, i)));
  wrap.append(legend);
  if (items.length > legendShow) {
    const more = h(`<details class="collapse ch-legend__more"><summary>Xem thêm ${items.length - legendShow} nhóm</summary><ul class="ch-legend"></ul></details>`);
    items.slice(legendShow).forEach((d, j) => more.querySelector('ul').append(rowEl(d, legendShow + j)));
    wrap.append(more);
  }
  const openBtn = onOpen ? h(`<button type="button" class="ch-donut__open" hidden></button>`) : null;
  if (openBtn) wrap.append(openBtn);

  // Chạm miếng hoặc dòng chú thích → làm nổi miếng đó, hiện tooltip
  const tip = tooltip(wrap);
  const select = (i) => {
    const d = items[i];
    svg.querySelectorAll('.ch-seg').forEach((s) => s.classList.toggle('is-dim', Number(s.dataset.i) !== i));
    wrap.querySelectorAll('.ch-legend__row').forEach((r) => r.classList.toggle('is-on', Number(r.dataset.i) === i));
    if (openBtn) {
      openBtn.hidden = !d.key;
      openBtn.textContent = `${openLabel}: ${d.label} ›`;
      openBtn.onclick = () => onOpen(d);
    }
    const fr = fig.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
    tip.show('d' + i, `<b>${esc(d.label)}</b><span>${esc(money(d.value))} · ${Math.round((d.value / total) * 100)}%</span>`, fr.left - wr.left + fr.width / 2, fr.top - wr.top + 14);
  };
  wrap.addEventListener('ch-hide', () => {
    svg.querySelectorAll('.ch-seg').forEach((s) => s.classList.remove('is-dim'));
    wrap.querySelectorAll('.ch-legend .is-on').forEach((r) => r.classList.remove('is-on'));
  });
  svg.addEventListener('click', (e) => { const s = e.target.closest('.ch-seg'); if (s) select(Number(s.dataset.i)); else tip.hide(); });
  wrap.addEventListener('click', (e) => { const r = e.target.closest('.ch-legend__row'); if (r) select(Number(r.dataset.i)); });
  return wrap;
}

// ============================================================ Cột theo thời gian
/**
 * bars(series, opts)
 * series: [{ label (nhãn trục ngắn), value, title? (nhãn tooltip), highlight?: bool, future?: bool }]
 * opts: { height = 170, color = 'var(--expense)', limit (số tiền/cột, vẽ nét đứt), limitLabel, ariaLabel }
 */
export function bars(series, { height = 170, color = 'var(--expense)', limit = 0, limitLabel = 'Hạn mức', ariaLabel = 'Biểu đồ cột chi tiêu' } = {}) {
  const wrap = h(`<div class="ch ch-bars"></div>`);
  const n = series.length;
  if (!n) return wrap;
  const padL = 38, padR = 6, padT = 18, padB = 22;
  const H = height, plotW = W - padL - padR, plotH = H - padT - padB;
  const maxV = niceMax(Math.max(...series.map((s) => s.value), limit * 1.1));
  const y = (v) => padT + plotH - (v / maxV) * plotH;
  const band = plotW / n, bw = Math.max(2, Math.min(24, band - 2));
  const hasHi = series.some((s) => s.highlight);
  const every = Math.ceil(n / 8);
  let g = '';
  // lưới + trục (mảnh, chìm)
  [0, 0.5, 1].forEach((f) => {
    const v = maxV * f, yy = y(v);
    g += `<line x1="${padL}" x2="${W - padR}" y1="${yy}" y2="${yy}" class="ch-grid"/>`;
    g += `<text x="${padL - 6}" y="${yy + 3.5}" class="ch-axis" text-anchor="end">${f === 0 ? '0' : esc(moneyShort(v))}</text>`;
  });
  series.forEach((s, i) => {
    const x = padL + i * band + (band - bw) / 2;
    if (s.value > 0) {
      const top = y(s.value), hh = Math.max(1.5, padT + plotH - top);
      const op = hasHi && !s.highlight ? 0.5 : 1;
      g += `<path class="ch-bar${s.highlight ? ' is-hi' : ''}" data-i="${i}" d="${barPath(x, padT + plotH - hh, bw, hh)}" fill="${color}" fill-opacity="${op}" style="--i:${i}"/>`;
    }
    // nhãn trục: cách đều; ngày nổi bật luôn có nhãn và các nhãn thường quá gần nó thì bỏ (tránh chồng chữ)
    const hiIdx = series.findIndex((x) => x.highlight);
    const nearHi = hiIdx >= 0 && !s.highlight && Math.abs(i - hiIdx) < Math.max(2, every);
    if ((i % every === 0 && !nearHi) || s.highlight) {
      g += `<text x="${x + bw / 2}" y="${H - 6}" class="ch-axis${s.highlight ? ' is-hi' : ''}" text-anchor="middle">${esc(s.label)}</text>`;
    }
  });
  // giá trị trên cột nổi bật (chỉ một số)
  const hi = series.findIndex((s) => s.highlight);
  if (hi >= 0 && series[hi].value > 0) {
    const x = padL + hi * band + band / 2;
    g += `<text x="${Math.min(W - 16, Math.max(padL + 14, x))}" y="${y(series[hi].value) - 5}" class="ch-val" text-anchor="middle">${esc(moneyShort(series[hi].value))}</text>`;
  }
  // đường hạn mức (nét đứt, màu chữ phụ, có tên + số)
  if (limit > 0) {
    const yy = y(limit);
    g += `<line x1="${padL}" x2="${W - padR}" y1="${yy}" y2="${yy}" class="ch-ref"/>`;
    // đặt nhãn phía không có cột nổi bật để khỏi đè nhãn giá trị
    const hiRight = hi >= 0 && (hi + 0.5) / n > 0.5;
    g += hiRight
      ? `<text x="${padL + 4}" y="${yy - 4}" class="ch-ref-label" text-anchor="start">${esc(limitLabel)} ${esc(moneyShort(limit))}</text>`
      : `<text x="${W - padR}" y="${yy - 4}" class="ch-ref-label" text-anchor="end">${esc(limitLabel)} ${esc(moneyShort(limit))}</text>`;
  }
  // vùng chạm rộng hơn cột
  series.forEach((s, i) => { g += `<rect class="ch-hit" data-i="${i}" x="${padL + i * band}" y="${padT - 8}" width="${band}" height="${plotH + 8}"/>`; });

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'ch-svg' + (reduced() ? '' : ' ch-anim'));
  svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', ariaLabel);
  svg.innerHTML = g;
  wrap.append(svg);

  const tip = tooltip(wrap);
  const onTap = (e) => {
    const r = e.target.closest('.ch-hit'); if (!r) { tip.hide(); return; }
    const i = Number(r.dataset.i), s = series[i];
    svg.querySelectorAll('.ch-bar').forEach((b) => b.classList.remove('is-tap'));
    svg.querySelector(`.ch-bar[data-i="${i}"]`)?.classList.add('is-tap');
    const p = toPx(svg, wrap, padL + i * band + band / 2, y(Math.max(s.value, 0)));
    tip.show('b' + i, `<b>${esc(s.title || s.label)}</b><span>${s.value ? esc(money(s.value)) : 'Không chi'}</span>`, p.x, p.y);
  };
  svg.addEventListener('click', onTap);
  wrap.addEventListener('ch-hide', () => svg.querySelectorAll('.is-tap').forEach((b) => b.classList.remove('is-tap')));
  return wrap;
}

// ============================================================ Xu hướng theo tháng
/**
 * trendLine(lines, { labels, titles?, height })
 * lines: [{ name: 'Chi', color: 'var(--expense)', values: number[] }] (cùng độ dài với labels)
 * Có giá trị âm (ví dụ dòng tiền) → trục kéo xuống dưới 0, vùng dưới 0 tô màu cảnh báo nhạt.
 */
export function trendLine(lines, { labels = [], titles = labels, height = 180, ariaLabel = 'Xu hướng chi và thu theo tháng' } = {}) {
  const wrap = h(`<div class="ch ch-trend"></div>`);
  const n = labels.length;
  if (!n) return wrap;
  // chú thích (≥ 2 đường)
  if (lines.length > 1) wrap.append(h(`<div class="ch-keys">${lines.map((l) => `<span class="ch-key"><i style="background:${l.color}"></i>${esc(l.name)}</span>`).join('')}</div>`));
  const padL = 38, padR = 40, padT = 14, padB = 22, H = height;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  const vals = lines.flatMap((l) => l.values);
  const maxV = niceMax(Math.max(1, ...vals));
  const lo = Math.min(0, ...vals);
  const minV = lo < 0 ? -niceMax(-lo) : 0;          // có giá trị âm → trục kéo xuống dưới 0
  const x = (i) => padL + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v) => padT + plotH - ((v - minV) / (maxV - minV)) * plotH;
  let g = '';
  if (minV < 0) {
    // vùng dưới 0 tô màu cảnh báo nhạt (hụt tiền)
    g += `<rect x="${padL}" y="${y(0)}" width="${plotW}" height="${padT + plotH - y(0)}" class="ch-neg"/>`;
    g += `<text x="${W - padR - 4}" y="${padT + plotH - 4}" class="ch-neg-label" text-anchor="end">Dưới 0</text>`;
  }
  const ticks = minV < 0 ? [minV, 0, maxV] : [0, maxV / 2, maxV];
  ticks.forEach((v) => {
    const yy = y(v);
    g += `<line x1="${padL}" x2="${W - padR}" y1="${yy}" y2="${yy}" class="ch-grid${v === 0 && minV < 0 ? ' ch-zero' : ''}"/>`;
    g += `<text x="${padL - 6}" y="${yy + 3.5}" class="ch-axis" text-anchor="end">${v === 0 ? '0' : esc(moneyShort(v))}</text>`;
  });
  const every = Math.ceil(n / 7);
  labels.forEach((lb, i) => { if (i % every === 0 || i === n - 1) g += `<text x="${x(i)}" y="${H - 6}" class="ch-axis" text-anchor="middle">${esc(lb)}</text>`; });
  g += `<line class="ch-cross" x1="0" x2="0" y1="${padT}" y2="${padT + plotH}" visibility="hidden"/>`;
  const ends = [];
  lines.forEach((l, li) => {
    const pts = l.values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
    if (li === 0 && n > 1) g += `<path d="M${pts.join('L')}L${x(n - 1)},${y(Math.max(0, minV))}L${x(0)},${y(Math.max(0, minV))}Z" fill="${l.color}" fill-opacity=".08"/>`;
    if (n > 1) g += `<path class="ch-line" pathLength="1" d="M${pts.join('L')}" stroke="${l.color}"/>`;
    const last = l.values[n - 1];
    g += `<circle class="ch-dot" cx="${x(n - 1)}" cy="${y(last)}" r="4.5" fill="${l.color}"/>`;
    ends.push({ y: y(last), v: last });
    l.values.forEach((v, i) => { g += `<circle class="ch-pt" data-l="${li}" data-i="${i}" cx="${x(i)}" cy="${y(v)}" r="4" fill="${l.color}" visibility="hidden"/>`; });
  });
  // nhãn cuối đường: chỉ khi đủ xa nhau (không đẩy lệch nhãn)
  const apart = ends.length < 2 || Math.abs(ends[0].y - ends[1].y) >= 13;
  if (apart) ends.forEach((e) => { g += `<text x="${x(n - 1) + 8}" y="${e.y + 4}" class="ch-val">${esc(moneyShort(e.v))}</text>`; });
  labels.forEach((_, i) => {
    const bw = n === 1 ? plotW : plotW / (n - 1);
    g += `<rect class="ch-hit" data-i="${i}" x="${x(i) - bw / 2}" y="${padT}" width="${bw}" height="${plotH}"/>`;
  });
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'ch-svg' + (reduced() ? '' : ' ch-anim'));
  svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', ariaLabel);
  svg.innerHTML = g;
  wrap.append(svg);

  const tip = tooltip(wrap);
  const cross = svg.querySelector('.ch-cross');
  const clear = () => { cross.setAttribute('visibility', 'hidden'); svg.querySelectorAll('.ch-pt').forEach((p) => p.setAttribute('visibility', 'hidden')); };
  wrap.addEventListener('ch-hide', clear);
  svg.addEventListener('click', (e) => {
    const r = e.target.closest('.ch-hit'); if (!r) { tip.hide(); return; }
    const i = Number(r.dataset.i);
    clear();
    cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
    svg.querySelectorAll(`.ch-pt[data-i="${i}"]`).forEach((p) => p.setAttribute('visibility', 'visible'));
    const p = toPx(svg, wrap, x(i), Math.min(...lines.map((l) => y(l.values[i]))));
    tip.show('t' + i, `<b>${esc(titles[i])}</b>${lines.map((l) => `<span><i class="ch-sw" style="background:${l.color}"></i>${esc(l.name)} ${esc(money(l.values[i]))}</span>`).join('')}`, p.x, p.y);
  });
  return wrap;
}

// ============================================================ Thanh hạn mức theo hũ
/**
 * budgetBars(rows) — rows: [{ label, icon, color: 'var(--b1)', spent, limit, saving? }] (saving: hũ để dành, vượt = đạt)
 * Thanh ngang: đã dùng / hạn mức. Vượt → đỏ, kèm chữ "Vượt …" (không chỉ dựa vào màu).
 */
export function budgetBars(rows) {
  const wrap = h(`<div class="ch ch-budget"></div>`);
  rows.forEach((r, i) => {
    const ratio = r.limit ? r.spent / r.limit : 0;
    const over = r.limit && r.spent > r.limit && !r.saving;   // hũ để dành: vượt là tốt
    const warn = !over && !r.saving && ratio >= 0.85;
    const state = !r.limit ? `<span class="ch-budget__state">Chưa đặt hạn mức</span>`
      : r.saving && r.spent >= r.limit ? `<span class="ch-budget__state is-ok">Đạt${r.spent > r.limit ? ', dư ' + esc(moneyShort(r.spent - r.limit)) : ''}</span>`
      : over ? `<span class="ch-budget__state is-over">Vượt ${esc(moneyShort(r.spent - r.limit))}</span>`
        : `<span class="ch-budget__state${warn ? ' is-warn' : ''}">Còn ${esc(moneyShort(r.limit - r.spent))}</span>`;
    wrap.append(h(`<div class="ch-budget__row" style="--i:${i}">
      <div class="ch-budget__head"><span class="ch-budget__name"><span aria-hidden="true">${esc(r.icon || '')}</span> ${esc(r.label)}</span>
        <span class="ch-budget__nums num"><b>${esc(moneyShort(r.spent))}</b>${r.limit ? ` / ${esc(moneyShort(r.limit))}` : ''}</span></div>
      <div class="ch-budget__track${over ? ' is-over' : ''}" role="meter" aria-valuemin="0" aria-valuemax="${r.limit || 0}" aria-valuenow="${r.spent}" aria-label="${esc(r.label)}">
        <span class="ch-budget__fill${reduced() ? '' : ' ch-grow'}" style="width:${Math.min(100, ratio * 100).toFixed(1)}%;background:${over ? 'var(--danger)' : r.color}"></span>
      </div>
      <div class="ch-budget__foot">${state}<span class="ch-budget__pct num">${r.limit ? Math.round(ratio * 100) + '%' : ''}</span></div>
    </div>`));
  });
  return wrap;
}

// ============================================================ Vòng tiến độ
/**
 * ring(pct, { size = 56, label = '', stroke = 6, color = 'var(--primary)', ariaLabel })
 * pct: 0..1 (vượt 1 thì vẽ đầy). Dùng cho tiến độ mục tiêu và % hoàn thiện hồ sơ (Gói B import).
 */
export function ring(pct, { size = 56, label, stroke = 6, color = 'var(--primary)', ariaLabel } = {}) {
  const p = Math.max(0, Math.min(1, Number(pct) || 0));
  const sw = (stroke * 100) / size;           // nét theo đơn vị viewBox
  const r = 50 - sw / 2 - 1;
  const txt = label != null ? label : `${Math.round((Number(pct) || 0) * 100)}%`;
  return h(`<div class="ch-ring" style="width:${size}px;height:${size}px" role="img" aria-label="${esc(ariaLabel || 'Tiến độ ' + txt)}">
    <svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">
      <circle cx="50" cy="50" r="${r}" fill="none" class="ch-ring__track" stroke-width="${sw}"/>
      ${p > 0 ? `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round"
        pathLength="100" stroke-dasharray="${(p * 100).toFixed(2)} 100" transform="rotate(-90 50 50)" class="ch-ring__bar${reduced() ? '' : ' ch-ring__bar--anim'}"/>` : ''}
    </svg><span class="ch-ring__label num" style="font-size:${Math.max(10, Math.round(size * 0.24))}px">${esc(txt)}</span></div>`);
}

// ============================================================ Thanh ngang chia phần
/**
 * stackBar(parts, { ariaLabel, showLegend = true, total })
 * parts: [{ label, value, color, key? }] — thanh 10px chia theo tỉ lệ, khe 2px giữa các phần, chú giải kèm % (không chỉ dựa vào màu).
 * total: mẫu số (mặc định Σ value); phần còn trống vẽ màu rãnh.
 */
export function stackBar(parts, { ariaLabel = 'Tỉ lệ', showLegend = true, total } = {}) {
  const items = parts.filter((p) => p.value > 0);
  const tot = total || items.reduce((s, p) => s + p.value, 0);
  const wrap = h(`<div class="ch ch-stack"></div>`);
  if (!tot) return wrap;
  const used = items.reduce((s, p) => s + p.value, 0);
  const bar = h(`<div class="ch-stack__bar" role="img" aria-label="${esc(ariaLabel + ': ' + items.map((p) => `${p.label} ${Math.round((p.value / tot) * 100)}%`).join(', '))}"></div>`);
  items.forEach((p) => bar.append(h(`<span class="ch-stack__seg" style="flex:${p.value};background:${p.color}"></span>`)));
  if (used < tot) bar.append(h(`<span class="ch-stack__seg is-empty" style="flex:${tot - used}"></span>`));
  wrap.append(bar);
  if (showLegend) {
    wrap.append(h(`<div class="ch-keys ch-stack__keys">${items.map((p) => `<span class="ch-key"><i style="background:${p.color}"></i>${esc(p.label)} <b class="num">${Math.round((p.value / tot) * 100)}%</b></span>`).join('')}</div>`));
  }
  return wrap;
}
