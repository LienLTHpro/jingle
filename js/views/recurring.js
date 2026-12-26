// Khoản định kỳ (#/recurring) — tiền nhà, điện nước, học phí, đăng ký, thu nhập… kèm nhắc hạn và file lịch .ics.
import {
  data, esc, money, moneyShort, icon, pageHead, moneyField, textField, chipGroup, bindChips, switchHTML, moneyIn,
  FREQS, freqLabel, monthlyOf, fixedSchedule, dm, ymd, download, COMMON_FIXED, NECESSITY,
} from './pf-kit.js';

const KINDS = [
  { id: 'bill', name: 'Hóa đơn', icon: '🧾' }, { id: 'subscription', name: 'Đăng ký', icon: '📺' }, { id: 'insurance', name: 'Bảo hiểm', icon: '🛡️' },
  { id: 'debt', name: 'Trả nợ', icon: '💳' }, { id: 'saving', name: 'Để dành', icon: '🐷' }, { id: 'income', name: 'Thu nhập', icon: '💼' }, { id: 'other', name: 'Khác', icon: '🔁' },
];
const AUTOLOG = [
  { id: 'ask', name: 'Hỏi tôi', desc: 'Đến hạn hiện "Đã trả?" để bấm 1 chạm' },
  { id: 'auto', name: 'Tự ghi', desc: 'Tự ghi khi đến hạn' },
  { id: 'off', name: 'Chỉ để dự báo', desc: 'Không ghi, chỉ tính dòng tiền' },
];
const USAGE = [{ id: 'thuong-xuyen', name: 'Thường xuyên' }, { id: 'thinh-thoang', name: 'Thỉnh thoảng' }, { id: 'it-dung', name: 'Gần như không' }];
/** Chip chu kỳ: thêm "Mỗi kỳ (6 tháng)" = {freq:'month', interval:6} (H2). */
const FREQ_UI = [FREQS[0], FREQS[1], { id: 'ky', name: 'Mỗi kỳ (6 tháng)' }, FREQS[2], FREQS[3]];
const freqId = (r) => (r.freq === 'month' && Number(r.interval) === 6 ? 'ky' : r.freq);
const WEEKDAYS = [{ id: '1', name: 'T2' }, { id: '2', name: 'T3' }, { id: '3', name: 'T4' }, { id: '4', name: 'T5' }, { id: '5', name: 'T6' }, { id: '6', name: 'T7' }, { id: '0', name: 'CN' }];
const kindIcon = (r) => r.icon || COMMON_FIXED.find((c) => c.name === r.name)?.icon || KINDS.find((k) => k.id === r.kind)?.icon || '🔁';

