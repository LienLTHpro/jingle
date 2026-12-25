// Luồng ghi nhận: nói / gõ / dán / ảnh → thẻ xác nhận → lưu. Cũng dùng để SỬA giao dịch có sẵn.
import { money, moneyShort, dateLabel, dateVN, escapeHTML } from '../format.js';
import * as voice from '../voice.js';

const pad = (n) => String(n).padStart(2, '0');
const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const nowHM = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return today(d); };
const nf = new Intl.NumberFormat('vi-VN');
const digits = (s) => String(s || '').replace(/\D/g, '');
const ASK_ORDER = ['amount', 'type', 'category'];
const EXAMPLES = ['Nộp BHYT cho con 700k', 'Ăn phở 45k', 'Đổ xăng 80 nghìn', 'Nhận lương 15 triệu', 'Đi chợ 230k sáng nay'];

// ---------- Tải module của team khác (có thể chưa có) ----------
let parserP = null;
function loadParser() {
  if (!parserP) parserP = import('../parser.js').catch((e) => { console.warn('parser.js chưa sẵn sàng, dùng bộ hiểu dự phòng', e); parserP = null; return null; });
  return parserP;
}
async function loadOCR() { return import('../ocr.js'); }

// ---------- Bộ hiểu dự phòng (chỉ để thử giao diện khi chưa có parser.js) ----------
const strip = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
function fallbackAmount(text) {
  const t = strip(text);
  const m = t.match(/(\d+(?:[.,]\d+)*)\s*(k|nghin|ngan|tr|trieu|cu|ty)?\s*(\d+)?/);
  if (!m) return null;
  let raw = m[1];
  const unit = m[2];
  if (!unit && /^\d{1,3}([.,]\d{3})+$/.test(raw)) return Number(raw.replace(/[.,]/g, ''));
  let n = Number(raw.replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  if (unit === 'k' || unit === 'nghin' || unit === 'ngan') n *= 1e3;
  else if (unit === 'tr' || unit === 'trieu' || unit === 'cu') { n *= 1e6; if (m[3]) n += Number('0.' + m[3]) * 1e6; }
  else if (unit === 'ty') n *= 1e9;
  else if (n < 1000) return null;
  return Math.round(n);
}
function fallbackParse(text, { categories }) {
  const t = strip(text);
  const amount = fallbackAmount(text);
  let type = null;
  if (/\b(luong|nhan|thu nhap|duoc cho|duoc tang|thuong|hoan tien)\b/.test(t)) type = 'thu';
  else if (/\b(mua|tra|nop|an|chi|dong|do xang|di cho|het)\b/.test(t)) type = 'chi';
  let categoryId = null, best = 0;
  for (const c of categories) {
    if (type && c.kind !== type) continue;
    for (const k of c.keywords || []) {
      const kk = strip(k);
      if (kk && t.includes(kk) && kk.length > best) { best = kk.length; categoryId = c.id; }
    }
  }
  if (!type && categoryId) type = categories.find((c) => c.id === categoryId)?.kind || null;
  const note = text.replace(/\d+(?:[.,]\d+)*\s*(k|nghìn|ngàn|tr|triệu|củ)?/gi, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  const missing = [];
  if (!amount) missing.push('amount');
  if (!type) missing.push('type');
  if (!categoryId) missing.push('category');
  return { type, amount, date: today(), time: null, categoryId, note: note ? note[0].toUpperCase() + note.slice(1) : '', purpose: null, missing, confidence: 0.3 };
}

async function understand(text, store) {
  const categories = store.categories();
  const mod = await loadParser();
  if (mod?.parseEntry) {
    try { return mod.parseEntry(text, { now: new Date(), categories }); } catch (e) { console.error('parseEntry lỗi', e); }
  }
  return fallbackParse(text, { categories });
}

// ---------- Khung sheet dùng chung ----------
function openShell(ctx, { onClose } = {}) {
  const box = document.createElement('div');
  box.className = 'cap';
  const s = ctx.ui.sheet({ content: box, onClose });
  s.el.classList.add('cap-sheet');
  return { ...s, box };
}

function headHTML(title, ctx) {
  return `<div class="cap-head"><h2 class="cap-head__title">${escapeHTML(title)}</h2>
    <button class="cap-close" data-close aria-label="Đóng">${ctx.ui.icon('close', 20)}</button></div>`;
}

function altRowHTML(ctx, except) {
  const items = [
    ['voice', 'mic', 'Nói'], ['text', 'keyboard', 'Gõ'], ['paste', 'paste', 'Dán'], ['photo', 'image', 'Ảnh'], ['camera', 'camera', 'Chụp'],
  ].filter(([m]) => m !== except && !(m === 'voice' && !voice.isSupported()));
  return `<div class="cap-alt" role="group" aria-label="Cách nhập khác">${items.map(([m, ic, label]) =>
    `<button class="cap-alt__btn" data-mode="${m}"><span class="cap-alt__ic">${ctx.ui.icon(ic, 20)}</span><span>${label}</span></button>`).join('')}</div>`;
}

// ======================================================================
//  openCapture
// ======================================================================
export function openCapture(ctx, mode = 'voice') {
  const { store, ui } = ctx;
  let closed = false;
  let rec = null;
  let photoURL = null;
  loadParser(); // tải sẵn

  const shell = openShell(ctx, {
    onClose: () => {
      closed = true;
      try { rec?.abort ? rec.abort() : rec?.stop(); } catch { /* bỏ qua */ }
      setTimeout(() => { if (photoURL) URL.revokeObjectURL(photoURL); }, 500);
    },
  });
  const { box } = shell;

  function wire() {
    box.querySelector('[data-close]')?.addEventListener('click', shell.close);
    box.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => go(b.dataset.mode)));
  }
  function go(m) {
    try { rec?.abort ? rec.abort() : rec?.stop(); } catch { /* bỏ qua */ }
    rec = null;
    if (m === 'voice') return showListen();
    if (m === 'text' || m === 'paste') return showText(m);
    if (m === 'photo' || m === 'camera') return showPhoto(m);
    showListen();
  }

  // ---------------- Nghe ----------------
  function showListen(autoStart = true) {
    if (!voice.isSupported()) {
      showText('text', { note: 'Máy này chưa nghe trực tiếp được — bấm 🎤 trên bàn phím để đọc nhé.' });
      return;
    }
    const ex = EXAMPLES[Math.floor(Math.random() * EXAMPLES.length)];
    box.innerHTML = `${headHTML('Ghi bằng giọng nói', ctx)}
      <div class="cap-listen" data-state="idle">
        <button class="cap-mic" data-mic aria-label="Bắt đầu nghe">
          <span class="cap-mic__wave"></span><span class="cap-mic__wave cap-mic__wave--2"></span><span class="cap-mic__wave cap-mic__wave--3"></span>
          <span class="cap-mic__core">${ui.icon('mic', 40)}</span>
        </button>
        <p class="cap-listen__status" data-status aria-live="polite">Chạm mic để bắt đầu nói</p>
        <p class="cap-listen__live" data-live></p>
        <p class="cap-listen__ex" data-ex>VD: “${escapeHTML(ex)}”</p>
      </div>
      ${altRowHTML(ctx, 'voice')}`;
    wire();
    const wrap = box.querySelector('.cap-listen');
    const micBtn = box.querySelector('[data-mic]');
    const status = box.querySelector('[data-status]');
    const live = box.querySelector('[data-live]');
    const exEl = box.querySelector('[data-ex]');
    let heard = '';

    const setState = (st, msg) => {
      wrap.dataset.state = st;
      if (msg != null) status.textContent = msg;
      micBtn.setAttribute('aria-label', st === 'listening' ? 'Dừng nghe' : 'Bắt đầu nghe');
    };

    let quiet = false;
    function start(byUser) {
      heard = '';
      quiet = false;
      live.textContent = '';
      exEl.hidden = false;
      setState('listening', 'Mình đang nghe…');
      ui.vibrate(8);
      rec = voice.listen({
        onPartial: (t) => { if (closed) return; heard = t; live.textContent = t; exEl.hidden = !!t; },
        onFinal: (t) => { if (!closed) heard = t || heard; },
        onError: (code, msg) => {
          if (closed) return;
          if (code === 'network' || code === 'language-not-supported' || code === 'unsupported' || code === 'audio-capture') {
            ui.toast(msg, { type: 'err', duration: 4200 });
            rec = null;
            showText('text', { note: 'Mẹo: bấm 🎤 trên bàn phím để đọc thay vì gõ.' });
            return;
          }
          // Lần tự mở đầu tiên có thể bị chặn vì chưa có thao tác chạm — mời người dùng chạm mic
          if (!byUser && (code === 'not-allowed' || code === 'start-failed')) { quiet = true; setState('idle', 'Chạm mic để bắt đầu nói'); return; }
          setState('error', msg);
          if (code === 'not-allowed' || code === 'service-not-allowed') wrap.dataset.perm = 'denied';
        },
        onEnd: (t) => {
          if (closed) return;
          rec = null;
          const text = (t || heard).trim();
          if (quiet || wrap.dataset.state === 'error' || !wrap.isConnected) return;
          if (!text) { setState('idle', 'Mình chưa nghe rõ, bạn chạm mic và nói lại nhé'); return; }
          setState('thinking', 'Để mình hiểu nhé…');
          process(text, 'voice');
        },
      });
    }
    micBtn.addEventListener('click', () => {
      if (wrap.dataset.state === 'listening') { rec?.stop(); setState('thinking', 'Để mình hiểu nhé…'); }
      else if (wrap.dataset.state !== 'thinking') start(true);
    });
    if (autoStart) start(false);
  }

  // ---------------- Gõ / Dán ----------------
  function showText(m = 'text', { note, value = '', photo = null } = {}) {
    const isPaste = m === 'paste';
    box.innerHTML = `${headHTML(isPaste ? 'Dán nội dung' : photo ? 'Gõ giúp mình nhé' : 'Gõ khoản chi, thu', ctx)}
      ${photo ? `<div class="cap-photo cap-photo--sm"><img src="${photo}" alt="Ảnh bạn vừa chọn"></div>` : ''}
      <div class="cap-text">
        <textarea class="textarea cap-text__area" data-ta rows="3" enterkeyhint="done"
          placeholder="${isPaste ? 'Dán nội dung tin nhắn, thông báo chuyển khoản… vào đây' : 'VD: Nộp BHYT cho con 700k'}"
          aria-label="Nội dung khoản chi hoặc thu">${escapeHTML(value)}</textarea>
        <p class="hint cap-text__hint">${escapeHTML(note || (isPaste ? 'Giữ ngón tay trong ô → Dán. Mình sẽ tự tìm số tiền và nội dung.' : 'Mẹo: bấm 🎤 trên bàn phím để đọc thay vì gõ.'))}</p>
        <button class="btn btn--primary btn--block cap-go" data-go>${ui.icon('spark', 20)}<span>Hiểu giúp mình</span></button>
      </div>
      ${altRowHTML(ctx, m)}`;
    wire();
    const ta = box.querySelector('[data-ta]');
    const goBtn = box.querySelector('[data-go]');
    const sync = () => { goBtn.disabled = !ta.value.trim(); };
    sync();
    ta.addEventListener('input', sync);
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (ta.value.trim()) goBtn.click(); }
    });
    goBtn.addEventListener('click', () => {
      const text = ta.value.trim(); if (!text) return;
      goBtn.disabled = true;
      process(text, photo ? 'photo' : isPaste ? 'paste' : 'text');
    });
    setTimeout(() => { try { ta.focus({ preventScroll: true }); } catch { /* bỏ qua */ } }, 260);
    if (isPaste && !value && navigator.clipboard?.readText) {
      navigator.clipboard.readText().then((t) => {
        if (closed || !ta.isConnected || !t || ta.value) return;
        ta.value = t.trim(); sync();
      }).catch(() => { /* không có quyền đọc clipboard — người dùng tự dán */ });
    }
  }

  // ---------------- Ảnh / Chụp ----------------
  function showPhoto(m) {
    const cam = m === 'camera';
    box.innerHTML = `${headHTML(cam ? 'Chụp hoá đơn, màn hình' : 'Chọn ảnh hoá đơn', ctx)}
      <label class="cap-drop" data-drop>
        <input type="file" accept="image/*" ${cam ? 'capture="environment"' : ''} class="sr-only" data-file>
        <span class="cap-drop__ic">${ui.icon(cam ? 'camera' : 'image', 34)}</span>
        <span class="cap-drop__title">${cam ? 'Mở máy ảnh' : 'Chọn ảnh từ thư viện'}</span>
        <span class="hint">Ảnh chụp màn hình chuyển khoản, hoá đơn, biên lai… Ảnh chỉ đọc trên máy bạn.</span>
      </label>
      <div class="cap-ocr" data-ocr hidden>
        <div class="cap-photo"><img data-img alt="Ảnh bạn vừa chọn"><div class="cap-photo__scan"></div></div>
        <p class="cap-ocr__status" data-ostatus aria-live="polite">Đang đọc chữ trong ảnh…</p>
        <div class="progress cap-ocr__bar"><span data-obar style="width:4%"></span></div>
      </div>
      ${altRowHTML(ctx, m)}`;
    wire();
    const input = box.querySelector('[data-file]');
    input.addEventListener('change', () => { const f = input.files?.[0]; if (f) readPhoto(f); });
    // Thử mở luôn bộ chọn ảnh (có trình duyệt chặn nếu không phải do chạm — khi đó người dùng chạm vào ô)
    setTimeout(() => { try { if (!closed && input.isConnected) input.click(); } catch { /* bỏ qua */ } }, 120);
  }

  async function readPhoto(file) {
    if (photoURL) URL.revokeObjectURL(photoURL);
    photoURL = URL.createObjectURL(file);
    const drop = box.querySelector('[data-drop]');
    const ocrBox = box.querySelector('[data-ocr]');
    if (drop) drop.hidden = true;
    if (ocrBox) ocrBox.hidden = false;
    box.querySelector('[data-img]')?.setAttribute('src', photoURL);
    const bar = box.querySelector('[data-obar]');
    const st = box.querySelector('[data-ostatus]');
    const fail = () => {
      if (closed) return;
      ui.toast('Chưa đọc được ảnh, bạn gõ giúp mình nhé', { type: 'err' });
      showText('text', { photo: photoURL, note: 'Nhìn ảnh và gõ ngắn gọn: nội dung + số tiền. VD: Nộp BHYT 700k' });
    };
    try {
      const ocr = await loadOCR();
      const text = await ocr.recognize(file, {
        onProgress: (p) => {
          if (!bar || closed) return;
          const v = Math.max(4, Math.min(100, Math.round((p > 1 ? p / 100 : p) * 100)));
          bar.style.width = v + '%';
          if (st) st.textContent = v < 100 ? `Đang đọc chữ trong ảnh… ${v}%` : 'Đọc xong, để mình hiểu nhé…';
        },
      });
      if (closed) return;
      const clean = String(text || '').replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '\n').trim();
      if (!clean) return fail();
      if (bar) bar.style.width = '100%';
      process(clean, 'photo');
    } catch (e) { console.warn('OCR lỗi', e); fail(); }
  }

  // ---------------- Hiểu câu → thẻ xác nhận ----------------
  async function process(text, input) {
    const r = await understand(text, store);
    if (closed) return;
    const s = store.settings();
    const draft = {
      type: r.type || null,
      amount: r.amount || null,
      categoryId: r.categoryId || null,
      note: r.note || (input === 'photo' ? '' : text.slice(0, 80)),
      purpose: r.purpose || null,
      date: r.date || today(),
      time: r.time || nowHM(),
      sourceId: s.defaultSourceId || s.sources?.[0]?.id || null,
    };
    const missing = new Set(r.missing || []);
    if (!draft.amount) missing.add('amount');
    if (!draft.type) missing.add('type');
    if (!draft.categoryId && r.missing?.includes('category')) missing.add('category');
    renderConfirm(ctx, box, {
      draft, raw: text, input, photo: input === 'photo' ? photoURL : null,
      missing: ASK_ORDER.filter((k) => missing.has(k)),
      onClose: shell.close,
      onSaved: (again) => { if (again) go(voice.isSupported() ? 'voice' : 'text'); else shell.close(); },
    });
  }

  go(mode);
  return { close: shell.close };
}

