// Ô số tiền dùng chung (2.2). Một chỗ cho mọi nơi nhập tiền: khởi tạo, hồ sơ, ví, định kỳ, mục tiêu, hạn mức, công thức, thẻ xác nhận.
// - Định dạng nghìn "6.000.000" ngay khi gõ, NHƯNG giữ con trỏ đúng chỗ: tính lại theo số chữ số đứng trước con trỏ.
// - Xoá được từng chữ số ở bất kỳ đâu; xoá lùi qua dấu chấm thì xoá chữ số đứng trước dấu chấm.
// - Xoá chữ số đầu ("6.000.000" → "000.000") giữ các số 0 để gõ số mới vào đầu, không bắt xoá cả loạt số 0.
// - Dán/gõ kèm chữ ("45tr", "3tr5", "500k") vẫn hiểu; rời ô thì đổi về số đã định dạng.
// - Thanh phụ khi đang nhập: nút "000", "×1.000", "×1 triệu" và dòng đọc số "= sáu triệu đồng".
// Phần logic (reformat, deleteAcrossSeparator, insertAt, readVND) là hàm thuần, test bằng node: tests/money-input.test.mjs.

import { parseAmount } from './parser.js';

export const MAX_DIGITS = 13;
const HAS_WORD = /[a-zA-ZÀ-ỹđĐ]/;

/** "6000000" → "6.000.000" (giữ cả số 0 đầu nếu có: "000000" → "000.000"). */
export function groupDigits(d) {
  const s = String(d || '');
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i > 0 && (s.length - i) % 3 === 0) out += '.';
    out += s[i];
  }
  return out;
}
/** Vị trí trong chuỗi đã định dạng ngay sau chữ số thứ n (n = 0 → 0). */
export function caretAfterDigits(str, n) {
  if (n <= 0) return 0;
  let c = 0;
  for (let i = 0; i < str.length; i++) { if (/\d/.test(str[i])) { c++; if (c === n) return i + 1; } }
  return str.length;
}

/**
 * Chuỗi trong ô sau khi trình duyệt sửa + vị trí con trỏ → { value, caret, number }.
 * Số 0 ở đầu chỉ giữ lại khi con trỏ đang ở đầu ô (người dùng vừa xoá chữ số đầu để gõ số khác).
 */
export function reformat(raw, caret = String(raw ?? '').length) {
  const s = String(raw ?? '');
  const cut = Math.max(0, Math.min(s.length, caret ?? s.length));
  let before = s.slice(0, cut).replace(/\D/g, '').length;
  let digits = s.replace(/\D/g, '');
  if (digits.length > MAX_DIGITS) {
    // gõ thêm khi đã đủ độ dài: bỏ phần thừa ở chỗ vừa gõ (trước con trỏ)
    const extra = digits.length - MAX_DIGITS;
    const at = Math.max(0, before - extra);
    digits = digits.slice(0, at) + digits.slice(before);
    before = at;
  }
  const lead = (digits.match(/^0+/) || [''])[0].length;
  if (lead && before > 0) {
    // con trỏ không ở đầu: bỏ số 0 đầu (gõ "05" → "5"), lùi con trỏ theo số 0 đã bỏ đứng trước nó
    digits = digits.slice(lead);
    before = Math.max(0, before - Math.min(lead, before));
  }
  const value = groupDigits(digits);
  return { value, caret: caretAfterDigits(value, before), number: digits ? Number(digits) : 0 };
}

/**
 * Xoá 1 ký tự khi bên cạnh con trỏ là dấu chấm: xoá chữ số liền trước (lùi) hoặc liền sau (tới) dấu chấm.
 * Trả { raw, caret } (chưa định dạng lại) hoặc null khi để trình duyệt tự xoá.
 */
export function deleteAcrossSeparator(value, start, end, dir = 'back') {
  const s = String(value ?? '');
  if (start !== end) return null;
  if (dir === 'back') {
    if (start <= 0 || /\d/.test(s[start - 1])) return null;
    let j = start - 2; while (j >= 0 && !/\d/.test(s[j])) j--;
    if (j < 0) return null;
    return { raw: s.slice(0, j) + s.slice(j + 1), caret: j };
  }
  if (start >= s.length || /\d/.test(s[start])) return null;
  let j = start + 1; while (j < s.length && !/\d/.test(s[j])) j++;
  if (j >= s.length) return null;
  return { raw: s.slice(0, j) + s.slice(j + 1), caret: start };
}
/** Chèn chuỗi vào vị trí con trỏ (thay vùng đang chọn) → { raw, caret }. */
export function insertAt(value, start, end, text) {
  const s = String(value ?? '');
  const a = Math.max(0, Math.min(s.length, start ?? s.length));
  const b = Math.max(a, Math.min(s.length, end ?? a));
  return { raw: s.slice(0, a) + text + s.slice(b), caret: a + text.length };
}

