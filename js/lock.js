// Khóa app Kipi: Face ID / vân tay (passkey WebAuthn trên máy) + mã PIN dự phòng.
//
// LƯU Ý BẢO MẬT — đây là KHÓA CỤC BỘ:
// Bản 1 không có máy chủ, nên không có bên thứ ba kiểm tra chữ ký passkey. Mục đích của khóa là ngăn người khác
// cầm máy mở app xem chi tiêu (giống khóa ứng dụng trên điện thoại), KHÔNG phải bảo mật kiểu máy chủ:
// ai có quyền truy cập công cụ lập trình của trình duyệt vẫn đọc được dữ liệu trong localStorage.
// Ta chỉ dựa vào việc hệ điều hành xác minh người dùng (Face ID/vân tay/mật mã máy) trước khi trả credential.
//
// iOS: WebAuthn chỉ chạy trên HTTPS (GitHub Pages ổn) và trong PWA "Thêm vào MH chính" cần iOS 16+.
// Safari có thể đòi thao tác chạm mới cho gọi Face ID → nếu tự gọi thất bại, người dùng bấm nút "Mở bằng Face ID".

const AUTO_LOCK_MS = 5 * 60 * 1000;   // ẩn app quá 5 phút → khóa lại
const MAX_TRIES = 5;                  // sai 5 lần → chờ
const WAIT_MS = 30 * 1000;            // chờ 30 giây
const GUARD_KEY = 'jingle.lock-guard'; // khóa nội bộ giữ tên cũ (trước khi đổi tên thành Kipi) để không mất bộ đếm; đếm số lần sai (giữ qua tải lại trang để không lách được bằng F5)

// ---------- Tiện ích ----------
const enc = new TextEncoder();
const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));
function b64url(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = ''; for (const b of u8) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function fromB64url(str) {
  const s = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const vibrate = (p) => { try { navigator.vibrate?.(p); } catch { /* bỏ qua */ } };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const getLock = (store) => store.settings().lock || { type: 'none' };

function readGuard() { try { return JSON.parse(localStorage.getItem(GUARD_KEY)) || { fails: 0, until: 0 }; } catch { return { fails: 0, until: 0 }; } }
function writeGuard(g) { try { localStorage.setItem(GUARD_KEY, JSON.stringify(g)); } catch { /* bỏ qua */ } }

// ---------- Hỗ trợ passkey ----------
/** Kiểm tra nhanh (đồng bộ): trình duyệt có WebAuthn và đang chạy HTTPS. */
export function isPasskeySupported() {
  return typeof window !== 'undefined' && !!window.PublicKeyCredential && window.isSecureContext === true;
}
/** Kiểm tra đầy đủ (bất đồng bộ): máy có Face ID / vân tay / Windows Hello dùng được không. */
export async function passkeyAvailable() {
  if (!isPasskeySupported()) return false;
  try { return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; }
}

async function createPasskey(displayName) {
  const cred = await navigator.credentials.create({
    publicKey: {
      rp: { name: 'Kipi' },                 // rp.id để mặc định = hostname hiện tại
      user: { id: randomBytes(16), name: 'kipi', displayName: displayName || 'Kipi' },
      challenge: randomBytes(32),               // không có máy chủ → challenge chỉ cần ngẫu nhiên
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
      attestation: 'none',
      timeout: 60000,
    },
  });
  if (!cred) throw new Error('Không tạo được khóa');
  return b64url(cred.rawId);
}

/** Gọi Face ID / vân tay. Trả true nếu đúng credential và hệ điều hành đã xác minh người dùng. */
async function verifyPasskey(credentialId) {
  if (!credentialId || !isPasskeySupported()) return false;
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge: randomBytes(32),
      allowCredentials: [{ type: 'public-key', id: fromB64url(credentialId), transports: ['internal', 'hybrid'] }],
      userVerification: 'required',
      timeout: 60000,
    },
  });
  if (!assertion || b64url(assertion.rawId) !== credentialId) return false;
  // authenticatorData: byte 32 là cờ; bit 0x04 = User Verified
  const flags = new Uint8Array(assertion.response.authenticatorData)[32];
  return (flags & 0x04) === 0x04;
}

