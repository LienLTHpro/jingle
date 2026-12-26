// "Công thức chi tiêu": danh sách, trình chỉnh sửa, chia sẻ bằng link, xem trước công thức được chia sẻ.
// Cũng export vài tiện ích giao diện dùng chung cho Cài đặt và Khởi tạo (thanh tỉ lệ, ô nhập tiền, trình sửa dạng lớp phủ).
import { escapeHTML, money, moneyShort } from '../format.js';
import { icon } from '../ui.js';
import { GOAL_TYPES, BUCKET_COLORS } from '../data/presets.js';
import { parseAmount } from '../parser.js';

const esc = escapeHTML;
const rid = (p = 'b') => p + '-' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
const clone = (o) => JSON.parse(JSON.stringify(o));
export const EMOJIS = ['🏠', '🍜', '🛒', '🚗', '🛵', '💡', '🧒', '🎓', '📚', '💊', '🛡️', '🐷', '🌱', '🌅', '🏡', '🎉', '🎁', '🤲', '✈️', '🛍️', '💳', '💰', '🛟', '❤️', '🐶', '☕', '🎮', '🧘'];
const MAX_SHARE_LEN = 6000;

// ---------------------------------------------------------------- tiện ích dùng chung

/** Tỷ lệ % của 1 hũ so với thu nhập (hũ số tiền cố định được quy đổi). */
export function bucketPct(b, income) {
  const v = Number(b.value) || 0;
  if (b.mode === 'amount') return income > 0 ? (v / income) * 100 : 0;
  return v;
}
export function formulaTotal(f, income) { return (f.buckets || []).reduce((s, b) => s + bucketPct(b, income), 0); }
const fmtPct = (p) => (Math.round(p * 10) / 10).toString().replace('.', ',') + '%';

/** Nhãn giá trị của hũ: "30%" hoặc "5tr/tháng". */
export function bucketLabel(b) { return b.mode === 'amount' ? `${moneyShort(b.value)}/th` : fmtPct(Number(b.value) || 0); }

/** Thanh màu xếp chồng thể hiện tỷ lệ các hũ. */
export function formulaBarHTML(f, income = 0) {
  const parts = (f.buckets || []).map((b) => ({ b, p: bucketPct(b, income) }));
  const total = Math.max(100, parts.reduce((s, x) => s + x.p, 0));
  return `<div class="fx-bar" role="img" aria-label="${esc(parts.map((x) => `${x.b.name} ${bucketLabel(x.b)}`).join(', '))}">${
    parts.map((x) => `<span style="width:${(x.p / total) * 100}%;background:var(--${safeColor(x.b.color)})"></span>`).join('')}</div>`;
}
export function formulaLegendHTML(f) {
  return `<ul class="fx-legend">${(f.buckets || []).map((b) => `<li><i style="background:var(--${safeColor(b.color)})"></i>${esc(b.icon || '')} ${esc(b.name)} <b class="num">${esc(bucketLabel(b))}</b></li>`).join('')}</ul>`;
}
const safeColor = (c) => (BUCKET_COLORS.includes(c) ? c : 'b1');

/** Chuỗi có chữ chỉ đơn vị tiền kiểu Việt (tr, triệu, k, nghìn, ngàn, củ, tỷ, lít, xị…). */
const HAS_WORD = /[a-zA-ZÀ-ỹđĐ]/;
/**
 * Chuỗi ô tiền → số nguyên VND (NT-14). Có chữ ("45tr", "3tr5", "2 củ", "500k") thì dùng parseAmount của parser;
 * chỉ có số ("45.000.000", "45000") thì giữ nguyên các chữ số. Không hiểu → 0.
 */
export function parseMoney(s) {
  const str = String(s ?? '').trim();
  if (!str) return 0;
  if (HAS_WORD.test(str)) {
    try { const v = parseAmount(str); return Number.isFinite(v) && v > 0 ? Math.round(v) : 0; } catch { return 0; }
  }
  const d = str.replace(/\D/g, '');
  return d ? Number(d) : 0;
}
const nf = new Intl.NumberFormat('vi-VN');
export function fmtMoneyInput(n) { return n ? nf.format(n) : ''; }

/**
 * Gắn định dạng tiền cho ô nhập: tự chèn dấu chấm khi gõ số, gọi onChange(số).
 * Gõ kèm chữ ("45tr") thì giữ nguyên chữ người dùng gõ, hiện xem trước "= 45.000.000đ" ngay dưới ô,
 * rời ô thì đổi thành số đã định dạng.
 */