// ---------------------------------------------------------------- đọc số thành chữ
const ONES = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
function read3(n, full) {
  const h = Math.floor(n / 100), t = Math.floor((n % 100) / 10), u = n % 10;
  const out = [];
  if (full || h) out.push(`${ONES[h]} trăm`);
  if (t > 1) {
    out.push(`${ONES[t]} mươi`);
    if (u === 1) out.push('mốt'); else if (u === 4) out.push('tư'); else if (u === 5) out.push('lăm'); else if (u) out.push(ONES[u]);
  } else if (t === 1) {
    out.push('mười');
    if (u === 5) out.push('lăm'); else if (u) out.push(ONES[u]);
  } else if (u) {
    if (full || h) out.push('linh');
    out.push(ONES[u]);
  }
  return out.join(' ');
}
/** 6000000 → "sáu triệu đồng"; 1250000 → "một triệu hai trăm năm mươi nghìn đồng". */
export function readVND(num) {
  let n = Math.floor(Math.abs(Number(num) || 0));
  if (!n) return '';
  const units = ['', ' nghìn', ' triệu', ' tỷ', ' nghìn tỷ'];
  const groups = [];
  while (n > 0) { groups.push(n % 1000); n = Math.floor(n / 1000); }
  const parts = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    if (!g) continue;
    const full = i < groups.length - 1; // nhóm sau nhóm đầu: đọc đủ "không trăm", "linh"
    parts.push(read3(g, full) + units[i]);
  }
  return `${parts.join(' ')} đồng`;
}

// ---------------------------------------------------------------- gắn vào ô nhập (DOM)
let _parse = parseAmount;
/** Đổi bộ hiểu số tiền có chữ (mặc định parseAmount của parser: "45tr", "3tr5", "2 củ"). */
export function setParser(fn) { if (typeof fn === 'function') _parse = fn; }
function parseLoose(s) {
  const str = String(s ?? '').trim();
  if (!str) return 0;
  if (HAS_WORD.test(str) && _parse) { try { const v = _parse(str); return Number.isFinite(v) && v > 0 ? Math.round(v) : 0; } catch { return 0; } }
  const d = str.replace(/\D/g, '');
  return d ? Number(d) : 0;
}
const nf = typeof Intl !== 'undefined' ? new Intl.NumberFormat('vi-VN') : { format: (n) => groupDigits(String(n)) };

/**
 * Gắn hành vi ô tiền cho <input>. opts:
 *   onChange(n)          gọi mỗi lần số đổi
 *   tools (true)         hiện thanh phụ "000 · ×1.000 · ×1 triệu" khi đang nhập
 *   reading (true)       hiện dòng đọc số "= sáu triệu đồng"
 *   host                 phần tử bọc ô (thanh phụ chèn ngay sau); mặc định tự tìm
 * Trả { set(n), get() }. Gắn lại lần 2 trên cùng ô thì chỉ cập nhật onChange.
 */
