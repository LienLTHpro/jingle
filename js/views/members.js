// Thành viên gia đình (#/members) — dùng cho "chi cho ai". Biệt danh giúp nhận giọng nói ("bé Na", "cu Bin").
import { data, esc, icon, pageHead, textField, chipGroup, bindChips, RELATIONS, MEMBER_EMOJI, yearsOld } from './pf-kit.js';

const COLORS = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8'];
const REL_ICON = { 'ban-than': '🙂', 'vo-chong': '💑', con: '🧒', 'bo-me': '👵', 'ong-ba': '🧓', 'anh-chi-em': '🧑‍🤝‍🧑', khac: '👤' };
const strip = (s) => String(s || '').trim().toLowerCase();
const PREFIX = /^(bé|be|cu|con|anh|chị|chi|em|ông|bà|cô|chú|bác|dì)\s+/i;

/** Gợi ý biệt danh cho parser: "Bé Na" → ["bé na", "na"]. */
export function aliasSuggest(name, relation) {
  const n = strip(name); if (!n) return [];
  const core = n.replace(PREFIX, '').trim();
  const out = new Set([n]);
  if (core && core !== n) out.add(core);
  if (relation === 'con' && core) out.add(`bé ${core}`);
  return [...out].filter(Boolean).slice(0, 5);
}

