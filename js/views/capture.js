// Luồng ghi nhận: nói / gõ / dán / ảnh → thẻ xác nhận → lưu. Cũng dùng để SỬA giao dịch có sẵn.
// Bản 2: thẻ xác nhận gọn — hạng mục + 3 gợi ý, hàng "viên" chi tiết (✨ = app đoán), tối đa 1 câu hỏi tùy chọn
// theo chế độ ghi (Nhanh 0 · Cân bằng 1 · Chi tiết 3), không bao giờ chặn nút Lưu. Đặc tả: docs/PRODUCT_V2.md 8.1.
import { money, moneyShort, dateLabel, dateVN, escapeHTML } from '../format.js';
import { NECESSITY, MOODS, RELATIONS, ASK_WHO_CATS, LIKELY_RECURRING_CATS, VAGUE_NECESSITY_CATS, FREQS, SPREAD_HINT_CATS } from '../data/presets.js';
import * as voice from '../voice.js';
import { attachMoneyInput } from '../money-input.js';
import { duesOf } from './reports.js';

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
    if (c.hidden || (type && c.kind !== type)) continue;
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

/** Ngữ cảnh cho parser v2: thành viên, nơi đã dùng, thẻ, mục tiêu (store cũ không có thì bỏ qua). */
function parseOpts(store) {
  const opts = { now: new Date(), categories: store.categories() };
  try {
    if (store.members) opts.members = store.members();
    if (store.places) opts.places = store.places({ limit: 60 }).map((p) => p.name);
    if (store.tags) opts.tags = store.tags().map((t) => t.name);
    if (store.goals) opts.goals = store.goals({ status: 'active' });
  } catch (e) { console.warn(e); }
  return opts;
}
/** → mảng khoản (thường 1; câu "phở 45k, gửi xe 5k" ra 2). */
async function understand(text, store) {
  const opts = parseOpts(store);
  const mod = await loadParser();
  if (mod?.parseEntries) { try { return mod.parseEntries(text, opts); } catch (e) { console.error('parseEntries lỗi', e); } }
  if (mod?.parseEntry) { try { return [mod.parseEntry(text, opts)]; } catch (e) { console.error('parseEntry lỗi', e); } }
  return [fallbackParse(text, opts)];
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
  let lastText = '', lastInput = 'text';
  async function process(text, input) {
    lastText = text; lastInput = input;
    const list = await understand(text, store);
    if (closed) return;
    const onSaved = (again) => { if (again) go(voice.isSupported() ? 'voice' : 'text'); else shell.close(); };
    if (list.length > 1) { renderMulti(ctx, box, { list, raw: text, input, onClose: shell.close, onSaved }); return; }
    const r = list[0];
    // V2 §3.3: lỗ đầu tư không tạo giao dịch; đáo hạn sổ tách gốc/lãi; bán cổ phiếu chưa nói lãi thì hỏi phần lãi
    if (r.loss) {
      shell.close();
      ui.toast('Lỗ đầu tư không tính là chi tiêu. Cập nhật giá trị tài sản Chứng khoán?', { action: 'Cập nhật', duration: 6500, onAction: () => { location.hash = '#/profile?section=assets'; } });
      return;
    }
    if (r.type === 'chuyen' && r.incomeKindHint === 'lai-tiet-kiem') { renderMaturity(ctx, box, { r, raw: text, input, onClose: shell.close, onSaved }); return; }
    if (r.type === 'thu' && r.needsSplit && r.amount) {
      renderGainSplit(ctx, box, { r, onClose: shell.close, onPick: (gain, capital) => confirmWith({ ...r, amount: gain, needsSplit: false }, capital) });
      return;
    }
    confirmWith(r, 0);
  }
  function confirmWith(r, capitalBack) {
    const text = lastText, input = lastInput;
    const onSaved = (again) => { if (again) go(voice.isSupported() ? 'voice' : 'text'); else shell.close(); };
    const { draft, meta } = draftFromParse(store, r, text, input);
    if (capitalBack > 0) meta.capitalBack = capitalBack;
    const missing = new Set(r.missing || []);
    if (!draft.amount) missing.add('amount');
    if (!draft.type) missing.add('type');
    if (draft.categoryId) missing.delete('category');
    renderConfirm(ctx, box, {
      draft, meta, raw: text, input, photo: input === 'photo' ? photoURL : null,
      missing: ASK_ORDER.filter((k) => missing.has(k)),
      onClose: shell.close, onSaved,
    });
  }

  go(mode);
  return { close: shell.close };
}

// ======================================================================
//  Dựng bản nháp từ kết quả parser + gợi ý của store (luật học, mặc định hạng mục)
// ======================================================================
const isEmpty = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
const V2_FIELDS = ['forWho', 'necessity', 'fixed', 'planned', 'place', 'tags', 'mood', 'split', 'goalId', 'recurringId', 'accountId', 'categoryId'];

function splitFrom(ps, total) {
  if (!ps) return null;
  const t = Math.round(Number(total) || 0);
  if (ps.onBehalf) return { total: t, mine: 0, people: [{ name: ps.names?.[0] || 'Người khác', amount: t, settled: false }] };
  const n = Math.max(2, Number(ps.people) || (ps.names?.length ? ps.names.length + 1 : 2));
  const mine = ps.mine != null ? Math.min(t, Number(ps.mine)) : Math.round(t / n);
  const others = n - 1;
  const each = others ? Math.round((t - mine) / others) : 0;
  const people = Array.from({ length: others }, (_, i) => ({ name: ps.names?.[i] || `Người ${i + 2}`, amount: each, settled: false }));
  return { total: t, mine, people, mode: 'even' };
}
function resplit(sp, total) {
  if (!sp) return null;
  if (!sp.people.length || sp.mine === 0) return { ...sp, total, people: sp.people.map((p, i) => ({ ...p, amount: i === 0 ? total : 0 })) };
  return splitFrom({ people: sp.people.length + 1, names: sp.people.map((p) => p.name), mine: sp.mineFixed ? sp.mine : null }, total);
}

/** Điền các trường còn trống từ store.suggestFor; trả về { conf, src } cho từng trường được điền. */
function applySuggest(store, draft, conf, src, skip = []) {
  if (typeof store.suggestFor !== 'function') return;
  let sg;
  try { sg = store.suggestFor(draft); } catch (e) { console.warn(e); return; }
  for (const [f, v] of Object.entries(sg.patch || {})) {
    if (!isEmpty(draft[f]) || skip.includes(f)) continue;
    if (f === 'categoryId') { const c = store.category(v); if (!c || (draft.type && c.kind !== draft.type)) continue; if (!draft.type) draft.type = c.kind; }
    draft[f] = v;
    if (!draft.auto.includes(f)) draft.auto.push(f);
    conf[f] = sg.confidence?.[f] ?? 0.5; src[f] = sg.source?.[f] || 'default';
  }
}

/** Chỉ một con số, không tín hiệu gì khác ("50000", "50k", "2tr"): không tự gán hạng mục, ghi chú để trống. */
function isBareAmount(r, text) {
  if (!r || !r.amount || r.categoryId || (r.categoryCandidates || []).length || r.place || r.forWho || r.goalId || r.repeat) return false;
  if (r.note && digits(r.note).length !== r.note.replace(/\s/g, '').length) return false;
  return !strip(String(text || '')).replace(/[\d.,\s]+/g, ' ').replace(/\b(k|ng(h|a)in|ngan|tr|trieu|cu|ty|d|dong|vnd|chi|thu|tien)\b/g, ' ').trim();
}

function draftFromParse(store, r, text, input) {
  const s = store.settings();
  const bare = isBareAmount(r, text);
  const draft = {
    type: r.type || null, amount: r.amount || null, categoryId: r.categoryId || null,
    note: bare ? '' : r.note || (input === 'photo' ? '' : text.slice(0, 80)), purpose: r.purpose || null,
    date: r.date || today(), time: r.time || nowHM(),
    accountId: null, toAccountId: null, forWho: null, necessity: null, fixed: null, planned: r.planned ?? null,
    place: r.place || null, tags: [...(r.tags || [])], mood: r.mood || null, split: null, goalId: r.goalId || null,
    recurringId: null, repeat: r.repeat || null, auto: [], toAccountId: null,
    spreadMonths: r.spreadHint && r.spreadHint > 1 ? r.spreadHint : null,
    // thu nhập V2 (INCOME_V2_CB_SPEC §3.3): loại thu, mã cổ phiếu; lãi đầu tư đã chốt là thu thêm, không cần nguồn
    incomeKindHint: r.type === 'thu' ? r.incomeKindHint || null : null, ticker: r.ticker || null,
    extra: r.type === 'thu' && r.incomeKindHint === 'lai-dau-tu' ? true : null,
  };
  const conf = {}, src = {};
  const parsed = new Set();
  if (draft.type === 'de-danh') draft.categoryId = 'tiet-kiem';
  // NT-25: loại đã học (người dùng từng sửa chi ↔ thu cho câu này) — chỉ khi parser không chắc (không ±, tín hiệu < 3)
  const parserType = draft.type;
  if (typeof store.learnedType === 'function' && !(r.typeStrength >= 3) && !bare) {
    try {
      const lt = store.learnedType(r.note || text);
      if (lt && lt !== draft.type) {
        draft.type = lt;
        if (lt === 'de-danh') draft.categoryId = 'tiet-kiem';
        else { const c = draft.categoryId && store.category(draft.categoryId); if (c && (c.kind !== lt || c.id === 'tiet-kiem')) draft.categoryId = lt === 'thu' ? 'duoc-cho' : null; }
        src.type = 'history';
      }
    } catch { /* bỏ qua */ }
  }
  if (r.forWho && r.forWho !== 'child?') { draft.forWho = r.forWho; conf.forWho = 1; parsed.add('forWho'); }
  if (r.necessityHint) { draft.necessity = r.necessityHint; parsed.add('necessity'); }
  if (r.accountHint && store.accounts) { const a = store.accounts().find((x) => x.kind === r.accountHint); if (a) { draft.accountId = a.id; parsed.add('accountId'); } }
  if (r.split && draft.amount) { draft.split = splitFrom(r.split, draft.amount); if (r.split.mine != null) draft.split.mineFixed = true; }
  ['place', 'tags', 'mood', 'goalId', 'planned'].forEach((f) => { if (!isEmpty(draft[f])) parsed.add(f); });
  // NT-26: khớp khoản định kỳ trong kỳ hiện tại → gắn sẵn và hỏi 1 chạm "Đánh dấu đã trả…?"
  let recMatch = null;
  if (draft.type !== 'thu' && !draft.repeat && draft.amount && draft.categoryId) {
    try {
      if (typeof store.matchRecurringDue === 'function') recMatch = store.matchRecurringDue(draft);
      else if (typeof store.matchRecurring === 'function') { const m = store.matchRecurring(draft); if (m) recMatch = { recurring: m, due: null }; }
      if (recMatch) { draft.recurringId = recMatch.recurring.id; draft.auto.push('recurringId'); }
    } catch { /* bỏ qua */ }
  }
  applySuggest(store, draft, conf, src, bare ? ['categoryId'] : []);
  // Khoản thu: khớp nguồn thu (Gói A store.matchIncomeDue; hòa điểm → hỏi "Lương của ai?")
  let incMatch = null, incTie = null;
  if (draft.type === 'thu' && draft.amount && draft.incomeKindHint !== 'lai-dau-tu') {
    try { ({ match: incMatch, tie: incTie } = findIncome(store, draft)); } catch (e) { console.warn('matchIncome', e); }
    if (incMatch) { draft.incomeId = incMatch.income.id; draft.incomeDue = incMatch.due; }
  }
  if (draft.type === 'de-danh') { draft.forWho = null; draft.necessity = null; draft.auto = draft.auto.filter((f) => !['forWho', 'necessity', 'categoryId'].includes(f)); }
  if (!draft.accountId) draft.accountId = s.defaultAccountId || s.defaultSourceId || s.sources?.[0]?.id || null;
  const guessed = {};
  draft.auto.forEach((f) => { guessed[f] = draft[f]; });
  if (parserType) guessed.type = parserType; // để store học khi người dùng đổi loại (NT-25)
  return { draft, meta: { conf, src, guessed, parsed, childAmbiguous: r.forWho === 'child?', cands: r.categoryCandidates || [], forWhoPhrase: r.forWhoPhrase || null,
    typeGuessed: !!r.typeGuessed, spreadHint: r.spreadHint || null, recMatch, incMatch, incTie, noCatGuess: bare } };
}