export function render(root, ctx) {
  const { store, ui, params } = ctx;
  const D = data(store);
  let tab = params.tab === 'all' ? 'all' : 'next';

  function draw() {
    const all = D.recurrings();
    const active = all.filter((r) => r.active !== false);
    const outM = active.filter((r) => r.type !== 'thu').reduce((s, r) => s + monthlyOf(r), 0);
    const inM = active.filter((r) => r.type === 'thu').reduce((s, r) => s + monthlyOf(r), 0);
    const up = D.upcoming({ days: 31 });
    root.innerHTML = `${pageHead('Khoản định kỳ', { action: `<button class="icon-btn" data-new aria-label="Thêm khoản định kỳ">${icon('plus', 20)}</button>` })}
      ${all.length ? `<div class="card card--hero pf-hero">
        <p class="pf-hero__label">Mỗi tháng cố định chi khoảng</p>
        <p class="pf-hero__big money">${esc(money(Math.round(outM / 1000) * 1000))}</p>
        <p class="pf-hero__sub">${inM ? `Thu định kỳ ~${esc(moneyShort(inM))} · ` : ''}${active.length} khoản đang theo dõi</p>
        <div class="pf-hero__actions"><button class="btn btn--outline btn--sm" data-ics-all>📅 Thêm tất cả vào Lịch</button></div>
      </div>
      <div class="segmented pf-tabs" role="tablist"><button role="tab" data-tab="next" aria-pressed="${tab === 'next'}">Sắp tới</button><button role="tab" data-tab="all" aria-pressed="${tab === 'all'}">Tất cả</button></div>
      ${tab === 'next' ? nextHTML(up) : allHTML(all)}`
      : `<div class="empty"><div class="empty__art">🔁</div><h3>Chưa có khoản định kỳ</h3><p>Thêm tiền nhà, điện nước, học phí… để Jingle nhắc trước hạn và dự báo dòng tiền.</p><button class="btn btn--soft" data-new>Thêm khoản đầu tiên</button></div>
        <div class="chips pf-quick">${COMMON_FIXED.slice(0, 6).map((c) => `<button class="chip" data-quick="${c.id}">${c.icon} ${esc(c.name)}</button>`).join('')}</div>`}`;
  }
  function nextHTML(up) {
    if (!up.length) return '<p class="hint pf-empty">31 ngày tới không có khoản nào đến hạn.</p>';
    const canLog = typeof store.logRecurring === 'function';
    return `<div class="card card--flush set-group">${up.map((u) => {
      const r = u.recurring;
      const when = u.status === 'qua-han' ? `<span class="badge badge--over">Quá hạn ${-u.daysLeft} ngày</span>` : u.status === 'hom-nay' ? '<span class="badge badge--warn">Hôm nay</span>' : `<span class="muted">${dm(u.due)} · còn ${u.daysLeft} ngày</span>`;
      return `<div class="row set-row pf-due" data-id="${esc(r.id)}">
        <span class="row__icon set-ic">${kindIcon(r)}</span>
        <button class="row__main pf-due__main" data-open="${esc(r.id)}"><span class="row__title">${esc(r.name)}</span><span class="row__sub">${when}</span></button>
        <span class="pf-due__end"><b class="money ${r.type === 'thu' ? 'amt-thu' : ''}">${r.amountVaries && !r.amount ? '~?' : esc(moneyShort(r.amount))}</b>
        ${canLog && r.type !== 'thu' && u.status !== 'sap-den' ? `<button class="btn btn--soft btn--sm" data-paid="${esc(r.id)}" data-due="${u.due}">Đã trả</button>` : ''}</span>
      </div>`;
    }).join('')}</div>`;
  }
  function allHTML(all) {
    const groups = [['Hóa đơn', ['bill', 'other']], ['Đăng ký', ['subscription']], ['Bảo hiểm', ['insurance']], ['Trả nợ', ['debt']], ['Để dành', ['saving']], ['Thu nhập', ['income']]];
    return groups.map(([name, kinds]) => {
      const list = all.filter((r) => kinds.includes(r.kind) || (name === 'Hóa đơn' && !KINDS.some((k) => k.id === r.kind)));
      if (!list.length) return '';
      return `<section class="section"><h2 class="section-title">${name}</h2><div class="card card--flush set-group">${list.map((r) => {
        const nd = D.nextDue(r);
        return `<button class="row row--tap set-row${r.active === false ? ' pf-archived' : ''}" data-open="${esc(r.id)}"><span class="row__icon set-ic">${kindIcon(r)}</span>
          <span class="row__main"><span class="row__title">${esc(r.name)}</span><span class="row__sub">${esc(freqLabel(r))}${nd ? ` · kỳ tới ${dm(nd)}` : ''}${r.active === false ? ' · đã tắt' : ''}${r.kind === 'subscription' && r.usage === 'it-dung' ? ' · ít dùng' : ''}</span></span>
          <span class="row__end money ${r.type === 'thu' ? 'amt-thu' : ''}">${r.amountVaries && !r.amount ? '~?' : esc(moneyShort(r.amount))}</span></button>`;
      }).join('')}</div></section>`;
    }).join('');
  }

  function blank(over = {}) {
    const s = store.settings();
    const t = new Date();
    return { type: 'chi', name: '', kind: 'bill', amount: 0, amountVaries: false, categoryId: 'hoa-don', accountId: s.defaultAccountId || s.defaultSourceId || null, forWho: null, necessity: 'thiet-yeu',
      freq: 'month', interval: 1, day: t.getDate(), month: t.getMonth() + 1, startDate: ymd(t), endDate: null, remindDaysBefore: s.reminders?.daysBefore ?? 2, autoLog: 'ask', lastLoggedDue: null, skipped: [],
      usage: null, usageAskedAt: null, active: true, ...over };
  }

  function edit(r0, prefill = null) {
    const isNew = !r0;
    const r = r0 ? { ...r0 } : blank(prefill || {});
    const cats = () => store.categories(r.type === 'thu' ? 'thu' : 'chi').filter((c) => !c.hidden || c.id === r.categoryId);
    const accs = D.accounts();
    const mems = D.members();
    const sh = ui.sheet({ title: isNew ? 'Khoản định kỳ mới' : 'Sửa khoản định kỳ', content: '<form class="pf-form" novalidate></form>' });
    const f = sh.body.querySelector('form');
    let getAmt = () => r.amount;
    const drawForm = () => {
      const catList = cats();
      f.innerHTML = `
        <div class="segmented pf-seg" data-type><button type="button" data-v="chi" aria-pressed="${r.type !== 'thu'}">Khoản chi</button><button type="button" data-v="thu" aria-pressed="${r.type === 'thu'}">Khoản thu</button></div>
        ${textField('r-name', 'Tên', r.name, { placeholder: 'VD: Học phí bé Na, Netflix' })}
        ${moneyField('r-amt', r.amountVaries ? 'Số tiền ước tính' : 'Số tiền mỗi kỳ', r.amount)}
        <div class="row pf-switch-row"><span class="row__main"><span class="row__title">Số tiền thay đổi mỗi kỳ</span><span class="row__sub">Điện, nước: Jingle hỏi số tiền khi ghi</span></span>${switchHTML('amountVaries', r.amountVaries, 'Số tiền thay đổi mỗi kỳ')}</div>
        ${chipGroup('freq', FREQ_UI, freqId(r), { label: 'Chu kỳ' })}
        ${r.freq === 'week' ? chipGroup('wday', WEEKDAYS, String(r.day % 7), { label: 'Vào thứ' })
          : `<div class="pf-2col">${textField('r-day', 'Ngày đóng (1–31)', r.day, { inputmode: 'numeric', max: 2 })}${r.freq === 'year' || r.freq === 'quarter' || freqId(r) === 'ky' ? textField('r-month', r.freq === 'year' ? 'Tháng đóng' : freqId(r) === 'ky' ? 'Tháng đóng kỳ' : 'Tháng bắt đầu', r.month || (r.startDate ? Number(r.startDate.slice(5, 7)) : 1), { inputmode: 'numeric', max: 2 }) : '<span></span>'}</div><p class="hint pf-hint-tight">31 nghĩa là ngày cuối tháng.${freqId(r) === 'ky' ? ' Khoản kỳ được chia đều 6 tháng khi tính hũ và tiêu được mỗi ngày.' : ''}</p>`}
        <details class="collapse pf-more"${isNew ? '' : ' open'}><summary>Thêm chi tiết</summary>
          ${chipGroup('kind', KINDS.filter((k) => (r.type === 'thu') === (k.id === 'income') || k.id === 'other'), r.kind, { label: 'Loại' })}
          ${chipGroup('cat', catList.map((c) => ({ id: c.id, name: c.name, icon: c.icon })), r.categoryId, { label: 'Hạng mục' })}
          ${accs.length ? chipGroup('acc', accs.map((a) => ({ id: a.id, name: a.name, icon: a.icon })), r.accountId, { label: r.type === 'thu' ? 'Nhận vào ví' : 'Trả từ ví' }) : ''}
          ${mems.length > 1 && r.type !== 'thu' ? chipGroup('who', [...mems.map((m) => ({ id: m.id, name: m.name, icon: m.icon })), { id: 'ca-nha', name: 'Cả nhà', icon: '🏠' }], r.forWho, { label: 'Chi cho ai' }) : ''}
          ${r.type !== 'thu' ? chipGroup('nec', NECESSITY.filter((n) => n.id !== 'boc-dong'), r.necessity, { label: 'Mức cần thiết' }) : ''}
          ${r.kind === 'subscription' ? chipGroup('usage', USAGE, r.usage, { label: 'Bạn dùng dịch vụ này thế nào?' }) : ''}
          <div class="pf-2col"><div class="field"><label for="r-start">Bắt đầu</label><input id="r-start" class="input" type="date" value="${esc(r.startDate || '')}"></div>
            <div class="field"><label for="r-end">Kết thúc (nếu có)</label><input id="r-end" class="input" type="date" value="${esc(r.endDate || '')}"></div></div>
          ${chipGroup('remind', [0, 1, 2, 3, 5, 7].map((d) => ({ id: String(d), name: d ? `${d} ngày` : 'Đúng ngày' })), String(r.remindDaysBefore ?? 2), { label: 'Báo trước' })}
          ${chipGroup('autolog', AUTOLOG, r.autoLog, { label: 'Khi đến hạn' })}
          <p class="hint" data-autolog-desc>${esc(AUTOLOG.find((a) => a.id === r.autoLog)?.desc || '')}</p>
        </details>
        <div class="sheet__actions"><button class="btn btn--primary btn--block" type="submit">Lưu</button>
          ${!isNew ? `<button type="button" class="btn btn--soft btn--block" data-ics>📅 Thêm vào Lịch điện thoại</button>
          <button type="button" class="btn btn--ghost btn--block" data-toggle>${r.active === false ? 'Bật lại' : 'Tạm tắt'}</button>
          <button type="button" class="btn btn--danger btn--block" data-del>Xoá khoản này</button>` : ''}</div>`;
      getAmt = moneyIn(f, '#r-amt');
      bindChips(f, 'freq', (v) => {
        readText();
        if (v === 'ky') { r.freq = 'month'; r.interval = 6; if (!r.month) r.month = new Date().getMonth() + 1; } else { r.freq = v; r.interval = 1; }
        if (v === 'week') r.day = new Date().getDay(); else if (r.day < 1) r.day = 1; drawForm();
      });
      bindChips(f, 'wday', (v) => { r.day = Number(v); });
      bindChips(f, 'kind', (v) => { readText(); r.kind = v; drawForm(); });
      bindChips(f, 'cat', (v) => { r.categoryId = v; });
      bindChips(f, 'acc', (v) => { r.accountId = v; });
      bindChips(f, 'who', (v) => { r.forWho = v; });
      bindChips(f, 'nec', (v) => { r.necessity = v; });
      bindChips(f, 'usage', (v) => { r.usage = v; r.usageAskedAt = ymd(new Date()); });
      bindChips(f, 'remind', (v) => { r.remindDaysBefore = Number(v); });
      bindChips(f, 'autolog', (v) => { r.autoLog = v; f.querySelector('[data-autolog-desc]').textContent = AUTOLOG.find((a) => a.id === v)?.desc || ''; });
      f.querySelector('[data-switch="amountVaries"]').addEventListener('click', (e) => { r.amountVaries = !r.amountVaries; e.currentTarget.setAttribute('aria-checked', String(r.amountVaries)); });
      f.querySelector('[data-type]').addEventListener('click', (e) => {
        const b = e.target.closest('[data-v]'); if (!b || b.dataset.v === r.type) return;
        readText(); r.type = b.dataset.v; r.kind = r.type === 'thu' ? 'income' : 'bill'; r.categoryId = cats()[0]?.id || null; r.necessity = r.type === 'thu' ? null : 'thiet-yeu'; drawForm();
      });
      f.querySelector('[data-ics]')?.addEventListener('click', () => { readText(); downloadIcs([r.id]); });
      f.querySelector('[data-toggle]')?.addEventListener('click', () => { D.saveRecurring({ ...r0, active: r0.active === false }); sh.close(); ui.toast(r0.active === false ? 'Đã bật lại' : 'Đã tạm tắt'); });
      f.querySelector('[data-del]')?.addEventListener('click', async () => {
        sh.close(); if (await ui.confirm({ title: `Xoá "${r.name}"?`, message: 'Các khoản đã ghi vẫn được giữ.', okText: 'Xoá', danger: true })) { D.deleteRecurring(r.id); ui.toast('Đã xoá'); }
      });
    };
    function readText() {
      r.name = f.querySelector('#r-name')?.value.trim() ?? r.name; r.amount = getAmt();
      const d = parseInt(f.querySelector('#r-day')?.value, 10); if (r.freq !== 'week' && d) r.day = Math.min(31, Math.max(1, d));
      const m = parseInt(f.querySelector('#r-month')?.value, 10); if (m) r.month = Math.min(12, Math.max(1, m));
      if (f.querySelector('#r-start')) { r.startDate = f.querySelector('#r-start').value || r.startDate; r.endDate = f.querySelector('#r-end').value || null; }
    }
    f.addEventListener('submit', (e) => {
      e.preventDefault(); readText();
      if (!r.name) { ui.toast('Nhập tên khoản nhé', { type: 'err' }); return; }
      if (!r.amount && !r.amountVaries) { ui.toast('Nhập số tiền, hoặc bật "Số tiền thay đổi mỗi kỳ"', { type: 'err' }); return; }
      // Kỳ 6 tháng: store neo lịch theo tháng của startDate → đặt startDate vào lần đóng gần nhất của tháng đã chọn
      if (freqId(r) === 'ky' && (!r0 || Number(r0.interval) !== 6 || Number(r0.month || 0) !== Number(r.month || 0) || Number(r0.day) !== Number(r.day))) {
        const sch = fixedSchedule('ky', r.day, r.month); r.startDate = sch.startDate; r.month = sch.month;
      }
      D.saveRecurring(r); sh.close(); ui.toast(isNew ? 'Đã thêm khoản định kỳ' : 'Đã lưu', { type: 'ok' });
    });
    drawForm();
  }

  function downloadIcs(ids) {
    try { download('jingle-nhac-han.ics', D.icsFor(ids), 'text/calendar;charset=utf-8'); ui.toast('Đã tải file lịch. Mở file để thêm vào Lịch điện thoại', { type: 'ok', duration: 4500 }); }
    catch (e) { console.error(e); ui.toast('Chưa tạo được file lịch', { type: 'err' }); }
  }

  function fromTx(id) {
    const tx = store.transactions({ includeTransfers: true }).find((t) => t.id === id);
    if (!tx) return null;
    const d = Number(tx.date.slice(8, 10));
    const name = tx.place || tx.note || store.category(tx.categoryId)?.name || '';
    return { type: tx.type === 'thu' ? 'thu' : 'chi', name: name.charAt(0).toUpperCase() + name.slice(1), amount: tx.amount, categoryId: tx.categoryId, accountId: tx.accountId || tx.sourceId,
      forWho: tx.forWho || null, day: d, startDate: tx.date, kind: tx.type === 'thu' ? 'income' : /netflix|spotify|youtube|google one|icloud|chatgpt|claude|vieon|fpt play/i.test(name) ? 'subscription' : 'bill' };
  }

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-new]')) return edit(null);
    if (e.target.closest('[data-ics-all]')) return downloadIcs('all');
    const tb = e.target.closest('[data-tab]'); if (tb) { tab = tb.dataset.tab; draw(); return; }
    const q = e.target.closest('[data-quick]');
    if (q) { const c = COMMON_FIXED.find((x) => x.id === q.dataset.quick); return edit(null, { name: c.name, categoryId: c.categoryId, kind: c.kind, day: c.defaultDay, amountVaries: !!c.amountVaries }); }
    const paid = e.target.closest('[data-paid]');
    if (paid) {
      const r = D.recurring(paid.dataset.paid);
      try { store.logRecurring(r.id, { due: paid.dataset.due }); ui.toast(`Đã ghi ${r.name}`, { type: 'ok' }); } catch (err) { console.warn(err); ui.toast('Chưa ghi được', { type: 'err' }); }
      return;
    }
    const o = e.target.closest('[data-open]'); if (o) edit(D.recurring(o.dataset.open));
  });
  draw();
  if (params.fromTx) setTimeout(() => edit(null, fromTx(params.fromTx) || {}), 60);
  else if (params.new === '1') setTimeout(() => edit(null), 60);
  else if (params.id) setTimeout(() => { const r = D.recurring(params.id); if (r) edit(r); }, 60);
  return store.subscribe(() => draw());
}
