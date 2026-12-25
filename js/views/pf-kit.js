// Gói B — bộ công cụ dùng chung cho các màn Hồ sơ & Cài đặt (.pf-).
// 1) data(store): gọi API store v2 (PRODUCT_V2.md 6.3); hàm nào store chưa có thì dùng dự phòng nhỏ tại chỗ
//    (lưu tạm trong settings._pf) để màn hình không gãy khi Gói A chưa xong.
// 2) Hằng số dự phòng cho presets v2 (đọc qua namespace import nên không lỗi khi presets chưa có tên đó).
// 3) Mảnh giao diện nhỏ: đầu trang có nút quay lại, vòng %, ô tiền, chip chọn, tải file.
import * as PRESETS from '../data/presets.js';
import { escapeHTML, money, moneyShort } from '../format.js';
import { icon } from '../ui.js';
import { bindMoneyInput, fmtMoneyInput, parseMoney } from './formulas.js';

export const esc = escapeHTML;
export { money, moneyShort, icon, bindMoneyInput, fmtMoneyInput };
/** Ô tiền → số VND, hiểu "45tr", "3tr5", "2 củ", "500k" (dùng parseAmount của parser). NT-14. */
export const parseMoneyInput = parseMoney;

const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
export const dm = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '');
export const rid = (p = 'x') => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const daysIn = (y, m0) => new Date(y, m0 + 1, 0).getDate();
const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };

// ---------------------------------------------------------------- hằng số (dự phòng nếu presets.js chưa có)
export const RELATIONS = PRESETS.RELATIONS || [
  { id: 'ban-than', name: 'Bản thân', icon: '🙂' }, { id: 'vo-chong', name: 'Vợ/chồng', icon: '💑' },
  { id: 'con', name: 'Con', icon: '🧒' }, { id: 'bo-me', name: 'Bố mẹ', icon: '👵' }, { id: 'ong-ba', name: 'Ông bà', icon: '🧓' },
  { id: 'anh-chi-em', name: 'Anh chị em', icon: '🧑‍🤝‍🧑' }, { id: 'khac', name: 'Khác', icon: '👤' },
];
export const COMMON_FIXED = PRESETS.COMMON_FIXED || [
  { id: 'tien-nha', name: 'Tiền nhà', icon: '🏠', categoryId: 'nha-cua', kind: 'bill', defaultDay: 5 },
  { id: 'dien', name: 'Điện', icon: '💡', categoryId: 'hoa-don', kind: 'bill', defaultDay: 15, amountVaries: true },
  { id: 'nuoc', name: 'Nước', icon: '🚰', categoryId: 'hoa-don', kind: 'bill', defaultDay: 15, amountVaries: true },
  { id: 'internet', name: 'Internet', icon: '🌐', categoryId: 'hoa-don', kind: 'bill', defaultDay: 10 },
  { id: 'dien-thoai', name: 'Điện thoại', icon: '📱', categoryId: 'hoa-don', kind: 'bill', defaultDay: 10 },
  { id: 'hoc-phi', name: 'Học phí', icon: '🎒', categoryId: 'con-cai', kind: 'bill', defaultDay: 10 },
  { id: 'bao-hiem', name: 'Bảo hiểm', icon: '🛡️', categoryId: 'bao-hiem', kind: 'insurance', defaultDay: 1 },
  { id: 'tra-gop', name: 'Trả góp', icon: '💳', categoryId: 'tra-no', kind: 'debt', defaultDay: 25 },
  { id: 'gui-xe', name: 'Gửi xe', icon: '🅿️', categoryId: 'di-lai', kind: 'bill', defaultDay: 1 },
];
export const NECESSITY = PRESETS.NECESSITY || [
  { id: 'thiet-yeu', name: 'Thiết yếu', icon: '🟢' }, { id: 'nen-co', name: 'Nên có', icon: '🔵' },
  { id: 'mong-muon', name: 'Mong muốn', icon: '🟡' }, { id: 'boc-dong', name: 'Bốc đồng', icon: '🔴' },
];
export const ACCOUNT_KINDS = [
  { id: 'tien-mat', name: 'Tiền mặt', icon: '💵' }, { id: 'ngan-hang', name: 'Ngân hàng', icon: '🏦' },
  { id: 'vi-dien-tu', name: 'Ví điện tử', icon: '📱' }, { id: 'the-tin-dung', name: 'Thẻ tín dụng', icon: '💳' },
  { id: 'tiet-kiem', name: 'Tiết kiệm', icon: '🐷' }, { id: 'dau-tu', name: 'Đầu tư', icon: '📈' }, { id: 'khac', name: 'Khác', icon: '👛' },
];
export const MEMBER_EMOJI = ['🙂', '👩', '👨', '👧', '👦', '🧒', '👶', '👵', '👴', '🧓', '💑', '🐶', '🐱', '👤'];
export const FREQS = [{ id: 'week', name: 'Hằng tuần', per: 52 / 12 }, { id: 'month', name: 'Hằng tháng', per: 1 }, { id: 'quarter', name: 'Hằng quý', per: 1 / 3 }, { id: 'year', name: 'Hằng năm', per: 1 / 12 }];
export const monthlyOf = (r) => (Number(r.amount) || 0) * (FREQS.find((f) => f.id === r.freq)?.per ?? 1) / (Number(r.interval) || 1);
/** Chu kỳ khoản cố định ở khởi tạo (H2): kỳ học = {freq:'month', interval:6}. */
export const FIXED_FREQS = [
  { id: 'month', name: 'Hằng tháng', rec: { freq: 'month', interval: 1 } },
  { id: 'ky', name: 'Mỗi kỳ (6 tháng)', rec: { freq: 'month', interval: 6 } },
  { id: 'quarter', name: 'Hằng quý', rec: { freq: 'quarter', interval: 1 } },
  { id: 'year', name: 'Hằng năm', rec: { freq: 'year', interval: 1 } },
];
/** Recurring → id chu kỳ ở khởi tạo. */
export const fixedFreqOf = (r) => (r?.freq === 'year' ? 'year' : r?.freq === 'quarter' ? 'quarter' : r?.freq === 'month' && Number(r.interval) === 6 ? 'ky' : 'month');
/**
 * Trường lịch của Recurring theo chu kỳ, ngày và tháng đóng (1–12), tính từ hôm nay.
 * Kỳ 6 tháng: store neo theo tháng của startDate, nên startDate = lần đóng gần nhất từ hôm nay trở đi
 * (tháng cùng nhịp 6 tháng với tháng đóng). Quý, năm: neo theo `month`, startDate = hôm nay.
 */