export function attachMoneyInput(input, opts = {}) {
  if (!input) return null;
  if (input._money) { input._money.onChange = opts.onChange || input._money.onChange; return input._money.api; }
  const o = { tools: true, reading: true, ...opts };
  input.setAttribute('inputmode', 'numeric');
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('autocorrect', 'off');
  input.setAttribute('spellcheck', 'false');
  const self = { onChange: o.onChange, api: null };
  input._money = self;
  let num = parseLoose(input.value);
  let bar = null, readEl = null, msgBad = false;

  const host = o.host || input.closest('.pf-money, .ob-money, .ob-q__box, .fx-value__box, .pf-ob-money, .money-box') || input;
  function ensureBar() {
    if (bar || (!o.tools && !o.reading)) return;
    bar = document.createElement('div');
    bar.className = 'money-aid';
    bar.innerHTML = `<span class="money-aid__read" aria-live="polite"></span>${o.tools ? `<span class="money-aid__tools" role="group" aria-label="Nhập nhanh">
      <button type="button" class="money-aid__btn" data-mx="000" aria-label="Thêm 3 số 0">000</button>
      <button type="button" class="money-aid__btn" data-mx="k" aria-label="Nhân 1 nghìn">×1.000</button>
      <button type="button" class="money-aid__btn" data-mx="tr" aria-label="Nhân 1 triệu">×1 triệu</button></span>` : ''}`;
    readEl = bar.querySelector('.money-aid__read');
    host.insertAdjacentElement('afterend', bar);
    // giữ bàn phím và tiêu điểm khi chạm nút
    bar.addEventListener('pointerdown', (e) => { if (e.target.closest('[data-mx]')) e.preventDefault(); });
    bar.addEventListener('mousedown', (e) => { if (e.target.closest('[data-mx]')) e.preventDefault(); });
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-mx]'); if (!b) return;
      e.preventDefault();
      const k = b.dataset.mx;
      if (k === '000') {
        const st = input.selectionStart ?? input.value.length, en = input.selectionEnd ?? st;
        const ins = HAS_WORD.test(input.value) ? { raw: input.value + '000', caret: input.value.length + 3 } : insertAt(input.value, st, en, '000');
        apply(ins.raw, ins.caret);
      } else {
        const base = parseLoose(input.value) || 0;
        if (!base) { input.focus(); return; }
        const n = Math.min(base * (k === 'tr' ? 1e6 : 1e3), 10 ** MAX_DIGITS - 1);
        setNum(n, true);
      }
      try { input.focus({ preventScroll: true }); } catch { /* bỏ qua */ }
    });
  }
  function showRead() {
    if (!readEl) return;
    if (msgBad) return;
    const t = o.reading && num >= 1000 ? `= ${readVND(num)}` : '';
    readEl.textContent = t;
  }
  function emit() { self.onChange?.(num); }
  // Đặt con trỏ; Safari iOS đôi khi đẩy con trỏ về cuối sau khi đổi value, nên đặt lại ở khung hình kế tiếp nếu bị lệch
  function placeCaret(c) {
    if (document.activeElement !== input) return;
    try { input.setSelectionRange(c, c); } catch { /* bỏ qua */ }
    const want = input.value;
    requestAnimationFrame(() => {
      if (document.activeElement === input && input.value === want && c !== want.length && input.selectionStart === want.length) { try { input.setSelectionRange(c, c); } catch { /* bỏ qua */ } }
    });
  }
  function apply(raw, caret) {
    if (HAS_WORD.test(raw)) {
      // gõ/dán kèm chữ: giữ nguyên chữ, xem trước con số
      input.value = raw;
      num = parseLoose(raw);
      ensureBar();
      msgBad = !num;
      if (readEl) {
        readEl.textContent = num ? `= ${nf.format(num)}đ` : 'Chưa hiểu số tiền, VD: 45tr, 3tr5, 500k';
        readEl.classList.toggle('is-bad', msgBad);
      }
      emit(); return;
    }
    msgBad = false; readEl?.classList.remove('is-bad');
    const r = reformat(raw, caret);
    input.value = r.value;
    placeCaret(r.caret);
    num = r.number;
    showRead(); emit();
  }
  function setNum(n, fire = false) {
    num = Math.max(0, Math.round(Number(n) || 0));
    input.value = num ? groupDigits(String(num)) : '';
    msgBad = false; readEl?.classList.remove('is-bad');
    if (document.activeElement === input) { try { input.setSelectionRange(input.value.length, input.value.length); } catch { /* bỏ qua */ } }
    showRead();
    if (fire) emit();
  }

  input.addEventListener('beforeinput', (e) => {
    if (HAS_WORD.test(input.value)) return;
    const t = e.inputType;
    if (t !== 'deleteContentBackward' && t !== 'deleteContentForward') return;
    const d = deleteAcrossSeparator(input.value, input.selectionStart, input.selectionEnd, t === 'deleteContentBackward' ? 'back' : 'fwd');
    if (!d) return;
    e.preventDefault();
    apply(d.raw, d.caret);
  });
  input.addEventListener('input', () => apply(input.value, input.selectionEnd ?? input.value.length));
  input.addEventListener('focus', () => { ensureBar(); bar?.classList.add('is-on'); showRead(); });
  input.addEventListener('blur', () => {
    bar?.classList.remove('is-on');
    // rời ô: chuẩn hoá ("45tr" → "45.000.000", "000.000" → "")
    const n = parseLoose(input.value);
    if (HAS_WORD.test(input.value) && !n) return; // để nguyên chữ chưa hiểu, dòng báo vẫn hiện
    const v = n ? groupDigits(String(n)) : '';
    if (v !== input.value) { input.value = v; num = n; msgBad = false; readEl?.classList.remove('is-bad'); showRead(); emit(); }
  });

  self.api = { set: (n) => setNum(n, false), get: () => num, input };
  // giá trị ban đầu chưa định dạng ("6000000") → định dạng
  if (input.value && !HAS_WORD.test(input.value)) input.value = num ? groupDigits(String(num)) : '';
  return self.api;
}