export function bindMoneyInput(input, onChange) {
  input.setAttribute('inputmode', 'numeric');
  input.setAttribute('autocomplete', 'off');
  let pv = null;
  const preview = (txt, bad) => {
    if (!pv) {
      pv = document.createElement('p');
      pv.className = 'money-preview';
      pv.setAttribute('aria-live', 'polite');
      const host = input.closest('.pf-money, .ob-money, .ob-q__box, .fx-value__box, .pf-ob-money') || input;
      host.insertAdjacentElement('afterend', pv);
    }
    pv.textContent = txt; pv.hidden = !txt; pv.classList.toggle('is-bad', !!bad);
  };
  input.addEventListener('input', () => {
    const raw = input.value;
    if (HAS_WORD.test(raw)) {
      const n = parseMoney(raw);
      preview(n ? `= ${nf.format(n)}đ` : 'Chưa hiểu số tiền, VD: 45tr, 3tr5, 500k', !n);
      onChange?.(n);
      return;
    }
    if (pv) preview('');
    const fromEnd = raw.length - (input.selectionEnd ?? raw.length);
    const n = parseMoney(raw);
    input.value = fmtMoneyInput(n);
    const pos = Math.max(0, input.value.length - fromEnd);
    try { input.setSelectionRange(pos, pos); } catch { /* bỏ qua */ }
    onChange?.(n);
  });
  input.addEventListener('blur', () => {
    if (!HAS_WORD.test(input.value)) return;
    const n = parseMoney(input.value);
    // giữ dòng xem trước khi rời ô: ẩn đi sẽ làm bố cục nhảy lên và chạm kế tiếp (VD chip chu kỳ) trượt sang chỗ khác
    if (n) input.value = fmtMoneyInput(n);
  });
}

// ---------------------------------------------------------------- mã hóa chia sẻ

function b64urlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(s) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4);
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

/** Công thức → mã gọn (bỏ id). */
export function encodeFormula(f, author) {
  const data = {
    v: 1, n: f.name, a: author || f.author || '', d: f.description || '', g: f.goalType || 'tu-do',
    b: (f.buckets || []).map((b) => [b.name, b.icon || '', b.color, b.mode, Number(b.value) || 0, b.categoryIds || []]),
  };
  return b64urlEncode(JSON.stringify(data));
}

function firstGrapheme(s) {
  if (!s) return '';
  try { if (typeof Intl !== 'undefined' && Intl.Segmenter) return new Intl.Segmenter().segment(s)[Symbol.iterator]().next().value?.segment || ''; } catch { /* bỏ qua */ }
  return [...s].slice(0, 2).join('');
}
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/**
 * Mã → công thức đã làm sạch, hoặc null nếu hỏng. Kiểm độ dài, cấu trúc, lọc hạng mục không tồn tại,
 * mỗi hạng mục chỉ thuộc 1 hũ. Chuỗi trả về vẫn phải escape khi hiển thị.
 */
