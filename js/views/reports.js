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
import * as AN from '../analysis.js';
import { dueDates as schedDueDates } from '../schedule.js';
import * as PRE from '../data/presets.js';
import { donut, bars, flowBars, trendLine, budgetBars, ring, stackBar, CAT_COLORS, OTHER_COLOR } from '../charts.js';

const SEG = [['day', 'Ngày'], ['week', 'Tuần'], ['month', 'Tháng'], ['3m', '3T'], ['6m', '6T'], ['12m', '12T']];
const DIMS = [['cat', 'Hạng mục'], ['member', 'Người'], ['necessity', 'Mức cần thiết'], ['place', 'Nơi chi'], ['saving', 'Để dành']];
const ON_BAR = SEG.map(([k]) => k);
const MORE_KINDS = [['9m', '9 tháng gần nhất'], ['3m', '3 tháng'], ['6m', '6 tháng'], ['12m', '12 tháng']].filter(([k]) => !ON_BAR.includes(k)); // NT-31
const OTHER_MAX = 0.15; // NT-31: "Chi khác" > 15% chi tiêu thì nhắc gắn lại
const NEC_COLOR = { 'thiet-yeu': 'var(--b1)', 'nen-co': 'var(--b2)', 'mong-muon': 'var(--b4)', 'boc-dong': 'var(--b5)', unknown: OTHER_COLOR };
const NEC_ICON = { 'thiet-yeu': '🟢', 'nen-co': '🔵', 'mong-muon': '🟡', 'boc-dong': '🔴', unknown: '❔' };
const state = { kind: 'month', offset: 0, dim: 'cat', open: new Set(), scenario: 'thuong' };
// V2 §2.3: kịch bản dự báo (mặc định Thường; cảnh báo luôn theo Thận trọng)
const SCENS = [['than-trong', 'Thận trọng'], ['thuong', 'Thường'], ['lac-quan', 'Lạc quan']];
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
  const focusFold = P.dim === 'forecast' ? 'forecast' : P.dim === 'cashflow' ? 'cashflow' : null;
  if (P.dim === 'forecast') { state.open.add('forecast'); state.kind = 'month'; state.offset = 0; }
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
      <div class="section__head"><h2 class="section-title" id="rp-ins-h">Nhận xét của Kipi${state.kind === 'day' ? ' · tuần này' : ''}</h2></div>
      <div class="rp-insights">${top.map(insightHTML).join('')}</div>
      ${rest.length ? `<details class="collapse rp-more-ins"><summary>Xem thêm ${rest.length} gợi ý</summary><div class="rp-insights">${rest.map(insightHTML).join('')}</div></details>` : ''}
    </section>`;

    // Thu gọn
    html += `<div class="section rp-folds">`;
    if (state.kind === 'month' && isCurrent) {
      const cf = cashflow({ store: D, now });
      if (cf.ok) html += foldHTML('cashflow', '30 ngày tới', cf.low.balance < 0 ? `<span class="badge badge--over">Có thể hụt</span>` : `<span class="rp-fold__meta num">thấp nhất ~${esc(moneyShort(cf.low.balance))}</span>`);
    }
    if (isCurrent && hasSchedule()) {
      let meta = '';
      try {
        const t = cautiousOf(store, new Date()).warnings.map((w) => Number(w.ym.slice(5)));
        meta = t.length ? `<span class="badge badge--warn">Tháng ${t.length > 2 ? `${t.slice(0, 2).join(', ')} và ${t.length - 2} tháng khác` : t.join(' và ')} căng</span>` : '<span class="badge badge--ok">Ổn cả năm</span>';
      } catch (e) { console.warn('forecast', e); }
      html += foldHTML('forecast', '12 tháng tới', meta);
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
    if (focusFold && !focused) {
      focused = true;
      const d = root.querySelector(`details[data-fold="${focusFold}"]`);
      if (d) requestAnimationFrame(() => d.scrollIntoView({ block: 'start' }));
    }
  }
  let focused = false;
  function hasSchedule() {
    try {
      const inc = fn(store, 'incomes') ? store.incomes({ active: true }) : (store.profile?.().incomes || []).filter((x) => x.active !== false && Number(x.amount) > 0);
      const rec = fn(store, 'recurrings') ? store.recurrings({ active: true }).filter((r) => r.type !== 'thu') : [];
      return inc.length > 0 && rec.length > 0;
    } catch { return false; }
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
      <p>Ghi vài khoản chi tiêu, Kipi sẽ chỉ ra bạn tiêu nhiều ở đâu và nên bớt khoản nào.</p>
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
    else if (key === 'forecast') foldForecast(body, now);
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

  // ------------------------------------------------------------ 12 tháng tới: dòng tiền theo tháng, cảnh báo sớm, lịch từng tháng
  function foldForecast(body, now) {
    const scen = state.scenario;
    const fc = forecastOf(store, now, 12, scen);
    const ahead = fc.months.slice(1);
    // "Tháng cần lưu ý" luôn theo Thận trọng (kể cả khi thưởng không về) — không đổi theo kịch bản đang xem
    const caut = cautiousOf(store, now);
    const ws = caut.warnings;
    const warnYm = new Set(ws.map((w) => w.ym));
    const yr = (ym) => (ym.slice(0, 4) === String(now.getFullYear()) ? '' : `/${ym.slice(0, 4)}`);
    const seg = h(`<div class="segmented rp-fc__scen" role="group" aria-label="Kịch bản dự báo">${SCENS.map(([k, l]) => `<button type="button" data-scen="${k}" aria-pressed="${scen === k}">${l}</button>`).join('')}</div>`);
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-scen]'); if (!b || b.dataset.scen === state.scenario) return;
      state.scenario = b.dataset.scen;
      body.innerHTML = ''; foldForecast(body, now);
    });
    body.append(seg);
    body.append(h(`<p class="rp-fc__ref"><span class="badge badge--neutral">Số liệu tham khảo</span> ${esc(SCEN_NOTE[scen])}</p>`));
    // 1. biểu đồ: thu (đặc = chắc chắn, gạch chéo = dự kiến/chưa chắc) | cố định + linh hoạt + để dành
    const keys = [{ key: 'fix', name: 'Chi cố định', color: 'var(--b2)' }, { key: 'flex', name: 'Linh hoạt (ước)', color: 'var(--b3)' }];
    if (ahead.some((m) => m.goal > 0)) keys.push({ key: 'goal', name: 'Để dành', color: 'var(--b4)' });
    const split = ahead.map((m) => inSplit(store, m));
    const anyMaybe = split.some((x) => x.maybe > 0);
    body.append(flowBars(ahead.map((m, i) => ({
      label: 'T' + Number(m.ym.slice(5)), title: `Tháng ${Number(m.ym.slice(5))}/${m.ym.slice(0, 4)}`, in: m.in, warn: warnYm.has(m.ym),
      inParts: [{ value: split[i].sure }, { value: split[i].maybe, hatch: true }],
      parts: [{ key: 'fix', value: m.fix }, { key: 'flex', value: m.flex }, { key: 'goal', value: m.goal }],
      note: `${split[i].maybe > 0 ? `Chắc chắn ${moneyShort(split[i].sure)} · dự kiến ${moneyShort(split[i].maybe)} · ` : ''}${m.net < 0 ? 'Thiếu' : 'Dư'} ${moneyShort(Math.abs(m.net))} · cuối tháng còn ${moneyShort(m.balance)}`,
    })), { keys, inName: anyMaybe ? 'Thu chắc chắn' : 'Thu', inHatchName: anyMaybe ? 'Thu dự kiến' : null, warnName: 'Tháng cần lưu ý',
      ariaLabel: `Dòng tiền 12 tháng tới, kịch bản ${SCEN_NAME[scen]}. ${ahead.map((m) => `Tháng ${Number(m.ym.slice(5))} thu ${moneyShort(m.in)}`).join(', ')}` }));
    // số dư cuối tháng theo kịch bản đang chọn
    body.append(h(`<h3 class="rp-card-title rp-fc__baltitle">Số dư cuối tháng · ${esc(SCEN_NAME[scen])}</h3>`));
    body.append(trendLine([{ name: 'Số dư', color: 'var(--primary-ink)', values: ahead.map((m) => m.balance) }], {
      labels: ahead.map((m) => 'T' + Number(m.ym.slice(5))), titles: ahead.map((m) => `Cuối tháng ${Number(m.ym.slice(5))}/${m.ym.slice(0, 4)}`), height: 130,
      ariaLabel: `Số dư cuối tháng theo kịch bản ${SCEN_NAME[scen]}, thấp nhất ${moneyShort(Math.min(...ahead.map((m) => m.balance)))}` }));
    // 2. tháng cần lưu ý (Thận trọng)
    const yearNet = ahead.reduce((a, m) => a + m.net, 0);
    if (ws.length) {
      const sec = h(`<div class="rp-sub rp-fc__warns"><h3 class="rp-card-title">Tháng cần lưu ý <span class="rp-fc__cautnote">(kể cả khi thưởng không về)</span></h3></div>`);
      ws.forEach((w) => {
        const t = warningText(w, caut.fc);
        sec.append(h(`<article class="rp-fc__warn">
          <span class="rp-fc__warnic" aria-hidden="true">!</span>
          <div class="rp-fc__warnmain"><h4 class="rp-fc__warntitle">${esc(t.title)}</h4>
            <p class="rp-fc__warnbody">${esc(t.lead)}</p><p class="rp-fc__warnplan">${esc(t.plan)}</p></div></article>`));
      });
      const big = bigFund();
      if (big) {
        const b = h(`<div class="rp-fc__fund"><p class="rp-chart-note">Gom các khoản đóng theo kỳ, theo năm vào một quỹ, mỗi tháng để riêng ~${esc(moneyShort(big.monthly))} là tới hạn không bị động.</p>
          <button type="button" class="btn btn--soft btn--sm" data-bigfund>Tạo quỹ khoản lớn</button></div>`);
        b.querySelector('[data-bigfund]').addEventListener('click', () => {
          store.saveGoal({ type: 'tu-tao', title: 'Quỹ học phí & bảo hiểm', icon: '🗓️', targetAmount: big.yearly, monthlyNeed: big.monthly,
            linkedAccountIds: big.accountId ? [big.accountId] : [], status: 'active' });
          ui.toast(`Đã tạo quỹ, mỗi tháng để riêng ${moneyShort(big.monthly)}`, { type: 'ok', action: 'Xem', onAction: () => ctx.navigate('goals') });
        });
        sec.append(b);
      }
      body.append(sec);
    } else {
      body.append(h(`<p class="rp-fc__ok">Kể cả khi thưởng không về, tháng nào cũng đủ chi${yearNet > 0 ? `. Kịch bản ${esc(SCEN_NAME[scen].toLowerCase())}: cả năm dư khoảng <b class="num">${esc(moneyShort(yearNet))}</b>` : ''}.</p>`));
    }
    // 3. từng tháng: thu nền · thu thêm · chi; mở ra thấy lịch thu chi
    const cal = h(`<details class="collapse rp-fc__cal"><summary>Từng tháng</summary>
      <div class="rp-cal__head" aria-hidden="true"><span>Tháng</span><span>Nền</span><span>Thêm</span><span>Chi cố định</span></div><ul class="rp-cal"></ul></details>`);
    const ul = cal.querySelector('ul');
    fc.months.forEach((m, i) => {
      const ev = (m.events || []).filter((e) => e.kind === 'in' || e.kind === 'out').slice().sort((a, b) => a.due.localeCompare(b.due));
      const name = i === 0 ? `Còn lại T${Number(m.ym.slice(5))}` : `T${Number(m.ym.slice(5))}${yr(m.ym)}`;
      const sp = inSplit(store, m);
      const row = (e) => {
        const cz = e.kind === 'in' ? certOfEvent(e) : null;
        return `<li class="rp-cal__ev${e.kind === 'in' ? ' is-in' : ''}"><span class="rp-cal__d num">${Number(e.due.slice(8))}/${Number(e.due.slice(5, 7))}</span>
        <span class="rp-cal__n">${esc(e.source?.name || e.name || (e.kind === 'in' ? 'Khoản thu' : 'Khoản chi'))}${cz && cz !== 'chac-chan' ? ` <small class="rp-cal__cert">${esc(CERT_NAME[cz])}</small>` : ''}</span>
        <span class="rp-cal__a num">${e.kind === 'in' ? '+' : '−'}${esc(moneyShort(e.amount))}</span></li>`;
      };
      const tight = warnYm.has(m.ym);
      ul.append(h(`<li><details class="rp-cal__m${tight ? ' is-tight' : ''}"><summary class="rp-cal__row">
          <span class="rp-cal__name">${esc(name)}${tight ? ' <span class="rp-cal__warn" aria-label="cần lưu ý">!</span>' : ''}</span>
          <span class="num amt-thu">${esc(moneyShort(sp.base))}</span>
          <span class="num${sp.extra ? ' amt-thu' : ' rp-cal__zero'}">${sp.extra ? '+' + esc(moneyShort(sp.extra)) : '—'}</span>
          <span class="num">−${esc(moneyShort(m.fix))}</span></summary>
        <ul class="rp-cal__list">${ev.map(row).join('') || '<li class="rp-cal__ev rp-cal__none">Không có khoản theo lịch</li>'}</ul>
        <p class="rp-cal__foot">Linh hoạt ước ~${esc(moneyShort(m.flex))}${m.goal ? ` · để dành ${esc(moneyShort(m.goal))}` : ''} · cuối tháng còn <b class="num${m.balance < 0 ? ' rp-neg' : ''}">${esc(moneyShort(m.balance))}</b></p>
      </details></li>`));
    });
    body.append(cal);
    // 4. giả định: nguồn Dự kiến / Chưa chắc và số đang dùng ở từng kịch bản
    const FLEX_SRC = { avg3: 'trung bình 3 tháng gần nhất', budget: 'hạn mức tổng trừ khoản cố định', jars: 'các hũ chi tiêu trừ khoản cố định' };
    const unsure = unsureSources(store, now);
    body.append(h(`<details class="collapse rp-fc__asm"><summary>Giả định</summary><ul class="rp-fc__asmlist">
      <li><span>Số dư đầu (các ví tiêu được)</span><b class="num">${esc(moneyShort(fc.start))}</b></li>
      <li><span>Chi linh hoạt mỗi tháng</span><b class="num">${fc.flexSource === 'none' ? '—' : '~' + esc(moneyShort(fc.flexMonthly))}</b></li>
      ${fc.goalMonthly ? `<li><span>Để dành cho mục tiêu mỗi tháng</span><b class="num">${esc(moneyShort(fc.goalMonthly))}</b></li>` : ''}
      </ul>
      ${unsure.length ? `<table class="rp-fc__scentab"><caption>Khoản thu chưa chắc chắn, số mỗi lần theo kịch bản</caption>
        <thead><tr><th scope="col">Nguồn</th>${SCENS.map(([, l]) => `<th scope="col">${l}</th>`).join('')}</tr></thead>
        <tbody>${unsure.map((u) => `<tr><th scope="row">${esc(u.name)}<small>${esc(CERT_NAME[u.cert])}</small></th>${u.v.map((v) => `<td class="num">${v ? esc(moneyShort(v)) : '0'}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}
      <p class="rp-chart-note">${fc.flexSource === 'none' ? 'Chưa tính chi linh hoạt, ghi thêm vài tuần để dự báo sát hơn.' : `Chi linh hoạt lấy theo ${esc(FLEX_SRC[fc.flexSource] || 'dữ liệu đã ghi')}.`} Khoản thu đặt đúng tháng nhận. Lãi đầu tư chưa chốt không tính. Khoản đã ghi nhận không bị tính lại.</p>
      <a class="section__link rp-fold__link" href="#/recurring">Sửa khoản định kỳ ›</a></details>`));
  }
  /** Quỹ khoản lớn (4.5, Should): Σ quy đều các khoản chi không hằng tháng. Chỉ khi chưa có quỹ cùng tên. */
  function bigFund() {
    if (!fn(store, 'saveGoal') || !fn(store, 'recurrings')) return null;
    if ((fn(store, 'goals') ? store.goals() : []).some((g) => g.title === 'Quỹ học phí & bảo hiểm' && (g.status || 'active') === 'active')) return null;
    const per = { quarter: 4, year: 1 };
    let yearly = 0;
    for (const r of store.recurrings({ active: true })) {
      if (r.type === 'thu' || r.categoryId === 'tiet-kiem' || isRegular(r)) continue;
      const iv = Math.max(1, Number(r.interval) || 1);
      const n = r.freq === 'months' ? (r.months || []).length : r.freq === 'month' ? 12 / iv : r.freq === 'once' ? 0 : (per[r.freq] || 0) / iv;
      yearly += (Number(r.amount) || 0) * n;
    }
    if (!yearly) return null;
    const acc = (fn(store, 'accounts') ? store.accounts() : []).find((a) => a.kind === 'tiet-kiem');
    return { yearly: Math.round(yearly), monthly: Math.round(yearly / 12 / 1000) * 1000, accountId: acc?.id || null };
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
        if (!usage.some((u) => u.limit)) t.append(h(`<p class="rp-chart-note">Nhập thu nhập tháng để Kipi tính hạn mức từng hũ. <a class="rp-link" href="#/settings">Mở Cài đặt</a></p>`));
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
      + (top ? `Chi nhiều nhất: ${top}\n` : '') + (ins ? `\n${ins}\n` : '') + '\nGhi bằng Kipi';
    try {
      if (navigator.share) { await navigator.share({ title: 'Báo cáo Kipi', text }); return; }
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

// ======================================================================
//  Dự báo 12 tháng, lịch năm, kế hoạch tháng — dùng API Gói A khi có
//  (analysis.forecast12, store.calendar, store.monthPlan, store.upcoming({includeIncome})),
//  không có thì tính tại chỗ theo docs/ba/INCOME_SCHEDULE_SPEC.md 4.2–4.6. Trang chủ dùng lại các hàm này.
// ======================================================================
const p2 = (n) => String(n).padStart(2, '0');
const addD = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); };
const dDiff = (a, b) => Math.round((toDate(b) - toDate(a)) / 86400000);
const ymAdd = (ym, n) => { const [y, m] = ym.split('-').map(Number); const t = y * 12 + (m - 1) + n; return `${Math.floor(t / 12)}-${p2((t % 12) + 1)}`; };
const dim = (y, m0) => new Date(y, m0 + 1, 0).getDate();
const VI_GROUP = { 'bao-hiem': ['bảo hiểm', 'hợp đồng bảo hiểm'], 'hoc-phi': ['học phí', 'khoản học phí'], 'tra-gop': ['trả góp', 'khoản trả góp'] };