// ---------- Khớp khoản thu với nguồn thu (đặc tả 2.7) ----------
// Nhóm loại thu (V2 §1.2) — dự phòng khi presets chưa có trường group
const BONUS_KINDS = ['thuong', 'luong-13', 'thuong-tet', 'thuong-quy', 'thuong-nua-nam', 'thuong-kpi', 'thuong-du-an', 'hoa-hong'];
const INVEST_KINDS = ['lai-tiet-kiem', 'co-tuc', 'trai-phieu', 'lai-dau-tu', 'lai-co-tuc'];
function kindGroup(k) {
  if (!k) return null;
  if (BONUS_KINDS.includes(k)) return 'thuong';
  if (INVEST_KINDS.includes(k)) return 'dau-tu';
  if (['luong', 'phu-cap'].includes(k)) return 'luong';
  return 'kinh-doanh';
}
const isWideWindow = (k) => kindGroup(k) === 'thuong' || ['co-tuc', 'trai-phieu'].includes(k);
/** Thưởng theo kỳ (không phải thu biến động hằng tháng): lệch > 10% thì hỏi "Các quý sau cũng khoảng…?" */
const PERIODIC_BONUS = ['thuong', 'luong-13', 'thuong-tet', 'thuong-quy', 'thuong-nua-nam', 'thuong-kpi'];
const BONUS_PERIOD_WORD = { 'thuong-quy': 'quý', 'thuong-nua-nam': 'kỳ', 'thuong-kpi': 'năm', 'thuong-tet': 'năm', 'luong-13': 'năm', thuong: 'lần' };
const foldTxt = (t) => strip(String(t || '')).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
function incomeList(store) {
  try { if (typeof store.incomes === 'function') return store.incomes({ active: true }) || []; } catch { /* bỏ qua */ }
  return ((store.profile?.() || {}).incomes || []).filter((x) => x.active !== false && Number(x.amount) > 0);
}
/** Ứng viên chấm điểm: số tiền +3 · tên +3 · hạng mục +2 · ví +2 · người nhận +2; cửa sổ ±10 ngày (thưởng, theo tháng, một lần ±30). */
function incomeCandidates(store, draft) {
  const date = draft.date || today();
  const amt = Number(draft.amount) || 0;
  const nk = foldTxt(draft.note);
  // người nhận: parser (forWho) hoặc tên/biệt danh thành viên trong ghi chú ("lương anh Tuấn về 20tr")
  let who = draft.forWho || null;
  if (!who && nk) {
    for (const m of (store.members?.() || [])) {
      if (m.isSelf || m.archived) continue;
      const names = [m.name, ...(m.aliases || [])].map(foldTxt).filter((x) => x.length >= 2);
      if (names.some((n) => ` ${nk} `.includes(` ${n} `))) { who = m.id; break; }
    }
  }
  const out = [];
  for (const inc of incomeList(store)) {
    const w = (inc.freq || 'month') === 'month' && Math.max(1, Number(inc.interval) || 1) === 1 && !isWideWindow(inc.incomeKind) ? 10 : 30;
    const d0 = new Date(date); const lo = new Date(d0); lo.setDate(lo.getDate() - w); const hi = new Date(d0); hi.setDate(hi.getDate() + w);
    const dues = duesOf(inc, today(lo), today(hi), 'in').filter((d) => !((inc.lastLoggedDue && d <= inc.lastLoggedDue) || (inc.skipped || []).includes(d)));
    if (!dues.length) continue;
    const due = dues.sort((a, b) => Math.abs(new Date(a) - d0) - Math.abs(new Date(b) - d0))[0];
    let score = 0;
    const a = Number(inc.amount) || 0;
    if ((a > 0 && Math.abs(amt - a) <= a * 0.2) || (inc.amountMin != null && inc.amountMax != null && amt >= inc.amountMin && amt <= inc.amountMax)) score += 3;
    const toks = foldTxt(inc.name).split(' ').filter((t) => t && !['cua', 'toi', 'chi', 'anh', 'em', 'nha'].includes(t));
    const nks = new Set(nk.split(' '));
    if (nk && toks.length && toks.filter((t) => nks.has(t)).length / toks.length >= 0.6 && toks.filter((t) => nks.has(t)).length >= Math.min(2, toks.length)) score += 3;
    if (draft.categoryId && inc.categoryId === draft.categoryId) score += 2;
    if (draft.accountId && inc.accountId && inc.accountId === draft.accountId) score += 2;
    if (inc.memberId && who === inc.memberId) score += 2;
    // V2 §3.3: đúng loại thu +3, cùng nhóm +1; mã cổ phiếu có trong tên nguồn/tài sản gắn +3
    if (draft.incomeKindHint) {
      if (draft.incomeKindHint === inc.incomeKind) score += 3;
      else if (kindGroup(draft.incomeKindHint) && kindGroup(draft.incomeKindHint) === kindGroup(inc.incomeKind)) score += 1;
    }
    if (draft.ticker) {
      const tk = draft.ticker.toLowerCase();
      const an = inc.linkedAssetId ? (store.asset?.(inc.linkedAssetId)?.name || '') : '';
      if (` ${foldTxt(inc.name)} ${foldTxt(inc.ticker)} ${foldTxt(an)} `.includes(` ${tk} `)) score += 3;
    }
    out.push({ income: inc, due, score, dist: Math.abs(new Date(due) - d0) });
  }
  return out.filter((c) => c.score >= 4).sort((x, y) => y.score - x.score || x.dist - y.dist);
}
function findIncome(store, draft) {
  const api = typeof store.matchIncomeDue === 'function';
  if (api) {
    // Gói A: store chấm điểm (2.7); hòa điểm thì store.incomeMatchCandidates trả các nguồn đang hòa
    const m = store.matchIncomeDue(draft);
    if (m && m.income) return { match: m, tie: null };
    const t = typeof store.incomeMatchCandidates === 'function' ? store.incomeMatchCandidates(draft) || [] : [];
    if (t.length > 1) return { match: null, tie: t.map((c) => ({ income: c.income, due: c.due })) };
    if (typeof store.incomeMatchCandidates === 'function') return { match: null, tie: null };
  }
  const c = incomeCandidates(store, draft);
  if (!c.length) return { match: null, tie: null };
  const top = c.filter((x) => x.score === c[0].score && x.dist === c[0].dist);
  if (top.length > 1) return { match: null, tie: top };
  return { match: api ? null : { income: c[0].income, due: c[0].due }, tie: null };
}

// ======================================================================
//  openEditor — sửa giao dịch có sẵn
// ======================================================================
export function openEditor(ctx, tx) {
  if (!tx) return null;
  const shell = openShell(ctx);
  const draft = {
    type: tx.type, amount: Math.abs(tx.amount), categoryId: tx.categoryId, note: tx.note || '', purpose: tx.purpose || null,
    date: tx.date, time: tx.time || '', accountId: tx.accountId || tx.sourceId || null, toAccountId: tx.toAccountId || null,
    forWho: tx.forWho ?? null, necessity: tx.necessity ?? null, fixed: tx.fixed ?? null, planned: tx.planned ?? null,
    place: tx.place ?? null, tags: [...(tx.tags || [])], mood: tx.mood ?? null, split: tx.split ? JSON.parse(JSON.stringify(tx.split)) : null,
    goalId: tx.goalId ?? null, recurringId: tx.recurringId ?? null, repeat: null, auto: [...(tx.auto || [])],
    spreadMonths: tx.spreadMonths ?? null, incomeId: tx.incomeId ?? null, incomeDue: tx.incomeDue ?? null,
  };
  renderConfirm(ctx, shell.box, {
    draft, meta: { conf: {}, src: {}, guessed: {}, parsed: new Set(), cands: [] },
    raw: tx.raw || '', input: tx.input, editTx: tx, missing: [],
    onClose: shell.close, onSaved: () => shell.close(),
  });
  return { close: shell.close };
}

// ======================================================================
//  openPrefilled — mở thẻ xác nhận với bản nháp điền sẵn (VD "Đã trả" khoản định kỳ có số tiền thay đổi)
// ======================================================================
export function openPrefilled(ctx, partial = {}) {
  const shell = openShell(ctx);
  const { store } = ctx;
  const s = store.settings();
  const draft = {
    type: 'chi', amount: null, categoryId: null, note: '', purpose: null, date: today(), time: nowHM(),
    accountId: s.defaultAccountId || s.defaultSourceId || null, toAccountId: null, forWho: null, necessity: null, fixed: null, planned: null,
    place: null, tags: [], mood: null, split: null, goalId: null, recurringId: null, repeat: null, auto: [], ...partial,
  };
  const conf = {}, src = {};
  applySuggest(store, draft, conf, src);
  const guessed = {}; draft.auto.forEach((f) => { guessed[f] = draft[f]; });
  renderConfirm(ctx, shell.box, {
    draft, meta: { conf, src, guessed, parsed: new Set(Object.keys(partial)), cands: [] },
    raw: '', input: partial.input || 'recurring', missing: draft.amount ? [] : ['amount'],
    onClose: shell.close, onSaved: () => shell.close(),
  });
  return { close: shell.close };
}

// ======================================================================
//  Thẻ xác nhận
// ======================================================================
const QUESTION_LIMIT = { nhanh: 0, 'can-bang': 1, 'chi-tiet': 3 };
const FREQ_NAME = Object.fromEntries(FREQS.map((f) => [f.id, f.name]));
const WEEKDAY = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

function repeatLabel(rp) {
  if (!rp) return '';
  const base = FREQ_NAME[rp.freq] || 'Định kỳ';
  if (rp.day == null) return base;
  return rp.freq === 'week' ? `${base}, ${WEEKDAY[rp.day % 7]}` : `${base}, ngày ${rp.day}`;
}