export function decodeFormula(code, validCategoryIds) {
  try {
    if (typeof code !== 'string' || !code || code.length > MAX_SHARE_LEN || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
    const d = JSON.parse(b64urlDecode(code));
    if (!d || d.v !== 1 || !Array.isArray(d.b) || d.b.length < 1 || d.b.length > 12) return null;
    const valid = new Set(validCategoryIds || []);
    const used = new Set();
    const buckets = [];
    d.b.forEach((row, i) => {
      if (!Array.isArray(row)) return;
      const [name, ic, color, mode, value, cats] = row;
      const m = mode === 'amount' ? 'amount' : 'percent';
      let v = Number(value);
      if (!Number.isFinite(v) || v < 0) v = 0;
      v = m === 'percent' ? Math.min(100, Math.round(v * 10) / 10) : Math.min(1e11, Math.round(v));
      const categoryIds = (Array.isArray(cats) ? cats : []).filter((c) => typeof c === 'string' && valid.has(c) && !used.has(c));
      categoryIds.forEach((c) => used.add(c));
      buckets.push({
        id: 'b' + (i + 1), name: str(name, 40) || `Hũ ${i + 1}`, icon: firstGrapheme(str(ic, 16)) || '💰',
        color: BUCKET_COLORS.includes(color) ? color : BUCKET_COLORS[i % BUCKET_COLORS.length], mode: m, value: v, categoryIds,
      });
    });
    if (!buckets.length) return null;
    return {
      name: str(d.n, 60) || 'Công thức được chia sẻ', author: str(d.a, 40), description: str(d.d, 300),
      goalType: GOAL_TYPES.some((g) => g.id === d.g) ? d.g : 'tu-do', buckets, builtin: false,
    };
  } catch { return null; }
}

export function shareLink(f, author) { return `${location.origin}${location.pathname}#/f=${encodeFormula(f, author)}`; }

export async function shareFormula(ctx, f) {
  const author = ctx.store.settings().name || f.author || '';
  const url = shareLink(f, f.builtin ? f.author : author);
  const text = `Công thức chi tiêu "${f.name}" trên Jingle`;
  if (navigator.share) {
    try { await navigator.share({ title: f.name, text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try {
    await navigator.clipboard.writeText(url);
    ctx.ui.toast('Đã sao chép link công thức', { type: 'ok' });
  } catch {
    const s = ctx.ui.sheet({ title: 'Link công thức', content: `<p class="hint">Chạm giữ để sao chép:</p><textarea class="textarea fx-share-text" readonly>${esc(url)}</textarea>` });
    const ta = s.body.querySelector('textarea'); ta.focus(); ta.select();
  }
}

// ---------------------------------------------------------------- trình chỉnh sửa

/** Bản nháp trống cho công thức mới. */
export function blankFormula(author = '') {
  return {
    name: '', author, description: '', goalType: 'tu-do', builtin: false,
    buckets: [
      { id: rid(), name: 'Thiết yếu', icon: '🏠', color: 'b1', mode: 'percent', value: 60, categoryIds: [] },
      { id: rid(), name: 'Để dành', icon: '🐷', color: 'b2', mode: 'percent', value: 20, categoryIds: [] },
      { id: rid(), name: 'Hưởng thụ', icon: '🎉', color: 'b5', mode: 'percent', value: 20, categoryIds: [] },
    ],
  };
}

/** Bản sao để chỉnh từ 1 công thức (dùng cho bản builtin). */
export function copyOf(f, author = '') {
  const c = clone(f);
  delete c.id;
  return { ...c, builtin: false, name: `${f.name} (của tôi)`, author };
}

const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const BUCKET_GUESS = [
  [/huu/, '🌅', ['tiet-kiem'], 'nghi-huu'], [/du hoc/, '🎓', ['tiet-kiem'], 'du-hoc'], [/du phong|khan cap/, '🛟', ['tiet-kiem'], 'quy-du-phong'],
  [/mua nha|quy nha|nha moi/, '🏡', ['tiet-kiem'], 'mua-nha'], [/mua xe|quy xe|\bxe\b/, '🚗', ['tiet-kiem'], 'mua-xe'],
  [/tiet kiem|de danh|quy|tich luy|dau tu/, '🐷', ['tiet-kiem'], null], [/du lich|di choi/, '✈️', [], null],
  [/an uong|an\b/, '🍜', ['an-uong'], null], [/hoc|giao duc|phat trien/, '📚', ['hoc-tap'], null], [/thiet yeu|nhu cau|sinh hoat/, '🏠', [], null],
  [/huong thu|giai tri|vui choi/, '🎉', ['giai-tri'], null], [/cho di|tu thien|hieu hi/, '🤲', ['hieu-hi', 'tu-thien'], null],
];
/** Gợi ý icon, hạng mục và mục tiêu theo tên hũ mới (khi người dùng đồng ý "Đổi luôn"). */
export function guessBucket(name, goals = []) {
  const n = fold(name);
  const hit = BUCKET_GUESS.find(([re]) => re.test(n));
  if (!hit) return { icon: '💰', categoryIds: [], goalIds: [] };
  const [, ic, cats, gtype] = hit;
  const goalIds = gtype ? goals.filter((g) => g.type === gtype).map((g) => g.id).slice(0, 1) : [];
  // hũ quỹ gắn mục tiêu cụ thể thì không cần giữ 'tiet-kiem' (để quỹ khác không bị dồn vào)
  return { icon: ic, categoryIds: goalIds.length ? [] : [...cats], goalIds };
}

/**
 * Vẽ trình chỉnh sửa vào host.
 * opts: { title, onSaved(formula, {use}), onCancel(), overlay: bool }
 */
export function mountEditor(host, ctx, initial, opts = {}) {
  const { store, ui } = ctx;
  const income = Number(store.settings().monthlyIncome) || 0;
  const chiCats = store.categories('chi');
  const d = clone(initial);
  d.buckets = (d.buckets || []).map((b) => ({ ...b, id: b.id || rid(), categoryIds: [...(b.categoryIds || [])], goalIds: [...(Array.isArray(b.goalIds) ? b.goalIds : [])] }));
  const goals = (() => { try { return typeof store.goals === 'function' ? store.goals().filter((g) => g.status !== 'done') : []; } catch { return []; } })();
  const origName = Object.fromEntries(d.buckets.map((b) => [b.id, b.name || '']));
  let emojiFor = null;
  let dirty = false;

  const amountMax = (b) => Math.max(Math.ceil(Math.max(income, Number(b.value) || 0, 20e6) / 1e6) * 1e6, 1e6);
  const owner = (catId) => d.buckets.find((b) => b.categoryIds.includes(catId));
  const goalOwner = (gid) => d.buckets.find((b) => (b.goalIds || []).includes(gid));
  const catName = (id) => chiCats.find((c) => c.id === id)?.name || id;
  /** Hũ quỹ (H1.5): có goalIds, hoặc chứa 'tiet-kiem'. Cảnh báo khi hũ quỹ chứa hạng mục chi tiêu (NT-29). */
  const isFund = (b) => (b.goalIds || []).length > 0 || b.categoryIds.includes('tiet-kiem') || /^(quy|tiet kiem|de danh|tich luy)\b/.test(fold(b.name).trim());
  const spendCats = (b) => b.categoryIds.filter((c) => c !== 'tiet-kiem');

  function bucketHTML(b) {
    const c = safeColor(b.color);
    const isAmt = b.mode === 'amount';
    const val = Number(b.value) || 0;
    return `<article class="card fx-bucket" data-b="${esc(b.id)}" style="--bc:var(--${c});--bc-50:var(--${c}-50)">
      <div class="fx-bucket__head">
        <button class="fx-emoji-btn" data-act="emoji" aria-label="Đổi biểu tượng" aria-expanded="${emojiFor === b.id}">${esc(b.icon || '💰')}</button>
        <input class="input fx-bucket__name" data-f="name" value="${esc(b.name)}" maxlength="40" placeholder="Tên hũ" aria-label="Tên hũ">
        <button class="icon-btn fx-icon-danger" data-act="del" aria-label="Xoá hũ">${icon('trash', 20)}</button>
      </div>
      ${emojiFor === b.id ? `<div class="fx-emoji-grid">${EMOJIS.map((e) => `<button data-act="pick-emoji" data-e="${e}" aria-pressed="${e === b.icon}">${e}</button>`).join('')}</div>` : ''}
      <div class="fx-colors" role="radiogroup" aria-label="Màu hũ">${BUCKET_COLORS.map((k) => `<button data-act="color" data-c="${k}" role="radio" aria-checked="${k === c}" aria-label="Màu ${k}" style="background:var(--${k})"></button>`).join('')}</div>
      <div class="segmented fx-mode"><button data-act="mode" data-m="percent" aria-pressed="${!isAmt}">Theo %</button><button data-act="mode" data-m="amount" aria-pressed="${isAmt}">Số tiền cố định</button></div>
      <div class="fx-value">
        <input type="range" class="fx-range" data-f="range" min="0" max="${isAmt ? amountMax(b) : 100}" step="${isAmt ? 100000 : 1}" value="${val}" aria-label="Giá trị">
        <label class="fx-value__box"><input class="num" data-f="value" ${isAmt ? 'inputmode="numeric"' : 'inputmode="decimal"'} value="${isAmt ? fmtMoneyInput(val) : val}" aria-label="${isAmt ? 'Số tiền mỗi tháng' : 'Phần trăm'}"><span>${isAmt ? 'đ' : '%'}</span></label>
      </div>
      <p class="hint fx-value__hint" data-hint>${valueHint(b)}</p>
      ${goals.length ? `<div class="field-label fx-cats-label">Hũ quỹ cho mục tiêu <span class="hint">· tiền để dành gắn mục tiêu này vào hũ này</span></div>
      <div class="chips fx-goals">${goals.map((g) => { const o = goalOwner(g.id); const mine = o && o.id === b.id; return `<button class="chip fx-cat${!mine && o ? ' is-taken' : ''}" data-act="goal-link" data-gid="${esc(g.id)}" aria-pressed="${!!mine}"${!mine && o ? ` title="Đang ở hũ ${esc(o.name)}"` : ''}>${esc(g.icon || '🎯')} ${esc(g.title)}</button>`; }).join('')}</div>` : ''}
      ${isFund(b) && spendCats(b).length ? `<p class="fx-warn" role="note">⚠️ Hũ để dành này đang chứa hạng mục chi tiêu (${esc(spendCats(b).slice(0, 3).map(catName).join(', '))}${spendCats(b).length > 3 ? '…' : ''}). Chi tiêu các mục đó sẽ bị trừ vào quỹ. Nên chuyển chúng sang hũ khác.</p>` : ''}
      <div class="field-label fx-cats-label">Hạng mục trong hũ <span class="hint">· chọn ở hũ này sẽ bỏ ở hũ khác</span></div>
      <div class="chips">${chiCats.map((cat) => {
        const o = owner(cat.id);
        const mine = o && o.id === b.id;
        return `<button class="chip fx-cat${!mine && o ? ' is-taken' : ''}" data-act="cat" data-cat="${esc(cat.id)}" aria-pressed="${!!mine}"${!mine && o ? ` title="Đang ở hũ ${esc(o.name)}"` : ''}>${esc(cat.icon)} ${esc(cat.name)}${!mine && o ? `<i class="fx-dot" style="background:var(--${safeColor(o.color)})"></i>` : ''}</button>`;
      }).join('')}</div>
    </article>`;
  }

  function valueHint(b) {
    const v = Number(b.value) || 0;
    if (b.mode === 'amount') return income ? `≈ ${fmtPct(v / income * 100)} thu nhập` : 'Nhập thu nhập ở Cài đặt để quy đổi ra %';
    return income ? `≈ ${money(Math.round(income * v / 100))}/tháng` : '';
  }

  function totalHTML() {
    const t = formulaTotal(d, income);
    const rounded = Math.round(t * 10) / 10;
    const free = chiCats.filter((c) => !owner(c.id));
    const ok = Math.abs(rounded - 100) < 0.05;
    let msg;
    if (ok) msg = 'vừa khít 👌';
    else if (rounded < 100) msg = `còn ${fmtPct(100 - rounded)} chưa phân bổ`;
    else msg = `vượt ${fmtPct(rounded - 100)}`;
    return `<div class="fx-total__row"><div class="fx-total__sum ${ok ? 'is-ok' : 'is-warn'}"><b class="num">Tổng ${fmtPct(rounded)}</b><span>· ${msg}</span></div></div>
      ${free.length ? `<p class="fx-total__free">${free.length} hạng mục chưa thuộc hũ nào: ${free.slice(0, 3).map((c) => esc(c.icon + ' ' + c.name)).join(', ')}${free.length > 3 ? '…' : ''}</p>` : ''}
      ${formulaBarHTML(d, income)}`;
  }

  function draw() {
    const y = window.scrollY;
    host.innerHTML = `
      <header class="page-head">
        <button class="icon-btn" data-act="cancel" aria-label="Quay lại">${icon('back', 22)}</button>
        <h1>${esc(opts.title || (d.id ? 'Sửa công thức' : 'Công thức mới'))}</h1>
      </header>
      <div class="card fx-meta">
        <div class="field"><label for="fx-name">Tên công thức</label><input id="fx-name" class="input" data-f="fname" maxlength="60" placeholder="VD: Công thức nhà mình" value="${esc(d.name)}"></div>
        <div class="field"><label for="fx-desc">Mô tả ngắn</label><textarea id="fx-desc" class="textarea fx-desc" data-f="fdesc" maxlength="300" placeholder="Công thức này hợp với ai, ưu tiên điều gì…">${esc(d.description || '')}</textarea></div>
        <div class="field-label">Hợp với mục tiêu</div>
        <div class="chips chips--scroll fx-goal-chips">${GOAL_TYPES.map((g) => `<button class="chip" data-act="goal" data-g="${g.id}" aria-pressed="${d.goalType === g.id}">${g.icon} ${esc(g.name)}</button>`).join('')}</div>
      </div>
      <h2 class="section-title">Các hũ · ${d.buckets.length}</h2>
      <div class="fx-buckets">${d.buckets.map(bucketHTML).join('')}</div>
      <button class="btn btn--soft btn--block fx-add" data-act="add" ${d.buckets.length >= 12 ? 'disabled' : ''}>${icon('plus', 20)} Thêm hũ</button>
      <div class="fx-total ${opts.overlay ? 'fx-total--overlay' : ''}">
        <div data-total>${totalHTML()}</div>
        <div class="fx-total__actions">
          <button class="btn btn--soft" data-act="save">Lưu</button>
          <button class="btn btn--primary" data-act="use">${icon('check', 20)} Lưu và dùng ngay</button>
        </div>
      </div>`;
    window.scrollTo(0, y);
  }

  const refreshTotal = () => { const t = host.querySelector('[data-total]'); if (t) t.innerHTML = totalHTML(); };
  const bucketById = (id) => d.buckets.find((b) => b.id === id);

  async function save(use) {
    d.name = (d.name || '').trim();
    if (!d.name) { ui.toast('Đặt tên cho công thức nhé', { type: 'err' }); host.querySelector('#fx-name')?.focus(); return; }
    if (!d.buckets.length) { ui.toast('Cần ít nhất 1 hũ', { type: 'err' }); return; }
    d.buckets.forEach((b, i) => { b.name = (b.name || '').trim() || `Hũ ${i + 1}`; });
    const t = Math.round(formulaTotal(d, income) * 10) / 10;
    if (Math.abs(t - 100) >= 0.05) {
      const ok = await ui.confirm({ title: `Tổng đang là ${fmtPct(t)}`, message: 'Công thức chuẩn nên vừa đủ 100% thu nhập. Bạn vẫn muốn lưu?', okText: 'Vẫn lưu', cancelText: 'Chỉnh tiếp' });
      if (!ok) return;
    }
    if (!d.author) d.author = store.settings().name || '';
    const saved = store.saveFormula(d);
    d.id = saved.id;
    dirty = false;
    if (use) store.saveSettings({ activeFormulaId: saved.id });
    ui.vibrate?.(12);
    ui.toast(use ? `Đang dùng "${saved.name}"` : 'Đã lưu công thức', { type: 'ok' });
    opts.onSaved?.(saved, { use });
  }

  async function cancel() {
    if (dirty) {
      const ok = await ui.confirm({ title: 'Bỏ thay đổi?', message: 'Những gì bạn vừa chỉnh chưa được lưu.', okText: 'Bỏ thay đổi', cancelText: 'Ở lại', danger: true });
      if (!ok) return;
    }
    opts.onCancel?.();
  }

  host.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]'); if (!t || !host.contains(t)) return;
    const card = t.closest('[data-b]');
    const b = card ? bucketById(card.dataset.b) : null;
    switch (t.dataset.act) {
      case 'cancel': cancel(); return;
      case 'save': save(false); return;
      case 'use': save(true); return;
      case 'goal': d.goalType = t.dataset.g; break;
      case 'add': {
        const used = new Set(d.buckets.map((x) => x.color));
        d.buckets.push({ id: rid(), name: '', icon: '💰', color: BUCKET_COLORS.find((c) => !used.has(c)) || 'b8', mode: 'percent', value: Math.max(0, Math.round(100 - formulaTotal(d, income))), categoryIds: [] });
        dirty = true; draw();
        const cards = host.querySelectorAll('.fx-bucket'); const last = cards[cards.length - 1];
        last?.scrollIntoView({ behavior: 'smooth', block: 'center' }); last?.querySelector('[data-f="name"]')?.focus({ preventScroll: true });
        return;
      }
      case 'del':
        if (d.buckets.length <= 1) { ui.toast('Cần giữ ít nhất 1 hũ', { type: 'err' }); return; }
        d.buckets = d.buckets.filter((x) => x !== b); break;
      case 'emoji': emojiFor = emojiFor === b.id ? null : b.id; draw(); return;
      case 'pick-emoji': b.icon = t.dataset.e; emojiFor = null; break;
      case 'color': b.color = t.dataset.c; break;
      case 'mode': {
        const m = t.dataset.m; if (m === b.mode) return;
        // quy đổi để giữ đúng số tiền tương ứng
        if (m === 'amount') b.value = income ? Math.round(income * (Number(b.value) || 0) / 100 / 1e5) * 1e5 : 0;
        else b.value = income ? Math.round((Number(b.value) || 0) / income * 100) : 0;
        b.mode = m; break;
      }
      case 'goal-link': {
        const gid = t.dataset.gid;
        if ((b.goalIds || []).includes(gid)) b.goalIds = b.goalIds.filter((x) => x !== gid);
        else { d.buckets.forEach((x) => { x.goalIds = (x.goalIds || []).filter((g) => g !== gid); }); b.goalIds = [...(b.goalIds || []), gid]; }
        break;
      }
      case 'cat': {
        const id = t.dataset.cat;
        if (b.categoryIds.includes(id)) b.categoryIds = b.categoryIds.filter((x) => x !== id);
        else { d.buckets.forEach((x) => { x.categoryIds = x.categoryIds.filter((c) => c !== id); }); b.categoryIds.push(id); }
        break;
      }
      default: return;
    }
    dirty = true; draw();
  });

  host.addEventListener('input', (e) => {
    const t = e.target; const f = t.dataset.f; if (!f) return;
    dirty = true;
    if (f === 'fname') { d.name = t.value; return; }
    if (f === 'fdesc') { d.description = t.value; return; }
    const card = t.closest('[data-b]'); const b = card && bucketById(card.dataset.b); if (!b) return;
    if (f === 'name') { b.name = t.value; return; }
    if (f === 'range') {
      b.value = Number(t.value) || 0;
      const box = card.querySelector('[data-f="value"]');
      box.value = b.mode === 'amount' ? fmtMoneyInput(b.value) : b.value;
    } else if (f === 'value') {
      if (b.mode === 'amount') {
        const n = parseMoney(t.value); b.value = n; if (!/[a-zà-ỹđ]/i.test(t.value)) t.value = fmtMoneyInput(n);
        const r = card.querySelector('[data-f="range"]'); if (n > Number(r.max)) r.max = String(amountMax(b)); r.value = n;
      } else {
        let v = parseFloat(String(t.value).replace(',', '.'));
        if (!Number.isFinite(v)) v = 0;
        v = Math.min(100, Math.max(0, v)); b.value = v;
        card.querySelector('[data-f="range"]').value = v;
      }
    }
    card.querySelector('[data-hint]').innerHTML = valueHint(b);
    refreshTotal();
  });
  host.addEventListener('change', async (e) => {
    const t0 = e.target;
    // NT-29: đổi tên hũ thì hỏi có đổi luôn icon và hạng mục không (tránh "Quỹ nghỉ hưu" vẫn chứa "Học tập")
    if (t0.dataset.f === 'name') {
      const b = bucketById(t0.closest('[data-b]')?.dataset.b); if (!b) return;
      const before = origName[b.id] || '';
      const now = (b.name || '').trim();
      if (!before || !now || before.trim() === now) { origName[b.id] = now; return; }
      origName[b.id] = now;
      if (!b.categoryIds.length && (!b.icon || b.icon === '💰')) return;
      const ok = await ui.confirm({ title: 'Đổi luôn icon và hạng mục?', message: `Hũ "${before}" đổi tên thành "${now}". Đổi icon theo tên mới và bỏ các hạng mục cũ (${b.categoryIds.map(catName).slice(0, 4).join(', ') || 'không có'}) để chọn lại?`, okText: 'Đổi luôn', cancelText: 'Giữ nguyên' });
      if (!ok) return;
      const g = guessBucket(now, goals);
      b.icon = g.icon; b.categoryIds = g.categoryIds;
      if (g.goalIds.length) { d.buckets.forEach((x) => { x.goalIds = (x.goalIds || []).filter((id) => !g.goalIds.includes(id)); }); b.goalIds = g.goalIds; }
      dirty = true; draw();
      return;
    }
    // ô % : chuẩn hóa lại hiển thị sau khi gõ xong (VD "120" → "100")
    const t = e.target; if (t.dataset.f !== 'value') return;
    const b = bucketById(t.closest('[data-b]')?.dataset.b);
    if (b && b.mode === 'percent') t.value = b.value;
  });

  draw();
  return { get draft() { return d; } };
}

/** Mở trình sửa dạng lớp phủ toàn màn (dùng ở Khởi tạo, nơi chưa vào được trang Công thức). */
export function openEditorOverlay(ctx, initial, { title, onSaved, onClose } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'fx-overlay';
  wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true');
  const host = document.createElement('div');
  host.className = 'view view--plain fx-overlay__view';
  wrap.append(host);
  document.body.append(wrap);
  document.documentElement.classList.add('fx-lock');
  const close = () => { document.documentElement.classList.remove('fx-lock'); wrap.classList.add('is-leaving'); setTimeout(() => wrap.remove(), 240); onClose?.(); };
  mountEditor(host, ctx, initial, { title, overlay: true, onSaved: (f, o) => { onSaved?.(f, o); close(); }, onCancel: close });
  return { close };
}

// ---------------------------------------------------------------- danh sách

function listView(root, ctx) {
  const { store, ui, navigate } = ctx;
  function draw() {
    const s = store.settings();
    const income = Number(s.monthlyIncome) || 0;
    const active = store.activeFormula();
    const all = store.formulas();
    const mine = all.filter((f) => !f.builtin);
    const presets = all.filter((f) => f.builtin);
    const card = (f) => {
      const isActive = f.id === active.id;
      return `<article class="card fx-card${isActive ? ' is-active' : ''}" data-id="${esc(f.id)}">
        <div class="fx-card__top">
          <div class="fx-card__title"><h3>${esc(f.name)}</h3>
            <p class="fx-card__by">${f.author ? `bởi ${esc(f.author)}` : 'Của tôi'}</p></div>
          ${isActive ? `<span class="badge badge--ok">${icon('check', 14)} Đang dùng</span>` : f.builtin ? '<span class="badge badge--neutral">Gợi ý</span>' : ''}
        </div>
        ${f.description ? `<p class="fx-card__desc">${esc(f.description)}</p>` : ''}
        ${formulaBarHTML(f, income)}
        ${formulaLegendHTML(f)}
        <div class="fx-card__actions">
          ${isActive ? '' : `<button class="btn btn--primary btn--sm" data-act="use">Dùng công thức này</button>`}
          <button class="btn btn--soft btn--sm" data-act="edit">${icon('edit', 16)} ${f.builtin ? 'Tạo bản sao để chỉnh' : 'Sửa'}</button>
          <button class="btn btn--ghost btn--sm" data-act="share" aria-label="Chia sẻ">${icon('share', 16)} Chia sẻ</button>
          ${f.builtin ? '' : `<button class="btn btn--ghost btn--sm fx-icon-danger" data-act="del" aria-label="Xoá">${icon('trash', 16)}</button>`}
        </div>
      </article>`;
    };
    root.innerHTML = `
      <header class="page-head">
        <button class="icon-btn" data-act="back" aria-label="Quay lại Cài đặt">${icon('back', 22)}</button>
        <h1>Công thức chi tiêu</h1>
        <button class="icon-btn" data-act="new" aria-label="Tạo công thức mới">${icon('plus', 22)}</button>
      </header>
      <p class="fx-intro">Công thức chia thu nhập thành các <b>hũ</b>. Mỗi khoản chi sẽ được đối chiếu với hạn mức của hũ chứa nó.</p>
      <h2 class="section-title">Đang dùng</h2>
      ${card(active)}
      <h2 class="section-title">Công thức của tôi</h2>
      ${mine.filter((f) => f.id !== active.id).map(card).join('') || `<button class="card fx-create" data-act="new"><span class="fx-create__art">✍️</span><span><b>Tự tạo công thức của tôi</b><br><span class="hint">Theo đúng thói quen chi tiêu của bạn, rồi chia sẻ cho người khác.</span></span></button>`}
      ${mine.filter((f) => f.id !== active.id).length ? `<button class="btn btn--soft btn--block fx-add" data-act="new">${icon('plus', 20)} Tạo công thức mới</button>` : ''}
      <h2 class="section-title">Mẫu nổi tiếng · để tham khảo</h2>
      ${presets.filter((f) => f.id !== active.id).map(card).join('')}`;
  }

  root.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-act]'); if (!t) return;
    const id = t.closest('[data-id]')?.dataset.id;
    const f = id ? store.formula(id) : null;
    switch (t.dataset.act) {
      case 'back': navigate('settings'); break;
      case 'new': navigate('formulas?new=1'); break;
      case 'use': store.saveSettings({ activeFormulaId: f.id }); ui.vibrate?.(12); ui.toast(`Đang dùng "${f.name}"`, { type: 'ok' }); break;
      case 'edit': navigate(f.builtin ? `formulas?copy=${encodeURIComponent(f.id)}` : `formulas?id=${encodeURIComponent(f.id)}`); break;
      case 'share': shareFormula(ctx, f); break;
      case 'del': {
        const ok = await ui.confirm({ title: `Xoá "${f.name}"?`, message: 'Công thức sẽ mất hẳn. Các khoản đã ghi vẫn giữ nguyên.', okText: 'Xoá', danger: true });
        if (ok) { store.deleteFormula(f.id); ui.toast('Đã xoá công thức'); }
        break;
      }
      default:
    }
  });
  draw();
  return store.subscribe(draw);
}