export function render(root, ctx) {
  const { store, ui, params } = ctx;
  const D = data(store);
  let showArchived = false;

  const relName = (id) => RELATIONS.find((r) => r.id === id)?.name || 'Khác';
  function draw() {
    const all = D.members({ includeArchived: true });
    const list = all.filter((m) => !m.archived);
    const arch = all.filter((m) => m.archived);
    root.innerHTML = `${pageHead('Thành viên', { action: `<button class="icon-btn" data-new aria-label="Thêm thành viên">${icon('plus', 20)}</button>` })}
      <p class="muted small pf-intro">Ghi "mua sữa cho bé Na" là Jingle biết khoản đó chi cho ai. Báo cáo sẽ cho thấy mỗi người tiêu bao nhiêu.</p>
      <div class="card card--flush set-group">${list.map(rowHTML).join('')}
        <button class="row row--tap set-row set-add" data-new><span class="row__icon set-ic">${icon('plus', 20)}</span><span class="row__main"><span class="row__title">Thêm thành viên</span></span></button>
      </div>
      ${arch.length ? `<button class="btn btn--ghost btn--block pf-toggle" data-arch>${showArchived ? 'Ẩn' : 'Xem'} ${arch.length} thành viên đã ẩn</button>
        ${showArchived ? `<div class="card card--flush set-group">${arch.map(rowHTML).join('')}</div>` : ''}` : ''}`;
  }
  function rowHTML(m) {
    const age = yearsOld(m.birthYear);
    const sub = [m.isSelf ? 'Bản thân' : relName(m.relation), age != null ? `${age} tuổi` : '', (m.aliases || []).length ? `gọi: ${m.aliases.slice(0, 3).join(', ')}` : ''].filter(Boolean).join(' · ');
    return `<button class="row row--tap set-row${m.archived ? ' pf-archived' : ''}" data-id="${esc(m.id)}">
      <span class="row__icon pf-avatar" style="background:var(--${COLORS.includes(m.color) ? m.color : 'b1'}-50)">${esc(m.icon || REL_ICON[m.relation] || '👤')}</span>
      <span class="row__main"><span class="row__title">${esc(m.name)}</span><span class="row__sub">${esc(sub)}</span></span>
      <span class="set-chev">${icon('chevron', 18)}</span></button>`;
  }

  function edit(m0, preset = {}) {
    const isNew = !m0;
    const rel0 = preset.relation || 'con';
    const m = m0 ? { ...m0, aliases: [...(m0.aliases || [])] } : { name: '', relation: rel0, birthYear: null, icon: REL_ICON[rel0], color: COLORS[D.members().length % 8], aliases: [], isSelf: false, archived: false };
    let aliasTouched = !isNew;
    const rels = RELATIONS.filter((r) => r.id !== 'ban-than');
    const sh = ui.sheet({
      title: isNew ? 'Thành viên mới' : m.isSelf ? 'Bản thân' : 'Sửa thành viên',
      content: `<form class="pf-form" novalidate>
        ${textField('m-name', 'Tên gọi', m.name, { placeholder: 'VD: Bé Na, Mẹ, Anh Tuấn', max: 30 })}
        ${m.isSelf ? '' : chipGroup('rel', rels.map((r) => ({ id: r.id, name: r.name })), m.relation, { label: 'Quan hệ' })}
        ${textField('m-year', 'Năm sinh (không bắt buộc)', m.birthYear || '', { inputmode: 'numeric', max: 4, placeholder: 'VD: 2018' })}
        <div class="field"><span class="field-label">Biệt danh khi nói</span>
          <div class="chips pf-aliases" data-aliases></div>
          <div class="pf-alias-add"><input class="input" data-alias-in maxlength="20" placeholder="Thêm, VD: cu Bin" aria-label="Thêm biệt danh"><button type="button" class="btn btn--soft" data-alias-add>Thêm</button></div>
          <p class="hint">Jingle nhận ra những tên này trong câu nói, ví dụ "mua sữa cho na".</p></div>
        <div class="field"><span class="field-label">Biểu tượng</span><div class="set-emoji-row">${MEMBER_EMOJI.map((e) => `<button type="button" data-e="${e}" aria-pressed="${e === m.icon}">${e}</button>`).join('')}</div></div>
        <div class="field"><span class="field-label">Màu</span><div class="pf-colors">${COLORS.map((c) => `<button type="button" data-c="${c}" style="background:var(--${c})" aria-pressed="${c === m.color}" aria-label="Màu ${c}"></button>`).join('')}</div></div>
        <div class="sheet__actions"><button class="btn btn--primary btn--block" type="submit">Lưu</button>
          ${!isNew && !m.isSelf ? `<button type="button" class="btn btn--ghost btn--block" data-archive>${m.archived ? 'Hiện lại' : 'Ẩn thành viên này'}</button>` : ''}</div>
      </form>`,
    });
    const f = sh.body.querySelector('form');
    const nameIn = f.querySelector('#m-name');
    const drawAliases = () => {
      f.querySelector('[data-aliases]').innerHTML = m.aliases.length ? m.aliases.map((a, i) => `<button type="button" class="chip" aria-pressed="true" data-rm="${i}" aria-label="Bỏ biệt danh ${esc(a)}">${esc(a)} ✕</button>`).join('') : '<span class="hint">Chưa có biệt danh</span>';
    };
    const autoAlias = () => { if (!aliasTouched) { m.aliases = aliasSuggest(nameIn.value, m.relation); drawAliases(); } };
    nameIn.addEventListener('input', autoAlias);
    bindChips(f, 'rel', (v) => { m.relation = v; if (isNew) { m.icon = REL_ICON[v] || m.icon; f.querySelectorAll('[data-e]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.e === m.icon))); } autoAlias(); });
    const addAlias = () => {
      const i = f.querySelector('[data-alias-in]'); const v = strip(i.value); if (!v) return;
      if (!m.aliases.includes(v)) m.aliases.push(v); i.value = ''; aliasTouched = true; drawAliases();
    };
    f.querySelector('[data-alias-add]').onclick = addAlias;
    f.querySelector('[data-alias-in]').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addAlias(); } });
    f.addEventListener('click', (e) => {
      const rm = e.target.closest('[data-rm]'); if (rm) { m.aliases.splice(Number(rm.dataset.rm), 1); aliasTouched = true; drawAliases(); return; }
      const em = e.target.closest('[data-e]'); if (em) { m.icon = em.dataset.e; f.querySelectorAll('[data-e]').forEach((x) => x.setAttribute('aria-pressed', String(x === em))); return; }
      const c = e.target.closest('[data-c]'); if (c) { m.color = c.dataset.c; f.querySelectorAll('[data-c]').forEach((x) => x.setAttribute('aria-pressed', String(x === c))); }
    });
    f.querySelector('[data-archive]')?.addEventListener('click', () => {
      const was = m.archived;
      if (was) D.saveMember({ ...m, archived: false }); else D.archiveMember(m.id);
      sh.close(); ui.toast(was ? 'Đã hiện lại' : 'Đã ẩn. Các khoản đã ghi vẫn giữ nguyên');
    });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = nameIn.value.trim(); if (!name) { ui.toast('Nhập tên gọi nhé', { type: 'err' }); return; }
      const y = parseInt(f.querySelector('#m-year').value, 10);
      m.name = name; m.birthYear = y >= 1900 && y <= new Date().getFullYear() ? y : null;
      if (!m.aliases.length) m.aliases = aliasSuggest(name, m.relation);
      D.saveMember(m);
      if (m.isSelf) store.saveSettings({ name });
      sh.close(); ui.toast(isNew ? `Đã thêm ${name}` : 'Đã lưu', { type: 'ok' });
    });
    drawAliases(); autoAlias();
  }

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-new]')) { edit(null); return; }
    if (e.target.closest('[data-arch]')) { showArchived = !showArchived; draw(); return; }
    const r = e.target.closest('[data-id]'); if (r) edit(D.members({ includeArchived: true }).find((m) => m.id === r.dataset.id));
  });
  draw();
  if (params.new === '1') setTimeout(() => edit(null, { relation: params.relation }), 60);
  else if (params.id) setTimeout(() => { const m = D.member(params.id); if (m) edit(m); }, 60);
  return store.subscribe(() => draw());
}