export function fixedSchedule(freqId, day, month, now = new Date()) {
  const f = FIXED_FREQS.find((x) => x.id === freqId) || FIXED_FREQS[0];
  const d = Math.min(31, Math.max(1, Number(day) || 1));
  const today = ymd(now);
  const out = { ...f.rec, day: d, month: null, startDate: today };
  if (f.id === 'month') return out;
  const m = Math.min(12, Math.max(1, Number(month) || now.getMonth() + 1));
  if (f.id === 'quarter' || f.id === 'year') { out.month = m; return out; }
  for (let k = 0; k < 13; k++) {
    const y = now.getFullYear(), mi = now.getMonth() + k;
    const dt = new Date(y, mi, 1);
    if (((dt.getMonth() + 1 - m) % 6 + 6) % 6 !== 0) continue;
    const last = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
    const s = ymd(new Date(dt.getFullYear(), dt.getMonth(), Math.min(d, last)));
    if (s >= today) { out.startDate = s; out.month = m; return out; }
  }
  return out;
}
const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export function freqLabel(r) {
  const d = Number(r.day) || 1;
  if (r.freq === 'week') return `Hằng tuần · ${WD[d % 7]}`;
  const dd = d >= 31 ? 'cuối tháng' : `ngày ${d}`;
  if (r.freq === 'year') return `Hằng năm · ${d >= 31 ? 'cuối' : d}/${r.month || 1}`;
  if (r.freq === 'quarter') return `Hằng quý · ${dd}`;
  const iv = Math.max(1, Number(r.interval) || 1);
  if (iv === 6) return `Mỗi kỳ (6 tháng) · ${dd}`;
  if (iv > 1) return `Mỗi ${iv} tháng · ${dd}`;
  return `Hằng tháng · ${dd}`;
}

