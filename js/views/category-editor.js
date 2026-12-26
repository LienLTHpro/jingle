// 2.2 — Quản lý hạng mục dùng chung: Cài đặt → Hạng mục, thẻ xác nhận ("+ Hạng mục mới"), khởi tạo ("Tùy chỉnh danh mục").
// Mỗi nhà một thói quen: thêm, sửa tên/icon/từ khóa, ẩn/hiện, xoá (đang có giao dịch thì chuyển sang hạng mục khác hoặc chỉ ẩn), sắp xếp.
import { escapeHTML } from '../format.js';
import { icon } from '../ui.js';

const esc = escapeHTML;
export const CAT_EMOJI = ['🏷️', '🐶', '🐱', '🎮', '☕', '🧘', '💇', '🎨', '⚽', '🍼', '🚌', '🏠', '🍜', '🛒', '🚗', '🛵', '💡', '🧒', '🎓', '📚',
  '💊', '🛡️', '🐷', '🌱', '🎉', '🎁', '🤲', '✈️', '🛍️', '💳', '💰', '❤️', '🧴', '🧹', '🔧', '📱', '💻', '🎵', '🍺', '🌸', '🏥', '⛽', '🅿️', '🎒', '👔', '🕯️'];
const SYSTEM = (store) => store.SYSTEM_CATS || ['khac-chi', 'khac-thu', 'tiet-kiem'];
const kwList = (s) => [...new Set(String(s || '').split(/[,;\n]/).map((x) => x.trim().toLowerCase()).filter(Boolean))].slice(0, 40);

/**
 * Sheet thêm/sửa 1 hạng mục. opts: { cat, kind, name, onSaved(cat), onChanged() }.
 * Hạng mục đang có: thêm nút Ẩn/Hiện và Xoá (trừ hạng mục hệ thống).
 */