// ---------- PIN ----------
async function hashPin(pin, salt) { return sha256Hex(salt + pin); }
async function checkPin(lock, pin) {
  if (!lock.pinHash || !lock.pinSalt) return false;
  return (await hashPin(pin, lock.pinSalt)) === lock.pinHash;
}

// ---------- CSS màn khóa & bàn phím số (chèn 1 lần) ----------
function ensureStyles() {
  if (document.getElementById('kc-lock-style')) return;
  const st = document.createElement('style');
  st.id = 'kc-lock-style';
  st.textContent = `
.kc-lock { position: fixed; inset: 0; z-index: 1000; display: grid; place-items: center; overflow-y: auto;
  background: var(--brand-deep-grad); color: var(--on-brand);
  padding: calc(var(--safe-top) + var(--sp-6)) var(--sp-5) calc(var(--safe-bottom) + var(--sp-6));
  animation: kc-fade var(--dur-2) var(--ease); }
.kc-lock::before { content: ''; position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(60% 40% at 50% 18%, rgba(62,240,192,.22), transparent 70%),
              radial-gradient(70% 45% at 100% 0%, rgba(255,200,61,.12), transparent 70%); }
.kc-lock.is-leaving { animation: kc-out var(--dur-3) var(--ease) forwards; }
.kc-lock__inner { position: relative; width: 100%; max-width: 360px; display: grid; justify-items: center; gap: var(--sp-4); text-align: center; }
.kc-lock__logo { width: 76px; height: 76px; border-radius: 20px; box-shadow: 0 0 0 1px rgba(255,255,255,.14), 0 0 36px rgba(62,240,192,.35), 0 12px 32px rgba(0,0,0,.35); }
.kc-lock__hello { margin: var(--sp-2) 0 0; font-size: var(--fs-2xl); font-weight: var(--fw-bold); letter-spacing: -.02em; }
.kc-lock__sub { margin: 0; color: var(--on-brand-2); font-size: var(--fs-md); min-height: 1.45em; }
.kc-lock__face { margin-top: var(--sp-2); background: rgba(255,255,255,.12); color: var(--on-brand); border: 1.5px solid rgba(255,255,255,.30);
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); }
.kc-lock__face:active { background: rgba(255,255,255,.26); }
.kc-lock__link { color: var(--on-brand-2); font-size: var(--fs-sm); font-weight: var(--fw-medium); min-height: 44px; padding: 0 var(--sp-3); }
.kc-lock__panel { background: rgba(0,0,0,.22); color: var(--on-brand); border-radius: var(--r-lg); padding: var(--sp-4); font-size: var(--fs-sm); text-align: left; display: grid; gap: var(--sp-3); }
.kc-lock__panel p { margin: 0; }
.kc-lock__wipe { background: var(--surface); color: var(--danger-ink); box-shadow: inset 0 0 0 1px var(--line-strong); }
.kc-lock__warn { color: var(--warn-ink); font-weight: var(--fw-semibold); }
@keyframes kc-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes kc-out { to { opacity: 0; transform: scale(1.04); } }

.kc-pad { display: grid; justify-items: center; gap: var(--sp-5); width: 100%; }
.kc-pad__dots { display: flex; gap: 14px; height: 18px; align-items: center; }
.kc-pad__dot { width: 14px; height: 14px; border-radius: 50%; border: 2px solid currentColor; opacity: .55;
  transition: transform var(--dur-1) var(--ease-spring), background var(--dur-1), opacity var(--dur-1); }
.kc-pad__dot.is-on { background: currentColor; opacity: 1; transform: scale(1.12); }
.kc-pad__dot.is-ghost { opacity: .2; border-style: dashed; }
.kc-pad__keys { display: grid; grid-template-columns: repeat(3, 76px); gap: 14px 24px; }
.kc-key { width: 76px; height: 76px; border-radius: 50%; display: grid; place-items: center; align-content: center;
  font-size: 30px; font-weight: var(--fw-medium); font-variant-numeric: tabular-nums; line-height: 1;
  background: var(--surface-2); color: var(--ink); box-shadow: var(--sh-1);
  transition: transform var(--dur-1) var(--ease), background var(--dur-1); user-select: none; -webkit-user-select: none; }
.kc-key small { display: block; font-size: 9px; letter-spacing: .14em; font-weight: var(--fw-semibold); opacity: .55; margin-top: 3px; height: 10px; }
.kc-key:active { transform: scale(.92); background: var(--primary-50); }
.kc-key--fn { background: transparent; box-shadow: none; color: var(--ink-2); }
.kc-key--fn:active { background: var(--bg-deep); }
.kc-key[hidden] { visibility: hidden; display: grid; }
.kc-pad__msg { min-height: 20px; font-size: var(--fs-sm); color: var(--ink-3); margin: 0; }
.kc-pad__msg.is-err { color: var(--danger); font-weight: var(--fw-semibold); }
.kc-pad.is-shake .kc-pad__dots { animation: kc-shake 420ms var(--ease); }
.kc-pad.is-busy .kc-pad__keys { opacity: .4; pointer-events: none; }
@keyframes kc-shake { 0%,100% { transform: none; } 20% { transform: translateX(-12px); } 40% { transform: translateX(10px); } 60% { transform: translateX(-7px); } 80% { transform: translateX(4px); } }

/* Phiên bản trên nền thương hiệu (màn khóa) */
.kc-pad--brand { color: var(--on-brand); }
.kc-pad--brand .kc-key { background: rgba(255,255,255,.10); color: var(--on-brand); box-shadow: none; border: 1px solid rgba(255,255,255,.16); }
.kc-pad--brand .kc-key:active { background: rgba(255,255,255,.32); }
.kc-pad--brand .kc-key--fn { background: transparent; border-color: transparent; color: var(--on-brand); }
.kc-pad--brand .kc-pad__msg { color: var(--on-brand-2); }
.kc-pad--brand .kc-pad__msg.is-err { color: var(--danger-ink); }
.kc-pad__title { margin: 0; font-size: var(--fs-lg); font-weight: var(--fw-semibold); }
@media (max-height: 640px) { .kc-pad__keys { grid-template-columns: repeat(3, 66px); gap: 10px 22px; } .kc-key { width: 66px; height: 66px; font-size: 26px; } }
`;
  document.head.append(st);
}

