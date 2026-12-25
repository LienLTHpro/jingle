// Ví & tài khoản (#/accounts) — tổng tiền có thể tiêu, số dư từng ví, khớp số dư, chuyển tiền giữa ví.
import { data, esc, money, moneyShort, icon, pageHead, moneyField, textField, chipGroup, bindChips, switchHTML, moneyIn, ACCOUNT_KINDS, ymd, parseMoneyInput, bindMoneyInput, fmtMoneyInput } from './pf-kit.js';

const KIND_ICON = Object.fromEntries(ACCOUNT_KINDS.map((k) => [k.id, k.icon]));
const GROUPS = [
  { name: 'Tiền tiêu hằng ngày', kinds: ['tien-mat', 'ngan-hang', 'vi-dien-tu', 'khac'] },
  { name: 'Thẻ tín dụng', kinds: ['the-tin-dung'] },
  { name: 'Để dành & đầu tư', kinds: ['tiet-kiem', 'dau-tu'] },
];

function dueLabel(day, now = new Date()) {
  if (!day) return '';
  let d = new Date(now.getFullYear(), now.getMonth(), Math.min(day, 28));
  if (d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d = new Date(now.getFullYear(), now.getMonth() + 1, Math.min(day, 28));
  return `đến hạn ${d.getDate()}/${d.getMonth() + 1}`;
}

export function render(root, ctx) {
  const { store, ui, params } = ctx;
  const D = data(store);

  function draw() {
    const accs = D.accounts();
    const bal = Object.fromEntries(accs.map((a) => [a.id, D.balance(a.id)]));
    const total = D.spendableTotal();
    root.innerHTML = `${pageHead('Ví & tài khoản', { action: `<button class="icon-btn" data-new aria-label="Thêm ví">${icon('plus', 20)}</button>` })}
      <div class="card card--hero pf-hero">
        <p class="pf-hero__label">Tiền đang có (ví tiêu được)</p>
        <p class="pf-hero__big money">${esc(money(total))}</p>
        <p class="pf-hero__sub">Tổng số dư các ví dùng để tiêu, không gồm sổ tiết kiệm, đầu tư</p>
        <div class="pf-hero__actions">
          <button class="btn btn--outline btn--sm" data-transfer ${accs.length < 2 ? 'disabled' : ''}>⇄ Chuyển tiền</button>
          <button class="btn btn--outline btn--sm" data-match ${!accs.length ? 'disabled' : ''}>✓ Khớp số dư</button>
        </div>
      </div>
      ${GROUPS.map((g) => {
        const list = accs.filter((a) => g.kinds.includes(a.kind) || (g.kinds.includes('khac') && !ACCOUNT_KINDS.some((k) => k.id === a.kind)));
        if (!list.length) return '';
        return `<section class="section"><h2 class="section-title">${g.name}</h2><div class="card card--flush set-group">${list.map((a) => {
          const b = bal[a.id];
          let sub = ACCOUNT_KINDS.find((k) => k.id === a.kind)?.name || 'Ví';
          if (a.kind === 'the-tin-dung') sub = `Đã dùng ${moneyShort(Math.max(0, -b))}${a.creditLimit ? ` / hạn mức ${moneyShort(a.creditLimit)}` : ''}${a.dueDay ? ` · ${dueLabel(a.dueDay)}` : ''}`;
          else if (a.spendable === false) sub += ' · không tính vào tiền tiêu';
          if (a.emergency) sub += ' · quỹ dự phòng';
          return `<button class="row row--tap set-row" data-id="${esc(a.id)}"><span class="row__icon set-ic">${esc(a.icon || KIND_ICON[a.kind] || '👛')}</span>
            <span class="row__main"><span class="row__title">${esc(a.name)}</span><span class="row__sub">${esc(sub)}</span></span>
            <span class="row__end money${b < 0 ? ' pf-neg' : ''}">${esc(money(b))}</span></button>`;
        }).join('')}</div></section>`;
      }).join('')}
      ${!accs.length ? `<div class="empty"><div class="empty__art">👛</div><h3>Chưa có ví nào</h3><p>Thêm tiền mặt, tài khoản ngân hàng hay ví điện tử để biết mình còn bao nhiêu.</p><button class="btn btn--soft" data-new>Thêm ví</button></div>` : ''}
      <p class="hint pf-note">Số dư tự cập nhật theo khoản thu chi bạn ghi. Lệch với ngân hàng thì bấm "Khớp số dư".</p>`;
  }

  function edit(a0) {
    const isNew = !a0;
    const a = a0 ? { ...a0 } : { name: '', kind: 'ngan-hang', icon: '🏦', openingBalance: 0, openingDate: ymd(new Date()), spendable: true, emergency: false, archived: false };
    const cur = isNew ? 0 : D.balance(a.id);
    const accs = D.accounts();
    const idx = accs.findIndex((x) => x.id === a.id);
    const sh = ui.sheet({
      title: isNew ? 'Ví mới' : 'Sửa ví',
      content: `<form class="pf-form" novalidate>
        ${chipGroup('kind', ACCOUNT_KINDS, a.kind, { label: 'Loại' })}
        ${textField('a-name', 'Tên ví', a.name, { placeholder: 'VD: Techcombank, MoMo' })}
        ${isNew ? moneyField('a-bal', a.kind === 'the-tin-dung' ? 'Đang nợ trên thẻ' : 'Số dư hiện tại', 0, { hint: 'Không bắt buộc. Nhập để biết còn bao nhiêu.' })
          : `<div class="pf-kv"><span class="muted small">Số dư hiện tại</span><b class="money">${esc(money(cur))}</b><button type="button" class="btn btn--soft btn--sm" data-adjust>Khớp số dư</button></div>`}
        <div data-cc ${a.kind === 'the-tin-dung' ? '' : 'hidden'}>
          ${moneyField('a-limit', 'Hạn mức thẻ', a.creditLimit || 0)}
          <div class="pf-2col">${textField('a-stmt', 'Ngày sao kê', a.statementDay || '', { inputmode: 'numeric', max: 2 })}${textField('a-due', 'Ngày đến hạn', a.dueDay || '', { inputmode: 'numeric', max: 2 })}</div>
        </div>
        <div class="row pf-switch-row"><span class="row__main"><span class="row__title">Tính vào tiền tiêu được</span><span class="row__sub">Tắt với sổ tiết kiệm, tài khoản đầu tư</span></span>${switchHTML('spendable', a.spendable !== false, 'Tính vào tiền tiêu được')}</div>
        <div class="row pf-switch-row"><span class="row__main"><span class="row__title">Là quỹ dự phòng</span><span class="row__sub">Tính vào số tháng dự phòng</span></span>${switchHTML('emergency', a.emergency, 'Là quỹ dự phòng')}</div>
        ${!isNew && accs.length > 1 ? `<div class="pf-order"><span class="muted small">Thứ tự</span><button type="button" class="icon-btn" data-move="-1" aria-label="Lên trên" ${idx <= 0 ? 'disabled' : ''}>↑</button><button type="button" class="icon-btn" data-move="1" aria-label="Xuống dưới" ${idx >= accs.length - 1 ? 'disabled' : ''}>↓</button></div>` : ''}
        <div class="sheet__actions"><button class="btn btn--primary btn--block" type="submit">Lưu</button>
          ${!isNew && store.settings().defaultSourceId !== a.id && store.settings().defaultAccountId !== a.id ? '<button type="button" class="btn btn--soft btn--block" data-default>Đặt làm ví mặc định</button>' : ''}
          ${!isNew ? '<button type="button" class="btn btn--ghost btn--block" data-archive>Ẩn ví này</button>' : ''}</div>
      </form>`,
    });
    const f = sh.body.querySelector('form');
    const getBal = isNew ? moneyIn(f, '#a-bal') : null;
    const getLimit = moneyIn(f, '#a-limit');
    bindChips(f, 'kind', (v) => {
      a.kind = v; a.icon = KIND_ICON[v] || a.icon;
      f.querySelector('[data-cc]').hidden = v !== 'the-tin-dung';
      if (isNew) { a.spendable = !['tiet-kiem', 'dau-tu'].includes(v); f.querySelector('[data-switch="spendable"]').setAttribute('aria-checked', String(a.spendable)); }
    });
    f.querySelectorAll('[data-switch]').forEach((sw) => sw.addEventListener('click', () => {
      const k = sw.dataset.switch; a[k] = !(k === 'spendable' ? a.spendable !== false : a[k]); sw.setAttribute('aria-checked', String(a[k]));
    }));
    f.querySelector('[data-adjust]')?.addEventListener('click', () => { sh.close(); setTimeout(() => matchSheet(a.id), 150); });
    f.querySelectorAll('[data-move]').forEach((b) => b.addEventListener('click', () => {
      const list = D.accounts(); const i = list.findIndex((x) => x.id === a.id); const j = i + Number(b.dataset.move);
      if (j < 0 || j >= list.length) return;
      [list[i], list[j]] = [list[j], list[i]];
      list.forEach((x, k) => { if (x.order !== k) D.saveAccount({ ...x, order: k }); });
      sh.close(); ui.toast('Đã đổi thứ tự');
    }));
    f.querySelector('[data-default]')?.addEventListener('click', () => { store.saveSettings({ defaultAccountId: a.id, defaultSourceId: a.id }); sh.close(); ui.toast('Đã đặt làm ví mặc định', { type: 'ok' }); });
    f.querySelector('[data-archive]')?.addEventListener('click', async () => {
      sh.close();
      if (!(await ui.confirm({ title: `Ẩn "${a.name}"?`, message: 'Các khoản đã ghi từ ví này vẫn được giữ.', okText: 'Ẩn ví' }))) return;
      D.archiveAccount(a.id); ui.toast('Đã ẩn ví');
    });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      a.name = f.querySelector('#a-name').value.trim() || ACCOUNT_KINDS.find((k) => k.id === a.kind)?.name || 'Ví';
      if (a.kind === 'the-tin-dung') {
        a.creditLimit = getLimit() || null;
        const sd = parseInt(f.querySelector('#a-stmt').value, 10), dd = parseInt(f.querySelector('#a-due').value, 10);
        a.statementDay = sd >= 1 && sd <= 31 ? sd : null; a.dueDay = dd >= 1 && dd <= 31 ? dd : null;
      }
      if (isNew) { const v = getBal(); a.openingBalance = a.kind === 'the-tin-dung' ? -v : v; a.openingDate = ymd(new Date()); }
      if (isNew) D.saveProfile({ accountsConfirmed: true });
      D.saveAccount(a);
      sh.close(); ui.toast(isNew ? 'Đã thêm ví' : 'Đã lưu', { type: 'ok' });
    });
  }

  /**
   * NT-11: khớp số dư an toàn. Ô điền sẵn số dư hiện tại; ô trống thì nút Khớp bị khóa;
   * chênh > 20% hoặc > 5tr thì hỏi lại; toast có "Hoàn tác" (xóa khoản điều chỉnh vừa tạo).
   */
  function matchSheet(id) {
    const accs = D.accounts();
    let sel = id || accs[0]?.id;
    const shown = (accId) => { const acc = D.accounts().find((x) => x.id === accId); const b = D.balance(accId); return acc?.kind === 'the-tin-dung' ? Math.max(0, -b) : b; };
    const label = (accId) => (D.accounts().find((x) => x.id === accId)?.kind === 'the-tin-dung' ? 'Đang nợ trên thẻ (số thật)' : 'Số dư thật');
    const sh = ui.sheet({
      title: 'Khớp số dư',
      content: `<form class="pf-form" novalidate>
        <p class="hint pf-sheet-intro">Nhập số dư thật (xem trong app ngân hàng hoặc đếm tiền mặt). Jingle ghi một khoản điều chỉnh, không tính vào thu chi.</p>
        ${chipGroup('acc', accs.map((a) => ({ id: a.id, name: a.name, icon: a.icon })), sel, { label: 'Ví' })}
        <p class="small muted" data-cur></p>
        ${moneyField('m-actual', label(sel), Math.abs(shown(sel)))}
        <p class="small pf-diff" data-diff aria-live="polite"></p>
        <div class="sheet__actions"><button class="btn btn--primary btn--block" type="submit" data-ok>Khớp</button></div></form>`,
    });
    const f = sh.body.querySelector('form');
    const inp = f.querySelector('#m-actual');
    const okBtn = f.querySelector('[data-ok]');
    let v = parseMoneyInput(inp.value);
    bindMoneyInput(inp, (n) => { v = n; refresh(); });
    const isEmpty = () => !String(inp.value).trim();
    function refresh() {
      const cur = shown(sel);
      f.querySelector('[data-cur]').textContent = `Jingle đang tính: ${money(cur)}`;
      okBtn.disabled = isEmpty();
      const d = isEmpty() ? 0 : v - cur;
      f.querySelector('[data-diff]').textContent = isEmpty() ? 'Nhập số dư thật để khớp.' : d ? `Chênh ${money(d, { sign: true })}` : 'Khớp với số Jingle đang tính.';
    }
    bindChips(f, 'acc', (val) => {
      sel = val;
      const n = Math.abs(shown(sel)); inp.value = n ? fmtMoneyInput(n) : '0'; v = n;
      f.querySelector('label[for="m-actual"]').textContent = label(sel);
      refresh();
    });
    if (!inp.value) inp.value = '0';
    refresh();
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); if (!sel || isEmpty()) { refresh(); return; }
      const acc = D.accounts().find((x) => x.id === sel);
      const cur = shown(sel);
      const diff = v - cur;
      if (Math.abs(diff) > 5e6 || (cur !== 0 && Math.abs(diff) > Math.abs(cur) * 0.2) || (cur === 0 && Math.abs(diff) > 5e6)) {
        const ok = await ui.confirm({ title: 'Chênh khá nhiều, khớp chứ?', message: `${acc?.name || 'Ví'}: Jingle đang tính ${money(cur)}, bạn nhập ${money(v)} (chênh ${money(diff, { sign: true })}).`, okText: 'Khớp số dư', cancelText: 'Xem lại' });
        if (!ok) return;
      }
      const actual = acc?.kind === 'the-tin-dung' ? -v : v;
      const tx = D.adjustBalance(sel, actual, 'Khớp số dư');
      if (!D.profile()?.accountsConfirmed) D.saveProfile({ accountsConfirmed: true });
      sh.close();
      if (!tx) { ui.toast('Số dư đã khớp sẵn', { type: 'ok' }); return; }
      ui.toast(`Đã khớp, chênh ${money(tx.amount, { sign: true })}`, {
        type: 'ok', duration: 6000, action: 'Hoàn tác',
        onAction: () => { try { if (tx.id && typeof store.deleteTransaction === 'function') store.deleteTransaction(tx.id); else if (tx.amount) D.adjustBalance(sel, D.balance(sel) - tx.amount, 'Hoàn tác khớp số dư'); ui.toast('Đã hoàn tác'); } catch (err) { console.warn(err); } },
      });
    });
  }

  function transferSheet() {
    const accs = D.accounts();
    let from = accs[0]?.id, to = accs[1]?.id;
    const sh = ui.sheet({
      title: 'Chuyển tiền giữa ví',
      content: `<form class="pf-form" novalidate>
        ${chipGroup('from', accs.map((a) => ({ id: a.id, name: a.name, icon: a.icon })), from, { label: 'Từ ví' })}
        ${chipGroup('to', accs.map((a) => ({ id: a.id, name: a.name, icon: a.icon })), to, { label: 'Đến ví' })}
        ${moneyField('t-amt', 'Số tiền', 0)}
        ${textField('t-note', 'Ghi chú (không bắt buộc)', '', { placeholder: 'VD: Rút tiền mặt' })}
        <p class="hint">Chuyển ví không tính là thu hay chi.</p>
        <div class="sheet__actions"><button class="btn btn--primary btn--block" type="submit">Chuyển</button></div></form>`,
    });
    const f = sh.body.querySelector('form');
    const getAmt = moneyIn(f, '#t-amt');
    bindChips(f, 'from', (v) => { from = v; });
    bindChips(f, 'to', (v) => { to = v; });
    f.addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = getAmt();
      if (!from || !to || from === to) { ui.toast('Chọn 2 ví khác nhau nhé', { type: 'err' }); return; }
      if (!amount) { ui.toast('Nhập số tiền nhé', { type: 'err' }); return; }
      try { D.transfer({ fromId: from, toId: to, amount, date: ymd(new Date()), note: f.querySelector('#t-note').value.trim() }); sh.close(); ui.toast(`Đã chuyển ${money(amount)}`, { type: 'ok' }); }
      catch (err) { console.warn(err); ui.toast('Chưa chuyển được tiền, bạn thử lại sau nhé', { type: 'err' }); }
    });
  }

  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-new]')) return edit(null);
    if (e.target.closest('[data-transfer]')) return transferSheet();
    if (e.target.closest('[data-match]')) return matchSheet(null);
    const r = e.target.closest('[data-id]'); if (r) edit(D.accounts().find((a) => a.id === r.dataset.id));
  });
  draw();
  if (params.new === '1') setTimeout(() => edit(null), 60);
  else if (params.id) setTimeout(() => { const a = D.accounts().find((x) => x.id === params.id); if (a) edit(a); }, 60);
  return store.subscribe(() => draw());
}