export function openCategoryEditor(ctx, { cat = null, kind = 'chi', name = '', onSaved, onChanged } = {}) {
  const { store, ui } = ctx;
  const isNew = !cat;
  const sys = !isNew && SYSTEM(store).includes(cat.id);
  const c = cat ? { ...cat } : { id: null, name, icon: '🏷️', kind, keywords: [] };
  const emojis = [...new Set([c.icon, ...CAT_EMOJI])].slice(0, 40);
  const sh = ui.sheet({
    title: isNew ? 'Hạng mục mới' : 'Sửa hạng mục',
    content: `<div class="field"><label for="cat-name">Tên hạng mục</label><input id="cat-name" class="input" maxlength="30" placeholder="VD: Thú cưng" value="${esc(c.name)}" autocomplete="off" enterkeyhint="done"></div>
      <div class="field-label">Biểu tượng</div>
      <div class="set-emoji-row set-emoji-row--wrap ce-emoji" role="radiogroup" aria-label="Biểu tượng">${emojis.map((e) => `<button type="button" role="radio" data-e="${esc(e)}" aria-checked="${e === c.icon}" aria-pressed="${e === c.icon}">${esc(e)}</button>`).join('')}</div>
      ${isNew ? `<div class="field"><span class="field-label">Loại</span><div class="segmented" data-kind><button type="button" data-v="chi" aria-pressed="${c.kind === 'chi'}">Khoản chi</button><button type="button" data-v="thu" aria-pressed="${c.kind === 'thu'}">Khoản thu</button></div></div>` : ''}
      <div class="field"><label for="cat-kw">Từ khóa nhận diện <span class="muted">(không bắt buộc)</span></label><textarea id="cat-kw" class="textarea" rows="2" placeholder="VD: thức ăn chó, pate, thú y">${esc((c.keywords || []).join(', '))}</textarea>
        <p class="hint">Cách nhau bằng dấu phẩy. Khi bạn nói có từ này, Jingle tự xếp vào hạng mục.</p></div>
      <div class="sheet__actions">
        <button type="button" class="btn btn--primary btn--block" data-save>${isNew ? 'Thêm hạng mục' : 'Lưu'}</button>
        ${!isNew && !sys ? `<div class="ce-more">
          <button type="button" class="btn btn--ghost" data-hide>${c.hidden ? 'Hiện lại' : 'Ẩn hạng mục'}</button>
          <button type="button" class="btn btn--ghost ce-del" data-del>${icon('trash', 18)} Xoá</button></div>` : ''}
        ${sys ? '<p class="hint ce-sys">Hạng mục hệ thống, không ẩn hay xoá được: Jingle dùng khi chưa đoán được hạng mục.</p>' : ''}
      </div>`,
  });
  const b = sh.body;
  b.addEventListener('click', (e) => {
    const em = e.target.closest('[data-e]');
    if (em) { c.icon = em.dataset.e; b.querySelectorAll('[data-e]').forEach((x) => { x.setAttribute('aria-pressed', String(x === em)); x.setAttribute('aria-checked', String(x === em)); }); return; }
    const kv = e.target.closest('[data-kind] [data-v]');
    if (kv) { c.kind = kv.dataset.v; b.querySelectorAll('[data-kind] [data-v]').forEach((x) => x.setAttribute('aria-pressed', String(x === kv))); }
  });
  const save = () => {
    const nm = b.querySelector('#cat-name').value.trim();
    if (!nm) { ui.toast('Nhập tên hạng mục nhé', { type: 'err' }); b.querySelector('#cat-name').focus(); return; }
    const dup = store.categories(c.kind).find((x) => x.id !== c.id && x.name.trim().toLowerCase() === nm.toLowerCase());
    if (dup) { ui.toast(`Đã có hạng mục “${dup.name}”`, { type: 'err' }); return; }
    const saved = store.saveCategory({ ...c, name: nm, keywords: kwList(b.querySelector('#cat-kw').value) });
    sh.close();
    ui.toast(isNew ? `Đã thêm “${saved.name}”` : 'Đã lưu hạng mục', { type: 'ok' });
    onSaved?.(saved); onChanged?.();
  };
  b.querySelector('[data-save]').addEventListener('click', save);
  b.querySelector('#cat-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
  b.querySelector('[data-hide]')?.addEventListener('click', () => {
    store.hideCategory(c.id, !c.hidden);
    sh.close();
    ui.toast(c.hidden ? `Đã hiện lại “${c.name}”` : `Đã ẩn “${c.name}”. Khoản cũ vẫn giữ nguyên`, { type: 'ok' });
    onChanged?.();
  });
  b.querySelector('[data-del]')?.addEventListener('click', () => { sh.close(); setTimeout(() => deleteCategoryFlow(ctx, c, { onDone: onChanged }), 200); });
  if (isNew && !name) setTimeout(() => { try { b.querySelector('#cat-name').focus({ preventScroll: true }); } catch { /* bỏ qua */ } }, 320);
  return sh;
}

/** Xoá hạng mục: chưa dùng thì hỏi 1 câu; đang có giao dịch thì chọn hạng mục để chuyển sang, hoặc chỉ ẩn. */
export async function deleteCategoryFlow(ctx, cat, { onDone } = {}) {
  const { store, ui } = ctx;
  const u = store.categoryUsage ? store.categoryUsage(cat.id) : { transactions: 0, recurrings: 0, budgets: 0 };
  if (!u.transactions && !u.recurrings) {
    const ok = await ui.confirm({ title: `Xoá “${cat.name}”?`, message: 'Chưa có khoản nào thuộc hạng mục này. Bạn có thể thêm lại bất cứ lúc nào.', okText: 'Xoá hạng mục', cancelText: 'Thôi', danger: true });
    if (!ok) return;
    const r = store.deleteCategory(cat.id);
    if (r.ok) { ui.toast(`Đã xoá “${cat.name}”`, { type: 'ok' }); onDone?.(); } else ui.toast('Chưa xoá được hạng mục này', { type: 'err' });
    return;
  }
  const others = store.categories(cat.kind, { visible: true }).filter((x) => x.id !== cat.id && x.id !== 'tiet-kiem');
  let to = (cat.kind === 'thu' ? 'khac-thu' : 'khac-chi');
  if (!others.some((x) => x.id === to)) to = others[0]?.id || null;
  const parts = [u.transactions ? `${u.transactions} khoản đã ghi` : '', u.recurrings ? `${u.recurrings} khoản định kỳ` : ''].filter(Boolean).join(' và ');
  const sh = ui.sheet({
    title: `Xoá “${cat.name}”?`,
    content: `<p class="ce-why">Đang có <b>${esc(parts)}</b> thuộc hạng mục này. Chọn hạng mục để chuyển sang, hoặc chỉ ẩn đi để giữ nguyên lịch sử.</p>
      <p class="field-label">Chuyển sang</p>
      <div class="chips ce-move" role="radiogroup" aria-label="Chuyển sang hạng mục">${others.map((x) => `<button type="button" class="chip" role="radio" data-to="${esc(x.id)}" aria-pressed="${x.id === to}" aria-checked="${x.id === to}">${esc(x.icon)} ${esc(x.name)}</button>`).join('')}</div>
      <div class="sheet__actions">
        <button type="button" class="btn btn--danger btn--block" data-go>Chuyển và xoá</button>
        <button type="button" class="btn btn--ghost btn--block" data-hide>Chỉ ẩn đi</button>
      </div>`,
  });
  sh.body.addEventListener('click', (e) => {
    const t = e.target.closest('[data-to]');
    if (t) { to = t.dataset.to; sh.body.querySelectorAll('[data-to]').forEach((x) => { x.setAttribute('aria-pressed', String(x === t)); x.setAttribute('aria-checked', String(x === t)); }); }
  });
  sh.body.querySelector('[data-go]').addEventListener('click', () => {
    if (!to) { ui.toast('Chọn hạng mục để chuyển sang nhé', { type: 'err' }); return; }
    const r = store.deleteCategory(cat.id, { moveTo: to });
    sh.close();
    if (r.ok) { ui.toast(`Đã xoá “${cat.name}”, chuyển ${r.moved} khoản sang “${store.category(to)?.name || ''}”`, { type: 'ok', duration: 4500 }); onDone?.(); }
    else ui.toast('Chưa xoá được hạng mục này', { type: 'err' });
  });
  sh.body.querySelector('[data-hide]').addEventListener('click', () => {
    store.hideCategory(cat.id, true); sh.close();
    ui.toast(`Đã ẩn “${cat.name}”. Khoản cũ vẫn giữ nguyên`, { type: 'ok' }); onDone?.();
  });
}

/**
 * Sheet danh sách hạng mục: Chi/Thu, chạm để sửa, "Sắp xếp" (nút lên/xuống), nhóm "Đang ẩn" với nút Hiện, "+ Thêm hạng mục".
 * opts: { kind, title, onChanged }
 */
export function openCategoriesManager(ctx, { kind = 'chi', title = 'Hạng mục', onChanged } = {}) {
  const { store, ui } = ctx;
  const sh = ui.sheet({ title, content: '<div class="set-cats ce-list"></div>' });
  const box = sh.body.querySelector('.ce-list');
  let k = kind; let sorting = false;
  const changed = () => { draw(); onChanged?.(); };
  function row(c, i, n) {
    const b = k === 'chi' ? store.bucketOf?.(c.id) : null;
    const sub = c.hidden ? 'Đang ẩn' : [b ? `Hũ ${b.name}` : (k === 'chi' && c.id !== 'tiet-kiem' ? 'Chưa thuộc hũ nào' : ''), (c.keywords || []).slice(0, 3).join(', ')].filter(Boolean).join(' · ') || 'Chưa có từ khóa';
    const end = sorting && !c.hidden
      ? `<span class="ce-sort"><button type="button" class="icon-btn" data-up="${esc(c.id)}" aria-label="Đưa ${esc(c.name)} lên" ${i === 0 ? 'disabled' : ''}>${icon('up', 18)}</button><button type="button" class="icon-btn" data-down="${esc(c.id)}" aria-label="Đưa ${esc(c.name)} xuống" ${i === n - 1 ? 'disabled' : ''}>${icon('down', 18)}</button></span>`
      : c.hidden ? `<button type="button" class="btn btn--soft btn--sm" data-show="${esc(c.id)}">Hiện</button>` : `<span class="set-chev">${icon('chevron', 18)}</span>`;
    return `<li class="ce-row${c.hidden ? ' is-hidden' : ''}"><div class="row ${sorting ? '' : 'row--tap'}" ${sorting ? '' : `data-cat="${esc(c.id)}" role="button" tabindex="0"`}><span class="row__icon">${esc(c.icon)}</span>
      <span class="row__main"><span class="row__title">${esc(c.name)}</span><span class="row__sub">${esc(sub)}</span></span>${end}</div></li>`;
  }
  function draw() {
    const all = store.categories(k);
    const vis = all.filter((c) => !c.hidden); const hid = all.filter((c) => c.hidden);
    box.innerHTML = `<div class="ce-top"><div class="segmented set-cats__seg"><button type="button" data-k="chi" aria-pressed="${k === 'chi'}">Chi · ${store.categories('chi', { visible: true }).length}</button><button type="button" data-k="thu" aria-pressed="${k === 'thu'}">Thu · ${store.categories('thu', { visible: true }).length}</button></div>
        <button type="button" class="btn btn--ghost btn--sm ce-sortbtn" data-sort aria-pressed="${sorting}">${sorting ? 'Xong' : 'Sắp xếp'}</button></div>
      <p class="hint ce-hint">${sorting ? 'Đưa hạng mục hay dùng lên trên: bảng chọn khi ghi sẽ theo thứ tự này.' : 'Chạm để sửa tên, biểu tượng, từ khóa, hoặc ẩn/xoá.'}</p>
      <ul class="list set-cats__list">${vis.map((c, i) => row(c, i, vis.length)).join('')}</ul>
      ${hid.length ? `<p class="section-title ce-hidden-title">Đang ẩn · ${hid.length}</p><ul class="list set-cats__list">${hid.map((c, i) => row(c, i, hid.length)).join('')}</ul>` : ''}
      ${sorting ? '' : `<button type="button" class="btn btn--soft btn--block" data-new>${icon('plus', 18)} Thêm hạng mục ${k === 'chi' ? 'chi' : 'thu'}</button>`}`;
  }
  box.addEventListener('click', (e) => {
    const seg = e.target.closest('[data-k]'); if (seg) { k = seg.dataset.k; draw(); return; }
    if (e.target.closest('[data-sort]')) { sorting = !sorting; draw(); return; }
    const up = e.target.closest('[data-up]'), dn = e.target.closest('[data-down]');
    if (up || dn) {
      const ids = store.categories(k).filter((c) => !c.hidden).map((c) => c.id);
      const id = (up || dn).dataset[up ? 'up' : 'down']; const i = ids.indexOf(id); const j = up ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      store.reorderCategories(ids); changed();
      setTimeout(() => box.querySelector(`[data-${up ? 'up' : 'down'}="${CSS.escape(id)}"]:not([disabled])`)?.focus({ preventScroll: true }), 0);
      return;
    }
    const show = e.target.closest('[data-show]');
    if (show) { store.hideCategory(show.dataset.show, false); ui.toast('Đã hiện lại hạng mục', { type: 'ok' }); changed(); return; }
    const c = e.target.closest('[data-cat]');
    if (c) { openCategoryEditor(ctx, { cat: store.category(c.dataset.cat), kind: k, onChanged: changed }); return; }
    if (e.target.closest('[data-new]')) openCategoryEditor(ctx, { kind: k, onChanged: changed });
  });
  box.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-cat]')) { e.preventDefault(); e.target.click(); } });
  draw();
  return sh;
}
