// Hạn mức (#/budgets) — trần chi tiêu theo hạng mục, thành viên, thẻ. Dùng song song với hũ (công thức chia theo %).
import { suggestBudgets } from '../goals.js';
import { data, esc, money, moneyShort, icon, pageHead, moneyField, chipGroup, bindChips, moneyIn, budgetName, ymd, NECESSITY, parseMoneyInput, bindMoneyInput } from './pf-kit.js';

const SCOPES = [{ id: 'category', name: 'Hạng mục' }, { id: 'member', name: 'Thành viên' }, { id: 'tag', name: 'Thẻ / chuyến đi' }, { id: 'necessity', name: 'Mức cần thiết' }, { id: 'total', name: 'Tổng' }];

export function render(root, ctx) {
  const { store, ui, params } = ctx;
  const D = data(store);

  function actuals() {
    // ≥ 30 ngày dữ liệu → trung bình tháng thực tế theo hạng mục (3 tháng gần nhất)
    const all = store.transactions({ type: 'chi' });
    if (!all.length) return null;
    const oldest = all[all.length - 1].date;
    const days = Math.round((new Date() - new Date(oldest)) / 864e5);
    if (days < 30) return null;
    const from = new Date(); from.setDate(from.getDate() - Math.min(90, days));
    const months = Math.min(90, days) / 30.4;
    const out = {};
    for (const t of store.transactions({ type: 'chi', from: ymd(from) })) out[t.categoryId] = (out[t.categoryId] || 0) + (t.split ? t.split.mine : t.amount);
    for (const k of Object.keys(out)) out[k] = out[k] / months;
    return out;
  }

  function draw() {
    const st = D.budgetStatus();
    const inc = D.monthlyIncome();
    const monthly = st.filter((x) => x.budget.period !== 'event' && x.budget.scope === 'category');
    const totalB = st.find((x) => x.budget.scope === 'total');
    const sum = totalB ? totalB.limit : monthly.reduce((s, x) => s + x.limit, 0);
    root.innerHTML = `${pageHead('Hạn mức', { action: `<button class="icon-btn" data-new aria-label="Thêm hạn mức">${icon('plus', 20)}</button>` })}
      ${st.length ? `<div class="card card--hero pf-hero">
        <p class="pf-hero__label">${totalB ? 'Hạn mức tổng mỗi tháng' : 'Tổng hạn mức các hạng mục'}</p>
        <p class="pf-hero__big money">${esc(money(sum))}</p>
        <p class="pf-hero__sub">${inc ? `${Math.round(sum / inc * 100)}% thu nhập ${esc(moneyShort(inc))}` : 'Thêm thu nhập trong Hồ sơ để so sánh'}</p>
      </div>
      <div class="card card--flush set-group">${st.map(rowHTML).join('')}</div>
      <button class="btn btn--soft btn--block pf-gap" data-suggest>✨ Gợi ý từ thói quen</button>`
      : `<div class="empty"><div class="empty__art">🚦</div><h3>Chưa có hạn mức</h3><p>Đặt trần cho từng mục, ví dụ Ăn uống 4 triệu/tháng. Jingle báo khi sắp chạm.</p>
        <button class="btn btn--primary" data-suggest>✨ Gợi ý từ thói quen</button></div>
        <button class="btn btn--ghost btn--block" data-new>Tự đặt hạn mức</button>`}
      <p class="hint pf-note">Hũ chia theo %, hạn mức đặt trần cho từng mục, dùng cùng lúc được.</p>`;
  }
  function rowHTML(x) {
    const r = x.ratio || 0;
    const cls = r > 1 ? 'is-over' : r >= 0.85 ? 'is-warn' : '';
    const left = x.limit - x.spent;
    return `<button class="row row--tap set-row pf-bud" data-id="${esc(x.budget.id)}">
      <span class="row__main"><span class="pf-bud__top"><span class="row__title">${esc(x.name)}</span><span class="pf-bud__amt money">${esc(moneyShort(x.spent))} / ${esc(moneyShort(x.limit))}</span></span>
        <span class="progress ${cls}"><span style="width:${Math.min(100, Math.round(r * 100))}%"></span></span>
        <span class="row__sub">${x.budget.period === 'event' ? 'Cho cả chuyến · ' : ''}${left >= 0 ? `Còn ${esc(moneyShort(left))}` : `<span class="pf-neg">Vượt ${esc(moneyShort(-left))}</span>`}</span></span></button>`;
  }

  function edit(b0) {
    const isNew = !b0;
    const b = b0 ? { ...b0 } : { scope: 'category', refId: null, amount: 0, period: 'month', rollover: false };
    const sh = ui.sheet({ title: isNew ? 'Hạn mức mới' : 'Sửa hạn mức', content: '<form class="pf-form" novalidate></form>' });
    const f = sh.body.querySelector('form');
    let getAmt = () => b.amount;
    const opts = () => {
      if (b.scope === 'category') return store.categories('chi', { visible: true }).filter((c) => c.id !== 'tiet-kiem').map((c) => ({ id: c.id, name: c.name, icon: c.icon }));
      if (b.scope === 'member') return [...D.members().map((m) => ({ id: m.id, name: m.name, icon: m.icon })), { id: 'ca-nha', name: 'Cả nhà', icon: '🏠' }];
      if (b.scope === 'necessity') return NECESSITY.map((n) => ({ id: n.id, name: n.name, icon: n.icon }));
      if (b.scope === 'tag') return D.tags().map((t) => ({ id: t.name, name: `# ${t.name}` }));
      return [];
    };
    const drawF = () => {
      const o = opts();
      f.innerHTML = `${isNew ? chipGroup('scope', SCOPES, b.scope, { label: 'Đặt hạn mức cho' }) : ''}
        ${b.scope === 'total' ? '' : b.scope === 'tag' && !o.length ? '<div class="field"><label for="b-tag">Tên thẻ</label><input id="b-tag" class="input" maxlength="30" placeholder="VD: da-nang-2027"></div>'
          : chipGroup('ref', o, b.refId, { label: SCOPES.find((s) => s.id === b.scope)?.name })}
        ${moneyField('b-amt', b.scope === 'tag' ? 'Số tiền cho cả chuyến / sự kiện' : 'Mỗi tháng tối đa', b.amount)}
        <div class="sheet__actions"><button class="btn btn--primary btn--block" type="submit">Lưu</button>
        ${!isNew ? '<button type="button" class="btn btn--danger btn--block" data-del>Xoá hạn mức</button>' : ''}</div>`;
      getAmt = moneyIn(f, '#b-amt');
      bindChips(f, 'scope', (v) => { b.amount = getAmt(); b.scope = v; b.refId = null; b.period = v === 'tag' ? 'event' : 'month'; drawF(); });
      bindChips(f, 'ref', (v) => { b.refId = v; });
      f.querySelector('[data-del]')?.addEventListener('click', () => { D.deleteBudget(b.id); sh.close(); ui.toast('Đã xoá hạn mức'); });
    };
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      b.amount = getAmt();
      const tagIn = f.querySelector('#b-tag'); if (tagIn) b.refId = tagIn.value.trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, '-') || null;
      if (b.scope !== 'total' && !b.refId) { ui.toast('Chọn mục cần đặt hạn mức nhé', { type: 'err' }); return; }
      if (!b.amount) { ui.toast('Nhập số tiền nhé', { type: 'err' }); return; }
      const dup = isNew && D.budgets().find((x) => x.scope === b.scope && x.refId === b.refId);
      D.saveBudget(dup ? { ...dup, amount: b.amount } : b);
      sh.close(); ui.toast('Đã lưu hạn mức', { type: 'ok' });
    });
    drawF();
  }

  function suggest() {
    const p = D.profile() || {};
    const habits = p.habits || {};
    const answered = Object.values(habits).filter((v) => v != null).length;
    const list = suggestBudgets({ habits, members: D.members(), monthlyIncome: D.monthlyIncome(), actuals: actuals() });
    if (!list.length) {
      ui.toast(answered ? 'Chưa đủ thông tin để gợi ý' : 'Trả lời vài câu thói quen để Jingle gợi ý nhé', { action: 'Trả lời', onAction: () => ctx.navigate('profile?section=habits'), duration: 5000 });
      return;
    }
    const existing = Object.fromEntries(D.budgets().filter((b) => b.scope === 'category').map((b) => [b.refId, b]));
    const picks = list.map((x) => ({ ...x, on: true }));
    const sh = ui.sheet({
      title: 'Gợi ý hạn mức',
      content: `<p class="hint pf-sheet-intro">Từ câu trả lời thói quen của bạn. Đơn giá là giả định tham khảo, sửa số tiền tùy ý.</p>
        <div class="card card--flush set-group">${picks.map((x, i) => {
          const c = store.category(x.refId);
          return `<div class="row pf-sug"><button type="button" class="pf-check" data-tick="${i}" role="checkbox" aria-checked="true" aria-label="Chọn ${esc(c?.name || x.refId)}">${icon('check', 16)}</button>
            <span class="row__main"><span class="row__title">${esc(c ? `${c.icon} ${c.name}` : x.refId)}${existing[x.refId] ? ' <span class="badge badge--neutral">đang có</span>' : ''}</span><span class="row__sub pf-wrap">${esc(x.why)}</span></span>
            <span class="pf-sug__in"><input class="input num" inputmode="numeric" data-amt="${i}" value="${new Intl.NumberFormat('vi-VN').format(x.amount)}" aria-label="Số tiền"></span></div>`;
        }).join('')}</div>
        <div class="sheet__actions"><button class="btn btn--primary btn--block" data-save>Lưu các hạn mức đã chọn</button></div>`,
    });
    sh.body.querySelectorAll('[data-amt]').forEach((i) => bindMoneyInput(i, () => {}));
    sh.body.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tick]');
      if (t) { const x = picks[Number(t.dataset.tick)]; x.on = !x.on; t.setAttribute('aria-checked', String(x.on)); return; }
      if (!e.target.closest('[data-save]')) return;
      let n = 0;
      picks.forEach((x, i) => {
        if (!x.on) return;
        const amt = parseMoneyInput(sh.body.querySelector(`[data-amt="${i}"]`).value); if (!amt) return;
        const ex = existing[x.refId];
        D.saveBudget(ex ? { ...ex, amount: amt } : { scope: 'category', refId: x.refId, amount: amt, period: 'month', rollover: false }); n++;
      });
      sh.close(); ui.toast(n ? `Đã lưu ${n} hạn mức` : 'Chưa chọn hạn mức nào', { type: n ? 'ok' : 'default' });
    });
  }

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-new]')) return edit(null);
    if (e.target.closest('[data-suggest]')) return suggest();
    const r = e.target.closest('[data-id]'); if (r) edit(D.budgets().find((b) => b.id === r.dataset.id));
  });
  draw();
  if (params.suggest === '1') setTimeout(suggest, 80);
  else if (params.new === '1') setTimeout(() => edit(null), 60);
  return store.subscribe(() => draw());
}
