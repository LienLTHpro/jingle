// Trang Cài đặt bản 2 — gọn: thẻ Hồ sơ tài chính ở đầu, các nhóm hàng mở màn con hoặc sheet nhỏ.
import { escapeHTML, money, moneyShort } from '../format.js';
import { icon } from '../ui.js';
import { formulaBarHTML, EMOJIS } from './formulas.js';
import { data, ring, switchHTML, monthlyOf, download } from './pf-kit.js';

const esc = escapeHTML;
const VERSION = '2.0';
const slug = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);

// Module khóa của Team Nền tảng — tải lười, chưa có thì hiện "Sắp có".
let lockMod; let lockTried = false;
async function loadLock() {
  if (lockTried) return lockMod;
  lockTried = true;
  try { lockMod = await import('../lock.js'); } catch (e) { console.warn('lock.js chưa sẵn sàng', e); lockMod = null; }
  return lockMod;
}

const CAPTURE_MODES = [
  { id: 'nhanh', name: 'Nhanh', desc: 'Không hỏi thêm gì, nói xong là lưu.' },
  { id: 'can-bang', name: 'Cân bằng', desc: 'Hỏi tối đa 1 câu 1 chạm khi thật cần (khuyên dùng).' },
  { id: 'chi-tiet', name: 'Chi tiết', desc: 'Hỏi tối đa 3 câu để báo cáo chính xác hơn.' },
];
const THEMES = [{ id: 'auto', name: 'Tự động' }, { id: 'light', name: 'Sáng' }, { id: 'dark', name: 'Tối' }];