function renderConfirm(ctx, box, { draft, meta, raw, input, photo, missing, editTx, onClose, onSaved }) {
  const { store, ui } = ctx;
  const V2 = typeof store.suggestFor === 'function';
  const settings = store.settings();
  const mode = settings.captureMode || 'can-bang';
  const qLimit = editTx ? 0 : (QUESTION_LIMIT[mode] ?? 1);
  const asks = [...missing];
  const answered = new Set();
  const touched = new Set();          // trường người dùng đã chạm vào (ra khỏi auto)
  const optDone = new Set();          // câu hỏi tùy chọn đã trả lời / bỏ qua
  let optShown = 0;
  let curOpt = null;
  const accounts = V2 && store.accounts ? store.accounts() : (settings.sources || []).map((x) => ({ ...x, kind: x.id }));
  const members = V2 && store.members ? store.members() : [];
  const kids = members.filter((m) => m.relation === 'con');
  const canTransfer = V2 && typeof store.transfer === 'function' && accounts.length >= 2;
  const originalCat = draft.categoryId;

  box.innerHTML = `
    <div class="cap-head"><h2 class="cap-head__title" data-title></h2>
      <button class="cap-close" data-close aria-label="Đóng">${ui.icon('close', 20)}</button></div>
    <div class="cap-confirm">
      <div class="cap-ask" data-ask hidden></div>

      <div class="segmented cap-type cap-type--3${draft.type === 'chuyen' ? ' cap-type--4' : ''}" role="group" aria-label="Loại khoản">
        <button type="button" data-type="chi">Chi</button>
        <button type="button" data-type="thu">Thu</button>
        <button type="button" data-type="de-danh">Để dành</button>
        ${draft.type === 'chuyen' ? '<button type="button" data-type="chuyen">Chuyển ví</button>' : ''}
      </div>

      <div class="cap-amt" data-amtwrap>
        <span class="cap-amt__sign" data-sign></span>
        <input class="cap-amt__input money" data-amt inputmode="numeric" autocomplete="off" enterkeyhint="done"
          placeholder="0" aria-label="Số tiền (đồng)">
        <span class="cap-amt__unit">đ</span>
        <span class="cap-amt__sizer" data-sizer aria-hidden="true"></span>
      </div>
      <div class="chips cap-amt__chips" data-amtchips hidden></div>
      <div class="cap-match" data-match hidden></div>

      <button type="button" class="cap-limit" data-limit hidden></button>

      <div class="cap-xfer" data-xfer hidden></div>

      <div class="cap-block cap-save-to" data-saveblock hidden></div>

      <div class="cap-block" data-catblock>
        <div class="cap-label-row"><span class="cap-label">Hạng mục</span>
          <button type="button" class="cap-more" data-allcats>Khác ${ui.icon('chevron', 14)}</button></div>
        <div class="cap-cats" data-cats role="radiogroup" aria-label="Hạng mục"></div>
      </div>

      <div class="cap-pills" data-pills role="group" aria-label="Chi tiết khoản này"></div>
      <div class="cap-spread" data-spread hidden></div>

      <input class="input cap-note" data-note maxlength="120" placeholder="Ghi chú" aria-label="Ghi chú" autocomplete="off" enterkeyhint="done">

      ${photo ? `<div class="cap-photo cap-photo--thumb"><img src="${photo}" alt="Ảnh đính kèm"></div>` : ''}
      ${raw ? `<p class="cap-raw">${input === 'photo' ? 'Chữ trong ảnh' : input === 'voice' ? 'Bạn nói' : 'Bạn nhập'}: “${escapeHTML(raw.length > 120 ? raw.slice(0, 120) + '…' : raw)}”</p>` : ''}

      <div class="cap-actions">
        ${editTx
          ? `<button class="btn btn--danger" data-del>${ui.icon('trash', 18)}<span>Xoá</span></button>
             <button class="btn btn--primary cap-save" data-save>${ui.icon('check', 20)}<span>Lưu thay đổi</span></button>`
          : `<button class="btn btn--soft" data-again>${ui.icon('mic', 18)}<span>Lưu &amp; ghi tiếp</span></button>
             <button class="btn btn--primary cap-save" data-save>${ui.icon('check', 20)}<span>Lưu</span></button>`}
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
  const xferEl = $('[data-xfer]');
  const catBlock = $('[data-catblock]');
  const catsEl = $('[data-cats]');
  const pillsEl = $('[data-pills]');
  const noteEl = $('[data-note]');
  const saveBlock = $('[data-saveblock]');
  const spreadEl = $('[data-spread]');
  const saveBtn = $('[data-save]');
  const againBtn = $('[data-again]');
  const matchEl = $('[data-match]');
  let incomeUnlinked = false;

  // ---------- tiện ích ----------
  function touch(f) {
    touched.add(f);
    draft.auto = (draft.auto || []).filter((x) => x !== f);
  }
  const whoName = (id) => {
    if (!id) return '';
    if (id === 'me') return 'Mình';
    if (id === 'ca-nha') return 'Cả nhà';
    if (id === 'khac') return 'Người khác';
    return store.member?.(id)?.name || 'Chưa rõ';
  };
  const whoIcon = (id) => {
    if (id === 'me') return '🙂';
    if (id === 'ca-nha') return '🏠';
    if (id === 'khac') return '👤';
    const m = store.member?.(id);
    return m?.icon || RELATIONS.find((r) => r.id === m?.relation)?.icon || '👤';
  };
  /** Gợi ý lại các trường app tự đoán (khi đổi hạng mục / loại). Không đụng trường người dùng đã chọn. */
  function reguess() {
    if (!V2 || editTx) return;
    for (const f of [...draft.auto]) {
      if (touched.has(f) || f === 'accountId') continue;
      draft[f] = f === 'tags' ? [] : null;
      draft.auto = draft.auto.filter((x) => x !== f);
      delete meta.conf[f]; delete meta.src[f];
    }
    applySuggest(store, draft, meta.conf, meta.src, meta.noCatGuess && !touched.has('categoryId') ? ['categoryId'] : []);
    draft.auto.forEach((f) => { if (!(f in meta.guessed)) meta.guessed[f] = draft[f]; });
  }

  // ---------- Chi / Thu / Chuyển ----------
  function renderType() {
    box.querySelectorAll('[data-type]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === draft.type)));
    box.querySelector('.cap-type').dataset.kind = draft.type || '';
    amtWrap.dataset.kind = draft.type || '';
    sign.textContent = draft.type === 'thu' ? '+' : draft.type === 'chi' ? '−' : draft.type === 'de-danh' ? '→' : '';
    const xfer = draft.type === 'chuyen';
    const save = draft.type === 'de-danh';
    catBlock.hidden = xfer || save;
    xferEl.hidden = !xfer;
    saveBlock.hidden = !save;
    if (xfer) renderXfer();
    if (save) renderSaveTo();
    renderSpread();
  }

  // ---------- Để dành: chọn mục tiêu + ví nhận (H1.4) ----------
  function renderSaveTo() {
    const gs = store.goals?.({ status: 'active' }) || [];
    const dest = accounts.filter((a) => a.spendable === false && a.id !== draft.accountId);
    const gOpts = [...gs.map((g) => ({ v: g.id, label: g.title, ic: g.icon || '🎯' })), { v: null, label: 'Không gắn' }];
    const aOpts = [...dest.map((a) => ({ v: a.id, label: a.name, ic: a.icon })), { v: null, label: 'Giữ trong ví' }];
    saveBlock.innerHTML = `${gs.length ? `<span class="cap-label">Cho mục tiêu</span>
      <div class="chips cap-save-to__chips" data-g>${gOpts.map((o, i) => `<button type="button" class="chip" aria-pressed="${(o.v ?? null) === (draft.goalId ?? null)}" data-i="${i}">${o.ic ? `<span aria-hidden="true">${escapeHTML(o.ic)}</span>` : ''}${escapeHTML(o.label)}</button>`).join('')}</div>` : ''}
      ${dest.length ? `<span class="cap-label">Vào ví (tùy chọn)</span>
      <div class="chips cap-save-to__chips" data-a>${aOpts.map((o, i) => `<button type="button" class="chip" aria-pressed="${(o.v ?? null) === (draft.toAccountId ?? null)}" data-i="${i}">${o.ic ? `<span aria-hidden="true">${escapeHTML(o.ic)}</span>` : ''}${escapeHTML(o.label)}</button>`).join('')}</div>` : ''}
      ${!gs.length && !dest.length ? '<p class="hint cap-save-to__hint">Khoản để dành không tính là đã chi. Thêm mục tiêu để biết còn bao lâu nữa thì đủ.</p>' : ''}`;
    saveBlock.querySelectorAll('[data-g] [data-i]').forEach((b) => b.addEventListener('click', () => { draft.goalId = gOpts[+b.dataset.i].v; touch('goalId'); ui.vibrate(6); renderSaveTo(); renderPills(); refresh(); }));
    saveBlock.querySelectorAll('[data-a] [data-i]').forEach((b) => b.addEventListener('click', () => { draft.toAccountId = aOpts[+b.dataset.i].v; ui.vibrate(6); renderSaveTo(); refresh(); }));
  }

  // ---------- Khoản đóng theo kỳ/năm: chia đều (H2) ----------
  const SPREAD_OPTS = [1, 3, 6, 12];
  function showSpread() {
    if (draft.type !== 'chi') return false;
    if (meta.spreadHint > 1 || Number(draft.spreadMonths) > 1) return true;
    return Number(draft.amount) >= 2000000 && SPREAD_HINT_CATS.includes(draft.categoryId);
  }
  function renderSpread() {
    const on = showSpread();
    spreadEl.hidden = !on;
    if (!on) { spreadEl.innerHTML = ''; return; }
    const cur = Number(draft.spreadMonths) > 1 ? Number(draft.spreadMonths) : 1;
    const opts = SPREAD_OPTS.includes(cur) ? SPREAD_OPTS : [...SPREAD_OPTS, cur].sort((a, b) => a - b);
    spreadEl.innerHTML = `<span class="cap-spread__label">Đóng cho</span>
      <div class="chips cap-spread__chips" role="group" aria-label="Khoản này đóng cho mấy tháng">${opts.map((n) => `<button type="button" class="chip" aria-pressed="${n === cur}" data-n="${n}">${n} tháng</button>`).join('')}</div>
      ${cur > 1 && Number(draft.amount) > 0 ? `<span class="cap-spread__sub">Tính đều ${moneyShort(Math.round(Number(draft.amount) / cur))}/tháng vào hũ và số có thể tiêu</span>` : ''}`;
    spreadEl.querySelectorAll('[data-n]').forEach((b) => b.addEventListener('click', () => { const n = +b.dataset.n; draft.spreadMonths = n > 1 ? n : null; touch('spreadMonths'); ui.vibrate(6); renderSpread(); }));
  }
  box.querySelectorAll('[data-type]').forEach((b) => b.addEventListener('click', () => setType(b.dataset.type)));
  function setType(t) {
    if (editTx && (editTx.type === 'chuyen') !== (t === 'chuyen')) { ui.toast('Khoản chuyển ví không đổi sang chi/thu được — xoá rồi ghi lại nhé'); return; }
    answered.add('type');
    if (draft.type === t) { refresh(); return; }
    const prev = draft.type;
    draft.type = t;
    const cur = draft.categoryId && store.category(draft.categoryId);
    if (t === 'chuyen') { draft.categoryId = null; if (!draft.toAccountId) draft.toAccountId = accounts.find((a) => a.id !== draft.accountId)?.id || null; }
    else if (t === 'de-danh') { draft.categoryId = 'tiet-kiem'; if (prev === 'chuyen') draft.toAccountId = null; }
    else if ((cur && cur.kind !== t) || draft.categoryId === 'tiet-kiem') draft.categoryId = null;
    if (prev === 'de-danh' && t !== 'chuyen') draft.toAccountId = null;
    if (t !== 'chi') { draft.forWho = null; draft.necessity = null; draft.split = null; draft.spreadMonths = null; }
    ui.vibrate(6);
    reguess();
    renderType(); renderCats(); renderPills(); refresh();
  }

  // ---------- Chuyển ví ----------
  function renderXfer() {
    const opt = (sel) => accounts.map((a) => `<option value="${escapeHTML(a.id)}"${a.id === sel ? ' selected' : ''}>${escapeHTML((a.icon || '') + ' ' + a.name)}</option>`).join('');
    xferEl.innerHTML = `<label class="cap-xfer__side"><span class="cap-label">Từ ví</span><select class="select" data-from>${opt(draft.accountId)}</select></label>
      <span class="cap-xfer__arrow" aria-hidden="true">→</span>
      <label class="cap-xfer__side"><span class="cap-label">Đến ví</span><select class="select" data-to>${opt(draft.toAccountId)}</select></label>`;
    xferEl.querySelector('[data-from]').addEventListener('change', (e) => { draft.accountId = e.target.value; refresh(); });
    xferEl.querySelector('[data-to]').addEventListener('change', (e) => { draft.toAccountId = e.target.value; refresh(); });
  }

  // ---------- Số tiền ----------
  function showAmount() {
    const v = Number(draft.amount) || 0;
    if (amtCtl) amtCtl.set(v); else amt.value = v ? nf.format(v) : '';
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
  function amountChanged() {
    if (draft.split) draft.split = resplit(draft.split, Number(draft.amount) || 0);
    renderAmtChips(); renderPills(); refresh();
  }
  // 2.2: ô tiền dùng chung — sửa được ở chữ số bất kỳ, con trỏ không nhảy về cuối
  const amtCtl = attachMoneyInput(amt, {
    host: amtWrap,
    onChange: (n) => {
      draft.amount = n || null;
      fitAmount();
      if (draft.amount) answered.add('amount');
      amountChanged();
    },
  });
  amt.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); amt.blur(); } });
  amt.addEventListener('focus', () => amtWrap.classList.add('is-focus'));
  amt.addEventListener('blur', () => amtWrap.classList.remove('is-focus'));
  amtWrap.addEventListener('click', (e) => { if (e.target !== amt) amt.focus(); });

  function renderAmtChips() {
    const show = (asks.includes('amount') && !answered.has('amount')) || (draft.amount && draft.amount < 1000);
    amtChips.hidden = !show;
    if (!show) { amtChips.innerHTML = ''; return; }
    const n = Number(draft.amount) || 0;
    const opts = n > 0 && n < 1000 ? [n * 1000, n * 1e6] : [20000, 50000, 100000, 200000, 500000, 1000000];
    amtChips.innerHTML = opts.map((v) => `<button type="button" class="chip" data-v="${v}">${moneyShort(v)}</button>`).join('');
    amtChips.querySelectorAll('[data-v]').forEach((c) => c.addEventListener('click', () => {
      draft.amount = Number(c.dataset.v); answered.add('amount'); showAmount();
      amtWrap.classList.remove('is-pop'); void amtWrap.offsetWidth; amtWrap.classList.add('is-pop');
      ui.vibrate(6); amountChanged();
    }));
  }

  // ---------- Hạng mục: 1 đang chọn + 3 khả dĩ + "Khác" ----------
  // hạng mục đang hiện (đã sắp xếp); hạng mục ẩn chỉ hiện khi đang là hạng mục của khoản này
  const pickList = (kind) => store.categories(kind).filter((c) => !c.hidden || c.id === draft.categoryId);
  function candidateCats(kind) {
    const list = pickList(kind);
    const ids = [];
    const push = (id) => { if (id && !ids.includes(id) && list.some((c) => c.id === id)) ids.push(id); };
    push(draft.categoryId); push(originalCat);
    (meta.cands || []).forEach(push);
    // hạng mục hay dùng gần đây
    try {
      const cnt = {};
      store.transactions({ type: kind }).slice(0, 200).forEach((t) => { cnt[t.categoryId] = (cnt[t.categoryId] || 0) + 1; });
      Object.entries(cnt).sort((a, b) => b[1] - a[1]).forEach(([id]) => push(id));
    } catch { /* bỏ qua */ }
    list.forEach((c) => push(c.id));
    return ids.slice(0, 4).map((id) => store.category(id));
  }
  function catBtn(c) {
    return `<button type="button" class="cap-cat${c.id === draft.categoryId ? ' is-active' : ''}" role="radio" aria-checked="${c.id === draft.categoryId}" data-cat="${escapeHTML(c.id)}">
      <span class="cap-cat__ic">${escapeHTML(c.icon || '•')}</span><span class="cap-cat__name">${escapeHTML(c.name)}</span></button>`;
  }
  function pickCat(id) {
    if (id === 'tiet-kiem') { setType('de-danh'); return; }
    draft.categoryId = id;
    const c = store.category(id);
    if (c && c.kind !== draft.type) { draft.type = c.kind; renderType(); }
    answered.add('category'); touch('categoryId');
    ui.vibrate(6);
    reguess();
    renderCats(); renderPills(); refresh();
  }
  function renderCats() {
    if (draft.type === 'chuyen') return;
    const kind = draft.type || 'chi';
    catsEl.innerHTML = candidateCats(kind).filter(Boolean).map(catBtn).join('');
    catsEl.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => pickCat(b.dataset.cat)));
    renderSpread();
  }
  $('[data-allcats]').addEventListener('click', () => {
    const kind = draft.type === 'thu' ? 'thu' : 'chi';
    const s = ui.sheet({ title: 'Chọn hạng mục', content: `<div class="cap-cats cap-cats--all" role="radiogroup" aria-label="Tất cả hạng mục">${pickList(kind).map(catBtn).join('')}
      <button type="button" class="cap-cat cap-cat--new" data-newcat><span class="cap-cat__ic">${ui.icon('plus', 20)}</span><span class="cap-cat__name">Hạng mục mới</span></button></div>
      <button type="button" class="btn btn--ghost btn--block cap-cats__manage" data-managecats>Sửa, ẩn, sắp xếp hạng mục</button>` });
    s.el.classList.add('cap-picker');
    s.body.querySelectorAll('[data-cat]').forEach((b) => b.addEventListener('click', () => { s.close(); pickCat(b.dataset.cat); }));
    // 2.2: tạo nhanh hạng mục ngay trong thẻ xác nhận, tạo xong chọn luôn
    s.body.querySelector('[data-newcat]').addEventListener('click', async () => {
      const m = await import('./category-editor.js');
      m.openCategoryEditor(ctx, { kind, onSaved: (c) => { s.close(); pickCat(c.id); } });
    });
    s.body.querySelector('[data-managecats]').addEventListener('click', async () => {
      const m = await import('./category-editor.js');
      s.close();
      m.openCategoriesManager(ctx, { kind, onChanged: () => renderCats() });
    });
  });

  // ---------- Hàng "viên" chi tiết ----------
  const isChi = () => draft.type === 'chi';
  const FIELDS = [
    { f: 'forWho', label: 'Chi cho', ghost: 'Cho ai', when: () => isChi() && (members.length > 1 || (draft.forWho && draft.forWho !== 'me')),
      value: () => draft.forWho && whoName(draft.forWho), icon: () => whoIcon(draft.forWho) },
    { f: 'necessity', label: 'Mức cần thiết', ghost: 'Mức cần thiết', when: isChi,
      value: () => NECESSITY.find((n) => n.id === draft.necessity)?.name, icon: () => NECESSITY.find((n) => n.id === draft.necessity)?.icon || '🟢' },
    { f: 'place', label: 'Nơi chi', ghost: 'Nơi chi', when: () => draft.type !== 'chuyen' && draft.type !== 'de-danh', value: () => draft.place, icon: () => '🏪' },
    { f: 'accountId', label: 'Ví', when: () => draft.type !== 'chuyen' && accounts.length > 0,
      value: () => accounts.find((a) => a.id === draft.accountId)?.name, icon: () => accounts.find((a) => a.id === draft.accountId)?.icon || '💳' },
    { f: 'when', label: 'Thời gian', when: () => true, value: () => `${dateLabel(draft.date)}${draft.time ? ' ' + draft.time : ''}`, icon: () => '🕒' },
    { f: 'repeat', label: 'Lặp lại', ghost: 'Lặp lại', when: () => draft.type !== 'chuyen',
      value: () => (draft.repeat ? repeatLabel(draft.repeat) : draft.recurringId ? (store.recurring?.(draft.recurringId)?.name || 'Định kỳ') : null), icon: () => '🔁' },
    { f: 'tags', label: 'Thẻ', ghost: 'Thẻ', when: () => true, value: () => (draft.tags?.length ? draft.tags.map((t) => '#' + t).join(' ') : null), icon: () => '' },
    { f: 'split', label: 'Chia tiền', ghost: 'Chia tiền', when: isChi, value: () => (draft.split ? (draft.split.mine === 0 ? 'Trả hộ' : `Phần mình ${moneyShort(draft.split.mine)}`) : null), icon: () => '➗' },
    { f: 'goalId', label: 'Mục tiêu', ghost: 'Mục tiêu', when: () => (store.goals?.({ status: 'active' }) || []).length > 0 && draft.type === 'chi',
      value: () => (draft.goalId ? store.goal?.(draft.goalId)?.title : null), icon: () => store.goal?.(draft.goalId)?.icon || '🎯' },
    { f: 'mood', label: 'Cảm xúc', ghost: 'Cảm xúc', when: () => isChi() && !!settings.trackMood,
      value: () => MOODS.find((m) => m.id === draft.mood)?.name, icon: () => MOODS.find((m) => m.id === draft.mood)?.icon || '😊' },
    { f: 'planned', label: 'Dự định', ghost: 'Dự định', when: isChi, detailOnly: true,
      value: () => (draft.planned === true ? 'Đã dự định' : draft.planned === false ? 'Ngẫu hứng' : null), icon: () => '🗓️' },
    { f: 'fixed', label: 'Cố định', ghost: 'Cố định', when: isChi, detailOnly: true,
      value: () => (draft.fixed === true ? 'Cố định' : draft.fixed === false ? 'Phát sinh' : null), icon: () => '📌' },
  ];
  const isAuto = (f) => (f === 'repeat' ? draft.auto.includes('recurringId') : draft.auto.includes(f));
  function pillHTML(d, { ghost = false } = {}) {
    const v = d.value();
    if (ghost) return `<button type="button" class="chip cap-pill cap-pill--ghost" data-pill="${d.f}" aria-label="Thêm ${d.label.toLowerCase()}">＋ ${escapeHTML(d.ghost)}</button>`;
    const auto = isAuto(d.f);
    const hint = auto ? (meta.src?.[d.f] === 'history' && (meta.conf?.[d.f] ?? 1) < 0.7 ? ', như lần trước' : ', Kipi đoán') : '';
    const ic = d.icon();
    return `<button type="button" class="chip cap-pill" aria-pressed="true" data-pill="${d.f}" aria-label="${escapeHTML(`${d.label}: ${v}${hint}`)}">${ic ? `<span aria-hidden="true">${escapeHTML(ic)}</span>` : ''}<span class="cap-pill__v">${escapeHTML(v)}</span>${auto ? '<span class="cap-pill__spark" aria-hidden="true">✨</span>' : ''}</button>`;
  }
  function renderPills() {
    const shown = FIELDS.filter((d) => d.when());
    const rank = (d) => (['accountId', 'when'].includes(d.f) ? 2 : isAuto(d.f) ? 1 : 0);
    const withVal = shown.filter((d) => !d.detailOnly && d.value()).map((d, i) => [d, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(([d]) => d);
    const ghosts = isChi() ? shown.filter((d) => ['forWho', 'necessity', 'place'].includes(d.f) && !d.value()).slice(0, 2) : [];
    pillsEl.innerHTML = withVal.map((d) => pillHTML(d)).join('') + ghosts.map((d) => pillHTML(d, { ghost: true })).join('')
      + `<button type="button" class="chip cap-pill cap-pill--ghost" data-details aria-label="Thêm chi tiết">＋ Chi tiết</button>`;
    pillsEl.querySelectorAll('[data-pill]').forEach((b) => b.addEventListener('click', () => openPicker(b.dataset.pill)));
    pillsEl.querySelector('[data-details]').addEventListener('click', openDetails);
  }

  function openDetails() {
    const rows = FIELDS.filter((d) => d.when());
    const s = ui.sheet({
      title: 'Chi tiết khoản này',
      content: `<ul class="list cap-detail">${rows.map((d) => {
        const v = d.value();
        return `<li><button type="button" class="row row--tap" data-f="${d.f}" aria-label="${escapeHTML(d.label + ': ' + (v || 'chưa có'))}">
          <span class="row__icon" aria-hidden="true">${escapeHTML(d.icon() || '#')}</span>
          <span class="row__main"><span class="row__title">${escapeHTML(d.label)}</span><span class="row__sub">${escapeHTML(v || 'Chưa có')}${isAuto(d.f) && v ? ' · ✨ Kipi đoán' : ''}</span></span>
          <span class="cap-detail__go" aria-hidden="true">${ui.icon('chevron', 16)}</span></button></li>`;
      }).join('')}</ul>
      ${canTransfer && !editTx && draft.type !== 'chuyen' ? `<button type="button" class="btn btn--ghost btn--block" data-xferbtn>⇄ Đây là chuyển tiền giữa 2 ví</button>` : ''}
      ${raw ? `<p class="cap-raw">Câu gốc: “${escapeHTML(raw.length > 200 ? raw.slice(0, 200) + '…' : raw)}”</p>` : ''}`,
    });
    s.el.classList.add('cap-picker');
    s.body.querySelector('[data-xferbtn]')?.addEventListener('click', () => {
      s.close();
      const seg = box.querySelector('.cap-type');
      if (!seg.querySelector('[data-type="chuyen"]')) {
        seg.insertAdjacentHTML('beforeend', '<button type="button" data-type="chuyen">Chuyển ví</button>');
        seg.classList.add('cap-type--4');
        seg.querySelector('[data-type="chuyen"]').addEventListener('click', () => setType('chuyen'));
      }
      setType('chuyen');
    });
    s.body.querySelectorAll('[data-f]').forEach((b) => b.addEventListener('click', () => { s.close(); setTimeout(() => openPicker(b.dataset.f), 120); }));
  }

  // ---------- Picker cho từng trường (sheet thấp) ----------
  function chipsHTML(opts, cur) {
    return `<div class="chips cap-picker__chips">${opts.map((o, i) => `<button type="button" class="chip" aria-pressed="${JSON.stringify(o.v) === JSON.stringify(cur)}" data-i="${i}">${o.ic ? `<span aria-hidden="true">${escapeHTML(o.ic)}</span>` : ''}${escapeHTML(o.label)}</button>`).join('')}</div>`;
  }
  function setField(f, v) {
    draft[f] = v; touch(f);
    if (f === 'necessity' && v === 'boc-dong') { draft.planned = false; touch('planned'); }
    if (f === 'planned' && v === false && isChi()) { draft.necessity = 'boc-dong'; touch('necessity'); }
    renderPills(); refresh();
  }
  function simplePicker(title, opts, cur, onPick, extraHTML = '') {
    const s = ui.sheet({ title, content: chipsHTML(opts, cur) + extraHTML });
    s.el.classList.add('cap-picker');
    s.body.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => { onPick(opts[+b.dataset.i].v); ui.vibrate(6); s.close(); }));
    return s;
  }
  function openPicker(f) {
    if (f === 'forWho') {
      const opts = [{ v: 'me', label: 'Mình', ic: '🙂' }, ...members.filter((m) => !m.isSelf).map((m) => ({ v: m.id, label: m.name, ic: whoIcon(m.id) })),
        { v: 'ca-nha', label: 'Cả nhà', ic: '🏠' }, { v: 'khac', label: 'Người khác', ic: '👤' }, { v: null, label: 'Chưa rõ' }];
      const s = simplePicker('Khoản này cho ai?', opts, draft.forWho, (v) => setField('forWho', v),
        `<a class="cap-picker__link" href="#/members?new=1" data-addmem>＋ Thêm thành viên gia đình</a>`);
      s.body.querySelector('[data-addmem]')?.addEventListener('click', () => { s.close(); onClose(); });
      return;
    }
    if (f === 'necessity') {
      const s = ui.sheet({ title: 'Mức cần thiết', content: `<ul class="list cap-detail">${[...NECESSITY, { id: null, name: 'Chưa rõ', icon: '⚪', hint: 'Để sau' }].map((n, i) => `
        <li><button type="button" class="row row--tap" data-i="${i}" aria-pressed="${draft.necessity === n.id}"><span class="row__icon" aria-hidden="true">${n.icon}</span>
        <span class="row__main"><span class="row__title">${escapeHTML(n.name)}</span><span class="row__sub">${escapeHTML(n.hint)}</span></span>
        ${draft.necessity === n.id ? `<span class="cap-detail__go">${ui.icon('check', 18)}</span>` : ''}</button></li>`).join('')}</ul>` });
      s.el.classList.add('cap-picker');
      const list = [...NECESSITY.map((n) => n.id), null];
      s.body.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => { setField('necessity', list[+b.dataset.i]); s.close(); }));
      return;
    }
    if (f === 'place') {
      const s = ui.sheet({ title: 'Nơi chi', content: `<input class="input" data-q placeholder="VD: Winmart, Highlands…" value="${escapeHTML(draft.place || '')}" autocomplete="off" enterkeyhint="done" aria-label="Nơi chi">
        <div class="chips cap-picker__chips" data-sug></div>
        <div class="sheet__actions"><button class="btn btn--primary btn--block" data-ok>Xong</button>${draft.place ? '<button class="btn btn--ghost btn--block" data-clear>Bỏ nơi chi</button>' : ''}</div>` });
      s.el.classList.add('cap-picker');
      const q = s.body.querySelector('[data-q]');
      const sug = s.body.querySelector('[data-sug]');
      const drawSug = () => {
        const list = store.places ? store.places({ q: q.value.trim(), limit: 6 }) : [];
        sug.innerHTML = list.map((p) => `<button type="button" class="chip" data-p="${escapeHTML(p.name)}">${escapeHTML(p.name)} <span class="muted">${p.count}</span></button>`).join('');
        sug.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => { setField('place', b.dataset.p); s.close(); }));
      };
      q.addEventListener('input', drawSug); drawSug();
      const ok = () => { setField('place', q.value.trim() || null); s.close(); };
      q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ok(); } });
      s.body.querySelector('[data-ok]').addEventListener('click', ok);
      s.body.querySelector('[data-clear]')?.addEventListener('click', () => { setField('place', null); s.close(); });
      setTimeout(() => { try { q.focus({ preventScroll: true }); } catch { /* bỏ qua */ } }, 250);
      return;
    }
    if (f === 'accountId') {
      simplePicker(draft.type === 'thu' ? 'Tiền vào ví nào?' : draft.type === 'de-danh' ? 'Lấy từ ví nào?' : 'Trả từ ví nào?', accounts.map((a) => ({ v: a.id, label: a.name, ic: a.icon })), draft.accountId, (v) => setField('accountId', v));
      return;
    }
    if (f === 'when') { openWhen(); return; }
    if (f === 'repeat') { openRepeat(); return; }
    if (f === 'tags') { openTags(); return; }
    if (f === 'split') { openSplit(); return; }
    if (f === 'goalId') {
      const gs = store.goals?.({ status: 'active' }) || [];
      simplePicker('Để dành cho mục tiêu nào?', [...gs.map((g) => ({ v: g.id, label: g.title, ic: g.icon })), { v: null, label: 'Không' }], draft.goalId, (v) => setField('goalId', v));
      return;
    }
    if (f === 'mood') {
      simplePicker('Lúc chi bạn thấy thế nào?', [...MOODS.map((m) => ({ v: m.id, label: m.name, ic: m.icon })), { v: null, label: 'Không ghi' }], draft.mood, (v) => setField('mood', v));
      return;
    }
    if (f === 'planned') {
      simplePicker('Khoản này có trong dự định không?', [{ v: true, label: 'Đã dự định' }, { v: false, label: 'Ngẫu hứng' }, { v: null, label: 'Chưa rõ' }], draft.planned, (v) => setField('planned', v));
      return;
    }
    if (f === 'fixed') {
      simplePicker('Cố định hay phát sinh?', [{ v: true, label: 'Cố định (lặp lại, khó cắt)' }, { v: false, label: 'Phát sinh / linh hoạt' }], draft.fixed, (v) => setField('fixed', v));
    }
  }

  function openWhen() {
    const t0 = today(), t1 = yesterday();
    const s = ui.sheet({ title: 'Thời gian', content: `<div class="chips cap-picker__chips">
        <button type="button" class="chip" aria-pressed="${draft.date === t0}" data-day="${t0}">Hôm nay</button>
        <button type="button" class="chip" aria-pressed="${draft.date === t1}" data-day="${t1}">Hôm qua</button></div>
      <div class="cap-when2"><label class="field"><span class="field-label">Ngày</span><input class="input" type="date" data-date value="${escapeHTML(draft.date)}" max="${t0}"></label>
      <label class="field"><span class="field-label">Giờ</span><input class="input" type="time" data-time value="${escapeHTML(draft.time || '')}"></label></div>
      <div class="sheet__actions"><button class="btn btn--primary btn--block" data-ok>Xong</button></div>` });
    s.el.classList.add('cap-picker');
    const di = s.body.querySelector('[data-date]'), ti = s.body.querySelector('[data-time]');
    s.body.querySelectorAll('[data-day]').forEach((b) => b.addEventListener('click', () => { draft.date = b.dataset.day; renderPills(); refresh(); s.close(); }));
    s.body.querySelector('[data-ok]').addEventListener('click', () => { if (di.value) draft.date = di.value; draft.time = ti.value || draft.time; renderPills(); refresh(); s.close(); });
  }

  function openRepeat() {
    if (draft.recurringId && !draft.repeat) {
      const r = store.recurring?.(draft.recurringId);
      const s = ui.sheet({ title: 'Khoản định kỳ', content: `<p class="muted small">Khoản này đã gắn với <b>${escapeHTML(r?.name || 'khoản định kỳ')}</b>${r ? ` (${escapeHTML(repeatLabel(r))})` : ''}. Kỳ này sẽ được đánh dấu đã trả.</p>
        <div class="sheet__actions"><button class="btn btn--primary btn--block" data-ok>Giữ</button><button class="btn btn--ghost btn--block" data-unlink>Không phải khoản này</button></div>` });
      s.el.classList.add('cap-picker');
      s.body.querySelector('[data-ok]').addEventListener('click', () => { touch('recurringId'); renderPills(); s.close(); });
      s.body.querySelector('[data-unlink]').addEventListener('click', () => { draft.recurringId = null; touch('recurringId'); renderPills(); refresh(); s.close(); });
      return;
    }
    if (editTx) { ui.toast('Đặt lặp lại cho khoản cũ ở màn Khoản định kỳ nhé'); return; }
    const cur = draft.repeat;
    const d0 = new Date(draft.date || today());
    const s = ui.sheet({ title: 'Khoản này có lặp lại không?', content: `${chipsHTML([{ v: null, label: 'Không' }, ...FREQS.map((x) => ({ v: x.id, label: x.name }))], cur?.freq ?? null)}
      <label class="field cap-repeat-day" ${cur && cur.freq !== 'week' ? '' : 'hidden'}><span class="field-label">Vào ngày (1–31)</span>
        <input class="input" type="number" inputmode="numeric" min="1" max="31" data-day value="${cur?.day ?? (draft.date ? Number(draft.date.slice(8, 10)) : d0.getDate())}"></label>
      <p class="hint">Bấm Lưu thì Kipi tạo khoản định kỳ và nhắc bạn trước hạn.</p>
      <div class="sheet__actions"><button class="btn btn--primary btn--block" data-ok>Xong</button></div>` });
    s.el.classList.add('cap-picker');
    let freq = cur?.freq ?? null;
    const dayWrap = s.body.querySelector('.cap-repeat-day');
    const dayIn = s.body.querySelector('[data-day]');
    s.body.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => {
      const opts = [null, ...FREQS.map((x) => x.id)];
      freq = opts[+b.dataset.i];
      s.body.querySelectorAll('[data-i]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      dayWrap.hidden = !freq || freq === 'week';
    }));
    s.body.querySelector('[data-ok]').addEventListener('click', () => {
      const day = Math.min(31, Math.max(1, Number(dayIn.value) || 1));
      draft.repeat = freq ? (freq === 'week' ? { freq } : { freq, day }) : null;
      if (draft.repeat) { draft.recurringId = null; draft.fixed = true; }
      touch('repeat'); renderPills(); refresh(); s.close();
    });
  }

  function openTags() {
    const known = store.tags ? store.tags().slice(0, 12).map((t) => t.name) : [];
    const all = [...new Set([...(draft.tags || []), ...known, ...(settings.activeTag ? [settings.activeTag] : [])])];
    const s = ui.sheet({ title: 'Gắn thẻ', content: `<div class="chips cap-picker__chips" data-tagchips></div>
      <input class="input" data-new placeholder="Thẻ mới, VD: tet-2027" autocomplete="off" enterkeyhint="done" aria-label="Thẻ mới">
      <p class="hint">Gom chi phí một chuyến đi, một dịp (Tết, đám cưới…) để xem tổng.</p>
      <div class="sheet__actions"><button class="btn btn--primary btn--block" data-ok>Xong</button></div>` });
    s.el.classList.add('cap-picker');
    const sel = new Set(draft.tags || []);
    const box2 = s.body.querySelector('[data-tagchips]');
    const draw = () => {
      box2.innerHTML = all.map((t) => `<button type="button" class="chip" aria-pressed="${sel.has(t)}" data-t="${escapeHTML(t)}">#${escapeHTML(t)}</button>`).join('');
      box2.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { const t = b.dataset.t; if (sel.has(t)) sel.delete(t); else sel.add(t); draw(); }));
    };
    draw();
    const nw = s.body.querySelector('[data-new]');
    const addNew = () => {
      const t = nw.value.trim().toLowerCase().replace(/^#/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (t) { if (!all.includes(t)) all.unshift(t); sel.add(t); nw.value = ''; draw(); }
    };
    nw.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addNew(); } });
    s.body.querySelector('[data-ok]').addEventListener('click', () => { addNew(); setField('tags', [...sel]); s.close(); });
  }

  function openSplit() {
    const total = Math.round(Number(draft.amount) || 0);
    if (!total) { ui.toast('Nhập số tiền trước rồi chia nhé'); return; }
    let kind = !draft.split ? 'none' : draft.split.mine === 0 ? 'ho' : 'even';
    let n = draft.split && draft.split.mine !== 0 ? draft.split.people.length + 1 : 2;
    let names = draft.split ? draft.split.people.map((p) => p.name).filter((x) => !/^Người \d+$/.test(x)).join(', ') : '';
    const s = ui.sheet({ title: 'Chia tiền', content: `<div class="segmented" role="group" aria-label="Cách chia">
        <button type="button" data-k="none">Không chia</button><button type="button" data-k="even">Chia đều</button><button type="button" data-k="ho">Trả hộ</button></div>
      <div class="cap-split" data-body></div>
      <div class="sheet__actions"><button class="btn btn--primary btn--block" data-ok>Xong</button></div>` });
    s.el.classList.add('cap-picker');
    const body = s.body.querySelector('[data-body]');
    const draw = () => {
      s.body.querySelectorAll('[data-k]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === kind)));
      if (kind === 'none') { body.innerHTML = `<p class="hint">Cả ${money(total)} tính là chi của mình.</p>`; return; }
      body.innerHTML = `${kind === 'even' ? `<div class="cap-split__n"><span>Số người (cả mình)</span>
          <span class="cluster"><button type="button" class="icon-btn" data-dec aria-label="Bớt 1 người">−</button><b class="num" data-n>${n}</b><button type="button" class="icon-btn" data-inc aria-label="Thêm 1 người">＋</button></span></div>` : ''}
        <label class="field"><span class="field-label">${kind === 'ho' ? 'Trả hộ ai?' : 'Chia với ai? (cách nhau dấu phẩy)'}</span>
          <input class="input" data-names value="${escapeHTML(names)}" placeholder="${kind === 'ho' ? 'VD: chị Hà' : 'VD: Lan, Hà'}" autocomplete="off"></label>
        <p class="cap-split__sum">Phần của mình: <b class="money">${money(kind === 'ho' ? 0 : Math.round(total / n))}</b> · người khác nợ lại <b class="money">${money(kind === 'ho' ? total : total - Math.round(total / n))}</b></p>`;
      body.querySelector('[data-names]').addEventListener('input', (e) => { names = e.target.value; });
      body.querySelector('[data-dec]')?.addEventListener('click', () => { n = Math.max(2, n - 1); draw(); });
      body.querySelector('[data-inc]')?.addEventListener('click', () => { n = Math.min(20, n + 1); draw(); });
    };
    s.body.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => { kind = b.dataset.k; draw(); }));
    draw();
    s.body.querySelector('[data-ok]').addEventListener('click', () => {
      const nm = names.split(/,|\svà\s/).map((x) => x.trim()).filter(Boolean);
      const sp = kind === 'none' ? null : splitFrom(kind === 'ho' ? { onBehalf: true, names: nm } : { people: n, names: nm }, total);
      setField('split', sp); s.close();
    });
  }

  // ---------- Ghi chú ----------
  noteEl.value = draft.note || '';
  noteEl.addEventListener('input', () => { draft.note = noteEl.value; });
  noteEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); noteEl.blur(); } });

  // ---------- Khoản thu khớp nguồn thu: "✓ Lương anh Tuấn · kỳ 10/1 · Bỏ khớp" ----------
  function incomeWho(inc) {
    const id = inc.memberId || 'me';
    if (id === 'me') return 'Tôi';
    if (id === 'ca-nha') return 'Cả nhà';
    return store.member?.(id)?.name || inc.name || 'Người khác';
  }
  function incomeById(id) {
    if (!id) return null;
    try { if (typeof store.income === 'function') { const x = store.income(id); if (x) return x; } } catch { /* bỏ qua */ }
    return ((store.profile?.() || {}).incomes || []).find((x) => x.id === id) || null;
  }
  function renderMatch() {
    const inc = draft.type === 'thu' ? incomeById(draft.incomeId) : null;
    // lãi đầu tư đã chốt: thu thêm, không cần nguồn, không vào dự báo (V2 §2.1 f)
    if (!inc && draft.type === 'thu' && draft.extra && draft.incomeKindHint === 'lai-dau-tu') {
      matchEl.hidden = false;
      matchEl.innerHTML = '<span class="cap-match__chip cap-match__chip--extra"><span aria-hidden="true">🎁</span><span class="cap-match__t">Thu thêm · không tính vào tiền chi hằng tháng</span></span>';
      return;
    }
    matchEl.hidden = !inc;
    if (!inc) { matchEl.innerHTML = ''; return; }
    const d = draft.incomeDue;
    matchEl.innerHTML = `<span class="cap-match__chip"><span aria-hidden="true">✓</span><span class="cap-match__t">${escapeHTML(inc.name || 'Nguồn thu')}${d ? ` · kỳ ${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}` : ''}</span></span>
      ${editTx ? '' : '<button type="button" class="cap-match__x" data-unmatch>Bỏ khớp</button>'}`;
    matchEl.querySelector('[data-unmatch]')?.addEventListener('click', () => {
      draft.incomeId = null; draft.incomeDue = null; incomeUnlinked = true; touch('incomeId'); ui.vibrate(6); renderMatch(); refresh();
    });
  }

  // ---------- Hạn mức: 1 dòng, lấy hũ / ngân sách nặng nhất ----------
  let limitOpen = false;
  function limitItems() {
    if (draft.type !== 'chi' || !draft.categoryId || !(Number(draft.amount) > 0)) return [];
    let r = null;
    const p = { ...draft, id: editTx?.id, amount: Number(draft.amount) || 0 };
    try { r = store.checkLimit(p); } catch (e) { console.warn(e); }
    if (!r) return [];
    const eff = draft.split ? draft.split.mine : p.amount;
    const items = [];
    if (!r.noLimit && r.limit) items.push({ name: `hũ ${r.bucketName}`, limit: r.limit, after: r.spentAfter, before: r.spentBefore, remaining: r.remaining, over: r.over });
    (r.limits || []).forEach((l) => { if (l.limit) items.push({ name: l.name, limit: l.limit, after: l.spentAfter, before: l.spentAfter - eff, remaining: l.remaining, over: l.over }); });
    return items.sort((a, b) => b.after / b.limit - a.after / a.limit);
  }
  function limitLine(it) {
    const ratio = it.after / it.limit;
    const level = it.over ? 'over' : ratio >= 0.85 ? 'warn' : 'ok';
    const name = escapeHTML(it.name);
    const text = it.over ? `Vượt ${moneyShort(-it.remaining)} · ${name}` : level === 'warn' ? `Sắp chạm · còn ${moneyShort(it.remaining)} · ${name}` : `Còn ${moneyShort(it.remaining)} · ${name}`;
    return { level, text, ratio };
  }
  function renderLimit() {
    const items = limitItems();
    if (!items.length) { limitEl.hidden = true; return; }
    limitEl.hidden = false;
    const top = items[0];
    const { level, text, ratio } = limitLine(top);
    const before = Math.min(100, (Math.max(0, top.before) / top.limit) * 100);
    const after = Math.min(100, ratio * 100);
    limitEl.className = `cap-limit cap-limit--${level}`;
    limitEl.setAttribute('aria-expanded', String(limitOpen));
    limitEl.setAttribute('aria-label', `Hạn mức: ${text.replace(/<[^>]+>/g, '')}${items.length > 1 ? `. Chạm để xem ${items.length} hạn mức` : ''}`);
    limitEl.innerHTML = `<span class="badge badge--${level}">${level === 'ok' ? '✓' : level === 'warn' ? '!' : '⚠︎'} ${text}${items.length > 1 ? ` <span class="cap-limit__more">+${items.length - 1}</span>` : ''}</span>
      <span class="cap-limit__bar" aria-hidden="true"><span class="cap-limit__before" style="width:${before}%"></span><span class="cap-limit__this" style="left:${before}%;width:${Math.max(0, after - before)}%"></span></span>
      ${limitOpen && items.length > 1 ? `<span class="cap-limit__all">${items.slice(1).map((it) => { const l = limitLine(it); return `<span class="cap-limit__row cap-limit__row--${l.level}">${l.text}</span>`; }).join('')}</span>` : ''}`;
  }
  limitEl.addEventListener('click', () => { limitOpen = !limitOpen; renderLimit(); });

  // ---------- Câu hỏi bắt buộc (bản 1) ----------
  function currentAsk() {
    for (const k of asks) {
      if (answered.has(k)) continue;
      if (k === 'amount' && draft.amount) continue;
      if (k === 'category' && (draft.categoryId || draft.type === 'chuyen')) continue;
      if (k === 'type' && draft.type) continue;
      return k;
    }
    return null;
  }

  // ---------- Câu hỏi tùy chọn: tối đa theo chế độ, không chặn Lưu ----------
  function skipped(id) { try { return !!store.questionSkipped?.(draft, id); } catch { return false; } }
  function pickQuestion() {
    const ok = (id) => !optDone.has(id) && !skipped(id);
    // NT-26: đã gắn sẵn khoản định kỳ khớp → hỏi 1 chạm (không tính vào giới hạn câu hỏi, không chặn Lưu)
    if (V2 && !editTx && meta.recMatch && ok('recMatch') && draft.recurringId === meta.recMatch.recurring.id && !touched.has('recurringId')) {
      const r = meta.recMatch.recurring;
      const due = meta.recMatch.due;
      const monthly = (r.freq || 'month') === 'month' && Math.max(1, Number(r.interval) || 1) === 1 && !(r.days || []).length;
      const when = due ? (r.freq === 'week' ? ` (hạn ${dateLabel(due)})` : monthly ? ` tháng ${Number(due.slice(5, 7))}` : ` kỳ ${Number(due.slice(8, 10))}/${Number(due.slice(5, 7))}`) : ' kỳ này';
      return { id: 'recMatch', free: true, q: `Đánh dấu đã đóng ${r.name}${when}?`, opts: [{ v: true, label: 'Đã đóng', ic: '✓' }, { v: false, label: 'Không phải khoản này' }],
        apply: (v) => { if (!v) draft.recurringId = null; touch('recurringId'); renderPills(); } };
    }
    // Khoản thu hòa điểm giữa 2 nguồn (cùng số tiền, cùng ngày): hỏi 1 chạm "Lương của ai?"
    if (!editTx && draft.type === 'thu' && meta.incTie && !draft.incomeId && !incomeUnlinked && ok('incTie')) {
      const allLuong = meta.incTie.every((c) => ['luong', undefined, null].includes(c.income.incomeKind) && (c.income.categoryId || 'luong') === 'luong');
      return { id: 'incTie', free: true, q: `${allLuong ? 'Lương' : 'Khoản thu này'} của ai?`,
        opts: meta.incTie.map((c, i) => ({ v: i, label: incomeWho(c.income), ic: whoIcon(c.income.memberId || 'me') })),
        apply: (i) => { const c = meta.incTie[i]; draft.incomeId = c.income.id; draft.incomeDue = c.due; if (c.income.memberId) draft.forWho = c.income.memberId; renderMatch(); } };
    }
    if (!V2 || optShown >= qLimit || draft.type !== 'chi' || !draft.categoryId) return null;
    // 1. chi cho ai
    if (ok('forWho') && !touched.has('forWho') && members.length >= 2) {
      const catOk = ASK_WHO_CATS.includes(draft.categoryId) && (draft.categoryId !== 'con-cai' || kids.length > 1);
      const low = !draft.forWho || (meta.conf.forWho ?? (draft.auto.includes('forWho') ? 0.3 : 1)) < 0.6;
      // "cho 2 đứa": hỏi con nào kể cả khi luật đoán đã điền sẵn (VD hiếu hỉ → Người khác)
      if ((meta.childAmbiguous && kids.length > 1 && (!draft.forWho || draft.auto.includes('forWho') || !kids.some((k) => k.id === draft.forWho))) || (catOk && low)) {
        const opts = [...(meta.childAmbiguous ? [] : [{ v: 'me', label: 'Mình', ic: '🙂' }]),
          ...members.filter((m) => !m.isSelf && (!meta.childAmbiguous || m.relation === 'con')).slice(0, 4).map((m) => ({ v: m.id, label: m.name, ic: whoIcon(m.id) })),
          ...(meta.childAmbiguous ? [] : [{ v: 'ca-nha', label: 'Cả nhà', ic: '🏠' }, { v: 'khac', label: 'Khác', ic: '👤' }])];
        return { id: 'forWho', q: 'Khoản này cho ai?', opts, apply: (v) => setField('forWho', v) };
      }
    }
    // 2. dự định hay ngẫu hứng
    if (ok('planned') && draft.necessity === 'mong-muon' && draft.planned == null && Number(draft.amount) >= (Number(settings.askPlannedFrom) || 200000)) {
      return { id: 'planned', q: 'Mua theo dự định hay ngẫu hứng?', opts: [{ v: true, label: 'Đã dự định' }, { v: false, label: 'Ngẫu hứng' }], apply: (v) => setField('planned', v) };
    }
    // 3. mức cần thiết khi hạng mục mơ hồ và chưa có luật học
    if (ok('necessity') && VAGUE_NECESSITY_CATS.includes(draft.categoryId) && !touched.has('necessity') && !meta.parsed?.has('necessity')
      && (!draft.necessity || draft.auto.includes('necessity')) && meta.src.necessity !== 'history' && !(store.ruleCount?.(draft, 'necessity') > 0)) {
      return { id: 'necessity', q: 'Khoản này là…', opts: NECESSITY.slice(0, 3).map((n) => ({ v: n.id, label: n.name, ic: n.icon })), apply: (v) => setField('necessity', v) };
    }
    // 4. có lặp lại không
    const likely = LIKELY_RECURRING_CATS.includes(draft.categoryId) || (draft.categoryId === 'con-cai' && /học phí|hoc phi/i.test(draft.note || ''));
    if (ok('repeat') && likely && !draft.recurringId && !draft.repeat && !editTx) {
      const day = Number((draft.date || today()).slice(8, 10));
      return { id: 'repeat', q: 'Khoản này có lặp lại không?', opts: [{ v: 'month', label: 'Hằng tháng' }, { v: 'quarter', label: 'Hằng quý' }, { v: 'year', label: 'Hằng năm' }],
        apply: (v) => { draft.repeat = v ? { freq: v, day } : null; if (v) draft.fixed = true; touch('repeat'); renderPills(); refresh(); } };
    }
    // 5. cảm xúc (khi bật theo dõi)
    if (ok('mood') && settings.trackMood && ['mong-muon', 'boc-dong'].includes(draft.necessity) && !draft.mood && store.meta?.().moodAskedOn !== today()) {
      return { id: 'mood', q: 'Lúc chi bạn thấy thế nào?', opts: MOODS.map((m) => ({ v: m.id, label: m.name, ic: m.icon })),
        apply: (v) => { setField('mood', v); try { store.saveMeta?.({ moodAskedOn: today() }); } catch { /* bỏ qua */ } } };
    }
    return null;
  }

  let lastAskKey;
  function renderAsk() {
    const k = currentAsk();
    if (k) {
      curOpt = null;
      const key = 'req:' + k;
      if (key === lastAskKey) return;
      lastAskKey = key;
      const total = asks.length, idx = asks.indexOf(k) + 1;
      const q = { amount: 'Khoản này bao nhiêu tiền?', type: 'Khoản này là chi hay thu?', category: 'Khoản này thuộc mục nào?' }[k];
      titleEl.textContent = 'Mình cần hỏi thêm chút';
      askEl.hidden = false;
      askEl.className = 'cap-ask';
      askEl.innerHTML = `<div class="cap-ask__q"><span class="cap-ask__dot">?</span><span>${q}</span>${total > 1 ? `<span class="cap-ask__step">${idx}/${total}</span>` : ''}</div>
        ${k === 'type' ? `<div class="cap-ask__big">
          <button type="button" class="cap-big cap-big--chi" data-pick="chi"><span>💸</span>Khoản chi</button>
          <button type="button" class="cap-big cap-big--thu" data-pick="thu"><span>💰</span>Khoản thu</button>
          <button type="button" class="cap-big cap-big--save" data-pick="de-danh"><span>🐷</span>Để dành</button></div>` : ''}`;
      askEl.querySelectorAll('[data-pick]').forEach((b) => b.addEventListener('click', () => setType(b.dataset.pick)));
      askEl.classList.remove('is-in'); void askEl.offsetWidth; askEl.classList.add('is-in');
      box.classList.toggle('is-asking-type', k === 'type');
      if (k === 'amount') setTimeout(() => { try { amt.focus({ preventScroll: false }); } catch { /* bỏ qua */ } }, 320);
      if (k === 'category') setTimeout(() => $('[data-allcats]')?.click(), 250);
      return;
    }
    box.classList.remove('is-asking-type');
    titleEl.textContent = editTx ? 'Sửa khoản này' : 'Kiểm tra lại giúp mình';
    if (curOpt && !optDone.has(curOpt.id)) return; // câu đang hỏi giữ nguyên
    const q = pickQuestion();
    const key = q ? 'opt:' + q.id : null;
    if (key === lastAskKey) return;
    lastAskKey = key;
    curOpt = q;
    if (!q) { askEl.hidden = true; askEl.innerHTML = ''; return; }
    if (!q.free) optShown++;
    askEl.hidden = false;
    askEl.className = 'cap-ask cap-ask--opt';
    askEl.innerHTML = `<div class="cap-ask__q"><span>${escapeHTML(q.q)}</span>
        <button type="button" class="cap-ask__skip" data-skip>Bỏ qua</button></div>
      ${chipsHTML(q.opts, undefined)}`;
    const done = () => { optDone.add(q.id); curOpt = null; ui.vibrate(6); refresh(); };
    askEl.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => { q.apply(q.opts[+b.dataset.i].v); done(); }));
    askEl.querySelector('[data-skip]').addEventListener('click', () => {
      try { store.skipQuestion?.(draft, q.id); } catch { /* bỏ qua */ }
      if (q.id === 'mood') { try { store.saveMeta?.({ moodAskedOn: today() }); } catch { /* bỏ qua */ } }
      done();
    });
    askEl.classList.remove('is-in'); void askEl.offsetWidth; askEl.classList.add('is-in');
  }

  // ---------- Cập nhật chung ----------
  function canSave() {
    if (!(Number(draft.amount) > 0) || !draft.type) return false;
    if (draft.type === 'chuyen') return !!draft.accountId && !!draft.toAccountId && draft.accountId !== draft.toAccountId;
    return true;
  }
  function refresh() {
    renderMatch();
    renderAsk();
    renderLimit();
    const ok = canSave();
    saveBtn.disabled = !ok;
    if (againBtn) againBtn.disabled = !ok;
  }

  // ---------- Lưu / Xoá ----------
  function payload() {
    const base = {
      type: draft.type, amount: Math.round(Number(draft.amount) || 0), categoryId: draft.type === 'chuyen' ? null : draft.categoryId,
      note: (draft.note || '').trim(), purpose: draft.purpose || null, date: draft.date || today(), time: draft.time || nowHM(),
      accountId: draft.accountId, sourceId: draft.accountId,
    };
    if (!V2) return base;
    const chi = draft.type === 'chi';
    const sp = chi && draft.split ? { total: base.amount, mine: Math.min(base.amount, draft.split.mine), people: draft.split.people.map(({ name, memberId, amount, settled }) => ({ name, ...(memberId ? { memberId } : {}), amount, settled: !!settled })) } : null;
    if (draft.type === 'de-danh') {
      return { ...base, categoryId: 'tiet-kiem', goalId: draft.goalId || null, toAccountId: draft.toAccountId || null, place: null, tags: draft.tags || [],
        forWho: null, necessity: null, split: null, recurringId: draft.recurringId || null, spreadMonths: null, auto: (draft.auto || []).filter((f) => !touched.has(f)) };
    }
    return {
      ...base,
      spreadMonths: chi && Number(draft.spreadMonths) > 1 ? Number(draft.spreadMonths) : null,
      forWho: chi ? draft.forWho ?? null : null, necessity: chi ? draft.necessity ?? null : null,
      fixed: draft.fixed ?? null, planned: chi ? draft.planned ?? null : null, place: draft.place || null,
      tags: draft.tags || [], mood: chi ? draft.mood ?? null : null, split: sp, goalId: draft.goalId || null,
      recurringId: draft.recurringId || null, auto: (draft.auto || []).filter((f) => !touched.has(f)),
      ...(draft.type === 'thu' ? { incomeId: draft.incomeId || null, incomeDue: draft.incomeId ? draft.incomeDue || null : null, ...(incomeUnlinked ? { noIncomeMatch: true } : {}),
        ...(draft.incomeKindHint ? { incomeKindHint: draft.incomeKindHint } : {}), ...(draft.extra ? { extra: true } : {}) } : {}),
    };
  }
  /** NT-10: lưu thất bại (bộ nhớ đầy…) thì không báo "Đã ghi" — app.js hiện toast lỗi. */
  const saveFailed = () => { try { return !!store.lastSaveError?.(); } catch { return false; } };
  function toastText(p) {
    if (p.type === 'de-danh') {
      const g = p.goalId && store.goal?.(p.goalId);
      return `Đã để dành ${money(p.amount)}${g ? ' · ' + g.title : ''}`;
    }
    const cat = store.category(p.categoryId);
    const who = p.forWho && p.forWho !== 'me' ? whoName(p.forWho) : '';
    return `Đã ghi ${money(p.amount)}${cat ? ' · ' + cat.name : ''}${who ? ' · ' + who : ''}`;
  }
  function save(again) {
    if (!canSave()) {
      if (!Number(draft.amount)) { amt.focus(); amtWrap.classList.remove('is-shake'); void amtWrap.offsetWidth; amtWrap.classList.add('is-shake'); }
      return;
    }
    // khoản chỉ có số tiền: phải chọn hạng mục trước khi lưu (không tự gán)
    if (meta.noCatGuess && !draft.categoryId && (draft.type === 'chi' || draft.type === 'thu')) { $('[data-allcats]')?.click(); return; }
    const p = payload();
    if (editTx) {
      const patch = {};
      for (const [k, v] of Object.entries(p)) {
        if (k === 'auto') continue;
        if (JSON.stringify(v ?? null) !== JSON.stringify(editTx[k] ?? null) || touched.has(k) || (k === 'recurringId' && touched.has('repeat'))) patch[k] = v;
      }
      if (draft.type === 'chuyen') patch.toAccountId = draft.toAccountId;
      store.updateTransaction(editTx.id, patch);
      ui.vibrate(15);
      if (!saveFailed()) ui.toast(`Đã cập nhật ${money(p.amount)}`, { type: 'ok' });
      onSaved(false);
      return;
    }
    if (draft.type === 'chuyen') {
      const tx = store.transfer({ fromId: draft.accountId, toId: draft.toAccountId, amount: p.amount, date: p.date, note: p.note || 'Chuyển tiền' });
      ui.vibrate(15);
      const from = accounts.find((a) => a.id === draft.accountId)?.name, to = accounts.find((a) => a.id === draft.toAccountId)?.name;
      if (!saveFailed()) ui.toast(`Đã chuyển ${money(p.amount)} · ${from} → ${to}`, { type: 'ok', action: 'Hoàn tác', duration: 4500, onAction: () => { store.deleteTransaction(tx.id); ui.toast('Đã bỏ khoản vừa ghi'); } });
      onSaved(!!again);
      return;
    }
    const lim = p.type === 'chi' ? limitItems()[0] : null;
    const recBefore = V2 && store.recurrings ? store.recurrings().length : 0;
    if (V2 && draft.repeat && !draft.recurringId) p.repeat = draft.repeat;
    const guessed = {};
    Object.entries(meta.guessed || {}).forEach(([f, v]) => { guessed[f] = v; });
    let tx;
    try { tx = store.addTransaction({ ...p, input: input || 'text', raw: raw || '' }, V2 ? { guessed } : undefined); } catch (e) {
      console.warn(e); ui.toast('Chưa lưu được: số tiền không hợp lệ', { type: 'danger' }); return;
    }
    const createdRec = V2 && store.recurrings && store.recurrings().length > recBefore ? tx.recurringId : null;
    // bán cổ phiếu: phần vốn rút về là chuyển từ ví Đầu tư (không phải thu nhập)
    let capTx = null;
    if (p.type === 'thu' && meta.capitalBack > 0) {
      const inv = accounts.find((a) => a.kind === 'dau-tu' && a.id !== p.accountId);
      if (inv && p.accountId) { try { capTx = store.transfer({ fromId: inv.id, toId: p.accountId, amount: meta.capitalBack, date: p.date, note: 'Rút vốn đầu tư' }); } catch (e) { console.warn(e); } }
    }
    // store chưa có matchIncomeDue (trước Gói A): tự đánh dấu kỳ đã nhận của nguồn thu
    let incPrev;
    if (p.incomeId && p.incomeDue && typeof store.matchIncomeDue !== 'function') {
      const inc = incomeById(p.incomeId);
      if (inc && (!inc.lastLoggedDue || p.incomeDue > inc.lastLoggedDue)) {
        incPrev = inc.lastLoggedDue ?? null;
        store.saveProfile({ incomes: (store.profile().incomes || []).map((x) => (x.id === inc.id ? { ...x, lastLoggedDue: p.incomeDue } : x)) });
      }
    }
    ui.vibrate(15);
    if (saveFailed()) { onSaved(false); return; }
    // V2 §3.3 (e): thưởng theo kỳ lệch dự kiến > 10% → sheet hỏi 1 chạm thay cho toast (toast sẽ che câu hỏi)
    const dev = p.type === 'thu' && tx.incomeId ? estimateGap(store, tx) : null;
    if (dev) { onSaved(!!again); setTimeout(() => askEstimate(ctx, { ...dev, saved: p.amount }), 350); return; }
    ui.toast(toastText(p) + (createdRec ? ' · 🔁 đã đặt lặp lại' : ''), {
      type: 'ok', action: 'Hoàn tác', duration: 4500,
      onAction: () => {
        store.deleteTransaction(tx.id); if (createdRec) store.deleteRecurring?.(createdRec); if (capTx) store.deleteTransaction(capTx.id);
        if (incPrev !== undefined) store.saveProfile({ incomes: (store.profile().incomes || []).map((x) => (x.id === p.incomeId ? { ...x, lastLoggedDue: incPrev } : x)) });
        ui.toast('Đã bỏ khoản vừa ghi');
      },
    });
    if (lim && lim.over) {
      setTimeout(() => ui.toast(`${cap1(lim.name)} đã vượt ${moneyShort(-lim.remaining)} tháng này — mình cùng để ý thêm nhé 🌱`, { duration: 5000 }), 700);
    } else if (lim && lim.after / lim.limit >= 0.85) {
      setTimeout(() => ui.toast(`${cap1(lim.name)} chỉ còn ${moneyShort(lim.remaining)} cho tháng này`, { duration: 4200 }), 700);
    }
    // Gợi ý theo ngữ cảnh (4.4): toast thứ hai sau 3,5 giây
    try {
      const nudge = store.nudgeFor?.(tx);
      if (nudge) {
        setTimeout(() => {
          store.markNudge?.(nudge.key);
          ui.toast(nudge.text, { action: nudge.action?.label || 'Xem', duration: 6000, onAction: () => { location.hash = nudge.action.href; } });
        }, 3500);
      }
    } catch (e) { console.warn(e); }
    onSaved(!!again);
  }
  const cap1 = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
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
    ui.toast('Đã xoá', { action: 'Hoàn tác', duration: 4500, onAction: () => { const { createdAt, id, ...rest } = backup; store.addTransaction(rest, { learn: false }); } });
    onClose();
  });

  // ---------- Khởi tạo ----------
  renderType(); showAmount(); document.fonts?.ready?.then(() => { if (amt.isConnected) fitAmount(); });
  renderAmtChips(); renderCats(); renderPills(); refresh();
}

