// Tiện ích giao diện dùng chung: toast, bottom sheet, confirm, icon SVG, sự kiện app.
import { escapeHTML } from './format.js';

const bus = new EventTarget();
export function emit(name, detail) { bus.dispatchEvent(new CustomEvent(name, { detail })); }
export function on(name, fn) { const h = (e) => fn(e.detail); bus.addEventListener(name, h); return () => bus.removeEventListener(name, h); }

// ---------- Toast ----------
let wrap;
export function toast(message, { type = 'default', action, onAction, duration = 3200 } = {}) {
  if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toast-wrap'; wrap.setAttribute('aria-live', 'polite'); document.body.append(wrap); }
  const el = document.createElement('div');
  el.className = `toast toast--${type}`;
  el.innerHTML = `<span class="toast__msg">${escapeHTML(message)}</span>${action ? `<button class="toast__action">${escapeHTML(action)}</button>` : ''}`;
  const close = () => { el.style.transition = 'opacity .2s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 200); };
  if (action) el.querySelector('.toast__action').onclick = () => { onAction?.(); close(); };
  wrap.append(el); setTimeout(close, duration);
  return close;
}

// ---------- Bottom sheet ----------
/**
 * Mở bottom sheet. content: chuỗi HTML hoặc Node. Trả về { el, body, close }.
 * onClose được gọi khi đóng (chạm nền, vuốt, hoặc close()).
 */
export function sheet({ title = '', content = '', onClose, dismissible = true } = {}) {
  const backdrop = document.createElement('div'); backdrop.className = 'sheet-backdrop';
  const el = document.createElement('section'); el.className = 'sheet'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.innerHTML = `<div class="sheet__grip"></div>${title ? `<h2 class="sheet__title">${escapeHTML(title)}</h2>` : ''}<div class="sheet__body"></div>`;
  const body = el.querySelector('.sheet__body');
  if (typeof content === 'string') body.innerHTML = content; else if (content) body.append(content);
  document.body.append(backdrop, el);
  requestAnimationFrame(() => { backdrop.classList.add('is-open'); el.classList.add('is-open'); });
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    backdrop.classList.remove('is-open'); el.classList.remove('is-open');
    setTimeout(() => { backdrop.remove(); el.remove(); }, 380); onClose?.();
  };
  if (dismissible) backdrop.onclick = close;
  // vuốt xuống để đóng
  let y0 = null;
  el.addEventListener('touchstart', (e) => { if (el.scrollTop <= 0) y0 = e.touches[0].clientY; }, { passive: true });
  el.addEventListener('touchmove', (e) => { if (y0 == null) return; const dy = e.touches[0].clientY - y0; if (dy > 0) el.style.transform = `translate(-50%, ${dy}px)`; }, { passive: true });
  el.addEventListener('touchend', (e) => { if (y0 == null) return; const dy = e.changedTouches[0].clientY - y0; el.style.transform = ''; y0 = null; if (dy > 110 && dismissible) close(); });
  return { el, body, close };
}

/** Hộp xác nhận dạng sheet. Trả về Promise<boolean>. */
export function confirm({ title = 'Bạn chắc chứ?', message = '', okText = 'Đồng ý', cancelText = 'Thôi', danger = false } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const s = sheet({
      title,
      content: `<p style="margin:0;color:var(--ink-2)">${escapeHTML(message)}</p>
        <div class="sheet__actions"><button class="btn ${danger ? 'btn--danger' : 'btn--primary'} btn--block" data-ok>${escapeHTML(okText)}</button>
        <button class="btn btn--ghost btn--block" data-cancel>${escapeHTML(cancelText)}</button></div>`,
      onClose: () => { if (!done) resolve(false); },
    });
    s.body.querySelector('[data-ok]').onclick = () => { done = true; resolve(true); s.close(); };
    s.body.querySelector('[data-cancel]').onclick = () => { done = true; resolve(false); s.close(); };
  });
}

export function vibrate(pattern = 12) { try { navigator.vibrate?.(pattern); } catch { /* bỏ qua */ } }

// ---------- Icon SVG (nét 1.75, kế thừa currentColor) ----------
const P = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
  history: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  mic: '<rect x="9" y="2.5" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3.5M8.5 21.5h7"/>',
  keyboard: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M18 13h.01M9 15.5h6"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.8"/><path d="m21 15-5-5L5 21"/>',
  paste: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4V3h6v1M9 10h6M9 14h6"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  back: '<path d="m15 6-6 6 6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  share: '<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="m14 6 4 4"/>',
  lock: '<rect x="4" y="10.5" width="16" height="10.5" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  face: '<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9.5 16a3.5 3.5 0 0 0 5 0"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  download: '<path d="M12 3v12M7 10l5 5 5-5M4 19h16"/>',
  upload: '<path d="M12 21V9M7 14l5-5 5 5M4 5h16"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h12v4"/><rect x="3" y="7" width="18" height="13" rx="2.5"/><path d="M16 13.5h2"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
};
export function icon(name, size = 24) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
}

export const ui = { toast, sheet, confirm, vibrate, icon, emit, on };
export default ui;
