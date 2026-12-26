// Nhập & xuất file (route #/data): xuất CSV mở bằng Excel; nhập sao kê ngân hàng CSV/Excel theo 4 bước
// (xem 5 dòng đầu → ghép cột → chọn ví → xem trước & bỏ tick) — lưu bằng store.addTransactions, chống trùng bằng importRef.
// Ghép cột được nhớ theo "mẫu ngân hàng" (chữ ký dòng tiêu đề) trong settings.importTemplates.
import { money, moneyShort, dateLabel, escapeHTML as esc } from '../format.js';
import { readFile, findHeaderRow, guessColumns, buildImportRows, headerSignature, cleanBankDesc, exportTransactionsCSV, exportFileName, download } from '../io.js';

const fn = (o, k) => typeof o?.[k] === 'function';
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const RANGES = [['this', 'Tháng này'], ['last', 'Tháng trước'], ['3m', '3 tháng'], ['year', 'Năm nay'], ['all', 'Tất cả']];

export function render(root, ctx) {
  const { store, ui } = ctx;
  root.classList.add('dt');
  const now = new Date();
  const S = { range: 'this', from: '', to: '', file: null, rows: [], headerRow: 0, map: null, accountId: null, items: [], step: 0, busy: false, result: null };
  const accounts = () => (fn(store, 'accounts') ? store.accounts() : (store.settings().sources || []));
  S.accountId = store.settings().defaultAccountId || store.settings().defaultSourceId || accounts()[0]?.id || null;

  function rangeDates() {
    const y = now.getFullYear(), m = now.getMonth();
    if (S.range === 'this') return [ymd(new Date(y, m, 1)), ymd(new Date(y, m + 1, 0))];
    if (S.range === 'last') return [ymd(new Date(y, m - 1, 1)), ymd(new Date(y, m, 0))];
    if (S.range === '3m') return [ymd(new Date(y, m - 2, 1)), ymd(new Date(y, m + 1, 0))];
    if (S.range === 'year') return [`${y}-01-01`, `${y}-12-31`];
    if (S.range === 'custom') return [S.from, S.to];
    return ['', ''];
  }
  function exportList() {
    const [from, to] = rangeDates();
    return store.transactions({ ...(from ? { from } : {}), ...(to ? { to } : {}), includeTransfers: true });
  }

  function draw() {
    const n = exportList().length;
    root.innerHTML = `
      <header class="page-head"><a class="icon-btn" href="#/settings" aria-label="Quay lại Cài đặt">${ui.icon('back', 20)}</a><h1>Nhập & xuất file</h1></header>
      <section class="section" aria-labelledby="dt-exp">
        <div class="section__head"><h2 class="section-title" id="dt-exp">Xuất ra Excel (CSV)</h2></div>
        <div class="card stack">
          <div class="chips" role="group" aria-label="Khoảng thời gian">${RANGES.map(([k, l]) => `<button class="chip" data-range="${k}" aria-pressed="${S.range === k}">${l}</button>`).join('')}
            <button class="chip" data-range="custom" aria-pressed="${S.range === 'custom'}">Tự chọn</button></div>
          ${S.range === 'custom' ? `<div class="dt-dates"><label class="field"><span class="field-label">Từ ngày</span><input class="input" type="date" data-from value="${esc(S.from)}"></label>
            <label class="field"><span class="field-label">Đến ngày</span><input class="input" type="date" data-to value="${esc(S.to)}"></label></div>` : ''}
          <p class="small muted dt-note">${n ? `${n} khoản · mở bằng Excel, Google Sheets hoặc Numbers đều đúng dấu tiếng Việt.` : 'Không có khoản nào trong khoảng này.'}</p>
          <button class="btn btn--soft btn--block" data-export ${n ? '' : 'disabled'}>${ui.icon('download', 20)} Tải file CSV</button>
        </div>
      </section>
      <section class="section" aria-labelledby="dt-imp">
        <div class="section__head"><h2 class="section-title" id="dt-imp">Nhập sao kê ngân hàng</h2></div>
        <div data-import></div>
      </section>`;
    drawImport();
  }

  // ---------------------------------------------------------------- Nhập
  function drawImport() {
    const box = root.querySelector('[data-import]');
    if (S.result) {
      box.innerHTML = `<div class="card dt-done"><div class="empty"><div class="empty__art" aria-hidden="true">✅</div>
        <h3>Đã nhập ${S.result.added} khoản</h3><p>${S.result.skipped ? `Bỏ qua ${S.result.skipped} khoản đã có trong sổ. ` : ''}Jingle đã tự đoán hạng mục, bạn có thể sửa trong Lịch sử.</p>
        <div class="cluster dt-done__acts"><a class="btn btn--soft btn--sm" href="#/history?month=${esc(S.result.month)}">Xem trong Lịch sử</a><button class="btn btn--ghost btn--sm" data-restart>Nhập file khác</button></div></div></div>`;
      return;
    }
    if (!S.rows.length) {
      box.innerHTML = `<div class="card stack">
        <p class="small muted">Tải sao kê từ app hoặc trang web ngân hàng (file .csv hoặc .xlsx), rồi chọn file ở đây. Khoản đã nhập trước đó sẽ được bỏ qua.</p>
        <label class="btn btn--primary btn--block dt-pick">${ui.icon('upload', 20)} ${S.busy ? 'Đang đọc file…' : 'Chọn file sao kê'}
          <input type="file" accept=".csv,.tsv,.txt,.xlsx,.xls,text/csv" data-file hidden></label>
      </div>`;
      return;
    }
    const header = S.rows[S.headerRow] || [];
    const colOpts = (sel) => `<option value="-1">— Không có —</option>` + header.map((h, i) => `<option value="${i}" ${sel === i ? 'selected' : ''}>${esc(h || 'Cột ' + (i + 1))}</option>`).join('');
    const preview = S.rows.slice(S.headerRow, S.headerRow + 6);
    S.items = buildItems();
    const fresh = S.items.filter((x) => !x.dup);
    const picked = fresh.filter((x) => x.on);
    const sumOut = picked.filter((x) => x.type === 'chi').reduce((s, x) => s + x.amount, 0);
    const sumIn = picked.filter((x) => x.type === 'thu').reduce((s, x) => s + x.amount, 0);
    box.innerHTML = `
      <div class="card stack dt-step">
        <div class="cluster cluster--between"><h3 class="dt-step__title"><span class="dt-step__n">1</span> Xem 5 dòng đầu</h3><button class="btn btn--ghost btn--sm" data-restart>Chọn file khác</button></div>
        <p class="tiny muted">${esc(S.file?.name || '')} · ${S.rows.length - S.headerRow - 1} dòng</p>
        <div class="dt-table" tabindex="0" aria-label="5 dòng đầu của file"><table>${preview.map((r, k) => `<tr>${header.map((_, i) => `<${k ? 'td' : 'th'}>${esc(r[i] ?? '')}</${k ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</table></div>
      </div>
      <div class="card stack dt-step">
        <h3 class="dt-step__title"><span class="dt-step__n">2</span> Ghép cột${S.fromTemplate ? ' <span class="badge badge--ok">Dùng mẫu đã lưu</span>' : ''}</h3>
        <label class="field"><span class="field-label">Dòng tiêu đề</span><select class="select" data-hr>${S.rows.slice(0, 20).map((r, i) => `<option value="${i}" ${i === S.headerRow ? 'selected' : ''}>Dòng ${i + 1}: ${esc(r.filter(Boolean).slice(0, 3).join(' · ').slice(0, 40))}</option>`).join('')}</select></label>
        <div class="dt-grid">
          <label class="field"><span class="field-label">Ngày</span><select class="select" data-col="date">${colOpts(S.map.date)}</select></label>
          <label class="field"><span class="field-label">Mô tả</span><select class="select" data-col="desc">${colOpts(S.map.desc)}</select></label>
        </div>
        <div class="segmented" role="group" aria-label="Kiểu số tiền">
          <button data-mode="split" aria-pressed="${S.map.mode === 'split'}">Ghi nợ / Ghi có</button>
          <button data-mode="signed" aria-pressed="${S.map.mode === 'signed'}">Một cột số tiền</button></div>
        ${S.map.mode === 'split' ? `<div class="dt-grid">
          <label class="field"><span class="field-label">Ghi nợ (chi)</span><select class="select" data-col="debit">${colOpts(S.map.debit)}</select></label>
          <label class="field"><span class="field-label">Ghi có (thu)</span><select class="select" data-col="credit">${colOpts(S.map.credit)}</select></label></div>`
        : `<label class="field"><span class="field-label">Số tiền (âm là chi)</span><select class="select" data-col="amount">${colOpts(S.map.amount)}</select></label>`}
      </div>
      <div class="card stack dt-step">
        <h3 class="dt-step__title"><span class="dt-step__n">3</span> Nhập vào ví</h3>
        <div class="chips" role="group" aria-label="Ví đích">${accounts().map((a) => `<button class="chip" data-acc="${esc(a.id)}" aria-pressed="${a.id === S.accountId}">${esc(a.icon || '')} ${esc(a.name)}</button>`).join('')}</div>
      </div>
      <div class="card card--flush dt-step">
        <div class="dt-step__head"><h3 class="dt-step__title"><span class="dt-step__n">4</span> Xem trước</h3>
          <p class="tiny muted">${fresh.length} khoản mới${S.items.length - fresh.length ? ` · ${S.items.length - fresh.length} khoản đã có (bỏ qua)` : ''} · chạm để bỏ tick</p></div>
        ${S.items.length ? `<ul class="list dt-list">${S.items.slice(0, 300).map(itemHTML).join('')}</ul>${S.items.length > 300 ? `<p class="tiny muted dt-step__head">Hiện 300/${S.items.length} dòng đầu, tất cả vẫn được nhập.</p>` : ''}`
        : `<p class="small muted dt-step__head">Chưa đọc được khoản nào. Kiểm tra lại cột Ngày và Số tiền ở bước 2.</p>`}
      </div>
      <div class="dt-bar">
        <div class="dt-bar__sum small"><b>${picked.length} khoản</b> · chi ${esc(moneyShort(sumOut))} · thu ${esc(moneyShort(sumIn))}</div>
        <button class="btn btn--primary btn--block" data-do ${picked.length && S.accountId ? '' : 'disabled'}>Nhập ${picked.length} khoản</button>
      </div>`;
  }

  function itemHTML(x, i) {
    const c = store.category(x.categoryId) || { icon: '📦', name: 'Chi khác' };
    return `<li><button class="row row--tap dt-item${x.dup ? ' is-dup' : ''}" data-item="${i}" aria-pressed="${!x.dup && x.on}" ${x.dup ? 'disabled' : ''}>
      <span class="dt-check" aria-hidden="true">${x.dup ? '—' : x.on ? '✓' : ''}</span>
      <span class="row__main"><span class="row__title">${esc(x.note || x.desc || '(không có mô tả)')}</span>
        <span class="row__sub">${esc(dateLabel(x.date, now))} · <span class="dt-cat" data-cat="${i}">${esc(c.icon)} ${esc(c.name)}</span>${x.dup ? ' · đã có' : ''}</span></span>
      <span class="row__end ${x.type === 'thu' ? 'amt-thu' : 'amt-chi'} num">${x.type === 'thu' ? '+' : '−'}${esc(money(x.amount))}</span>
    </button></li>`;
  }

  /** Mỗi dòng: parseEntry(mô tả) + suggestFor để đoán hạng mục/nơi chi; giữ lựa chọn người dùng qua các lần vẽ lại. */
  let parser = null;
  const keep = new Map(); // importRef → { on, categoryId }
  function buildItems() {
    const rows = buildImportRows(S.rows, S.map, { headerRow: S.headerRow });
    const existing = new Set(store.transactions({ includeTransfers: true }).map((t) => t.importRef).filter(Boolean));
    const cats = store.categories();
    const members = fn(store, 'members') ? store.members() : [];
    const places = fn(store, 'places') ? store.places({ limit: 200 }).map((p) => p.name) : [];
    return rows.map((r) => {
      const text = cleanBankDesc(r.desc) || r.desc;
      let e = null;
      try { e = parser ? parser.parseEntry(text, { now, categories: cats, members, places }) : null; } catch { e = null; }
      // Nhập sao kê chỉ tạo chi/thu (đợt 2.1): không gán 'tiet-kiem', vì store sẽ đổi chi + tiet-kiem thành 'de-danh'
      const kindOk = (id) => id !== 'tiet-kiem' && cats.find((c) => c.id === id)?.kind === r.type;
      let categoryId = e && e.categoryId && kindOk(e.categoryId) && e.categoryId !== 'khac-chi' && e.categoryId !== 'khac-thu' ? e.categoryId : null;
      const place = e?.place || null;
      const draft = { type: r.type, amount: r.amount, note: text, place, categoryId };
      if (!categoryId && fn(store, 'suggestFor')) { try { const s = store.suggestFor(draft); if (s?.patch?.categoryId && kindOk(s.patch.categoryId)) categoryId = s.patch.categoryId; } catch { /* bỏ qua */ } }
      const k = keep.get(r.importRef) || {};
      return { ...r, note: text, place, categoryId: k.categoryId || categoryId || (r.type === 'thu' ? 'khac-thu' : 'khac-chi'), on: k.on ?? true, dup: existing.has(r.importRef), forWho: e?.forWho && e.forWho !== 'child?' ? e.forWho : null };
    });
  }

  async function onFile(file) {
    if (!file) return;
    S.busy = true; drawImport();
    try {
      parser = parser || await import('../parser.js').catch(() => null);
      const { rows } = await readFile(file);
      if (!rows.length) throw new Error('empty');
      S.file = file; S.rows = rows; keep.clear();
      S.headerRow = findHeaderRow(rows);
      const tpl = (store.settings().importTemplates || {})[headerSignature(rows[S.headerRow] || [])];
      S.fromTemplate = !!tpl;
      S.map = tpl ? { ...tpl.map } : guessColumns(rows[S.headerRow] || [], rows.slice(S.headerRow + 1, S.headerRow + 21));
      if (tpl?.accountId && accounts().some((a) => a.id === tpl.accountId)) S.accountId = tpl.accountId;
    } catch (e) {
      console.warn('import', e);
      ui.toast(/xlsx|import|fetch|Failed/i.test(String(e?.message)) ? 'Chưa tải được bộ đọc Excel, bạn lưu file dạng CSV rồi thử lại nhé' : 'Không đọc được file này. Thử file .csv nhé', { type: 'err', duration: 4500 });
      S.rows = [];
    }
    S.busy = false; drawImport();
  }

  function doImport() {
    const picked = S.items.filter((x) => !x.dup && x.on);
    if (!picked.length) return;
    const list = picked.map((x) => ({
      type: x.type === 'thu' ? 'thu' : 'chi', amount: x.amount, categoryId: x.categoryId, note: x.note, raw: x.desc, date: x.date, time: x.time || null,
      accountId: S.accountId, sourceId: S.accountId, input: 'import', importRef: x.importRef,
      ...(x.place ? { place: x.place } : {}), ...(x.forWho ? { forWho: x.forWho } : {}),
    }));
    let added = [];
    if (fn(store, 'addTransactions')) added = store.addTransactions(list, { source: 'import' }) || [];
    else { const have = new Set(store.transactions().map((t) => t.importRef)); for (const p of list) if (!have.has(p.importRef)) added.push(store.addTransaction(p)); }
    // lưu "mẫu ngân hàng"
    const sig = headerSignature(S.rows[S.headerRow] || []);
    store.saveSettings({ importTemplates: { ...(store.settings().importTemplates || {}), [sig]: { map: S.map, accountId: S.accountId, savedAt: new Date().toISOString() } } });
    const months = picked.map((x) => x.date.slice(0, 7)).sort();
    S.result = { added: added.length, skipped: S.items.length - added.length - (S.items.filter((x) => !x.dup && !x.on).length), month: months[months.length - 1] || ymd(now).slice(0, 7) };
    S.rows = []; S.items = [];
    ui.toast(`Đã nhập ${added.length} khoản`, { type: 'ok' });
    drawImport();
  }

  function pickCategory(i) {
    const x = S.items[i]; if (!x) return;
    const cats = store.categories(x.type, { visible: true }).filter((c) => c.id !== 'tiet-kiem');
    const s = ui.sheet({ title: 'Chọn hạng mục', content: `<div class="chips">${cats.map((c) => `<button class="chip" data-c="${esc(c.id)}" aria-pressed="${c.id === x.categoryId}">${esc(c.icon)} ${esc(c.name)}</button>`).join('')}</div>` });
    s.body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      keep.set(x.importRef, { ...(keep.get(x.importRef) || {}), categoryId: b.dataset.c, on: true }); s.close(); drawImport();
    });
  }

  // ---------------------------------------------------------------- Sự kiện
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-file]')) onFile(t.files?.[0]);
    else if (t.matches('[data-from]')) { S.from = t.value; draw(); }
    else if (t.matches('[data-to]')) { S.to = t.value; draw(); }
    else if (t.matches('[data-hr]')) { S.headerRow = Number(t.value); S.fromTemplate = false; S.map = guessColumns(S.rows[S.headerRow] || [], S.rows.slice(S.headerRow + 1, S.headerRow + 21)); drawImport(); }
    else if (t.matches('[data-col]')) { S.map[t.dataset.col] = Number(t.value); S.fromTemplate = false; drawImport(); }
  });
  root.addEventListener('click', (e) => {
    const cat = e.target.closest('[data-cat]');
    if (cat) { e.preventDefault(); pickCategory(Number(cat.dataset.cat)); return; }
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.range) { S.range = b.dataset.range; if (S.range === 'custom' && !S.from) { const [f, t] = [ymd(new Date(now.getFullYear(), now.getMonth(), 1)), ymd(now)]; S.from = f; S.to = t; } draw(); }
    else if (b.hasAttribute('data-export')) {
      const txs = exportList();
      const csv = exportTransactionsCSV(txs, {
        categories: store.categories(), accounts: fn(store, 'accounts') ? store.accounts({ includeArchived: true }) : [], sources: store.settings().sources || [],
        members: fn(store, 'members') ? store.members({ includeArchived: true }) : [], recurrings: fn(store, 'recurrings') ? store.recurrings() : [],
        goals: fn(store, 'goals') ? store.goals() : [],
      });
      download(csv, exportFileName(now));
      ui.toast(`Đã xuất ${txs.length} khoản`, { type: 'ok' });
    }
    else if (b.dataset.mode) {
      const h = S.rows[S.headerRow] || [];
      const g = guessColumns(h, S.rows.slice(S.headerRow + 1, S.headerRow + 21));
      S.map.mode = b.dataset.mode;
      if (S.map.mode === 'signed' && S.map.amount < 0) S.map.amount = g.amount >= 0 ? g.amount : (S.map.debit >= 0 ? S.map.debit : -1);
      if (S.map.mode === 'split' && (S.map.debit < 0 || S.map.credit < 0)) { S.map.debit = g.debit; S.map.credit = g.credit; }
      drawImport();
    }
    else if (b.dataset.acc) { S.accountId = b.dataset.acc; drawImport(); }
    else if (b.dataset.item) { const x = S.items[Number(b.dataset.item)]; if (x) { keep.set(x.importRef, { ...(keep.get(x.importRef) || {}), on: !x.on, categoryId: x.categoryId }); drawImport(); } }
    else if (b.hasAttribute('data-do')) doImport();
    else if (b.hasAttribute('data-restart')) { S.rows = []; S.items = []; S.result = null; S.file = null; drawImport(); }
  });

  draw();
}