// ======================================================================
//  Thu nhập V2 (INCOME_V2_CB_SPEC §3.3): lệch dự kiến, đáo hạn sổ, bán cổ phiếu
// ======================================================================
const fnOr = (store, name, ...args) => { try { return typeof store[name] === 'function' ? store[name](...args) : undefined; } catch (e) { console.warn(name, e); return undefined; } };

/** Ước tính của kỳ cho nguồn thu (store.incomeEstimate của Gói A; dự phòng: estimate.value → amount). */
function incomeEst(store, inc, due) {
  const e = fnOr(store, 'expectedAmount', inc, due, { scenario: 'thuong' });
  if (Number(e) > 0) return Number(e);
  const v = fnOr(store, 'incomeEstimate', inc);
  if (v && Number(v.value) > 0) return Number(v.value);
  return Number(inc.estimate?.value) || Number(inc.amount) || 0;
}
/** Giao dịch thu đã khớp nguồn thưởng theo kỳ mà |thực nhận − dự kiến| > 10% → { inc, amount, est, word }. */
export function estimateGap(store, tx) {
  if (typeof store.estimateCheck === 'function') {
    const c = fnOr(store, 'estimateCheck', tx);
    return c && c.income ? { inc: c.income, amount: c.actual, est: c.expected, text: c.text, question: c.question, word: BONUS_PERIOD_WORD[c.income.incomeKind] || 'lần' } : null;
  }
  const inc = fnOr(store, 'income', tx.incomeId) || ((store.profile?.() || {}).incomes || []).find((x) => x.id === tx.incomeId);
  if (!inc || !PERIODIC_BONUS.includes(inc.incomeKind)) return null;
  const est = incomeEst(store, inc, tx.incomeDue);
  const amount = Math.abs(Number(tx.amount) || 0);
  if (!(est > 0) || Math.abs(amount - est) <= est * 0.1) return null;
  return { inc, amount, est, word: BONUS_PERIOD_WORD[inc.incomeKind] || 'lần' };
}
const capFirst = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
function askEstimate(ctx, { inc, amount, est, word, text, question, saved = 0 }) {
  const { store, ui } = ctx;
  const el = document.createElement('div');
  el.className = 'cap-est';
  const name = capFirst(String(inc.name || 'Khoản thưởng').replace(/\s*\(.*\)$/, ''));
  const after = word === 'quý' ? 'Các quý sau' : word === 'năm' ? 'Năm sau' : word === 'kỳ' ? 'Các kỳ sau' : 'Lần sau';
  el.innerHTML = `<p class="cap-est__q">${text ? escapeHTML(text) : `${escapeHTML(name)} lần này <b>${escapeHTML(moneyShort(amount))}</b>, dự kiến ${escapeHTML(moneyShort(est))}.`}</p>
    <p class="cap-est__ask">${escapeHTML(question || `${after} cũng khoảng ${moneyShort(amount)}?`)}</p>
    <div class="cap-est__acts"><button type="button" class="btn btn--primary" data-upd>Cập nhật</button>
    <button type="button" class="btn btn--outline" data-keep>Giữ ${escapeHTML(moneyShort(est))}</button></div>`;
  const sh = ui.sheet({ title: saved ? `Đã ghi +${moneyShort(saved)}` : 'Cập nhật dự kiến?', content: el });
  el.querySelector('[data-upd]').addEventListener('click', () => {
    if (typeof store.reviewEstimate === 'function') fnOr(store, 'reviewEstimate', inc.id, amount, { apply: true });
    else if (typeof store.saveIncome === 'function') fnOr(store, 'saveIncome', { ...inc, amount, basis: 'fixed', estimate: { source: 'last', value: amount, at: today() } });
    sh.close(); ui.toast(`Đã cập nhật dự kiến: khoảng ${moneyShort(amount)} mỗi lần`, { type: 'ok' });
  });
  el.querySelector('[data-keep]').addEventListener('click', () => { fnOr(store, 'reviewEstimate', inc.id, amount, { apply: false }); sh.close(); });
}