// ---------------------------------------------------------------- xem trước công thức được chia sẻ

function sharedView(root, ctx) {
  const { store, ui, navigate, params } = ctx;
  const f = decodeFormula(params.share, store.categories('chi').map((c) => c.id));
  const onboarded = store.settings().onboarded;
  if (!f) {
    root.innerHTML = `<div class="empty"><div class="empty__art">🧩</div><h3>Link công thức bị hỏng</h3>
      <p>Có thể link bị cắt mất một đoạn khi gửi. Bạn nhờ người chia sẻ gửi lại nhé.</p>
      <button class="btn btn--primary" data-go>${onboarded ? 'Về trang chủ' : 'Bắt đầu dùng Jingle'}</button></div>`;
    root.querySelector('[data-go]').onclick = () => navigate(onboarded ? 'home' : 'onboarding');
    return null;
  }
  const income = Number(store.settings().monthlyIncome) || 0;
  const goal = GOAL_TYPES.find((g) => g.id === f.goalType);
  const cat = (id) => store.category(id);
  root.innerHTML = `
    <div class="fx-shared">
      <div class="fx-shared__hero card card--hero">
        <div class="fx-shared__art" aria-hidden="true">🎁</div>
        <p class="fx-shared__who">${esc(f.author || 'Một người bạn')} chia sẻ công thức</p>
        <h1 class="fx-shared__name">${esc(f.name)}</h1>
        ${goal ? `<span class="fx-shared__goal">${goal.icon} Hợp với: ${esc(goal.name)}</span>` : ''}
      </div>
      ${f.description ? `<p class="fx-card__desc fx-shared__desc">${esc(f.description)}</p>` : ''}
      <div class="card">${formulaBarHTML(f, income)}
        <ul class="list fx-shared__list">${f.buckets.map((b) => `<li class="fx-shared__row">
          <span class="row__icon" style="background:var(--${safeColor(b.color)}-50)">${esc(b.icon)}</span>
          <div class="row__main"><div class="row__title">${esc(b.name)}</div>
            <div class="row__sub">${b.categoryIds.map((id) => esc(cat(id)?.name || '')).filter(Boolean).join(', ') || 'Chưa gán hạng mục'}</div></div>
          <b class="row__end" style="color:var(--${safeColor(b.color)})">${esc(bucketLabel(b))}</b></li>`).join('')}</ul>
      </div>
      <div class="fx-shared__actions">
        <button class="btn btn--primary btn--block" data-act="use">Lưu và dùng ngay</button>
        <button class="btn btn--soft btn--block" data-act="save">Lưu vào công thức của tôi</button>
        <button class="btn btn--ghost btn--block" data-act="skip">Để sau</button>
      </div>
    </div>`;
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]'); if (!t) return;
    const after = () => navigate(store.settings().onboarded ? 'formulas' : 'onboarding?step=formula');
    if (t.dataset.act === 'skip') { navigate(onboarded ? 'home' : 'onboarding'); return; }
    const saved = store.saveFormula({ ...f, author: f.author || 'Bạn bè' });
    if (t.dataset.act === 'use') store.saveSettings({ activeFormulaId: saved.id });
    ui.vibrate?.(12);
    ui.toast(t.dataset.act === 'use' ? `Đang dùng "${saved.name}"` : 'Đã lưu vào công thức của bạn', { type: 'ok' });
    after();
  });
  return null;
}

// ---------------------------------------------------------------- render

export function render(root, ctx) {
  const { store, navigate, params } = ctx;
  if (params.share) return sharedView(root, ctx);
  const author = store.settings().name || '';
  let draft = null; let title;
  if (params.new) { draft = blankFormula(author); title = 'Công thức mới'; }
  else if (params.copy) { const f = store.formula(params.copy); if (f) { draft = copyOf(f, author); title = 'Chỉnh bản sao'; } }
  else if (params.id) { const f = store.formula(params.id); if (f && !f.builtin) { draft = f; title = 'Sửa công thức'; } else if (f) { draft = copyOf(f, author); title = 'Chỉnh bản sao'; } }
  if (draft) {
    mountEditor(root, ctx, draft, { title, onSaved: () => navigate('formulas'), onCancel: () => navigate('formulas') });
    return null;
  }
  return listView(root, ctx);
}