// ---------------------------------------------------------------- lịch hạn (dự phòng; store v2 có nextDue/upcoming/icsFor)
function dueIn(y, m0, day) { return ymd(new Date(y, m0, Math.min(Math.max(1, day), daysIn(y, m0)))); }
/** Hạn đầu tiên ≥ after (YYYY-MM-DD). */
export function nextDueLocal(r, after = ymd(new Date())) {
  if (!r || r.active === false) return null;
  const start = r.startDate || after;
  const from = after > start ? after : start;
  const day = Number(r.day) || 1;
  const iv = Math.max(1, Number(r.interval) || 1);
  if (r.freq === 'week') {
    const d = parseYmd(from); const diff = ((day % 7) - d.getDay() + 7) % 7; d.setDate(d.getDate() + diff);
    const s = ymd(d); return r.endDate && s > r.endDate ? null : s;
  }
  const step = r.freq === 'year' ? 12 : r.freq === 'quarter' ? 3 : 1;
  const sd = parseYmd(start);
  let y = sd.getFullYear(), m = r.freq === 'year' ? (Number(r.month) || 1) - 1 : r.freq === 'quarter' && r.month ? Number(r.month) - 1 : sd.getMonth();
  if (r.freq === 'year' && dueIn(y, m, day) < start) y += 1;
  for (let k = 0; k < 2000; k++) {
    const s = dueIn(y, m, day);
    if (s >= from) return r.endDate && s > r.endDate ? null : s;
    m += step * iv; y += Math.floor(m / 12); m %= 12;
  }
  return null;
}
function upcomingLocal(list, { days = 7, now = new Date() } = {}) {
  const today = ymd(now), lo = addDays(today, -10), hi = addDays(today, days), out = [];
  for (const r of list) {
    if (r.active === false) continue;
    let due = nextDueLocal(r, lo);
    for (let g = 0; due && due <= hi && g < 60; g++) {
      if (!(r.lastLoggedDue && due <= r.lastLoggedDue) && !(r.skipped || []).includes(due)) {
        const daysLeft = Math.round((parseYmd(due) - parseYmd(today)) / 864e5);
        out.push({ recurring: r, due, daysLeft, status: daysLeft < 0 ? 'qua-han' : daysLeft === 0 ? 'hom-nay' : 'sap-den' });
      }
      due = nextDueLocal(r, addDays(due, 1));
    }
  }
  return out.sort((a, b) => a.due.localeCompare(b.due));
}
const icsEsc = (s) => String(s || '').replace(/[\\;,]/g, (c) => '\\' + c).replace(/\n/g, '\\n');
const icsDate = (s) => s.replace(/-/g, '');
/** File .ics: mỗi khoản 1 VEVENT cả ngày, RRULE lặp, VALARM báo trước remindDaysBefore ngày. */
export function icsLocal(list, now = new Date()) {
  const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Jingle//Nhac han//VI', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Jingle – nhắc hạn'];
  for (const r of list) {
    const first = nextDueLocal(r, ymd(now)); if (!first) continue;
    const day = Number(r.day) || 1, iv = Math.max(1, Number(r.interval) || 1);
    const bmd = day >= 31 ? -1 : day;
    let rule;
    if (r.freq === 'week') rule = `FREQ=WEEKLY${iv > 1 ? `;INTERVAL=${iv}` : ''};BYDAY=${BYDAY[day % 7]}`;
    else if (r.freq === 'year') rule = `FREQ=YEARLY${iv > 1 ? `;INTERVAL=${iv}` : ''};BYMONTH=${Number(r.month) || 1};BYMONTHDAY=${bmd}`;
    else if (r.freq === 'quarter') rule = `FREQ=MONTHLY;INTERVAL=${3 * iv};BYMONTHDAY=${bmd}`;
    else rule = `FREQ=MONTHLY${iv > 1 ? `;INTERVAL=${iv}` : ''};BYMONTHDAY=${bmd}`;
    if (r.endDate) rule += `;UNTIL=${icsDate(r.endDate)}`;
    const amt = Number(r.amount) ? ` · ${new Intl.NumberFormat('vi-VN').format(r.amount)}đ` : '';
    const before = Math.max(0, Number(r.remindDaysBefore ?? 2));
    lines.push('BEGIN:VEVENT', `UID:${r.id}@jingle`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${icsDate(first)}`,
      `DTEND;VALUE=DATE:${icsDate(addDays(first, 1))}`, `RRULE:${rule}`, `SUMMARY:${icsEsc((r.type === 'thu' ? '💰 ' : '🔔 ') + r.name + amt)}`,
      `DESCRIPTION:${icsEsc('Nhắc từ Jingle. Mở app để bấm "Đã trả".')}`, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(r.name)}`, `TRIGGER:-P${before}D`, 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------- lớp dữ liệu (store v2 hoặc dự phòng)
const has = (store, k) => typeof store[k] === 'function';
const clone = (o) => JSON.parse(JSON.stringify(o ?? null));

export function data(store) {
  const S = store;
  // --- kho dự phòng trong settings._pf
  const shim = () => {
    const s = S.settings();
    if (s._pf) return s._pf;
    const today = ymd(new Date());
    const pf = {
      members: [{ id: 'me', name: s.name || 'Mình', relation: 'ban-than', birthYear: null, icon: '🙂', color: 'b1', aliases: [], isSelf: true, archived: false, order: 0 }],
      accounts: (s.sources || []).map((x, i) => ({ id: x.id, name: x.name, icon: x.icon, kind: ACCOUNT_KINDS.some((k) => k.id === x.id) ? x.id : 'khac',
        openingBalance: 0, openingDate: today, spendable: true, emergency: false, archived: false, order: i })),
      recurrings: [], debts: [], assets: [], budgets: [],
      goals: s.goal && s.goal.type ? [{ id: 'g-v1', type: s.goal.type, title: s.goal.title, icon: s.goal.icon, priority: 1, targetAmount: s.goal.targetAmount || 0,
        targetDate: s.goal.targetDate ? s.goal.targetDate + (s.goal.targetDate.length === 7 ? '-01' : '') : null, monthlyNeed: s.goal.monthlySaving || 0,
        startAmount: Number(s.goal.inputs?.currentSavings) || 0, linkedAccountIds: [], linkedAssetIds: [], inputs: s.goal.inputs || {}, assumptions: s.goal.assumptions || {},
        plan: s.goal.result || null, status: 'active', createdAt: new Date().toISOString() }] : [],
      profile: { city: null, area: null, housing: { status: null, monthlyCost: 0, recurringId: null },
        incomes: s.monthlyIncome ? [{ id: 'inc-1', name: 'Lương', kind: 'luong', amount: s.monthlyIncome, day: null, variable: false, accountId: null, recurringId: null }] : [],
        insurances: [], habits: {}, riskProfile: null, snoozed: {} },
    };
    return pf;
  };
  const put = (key, val) => { const pf = shim(); pf[key] = val; S.saveSettings({ _pf: clone(pf) }); };
  const list = (key) => shim()[key] || [];
  const upsert = (key, item, prefix) => {
    const arr = clone(list(key)); const it = { ...item, id: item.id || rid(prefix) };
    const i = arr.findIndex((x) => x.id === it.id); if (i >= 0) arr[i] = { ...arr[i], ...it }; else arr.push(it);
    put(key, arr); return it;
  };
  const remove = (key, id) => put(key, list(key).filter((x) => x.id !== id));
  const txs = (f) => S.transactions(f || {});
  const call = (k, fb) => (...a) => (has(S, k) ? S[k](...a) : fb(...a));

  const api = {
    v2: has(S, 'members') && has(S, 'accounts') && has(S, 'profile'),
    // thành viên
    members: call('members', ({ includeArchived = false } = {}) => list('members').filter((m) => includeArchived || !m.archived).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))),
    member: call('member', (id) => list('members').find((m) => m.id === id) || null),
    saveMember: call('saveMember', (m) => upsert('members', { aliases: [], archived: false, isSelf: false, order: list('members').length, color: 'b2', icon: '👤', birthYear: null, ...m }, 'mem')),
    archiveMember: call('archiveMember', (id) => { const m = list('members').find((x) => x.id === id); if (m && !m.isSelf) upsert('members', { ...m, archived: true }); }),
    memberAge: call('memberAge', (id, now = new Date()) => { const m = list('members').find((x) => x.id === id); return m?.birthYear ? now.getFullYear() - m.birthYear : null; }),
    // ví
    accounts: call('accounts', ({ includeArchived = false, kind } = {}) => list('accounts').filter((a) => (includeArchived || !a.archived) && (!kind || a.kind === kind)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))),
    account: call('account', (id) => list('accounts').find((a) => a.id === id) || null),
    saveAccount: call('saveAccount', (a) => {
      const it = upsert('accounts', { archived: false, spendable: !['tiet-kiem', 'dau-tu'].includes(a.kind), emergency: false, order: list('accounts').length, openingDate: ymd(new Date()), openingBalance: 0, ...a }, 'acc');
      const src = list('accounts').filter((x) => !x.archived).map((x) => ({ id: x.id, name: x.name, icon: x.icon }));
      if (src.length) S.saveSettings({ sources: src });
      return it;
    }),
    archiveAccount: call('archiveAccount', (id) => { const a = list('accounts').find((x) => x.id === id); if (a) upsert('accounts', { ...a, archived: true }); }),
    balance: call('balance', (id) => {
      const a = list('accounts').find((x) => x.id === id); if (!a) return 0;
      let b = Number(a.openingBalance) || 0;
      for (const t of S.transactions({ from: a.openingDate, includeTransfers: true })) {
        const acc = t.accountId || t.sourceId;
        if (t.type === 'chuyen') { if (acc === id) b -= t.amount; if (t.toAccountId === id) b += t.amount; continue; }
        if (acc !== id) continue;
        if (t.type === 'thu') b += t.amount; else if (t.type === 'chi') b -= t.amount; else if (t.type === 'dieu-chinh') b += t.amount;
      }
      return b;
    }),
    spendableTotal: call('spendableTotal', () => api.accounts().filter((a) => a.spendable !== false).reduce((s, a) => s + api.balance(a.id), 0)),
    adjustBalance: call('adjustBalance', (id, actual) => { const a = list('accounts').find((x) => x.id === id); if (!a) return null; const d = actual - api.balance(id); if (!d) return null; upsert('accounts', { ...a, openingBalance: (Number(a.openingBalance) || 0) + d }); return { amount: d }; }),
    transfer: call('transfer', () => { throw new Error('Cần store v2 để chuyển tiền giữa các ví'); }),
    // định kỳ
    recurrings: call('recurrings', ({ active, kind } = {}) => list('recurrings').filter((r) => (active == null || (r.active !== false) === active) && (!kind || r.kind === kind))),
    recurring: call('recurring', (id) => list('recurrings').find((r) => r.id === id) || null),
    saveRecurring: call('saveRecurring', (r) => upsert('recurrings', { interval: 1, active: true, skipped: [], lastLoggedDue: null, remindDaysBefore: 2, autoLog: 'ask', usage: null, usageAskedAt: null, ...r }, 'rec')),
    deleteRecurring: call('deleteRecurring', (id) => remove('recurrings', id)),
    nextDue: call('nextDue', (r, after) => nextDueLocal(r, after)),
    upcoming: call('upcoming', (o) => upcomingLocal(api.recurrings(), o)),
    icsFor: call('icsFor', (ids) => icsLocal(ids === 'all' ? api.recurrings({ active: true }) : api.recurrings().filter((r) => ids.includes(r.id)))),
    // nợ, tài sản
    debts: call('debts', ({ includeClosed = false } = {}) => list('debts').filter((d) => includeClosed || !d.closed)),
    saveDebt: call('saveDebt', (d) => upsert('debts', { direction: 'no', kind: 'khac', closed: false, note: '', recurringId: null, balanceDate: ymd(new Date()), ...d }, 'debt')),
    deleteDebt: call('deleteDebt', (id) => remove('debts', id)),
    assets: call('assets', () => list('assets')),
    saveAsset: call('saveAsset', (a) => upsert('assets', { liquid: false, emergency: false, note: '', valueDate: ymd(new Date()), ...a }, 'ast')),
    deleteAsset: call('deleteAsset', (id) => remove('assets', id)),
    netWorth: call('netWorth', () => {
      const accs = api.accounts().reduce((s, a) => s + api.balance(a.id), 0);
      const ast = api.assets().reduce((s, a) => s + (Number(a.value) || 0), 0);
      const debt = api.debts().filter((d) => d.direction !== 'cho-vay').reduce((s, d) => s + (Number(d.balance) || 0), 0);
      const lent = api.debts().filter((d) => d.direction === 'cho-vay').reduce((s, d) => s + (Number(d.balance) || 0), 0);
      return { assets: accs + ast + lent, liabilities: debt, receivables: lent, net: accs + ast + lent - debt, liquid: accs, emergency: 0 };
    }),
    // mục tiêu
    goals: call('goals', ({ status } = {}) => list('goals').filter((g) => !status || g.status === status).sort((a, b) => a.priority - b.priority)),
    goal: call('goal', (id) => list('goals').find((g) => g.id === id) || null),
    saveGoal: call('saveGoal', (g) => { const n = list('goals').length; return upsert('goals', { status: 'active', linkedAccountIds: [], linkedAssetIds: [], startAmount: 0, priority: n + 1, createdAt: new Date().toISOString(), ...g }, 'goal'); }),
    deleteGoal: call('deleteGoal', (id) => { put('goals', list('goals').filter((g) => g.id !== id).sort((a, b) => a.priority - b.priority).map((g, i) => ({ ...g, priority: i + 1 }))); }),
    reorderGoals: call('reorderGoals', (ids) => { const arr = list('goals'); put('goals', ids.map((id, i) => ({ ...arr.find((g) => g.id === id), priority: i + 1 })).filter((g) => g.id)); }),
    goalSaved: call('goalSaved', (id) => {
      const g = api.goal(id); if (!g) return 0;
      let s = Number(g.startAmount) || 0;
      for (const t of S.transactions({ includeTransfers: true })) if (t.goalId === id) s += Number(t.amount) || 0;
      for (const a of g.linkedAccountIds || []) s += api.balance(a);
      for (const a of g.linkedAssetIds || []) s += Number(api.assets().find((x) => x.id === a)?.value) || 0;
      return s;
    }),
    // hồ sơ
    profile: call('profile', () => shim().profile),
    saveProfile: call('saveProfile', (patch) => {
      const p = { ...shim().profile, ...patch }; put('profile', p);
      if (patch.incomes) S.saveSettings({ monthlyIncome: patch.incomes.reduce((s, x) => s + (Number(x.amount) || 0), 0) });
      return p;
    }),
    monthlyIncome: call('monthlyIncome', () => { const inc = api.profile().incomes || []; return inc.length ? inc.reduce((s, x) => s + (Number(x.amount) || 0), 0) : Number(S.settings().monthlyIncome) || 0; }),
    profileCompletion: call('profileCompletion', () => completionLocal(api)),
    snooze: call('snooze', (key, days = 7) => { const p = api.profile(); const t = new Date(); t.setDate(t.getDate() + days); api.saveProfile({ snoozed: { ...(p.snoozed || {}), [key]: t.toISOString() } }); }),
    // hạn mức
    budgets: call('budgets', () => list('budgets')),
    saveBudget: call('saveBudget', (b) => upsert('budgets', { period: 'month', rollover: false, refId: null, ...b }, 'bud')),
    deleteBudget: call('deleteBudget', (id) => remove('budgets', id)),
    budgetStatus: call('budgetStatus', (ym = ymd(new Date()).slice(0, 7)) => {
      const from = `${ym}-01`, to = `${ym}-31`;
      const tx = txs({ from, to, type: 'chi' });
      return api.budgets().map((b) => {
        const hit = tx.filter((t) => b.scope === 'total' || (b.scope === 'category' && t.categoryId === b.refId) || (b.scope === 'member' && t.forWho === b.refId)
          || (b.scope === 'necessity' && t.necessity === b.refId) || (b.scope === 'tag' && (t.tags || []).includes(b.refId)));
        const spent = hit.reduce((s, t) => s + (t.split ? t.split.mine : t.amount), 0);
        return { budget: b, name: budgetName(S, api, b), spent, limit: b.amount, ratio: b.amount ? spent / b.amount : 0 };
      });
    }),
    // hệ thống
    storageInfo: call('storageInfo', () => { let bytes = 0; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); bytes += (k.length + (localStorage.getItem(k) || '').length) * 2; } } catch { /* */ } return { bytes, pct: Math.round(bytes / 2 / (5 * 1024 * 1024) * 1000) / 10 }; }),
    tags: call('tags', () => { const m = {}; for (const t of txs()) for (const g of t.tags || []) m[g] = (m[g] || 0) + 1; return Object.entries(m).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count); }),
    hasEnterDemo: has(S, 'enterDemo'),
  };
  return api;
}