// ---- Sổ tiết kiệm đáo hạn ----
function addMonthsYMD(ymd, n) {
  const [y, m, d] = ymd.split('-').map(Number);
  const t = new Date(y, m - 1 + n, 1);
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  return today(new Date(t.getFullYear(), t.getMonth(), Math.min(d, last)));
}
function maturityOf(store, a) {
  const m = fnOr(store, 'maturityOf', a);
  if (m) return m;
  if (a.maturityDate) return a.maturityDate;
  return a.openDate && a.termMonths ? addMonthsYMD(a.openDate, Number(a.termMonths)) : null;
}
function interestOf(store, a) {
  const v = fnOr(store, 'savingsInterest', a);
  if (Number(v) > 0) return Number(v);
  return a.ratePct && a.termMonths ? Math.round((Number(a.value) * a.ratePct / 100 * a.termMonths / 12) / 1000) * 1000 : 0;
}
/** Sổ hợp nhất với câu "đáo hạn X": ưu tiên sổ đến hạn gần ngày ghi (± 31 ngày), rồi sổ có gốc gần X nhất. */
function pickSavings(store, amount, date) {
  const list = (fnOr(store, 'assets') || []).filter((a) => a && a.kind === 'tien-gui-co-ky-han' && !a.closed && Number(a.value) > 0);
  if (!list.length) return null;
  const d0 = new Date(date);
  const sc = (a) => {
    const m = maturityOf(store, a);
    const days = m ? Math.abs(new Date(m) - d0) / 864e5 : 999;
    const gap = Math.abs(amount - Number(a.value)) / Math.max(1, amount);
    return (days <= 31 ? 0 : 10) + gap;
  };
  return list.slice().sort((a, b) => sc(a) - sc(b))[0];
}
/** Trang chủ "Sổ … đáo hạn" → [Đã nhận]: sheet "Đến hạn rồi, mình làm gì?" chọn sẵn theo sổ (§3.4). */
export function openMaturity(ctx, assetId) {
  const a = fnOr(ctx.store, 'asset', assetId) || (fnOr(ctx.store, 'assets') || []).find((x) => x.id === assetId);
  if (!a) return null;
  const shell = openShell(ctx);
  const m = maturityOf(ctx.store, a);
  const date = m && m < today() ? m : today();
  renderMaturity(ctx, shell.box, { r: { amount: interestOf(ctx.store, a), date }, asset: a, raw: '', input: 'recurring', onClose: shell.close, onSaved: () => shell.close() });
  return { close: shell.close };
}
function renderMaturity(ctx, box, { r, asset = null, raw, input, onClose, onSaved }) {
  const { store, ui } = ctx;
  const accs = (fnOr(store, 'accounts') || []).filter((a) => a.kind !== 'the-tin-dung');
  const s = store.settings();
  const date = r.date || today();
  const total = Number(r.amount) || 0;
  const a = asset || pickSavings(store, total, date);
  let principal = a ? Number(a.value) : null;
  // nói cả gốc lẫn lãi ("đáo hạn 512tr") → rút hết; nói số nhỏ hơn gốc → đó là lãi, gốc gửi tiếp. Mở từ Trang chủ → theo cài đặt của sổ
  let action = asset ? (a.onMaturity || 'rut-lai') : a ? (total > principal * 0.9 ? 'rut-het' : (a.onMaturity && a.onMaturity !== 'rut-het' ? a.onMaturity : 'rut-lai')) : 'rut-het';
  let interest = asset ? total : a ? (action === 'rut-het' ? Math.max(0, total - principal) : total) : null;
  if (a && action === 'rut-het' && !(interest > 0)) interest = interestOf(store, a);
  let accountId = a?.payoutAccountId || s.defaultAccountId || accs[0]?.id || null;
  const ACTS = [['rut-lai', 'Rút lãi, gửi tiếp gốc'], ['tai-tuc-goc-lai', 'Gửi tiếp cả gốc lẫn lãi'], ['rut-het', 'Rút hết']];
  const name = a ? a.name || (a.bank ? `Sổ ${a.bank}` : 'Sổ tiết kiệm') : 'Sổ tiết kiệm';
  box.innerHTML = `${headHTML('Đến hạn rồi, mình làm gì?', ctx)}
    <div class="cap-mat">
      <p class="cap-mat__lead">${escapeHTML(name)} đáo hạn${a ? ` · gốc ${escapeHTML(moneyShort(principal))}` : ''}</p>
      ${a ? '' : `<label class="field"><span class="field-label">Gốc bao nhiêu?</span><div class="money-box"><input class="input" data-principal placeholder="VD 500.000.000"></div></label>`}
      <div class="chips cap-mat__acts" role="group" aria-label="Đến hạn thì">${ACTS.map(([k, l]) => `<button type="button" class="chip" data-act="${k}" aria-pressed="${k === action}">${l}</button>`).join('')}</div>
      <label class="field"><span class="field-label">Lãi thực nhận</span><div class="money-box"><input class="input" data-interest></div></label>
      <div class="cap-mat__split" data-split></div>
      ${accs.length > 1 ? `<div class="field"><span class="field-label">Về ví nào?</span><div class="chips" data-accs>${accs.map((x) => `<button type="button" class="chip" data-acc="${x.id}" aria-pressed="${x.id === accountId}">${escapeHTML(x.name)}</button>`).join('')}</div></div>` : ''}
      <p class="cap-mat__note">Gốc là tiền của mình chuyển về, không tính là thu nhập. Chỉ phần lãi là thu.</p>
      <button type="button" class="btn btn--primary btn--block" data-save>Lưu</button>
    </div>`;
  box.querySelector('[data-close]')?.addEventListener('click', onClose);
  const intIn = box.querySelector('[data-interest]');
  const intCtl = attachMoneyInput(intIn, { tools: false, onChange: (n) => { interest = n || 0; paint(); } });
  intCtl?.set(interest || 0);
  const prIn = box.querySelector('[data-principal]');
  if (prIn) attachMoneyInput(prIn, { tools: false, onChange: (n) => { principal = n || 0; if (action === 'rut-het') { interest = Math.max(0, total - principal); intCtl?.set(interest); } paint(); } });
  function paint() {
    const el = box.querySelector('[data-split]');
    const lines = [];
    if (action === 'rut-het' && principal) lines.push(`<li><span>Gốc về ví</span><b>${escapeHTML(moneyShort(principal))}</b><em>chuyển tiền</em></li>`);
    if (interest > 0) lines.push(`<li><span>Lãi</span><b>+${escapeHTML(moneyShort(interest))}</b><em>${action === 'tai-tuc-goc-lai' ? 'gửi tiếp vào sổ' : 'thu nhập'}</em></li>`);
    el.innerHTML = lines.length ? `<ul class="cap-mat__lines">${lines.join('')}</ul>` : '';
    box.querySelector('[data-save]').disabled = !(interest > 0 || (action === 'rut-het' && principal > 0));
  }
  box.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
    action = b.dataset.act;
    box.querySelectorAll('[data-act]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    if (!asset && action !== 'rut-het' && a && total < principal) { interest = total; intCtl?.set(interest); }
    paint();
  }));
  box.querySelectorAll('[data-acc]').forEach((b) => b.addEventListener('click', () => {
    accountId = b.dataset.acc; box.querySelectorAll('[data-acc]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }));
  paint();
  box.querySelector('[data-save]').addEventListener('click', () => {
    let res = null;
    if (a && typeof store.logMaturity === 'function') {
      res = fnOr(store, 'logMaturity', a.id, { action, interest, date, accountId });
    }
    if (!res) {
      // dự phòng (store chưa có logMaturity): ghi phần lãi là thu (store tự khớp nguồn lãi); gửi tiếp cả gốc lẫn lãi thì tăng giá trị sổ
      if (interest > 0 && action !== 'tai-tuc-goc-lai') {
        try { store.addTransaction({ type: 'thu', amount: interest, categoryId: 'dau-tu-thu', note: `Lãi ${name}`, date, accountId, sourceId: accountId, incomeKindHint: 'lai-tiet-kiem', input: input || 'text', raw: raw || '' }); } catch (e) { console.warn(e); }
      }
      if (a && action === 'tai-tuc-goc-lai') fnOr(store, 'saveAsset', { ...a, value: Number(a.value) + interest });
      if (a && action === 'rut-het') fnOr(store, 'saveAsset', { ...a, closed: true });
    }
    ui.vibrate(15);
    ui.toast(action === 'rut-het' ? `Đã ghi: gốc ${moneyShort(principal || 0)} về ví, lãi +${moneyShort(interest || 0)}` : action === 'tai-tuc-goc-lai' ? `Đã cộng lãi ${moneyShort(interest || 0)} vào sổ` : `Đã ghi lãi +${moneyShort(interest || 0)}`, { type: 'ok' });
    onSaved(false);
  });
}

// ---- Bán cổ phiếu/coin chưa nói lãi: hỏi phần lãi ----
function renderGainSplit(ctx, box, { r, onClose, onPick }) {
  const { store, ui } = ctx;
  const total = Number(r.amount) || 0;
  box.innerHTML = `${headHTML('Bán đầu tư', ctx)}
    <div class="cap-mat">
      <p class="cap-mat__lead">${escapeHTML(moneyShort(total))} này có bao nhiêu là lãi?</p>
      <div class="cap-mat__gain" data-gainbox hidden><div class="money-box"><input class="input" data-gain placeholder="Số tiền lãi"></div>
        <button type="button" class="btn btn--primary btn--block" data-gainok disabled>Tiếp</button></div>
      <div class="cap-mat__choices">
        <button type="button" class="btn btn--soft btn--block" data-g="part">Lãi …</button>
        <button type="button" class="btn btn--outline btn--block" data-g="all">Toàn bộ là lãi</button>
        <button type="button" class="btn btn--outline btn--block" data-g="none">Chỉ rút vốn</button>
      </div>
      <p class="cap-mat__note">Chỉ phần lãi đã chốt là thu nhập. Tiền vốn rút về không tính.</p>
    </div>`;
  box.querySelector('[data-close]')?.addEventListener('click', onClose);
  let gain = 0;
  const gIn = box.querySelector('[data-gain]');
  attachMoneyInput(gIn, { tools: false, onChange: (n) => { gain = Math.min(total, n || 0); box.querySelector('[data-gainok]').disabled = !(gain > 0); } });
  box.querySelector('[data-g="part"]').addEventListener('click', () => { box.querySelector('[data-gainbox]').hidden = false; gIn.focus(); });
  box.querySelector('[data-gainok]').addEventListener('click', () => onPick(gain, total - gain));
  box.querySelector('[data-g="all"]').addEventListener('click', () => onPick(total, 0));
  box.querySelector('[data-g="none"]').addEventListener('click', () => {
    const accs = fnOr(store, 'accounts') || [];
    const inv = accs.find((a) => a.kind === 'dau-tu');
    const to = store.settings().defaultAccountId || accs.find((a) => a.kind !== 'dau-tu')?.id;
    if (inv && to && inv.id !== to) {
      const tx = fnOr(store, 'transfer', { fromId: inv.id, toId: to, amount: total, date: r.date || today(), note: 'Rút vốn đầu tư' });
      ui.toast(`Đã chuyển ${moneyShort(total)} từ ví ${inv.name} · không tính là thu nhập`, { type: 'ok', action: tx ? 'Hoàn tác' : undefined, onAction: () => tx && store.deleteTransaction(tx.id) });
    } else ui.toast('Tiền vốn rút về không tính là thu nhập nên mình không ghi', { duration: 4200 });
    onClose();
  });
}

// ======================================================================
//  Nhiều khoản trong một câu: xem lại, bỏ tick khoản không muốn, lưu một lần
// ======================================================================
function renderMulti(ctx, box, { list, raw, input, onClose, onSaved }) {
  const { store, ui } = ctx;
  const items = list.map((r) => {
    const { draft, meta } = draftFromParse(store, r, raw, input);
    if (!draft.type) draft.type = 'chi';
    if (draft.type === 'de-danh') draft.categoryId = 'tiet-kiem';
    if (!draft.categoryId) draft.categoryId = draft.type === 'thu' ? 'khac-thu' : 'khac-chi';
    return { draft, meta, on: true };
  });
  function draw() {
    const n = items.filter((x) => x.on).length;
    const total = items.filter((x) => x.on).reduce((s, x) => s + (x.draft.type === 'chi' ? Number(x.draft.amount) || 0 : 0), 0);
    box.innerHTML = `${headHTML(`Mình nghe được ${items.length} khoản`, ctx)}
      <ul class="list card card--flush cap-multi">${items.map((x, i) => {
        const c = store.category(x.draft.categoryId);
        return `<li><button type="button" class="row row--tap" data-i="${i}" role="checkbox" aria-checked="${x.on}">
          <span class="cap-multi__check${x.on ? ' is-on' : ''}" aria-hidden="true">${x.on ? ui.icon('check', 16) : ''}</span>
          <span class="row__icon" aria-hidden="true">${escapeHTML(c?.icon || '•')}</span>
          <span class="row__main"><span class="row__title">${escapeHTML(x.draft.note || c?.name || 'Khoản')}</span><span class="row__sub">${escapeHTML(c?.name || '')}</span></span>
          <span class="row__end money ${x.draft.type === 'thu' ? 'amt-thu' : x.draft.type === 'de-danh' ? 'amt-save' : 'amt-chi'}">${x.draft.type === 'thu' ? '+' : x.draft.type === 'de-danh' ? '→' : '−'}${money(x.draft.amount)}</span></button></li>`;
      }).join('')}</ul>
      <p class="cap-raw">Bạn ${input === 'voice' ? 'nói' : 'nhập'}: “${escapeHTML(raw.length > 120 ? raw.slice(0, 120) + '…' : raw)}”</p>
      <div class="cap-actions cap-actions--one">
        <button class="btn btn--primary cap-save" data-save ${n ? '' : 'disabled'}>${ui.icon('check', 20)}<span>Lưu ${n} khoản${total ? ' · ' + moneyShort(total) : ''}</span></button>
      </div>`;
    box.querySelector('[data-close]').addEventListener('click', onClose);
    box.querySelectorAll('[data-i]').forEach((b) => b.addEventListener('click', () => { const x = items[+b.dataset.i]; x.on = !x.on; ui.vibrate(6); draw(); }));
    box.querySelector('[data-save]').addEventListener('click', () => {
      const saved = [];
      for (const x of items.filter((y) => y.on)) {
        const d = x.draft;
        try {
          saved.push(store.addTransaction({
            type: d.type, amount: d.amount, categoryId: d.categoryId, note: d.note, date: d.date, time: d.time, accountId: d.accountId, sourceId: d.accountId,
            forWho: d.forWho, necessity: d.necessity, place: d.place, tags: d.tags, auto: d.auto, input: input || 'text', raw,
            goalId: d.goalId || null, recurringId: d.recurringId || null, spreadMonths: d.type === 'chi' && d.spreadMonths > 1 ? d.spreadMonths : null,
          }, { guessed: x.meta.guessed }));
        } catch (e) { console.warn(e); }
      }
      ui.vibrate(15);
      const failed = (() => { try { return !!store.lastSaveError?.(); } catch { return false; } })();
      if (failed || !saved.length) { onSaved(false); return; }
      ui.toast(`Đã ghi ${saved.length} khoản · ${money(saved.reduce((s, t) => s + t.amount, 0))}`, {
        type: 'ok', action: 'Hoàn tác', duration: 4500,
        onAction: () => { if (store.deleteTransactions) store.deleteTransactions(saved.map((t) => t.id)); else saved.forEach((t) => store.deleteTransaction(t.id)); ui.toast('Đã bỏ các khoản vừa ghi'); },
      });
      onSaved(false);
    });
  }
  draw();
}
