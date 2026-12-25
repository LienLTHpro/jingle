// Báo cáo bản 2 — một việc chính: "hiểu tiền đi đâu và nên làm gì".
// Mặc định chỉ hiện: chọn kỳ · hero (số đã chi + câu kết luận) · 1 donut theo chiều · 3 gợi ý hàng đầu.
// Phần còn lại thu gọn (<details>), biểu đồ trong đó chỉ vẽ khi mở.
// Params: #/reports?period=month|week|day|3m|6m|9m|12m&offset=0|-1|-2…&dim=cat|member|necessity|place|saving|goals|cashflow
import { money, moneyShort, dateLabel, escapeHTML as esc } from '../format.js';
import {
  periodRange, shiftAnchor, summarize, covers, insights, suggestCuts, benchmarks, review, bucketUsage, ymd, toDate, toData,
  byMember, byNecessity, byPlace, coverage, cashflow, netWorth, emergencyMonths, goalProgress, whatIf, budgetStatus, NECESSITY_LABEL,
  prevCompareRange, otherShare, isSavingBucket, keptNote, spreadMonthsOf,
} from '../analysis.js';
import { donut, bars, trendLine, budgetBars, ring, stackBar, CAT_COLORS, OTHER_COLOR } from '../charts.js';

const SEG = [['day', 'Ngày'], ['week', 'Tuần'], ['month', 'Tháng'], ['3m', '3T'], ['6m', '6T'], ['12m', '12T']];
const DIMS = [['cat', 'Hạng mục'], ['member', 'Người'], ['necessity', 'Mức cần thiết'], ['place', 'Nơi chi'], ['saving', 'Để dành']];
const ON_BAR = SEG.map(([k]) => k);
const MORE_KINDS = [['9m', '9 tháng gần nhất'], ['3m', '3 tháng'], ['6m', '6 tháng'], ['12m', '12 tháng']].filter(([k]) => !ON_BAR.includes(k)); // NT-31
const OTHER_MAX = 0.15; // NT-31: "Chi khác" > 15% chi tiêu thì nhắc gắn lại
const NEC_COLOR = { 'thiet-yeu': 'var(--b1)', 'nen-co': 'var(--b2)', 'mong-muon': 'var(--b4)', 'boc-dong': 'var(--b5)', unknown: OTHER_COLOR };
const NEC_ICON = { 'thiet-yeu': '🟢', 'nen-co': '🔵', 'mong-muon': '🟡', 'boc-dong': '🔴', unknown: '❔' };
const state = { kind: 'month', offset: 0, dim: 'cat', open: new Set() };
const WD_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const KIND_ICON = { warn: '!', good: '✓', tip: '💡' };
const SHOW_INS = 3;

const pctTxt = (r) => `${Math.round(r * 100)}%`;
const fn = (o, k) => typeof o?.[k] === 'function';