// ======================================================================
//  openEditor — sửa giao dịch có sẵn
// ======================================================================
export function openEditor(ctx, tx) {
  if (!tx) return null;
  const shell = openShell(ctx);
  renderConfirm(ctx, shell.box, {
    draft: {
      type: tx.type, amount: tx.amount, categoryId: tx.categoryId, note: tx.note || '', purpose: tx.purpose || null,
      date: tx.date, time: tx.time || '', sourceId: tx.sourceId || null,
    },
    raw: tx.raw || '', input: tx.input, editTx: tx, missing: [],
    onClose: shell.close, onSaved: () => shell.close(),
  });
  return { close: shell.close };
}

// ======================================================================
//  Thẻ xác nhận
// ======================================================================
function renderConfirm(ctx, box, { draft, raw, input, photo, missing, editTx, onClose, onSaved }) {
  const { store, ui } = ctx;
  const settings = store.settings();
  const sources = settings.sources || [];
  const guessed = draft.categoryId;
  const asks = [...missing];
  const answered = new Set();
  let catsOpen = asks.includes('category');

  box.innerHTML = `
    <div class="cap-head"><h2 class="cap-head__title" data-title></h2>
      <button class="cap-close" data-close aria-label="Đóng">${ui.icon('close', 20)}</button></div>
    <div class="cap-confirm">
      <div class="cap-ask" data-ask hidden></div>

      <div class="segmented cap-type" role="group" aria-label="Chi hay thu">
        <button type="button" data-type="chi">Khoản chi</button>
        <button type="button" data-type="thu">Khoản thu</button>
      </div>

      <div class="cap-amt" data-amtwrap>
        <span class="cap-amt__sign" data-sign></span>
        <input class="cap-amt__input money" data-amt inputmode="numeric" autocomplete="off" enterkeyhint="done"
          placeholder="0" aria-label="Số tiền (đồng)">
        <span class="cap-amt__unit">đ</span>
        <span class="cap-amt__sizer" data-sizer aria-hidden="true"></span>
      </div>
      <div class="chips cap-amt__chips" data-amtchips hidden></div>

      <div class="cap-limit" data-limit hidden></div>

      <div class="cap-block">
        <div class="cap-label">Hạng mục</div>
        <div class="cap-cats" data-cats role="radiogroup" aria-label="Hạng mục"></div>
      </div>

      <div class="cap-block">
        <label class="cap-label" for="cap-note">Ghi chú</label>
        <input id="cap-note" class="input cap-note" data-note maxlength="120" placeholder="VD: Nộp BHYT cho con" autocomplete="off" enterkeyhint="done">
      </div>

      <div class="cap-block">
        <div class="cap-label">Thời gian</div>
        <div class="chips cap-when" data-when></div>
      </div>

      ${sources.length ? `<div class="cap-block"><div class="cap-label">Nguồn tiền</div><div class="chips chips--scroll cap-src" data-src></div></div>` : ''}

      ${photo ? `<div class="cap-photo cap-photo--thumb"><img src="${photo}" alt="Ảnh đính kèm"></div>` : ''}
      ${raw ? `<p class="cap-raw">${input === 'photo' ? 'Chữ trong ảnh' : input === 'voice' ? 'Bạn nói' : 'Bạn nhập'}: “${escapeHTML(raw.length > 160 ? raw.slice(0, 160) + '…' : raw)}”</p>` : ''}

      <div class="cap-actions">
        ${editTx
          ? `<button class="btn btn--primary btn--block cap-save" data-save>${ui.icon('check', 20)}<span>Lưu thay đổi</span></button>
             <button class="btn btn--danger btn--block" data-del>${ui.icon('trash', 18)}<span>Xoá khoản này</span></button>`
          : `<button class="btn btn--primary btn--block cap-save" data-save>${ui.icon('check', 20)}<span>Lưu</span></button>
             <button class="btn btn--soft btn--block" data-again>${ui.icon('mic', 18)}<span>Lưu &amp; ghi tiếp</span></button>`}
      </div>
    </div>`;

  const $ = (sel) => box.querySelector(sel);
  $('[data-close]').addEventListener('click', onClose);
  const titleEl = $('[data-title]');
  const askEl = $('[data-ask]');
  const amtWrap = $('[data-amtwrap]');
  const amt = $('[data-amt]');
  const sign = $('[data-sign]');
  const amtChips = $('[data-amtchips]');
  const limitEl = $('[data-limit]');
  const catsEl = $('[data-cats]');
  const noteEl = $('[data-note]');
  const whenEl = $('[data-when]');
  const srcEl = $('[data-src]');
  const saveBtn = $('[data-save]');
  const againBtn = $('[data-again]');

  // ---------- Chi / Thu ----------
  function renderType() {
    box.querySelectorAll('[data-type]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === draft.type)));
    box.querySelector('.cap-type').dataset.kind = draft.type || '';
    amtWrap.dataset.kind = draft.type || '';
    sign.textContent = draft.type === 'thu' ? '+' : draft.type === 'chi' ? '−' : '';
  }
  box.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => setType(b.dataset.type)));
  function setType(t) {
    if (draft.type === t) { answered.add('type'); refresh(); return; }
    draft.type = t;
    answered.add('type');
    const cur = draft.categoryId && store.category(draft.categoryId);
    if (cur && cur.kind !== t) draft.categoryId = null;
    ui.vibrate(6);
    renderType(); renderCats(); refresh();
  }

  // ---------- Số tiền ----------
  function showAmount() {
    const v = Number(draft.amount) || 0;
    amt.value = v ? nf.format(v) : '';
    fitAmount();
  }
  const sizer = $('[data-sizer]');
  function fitAmount() {
    const len = amt.value.length;
    amtWrap.classList.toggle('is-long', len > 10);
    amtWrap.classList.toggle('is-empty', !amt.value);
    sizer.textContent = amt.value || amt.placeholder || '0';
    const w = sizer.getBoundingClientRect().width;
    amt.style.width = w ? `${Math.ceil(w) + 6}px` : `calc(${Math.max(1, len)}ch + 6px)`;
  }
  amt.addEventListener('input', () => {
    const d = digits(amt.value).replace(/^0+/, '').slice(0, 13);
    draft.amount = d ? Number(d) : null;
    amt.value = d ? nf.format(Number(d)) : '';
    try { amt.setSelectionRange(amt.value.length, amt.value.length); } catch { /* bỏ qua */ }
    fitAmount();
    if (draft.amount) answered.add('amount');
    renderAmtChips(); refresh();
  });
  amt.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); amt.blur(); } });
  amt.addEventListener('focus', () => amtWrap.classList.add('is-focus'));
  amt.addEventListener('blur', () => amtWrap.classList.remove('is-focus'));
  amtWrap.addEventListener('click', (e) => { if (e.target !== amt) amt.focus(); });

  function renderAmtChips() {
    const show = asks.includes('amount') && !answered.has('amount') || (draft.amount && draft.amount < 1000);
    amtChips.hidden = !show;
    if (!show) { amtChips.innerHTML = ''; return; }
    const n = Number(draft.amount) || 0;
    const opts = n > 0 && n < 1000 ? [n * 1000, n * 1e6] : [20000, 50000, 100000, 200000, 500000, 1000000];
    amtChips.innerHTML = opts.map((v) => `<button type="button" class="chip" data-v="${v}">${moneyShort(v)}</button>`).join('');
    amtChips.querySelectorAll('[data-v]').forEach((c) => c.addEventListener('click', () => {
      draft.amount = Number(c.dataset.v); answered.add('amount'); showAmount();
      amtWrap.classList.remove('is-pop'); void amtWrap.offsetWidth; amtWrap.classList.add('is-pop');
      ui.vibrate(6); renderAmtChips(); refresh();
    }));
  }

  // ---------- Hạng mục ----------
  function renderCats() {
    const kind = draft.type || 'chi';
    let list = store.categories(kind).slice();
    const pin = [draft.categoryId, guessed].filter(Boolean);
    list.sort((a, b) => (pin.includes(b.id) ? 1 : 0) - (pin.includes(a.id) ? 1 : 0));
    const LIMIT = 7;
    const showAll = catsOpen || list.length <= LIMIT + 1;
    const visible = showAll ? list : list.slice(0, LIMIT);
    catsEl.innerHTML = visible.map((c) => `
      <button type="button" class="cap-cat${c.id === draft.categoryId ? ' is-active' : ''}${c.id === guessed && c.id !== draft.categoryId ? ' is-guess' : ''}"
        role="radio" aria-checked="${c.id === draft.categoryId}" data-cat="${escapeHTML(c.id)}">
        <span class="cap-cat__ic">${escapeHTML(c.icon || '•')}</span><span class="cap-cat__name">${escapeHTML(c.name)}</span>
      </button>`).join('')
      + (showAll ? '' : `<button type="button" class="cap-cat cap-cat--more" data-more><span class="cap-cat__ic">＋</span><span class="cap-cat__name">Thêm ${list.length - LIMIT}</span></button>`);
    catsEl.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => {
      draft.categoryId = b.dataset.cat;
      const c = store.category(draft.categoryId);
      if (c && c.kind !== draft.type) { draft.type = c.kind; renderType(); }
      answered.add('category');
      ui.vibrate(6);
      renderCats(); refresh();
    }));
    catsEl.querySelector('[data-more]')?.addEventListener('click', () => { catsOpen = true; renderCats(); });
  }

  // ---------- Ghi chú ----------
  noteEl.value = draft.note || '';
  noteEl.addEventListener('input', () => { draft.note = noteEl.value; });
  noteEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); noteEl.blur(); } });

  // ---------- Ngày giờ ----------
  function renderWhen() {
    const t0 = today(), t1 = yesterday();
    const other = draft.date !== t0 && draft.date !== t1;
    whenEl.innerHTML = `
      <button type="button" class="chip" aria-pressed="${draft.date === t0}" data-day="${t0}">Hôm nay</button>
      <button type="button" class="chip" aria-pressed="${draft.date === t1}" data-day="${t1}">Hôm qua</button>
      <label class="chip cap-pick" aria-pressed="${other}">📅 <span>${other ? escapeHTML(dateLabel(draft.date)) : 'Ngày khác'}</span>
        <input type="date" data-date value="${escapeHTML(draft.date)}" max="${t0}" aria-label="Chọn ngày"></label>
      <label class="chip cap-pick">🕘 <span>${escapeHTML(draft.time || 'Giờ')}</span>
        <input type="time" data-time value="${escapeHTML(draft.time || '')}" aria-label="Chọn giờ"></label>`;
    whenEl.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => { draft.date = b.dataset.day; renderWhen(); refresh(); }));
    const di = whenEl.querySelector('[data-date]');
    const ti = whenEl.querySelector('[data-time]');
    di.addEventListener('change', () => { if (di.value) { draft.date = di.value; renderWhen(); refresh(); } });
    ti.addEventListener('change', () => { draft.time = ti.value; renderWhen(); });
    [di, ti].forEach((inp) => inp.addEventListener('click', () => { try { inp.showPicker?.(); } catch { /* bỏ qua */ } }));
  }

  // ---------- Nguồn tiền ----------
  function renderSources() {
    if (!srcEl) return;
    srcEl.innerHTML = sources.map((s) => `<button type="button" class="chip" aria-pressed="${s.id === draft.sourceId}" data-src-id="${escapeHTML(s.id)}">${escapeHTML(s.icon || '')} ${escapeHTML(s.name)}</button>`).join('');
    srcEl.querySelectorAll('[data-src-id]').forEach((b) => b.addEventListener('click', () => { draft.sourceId = b.dataset.srcId; renderSources(); }));
  }

  // ---------- Hạn mức ----------
  function renderLimit() {
    if (draft.type !== 'chi' || !draft.categoryId) {
      if (draft.type === 'thu' && draft.amount) {
        limitEl.hidden = false;
        limitEl.className = 'cap-limit';
        limitEl.innerHTML = `<span class="badge badge--ok">✨ Khoản thu · cộng vào thu nhập ${escapeHTML(monthOf(draft.date))}</span>`;
      } else limitEl.hidden = true;
      return;
    }
    let r = null;
    try { r = store.checkLimit({ ...draft, id: editTx?.id, amount: Number(draft.amount) || 0 }); } catch (e) { console.warn(e); }
    if (!r) { limitEl.hidden = true; return; }
    limitEl.hidden = false;
    const name = escapeHTML(r.bucketName);
    if (r.noLimit) {
      limitEl.className = 'cap-limit';
      limitEl.innerHTML = `<span class="badge badge--neutral">Chưa đặt hạn mức cho hũ ${name}</span>`;
      return;
    }
    const ratio = r.limit ? r.spentAfter / r.limit : 0;
    const level = r.over ? 'over' : ratio >= 0.8 ? 'warn' : 'ok';
    const text = r.over ? `Vượt ngưỡng ${moneyShort(-r.remaining)} · hũ ${name}`
      : level === 'warn' ? `Sắp chạm ngưỡng · còn ${moneyShort(r.remaining)} của hũ ${name}`
        : `Trong ngưỡng · còn ${moneyShort(r.remaining)} của hũ ${name}`;
    const before = Math.min(100, (r.spentBefore / r.limit) * 100);
    const after = Math.min(100, ratio * 100);
    limitEl.className = `cap-limit cap-limit--${level}`;
    limitEl.innerHTML = `<span class="badge badge--${level}">${level === 'ok' ? '✓' : level === 'warn' ? '!' : '⚠︎'} ${text}</span>
      <div class="cap-limit__bar" aria-hidden="true"><span class="cap-limit__before" style="width:${before}%"></span><span class="cap-limit__this" style="left:${before}%;width:${Math.max(0, after - before)}%"></span></div>
      <div class="cap-limit__meta"><span>Đã dùng ${moneyShort(r.spentAfter)}</span><span>Hạn mức ${moneyShort(r.limit)}</span></div>`;
  }
  const monthOf = (d) => { const [y, m] = (d || today()).split('-'); return `tháng ${Number(m)}${y !== String(new Date().getFullYear()) ? '/' + y : ''}`; };

  // ---------- Câu hỏi lại (đúng 1 câu mỗi lần) ----------
  let lastAsk = undefined;
  function currentAsk() {
    for (const k of asks) {
      if (answered.has(k)) continue;
      if (k === 'amount' && draft.amount) continue;
      if (k === 'category' && draft.categoryId) continue;
      return k;
    }
    return null;
  }
  function renderAsk() {
    const k = currentAsk();
    const total = asks.length;
    if (k === lastAsk) return;
    lastAsk = k;
    if (!k) {
      askEl.hidden = true; askEl.innerHTML = '';
      titleEl.textContent = editTx ? 'Sửa khoản này' : 'Kiểm tra lại giúp mình';
      box.classList.remove('is-asking-type');
      return;
    }
    const idx = asks.indexOf(k) + 1;
    const q = { amount: 'Khoản này bao nhiêu tiền?', type: 'Khoản này là chi hay thu?', category: 'Khoản này thuộc mục nào?' }[k];
    titleEl.textContent = 'Mình cần hỏi thêm chút';
    askEl.hidden = false;
    askEl.innerHTML = `<div class="cap-ask__q"><span class="cap-ask__dot">?</span><span>${q}</span>${total > 1 ? `<span class="cap-ask__step">${idx}/${total}</span>` : ''}</div>
      ${k === 'type' ? `<div class="cap-ask__big">
          <button type="button" class="cap-big cap-big--chi" data-pick="chi"><span>💸</span>Khoản chi</button>
          <button type="button" class="cap-big cap-big--thu" data-pick="thu"><span>💰</span>Khoản thu</button></div>` : ''}`;
    askEl.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => setType(b.dataset.pick)));
    askEl.classList.remove('is-in'); void askEl.offsetWidth; askEl.classList.add('is-in');
    box.classList.toggle('is-asking-type', k === 'type');
    if (k === 'amount') setTimeout(() => { try { amt.focus({ preventScroll: false }); } catch { /* bỏ qua */ } }, 320);
    if (k === 'category') { catsOpen = true; renderCats(); setTimeout(() => catsEl.scrollIntoView({ behavior: 'smooth', block: 'center' }), 200); }
  }

  // ---------- Cập nhật chung ----------
  function canSave() { return Number(draft.amount) > 0 && !!draft.type; }
  function refresh() {
    renderAsk();
    renderLimit();
    const ok = canSave();
    saveBtn.disabled = !ok;
    if (againBtn) againBtn.disabled = !ok;
  }

  // ---------- Lưu / Xoá ----------
  function payload() {
    return {
      type: draft.type, amount: Math.round(Number(draft.amount) || 0), categoryId: draft.categoryId,
      note: (draft.note || '').trim(), purpose: draft.purpose || null, date: draft.date || today(), time: draft.time || nowHM(),
      sourceId: draft.sourceId,
    };
  }
  function save(again) {
    if (!canSave()) {
      if (!Number(draft.amount)) { amt.focus(); amtWrap.classList.remove('is-shake'); void amtWrap.offsetWidth; amtWrap.classList.add('is-shake'); }
      return;
    }
    const p = payload();
    const lim = p.type === 'chi' ? safeLimit(p) : null;
    if (editTx) {
      store.updateTransaction(editTx.id, p);
      ui.vibrate(15);
      ui.toast(`Đã cập nhật ${money(p.amount)}`, { type: 'ok' });
      onSaved(false);
      return;
    }
    const tx = store.addTransaction({ ...p, input: input || 'text', raw: raw || '' });
    ui.vibrate(15);
    const cat = store.category(tx.categoryId);
    ui.toast(`Đã ghi ${money(tx.amount)}${cat ? ' · ' + cat.name : ''}`, {
      type: 'ok', action: 'Hoàn tác', duration: 4500,
      onAction: () => { store.deleteTransaction(tx.id); ui.toast('Đã bỏ khoản vừa ghi'); },
    });
    if (lim && lim.over && !lim.noLimit) {
      setTimeout(() => ui.toast(`Hũ ${lim.bucketName} đã vượt ${moneyShort(-lim.remaining)} tháng này — mình cùng để ý thêm nhé 🌱`, { duration: 5000 }), 700);
    } else if (lim && !lim.noLimit && lim.limit && lim.spentAfter / lim.limit >= 0.8) {
      setTimeout(() => ui.toast(`Hũ ${lim.bucketName} chỉ còn ${moneyShort(lim.remaining)} cho tháng này`, { duration: 4200 }), 700);
    }
    onSaved(!!again);
  }
  function safeLimit(p) { try { return store.checkLimit({ ...p, id: editTx?.id }); } catch { return null; } }
  saveBtn.addEventListener('click', () => save(false));
  againBtn?.addEventListener('click', () => save(true));
  box.querySelector('[data-del]')?.addEventListener('click', async () => {
    const ok = await ui.confirm({
      title: 'Xoá khoản này?', message: `${money(editTx.amount)} · ${editTx.note || store.category(editTx.categoryId)?.name || ''} (${dateVN(editTx.date)})`,
      okText: 'Xoá', cancelText: 'Giữ lại', danger: true,
    });
    if (!ok) return;
    const backup = { ...editTx };
    store.deleteTransaction(editTx.id);
    ui.vibrate(15);
    ui.toast('Đã xoá', { action: 'Hoàn tác', duration: 4500, onAction: () => { const { createdAt, ...rest } = backup; store.addTransaction(rest); } });
    onClose();
  });

  // ---------- Khởi tạo ----------
  renderType(); showAmount(); document.fonts?.ready?.then(() => { if (amt.isConnected) fitAmount(); }); renderAmtChips(); renderCats(); renderWhen(); renderSources(); refresh();
}