export function budgetName(store, api, b) {
  if (b.scope === 'total') return 'Tổng chi tiêu';
  if (b.scope === 'category') { const c = store.category(b.refId); return c ? `${c.icon} ${c.name}` : b.refId; }
  if (b.scope === 'member') { const m = api.member(b.refId); return m ? `${m.icon || '👤'} ${m.name}` : (b.refId === 'ca-nha' ? '🏠 Cả nhà' : b.refId); }
  if (b.scope === 'necessity') { const n = NECESSITY.find((x) => x.id === b.refId); return n ? `${n.icon} ${n.name}` : b.refId; }
  if (b.scope === 'tag') return `# ${b.refId}`;
  return b.refId || '';
}

// ---------------------------------------------------------------- % hoàn thiện (dự phòng, theo bảng trọng số 4.1)
export const COMPLETION_ITEMS = [
  { key: 'members', label: 'Thành viên', weight: 10, route: '#/members', why: 'Biết chi cho con, cho bố mẹ bao nhiêu' },
  { key: 'home', label: 'Nơi sống', weight: 5, route: '#/profile?section=home', why: 'So sánh chi nhà ở và tự tạo khoản tiền nhà' },
  { key: 'incomes', label: 'Ngày nhận lương', weight: 15, route: '#/profile?section=incomes', why: 'Để Jingle báo trước tuần nào có thể hụt tiền' },
  { key: 'accounts', label: 'Số dư ví', weight: 15, route: '#/accounts', why: 'Biết còn bao nhiêu tiền có thể tiêu' },
  { key: 'recurring', label: 'Khoản cố định', weight: 15, route: '#/recurring', why: 'Nhắc trước hạn đóng tiền, dự báo dòng tiền' },
  { key: 'debts', label: 'Khoản nợ', weight: 10, route: '#/profile?section=debts', why: 'Theo dõi dư nợ và tính tài sản ròng' },
  { key: 'assets', label: 'Tài sản', weight: 10, route: '#/profile?section=assets', why: 'Biết quỹ dự phòng đủ mấy tháng' },
  { key: 'insurance', label: 'Bảo hiểm', weight: 5, route: '#/profile?section=insurance', why: 'Nhắc tái tục, xem ai chưa có bảo hiểm' },
  { key: 'goals', label: 'Mục tiêu', weight: 10, route: '#/goals', why: 'Biết mỗi tháng cần để dành bao nhiêu' },
  { key: 'habits', label: 'Thói quen chi tiêu', weight: 3, route: '#/profile?section=habits', why: 'Gợi ý hạn mức hợp với nhà mình' },
  { key: 'risk', label: 'Khẩu vị rủi ro', weight: 2, route: '#/profile?section=risk', why: 'Chọn mức lợi nhuận giả định cho mục tiêu' },
];
export function completionLocal(api) {
  const p = api.profile() || {};
  const done = {
    members: api.members().some((m) => !m.isSelf) || p.livesAlone === true,
    home: !!(p.housing && p.housing.status),
    incomes: (p.incomes || []).some((i) => i.day),
    accounts: api.accounts().some((a) => Number(a.openingBalance) !== 0) || !!p.accountsConfirmed,
    recurring: api.recurrings().length > 0,
    debts: api.debts({ includeClosed: true }).length > 0 || !!p.noDebt,
    assets: api.assets().length > 0 || !!p.noAssets,
    insurance: (p.insurances || []).length > 0 || !!p.noInsurance,
    goals: api.goals().length > 0,
    habits: Object.values(p.habits || {}).filter((v) => v != null).length >= 3,
    risk: !!p.riskProfile,
  };
  const items = COMPLETION_ITEMS.map((it) => ({ ...it, done: !!done[it.key] }));
  return { pct: Math.round(items.reduce((s, it) => s + (it.done ? it.weight : 0), 0)), items };
}