/** Các hạn của một lịch (nguồn thu hoặc khoản định kỳ) trong [from, to] — dùng chung schedule.js (Gói A). */
export function duesOf(s, from, to, kind = 'out') {
  if (!s || s.active === false || !from || !to || from > to) return [];
  return schedDueDates(kind === 'in' && !s.type ? { ...s, type: 'thu' } : s, from, to);
}
const fnS = (store, k) => typeof store?.[k] === 'function';
function incomesOf(store) {
  try { if (fnS(store, 'incomes')) return store.incomes({ active: true }) || []; } catch { /* bỏ qua */ }
  const p = fnS(store, 'profile') ? store.profile() : {};
  return (p.incomes || []).filter((i) => i.active !== false && Number(i.amount) > 0);
}
const isSaveRec = (r) => r.categoryId === 'tiet-kiem' || r.kind === 'saving';
function incomeHandled(store, txs, inc, due) {
  if ((inc.lastLoggedDue && inc.lastLoggedDue >= due) || (inc.skipped || []).includes(due)) return true;
  if (txs.some((t) => t.incomeId === inc.id && (t.incomeDue === due || (!t.incomeDue && Math.abs(dDiff(due, t.date)) <= 10)))) return true;
  // dữ liệu chưa có incomeId: khoản thu thật gần hạn, lệch ≤ 20% (chỉ cho nguồn hằng tháng)
  if ((inc.freq || 'month') === 'month' && Number(inc.day)) {
    return txs.some((t) => t.type === 'thu' && !t.settlesTxId && !t.incomeId && Math.abs(dDiff(due, t.date)) <= 10 && Math.abs(t.amount - inc.amount) <= inc.amount * 0.2);
  }
  return false;
}
function recHandled(txs, r, due) {
  if ((r.lastLoggedDue && r.lastLoggedDue >= due) || (r.skipped || []).includes(due)) return true;
  return txs.some((t) => t.recurringId === r.id && (t.recurringDue === due || (!t.recurringDue && Math.abs(dDiff(due, t.date)) <= 10)));
}
const srcName = (s) => s.name || (s.type === 'thu' ? 'Khoản thu' : 'Khoản chi');

