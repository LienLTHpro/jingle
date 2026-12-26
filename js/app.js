// Khởi động app: khóa, router hash, tab bar, mở luồng ghi nhận.
import store from './store.js';
import ui, { icon } from './ui.js';

const ROUTES = {
  home: () => import('./views/home.js'),
  history: () => import('./views/history.js'),
  reports: () => import('./views/reports.js'),
  settings: () => import('./views/settings.js'),
  formulas: () => import('./views/formulas.js'),
  onboarding: () => import('./views/onboarding.js'),
  // Gói B — bản 2
  profile: () => import('./views/profile.js'),
  members: () => import('./views/members.js'),
  accounts: () => import('./views/accounts.js'),
  recurring: () => import('./views/recurring.js'),
  goals: () => import('./views/goal-list.js'),
  budgets: () => import('./views/budgets.js'),
  data: () => import('./views/data.js'),        // màn của Gói C
  market: () => import('./views/market.js'),    // Thị trường hôm nay (data/market/latest.json)
};
const TABS = [
  { id: 'home', label: 'Trang chủ', icon: 'home' },
  { id: 'history', label: 'Lịch sử', icon: 'history' },
  { id: 'fab' },
  { id: 'reports', label: 'Báo cáo', icon: 'chart' },
  { id: 'settings', label: 'Cài đặt', icon: 'settings' },
];
const NO_TABBAR = new Set(['onboarding']);

