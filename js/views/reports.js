// Báo cáo: tổng quan theo kỳ, biểu đồ, nhận xét, gợi ý cắt giảm, so với chuẩn tham khảo.
// Nhận params (tùy chọn): #/reports?period=month|week|day|3m|6m|9m|12m
import { money, moneyShort, dateLabel, escapeHTML as esc } from '../format.js';
import { periodRange, shiftAnchor, summarize, covers, insights, suggestCuts, benchmarks, review, bucketUsage, ymd, toDate } from '../analysis.js';
import { donut, bars, trendLine, budgetBars } from '../charts.js';

const SEG = [['day', 'Ngày'], ['week', 'Tuần'], ['month', 'Tháng'], ['3m', '3T'], ['6m', '6T'], ['12m', '12T']];
const state = { kind: 'month', offset: 0, donutBy: 'cat' };
const WD_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const KIND_ICON = { warn: '!', good: '✓', tip: '💡' };

const pctTxt = (r) => `${Math.round(r * 100)}%`;

export function render(root, ctx) {
  const { store, ui } = ctx;
  if (ctx.params?.period && ['day', 'week', 'month', '3m', '6m', '9m', '12m'].includes(ctx.params.period)) { state.kind = ctx.params.period; state.offset = 0; }
  root.classList.add('rp');

  function draw() {
    const realNow = new Date();
    const today = ymd(realNow);
    const anchor = state.offset ? shiftAnchor(state.kind, realNow, state.offset) : realNow;
    const R = periodRange(state.kind, anchor);
    // Kỳ đã qua → "bây giờ" của phân tích là cuối kỳ đó
    const now = R.to < today ? new Date(toDate(R.to).setHours(21)) : realNow;
    const all = store.transactions();

    if (!all.length) { root.innerHTML = headHTML(false) + emptyAllHTML(); return; }

    const cur = summarize(all, R, { today });
    const prev = summarize(all, { from: R.prevFrom, to: R.prevTo }, { today });
    const isLong = !!R.months && R.months > 1;
    const canNext = state.offset < 0;

    const prevOk = covers(all, R.prevFrom); // không so với kỳ trước khi kỳ đó chưa ghi đầy đủ
    if (!prevOk) { prev.expense = 0; prev.income = 0; }
    let html = headHTML(true);
    html += `<div class="rp-nav">
      <button class="icon-btn" data-step="-1" aria-label="Kỳ trước">${ui.icon('back', 20)}</button>
      <div class="rp-nav__label"><strong>${esc(R.label)}</strong>${state.offset === 0 ? '<span>Kỳ hiện tại</span>' : `<button class="rp-nav__today" data-today>Về kỳ hiện tại</button>`}</div>
      <button class="icon-btn" data-step="1" aria-label="Kỳ sau" ${canNext ? '' : 'disabled'}>${ui.icon('chevron', 20)}</button>
    </div>`;
    html += summaryHTML(cur, prev, R);

    if (!cur.count) {
      html += `<div class="card rp-empty-period"><div class="empty"><div class="empty__art" aria-hidden="true">🗓️</div>
        <h3>Kỳ này chưa có khoản nào</h3><p>Chuyển sang kỳ khác hoặc ghi thêm khoản mới nhé.</p>
        <button class="btn btn--soft btn--sm" data-capture>🎤 Ghi một khoản</button></div></div>`;
      root.innerHTML = html; return;
    }

    if (isLong) html += reviewHTML(review({ store, now, period: state.kind }));
    if (state.kind !== 'day') html += `<div class="rp-chart-slot" data-slot="time"></div>`;
    html += `<div class="rp-chart-slot" data-slot="donut"></div>`;
    if (state.kind === 'month') html += `<div class="rp-chart-slot" data-slot="budget"></div>`;
    if (state.kind === 'day' || state.kind === 'week') html += topHTML(cur, store);

    // ---- Phần 1: dựa trên dữ liệu của bạn
    const insPeriod = state.kind === 'day' ? 'week' : state.kind;
    const ins = insights({ store, now, period: insPeriod });
    const cuts = suggestCuts({ store, now });
    html += `<h2 class="rp-part"><span class="rp-part__num">1</span>Dựa trên dữ liệu của bạn</h2>`;
    html += `<p class="section-title">Nhận xét của Khéo Chi${state.kind === 'day' ? ' · tuần này' : ''}</p>`;
    html += `<div class="rp-insights">${ins.map(insightHTML).join('')}</div>`;
    if (cuts.length) {
      const total = cuts.reduce((s, c) => s + c.saving, 0);
      html += `<p class="section-title">Nên giảm khoản nào · ${esc(periodRange('month', now).label)}</p>
        <div class="card card--flush rp-cuts">
          <div class="rp-cuts__head">Làm theo cả ${cuts.length} gợi ý, bạn có thể để dành thêm tới <b class="num">${esc(moneyShort(total))}/tháng</b>.</div>
          <ol class="list">${cuts.map(cutHTML).join('')}</ol>
        </div>`;
    }

    // ---- Phần 2: so với chuẩn tham khảo
    html += benchHTML(benchmarks({ store, now }));

    root.innerHTML = html;
    mountCharts(cur, R, now, today);
  }

  // ------------------------------------------------------------ Khối HTML
  function headHTML(withShare) {
    const segs = SEG.map(([k, l]) => `<button data-kind="${k}" aria-pressed="${state.kind === k}">${l}</button>`).join('');
    const more = state.kind === '9m';
    return `<header class="page-head"><h1>Báo cáo</h1>
        ${withShare ? `<button class="icon-btn" data-share aria-label="Chia sẻ báo cáo">${ui.icon('share', 20)}</button>` : ''}</header>
      <div class="segmented rp-seg" role="group" aria-label="Chọn kỳ báo cáo">${segs}
        <button data-more aria-pressed="${more}" aria-label="Kỳ khác">${more ? '9T' : '···'}</button></div>`;
  }

  function emptyAllHTML() {
    return `<div class="empty rp-empty">
      <div class="rp-empty__art" aria-hidden="true"><span>📊</span></div>
      <h3>Chưa có gì để báo cáo</h3>
      <p>Ghi vài khoản chi tiêu, Khéo Chi sẽ vẽ biểu đồ, chỉ ra bạn tiêu nhiều ở đâu và nên bớt khoản nào.</p>
      <button class="btn btn--primary" data-capture>${ui.icon('mic', 20)} Ghi khoản đầu tiên</button>
      <p class="hint">Ví dụ: “Ăn trưa 45k”, “Nhận lương 20 triệu”.</p>
    </div>`;
  }

  function delta(curV, prevV, upIsGood, label) {
    if (!prevV) return '';
    const p = Math.round(((curV - prevV) / prevV) * 100);
    if (p === 0) return `<span class="rp-delta">= ${esc(label)}</span>`;
    const up = p > 0, good = up === upIsGood;
    return `<span class="rp-delta ${good ? 'is-good' : 'is-bad'}"><span aria-hidden="true">${up ? '▲' : '▼'}</span> ${Math.abs(p)}% <span class="rp-delta__vs">so với ${esc(label)}</span></span>`;
  }

  function summaryHTML(cur, prev, R) {
    const left = cur.income - cur.expense;
    const rate = cur.savingRate;
    return `<section class="card card--hero rp-hero" aria-label="Tổng quan kỳ">
      <div class="rp-hero__label">Đã chi</div>
      <div class="rp-hero__value num">${esc(money(cur.expense))}</div>
      ${delta(cur.expense, prev.expense, false, R.prevLabel)}
      <div class="rp-hero__grid">
        <div><span>Đã thu</span><strong class="num">${esc(moneyShort(cur.income))}</strong></div>
        ${cur.income > 0 ? `<div><span>${left >= 0 ? 'Còn lại' : 'Chi vượt thu'}</span><strong class="num">${esc(moneyShort(Math.abs(left)))}</strong></div>`
          : `<div><span>Số khoản</span><strong class="num">${cur.count}</strong></div>`}
        <div><span>Tỉ lệ tiết kiệm</span><strong class="num">${rate == null ? '—' : pctTxt(rate)}</strong></div>
      </div>
      ${cur.saved ? `<div class="rp-hero__note">Trong đó đã chuyển tiết kiệm ${esc(moneyShort(cur.saved))}${cur.avgPerDay ? ` · tiêu trung bình ${esc(moneyShort(cur.avgPerDay))}/ngày` : ''}</div>`
        : cur.avgPerDay && R.kind !== 'day' ? `<div class="rp-hero__note">Tiêu trung bình ${esc(moneyShort(cur.avgPerDay))}/ngày</div>` : ''}
    </section>`;
  }

  function reviewHTML(r) {
    const trend = !r.trend ? 'Cần ít nhất 3 tháng có dữ liệu để thấy xu hướng.'
      : r.trend.dir === 'up' ? `Chi tiêu đang <b>tăng ${r.trend.pct}%</b> (nửa sau so với nửa đầu kỳ).`
        : r.trend.dir === 'down' ? `Chi tiêu đang <b>giảm ${-r.trend.pct}%</b> (nửa sau so với nửa đầu kỳ). Tốt lắm!`
          : 'Chi tiêu khá <b>ổn định</b> qua các tháng.';
    return `<section class="card rp-review">
      <div class="rp-review__head"><span class="rp-review__badge">Tổng kết</span><span class="rp-review__sub">${r.months} tháng có dữ liệu</span></div>
      <div class="rp-review__grid">
        <div><span>Tổng chi</span><strong class="num">${esc(moneyShort(r.totalExpense))}</strong></div>
        <div><span>Tổng thu</span><strong class="num">${esc(moneyShort(r.totalIncome))}</strong></div>
        <div><span>Chi TB/tháng</span><strong class="num">${esc(moneyShort(r.avgExpense))}</strong></div>
        <div><span>Thu TB/tháng</span><strong class="num">${esc(moneyShort(r.avgIncome))}</strong></div>
      </div>
      <ul class="rp-review__list">
        ${r.topMonth ? `<li><span aria-hidden="true">🔝</span><span>Tháng chi nhiều nhất: <b>${esc(r.topMonth.label)}</b> · ${esc(moneyShort(r.topMonth.amount))}</span></li>` : ''}
        ${r.topCategory ? `<li><span aria-hidden="true">${esc(r.topCategory.icon)}</span><span>Hạng mục lớn nhất: <b>${esc(r.topCategory.name)}</b> · ${esc(moneyShort(r.topCategory.amount))} (${pctTxt(r.topCategory.share)})</span></li>` : ''}
        <li><span aria-hidden="true">📈</span><span>${trend}</span></li>
      </ul>
    </section>`;
  }

  function topHTML(cur, store) {
    if (!cur.topExpenses.length) return '';
    return `<p class="section-title">Khoản chi lớn nhất</p><ul class="list card card--flush rp-top">${cur.topExpenses.map((t) => {
      const c = store.category(t.categoryId) || { name: 'Chi khác', icon: '📦' };
      return `<li class="row"><span class="row__icon" aria-hidden="true">${esc(c.icon)}</span>
        <span class="row__main"><span class="row__title">${esc(t.note || c.name)}</span><span class="row__sub">${esc(c.name)} · ${esc(dateLabel(t.date))}</span></span>
        <span class="row__end amt-chi num">−${esc(money(t.amount))}</span></li>`;
    }).join('')}</ul>`;
  }

  function insightHTML(i) {
    return `<article class="rp-ins rp-ins--${i.kind}">
      <span class="rp-ins__icon" aria-hidden="true">${esc(i.icon || KIND_ICON[i.kind])}</span>
      <div class="rp-ins__main"><h3 class="rp-ins__title">${esc(i.title)}</h3><p class="rp-ins__body">${esc(i.body)}</p></div>
      <span class="sr-only">${i.kind === 'warn' ? 'Cảnh báo' : i.kind === 'good' ? 'Tốt' : 'Mẹo'}</span>
    </article>`;
  }

  function cutHTML(c, idx) {
    return `<li class="row rp-cut">
      <span class="rp-cut__rank num" aria-hidden="true">${idx + 1}</span>
      <span class="row__main">
        <span class="rp-cut__title">${esc(c.icon)} ${esc(c.title)}</span>
        <span class="rp-cut__body">${esc(c.body)}</span>
        <span class="rp-cut__action">→ ${esc(c.action)}</span>
      </span>
      <span class="rp-cut__save"><span>tiết kiệm</span><b class="num">~${esc(moneyShort(c.saving))}</b></span>
    </li>`;
  }

  function benchHTML(b) {
    let html = `<h2 class="rp-part"><span class="rp-part__num">2</span>So với chuẩn chung</h2>
      <p class="rp-disclaimer"><span aria-hidden="true">ℹ️</span> ${esc(b.note)} Căn cứ: ${esc(b.basis)}.</p>`;
    if (b.empty) return html + `<div class="card"><p class="rp-muted">${esc(b.basis)} chưa đủ dữ liệu (cần từ 5 khoản) để so với chuẩn.</p></div>`;
    const seg = (v, color, name) => v > 0.001 ? `<span class="rp-split__seg" style="flex:${v};background:${color}" title="${esc(name)} ${pctTxt(v)}"></span>` : '';
    const s = b.split;
    const youTotal = s.needs + s.wants + s.savings;
    html += `<section class="card rp-bench">
      <h3 class="rp-card-title">Quy tắc 50/30/20</h3>
      <p class="rp-muted">${b.hasIncome ? 'Tính trên thu nhập của kỳ.' : 'Chưa ghi khoản thu nên tính trên tổng chi.'}</p>
      <div class="rp-split">
        <div class="rp-split__row"><span class="rp-split__who">Bạn</span><div class="rp-split__bar">${seg(s.needs, 'var(--b1)', 'Thiết yếu')}${seg(s.wants, 'var(--b5)', 'Mong muốn')}${seg(s.savings, 'var(--b2)', 'Tiết kiệm')}${youTotal < 0.999 ? `<span class="rp-split__seg is-empty" style="flex:${1 - youTotal}"></span>` : ''}</div></div>
        <div class="rp-split__row"><span class="rp-split__who">Chuẩn</span><div class="rp-split__bar">${seg(0.5, 'var(--b1)', 'Thiết yếu')}${seg(0.3, 'var(--b5)', 'Mong muốn')}${seg(0.2, 'var(--b2)', 'Tiết kiệm')}</div></div>
      </div>
      <div class="ch-keys rp-split__keys">
        <span class="ch-key"><i style="background:var(--b1)"></i>Thiết yếu ${pctTxt(s.needs)} / 50%</span>
        <span class="ch-key"><i style="background:var(--b5)"></i>Mong muốn ${pctTxt(s.wants)} / 30%</span>
        <span class="ch-key"><i style="background:var(--b2)"></i>Tiết kiệm ${pctTxt(s.savings)} / 20%</span>
      </div>
    </section>
    <ul class="list card card--flush rp-bench-list">${b.items.map((it) => {
      const badge = { ok: ['badge--ok', '✓ Đạt'], warn: ['badge--warn', '! Cần chú ý'], over: ['badge--over', '✕ Chưa đạt'], na: ['badge--neutral', 'Chưa đủ dữ liệu'] }[it.status];
      return `<li class="row rp-bench-item"><span class="row__icon" aria-hidden="true">${esc(it.icon)}</span>
        <span class="row__main"><span class="rp-bench-item__top"><b>${esc(it.title)}</b><span class="badge ${badge[0]}">${badge[1]}</span></span>
        <span class="rp-bench-item__body">${esc(it.body)}</span></span></li>`;
    }).join('')}</ul>`;
    return html;
  }

  // ------------------------------------------------------------ Biểu đồ
  function mountCharts(cur, R, now, today) {
    const slot = (k) => root.querySelector(`[data-slot="${k}"]`);
    const f = store.activeFormula();
    const income = Number(store.settings().monthlyIncome) || 0;
    const spendLimit = (f?.buckets || []).filter((b) => !(b.categoryIds || []).includes('tiet-kiem')).reduce((s, b) => s + store.budgetFor(b, income), 0);

    // Theo thời gian
    const time = slot('time');
    if (time) {
      const card = cardEl('', '');
      if (R.months > 1) {
        card.querySelector('.rp-card-title').textContent = 'Chi và thu theo tháng';
        const ms = cur.byMonth;
        card.append(trendLine([
          { name: 'Chi', color: 'var(--expense)', values: ms.map((m) => m.expense) },
          { name: 'Thu', color: 'var(--income)', values: ms.map((m) => m.income) },
        ], { labels: ms.map((m) => 'T' + Number(m.ym.slice(5))), titles: ms.map((m) => `Tháng ${Number(m.ym.slice(5))}/${m.ym.slice(0, 4)}`) }));
      } else {
        card.querySelector('.rp-card-title').textContent = R.kind === 'week' ? 'Chi theo ngày trong tuần' : 'Chi theo ngày';
        const dim = toDate(R.to).getDate();
        const perDay = R.kind === 'month' ? spendLimit / dim : spendLimit / 30;
        const series = cur.byDay.map((d) => ({
          label: R.kind === 'week' ? WD_SHORT[toDate(d.date).getDay()] : String(Number(d.date.slice(8))),
          title: dateLabel(d.date), value: d.expense, highlight: d.date === today,
        }));
        card.append(bars(series, { limit: Math.round(perDay), limitLabel: 'Mức/ngày', ariaLabel: card.querySelector('.rp-card-title').textContent }));
        if (perDay > 0) card.append(Object.assign(document.createElement('p'), { className: 'rp-chart-note', textContent: 'Nét đứt: mức chi trung bình mỗi ngày theo hạn mức của bạn (chưa tính tiết kiệm).' }));
      }
      time.replaceWith(card);
    }

    // Phân bổ
    const dn = slot('donut');
    if (dn) {
      const card = cardEl('Chi tiêu đi đâu', `<div class="segmented rp-mini-seg" role="group" aria-label="Xem theo">
        <button data-donut="cat" aria-pressed="${state.donutBy === 'cat'}">Hạng mục</button>
        <button data-donut="bucket" aria-pressed="${state.donutBy === 'bucket'}">Hũ</button></div>`);
      let data;
      if (state.donutBy === 'bucket') {
        const usage = bucketUsage(store, R, R.months || 1);
        data = usage.map((u) => ({ label: u.bucket.name, icon: u.bucket.icon, value: u.spent, color: `var(--${u.bucket.color || 'b1'})` }));
        const inB = usage.reduce((s, u) => s + u.spent, 0);
        if (cur.expense - inB > 0) data.push({ label: 'Ngoài hũ', icon: '📦', value: cur.expense - inB, color: 'var(--ink-3)' });
      } else {
        data = cur.byCategory.map((c) => ({ label: store.category(c.id)?.name || 'Chi khác', icon: store.category(c.id)?.icon || '📦', value: c.amount }));
      }
      card.append(donut(data, { centerTitle: 'Tổng chi', centerValue: moneyShort(cur.expense) }));
      dn.replaceWith(card);
    }

    // Hạn mức theo hũ
    const bg = slot('budget');
    if (bg && f) {
      const usage = bucketUsage(store, R, 1);
      const anyLimit = usage.some((u) => u.limit);
      const card = cardEl('Hạn mức theo hũ', `<span class="rp-card-sub">${esc(f.name)}</span>`);
      card.append(budgetBars(usage.map((u) => ({ label: u.bucket.name, icon: u.bucket.icon, color: `var(--${u.bucket.color || 'b1'})`, spent: u.spent, limit: u.limit }))));
      if (!anyLimit) card.append(h(`<p class="rp-chart-note">Nhập thu nhập tháng trong Cài đặt để Khéo Chi tính hạn mức từng hũ. <button class="rp-link" data-go="settings">Mở Cài đặt</button></p>`));
      bg.replaceWith(card);
    }
  }

  function cardEl(title, extra) {
    return h(`<section class="card rp-chart"><div class="rp-chart__head"><h3 class="rp-card-title">${esc(title)}</h3>${extra || ''}</div></section>`);
  }
  function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

  // ------------------------------------------------------------ Chia sẻ
  async function share() {
    const realNow = new Date();
    const anchor = state.offset ? shiftAnchor(state.kind, realNow, state.offset) : realNow;
    const R = periodRange(state.kind, anchor);
    const now = R.to < ymd(realNow) ? new Date(toDate(R.to).setHours(21)) : realNow;
    const s = summarize(store.transactions(), R, { today: ymd(realNow) });
    const top = s.byCategory.slice(0, 3).map((c) => `${store.category(c.id)?.name || 'Chi khác'} ${moneyShort(c.amount)}`).join(', ');
    const ins = insights({ store, now, period: state.kind === 'day' ? 'week' : state.kind }).slice(0, 3).map((i) => '• ' + i.title).join('\n');
    const text = `Báo cáo chi tiêu · ${R.label}\nĐã chi: ${money(s.expense)}\nĐã thu: ${money(s.income)}\n`
      + (s.savingRate != null ? `Tỉ lệ tiết kiệm: ${pctTxt(s.savingRate)}\n` : '')
      + (top ? `Chi nhiều nhất: ${top}\n` : '') + (ins ? `\n${ins}\n` : '') + '\n— Ghi bằng Khéo Chi';
    try {
      if (navigator.share) { await navigator.share({ title: 'Báo cáo Khéo Chi', text }); return; }
      await navigator.clipboard.writeText(text);
      ui.toast('Đã chép báo cáo, dán vào Zalo hoặc tin nhắn nhé', { type: 'ok' });
    } catch (e) {
      if (e?.name !== 'AbortError') ui.toast('Chưa chia sẻ được, bạn thử lại nhé', { type: 'err' });
    }
  }

  // ------------------------------------------------------------ Sự kiện
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.kind) { state.kind = b.dataset.kind; state.offset = 0; draw(); }
    else if (b.hasAttribute('data-more')) {
      const s = ui.sheet({ title: 'Chọn kỳ khác', content: `<div class="rp-more">${[['9m', '9 tháng gần nhất'], ['3m', '3 tháng'], ['6m', '6 tháng'], ['12m', '12 tháng']]
        .map(([k, l]) => `<button class="row row--tap" data-pick="${k}"><span class="row__main"><span class="row__title">${l}</span></span>${state.kind === k ? ui.icon('check', 20) : ''}</button>`).join('')}</div>` });
      s.body.addEventListener('click', (ev) => { const p = ev.target.closest('[data-pick]'); if (!p) return; state.kind = p.dataset.pick; state.offset = 0; s.close(); draw(); });
    }
    else if (b.dataset.step) { state.offset = Math.min(0, state.offset + Number(b.dataset.step)); draw(); }
    else if (b.hasAttribute('data-today')) { state.offset = 0; draw(); }
    else if (b.dataset.donut) { state.donutBy = b.dataset.donut; draw(); }
    else if (b.hasAttribute('data-share')) share();
    else if (b.hasAttribute('data-capture')) ui.emit('capture:open', 'voice');
    else if (b.dataset.go) ctx.navigate(b.dataset.go);
  });

  draw();
  let raf = 0;
  const unsub = store.subscribe(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); });
  return () => { unsub(); cancelAnimationFrame(raf); };
}