export function render(root, ctx) {
  const { store, ui, navigate, params = {} } = ctx;
  const D = data(store);
  let lockReady = null; // null = đang kiểm, true/false

  function row({ act, ic, iconBg, title, sub, end = '', chevron = true, extra = '' }) {
    return `<button class="row row--tap set-row" data-act="${act}"${extra}>
      <span class="row__icon set-ic" ${iconBg ? `style="background:var(--${iconBg})"` : ''}>${ic}</span>
      <span class="row__main"><span class="row__title">${title}</span>${sub ? `<span class="row__sub">${sub}</span>` : ''}</span>
      ${end ? `<span class="set-end">${end}</span>` : ''}${chevron ? `<span class="set-chev">${icon('chevron', 18)}</span>` : ''}
    </button>`;
  }
  const safe = (fn, d) => { try { return fn(); } catch (e) { console.warn(e); return d; } };

  function draw() {
    const s = store.settings();
    const f = store.activeFormula();
    const lockType = s.lock?.type || 'none';
    const lockLabel = lockType === 'passkey' ? 'Face ID / vân tay' : lockType === 'pin' ? 'Mã PIN' : 'Đang tắt';
    const r = s.reports || {};
    const initial = (s.name || 'J').trim().charAt(0).toUpperCase() || 'J';
    const comp = safe(() => D.profileCompletion(), { pct: 0, items: [] });
    const missing = comp.items.filter((x) => !x.done).sort((a, b) => b.weight - a.weight)[0];
    const accs = safe(() => D.accounts(), []);
    const total = safe(() => D.spendableTotal(), 0);
    const recs = safe(() => D.recurrings({ active: true }), []);
    const recMonthly = recs.filter((x) => x.type !== 'thu').reduce((a, x) => a + monthlyOf(x), 0);
    const goals = safe(() => D.goals({ status: 'active' }), []);
    const budgets = safe(() => D.budgets(), []);
    const members = safe(() => D.members(), []);
    const mode = CAPTURE_MODES.find((m) => m.id === (s.captureMode || 'can-bang')) || CAPTURE_MODES[1];
    const rem = { daysBefore: 2, backupEveryDays: 30, ...(s.reminders || {}) };
    const theme = s.theme || 'auto';
    const repOn = [['daily', 'Ngày'], ['weekly', 'Tuần'], ['monthly', 'Tháng']].filter(([k]) => r[k]).map(([, t]) => t);
    const storage = safe(() => D.storageInfo(), { bytes: 0, pct: 0 });
    const stPct = Math.round(Number(storage.pct) || 0); // store trả % (0–100)
    const demoOn = safe(() => !!store.isDemo?.(), false);
    const lb = safe(() => store.meta?.()?.lastBackupAt, null);
    const lastBackup = lb ? new Date(lb).toLocaleDateString('vi-VN') : '';

    root.innerHTML = `
      <header class="page-head"><h1>Cài đặt</h1></header>

      <a class="card set-profile" href="#/profile">
        <span class="set-avatar" aria-hidden="true">${esc(initial)}</span>
        <span class="set-profile__main"><b>${esc(s.name || 'Hồ sơ của bạn')}</b>
          <span>${comp.pct >= 100 ? 'Hồ sơ tài chính đã đầy đủ' : missing ? `Còn thiếu: ${esc(missing.label)}` : 'Hồ sơ tài chính'}</span></span>
        ${ring(comp.pct / 100, { size: 44 })}
      </a>

      <section class="section">
        <h2 class="section-title">Tiền của tôi</h2>
        <div class="card card--flush set-group">
          ${row({ act: 'go', extra: ' data-to="accounts"', ic: icon('wallet', 20), iconBg: 'b1-50', title: 'Ví & tài khoản', sub: accs.length ? `${accs.length} ví · có thể tiêu <b class="money">${esc(moneyShort(total))}</b>` : 'Thêm ví để biết còn bao nhiêu' })}
          ${row({ act: 'go', extra: ' data-to="recurring"', ic: '🔁', iconBg: 'b2-50', title: 'Khoản định kỳ', sub: recs.length ? `${recs.length} khoản · ~${esc(moneyShort(recMonthly))}/tháng` : 'Tiền nhà, điện nước, học phí…' })}
          ${row({ act: 'go', extra: ' data-to="goals"', ic: '🎯', iconBg: 'accent-50', title: 'Mục tiêu', sub: goals.length ? `${goals.length} mục tiêu · ưu tiên 1: ${esc(goals[0].title || '')}` : 'Đặt mục tiêu để biết mỗi tháng cần để dành bao nhiêu' })}
        </div>
      </section>

      <section class="section">
        <h2 class="section-title">Chi tiêu</h2>
        <div class="card card--flush set-group">
          <button class="row row--tap set-row set-row--formula" data-act="formulas">
            <span class="row__icon set-ic" style="background:var(--b3-50)">🧮</span>
            <span class="row__main"><span class="row__title">Công thức đang dùng</span><span class="row__sub">${esc(f.name)}</span>
              ${formulaBarHTML(f, Number(s.monthlyIncome) || 0)}</span>
            <span class="set-chev">${icon('chevron', 18)}</span>
          </button>
          ${row({ act: 'go', extra: ' data-to="budgets"', ic: '🚦', iconBg: 'warn-50', title: 'Hạn mức', sub: budgets.length ? `${budgets.length} hạn mức` : 'Đặt trần cho từng mục' })}
          ${row({ act: 'categories', ic: '🏷️', iconBg: 'b4-50', title: 'Hạng mục', sub: `${store.categories('chi').length} chi · ${store.categories('thu').length} thu` })}
          ${row({ act: 'go', extra: ' data-to="members"', ic: '👨‍👩‍👧', iconBg: 'b6-50', title: 'Thành viên', sub: members.length > 1 ? members.map((m) => esc(m.name)).slice(0, 4).join(', ') : 'Thêm người nhà để biết chi cho ai' })}
        </div>
      </section>

      <section class="section">
        <h2 class="section-title">Ghi chép</h2>
        <div class="card card--flush set-group">
          ${row({ act: 'capture-mode', ic: '🎙️', iconBg: 'primary-50', title: 'Chế độ ghi', sub: esc(mode.desc), end: `<span class="badge badge--neutral">${esc(mode.name)}</span>` })}
          <div class="row set-row"><span class="row__icon set-ic" style="background:var(--b5-50)">😊</span><span class="row__main"><span class="row__title">Theo dõi cảm xúc</span><span class="row__sub">Hỏi tâm trạng với khoản mua vì thích</span></span>${switchHTML('trackMood', s.trackMood, 'Theo dõi cảm xúc')}</div>
          ${row({ act: 'ask-planned', ic: '🤔', iconBg: 'b7-50', title: 'Hỏi “dự định hay ngẫu hứng”', sub: `Với khoản từ ${esc(moneyShort(s.askPlannedFrom ?? 200000))}` })}
          ${row({ act: 'impulse', ic: '🎯', iconBg: 'danger-50', title: 'Mức chi ngẫu hứng mong muốn', sub: `Không quá ${Math.round((s.impulseTarget ?? 0.1) * 100)}% chi tiêu` })}
        </div>
      </section>

      <section class="section">
        <h2 class="section-title">Nhắc nhở & báo cáo</h2>
        <div class="card card--flush set-group">
          ${row({ act: 'days-before', ic: icon('bell', 20), iconBg: 'b2-50', title: 'Báo trước hạn', sub: rem.daysBefore ? `${rem.daysBefore} ngày trước khi đến hạn` : 'Đúng ngày đến hạn' })}
          ${row({ act: 'reports', ic: '📊', iconBg: 'b3-50', title: 'Báo cáo định kỳ', sub: repOn.length ? `Mỗi ${repOn.join(', ').toLowerCase()}` : 'Đang tắt' })}
          ${row({ act: 'ics', ic: '📅', iconBg: 'b1-50', title: 'Thêm tất cả nhắc vào Lịch', sub: recs.length ? 'Điện thoại tự nhắc dù không mở app' : 'Chưa có khoản định kỳ nào', chevron: false })}
          ${row({ act: 'backup-every', ic: '💾', iconBg: 'b4-50', title: 'Nhắc sao lưu', sub: rem.backupEveryDays ? `Mỗi ${rem.backupEveryDays} ngày` : 'Không nhắc' })}
        </div>
      </section>

      <section class="section">
        <h2 class="section-title">Giao diện</h2>
        <div class="card set-theme">
          <span class="row__title">Chế độ tối</span>
          <div class="segmented" role="group" aria-label="Chế độ tối">${THEMES.map((t) => `<button data-theme-v="${t.id}" aria-pressed="${theme === t.id}">${t.name}</button>`).join('')}</div>
        </div>
      </section>

      <section class="section">
        <h2 class="section-title">Bảo mật</h2>
        <div class="card card--flush set-group">
          ${row({ act: 'lock', ic: icon('face', 22), iconBg: 'primary-50', title: 'Khóa ứng dụng', sub: lockReady === false ? 'Mở app bằng Face ID, vân tay hoặc mã PIN' : lockLabel, end: lockReady === false ? '<span class="badge badge--neutral">Sắp có</span>' : '' })}
        </div>
      </section>

      <section class="section">
        <h2 class="section-title">Dữ liệu</h2>
        <div class="card card--flush set-group">
          ${demoOn ? row({ act: 'exit-demo', ic: '🧪', iconBg: 'accent-50', title: 'Thoát dữ liệu mẫu', sub: 'Quay lại dữ liệu thật của bạn', chevron: false }) : ''}
          ${row({ act: 'export', ic: icon('download', 20), iconBg: 'b2-50', title: 'Sao lưu', sub: lastBackup ? `Lần gần nhất ${lastBackup}` : 'Tải về file dữ liệu (.json)', chevron: false })}
          ${row({ act: 'import', ic: icon('upload', 20), iconBg: 'b7-50', title: 'Khôi phục', sub: 'Mở file sao lưu đã tải trước đó', chevron: false })}
          ${row({ act: 'go', extra: ' data-to="data"', ic: '📄', iconBg: 'b8-50', title: 'Nhập & xuất file', sub: 'Xuất Excel (CSV), nhập sao kê ngân hàng' })}
          ${stPct < 50 ? '' : row({ act: 'storage', ic: '🗄️', iconBg: stPct >= 70 ? 'warn-50' : 'surface-2', title: 'Bộ nhớ đã dùng', sub: `${(storage.bytes / 1024 / 1024).toFixed(storage.bytes > 1048576 ? 1 : 2).replace('.', ',')} MB / 5 MB${stPct >= 70 ? ' · nên sao lưu và dọn bớt' : ''}`, end: `<span class="badge ${stPct >= 70 ? 'badge--warn' : 'badge--neutral'}">${stPct}%</span>`, chevron: false })}
          ${row({ act: 'reset', ic: icon('trash', 20), iconBg: 'danger-50', title: '<span class="set-danger">Xoá toàn bộ dữ liệu</span>', chevron: false })}
        </div>
      </section>
      <input type="file" accept="application/json,.json" hidden data-file>

      <div class="set-about">
        <div class="set-about__logo">Jingle</div>
        <p>Nói là ghi, tiêu khéo mỗi ngày · Phiên bản ${VERSION}</p>
        <p>${icon('lock', 14)} Dữ liệu chỉ lưu trên máy của bạn · đã dùng ${String(stPct).replace('.', ',')}% bộ nhớ</p>
      </div>`;
  }

  // ------------------------------------------------ sheets nhỏ chọn 1
  function pickSheet({ title, intro = '', options, value, onPick }) {
    const sh = ui.sheet({
      title,
      content: `${intro ? `<p class="hint set-pick__intro">${esc(intro)}</p>` : ''}<div class="card card--flush set-pick">${options.map((o) => `
        <button class="row row--tap set-row" data-v="${esc(String(o.id))}" aria-pressed="${String(o.id) === String(value)}">
          <span class="row__main"><span class="row__title">${esc(o.name)}</span>${o.desc ? `<span class="row__sub set-pick__desc">${esc(o.desc)}</span>` : ''}</span>
          ${String(o.id) === String(value) ? `<span class="set-lock-on">${icon('check', 20)}</span>` : ''}</button>`).join('')}</div>`,
    });
    sh.body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-v]'); if (!b) return;
      const o = options.find((x) => String(x.id) === b.dataset.v); onPick(o.id); sh.close();
    });
  }
  const setRem = (patch) => store.saveSettings({ reminders: { daysBefore: 2, weeklyReviewDay: 0, backupEveryDays: 30, ...(store.settings().reminders || {}), ...patch } });

  function reportsSheet() {
    const sh = ui.sheet({ title: 'Báo cáo định kỳ', content: '<div class="set-rep"></div>' });
    const box = sh.body.querySelector('.set-rep');
    const drawR = () => {
      const r = store.settings().reports || {}; const reviews = r.reviews || [];
      box.innerHTML = `<div class="card card--flush set-group">${[['daily', '☀️', 'Mỗi ngày', 'Tối điểm lại hôm nay'], ['weekly', '📅', 'Mỗi tuần', 'Tổng kết sáng thứ Hai'], ['monthly', '🗓️', 'Mỗi tháng', 'Tổng kết + gợi ý khoản nên bớt']].map(([k, ic, t, sub]) => `
          <div class="row set-row"><span class="row__icon set-ic">${ic}</span><span class="row__main"><span class="row__title">${t}</span><span class="row__sub">${sub}</span></span>${switchHTML(k, r[k], t)}</div>`).join('')}</div>
        <p class="field-label set-rep__label">Tổng kết dài hạn</p>
        <div class="chips">${[3, 6, 9, 12].map((m) => `<button class="chip" data-review="${m}" aria-pressed="${reviews.includes(m)}">${m} tháng</button>`).join('')}</div>
        <p class="hint set-rep__label">Báo cáo hiện sẵn khi bạn mở app. Thông báo đẩy cần máy chủ, sẽ có ở bản sau.</p>`;
    };
    box.addEventListener('click', (e) => {
      const r = { ...store.settings().reports };
      const swi = e.target.closest('[data-switch]');
      if (swi) { r[swi.dataset.switch] = !r[swi.dataset.switch]; store.saveSettings({ reports: r }); drawR(); return; }
      const rv = e.target.closest('[data-review]');
      if (rv) { const m = Number(rv.dataset.review); const l = r.reviews || []; r.reviews = l.includes(m) ? l.filter((x) => x !== m) : [...l, m].sort((a, b) => a - b); store.saveSettings({ reports: r }); drawR(); }
    });
    drawR();
  }

  function exportIcs() {
    const recs = D.recurrings({ active: true });
    if (!recs.length) { ui.toast('Chưa có khoản định kỳ nào để nhắc', { action: 'Thêm', onAction: () => navigate('recurring?new=1') }); return; }
    try { download('jingle-nhac-han.ics', D.icsFor('all'), 'text/calendar;charset=utf-8'); ui.toast('Đã tải file lịch. Mở file để thêm vào Lịch điện thoại', { type: 'ok', duration: 4500 }); }
    catch (e) { console.error(e); ui.toast('Chưa tạo được file lịch', { type: 'err' }); }
  }

  function categoriesSheet(kind = 'chi') {
    const sh = ui.sheet({ title: 'Hạng mục', content: '<div class="set-cats"></div>' });
    const box = sh.body.querySelector('.set-cats');
    let k = kind;
    const drawCats = () => {
      const list = store.categories(k);
      box.innerHTML = `<div class="segmented set-cats__seg"><button data-k="chi" aria-pressed="${k === 'chi'}">Chi</button><button data-k="thu" aria-pressed="${k === 'thu'}">Thu</button></div>
        <ul class="list set-cats__list">${list.map((c) => {
          const b = k === 'chi' ? store.bucketOf(c.id) : null;
          return `<li><button class="row row--tap" data-cat="${esc(c.id)}"><span class="row__icon">${esc(c.icon)}</span>
            <span class="row__main"><span class="row__title">${esc(c.name)}</span><span class="row__sub">${b ? `Hũ ${esc(b.name)} · ` : (k === 'chi' ? 'Chưa thuộc hũ nào · ' : '')}${esc((c.keywords || []).slice(0, 4).join(', ') || 'chưa có từ khóa')}</span></span>
            <span class="set-chev">${icon('chevron', 18)}</span></button></li>`;
        }).join('')}</ul>
        <button class="btn btn--soft btn--block" data-new>${icon('plus', 18)} Thêm hạng mục ${k === 'chi' ? 'chi' : 'thu'}</button>`;
    };
    box.addEventListener('click', (e) => {
      const seg = e.target.closest('[data-k]'); if (seg) { k = seg.dataset.k; drawCats(); return; }
      const c = e.target.closest('[data-cat]'); if (c) { sh.close(); setTimeout(() => categoryEditSheet(store.category(c.dataset.cat), k), 200); return; }
      if (e.target.closest('[data-new]')) { sh.close(); setTimeout(() => categoryEditSheet(null, k), 200); }
    });
    drawCats();
  }

  function categoryEditSheet(cat, kind) {
    const isNew = !cat;
    const c = cat ? { ...cat } : { id: null, name: '', icon: '🏷️', kind, keywords: [] };
    const CAT_EMOJI = [...new Set(['🏷️', '🐶', '🎮', '☕', '🧘', '💇', '🎨', '⚽', '🍼', '🚌', ...EMOJIS])].slice(0, 30);
    const sh = ui.sheet({
      title: isNew ? 'Hạng mục mới' : 'Sửa hạng mục',
      content: `<div class="field"><label for="cat-name">Tên hạng mục</label><input id="cat-name" class="input" maxlength="30" placeholder="VD: Thú cưng" value="${esc(c.name)}"></div>
        <div class="field-label">Biểu tượng</div><div class="set-emoji-row set-emoji-row--wrap">${CAT_EMOJI.map((e) => `<button data-e="${e}" aria-pressed="${e === c.icon}">${e}</button>`).join('')}</div>
        <div class="field"><span class="field-label">Loại</span><div class="segmented" data-kind><button data-v="chi" aria-pressed="${c.kind === 'chi'}">Khoản chi</button><button data-v="thu" aria-pressed="${c.kind === 'thu'}">Khoản thu</button></div></div>
        <div class="field"><label for="cat-kw">Từ khóa nhận diện</label><textarea id="cat-kw" class="textarea" placeholder="VD: thức ăn chó, pate, thú y">${esc((c.keywords || []).join(', '))}</textarea>
          <p class="hint">Cách nhau bằng dấu phẩy. Khi bạn nói có từ này, Jingle tự xếp vào hạng mục.</p></div>
        ${isNew ? '<p class="hint set-cat-note">💡 Hạng mục chi mới cần được gán vào một hũ trong <b>Công thức</b> để tính hạn mức.</p>' : ''}
        <div class="sheet__actions"><button class="btn btn--primary btn--block" data-save>Lưu</button></div>`,
    });
    const b = sh.body;
    b.addEventListener('click', (e) => {
      const em = e.target.closest('[data-e]'); if (em) { c.icon = em.dataset.e; b.querySelectorAll('[data-e]').forEach((x) => x.setAttribute('aria-pressed', String(x === em))); return; }
      const kv = e.target.closest('[data-kind] [data-v]'); if (kv) { c.kind = kv.dataset.v; b.querySelectorAll('[data-kind] [data-v]').forEach((x) => x.setAttribute('aria-pressed', String(x === kv))); }
    });
    b.querySelector('[data-save]').onclick = () => {
      const name = b.querySelector('#cat-name').value.trim();
      if (!name) { ui.toast('Nhập tên hạng mục nhé', { type: 'err' }); return; }
      const keywords = [...new Set(b.querySelector('#cat-kw').value.split(/[,;\n]/).map((x) => x.trim().toLowerCase()).filter(Boolean))].slice(0, 40);
      let id = c.id;
      if (!id) { const base = slug(name) || 'hang-muc'; id = base; let n = 2; while (store.category(id)) id = `${base}-${n++}`; }
      store.saveCategory({ ...c, id, name, keywords });
      ui.toast(isNew ? 'Đã thêm hạng mục' : 'Đã lưu hạng mục', { type: 'ok' });
      sh.close();
      if (isNew && c.kind === 'chi') {
        ui.toast('Nhớ gán hạng mục mới vào một hũ nhé', { action: 'Mở công thức', onAction: () => openFormulaForEdit(), duration: 5000 });
      }
    };
  }

  function openFormulaForEdit() {
    const f = store.activeFormula();
    navigate(f.builtin ? `formulas?copy=${encodeURIComponent(f.id)}` : `formulas?id=${encodeURIComponent(f.id)}`);
  }

  async function lockSheet() {
    const lock = await loadLock();
    if (!lock) { ui.toast('Khóa bằng Face ID / mã PIN sắp có, bạn chờ chút nhé'); lockReady = false; draw(); return; }
    let passkeyOK = false;
    try { passkeyOK = !!(await lock.isPasskeySupported?.()); } catch { passkeyOK = false; }
    const type = store.settings().lock?.type || 'none';
    const opt = (k, ic, t, sub, disabled = false) => `<button class="row row--tap set-lock-opt" data-lock="${k}" aria-pressed="${type === k}" ${disabled ? 'disabled' : ''}>
      <span class="row__icon">${ic}</span><span class="row__main"><span class="row__title">${t}</span><span class="row__sub">${sub}</span></span>
      ${type === k ? `<span class="set-lock-on">${icon('check', 20)}</span>` : ''}</button>`;
    const sh = ui.sheet({
      title: 'Khóa ứng dụng',
      content: `<p class="hint">Mỗi lần mở Jingle sẽ cần xác thực, để người khác không xem được chi tiêu của bạn.</p>
        <div class="card card--flush set-lock-list">
          ${opt('passkey', icon('face', 22), 'Face ID / vân tay', passkeyOK ? 'Nhanh nhất, dùng khóa của điện thoại' : 'Máy hoặc trình duyệt này chưa hỗ trợ', !passkeyOK)}
          ${opt('pin', icon('lock', 22), 'Mã PIN', 'Dãy số chỉ bạn biết')}
          ${opt('none', '🔓', 'Không khóa', 'Mở app là vào ngay')}
        </div>`,
    });
    sh.body.addEventListener('click', async (e) => {
      const t = e.target.closest('[data-lock]'); if (!t || t.disabled) return;
      const k = t.dataset.lock; if (k === type) { sh.close(); return; }
      sh.close();
      try {
        if (k === 'passkey') await lock.setupPasskey(ctx);
        else if (k === 'pin') await lock.setupPin(ctx);
        else await lock.disable(ctx);
      } catch (err) { console.error(err); ui.toast('Chưa cài được khóa, bạn thử lại nhé', { type: 'err' }); }
      draw();
    });
  }

  function exportData() {
    try {
      const blob = new Blob([store.exportJSON()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `jingle-${store.todayStr()}.json`;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      try { store.saveMeta?.({ lastBackupAt: new Date().toISOString() }); } catch { /* bỏ qua */ }
      ui.toast('Đã tải file sao lưu', { type: 'ok' });
    } catch (e) { console.error(e); ui.toast('Chưa sao lưu được', { type: 'err' }); }
  }

  /**
   * NT-08 (H4): khôi phục an toàn — kiểm thử file trước (dryRun), hiện sheet xem trước, xác nhận mới thay,
   * toast có "Hoàn tác" (store.undoRestore). File hỏng thì báo lỗi tiếng Việt, dữ liệu hiện tại giữ nguyên.
   */
  async function importData(file) {
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { ui.toast('File quá lớn (trên 20MB), không phải file sao lưu của Jingle', { type: 'err' }); return; }
    let text;
    try { text = await file.text(); } catch (e) { console.warn(e); ui.toast('Không đọc được file này', { type: 'err' }); return; }
    const errMsg = (e) => (e && (e.name === 'ImportError' || (store.ImportError && e instanceof store.ImportError)) && e.message ? e.message : 'File sao lưu không hợp lệ. Dữ liệu hiện tại được giữ nguyên.');
    let info = null;
    try { info = store.importJSON(text, { dryRun: true }); } catch (e) { ui.toast(errMsg(e), { type: 'err', duration: 6000 }); return; }
    const c = info?.counts || null;
    const curN = store.transactions({ includeTransfers: true }).length;
    const summary = c ? `File có ${c.transactions} khoản, ${c.accounts} ví, ${c.goals} mục tiêu, ${c.recurrings} khoản định kỳ.` : `File "${file.name}".`;
    const sh = ui.sheet({
      title: 'Khôi phục từ file sao lưu',
      content: `<div class="set-restore">
        <p class="set-restore__file">${icon('upload', 18)} <b>${esc(file.name)}</b></p>
        <p>${esc(summary)}</p>
        ${info?.warnings?.length ? `<ul class="set-restore__warn">${info.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
        <p class="set-restore__q">Thay toàn bộ dữ liệu hiện tại (${curN} khoản) bằng file này?</p>
        <p class="hint">Jingle cất bản hiện tại để bạn bấm <b>Hoàn tác</b> ngay sau khi khôi phục.</p>
        <div class="sheet__actions"><button class="btn btn--danger btn--block" data-restore-ok>Thay toàn bộ dữ liệu</button>
          <button class="btn btn--ghost btn--block" data-restore-no>Thôi</button></div></div>`,
    });
    sh.body.querySelector('[data-restore-no]').addEventListener('click', () => sh.close());
    sh.body.querySelector('[data-restore-ok]').addEventListener('click', () => {
      let res;
      try { res = store.importJSON(text); } catch (e) { console.warn(e); sh.close(); ui.toast(errMsg(e), { type: 'err', duration: 6000 }); return; }
      sh.close();
      const canUndo = typeof store.undoRestore === 'function' && (typeof store.hasRestoreBackup !== 'function' || store.hasRestoreBackup());
      const n = res?.counts?.transactions;
      navigate(store.settings().onboarded ? 'home' : 'onboarding');
      setTimeout(() => ui.toast(n != null ? `Đã khôi phục ${n} khoản` : 'Đã khôi phục dữ liệu', {
        type: 'ok', duration: 8000,
        ...(canUndo ? { action: 'Hoàn tác', onAction: () => {
          if (store.undoRestore()) {
            const to = store.settings().onboarded ? 'home' : 'onboarding';
            if (location.hash === `#/${to}`) window.dispatchEvent(new HashChangeEvent('hashchange')); else navigate(to);
            ui.toast('Đã trả lại dữ liệu trước khi khôi phục', { type: 'ok' });
          }
          else ui.toast('Không còn bản cũ để hoàn tác', { type: 'err' });
        } } : {}),
      }), 120);
    });
  }

  async function resetData() {
    const ok1 = await ui.confirm({ title: 'Xoá toàn bộ dữ liệu?', message: 'Mọi khoản thu chi, công thức và cài đặt sẽ bị xoá khỏi máy này. Bạn nên sao lưu trước.', okText: 'Tiếp tục', danger: true });
    if (!ok1) return;
    const ok2 = await ui.confirm({ title: 'Lần cuối nhé', message: 'Không thể hoàn tác. Xoá hẳn toàn bộ dữ liệu?', okText: 'Xoá hẳn', cancelText: 'Giữ lại', danger: true });
    if (!ok2) return;
    store.resetAll();
    ui.toast('Đã xoá toàn bộ dữ liệu');
    navigate('onboarding');
  }

  // ------------------------------------------------ sự kiện
  root.addEventListener('click', (e) => {
    const swi = e.target.closest('[data-switch]');
    if (swi) { const k = swi.dataset.switch; store.saveSettings({ [k]: !store.settings()[k] }); return; }
    const th = e.target.closest('[data-theme-v]');
    if (th) { store.saveSettings({ theme: th.dataset.themeV }); return; }
    const t = e.target.closest('[data-act]'); if (!t) return;
    const s = store.settings();
    switch (t.dataset.act) {
      case 'go': navigate(t.dataset.to); break;
      case 'formulas': navigate('formulas'); break;
      case 'categories': categoriesSheet(); break;
      case 'capture-mode': pickSheet({ title: 'Chế độ ghi', options: CAPTURE_MODES.map((m) => ({ id: m.id, name: m.name, desc: m.desc })), value: s.captureMode || 'can-bang', onPick: (v) => store.saveSettings({ captureMode: v }) }); break;
      case 'ask-planned': pickSheet({ title: 'Hỏi “dự định hay ngẫu hứng”', intro: 'Với khoản mua vì thích từ mức này trở lên, Jingle hỏi 1 câu 1 chạm.', options: [100000, 200000, 500000, 1000000].map((v) => ({ id: v, name: `Từ ${moneyShort(v)}` })).concat([{ id: 0, name: 'Không hỏi' }]), value: s.askPlannedFrom ?? 200000, onPick: (v) => store.saveSettings({ askPlannedFrom: v || 1e15 }) }); break;
      case 'impulse': pickSheet({ title: 'Mức chi ngẫu hứng mong muốn', intro: 'Báo cáo nhắc khi khoản ngẫu hứng vượt mức này.', options: [5, 10, 15, 20].map((v) => ({ id: v / 100, name: `${v}% chi tiêu` })), value: s.impulseTarget ?? 0.1, onPick: (v) => store.saveSettings({ impulseTarget: v }) }); break;
      case 'days-before': pickSheet({ title: 'Báo trước hạn', options: [0, 1, 2, 3, 5, 7].map((v) => ({ id: v, name: v ? `${v} ngày trước` : 'Đúng ngày đến hạn' })), value: s.reminders?.daysBefore ?? 2, onPick: (v) => setRem({ daysBefore: v }) }); break;
      case 'backup-every': pickSheet({ title: 'Nhắc sao lưu', intro: 'Dữ liệu chỉ nằm trên máy này. Sao lưu định kỳ để không mất khi đổi máy.', options: [7, 14, 30, 60].map((v) => ({ id: v, name: `Mỗi ${v} ngày` })).concat([{ id: 0, name: 'Không nhắc' }]), value: s.reminders?.backupEveryDays ?? 30, onPick: (v) => setRem({ backupEveryDays: v }) }); break;
      case 'reports': reportsSheet(); break;
      case 'ics': exportIcs(); break;
      case 'storage': break;
      case 'exit-demo': try { store.exitDemo(); ui.toast('Đã thoát dữ liệu mẫu'); navigate(store.settings().onboarded ? 'home' : 'onboarding'); } catch (err) { console.warn(err); } break;
      case 'lock': lockSheet(); break;
      case 'export': exportData(); break;
      case 'import': root.querySelector('[data-file]').click(); break;
      case 'reset': resetData(); break;
      default:
    }
  });
  root.addEventListener('change', (e) => {
    if (e.target.matches('[data-file]')) { const f = e.target.files?.[0]; e.target.value = ''; importData(f); }
  });

  draw();
  loadLock().then((m) => { lockReady = !!m; draw(); });
  // NT-10: toast "bộ nhớ đầy" mở #/settings?backup=1 → đưa tới nhóm Dữ liệu và mời sao lưu ngay
  if (params.backup === '1') setTimeout(() => {
    root.querySelector('[data-act="export"]')?.scrollIntoView({ block: 'center' });
    const sh = ui.sheet({ title: 'Sao lưu ngay', content: `<p>Bộ nhớ trên máy sắp đầy hoặc vừa lưu không được. Tải file sao lưu để không mất dữ liệu, rồi dọn bớt ảnh hóa đơn hoặc khoản cũ.</p>
      <div class="sheet__actions"><button class="btn btn--primary btn--block" data-bk>Tải file sao lưu</button></div>` });
    sh.body.querySelector('[data-bk]').addEventListener('click', () => { sh.close(); exportData(); });
  }, 80);
  // Sheet "dữ liệu hỏng" (D) mở #/settings?restore=1 → khôi phục từ file sao lưu (có xem trước + Hoàn tác).
  // Hộp chọn file cần một lần chạm của người dùng nên mở qua sheet có nút.
  if (params.restore === '1') setTimeout(() => {
    root.querySelector('[data-act="import"]')?.scrollIntoView({ block: 'center' });
    const sh = ui.sheet({ title: 'Khôi phục từ file sao lưu', content: `<p>Chọn file sao lưu Jingle (.json) đã tải trước đó. Jingle cho xem trước số khoản, và bạn bấm <b>Hoàn tác</b> được ngay sau khi khôi phục.</p>
      <div class="sheet__actions"><button class="btn btn--primary btn--block" data-pick>Chọn file sao lưu</button></div>` });
    sh.body.querySelector('[data-pick]').addEventListener('click', () => { sh.close(); root.querySelector('[data-file]')?.click(); });
  }, 80);
  return store.subscribe(() => draw());
}