// ---------------------------------------------------------------- mảnh giao diện
export function pageHead(title, { back = '#/settings', action = '' } = {}) {
  return `<header class="page-head pf-head">${back ? `<a class="icon-btn pf-back" href="${back}" aria-label="Quay lại">${icon('back', 20)}</a>` : ''}<h1>${esc(title)}</h1>${action}</header>`;
}

/** Vòng tiến độ SVG. Ưu tiên charts.ring (Gói C) nếu có. */
let chartsMod = null;
import('../charts.js').then((m) => { chartsMod = m; }).catch(() => {});
export function ring(pct, { size = 44, label } = {}) {
  const p = Math.max(0, Math.min(1, Number(pct) || 0));
  if (chartsMod && typeof chartsMod.ring === 'function') { try { const r = chartsMod.ring(p, { size, label, stroke: size >= 56 ? 6 : 4 }); return typeof r === 'string' ? r : r?.outerHTML || ''; } catch { /* dùng bản dưới */ } }
  const sw = size >= 56 ? 6 : 4, r = (size - sw) / 2, c = 2 * Math.PI * r;
  const txt = label ?? `${Math.round(p * 100)}%`;
  return `<span class="pf-ring" style="width:${size}px;height:${size}px" role="img" aria-label="${esc(txt)}">
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--bg-deep)" stroke-width="${sw}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--primary)" stroke-width="${sw}" stroke-linecap="round"
      stroke-dasharray="${(c * p).toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>
    <b>${esc(txt)}</b></span>`;
}