const ICON_FACE = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><path d="M9 9.5v1M15 9.5v1M12 9.5v3.5h-1M9.5 16a3.5 3.5 0 0 0 5 0"/></svg>';
const ICON_DEL = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z"/><path d="m17 9-6 6M11 9l6 6"/></svg>';
const LETTERS = ['', '', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ'];

/**
 * Bàn phím PIN tự vẽ.
 * opts: { brand, title, length (số cố định → tự gửi khi đủ), min, max, onFace, onSubmit(pin) → bool|Promise<bool> }
 * Trả { el, setMessage(text, err), shake(), clear(), setBusy(bool), setTitle(text) }.
 */
function createPad({ brand = false, title = '', length = 0, min = 4, max = 6, onFace = null, onSubmit }) {
  ensureStyles();
  const el = document.createElement('div');
  el.className = 'kc-pad' + (brand ? ' kc-pad--brand' : '');
  el.innerHTML = `
    ${title ? `<p class="kc-pad__title">${esc(title)}</p>` : ''}
    <div class="kc-pad__dots" aria-hidden="true"></div>
    <p class="kc-pad__msg" role="status" aria-live="polite"></p>
    <div class="kc-pad__keys" role="group" aria-label="Bàn phím mã PIN">
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" class="kc-key" data-k="${n}" aria-label="${n}">${n}<small>${LETTERS[n]}</small></button>`).join('')}
      <button type="button" class="kc-key kc-key--fn" data-fn="left" aria-label="Mở bằng Face ID" ${onFace ? '' : 'hidden'}>${ICON_FACE}</button>
      <button type="button" class="kc-key" data-k="0" aria-label="0">0<small></small></button>
      <button type="button" class="kc-key kc-key--fn" data-fn="del" aria-label="Xóa">${ICON_DEL}</button>
    </div>`;
  const dotsEl = el.querySelector('.kc-pad__dots');
  const msgEl = el.querySelector('.kc-pad__msg');
  const delBtn = el.querySelector('[data-fn="del"]');
  let pin = '';
  let busy = false;

  function draw() {
    const total = length || Math.max(min, Math.min(max, pin.length + (pin.length < max ? 1 : 0)));
    dotsEl.innerHTML = Array.from({ length: length || max }, (_, i) =>
      `<span class="kc-pad__dot${i < pin.length ? ' is-on' : ''}${!length && i >= total ? ' is-ghost' : ''}"></span>`).join('');
    // Chế độ đặt PIN (độ dài 4–6): khi đã đủ tối thiểu, nút trái thành "OK"
    if (!length) {
      const left = el.querySelector('[data-fn="left"]');
      const ready = pin.length >= min;
      left.hidden = !ready;
      left.innerHTML = '<span style="font-size:16px;font-weight:700">OK</span>';
      left.setAttribute('aria-label', 'Xác nhận mã PIN');
    }
    delBtn.style.visibility = pin.length ? 'visible' : 'hidden';
  }
  async function submit() {
    if (busy) return;
    const value = pin;
    busy = true;
    let ok = false;
    try { ok = await onSubmit(value); } finally { busy = false; }
    if (!ok) pin = '';
    draw();
  }
  function press(k) {
    if (busy || pin.length >= (length || max)) return;
    pin += k; vibrate(6); draw();
    if (length ? pin.length === length : pin.length === max) setTimeout(submit, 120);
  }
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
    if (b.dataset.k != null) press(b.dataset.k);
    else if (b.dataset.fn === 'del') { pin = pin.slice(0, -1); draw(); }
    else if (b.dataset.fn === 'left') { if (!length) { if (pin.length >= min) submit(); } else onFace?.(); }
  });
  // Bàn phím vật lý (máy tính)
  const onKey = (e) => {
    if (!el.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (/^[0-9]$/.test(e.key)) press(e.key);
    else if (e.key === 'Backspace') { pin = pin.slice(0, -1); draw(); }
    else if (e.key === 'Enter' && !length && pin.length >= min) submit();
  };
  document.addEventListener('keydown', onKey);
  draw();
  return {
    el,
    setMessage(text, err = false) { msgEl.textContent = text || ''; msgEl.classList.toggle('is-err', !!err); },
    setTitle(text) { const t = el.querySelector('.kc-pad__title'); if (t) t.textContent = text; },
    shake() { el.classList.remove('is-shake'); void el.offsetWidth; el.classList.add('is-shake'); vibrate([70, 40, 70]); },
    clear() { pin = ''; draw(); },
    setBusy(v) { el.classList.toggle('is-busy', !!v); },
    destroy() { document.removeEventListener('keydown', onKey); },
  };
}

// ---------- Đặt PIN (sheet) ----------
/** Hỏi PIN mới 2 lần trong bottom sheet. Trả { pinHash, pinSalt, pinLength } hoặc null nếu hủy. */
function askNewPin(ctx, { title = 'Đặt mã PIN', note = 'Chọn 4–6 số dễ nhớ với bạn, khó đoán với người khác.' } = {}) {
  return new Promise((resolve) => {
    let first = null;
    let done = false;
    const wrap = document.createElement('div');
    wrap.innerHTML = `<p class="hint" style="text-align:center;margin:-8px 0 16px;font-size:var(--fs-sm)">${esc(note)}</p>`;
    const pad = createPad({
      title: 'Nhập mã PIN mới',
      onSubmit: async (pin) => {
        if (!first) {
          first = pin; pad.setTitle('Nhập lại để xác nhận'); pad.setMessage('');
          return false; // xóa ô để nhập lại
        }
        if (pin !== first) {
          first = null; pad.shake(); pad.setTitle('Nhập mã PIN mới'); pad.setMessage('Hai lần nhập chưa khớp, mình làm lại nhé', true);
          return false;
        }
        const pinSalt = b64url(randomBytes(16));
        const pinHash = await hashPin(pin, pinSalt);
        done = true; s.close(); resolve({ pinHash, pinSalt, pinLength: pin.length });
        return true;
      },
    });
    wrap.append(pad.el);
    const s = ctx.ui.sheet({ title, content: wrap, onClose: () => { pad.destroy(); if (!done) resolve(null); } });
  });
}

/** Xác thực lại PIN trong sheet (dùng khi tắt/đổi khóa). Trả true/false. */
function askPin(ctx, lock, title = 'Nhập mã PIN') {
  return new Promise((resolve) => {
    let done = false;
    const pad = createPad({
      length: lock.pinLength || 0, title,
      onSubmit: async (pin) => {
        const g = readGuard();
        if (g.until > Date.now()) { pad.setMessage(`Thử lại sau ${Math.ceil((g.until - Date.now()) / 1000)} giây`, true); return false; }
        if (await checkPin(lock, pin)) { writeGuard({ fails: 0, until: 0 }); done = true; s.close(); resolve(true); return true; }
        const fails = g.fails + 1;
        writeGuard(fails >= MAX_TRIES ? { fails: 0, until: Date.now() + WAIT_MS } : { fails, until: 0 });
        pad.shake(); pad.setMessage(fails >= MAX_TRIES ? 'Sai quá 5 lần, chờ 30 giây nhé' : `Mã PIN chưa đúng (còn ${MAX_TRIES - fails} lần)`, true);
        return false;
      },
    });
    const s = ctx.ui.sheet({ content: pad.el, onClose: () => { pad.destroy(); if (!done) resolve(false); } });
  });
}

/** Xác thực người dùng hiện tại: thử Face ID trước (nếu có), không được thì PIN. */
export async function verify(ctx) {
  const lock = getLock(ctx.store);
  if (lock.type === 'none') return true;
  if (lock.type === 'passkey' && lock.credentialId) {
    try { if (await verifyPasskey(lock.credentialId)) return true; } catch { /* hủy → dùng PIN */ }
  }
  return askPin(ctx, lock);
}

// ---------- API cài đặt ----------
/** Bật khóa bằng mã PIN. Trả true nếu đã bật. */
export async function setupPin(ctx) {
  const lock = getLock(ctx.store);
  if (lock.type !== 'none' && !(await verify(ctx))) return false;
  const pin = await askNewPin(ctx);
  if (!pin) return false;
  // Nếu đang dùng passkey thì giữ passkey, chỉ đổi PIN dự phòng
  const keepPasskey = lock.type === 'passkey' && lock.credentialId;
  ctx.store.saveSettings({ lock: keepPasskey ? { ...lock, ...pin } : { type: 'pin', ...pin } });
  writeGuard({ fails: 0, until: 0 });
  ctx.ui.vibrate?.(12);
  ctx.ui.toast(keepPasskey ? 'Đã đổi mã PIN dự phòng' : 'Đã bật khóa bằng mã PIN', { type: 'ok' });
  return true;
}

/** Bật khóa Face ID / vân tay (passkey trên máy) + bắt buộc đặt PIN dự phòng. Trả true nếu đã bật. */
export async function setupPasskey(ctx) {
  if (!(await passkeyAvailable())) {
    ctx.ui.toast('Máy này chưa hỗ trợ Face ID cho web. Bạn dùng mã PIN nhé.', { type: 'err', duration: 4200 });
    return false;
  }
  const lock = getLock(ctx.store);
  if (lock.type !== 'none' && !(await verify(ctx))) return false;
  let credentialId;
  try {
    credentialId = await createPasskey(ctx.store.settings().name);
  } catch (e) {
    const msg = e?.name === 'NotAllowedError' ? 'Bạn đã hủy hoặc hết thời gian xác thực' :
      e?.name === 'InvalidStateError' ? 'Máy đã có khóa Kipi, thử lại nhé' : 'Chưa bật được Face ID';
    ctx.ui.toast(msg, { type: 'err' });
    return false;
  }
  // Luôn có PIN dự phòng (khi Face ID lỗi, đeo khẩu trang, máy mới…)
  const pin = lock.pinHash && lock.pinSalt
    ? { pinHash: lock.pinHash, pinSalt: lock.pinSalt, pinLength: lock.pinLength }
    : await askNewPin(ctx, { title: 'Đặt mã PIN dự phòng', note: 'Dùng khi Face ID không nhận ra bạn.' });
  if (!pin) { ctx.ui.toast('Cần mã PIN dự phòng để bật Face ID', { type: 'err' }); return false; }
  ctx.store.saveSettings({ lock: { type: 'passkey', credentialId, ...pin } });
  writeGuard({ fails: 0, until: 0 });
  ctx.ui.vibrate?.(12);
  ctx.ui.toast('Đã bật mở khóa bằng Face ID', { type: 'ok' });
  return true;
}

/** Tắt khóa (phải xác thực trước). Trả true nếu đã tắt. */
export async function disable(ctx) {
  const lock = getLock(ctx.store);
  if (lock.type === 'none') return true;
  if (!(await verify(ctx))) return false;
  ctx.store.saveSettings({ lock: { type: 'none' } });
  ctx.ui.toast('Đã tắt khóa app', { type: 'ok' });
  return true;
}

// ---------- Màn khóa toàn màn hình ----------
let gatePromise = null;   // đang khóa → dùng lại promise, không mở 2 màn
let lastUnlockedAt = 0;

function greeting(name) {
  const h = new Date().getHours();
  const part = h < 11 ? 'Chào buổi sáng' : h < 14 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
  return name ? `${part}, ${name}` : part;
}

/** Hiện màn khóa; resolve khi mở khóa đúng. Không khóa nếu lock.type === 'none'. */
export function unlockGate({ store, ui }) {
  installAutoLock({ store, ui });
  const lock = getLock(store);
  if (lock.type === 'none' || (!lock.pinHash && !lock.credentialId)) return Promise.resolve();
  if (gatePromise) return gatePromise;
  ensureStyles();

  gatePromise = new Promise((resolve) => {
    const usePasskey = lock.type === 'passkey' && !!lock.credentialId && isPasskeySupported();
    const name = store.settings().name || '';
    const root = document.createElement('div');
    root.className = 'kc-lock on-brand';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Kipi đang khóa');
    root.innerHTML = `
      <div class="kc-lock__inner">
        <img class="kc-lock__logo" src="./icons/icon.svg" alt="" width="76" height="76">
        <div>
          <h1 class="kc-lock__hello">${esc(greeting(name))}</h1>
          <p class="kc-lock__sub" data-sub>${usePasskey ? 'Nhìn vào máy để mở Kipi' : 'Nhập mã PIN để mở Kipi'}</p>
        </div>
        ${usePasskey ? `<button type="button" class="btn kc-lock__face" data-face>${ICON_FACE}<span>Mở bằng Face ID</span></button>` : ''}
        <div data-pad-slot style="width:100%"></div>
        <button type="button" class="kc-lock__link" data-forgot>Quên mã PIN?</button>
      </div>`;
    document.body.append(root);
    // Ẩn nội dung app phía sau khỏi trình đọc màn hình
    const appEl = document.getElementById('app');
    appEl?.setAttribute('aria-hidden', 'true');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const sub = root.querySelector('[data-sub]');
    const slot = root.querySelector('[data-pad-slot]');
    let timer = null;
    let pad = null;

    function finish() {
      clearInterval(timer);
      pad?.destroy();
      writeGuard({ fails: 0, until: 0 });
      lastUnlockedAt = Date.now();
      vibrate(14);
      root.classList.add('is-leaving');
      setTimeout(() => {
        root.remove(); appEl?.removeAttribute('aria-hidden'); document.body.style.overflow = prevOverflow;
        gatePromise = null; resolve();
      }, 300);
    }

    function startWait(until) {
      pad?.setBusy(true);
      clearInterval(timer);
      const tick = () => {
        const left = Math.ceil((until - Date.now()) / 1000);
        if (left <= 0) { clearInterval(timer); pad?.setBusy(false); pad?.setMessage('Bạn thử lại nhé'); return; }
        pad?.setMessage(`Sai quá ${MAX_TRIES} lần. Thử lại sau ${left} giây`, true);
      };
      tick(); timer = setInterval(tick, 500);
    }

    function showPad() {
      if (pad) return;
      pad = createPad({
        brand: true, length: lock.pinLength || 0,
        onFace: usePasskey ? tryFace : null,
        onSubmit: async (pin) => {
          const g = readGuard();
          if (g.until > Date.now()) { startWait(g.until); return false; }
          if (await checkPin(lock, pin)) { finish(); return true; }
          const fails = g.fails + 1;
          pad.shake();
          if (fails >= MAX_TRIES) { const until = Date.now() + WAIT_MS; writeGuard({ fails: 0, until }); startWait(until); }
          else { writeGuard({ fails, until: 0 }); pad.setMessage(`Mã PIN chưa đúng · còn ${MAX_TRIES - fails} lần thử`, true); }
          return false;
        },
      });
      slot.append(pad.el);
      sub.textContent = 'Nhập mã PIN để mở Kipi';
      const g = readGuard();
      if (g.until > Date.now()) startWait(g.until);
    }

    let faceBusy = false;
    async function tryFace() {
      if (faceBusy) return;
      faceBusy = true;
      try {
        if (await verifyPasskey(lock.credentialId)) { finish(); return; }
        showPad();
      } catch {
        // Hủy, hết giờ, Safari đòi chạm, máy mới chưa có khóa… → dùng PIN
        showPad();
      } finally { faceBusy = false; }
    }

    root.querySelector('[data-face]')?.addEventListener('click', tryFace);

    // Quên PIN: dữ liệu chỉ nằm trên máy nên không có cách lấy lại — chỉ có thể xóa để bắt đầu lại.
    root.querySelector('[data-forgot]').addEventListener('click', (e) => {
      const btn = e.currentTarget;
      const panel = document.createElement('div');
      panel.className = 'kc-lock__panel';
      panel.innerHTML = `
        <p><b>Mã PIN chỉ lưu trên máy này</b> nên Kipi không thể khôi phục giúp bạn.</p>
        <p>Nếu không nhớ được, bạn có thể xóa toàn bộ dữ liệu để bắt đầu lại.</p>
        <p class="kc-lock__warn">Dữ liệu sẽ mất, không khôi phục được. Nên xuất file sao lưu trước.</p>
        <div style="display:grid;gap:8px">
          <button type="button" class="btn btn--block kc-lock__face" data-export>Xuất file trước</button>
          <button type="button" class="btn btn--block kc-lock__wipe" data-wipe>Xóa dữ liệu và bắt đầu lại</button>
          <button type="button" class="btn btn--block btn--ghost" style="color:var(--on-brand-2)" data-back>Để mình nhớ lại</button>
        </div>`;
      btn.replaceWith(panel);
      let armed = false;
      panel.querySelector('[data-back]').onclick = () => panel.replaceWith(btn);
      // Xuất file trước khi xóa: dữ liệu vẫn đọc được dù chưa mở khóa (chỉ lưu trên máy người dùng).
      panel.querySelector('[data-export]').onclick = () => {
        try {
          const blob = new Blob([store.exportJSON()], { type: 'application/json' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `kipi-sao-luu-${new Date().toISOString().slice(0, 10)}.json`;
          document.body.append(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 4000);
          ui?.toast?.('Đã xuất file sao lưu', { type: 'ok' });
        } catch { ui?.toast?.('Chưa xuất được file', { type: 'err' }); }
      };
      panel.querySelector('[data-wipe]').onclick = (ev) => {
        if (!armed) { armed = true; ev.currentTarget.textContent = 'Chạm lần nữa để xóa hẳn'; return; }
        store.resetAll();
        writeGuard({ fails: 0, until: 0 });
        ui?.toast?.('Đã xóa dữ liệu. Mình bắt đầu lại nhé!');
        finish();
        location.hash = '#/onboarding';
      };
    });

    if (usePasskey) {
      showPad();          // bàn phím luôn sẵn bên dưới
      tryFace();          // tự gọi Face ID ngay khi mở
    } else {
      showPad();
    }
  });
  return gatePromise;
}

// ---------- Tự khóa lại ----------
let autoLockInstalled = false;
/** Ẩn app (chuyển app khác, tắt màn hình) quá 5 phút → khóa lại khi quay về. */
export function installAutoLock({ store, ui }) {
  if (autoLockInstalled || typeof document === 'undefined') return;
  autoLockInstalled = true;
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
    const lock = getLock(store);
    if (lock.type === 'none' || !hiddenAt) return;
    const away = Date.now() - hiddenAt;
    hiddenAt = 0;
    if (away >= AUTO_LOCK_MS && Date.now() - lastUnlockedAt >= 1000) unlockGate({ store, ui });
  });
}

export default { isPasskeySupported, passkeyAvailable, setupPasskey, setupPin, disable, verify, unlockGate, installAutoLock };