/** Các hạn (thu và chi) từ `from` tới `to`, chưa xử lý; kèm trạng thái. Hạn đã qua ≤ 10 ngày mà chưa xử lý: 'tre'. */
export function scheduleItems(store, { from, to, today, includeHandled = false }) {
  const txs = store.transactions({ includeTransfers: false }) || [];
  const out = [];
  for (const inc of incomesOf(store)) {
    for (const due of duesOf(inc, from, to, 'in')) {
      const done = incomeHandled(store, txs, inc, due);
      if (done && !includeHandled) continue;
      out.push({ source: inc, kind: 'in', due, amount: Number(inc.amount) || 0, status: done ? 'da-nhan' : due < today ? 'tre' : 'cho' });
    }
  }
  for (const r of (fnS(store, 'recurrings') ? store.recurrings() : [])) {
    if (!r.active || r.type === 'thu' || !(Number(r.amount) > 0)) continue;
    for (const due of duesOf(r, from, to, 'out')) {
      const done = recHandled(txs, r, due);
      if (done && !includeHandled) continue;
      out.push({ source: r, kind: 'out', due, amount: Number(r.amount) || 0, status: done ? 'da-tra' : due < today ? 'tre' : 'cho', saving: isSaveRec(r) });
    }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due) || b.amount - a.amount);
}