export function moneyField(id, label, value = 0, { hint = '', placeholder = '0' } = {}) {
  return `<div class="field"><label for="${id}">${esc(label)}</label>
    <div class="pf-money"><input id="${id}" class="input num" inputmode="numeric" autocomplete="off" placeholder="${esc(placeholder)}" value="${value ? fmtMoneyInput(Math.abs(Number(value))) : ''}"><span>đ</span></div>
    ${hint ? `<p class="hint">${esc(hint)}</p>` : ''}</div>`;
}
export function textField(id, label, value = '', { placeholder = '', max = 40, type = 'text', inputmode = '' } = {}) {
  return `<div class="field"><label for="${id}">${esc(label)}</label><input id="${id}" class="input" type="${type}" ${inputmode ? `inputmode="${inputmode}"` : ''} maxlength="${max}" placeholder="${esc(placeholder)}" value="${esc(value ?? '')}"></div>`;
}
/** Nhóm chip chọn 1 (hoặc nhiều). opts: [{id,name,icon?}] */
export function chipGroup(name, opts, selected, { multi = false, label = '' } = {}) {
  const sel = (id) => (multi ? (selected || []).includes(id) : selected === id);
  return `<div class="field">${label ? `<span class="field-label">${esc(label)}</span>` : ''}<div class="chips" data-chips="${name}" ${multi ? 'data-multi' : ''} role="group">${opts.map((o) =>
    `<button type="button" class="chip" data-v="${esc(o.id)}" aria-pressed="${sel(o.id)}">${o.icon ? `${o.icon} ` : ''}${esc(o.name)}</button>`).join('')}</div></div>`;
}
/** Gắn chip: gọi onChange(value) (multi: mảng). */
export function bindChips(root, name, onChange) {
  const box = root.querySelector(`[data-chips="${name}"]`); if (!box) return;
  const multi = box.hasAttribute('data-multi');
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-v]'); if (!b) return;
    if (multi) { b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); }
    else box.querySelectorAll('[data-v]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    const vals = [...box.querySelectorAll('[aria-pressed="true"]')].map((x) => x.dataset.v);
    onChange(multi ? vals : vals[0] ?? null);
  });
}
export function switchHTML(key, on, label) {
  return `<button type="button" class="switch" role="switch" aria-checked="${!!on}" data-switch="${key}" aria-label="${esc(label)}"><span></span></button>`;
}
export function moneyIn(root, sel) {
  const el = root.querySelector(sel); const st = { v: parseMoney(el?.value || '') };
  if (el) bindMoneyInput(el, (n) => { st.v = n; });
  return () => st.v;
}
export function download(name, content, type = 'text/plain') {
  const blob = new Blob([content], { type });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
export const yearsOld = (y, now = new Date()) => (y ? now.getFullYear() - Number(y) : null);