// Chế độ sáng/tối: settings.theme = 'auto'|'light'|'dark' → <html data-theme>. tokens.css đọc thuộc tính này.
function applyTheme() {
  const t = store.settings().theme;
  const theme = t === 'light' || t === 'dark' ? t : 'auto';
  const root = document.documentElement;
  if (theme !== 'auto') bridgeTheme();
  if (root.dataset.theme !== theme) root.dataset.theme = theme;
  const dark = theme === 'dark' || (theme === 'auto' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  root.style.colorScheme = theme === 'auto' ? '' : theme;
  // Hai thẻ theme-color (sáng/tối theo media). Khi người dùng ép Sáng/Tối thì cả hai lấy màu nền đang dùng.
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim() || (dark ? '#101614' : '#FAFAF7');
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    if (!m.dataset.auto) m.dataset.auto = m.content;
    m.content = theme === 'auto' ? m.dataset.auto : bg;
  });
}
// Cầu nối tạm: nếu tokens.css chưa có khối :root[data-theme=…] thì dựng từ khối @media (prefers-color-scheme: dark) sẵn có,
// để lựa chọn "Sáng"/"Tối" ép được giao diện. Khi tokens.css đã có data-theme thì cầu nối tự bỏ qua.
let themeBridged = false;
// Chỉ khối biến ':root[data-theme="dark"]' (không phải luật lẻ như ':root[data-theme="dark"] .card--hero') mới tính là tokens.css đã hỗ trợ.
const isThemeRoot = (sel) => !!sel && /^:root\[data-theme=["']?dark["']?\]$/.test(sel.trim());
function bridgeTheme() {
  if (themeBridged) return;
  let light = '', dark = '', native = false;
  for (const sh of document.styleSheets) {
    let rules; try { rules = sh.cssRules; } catch { continue; }
    for (const r of rules) {
      if (isThemeRoot(r.selectorText)) native = true;
      if (r.selectorText === ':root' && !light) light = r.style.cssText;
      if (r.media && /prefers-color-scheme:\s*dark/.test(r.media.mediaText)) {
        for (const x of r.cssRules) { if (isThemeRoot(x.selectorText)) native = true; if (x.selectorText === ':root') dark += x.style.cssText; }
      }
    }
  }
  if (native || !dark || !light) { themeBridged = native; return; }
  const el = document.createElement('style'); el.id = 'theme-bridge';
  el.textContent = `:root[data-theme="dark"]{${dark};color-scheme:dark}:root[data-theme="light"]{${light};color-scheme:light}`;
  document.head.append(el); themeBridged = true;
}
applyTheme();
store.subscribe(applyTheme);
window.addEventListener('load', () => { bridgeTheme(); applyTheme(); });
window.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

const viewEl = document.getElementById('view');
const tabbar = document.getElementById('tabbar');
let cleanup = null;

export function navigate(path) { location.hash = path.startsWith('#') ? path : '#/' + path.replace(/^\//, ''); }

function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  if (h.startsWith('f=')) {
    // Link chia sẻ bị cắt (VD "%E0%A4%A") làm decodeURIComponent ném URIError → vẫn mở màn "Link công thức bị hỏng" (NT-12).
    let share; try { share = decodeURIComponent(h.slice(2)); } catch { share = '\u0000broken'; }
    return { name: 'formulas', params: { share: share || '\u0000broken' } };
  }
  const [name, q = ''] = h.split('?');
  let params = {};
  try { params = Object.fromEntries(new URLSearchParams(q)); } catch { params = {}; }
  return { name: ROUTES[name] ? name : 'home', params };
}

function renderTabbar(active) {
  tabbar.hidden = NO_TABBAR.has(active);
  document.body.classList.toggle('no-tabbar', tabbar.hidden);
  tabbar.innerHTML = TABS.map((t) => t.id === 'fab'
    ? `<button class="tab-fab" data-fab aria-label="Ghi bằng giọng nói">${icon('mic', 28)}</button>`
    : `<a class="tab" href="#/${t.id}" ${t.id === active ? 'aria-current="page"' : ''}>${icon(t.icon)}<span>${t.label}</span></a>`).join('');
  tabbar.querySelector('[data-fab]').onclick = () => ui.emit('capture:voice');
}

async function route() {
  const { name, params } = parseHash();
  if (!store.settings().onboarded && name !== 'onboarding' && !params.share) { navigate('onboarding'); return; }
  ui.closeAllSheets();
  document.querySelectorAll('.sheet, .sheet-backdrop').forEach((el) => el.remove());
  try { cleanup?.(); } catch { /* bỏ qua */ }
  cleanup = null;
  renderTabbar(name);
  if (params.share && !store.settings().onboarded) { tabbar.hidden = true; document.body.classList.add('no-tabbar'); }
  let mod;
  try { mod = await ROUTES[name](); } catch (e) {
    console.error(e);
    viewEl.innerHTML = `<div class="view"><div class="empty"><div class="empty__art">🛠️</div><h3>Màn hình này đang được hoàn thiện</h3><p>Bạn quay lại sau nhé.</p></div></div>`;
    return;
  }
  viewEl.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'view' + (NO_TABBAR.has(name) ? ' view--plain' : '');
  viewEl.append(root);
  window.scrollTo(0, 0);
  const ctx = { store, ui, navigate, params };
  cleanup = mod.render(root, ctx) || null;
}

// Mở luồng ghi nhận từ bất kỳ đâu
// Tải sẵn để chạm mic là mở ngay (Safari iOS có thể chặn mic nếu lần chạm bị ngắt bởi tải module).
let captureMod = null;
const capturePromise = import('./views/capture.js').then((m) => (captureMod = m)).catch(() => null);
async function openCapture(mode) {
  try {
    const m = captureMod || await capturePromise || await import('./views/capture.js');
    m.openCapture({ store, ui, navigate, params: {} }, mode);
  } catch (e) { console.error(e); ui.toast('Chưa mở được phần ghi nhận', { type: 'err' }); }
}
ui.on('capture:voice', () => openCapture('voice'));
ui.on('capture:open', (mode) => openCapture(mode || 'voice'));

// ---------- An toàn dữ liệu (H4, NT-09, NT-10) ----------
// Lưu thất bại (bộ nhớ đầy…) → toast lỗi dài có nút Sao lưu. Gộp các lỗi liên tiếp: tối đa 1 toast / 10 giây.
let lastSaveToast = 0;
function onSaveError(detail = {}) {
  const now = Date.now();
  if (now - lastSaveToast < 10000) return;
  lastSaveToast = now;
  const msg = detail.reason === 'quota' ? 'Chưa lưu được vì bộ nhớ đầy' : 'Chưa lưu được dữ liệu trên máy này';
  ui.toast(msg, { type: 'danger', duration: 8000, action: 'Sao lưu', onAction: () => navigate('settings?backup=1') });
}
// Dữ liệu cũ hỏng → đã cất bản gốc; báo 1 lần.
function onDataRecovered(detail = {}) {
  const key = detail.key || store.meta?.()?.recoveredFrom || '';
  const nudgeKey = 'recovered:' + key;
  try { if (store.meta?.()?.nudges?.[nudgeKey]) return; } catch { /* bỏ qua */ }
  const show = () => {
    const s = ui.sheet({
      title: 'Dữ liệu cũ bị lỗi',
      content: `<p style="margin:0 0 8px;color:var(--ink-2)">Dữ liệu cũ bị lỗi, đã cất bản gốc để cứu. Liên hệ hỗ trợ hoặc khôi phục từ file sao lưu.</p>
        <p class="hint" style="margin:0">Mã bản gốc: <code>${String(key).replace(/[^\w:.-]/g, '')}</code></p>
        <div class="sheet__actions"><button type="button" class="btn btn--primary btn--block" data-restore>Khôi phục từ file sao lưu</button>
        <button type="button" class="btn btn--ghost btn--block" data-ok>Để sau</button></div>`,
    });
    s.body.querySelector('[data-restore]').onclick = () => { s.close(); navigate('settings?restore=1'); };
    s.body.querySelector('[data-ok]').onclick = () => s.close();
    try { store.markNudge?.(nudgeKey); } catch { /* bỏ qua */ }
  };
  if (booted) show(); else pendingRecovered = show;
}
let booted = false; let pendingRecovered = null;
window.addEventListener('jingle:save-error', (e) => onSaveError(e.detail));
window.addEventListener('jingle:data-recovered', (e) => onDataRecovered(e.detail));

async function boot() {
  // Khóa app (Face ID / PIN) nếu đã bật
  try {
    const lock = await import('./lock.js');
    if (store.settings().lock?.type && store.settings().lock.type !== 'none') await lock.unlockGate({ store, ui });
  } catch (e) { console.warn('lock', e); }
  window.addEventListener('hashchange', route);
  await route();
  booted = true;
  // Sự kiện phát trước khi app sẵn sàng (store nạp lúc import) hoặc store chỉ để lại dấu trong meta
  if (pendingRecovered) { const f = pendingRecovered; pendingRecovered = null; setTimeout(f, 300); }
  else { try { const rk = store.meta?.()?.recoveredFrom; if (rk) setTimeout(() => onDataRecovered({ key: rk }), 300); } catch { /* bỏ qua */ } }
  // Lối tắt từ màn hình chính điện thoại: ?action=voice
  if (new URLSearchParams(location.search).get('action') === 'voice') setTimeout(() => openCapture('voice'), 400);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
}
boot();