/** Thẻ "Tháng này": store.monthPlan(ym) hoặc tính tại chỗ. */
export function monthPlanOf(store, ym, now = new Date()) {
  if (fnS(store, 'monthPlan')) { try { const p = store.monthPlan(ym); if (p) return p; } catch (e) { console.warn('monthPlan', e); } }
  const today = ymd(now);
  const [y, m] = ym.split('-').map(Number);
  const from = `${ym}-01`, to = `${ym}-${p2(dim(y, m - 1))}`;
  const items = scheduleItems(store, { from, to, today, includeHandled: true });
  const txs = store.transactions({ from, to }) || [];
  const realIn = txs.filter((t) => t.type === 'thu' && !t.settlesTxId);
  const sumA = (a) => a.reduce((s, x) => s + (Number(x.amount) || 0), 0);
  return {
    incomeExpected: sumA(items.filter((i) => i.kind === 'in')),
    incomeReceived: sumA(realIn),
    incomeUnplanned: sumA(realIn.filter((t) => !t.incomeId)),
    fixedExpected: sumA(items.filter((i) => i.kind === 'out' && !i.saving)),
    fixedPaid: sumA(txs.filter((t) => t.type === 'chi' && t.recurringId && t.categoryId !== 'tiet-kiem')),
    items,
  };
}