export function render(root, ctx) {
  const { store, ui } = ctx;
  const P = ctx.params || {};
  if (P.period && ['day', 'week', 'month', '3m', '6m', '9m', '12m'].includes(P.period)) { state.kind = P.period; state.offset = 0; }
  // NT-18: #/reports?period=week&offset=-1 mở đúng tuần trước (số nguyên ≤ 0)
  if (P.offset != null && P.offset !== '') { const o = Math.trunc(Number(P.offset)); if (Number.isFinite(o) && o <= 0) state.offset = Math.max(-120, o); }
  if (P.dim && DIMS.some(([k]) => k === P.dim)) state.dim = P.dim;
  if (P.dim === 'goals') state.open.add('assets');
  if (P.dim === 'cashflow') { state.open.add('cashflow'); state.kind = 'month'; state.offset = 0; }
  root.classList.add('rp');
  let mounted = {};

  function period() {
    const realNow = new Date();
    const today = ymd(realNow);
    const anchor = state.offset ? shiftAnchor(state.kind, realNow, state.offset) : realNow;
    const R = periodRange(state.kind, anchor);
    const now = R.to < today ? new Date(toDate(R.to).setHours(21)) : realNow; // kỳ đã qua → "bây giờ" là cuối kỳ
    return { R, now, today, realNow };
  }

  function draw() {
    const { R, now, today } = period();
    const D = toData(store);
    const all = store.transactions();
    mounted = {};
    if (!all.length) { root.innerHTML = headHTML(false) + emptyAllHTML(); return; }

    const cur = summarize(all, R, { today, eff: D.eff, recurrings: D.recurrings });
    // NT-32: kỳ đang chạy thì so cùng số ngày của kỳ trước ("tới ngày 26")
    const PR = prevCompareRange(R, today);
    const prev = summarize(all, { from: PR.from, to: PR.to }, { today, eff: D.eff, recurrings: D.recurrings });
    prev.label = PR.partial && PR.untilDay ? `${R.prevLabel}, tới ngày ${PR.untilDay}` : (PR.partial ? `cùng kỳ ${R.prevLabel}` : R.prevLabel);
    if (!covers(all, R.prevFrom)) { prev.expense = 0; prev.income = 0; }
    const isCurrent = today >= R.from && today <= R.to;

    let html = headHTML(true) + navHTML(R);
    if (!cur.count) {
      html += heroHTML(cur, prev, R, null);
      html += `<div class="card rp-empty-period"><div class="empty"><div class="empty__art" aria-hidden="true">🗓️</div>
        <h3>Kỳ này chưa có khoản nào</h3><p>Chuyển sang kỳ khác hoặc ghi thêm khoản mới nhé.</p>
        <button class="btn btn--soft btn--sm" data-capture>Ghi một khoản</button></div></div>`;
      root.innerHTML = html; return;
    }

    const insPeriod = state.kind === 'day' ? 'week' : state.kind;
    const ins = insights({ store: D, now, period: insPeriod });
    html += heroHTML(cur, prev, R, ins[0]);

    // NT-31: "Chi khác" + chưa có hạng mục quá nhiều → mời gắn lại (mở Dọn sổ ở chế độ hạng mục)
    const oth = otherShare({ store: D, from: R.from, to: R.to });
    if (oth.count >= 2 && oth.share > OTHER_MAX) {
      html += `<a class="card rp-retag" href="#/history?review=1&missing=category">
        <span class="rp-retag__icon" aria-hidden="true">🏷️</span>
        <span class="rp-retag__main"><b>Gắn lại ${oth.count} khoản để báo cáo chính xác hơn</b>
        <span>"Chi khác" đang chiếm ${pctTxt(oth.share)} chi tiêu (${esc(moneyShort(oth.amount))}).</span></span>${ui.icon('chevron', 18)}</a>`;
    }

    // 1 biểu đồ hiện sẵn: donut theo chiều
    html += `<section class="section rp-where" aria-labelledby="rp-where-h">
      <div class="section__head"><h2 class="section-title" id="rp-where-h">Chi tiêu đi đâu</h2></div>
      <div class="chips chips--scroll rp-dims" role="group" aria-label="Xem theo">${dimsAvailable(D, cur).map(([k, l]) => `<button class="chip" data-dim="${k}" aria-pressed="${state.dim === k}">${l}</button>`).join('')}</div>
      <div class="card rp-chart" data-slot="donut"></div>
    </section>`;

    // 3 gợi ý hàng đầu + phần còn lại thu gọn
    const top = ins.slice(0, SHOW_INS), rest = ins.slice(SHOW_INS);
    html += `<section class="section" aria-labelledby="rp-ins-h">
      <div class="section__head"><h2 class="section-title" id="rp-ins-h">Nhận xét của Jingle${state.kind === 'day' ? ' · tuần này' : ''}</h2></div>
      <div class="rp-insights">${top.map(insightHTML).join('')}</div>
      ${rest.length ? `<details class="collapse rp-more-ins"><summary>Xem thêm ${rest.length} gợi ý</summary><div class="rp-insights">${rest.map(insightHTML).join('')}</div></details>` : ''}
    </section>`;

    // Thu gọn
    html += `<div class="section rp-folds">`;
    if (state.kind === 'month' && isCurrent) {
      const cf = cashflow({ store: D, now });
      if (cf.ok) html += foldHTML('cashflow', '30 ngày tới', cf.low.balance < 0 ? `<span class="badge badge--over">Có thể hụt</span>` : `<span class="rp-fold__meta num">thấp nhất ~${esc(moneyShort(cf.low.balance))}</span>`);
    }
    if (hasWealth(D)) html += foldHTML('assets', 'Tài sản & mục tiêu', '');
    html += foldHTML('detail', 'Phân tích đầy đủ', `<span class="rp-fold__meta">dựa trên dữ liệu của bạn</span>`);
    html += foldHTML('bench', 'So với chuẩn tham khảo', `<span class="rp-fold__meta">không phải tư vấn tài chính</span>`);
    html += `</div>`;

    // Chân trang: độ chi tiết dữ liệu
    const cov = coverage({ store: D, from: R.from, to: R.to });
    if (cov.count >= 5 && (cov.necessity > 0 || cov.forWho > 0)) {
      html += `<a class="rp-coverage" href="#/history?review=1&missing=${cov.useWho && cov.forWho < cov.necessity ? 'forWho' : 'necessity'}">
        <span>Độ chi tiết dữ liệu</span><b class="num">${pctTxt(cov.overall)}</b>${ctx.ui.icon('chevron', 16)}</a>`;
    }

    root.innerHTML = html;
    mountDonut(D, cur, R);
    for (const k of state.open) { const d = root.querySelector(`details[data-fold="${k}"]`); if (d) { d.open = true; mountFold(k); } }
  }

  // ------------------------------------------------------------ Khối HTML
  function headHTML(withShare) {
    const segs = SEG.map(([k, l]) => `<button data-kind="${k}" aria-pressed="${state.kind === k}">${l}</button>`).join('');
    const more = !ON_BAR.includes(state.kind);
    return `<header class="page-head"><h1>Báo cáo</h1>
        ${withShare ? `<button class="icon-btn" data-share aria-label="Chia sẻ báo cáo">${ui.icon('share', 20)}</button>` : ''}</header>
      <div class="segmented rp-seg" role="group" aria-label="Chọn kỳ báo cáo">${segs}
        <button data-more aria-pressed="${more}" aria-label="Kỳ khác">${more ? esc(state.kind.replace('m', 'T')) : '···'}</button></div>`;
  }
  function navHTML(R) {
    return `<div class="rp-nav">
      <button class="icon-btn" data-step="-1" aria-label="Kỳ trước">${ui.icon('back', 20)}</button>
      <div class="rp-nav__label"><strong>${esc(R.label)}</strong>${state.offset === 0 ? '<span>Kỳ hiện tại</span>' : `<button class="rp-nav__today" data-today>Về kỳ hiện tại</button>`}</div>
      <button class="icon-btn" data-step="1" aria-label="Kỳ sau" ${state.offset < 0 ? '' : 'disabled'}>${ui.icon('chevron', 20)}</button>
    </div>`;
  }
  function emptyAllHTML() {
    return `<div class="empty rp-empty">
      <div class="rp-empty__art" aria-hidden="true"><span>📊</span></div>
      <h3>Chưa có gì để báo cáo</h3>
      <p>Ghi vài khoản chi tiêu, Jingle sẽ chỉ ra bạn tiêu nhiều ở đâu và nên bớt khoản nào.</p>
      <button class="btn btn--primary" data-capture>${ui.icon('mic', 20)} Ghi khoản đầu tiên</button>
      <p class="hint">Ví dụ: “Ăn trưa 45k”, “Nhận lương 20 triệu”.</p>
    </div>`;
  }
  function delta(curV, prevV, label) {
    if (!prevV || !label) return '';
    const p = Math.round(((curV - prevV) / prevV) * 100);
    if (p === 0) return `<span class="badge badge--neutral rp-delta">Bằng ${esc(label)}</span>`;
    const up = p > 0;
    return `<span class="badge ${up ? 'badge--over' : 'badge--ok'} rp-delta"><span aria-hidden="true">${up ? '▲' : '▼'}</span> ${Math.abs(p)}% so với ${esc(label)}</span>`;
  }
  /** Câu kết luận 1–2 dòng: số chi + tỉ lệ giữ lại + điều nên chú ý nhất (insight priority cao nhất). */
  function conclusion(cur, R, topIns) {
    const lbl = { day: 'Hôm nay', week: 'Tuần này', month: 'Tháng này' }[R.kind] || `${R.months} tháng qua`;
    const head = state.offset === 0 ? lbl : R.label;
    let s = `${head} chi ${moneyShort(cur.expense)}`;
    // NT-31: tỉ lệ giữ lại ghi rõ phần đã để dành, khớp KPI "Để dành"
    if (cur.savingRate != null && cur.savingRate >= 0) s += `, giữ lại ${pctTxt(cur.savingRate)}${keptNote(cur.income - cur.consumeSpread, cur.saved)}`;
    else if (cur.saved > 0) s += `, để dành ${moneyShort(cur.saved)}`;
    s += '.';
    if (topIns && topIns.id !== 'too-little' && topIns.priority >= 40) s += ` Nên chú ý nhất: ${/^Hũ /.test(topIns.title) ? 'h' + topIns.title.slice(1) : topIns.title}.`;
    return s;
  }
  /** Dòng phụ chia đều (H2): "Gồm 48tr học phí kỳ, tính đều 8tr/tháng". */
  function spreadNote(cur) {
    const list = (cur.spread || []).slice().sort((a, b) => b.tx.amount - a.tx.amount);
    if (!list.length) return '';
    const name = (x) => { const n = String(x.tx.note || store.category(x.tx.categoryId)?.name || 'khoản theo kỳ'); return n.charAt(0).toLowerCase() + n.slice(1); };
    const per = (x) => `${moneyShort(x.tx.split?.mine ?? x.tx.amount)} ${name(x)}, tính đều ${moneyShort(x.perMonth)}/tháng`;
    const more = list.length > 1 ? ` và ${list.length - 1} khoản đóng theo kỳ khác` : '';
    return `<p class="rp-hero__sub">Gồm ${esc(per(list[0]))}${esc(more)}.</p>`;
  }
  function heroHTML(cur, prev, R, topIns) {
    // H1.4: KPI hàng 3 là "Đã thu · Để dành · Tỉ lệ tiết kiệm". Đã chi là tiền mặt thật (không chia đều).
    return `<section class="card card--hero rp-hero" aria-label="Tổng quan kỳ">
      <div class="rp-hero__label">Đã chi</div>
      <div class="rp-hero__value num">${esc(money(cur.expense))}</div>
      ${delta(cur.expense, prev.expense, prev.label || R.prevLabel)}
      ${spreadNote(cur)}
      <div class="kpi-row rp-hero__kpis">
        <div class="kpi"><span class="kpi__label">Đã thu</span><span class="kpi__value num">${cur.income > 0 ? esc(moneyShort(cur.income)) : '—'}</span></div>
        <div class="kpi"><span class="kpi__label">Để dành</span><span class="kpi__value num rp-hero__saved">${cur.saved > 0 ? '→' + esc(moneyShort(cur.saved)) : '—'}</span></div>
        <div class="kpi"><span class="kpi__label">Tỉ lệ tiết kiệm</span><span class="kpi__value num">${cur.savingRate == null ? '—' : pctTxt(cur.savingRate)}</span></div>
      </div>
      ${cur.refunds > 0 ? `<p class="rp-hero__sub">Không tính ${esc(moneyShort(cur.refunds))} tiền chia được trả lại vào thu nhập.</p>` : ''}
      ${cur.count ? `<p class="rp-hero__lead">${esc(conclusion(cur, R, topIns))}</p>` : ''}
    </section>`;
  }
  function insightHTML(i) {
    const act = i.action ? `<a class="rp-ins__act" href="${esc(i.action.href)}">${esc(i.action.label)} ›</a>` : '';
    const ask = i.ask ? `<div class="chips rp-ins__ask" role="group" aria-label="${esc(i.title)}">${i.ask.options.map(([v, l]) => `<button class="chip" data-usage="${esc(v)}" data-rid="${esc(i.ask.recurringId)}">${esc(l)}</button>`).join('')}</div>` : '';
    return `<article class="rp-ins rp-ins--${i.kind}">
      <span class="rp-ins__icon" aria-hidden="true">${esc(i.icon || KIND_ICON[i.kind])}</span>
      <div class="rp-ins__main"><h3 class="rp-ins__title">${esc(i.title)}</h3>${i.body ? `<p class="rp-ins__body">${esc(i.body)}</p>` : ''}${ask}${act}</div>
      <span class="sr-only">${i.kind === 'warn' ? 'Cảnh báo' : i.kind === 'good' ? 'Tốt' : 'Gợi ý'}</span>
    </article>`;
  }
  function foldHTML(key, title, meta) {
    return `<details class="card rp-fold" data-fold="${key}"><summary class="rp-fold__sum"><span class="rp-fold__title">${esc(title)}</span>${meta}</summary><div class="rp-fold__body" data-body="${key}"></div></details>`;
  }
  function hasWealth(D) {
    return D.goals.some((g) => (g.status || 'active') === 'active') || D.assets.length || D.debts.length
      || D.accounts.some((a) => (Number(a.openingBalance) || 0) !== 0 || a.emergency);
  }
  function dimsAvailable(D, cur) {
    const members = D.members.filter((m) => !m.archived);
    return DIMS.filter(([k]) => (k !== 'member' || members.length >= 2) && (k !== 'saving' || (cur && cur.saved > 0)));
  }

  // ------------------------------------------------------------ Donut theo chiều
  function mountDonut(D, cur, R) {
    const slot = root.querySelector('[data-slot="donut"]');
    if (!slot) return;
    if (!dimsAvailable(D, cur).some(([k]) => k === state.dim)) state.dim = 'cat';
    const ym = R.months === 1 ? R.from.slice(0, 7) : null;
    const rangeQ = ym ? `month=${ym}` : `from=${R.from}&to=${R.to}`;
    let data = [], total = cur.consume, centerTitle = 'Chi tiêu', cov = 1, missing = null, note = '', type = 'chi';
    if (state.dim === 'cat') {
      data = cur.byCategory.map((c) => ({ key: `cat=${encodeURIComponent(c.id)}`, label: store.category(c.id)?.name || 'Chi khác', icon: store.category(c.id)?.icon || '📦', value: c.amount }));
      total = cur.expense; centerTitle = 'Tổng chi';
    } else if (state.dim === 'member') {
      const rows = byMember({ store: D, from: R.from, to: R.to });
      let ci = 0;
      data = rows.map((r) => ({ key: r.id === 'unknown' ? 'missing=forWho' : `member=${encodeURIComponent(r.id)}`, label: r.name, icon: r.icon, value: r.amount,
        color: r.id === 'unknown' ? OTHER_COLOR : r.color ? `var(--${r.color})` : CAT_COLORS[ci++ % CAT_COLORS.length] }));
      cov = coverage({ store: D, from: R.from, to: R.to }).forWho; missing = 'forWho';
    } else if (state.dim === 'necessity') {
      const n = byNecessity({ store: D, from: R.from, to: R.to });
      data = [...['thiet-yeu', 'nen-co', 'mong-muon', 'boc-dong'], 'unknown'].map((k) => ({ key: k === 'unknown' ? 'missing=necessity' : `necessity=${k}`, label: NECESSITY_LABEL[k], icon: NEC_ICON[k], value: n[k], color: NEC_COLOR[k] }));
      cov = n.coverage; missing = 'necessity';
      const imp = n['mong-muon'] + n['boc-dong'];
      if (total && imp) note = `Mong muốn và bốc đồng: ${moneyShort(imp)} (${pctTxt(imp / total)} chi tiêu).`;
    } else if (state.dim === 'place') {
      const rows = byPlace({ store: D, from: R.from, to: R.to, limit: 50 });
      data = rows.map((r) => ({ key: `place=${encodeURIComponent(r.place)}`, label: `${r.place} · ${r.count} lần`, icon: '🏪', value: r.amount }));
      const placed = rows.reduce((s, r) => s + r.amount, 0);
      if (total - placed > 0) data.push({ label: 'Chưa ghi nơi chi', icon: '❔', value: total - placed, color: OTHER_COLOR });
      cov = coverage({ store: D, from: R.from, to: R.to }).place;
    } else if (state.dim === 'saving') {
      // H1: để dành theo mục tiêu (không nằm trong "Chi tiêu đi đâu")
      const gName = (id) => D.goals.find((g) => g.id === id);
      let ci = 0;
      data = cur.savedByGoal.map((r) => { const g = gName(r.goalId); return { key: r.goalId ? `goal=${encodeURIComponent(r.goalId)}` : 'goal=', label: g ? g.title : 'Chưa gắn mục tiêu', icon: g?.icon || '🐷', value: r.amount, color: r.goalId ? CAT_COLORS[ci++ % CAT_COLORS.length] : OTHER_COLOR }; });
      total = cur.saved; centerTitle = 'Để dành'; type = 'de-danh';
    }
    slot.append(donut(data, { centerTitle, centerValue: moneyShort(total), legendMax: 6, legendShow: 5,
      onOpen: (d) => ctx.navigate(`history?${type === 'de-danh' ? '' : d.key + '&'}${rangeQ}&type=${type}`) }));
    if (note) slot.append(h(`<p class="rp-chart-note">${esc(note)}</p>`));
    if (state.dim !== 'cat' && state.dim !== 'saving' && cov < 0.3) {
      slot.append(h(`<div class="rp-gap"><span>Mới ${pctTxt(cov)} khoản chi có thông tin này. Gắn thêm để xem chính xác.</span>
        ${missing ? `<a class="btn btn--soft btn--sm" href="#/history?review=1&missing=${missing}">Gắn thêm</a>` : ''}</div>`));
    }
  }

  // ------------------------------------------------------------ Nội dung thu gọn (vẽ khi mở)
  function mountFold(key) {
    if (mounted[key]) return;
    const body = root.querySelector(`[data-body="${key}"]`); if (!body) return;
    mounted[key] = true;
    const { R, now, today } = period();
    const D = toData(store);
    if (key === 'cashflow') foldCashflow(body, D, now);
    else if (key === 'assets') foldAssets(body, D, now);
    else if (key === 'detail') foldDetail(body, D, R, now, today);
    else if (key === 'bench') foldBench(body, D, now);
  }

  function foldCashflow(body, D, now) {
    const cf = cashflow({ store: D, now });
    const s = cf.series;
    body.append(trendLine([{ name: 'Số dư', color: 'var(--primary-ink)', values: s.map((x) => x.balance) }], {
      labels: s.map((x) => `${Number(x.date.slice(8))}/${Number(x.date.slice(5, 7))}`), titles: s.map((x) => dateLabel(x.date, now)), height: 170,
      ariaLabel: `Số dư dự kiến 30 ngày tới, thấp nhất ${moneyShort(cf.low.balance)} ngày ${cf.low.date}` }));
    body.append(h(`<p class="rp-chart-note">Bắt đầu từ ${esc(moneyShort(cf.start))} trong các ví tiêu được. Đã trừ chi linh hoạt trung bình ${esc(moneyShort(cf.dailyFlex))}/ngày${cf.flexDays < 60 ? ` (tính trên ${cf.flexDays} ngày có dữ liệu)` : ''}.</p>`));
    const ev = cf.events.slice(0, 5);
    if (ev.length) body.append(h(`<ul class="list rp-events">${ev.map((e) => `<li class="row"><span class="row__main"><span class="row__title">${esc(e.label)}</span><span class="row__sub">${esc(dateLabel(e.date, now))}</span></span>
      <span class="row__end num ${e.amount > 0 ? 'amt-thu' : ''}">${e.amount > 0 ? '+' : '−'}${esc(moneyShort(Math.abs(e.amount)))}</span></li>`).join('')}</ul>`));
    if (cf.events.length > 5) body.append(h(`<a class="section__link rp-fold__link" href="#/recurring">Xem tất cả ${cf.events.length} khoản ›</a>`));
  }

  function foldAssets(body, D, now) {
    const nw = netWorth({ store: D });
    const prevYm = ymd(new Date(now.getFullYear(), now.getMonth() - 1, 1)).slice(0, 7);
    const snap = D.snapshots?.[prevYm];
    const diff = snap && Number.isFinite(Number(snap.netWorth)) ? nw.net - Number(snap.netWorth) : null;
    body.append(h(`<div class="kpi-row rp-wealth">
      <div class="kpi kpi--lg"><span class="kpi__label">Tài sản ròng</span><span class="kpi__value num">${esc(moneyShort(nw.net))}</span>
        ${diff != null && diff !== 0 ? `<span class="tiny ${diff > 0 ? 'rp-up' : 'muted'}">${diff > 0 ? '▲' : '▼'} ${esc(moneyShort(Math.abs(diff)))} so với tháng trước</span>` : ''}</div>
      <div class="kpi"><span class="kpi__label">Tài sản</span><span class="kpi__value num">${esc(moneyShort(nw.assets + (nw.receivables || 0)))}</span></div>
      <div class="kpi"><span class="kpi__label">Nợ</span><span class="kpi__value num">${esc(moneyShort(nw.liabilities))}</span></div>
    </div>`));
    const em = emergencyMonths({ store: D, now });
    if (em && em.marked) {
      body.append(h(`<div class="rp-em"><div class="rp-em__head"><span>🛟 Quỹ dự phòng</span><b class="num">${String(Math.round(em.months * 10) / 10).replace('.', ',')} / ${em.target} tháng</b></div></div>`));
      body.querySelector('.rp-em').append(stackBar([{ label: 'Đã có', value: Math.min(em.fund, em.monthlyEssential * em.target), color: 'var(--primary)' }],
        { total: em.monthlyEssential * em.target, showLegend: false, ariaLabel: 'Quỹ dự phòng' }));
      body.querySelector('.rp-em').append(h(`<p class="rp-chart-note">${esc(moneyShort(em.fund))} so với chi thiết yếu ~${esc(moneyShort(em.monthlyEssential))}/tháng${em.basis === 'estimate' ? ' (ước từ khoản định kỳ)' : ''}.</p>`));
    }
    const gp = goalProgress({ store: D, now });
    if (gp.length) {
      const ul = h(`<ul class="list rp-goals"></ul>`);
      for (const p of gp) {
        const g = p.goal;
        // NT-15: không bao giờ in "Chậm  tháng", "Infinity" hay "Cần 0đ"
        const pace = p.avgMonthly <= 0 ? 'chưa có khoản góp' : p.delayMonths == null ? 'cần tăng nhịp' : p.delayMonths === Infinity ? 'nhịp hiện tại không kịp' : p.delayMonths >= 1 ? `chậm ${p.delayMonths} tháng` : 'cần tăng nhịp';
        const status = p.saved >= g.targetAmount ? 'Đã đủ' : !(p.needMonthly > 0) ? (p.avgMonthly > 0 ? `3 tháng qua góp TB ${moneyShort(p.avgMonthly)}/tháng` : 'Chưa có khoản góp') : p.onTrack ? `Cần ${moneyShort(p.needMonthly)}/tháng · đúng nhịp ✓`
          : `Cần ${moneyShort(p.needMonthly)}/tháng · ${pace}`;
        const ph = (p.phases || []);
        const phTxt = ph.length > 1 ? `Năm 1 cần ${moneyShort(ph[0].amount)} trước ${Number(String(ph[0].date).slice(5, 7))}/${String(ph[0].date).slice(0, 4)}, năm 2 trở đi đóng dần` : '';
        const li = h(`<li class="row rp-goal"><span class="rp-goal__ring"></span><span class="row__main"><span class="row__title">${esc((g.icon ? g.icon + ' ' : '') + g.title)}</span>
          <span class="row__sub">${esc(moneyShort(p.saved))} / ${esc(moneyShort(g.targetAmount))}${status ? ' · ' + esc(status) : ''}</span>${phTxt ? `<span class="row__sub">${esc(phTxt)}</span>` : ''}</span></li>`);
        li.querySelector('.rp-goal__ring').append(ring(p.pct, { size: 40, stroke: 4, ariaLabel: `${g.title} ${pctTxt(p.pct)}` }));
        ul.append(li);
      }
      body.append(ul);
      // what-if: lấy gợi ý cắt linh hoạt lớn nhất
      const c = suggestCuts({ store: D, now }).find((x) => x.flexible);
      const p0 = gp.find((x) => x.saved < x.goal.targetAmount);
      if (c && p0) {
        const w = whatIf({ store: D, now, cutMonthly: c.saving, goalId: p0.goal.id });
        if (w && w.useful) body.append(h(`<div class="card card--tint rp-whatif"><b>Nếu ${esc(c.title.charAt(0).toLowerCase() + c.title.slice(1))}</b>
          <span>Thêm ~${esc(moneyShort(c.saving))}/tháng cho ${esc(p0.goal.title)}, xong sớm ${w.saved === Infinity ? 'hơn hẳn' : w.saved + ' tháng'}.</span></div>`));
      }
      body.append(h(`<a class="section__link rp-fold__link" href="#/goals">Quản lý mục tiêu ›</a>`));
    }
  }

  function foldDetail(body, D, R, now, today) {
    const cur = summarize(store.transactions(), R, { today, eff: D.eff, recurrings: D.recurrings });
    const isLong = R.months > 1;
    if (isLong) body.append(h(reviewHTML(review({ store: D, now, period: state.kind }))));
    // Theo thời gian
    if (state.kind !== 'day') {
      const t = h(`<div class="rp-sub"><h3 class="rp-card-title"></h3></div>`);
      if (isLong) {
        t.firstElementChild.textContent = 'Chi và thu theo tháng';
        const ms = cur.byMonth;
        t.append(trendLine([
          { name: 'Chi', color: 'var(--expense)', values: ms.map((m) => m.expense) },
          { name: 'Thu', color: 'var(--income)', values: ms.map((m) => m.income) },
        ], { labels: ms.map((m) => 'T' + Number(m.ym.slice(5))), titles: ms.map((m) => `Tháng ${Number(m.ym.slice(5))}/${m.ym.slice(0, 4)}`) }));
      } else {
        t.firstElementChild.textContent = R.kind === 'week' ? 'Chi theo ngày trong tuần' : 'Chi theo ngày';
        const f = store.activeFormula?.();
        const income = (fn(store, 'monthlyIncome') ? Number(store.monthlyIncome()) : 0) || Number(store.settings().monthlyIncome) || 0;
        const spendLimit = (f?.buckets || []).filter((b) => !isSavingBucket(b) && !(b.categoryIds || []).includes('tiet-kiem')).reduce((s, b) => s + (fn(store, 'budgetFor') ? store.budgetFor(b, income) : 0), 0);
        const dim = toDate(R.to).getDate();
        const perDay = R.kind === 'month' ? spendLimit / dim : spendLimit / 30;
        const series = cur.byDay.map((d) => ({ label: R.kind === 'week' ? WD_SHORT[toDate(d.date).getDay()] : String(Number(d.date.slice(8))), title: dateLabel(d.date), value: d.expense, highlight: d.date === today }));
        t.append(bars(series, { limit: Math.round(perDay), limitLabel: 'Mức/ngày', ariaLabel: t.firstElementChild.textContent }));
        if (perDay > 0) t.append(h(`<p class="rp-chart-note">Nét đứt: mức chi trung bình mỗi ngày theo hạn mức của bạn (chưa tính tiết kiệm).</p>`));
      }
      body.append(t);
    }
    // Hạn mức theo hũ + hạn mức theo mục
    if (state.kind === 'month') {
      const f = store.activeFormula?.();
      if (f) {
        const usage = bucketUsage(D, R, 1);
        const t = h(`<div class="rp-sub"><div class="rp-chart__head"><h3 class="rp-card-title">Hạn mức theo hũ</h3><span class="rp-card-sub">${esc(f.name)}</span></div></div>`);
        t.append(budgetBars(usage.map((u) => ({ label: u.bucket.name, icon: u.bucket.icon, color: `var(--${u.bucket.color || 'b1'})`, spent: u.spent, limit: u.limit, saving: u.saving || (u.bucket.categoryIds || []).includes('tiet-kiem') }))));
        if ((cur.spread || []).length || D.transactions.some((x) => x.type === 'chi' && x.date >= R.from && spreadMonthsOf(x, D.recurrings) > 1)) t.append(h(`<p class="rp-chart-note">Khoản đóng theo kỳ, quý, năm được tính đều cho từng tháng.</p>`));
        if (!usage.some((u) => u.limit)) t.append(h(`<p class="rp-chart-note">Nhập thu nhập tháng để Jingle tính hạn mức từng hũ. <a class="rp-link" href="#/settings">Mở Cài đặt</a></p>`));
        body.append(t);
      }
      const bs = budgetStatus({ store: D, now: toDate(R.from) });
      if (bs.length) {
        const t = h(`<div class="rp-sub"><div class="rp-chart__head"><h3 class="rp-card-title">Hạn mức theo mục</h3><a class="section__link" href="#/budgets">Sửa ›</a></div></div>`);
        t.append(budgetBars(bs.map((b, i) => ({ label: b.name, icon: '', color: CAT_COLORS[i % CAT_COLORS.length], spent: b.spent, limit: b.limit }))));
        body.append(t);
      }
    }
    // Khoản lớn nhất (ngày/tuần)
    if ((state.kind === 'day' || state.kind === 'week') && cur.topExpenses.length) {
      body.append(h(`<div class="rp-sub"><h3 class="rp-card-title">Khoản chi lớn nhất</h3><ul class="list rp-top">${cur.topExpenses.slice(0, 3).map((t) => {
        const c = store.category(t.categoryId) || { name: 'Chi khác', icon: '📦' };
        return `<li class="row"><span class="row__icon" aria-hidden="true">${esc(c.icon)}</span>
          <span class="row__main"><span class="row__title">${esc(t.note || c.name)}</span><span class="row__sub">${esc(c.name)} · ${esc(dateLabel(t.date))}</span></span>
          <span class="row__end amt-chi num">−${esc(money(D.eff(t)))}</span></li>`;
      }).join('')}</ul></div>`));
    }
    // Nên giảm khoản nào (top 3)
    const cuts = suggestCuts({ store: D, now }).slice(0, 3);
    if (cuts.length) {
      const total = cuts.reduce((s, c) => s + c.saving, 0);
      body.append(h(`<div class="rp-sub"><h3 class="rp-card-title">Nên giảm khoản nào · ${esc(periodRange('month', now).label)}</h3>
        <p class="rp-cuts__head">Làm theo ${cuts.length} gợi ý, bạn có thể để dành thêm khoảng <b class="num">${esc(moneyShort(total))}/tháng</b>.</p>
        <ol class="list rp-cuts">${cuts.map(cutHTML).join('')}</ol></div>`));
    }
    if (!body.children.length) body.append(h(`<p class="rp-muted">Kỳ này chưa đủ dữ liệu để phân tích thêm.</p>`));
  }

  function reviewHTML(r) {
    const trend = !r.trend ? 'Cần ít nhất 3 tháng có dữ liệu để thấy xu hướng.'
      : r.trend.dir === 'up' ? `Chi tiêu đang <b>tăng ${r.trend.pct}%</b> (nửa sau so với nửa đầu kỳ).`
        : r.trend.dir === 'down' ? `Chi tiêu đang <b>giảm ${-r.trend.pct}%</b> (nửa sau so với nửa đầu kỳ). Tốt lắm!`
          : 'Chi tiêu khá <b>ổn định</b> qua các tháng.';
    return `<div class="rp-sub rp-review">
      <div class="rp-review__head"><span class="badge badge--accent">Tổng kết</span><span class="rp-review__sub">${r.months} tháng có dữ liệu</span></div>
      <div class="kpi-row rp-review__grid">
        <div class="kpi"><span class="kpi__label">Chi TB/tháng</span><span class="kpi__value num">${esc(moneyShort(r.avgExpense))}</span></div>
        <div class="kpi"><span class="kpi__label">Thu TB/tháng</span><span class="kpi__value num">${esc(moneyShort(r.avgIncome))}</span></div>
      </div>
      <ul class="rp-review__list">
        ${r.topMonth ? `<li><span aria-hidden="true">🔝</span><span>Tháng chi nhiều nhất: <b>${esc(r.topMonth.label)}</b> · ${esc(moneyShort(r.topMonth.amount))}</span></li>` : ''}
        ${r.topCategory ? `<li><span aria-hidden="true">${esc(r.topCategory.icon)}</span><span>Hạng mục lớn nhất: <b>${esc(r.topCategory.name)}</b> · ${esc(moneyShort(r.topCategory.amount))} (${pctTxt(r.topCategory.share)})</span></li>` : ''}
        <li><span aria-hidden="true">📈</span><span>${trend}</span></li>
      </ul></div>`;
  }
  function cutHTML(c, idx) {
    return `<li class="row rp-cut">
      <span class="rp-cut__rank num" aria-hidden="true">${idx + 1}</span>
      <span class="row__main"><span class="rp-cut__title">${esc(c.icon)} ${esc(c.title)}</span>
        <span class="rp-cut__body">${esc(c.body)}</span><span class="rp-cut__action">→ ${esc(c.action)}</span></span>
      <span class="rp-cut__save"><span>để dành</span><b class="num">~${esc(moneyShort(c.saving))}</b></span>
    </li>`;
  }

  function foldBench(body, D, now) {
    const b = benchmarks({ store: D, now });
    body.append(h(`<p class="rp-disclaimer"><span aria-hidden="true">ℹ️</span> ${esc(b.note)} Căn cứ: ${esc(b.basis)}.</p>`));
    if (b.empty) { body.append(h(`<p class="rp-muted">${esc(b.basis)} chưa đủ dữ liệu (cần từ 5 khoản) để so với chuẩn.</p>`)); return; }
    const s = b.split;
    const sub = h(`<div class="rp-sub"><h3 class="rp-card-title">Quy tắc 50/30/20</h3><p class="rp-muted">${b.hasIncome ? 'Tính trên thu nhập của kỳ' : 'Chưa ghi khoản thu nên tính trên tổng chi'}${b.splitBasis === 'necessity' ? ', theo mức cần thiết bạn đã gắn.' : ', theo hạng mục.'}</p>
      <div class="rp-split"><div class="rp-split__row"><span class="rp-split__who">Bạn</span><div data-you></div></div>
      <div class="rp-split__row"><span class="rp-split__who">Chuẩn</span><div data-std></div></div></div></div>`);
    const parts = (n, w, v) => [{ label: 'Thiết yếu', value: n, color: 'var(--b1)' }, { label: 'Mong muốn', value: w, color: 'var(--b5)' }, { label: 'Tiết kiệm', value: v, color: 'var(--b2)' }];
    sub.querySelector('[data-you]').append(stackBar(parts(s.needs, s.wants, s.savings), { total: Math.max(1, s.needs + s.wants + s.savings), showLegend: false, ariaLabel: 'Của bạn' }));
    sub.querySelector('[data-std]').append(stackBar(parts(0.5, 0.3, 0.2), { total: 1, showLegend: false, ariaLabel: 'Chuẩn 50/30/20' }));
    sub.append(h(`<div class="ch-keys rp-split__keys">
      <span class="ch-key"><i style="background:var(--b1)"></i>Thiết yếu ${pctTxt(s.needs)} / 50%</span>
      <span class="ch-key"><i style="background:var(--b5)"></i>Mong muốn ${pctTxt(s.wants)} / 30%</span>
      <span class="ch-key"><i style="background:var(--b2)"></i>Tiết kiệm ${pctTxt(s.savings)} / 20%</span></div>`));
    body.append(sub);
    body.append(h(`<ul class="list rp-bench-list">${b.items.map((it) => {
      const badge = { ok: ['badge--ok', '✓ Đạt'], warn: ['badge--warn', '! Cần chú ý'], over: ['badge--over', '✕ Chưa đạt'], na: ['badge--neutral', 'Chưa đủ dữ liệu'] }[it.status];
      return `<li class="row rp-bench-item"><span class="row__icon" aria-hidden="true">${esc(it.icon)}</span>
        <span class="row__main"><span class="rp-bench-item__top"><b>${esc(it.title)}</b><span class="badge ${badge[0]}">${badge[1]}</span></span>
        <span class="rp-bench-item__body">${esc(it.body)}</span></span></li>`;
    }).join('')}</ul>`));
  }

  function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }

  // ------------------------------------------------------------ Chia sẻ
  async function share() {
    const { R, now, today } = period();
    const D = toData(store);
    const s = summarize(store.transactions(), R, { today, eff: D.eff, recurrings: D.recurrings });
    const top = s.byCategory.slice(0, 3).map((c) => `${store.category(c.id)?.name || 'Chi khác'} ${moneyShort(c.amount)}`).join(', ');
    const ins = insights({ store: D, now, period: state.kind === 'day' ? 'week' : state.kind }).slice(0, 3).map((i) => '• ' + i.title).join('\n');
    const text = `Báo cáo chi tiêu · ${R.label}\nĐã chi: ${money(s.expense)}\nĐã thu: ${money(s.income)}\n` + (s.saved > 0 ? `Để dành: ${money(s.saved)}\n` : '')
      + (s.savingRate != null ? `Tỉ lệ tiết kiệm: ${pctTxt(s.savingRate)}\n` : '')
      + (top ? `Chi nhiều nhất: ${top}\n` : '') + (ins ? `\n${ins}\n` : '') + '\nGhi bằng Jingle';
    try {
      if (navigator.share) { await navigator.share({ title: 'Báo cáo Jingle', text }); return; }
      await navigator.clipboard.writeText(text);
      ui.toast('Đã chép báo cáo, dán vào Zalo hoặc tin nhắn nhé', { type: 'ok' });
    } catch (e) {
      if (e?.name !== 'AbortError') ui.toast('Chưa chia sẻ được, bạn thử lại nhé', { type: 'err' });
    }
  }

  // ------------------------------------------------------------ Sự kiện
  root.addEventListener('toggle', (e) => {
    const d = e.target.closest?.('details[data-fold]'); if (!d) return;
    const k = d.dataset.fold;
    if (d.open) { state.open.add(k); mountFold(k); } else state.open.delete(k);
  }, true);
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.kind) { state.kind = b.dataset.kind; state.offset = 0; draw(); }
    else if (b.hasAttribute('data-more')) {
      const s = ui.sheet({ title: 'Chọn kỳ khác', content: `<div class="rp-more">${MORE_KINDS
        .map(([k, l]) => `<button class="row row--tap" data-pick="${k}"><span class="row__main"><span class="row__title">${l}</span></span>${state.kind === k ? ui.icon('check', 20) : ''}</button>`).join('')}</div>` });
      s.body.addEventListener('click', (ev) => { const p = ev.target.closest('[data-pick]'); if (!p) return; state.kind = p.dataset.pick; state.offset = 0; s.close(); draw(); });
    }
    else if (b.dataset.step) { state.offset = Math.min(0, state.offset + Number(b.dataset.step)); draw(); }
    else if (b.hasAttribute('data-today')) { state.offset = 0; draw(); }
    else if (b.dataset.dim) { state.dim = b.dataset.dim; draw(); }
    else if (b.dataset.usage) {
      const r = fn(store, 'recurring') ? store.recurring(b.dataset.rid) : null;
      if (r && fn(store, 'saveRecurring')) {
        store.saveRecurring({ ...r, usage: b.dataset.usage, usageAskedAt: new Date().toISOString() });
        ui.toast('Đã ghi nhận, cảm ơn bạn', { type: 'ok' });
      }
    }
    else if (b.hasAttribute('data-share')) share();
    else if (b.hasAttribute('data-capture')) ui.emit('capture:open', 'voice');
  });

  draw();
  let raf = 0;
  const unsub = store.subscribe(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); });
  return () => { unsub(); cancelAnimationFrame(raf); };
}