/** Sắp đến hạn: mỗi khoản báo trước max(days, remindDaysBefore của khoản), có cả khoản thu. Chuẩn hóa {source, kind, due, daysLeft, status, amount}. */
export function upcomingOf(store, { days = 2, now = new Date() } = {}) {
  const today = ymd(now);
  const norm = (u) => {
    const source = u.source || u.recurring || u.income;
    if (!source) return null;
    const kind = u.kind || (source.type === 'thu' ? 'in' : 'out');
    const daysLeft = u.daysLeft ?? dDiff(today, u.due);
    return { source, kind, due: u.due, daysLeft, amount: Number(u.amount ?? source.amount) || 0, status: u.status || (daysLeft < 0 ? 'qua-han' : daysLeft === 0 ? 'hom-nay' : 'sap-den'), isIncome: !!(u.income || (kind === 'in' && !u.recurring)) };
  };
  if (fnS(store, 'upcoming') && fnS(store, 'matchIncomeDue')) {
    // Gói A đã có: store tự lo báo trước theo từng khoản và khoản thu
    try { return (store.upcoming({ days, now, includeIncome: true }) || []).map(norm).filter(Boolean); } catch (e) { console.warn('upcoming', e); }
  }
  const win = (s) => Math.max(days, Number(s.remindDaysBefore) || 0);
  const maxWin = Math.max(days, 31);
  const list = scheduleItems(store, { from: addD(today, -10), to: addD(today, maxWin), today })
    .filter((x) => x.source.autoLog !== 'off' || x.kind === 'in')
    .filter((x) => dDiff(today, x.due) <= win(x.source));
  return list.map((x) => norm({ ...x, [x.kind === 'in' ? 'income' : 'recurring']: x.source })).filter(Boolean);
}

/** Chi linh hoạt mỗi tháng (4.4): avg3 → budget → jars → none. */
function flexOf(store, D, now, Favg) {
  const today = ymd(now);
  const tx = D.transactions;
  const first = tx.reduce((a, t) => (t.date && (!a || t.date < a) ? t.date : a), null);
  if (first && dDiff(first, today) >= 30) {
    const ms = [];
    for (let i = 1; i <= 3; i++) {
      const R = periodRange('month', new Date(now.getFullYear(), now.getMonth() - i, 1));
      if (R.to < first) break;
      const v = tx.filter((t) => t.type === 'chi' && t.categoryId !== 'tiet-kiem' && !t.fixed && !t.recurringId && t.date >= R.from && t.date <= R.to && spreadMonthsOf(t, D.recurrings) <= 1)
        .reduce((s, t) => s + D.eff(t), 0);
      ms.push(v);
    }
    if (ms.length) return { flex: Math.round(ms.reduce((a, b) => a + b, 0) / ms.length), source: 'avg3', months: ms.length };
  }
  const total = D.budgets.find((b) => b.scope === 'total' && b.period !== 'event');
  if (total?.amount) return { flex: Math.max(0, total.amount - Favg), source: 'budget' };
  return { flex: 0, source: 'none' };
}

// ---------- Thu nhập V2: mức chắc chắn, thu nhập nền, kịch bản (INCOME_V2_CB_SPEC §1.1, §2.2, §2.3) ----------
export const SCEN_NAME = { 'than-trong': 'Thận trọng', thuong: 'Thường', 'lac-quan': 'Lạc quan' };
const SCEN_NOTE = {
  'than-trong': 'Thận trọng: thưởng, thu dự kiến tính mức thấp nhất (chưa nhập thì 0), khoản chưa chắc không tính, chi linh hoạt cộng 10%.',
  thuong: 'Thường: khoản dự kiến tính theo số thường nhận, khoản chưa chắc không tính.',
  'lac-quan': 'Lạc quan: mọi khoản thu tính theo mức cao nhất đã nhập, kể cả khoản chưa chắc.',
};
export const CERT_NAME = { 'chac-chan': 'chắc chắn', 'du-kien': 'dự kiến', 'chua-chac': 'chưa chắc' };
const BONUS_K = ['thuong', 'luong-13', 'thuong-tet', 'thuong-quy', 'thuong-nua-nam', 'thuong-kpi', 'thuong-du-an', 'hoa-hong'];
const BASE_K = ['luong', 'phu-cap', 'cho-thue', 'luong-huu', 'duoc-cho'];
/** Mức chắc chắn của nguồn thu: presets (Gói A) → trường certainty → mặc định theo loại. */
export function certOfSrc(x) {
  if (!x) return 'chac-chan';
  if (typeof PRE.certaintyOf === 'function') { try { return PRE.certaintyOf(x); } catch { /* bỏ qua */ } }
  if (x.certainty) return x.certainty;
  if (['co-tuc', 'thuong-du-an', 'lai-dau-tu', 'khac'].includes(x.incomeKind)) return 'chua-chac';
  if (BONUS_K.includes(x.incomeKind) || ['kinh-doanh', 'lam-them'].includes(x.incomeKind)) return x.variable || x.amountVaries ? 'du-kien' : 'chac-chan';
  return 'chac-chan';
}
const certOfEvent = (e) => e.certainty || certOfSrc(e.source);
/** Nguồn thuộc thu nhập nền (§2.2): store.isBaseIncome → presets → dự phòng. */
export function isBaseSrc(store, x, today) {
  if (!x) return false;
  if (fnS(store, 'isBaseIncome')) { try { return !!store.isBaseIncome(x); } catch { /* bỏ qua */ } }
  if (typeof PRE.isBaseIncomeOf === 'function') { try { return PRE.isBaseIncomeOf(x, { today }); } catch { /* bỏ qua */ } }
  const monthly = ((x.freq || 'month') === 'month' && Math.max(1, Number(x.interval) || 1) === 1) || x.freq === 'week';
  return monthly && certOfSrc(x) === 'chac-chan' && (x.inBase === true || (x.inBase !== false && BASE_K.includes(x.incomeKind || 'luong')));
}
/** Số tiền một hạn theo kịch bản (§2.3): store.expectedAmount → presets → bảng tại chỗ. */
export function expectedFor(store, x, due, scenario = 'thuong') {
  if (fnS(store, 'expectedAmount')) { try { const v = store.expectedAmount(x, due, { scenario }); if (Number.isFinite(Number(v))) return Number(v); } catch { /* bỏ qua */ } }
  if (typeof PRE.expectedAmountOf === 'function') {
    try {
      const incomes = incomesOf(store), transactions = store.transactions?.() || [];
      return Number(PRE.expectedAmountOf(x, due, { scenario, incomes, transactions, today: ymd(new Date()) })) || 0;
    } catch { /* bỏ qua */ }
  }
  const est = Number(x.amount) || 0, c = certOfSrc(x);
  const min = x.amountMin != null && x.amountMin !== '' ? Number(x.amountMin) : null;
  const max = x.amountMax != null && x.amountMax !== '' ? Number(x.amountMax) : null;
  if (scenario === 'lac-quan') return max ?? est;
  if (scenario === 'than-trong') return c === 'chac-chan' ? (x.variable ? (min ?? est) : est) : c === 'du-kien' ? (min ?? 0) : 0;
  return c === 'chua-chac' ? 0 : est;
}
/** Thu của một tháng dự báo: chắc chắn | dự kiến (kiểu cột), nền | thêm (bảng Từng tháng). */
export function inSplit(store, m) {
  const ins = (m.events || []).filter((e) => e.kind === 'in');
  const total = Number(m.in) || 0;
  const maybe = Math.min(total, ins.filter((e) => certOfEvent(e) !== 'chac-chan').reduce((s, e) => s + (Number(e.amount) || 0), 0));
  const today = ymd(new Date());
  const baseEv = ins.filter((e) => e.extra === false || (e.extra == null && isBaseSrc(store, e.source, today))).reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const base = Number.isFinite(Number(m.inBase)) ? Number(m.inBase) : Math.min(total, baseEv);
  const extra = Number.isFinite(Number(m.inExtra)) ? Number(m.inExtra) : Math.max(0, total - base);
  return { sure: Math.max(0, total - maybe), maybe, base, extra };
}
/** Cảnh báo luôn tính theo kịch bản Thận trọng (§5: "kể cả khi thưởng không về"). */
export function cautiousOf(store, now = new Date()) {
  const fc = forecastOf(store, now, 12, 'than-trong');
  return { fc, warnings: shownWarnings(fc) };
}
/** Nguồn thu Dự kiến/Chưa chắc hoặc dao động: số một lần theo 3 kịch bản (cho "Giả định"). */
function unsureSources(store, now) {
  const today = ymd(now), to = addD(today, 366);
  const out = [];
  for (const x of incomesOf(store)) {
    const cert = certOfSrc(x);
    if (cert === 'chac-chan' && !x.variable) continue;
    const due = duesOf(x, today, to, 'in')[0];
    if (!due) continue;
    const v = SCENS_IDS.map((k) => expectedFor(store, x, due, k));
    if (!v.some((n) => n > 0)) continue;
    out.push({ name: x.name || 'Khoản thu', cert, v });
  }
  return out;
}
const SCENS_IDS = ['than-trong', 'thuong', 'lac-quan'];

/** Dự báo 12 tháng theo kịch bản: analysis.forecast12 nếu Gói A đã có, không thì tính theo 4.4–4.5 (khoản thu qua expectedFor). */
export function forecastOf(store, now = new Date(), months = 12, scenario = 'thuong') {
  if (typeof AN.forecast12 === 'function') {
    try {
      const f = AN.forecast12({ store, now, months, scenario });
      if (f && Array.isArray(f.months)) {
        // gắn lại nguồn (khoản định kỳ / nguồn thu) cho từng sự kiện để gộp nhóm câu cảnh báo, lịch từng tháng
        const recs = new Map((fnS(store, 'recurrings') ? store.recurrings() : []).map((r) => [r.id, r]));
        const incs = new Map(incomesOf(store).map((x) => [x.id, x]));
        const withSrc = (e) => (e.source ? e : { ...e, source: (e.kind === 'in' ? incs.get(e.id) : recs.get(e.id)) || { id: e.id, name: e.name, freq: e.periodic ? 'year' : 'month' } });
        return { ...f, months: f.months.map((m) => ({ ...m, events: (m.events || []).map(withSrc) })), api: true };
      }
    } catch (e) { console.warn('forecast12', e); }
  }
  const D = toData(store);
  const today = ymd(now);
  const ym0 = today.slice(0, 7);
  const last = ymAdd(ym0, months);
  const [ly, lm] = last.split('-').map(Number);
  const end = `${last}-${p2(dim(ly, lm - 1))}`;
  let B0 = 0;
  try { B0 = fnS(store, 'spendableTotal') ? Number(store.spendableTotal()) || 0 : cashflow({ store: D, now }).start; } catch { /* bỏ qua */ }
  const buffer = Number(store.settings().forecastBuffer) || 0;
  const items = scheduleItems(store, { from: addD(today, -10), to: end, today })
    .map((x) => (x.kind === 'in' ? { ...x, amount: expectedFor(store, x.source, x.due, scenario), certainty: certOfSrc(x.source) } : x))
    .filter((x) => x.kind !== 'in' || x.amount > 0);
  const recs = D.recurrings.filter((r) => r.active && r.type !== 'thu' && !isSaveRec(r));
  const perM = (r) => (Number(r.amount) || 0) * ({ week: 52 / 12, month: (Array.isArray(r.days) && r.days.length ? r.days.length : 1), quarter: 1 / 3, year: 1 / 12, months: (r.months || []).length / 12, once: 0 }[r.freq] ?? 1) / (r.freq === 'month' || r.freq === 'week' ? Math.max(1, Number(r.interval) || 1) : 1);
  const Favg = recs.reduce((s, r) => s + perM(r), 0);
  const fx = flexOf(store, D, now, Favg);
  const linked = new Set(D.recurrings.filter((r) => r.active && r.goalId).map((r) => r.goalId));
  const goalNeed = D.goals.filter((g) => (g.status || 'active') === 'active' && !linked.has(g.id)).reduce((s, g) => s + (Number(g.monthlyNeed) || 0), 0);
  const out = [];
  let bal = B0;
  const dimNow = dim(now.getFullYear(), now.getMonth());
  for (let i = 0; i <= months; i++) {
    const ym = ymAdd(ym0, i);
    const ev = items.filter((x) => (x.due < today ? ym0 : x.due.slice(0, 7)) === ym);
    const inn = ev.filter((x) => x.kind === 'in').reduce((s, x) => s + x.amount, 0);
    const fix = ev.filter((x) => x.kind === 'out').reduce((s, x) => s + x.amount, 0);
    const k = i === 0 ? (dimNow - now.getDate() + 1) / dimNow : 1;
    const flex = Math.round(fx.flex * k * (scenario === 'than-trong' ? 1.1 : 1)), goal = Math.round(goalNeed * k);
    const net = inn - fix - flex - goal;
    bal += net;
    out.push({ ym, in: inn, fix, flex, goal, net, balance: Math.round(bal), events: ev, tight: i > 0 && net < 0, short: bal < buffer, heavy: fix > inn && fix > 0 });
  }
  return { start: B0, buffer, flexMonthly: fx.flex, flexSource: fx.source, goalMonthly: goalNeed, months: out, warnings: warningsOf(out, buffer), api: false, scenario };
}
/** Cảnh báo đáng hiện: bỏ tháng mà số dư hiện có đã bù đủ (VD phần còn lại của tháng này). */
export function shownWarnings(fc) {
  return (fc.warnings || []).filter((w) => !(Number(w.fromBalance) >= Number(w.shortfall) && !(w.plan || []).length));
}
/** 4.5: rải đều có trần phần thiếu của các tháng tight lên các tháng dư trước đó. */
export function warningsOf(months, buffer = 0) {
  const used = new Map();
  let avail = Math.max(0, (months[0]?.balance ?? 0) - buffer);
  const res = [];
  months.forEach((m, idx) => {
    if (!m.tight) return;
    const D = -m.net;
    const fromBalance = Math.min(D, avail); avail -= fromBalance;
    let rest = D - fromBalance;
    const pool = months.slice(1, idx).filter((k) => !k.tight).map((k) => ({ ym: k.ym, left: Math.max(0, k.net - (used.get(k.ym) || 0)) })).filter((x) => x.left > 0);
    const nSrc = pool.length;
    const per = nSrc ? (D - fromBalance) / nSrc : 0;
    const plan = new Map();
    let live = pool.slice();
    while (rest > 0.5 && live.length) {
      const share = rest / live.length;
      const small = live.filter((x) => x.left <= share);
      if (small.length) { small.forEach((x) => { plan.set(x.ym, (plan.get(x.ym) || 0) + x.left); rest -= x.left; x.left = 0; }); live = live.filter((x) => x.left > 0); }
      else { live.forEach((x) => { plan.set(x.ym, (plan.get(x.ym) || 0) + share); x.left -= share; }); rest = 0; }
    }
    plan.forEach((v, k) => used.set(k, (used.get(k) || 0) + v));
    const causes = (m.events || []).filter((e) => e.kind === 'out').sort((a, b) => b.amount - a.amount).slice(0, 3).map((e) => ({ source: e.source, amount: e.amount, due: e.due }));
    res.push({ ym: m.ym, shortfall: D, fromBalance, plan: [...plan].map(([ym, amount]) => ({ ym, amount: Math.round(amount) })).sort((a, b) => a.ym.localeCompare(b.ym)),
      perMonth: Math.round(per), unfunded: Math.max(0, Math.round(rest)), causes });
  });
  return res;
}

const monthNo = (ym) => Number(ym.slice(5, 7));
const isRegular = (s) => (s.freq || 'month') === 'month' && Math.max(1, Number(s.interval) || 1) === 1;
/** "học phí Uyên (48tr) và 3 hợp đồng bảo hiểm (39tr)" — khoản không hằng tháng của tháng thiếu, gộp theo nhóm. */
export function causesText(month) {
  const ev = (month.events || []).filter((e) => e.kind === 'out' && !isRegular(e.source || {}));
  const groups = new Map();
  for (const e of ev) {
    const s = e.source || {};
    const key = s.templateId || s.categoryId || s.id;
    if (!groups.has(key)) groups.set(key, { key, items: [], amount: 0 });
    const g = groups.get(key); g.items.push(e); g.amount += e.amount;
  }
  const lc = (t) => (t ? t.charAt(0).toLowerCase() + t.slice(1) : t);
  const parts = [...groups.values()].sort((a, b) => b.amount - a.amount).slice(0, 3).map((g) => {
    const name = g.items.length === 1 ? lc(srcName(g.items[0].source)) : VI_GROUP[g.key] ? `${g.items.length} ${VI_GROUP[g.key][1]}` : `${g.items.length} khoản ${lc(srcName(g.items[0].source))}`;
    return `${name} (${moneyShort(g.amount)})`;
  });
  return parts.length <= 1 ? (parts[0] || '') : `${parts.slice(0, -1).join(', ')} và ${parts[parts.length - 1]}`;
}
/** Câu cảnh báo đầy đủ (báo cáo) và câu rút gọn (trang chủ). */
export function warningText(w, fc) {
  const m = fc.months.find((x) => x.ym === w.ym) || {};
  const mo = `tháng ${monthNo(w.ym)}`;
  const gap = Math.max(0, w.shortfall - (w.fromBalance || 0));
  const title = gap > 0 ? `${cap(mo)} thiếu ~${moneyShort(gap)}` : `${cap(mo)} chi nhiều hơn thu ~${moneyShort(w.shortfall)}`;
  const cz = causesText(m);
  const lead = cz ? `${cap(cz)} cùng đến hạn, trong khi thu nhập ${mo} khoảng ${moneyShort(m.in || 0)}.` : `Chi trong ${mo} nhiều hơn thu nhập khoảng ${moneyShort(w.shortfall)}.`;
  let plan = '', short = '';
  const pl = w.plan || [];
  if (w.unfunded > 0 && pl.length) {
    plan = `Dù để dành hết phần dư vẫn thiếu ~${moneyShort(w.unfunded)}: cân nhắc lùi khoản linh hoạt, dùng quỹ dự phòng hoặc hỏi đóng chia kỳ.`;
    short = `cần thêm ~${moneyShort(w.unfunded)} ngoài phần dư`;
  } else if (pl.length) {
    const a = monthNo(pl[0].ym), b = monthNo(pl[pl.length - 1].ym);
    const range = pl.length === 1 ? `trong tháng ${a}` : `từ tháng ${a} đến tháng ${b}`;
    const big = pl.filter((x) => x.amount > w.perMonth * 1.5);
    plan = `Nên để dành ~${moneyShort(w.perMonth)}/tháng ${range}${big.length ? ` (riêng ${big.map((x) => `tháng ${monthNo(x.ym)} để ${moneyShort(x.amount)}`).join(', ')})` : ''}.`;
    short = `để dành ~${moneyShort(w.perMonth)}/tháng từ tháng ${a}`;
  } else if (w.fromBalance >= w.shortfall) {
    plan = `Giữ lại ~${moneyShort(w.shortfall)} trong số dư hiện có cho ${mo}.`;
    short = 'giữ lại trong số dư';
  } else {
    const need = w.unfunded || w.shortfall - w.fromBalance;
    plan = `${w.fromBalance > 0 ? `Dùng ${moneyShort(w.fromBalance)} số dư hiện có vẫn còn thiếu ~${moneyShort(need)}. ` : ''}Giữ lại từ bây giờ hoặc dùng quỹ dự phòng.`;
    short = 'nên giữ lại từ bây giờ';
  }
  return { title, lead, plan, short: `${title} · ${short}` };
}
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
