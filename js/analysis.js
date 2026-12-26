// Phân tích chi tiêu & gợi ý — THUẦN LOGIC, không đụng DOM/localStorage, chạy được bằng node.
//
// Mọi hàm nhận "nguồn dữ liệu" `store` ở một trong hai dạng:
//   1) Đối tượng store thật (js/store.js, bản 1 hoặc bản 2) — có transactions(), settings(), … Hàm nào của store v2
//      chưa có thì tự dự phòng tại chỗ (feature-detect), nên chạy được với cả store bản 1.
//   2) Dữ liệu thuần (dùng trong tests): { transactions, settings, formula, categories, members, accounts, recurrings,
//      debts, assets, goals, budgets, profile, snapshots } — mọi trường ngoài transactions đều tùy chọn.
//
// Quy ước:
//   • Số tiền CHI TIÊU luôn lấy qua effectiveAmount(tx) = split ? split.mine : amount (PRODUCT_V2 §3.9).
//   • Giao dịch 'chuyen' (chuyển ví) và 'dieu-chinh' (khớp số dư) KHÔNG tính vào thu hay chi.
//   • "Chi tiêu thực" (consume) = chi TRỪ để dành. Để dành ('de-danh' hoặc dữ liệu cũ chi + tiet-kiem) KHÔNG phải chi (H1).
//   • Thu nhập = thu TRỪ tiền người khác trả lại khi chia tiền (settlesTxId, NT-07).
//   • Khoản đóng theo kỳ/quý/năm chia đều theo tháng (spreadMonths, H2) cho hũ, chi linh hoạt, TB/ngày, chuẩn, gợi ý cắt.
//     Tiền mặt thật (Đã chi ở hero) không chia.
//   • Insight nào thiếu dữ liệu thì không trả về. Không bịa số.
import { moneyShort, monthLabel } from './format.js';
import * as G from './goals.js';
import * as PRESETS from './data/presets.js';
import * as SCH from './schedule.js';

// ---------------------------------------------------------------- Ngày tháng (chuỗi 'YYYY-MM-DD', giờ địa phương)
const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// chấp nhận cả 'YYYY-MM' (hạn mục tiêu lưu theo tháng) → ngày 1 của tháng
export const toDate = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
const dayDiff = (a, b) => Math.round((toDate(b) - toDate(a)) / 86400000); // số ngày từ a tới b
const dm = (s) => `${Number(s.slice(8, 10))}/${Number(s.slice(5, 7))}`;
const my = (s) => `${Number(s.slice(5, 7))}/${s.slice(0, 4)}`;
const addMonthsStr = (now, n) => { const d = new Date(now.getFullYear(), now.getMonth() + Math.ceil(n), 1); return `${d.getMonth() + 1}/${d.getFullYear()}`; };
const dec1 = (x) => String(Math.round(x * 10) / 10).replace('.', ',');

export const PERIODS = ['day', 'week', 'month', '3m', '6m', '9m', '12m'];
const MONTHS = { '3m': 3, '6m': 6, '9m': 9, '12m': 12 };

/** Dịch mốc thời gian theo kỳ: step=-1 → kỳ trước, +1 → kỳ sau. */
export function shiftAnchor(kind, now, step) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (kind === 'day') return addDays(d, step);
  if (kind === 'week') return addDays(d, 7 * step);
  const n = kind === 'month' ? 1 : MONTHS[kind] || 1;
  return new Date(d.getFullYear(), d.getMonth() + n * step, 1);
}

/**
 * Khoảng thời gian của kỳ chứa `now`.
 * day: hôm đó · week: Thứ 2 → Chủ nhật · month: tháng dương lịch · Nm: N tháng gần nhất tính cả tháng của `now`.
 * → { kind, from, to, label, prevFrom, prevTo, months? }
 */
export function periodRange(kind = 'month', now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const y = d.getFullYear(), m = d.getMonth();
  const dmy = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
  if (kind === 'day') {
    const s = ymd(d), p = ymd(addDays(d, -1));
    return { kind, from: s, to: s, label: `Ngày ${dmy(s)}/${y}`, prevFrom: p, prevTo: p, prevLabel: 'hôm trước' };
  }
  if (kind === 'week') {
    const mon = addDays(d, -((d.getDay() + 6) % 7));
    const from = ymd(mon), to = ymd(addDays(mon, 6));
    return { kind, from, to, label: `Tuần ${dmy(from)} – ${dmy(to)}`, prevFrom: ymd(addDays(mon, -7)), prevTo: ymd(addDays(mon, -1)), prevLabel: 'tuần trước' };
  }
  if (kind === 'month') {
    const from = ymd(new Date(y, m, 1)), to = ymd(new Date(y, m + 1, 0));
    return { kind, from, to, label: monthLabel(from.slice(0, 7)), prevFrom: ymd(new Date(y, m - 1, 1)), prevTo: ymd(new Date(y, m, 0)), prevLabel: 'tháng trước', months: 1 };
  }
  const n = MONTHS[kind];
  if (!n) throw new Error('Kỳ không hợp lệ: ' + kind);
  const from = ymd(new Date(y, m - n + 1, 1)), to = ymd(new Date(y, m + 1, 0));
  return {
    kind, from, to, months: n, label: `${n} tháng · ${my(from)} – ${my(to)}`,
    prevFrom: ymd(new Date(y, m - 2 * n + 1, 1)), prevTo: ymd(new Date(y, m - n + 1, 0)), prevLabel: `${n} tháng trước đó`,
  };
}

// ---------------------------------------------------------------- Hằng số
const ESSENTIAL = ['an-uong', 'di-cho', 'nha-cua', 'hoa-don', 'di-lai', 'con-cai', 'bao-hiem', 'suc-khoe', 'tra-no', 'tho-cung', 'phung-duong'];
const SAVING = 'tiet-kiem';
const HOUSING = ['nha-cua', 'hoa-don'];
const FIXED = ['nha-cua', 'hoa-don', 'bao-hiem', 'tra-no', 'tiet-kiem']; // không ngoại suy theo ngày (bản 1)
const FIXED_CATS = ['nha-cua', 'hoa-don', 'bao-hiem', 'tra-no'];        // PRODUCT_V2 §6.4
const WD = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
export const NECESSITY_IDS = ['thiet-yeu', 'nen-co', 'mong-muon', 'boc-dong'];
export const NECESSITY_LABEL = { 'thiet-yeu': 'Thiết yếu', 'nen-co': 'Nên có', 'mong-muon': 'Mong muốn', 'boc-dong': 'Bốc đồng', unknown: 'Chưa rõ' };
export const MOOD_LABEL = { vui: 'vui', 'binh-thuong': 'bình thường', met: 'mệt', buon: 'buồn', 'tu-thuong': 'tự thưởng', 'khuyen-mai': 'có khuyến mãi' };
const SUB_HINTS = (PRESETS.SUBSCRIPTION_HINTS || ['netflix', 'spotify', 'youtube premium', 'google one', 'icloud', 'apple music', 'chatgpt', 'claude', 'fpt play', 'vieon', 'k+']).map((h) => String(h).toLowerCase());
const RISK_RETURN = G.RISK_RETURN || { 'than-trong': 5, 'can-bang': 7, 'mao-hiem': 9 };

// ---------------------------------------------------------------- Hợp đồng H1/H2 (helper của presets.js, có dự phòng tại chỗ)
// Gói A sở hữu các helper này trong js/data/presets.js. Khi chưa có (hoặc chạy với presets cũ) thì dùng bản cài đặt
// đúng ngữ nghĩa hợp đồng ở dưới. Cả hai dạng để dành (type 'de-danh' và dữ liệu cũ chi + tiet-kiem) đều là để dành.
const isFnP = (k) => typeof PRESETS[k] === 'function';
/** Để dành: loại mới, hoặc dữ liệu cũ chi + tiet-kiem. Không phải chi, không phải thu. */
export const isSaving = isFnP('isSaving') ? PRESETS.isSaving
  : (t) => !!t && (t.type === 'de-danh' || (t.type === 'chi' && t.categoryId === SAVING));
/** Thu nhập thật: bỏ tiền người khác trả lại khi chia tiền (settlesTxId). */
export const isRealIncome = isFnP('isRealIncome') ? PRESETS.isRealIncome : (t) => !!t && t.type === 'thu' && !t.settlesTxId;
/** Chi tiêu thật (tiêu xài). */
export const isConsume = isFnP('isConsume') ? PRESETS.isConsume : (t) => !!t && t.type === 'chi' && t.categoryId !== SAVING;
/** Số tháng chia đều của một giao dịch (H2). */
export const spreadMonthsOf = isFnP('spreadMonthsOf') ? PRESETS.spreadMonthsOf : function spreadMonthsOf(t, recurrings = []) {
  const n = Number(t?.spreadMonths);
  if (Number.isInteger(n) && n >= 2 && n <= 24) return n;
  const r = t?.recurringId ? (recurrings || []).find((x) => x.id === t.recurringId) : null;
  if (!r) return 1;
  const iv = Math.max(1, Number(r.interval) || 1);
  const m = r.freq === 'year' ? 12 * iv : r.freq === 'quarter' ? 3 * iv : r.freq === 'month' ? iv : 1;
  return Math.min(24, Math.max(1, m));
};
/** Phần của giao dịch tính vào tháng ym ('YYYY-MM'). */
export const monthShare = isFnP('monthShare') ? PRESETS.monthShare : function monthShare(t, ym, { recurrings = [], eff = (x) => Number(x.amount) || 0 } = {}) {
  if (!t?.date) return 0;
  const n = spreadMonthsOf(t, recurrings);
  const [y0, m0] = t.date.slice(0, 7).split('-').map(Number);
  const [y1, m1] = ym.split('-').map(Number);
  const k = (y1 * 12 + m1) - (y0 * 12 + m0);
  return k >= 0 && k < n ? eff(t) / n : 0;
};
/** Nhãn "người khác" (NT-13). */
export const OTHER_PERSON = 'Người khác';
const validDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s);

/**
 * Phần của giao dịch rơi vào khoảng [from, to] khi chia đều (H2). Khoảng gồm trọn tháng thì bằng monthShare;
 * khoảng ngắn hơn tháng (ngày, tuần) thì lấy theo tỉ lệ số ngày. Khoản không chia (n = 1) thì là tiền mặt theo ngày ghi.
 */
export function spreadIn(t, from, to, { recurrings = [], eff = effectiveAmount } = {}) {
  if (!validDate(t?.date)) return 0;
  const n = spreadMonthsOf(t, recurrings);
  if (n <= 1) return t.date >= from && t.date <= to ? eff(t) : 0;
  const per = eff(t) / n;
  const y0 = Number(t.date.slice(0, 4)), m0 = Number(t.date.slice(5, 7)) - 1;
  let total = 0;
  for (let k = 0; k < n; k++) {
    const y = y0 + Math.floor((m0 + k) / 12), m = (m0 + k) % 12;
    const ms = `${y}-${pad(m + 1)}-01`, dim = daysInMonth(y, m), me = `${y}-${pad(m + 1)}-${pad(dim)}`;
    const lo = from > ms ? from : ms, hi = to < me ? to : me;
    if (lo > hi) continue;
    total += per * ((dayDiff(lo, hi) + 1) / dim);
  }
  return total;
}

// ---------------------------------------------------------------- Nguồn dữ liệu
const isFn = (f) => typeof f === 'function';
const arr = (v) => (Array.isArray(v) ? v : []);
/** Số tiền chi tiêu hiệu lực (bản dự phòng; trùng định nghĩa store.effectiveAmount). */
export const effectiveAmount = (t) => (t && t.split && Number.isFinite(Number(t.split.mine)) ? Number(t.split.mine) : Number(t?.amount) || 0);
const call = (src, name, ...args) => { try { return isFn(src[name]) ? src[name](...args) : undefined; } catch (e) { return undefined; } };

/**
 * Chuẩn hóa nguồn dữ liệu → D. Gọi một lần rồi truyền D cho các hàm khác (D đi vào lại toData thì trả nguyên).
 * D.transactions gồm cả 'chuyen'/'dieu-chinh' (để tính số dư); các phân tích chi/thu tự lọc.
 */
const DCACHE = new WeakMap(); // store thật → { key, D } (cache theo state.rev, PRODUCT_V2 §9 hiệu năng)
export function toData(src) {
  if (src && src.__D) return src;
  if (src && isFn(src.transactions) && isFn(src.rev)) {
    const key = src.rev() + ':' + (isFn(src.isDemo) && src.isDemo() ? 'd' : 'r');
    const c = DCACHE.get(src);
    if (c && c.key === key) return c.D;
    const D = buildData(src);
    DCACHE.set(src, { key, D });
    return D;
  }
  return buildData(src);
}
function buildData(src) {
  const D = { __D: true, transactions: [], settings: {}, formula: null, categories: [], members: [], accounts: [], recurrings: [],
    debts: [], assets: [], goals: [], budgets: [], profile: {}, snapshots: {}, api: {} };
  if (!src) { D.eff = effectiveAmount; return D; }
  if (isFn(src.transactions)) {
    D.transactions = arr(call(src, 'transactions', { includeTransfers: true }));
    D.settings = call(src, 'settings') || {};
    D.formula = call(src, 'activeFormula') || null;
    D.categories = arr(call(src, 'categories'));
    D.members = arr(call(src, 'members', { includeArchived: true }));
    D.accounts = arr(call(src, 'accounts', { includeArchived: false }));
    D.recurrings = arr(call(src, 'recurrings'));
    D.debts = arr(call(src, 'debts'));
    D.assets = arr(call(src, 'assets'));
    D.goals = arr(call(src, 'goals'));
    D.budgets = arr(call(src, 'budgets'));
    D.profile = call(src, 'profile') || {};
    D.snapshots = call(src, 'snapshots') || (src.state && src.state.snapshots) || {};
    for (const k of ['balance', 'goalSaved', 'netWorth', 'monthlyIncome', 'incomeBase', 'budgetStatus', 'noteKey', 'memberAge']) if (isFn(src[k])) D.api[k] = src[k].bind(src);
    D.eff = isFn(src.effectiveAmount) ? (t) => { const v = Number(src.effectiveAmount(t)); return Number.isFinite(v) ? v : effectiveAmount(t); } : effectiveAmount;
  } else {
    for (const k of ['transactions', 'categories', 'members', 'accounts', 'recurrings', 'debts', 'assets', 'goals', 'budgets']) D[k] = arr(src[k]);
    D.settings = src.settings || {}; D.formula = src.formula || null; D.profile = src.profile || {}; D.snapshots = src.snapshots || {};
    D.eff = effectiveAmount;
  }
  // dữ liệu hỏng (null, thiếu ngày, số tiền không phải số) không được làm vỡ phân tích (NT-08)
  D.transactions = D.transactions.filter((t) => t && typeof t === 'object' && validDate(t.date) && Number.isFinite(Number(t.amount)));
  D.members = D.members.filter(Boolean);
  D.goals = D.goals.filter(Boolean);
  D.accounts = D.accounts.filter(Boolean);
  D.recurrings = D.recurrings.filter(Boolean);
  return D;
}

/** Giao dịch tính vào thu/chi/để dành (bỏ chuyển ví, điều chỉnh). */
const isFlow = (t) => t && (t.type === 'chi' || t.type === 'thu' || t.type === 'de-danh') && validDate(t.date);
const isSpend = (t) => isConsume(t);
const flows = (D) => D._flows || (D._flows = D.transactions.filter(isFlow));

/** Hũ "để dành/quỹ" (H3): có goalIds khác rỗng, hoặc chứa 'tiet-kiem' mà không chứa hạng mục chi tiêu nào khác. */
export const isSavingBucket = (b) => !!b && (arr(b.goalIds).length > 0 || (arr(b.categoryIds).includes(SAVING) && arr(b.categoryIds).every((c) => c === SAVING)));
/** Hũ của giao dịch theo H1.5 (viết lại đúng mô tả, không import store). */
export function bucketOfTx(t, buckets = []) {
  if (!t) return null;
  if (isSaving(t)) {
    if (t.goalId) { const g = buckets.find((b) => arr(b.goalIds).includes(t.goalId)); if (g) return g; }
    return buckets.find((b) => arr(b.categoryIds).includes(SAVING)) || null;
  }
  return buckets.find((b) => arr(b.categoryIds).includes(t.categoryId)) || null;
}

function helpers(D) {
  const catMap = new Map(D.categories.map((c) => [c.id, c]));
  const buckets = D.formula?.buckets || [];
  const income = monthlyIncomeOf(D);
  return {
    cat: (id) => catMap.get(id) || { id, name: id === 'khac-thu' ? 'Thu khác' : 'Chi khác', icon: '📦' },
    bucketOf: (cid) => buckets.find((b) => (b.categoryIds || []).includes(cid)) || null,
    bucketOfTx: (t) => bucketOfTx(t, buckets),
    limitOf: (b) => (!b ? 0 : b.mode === 'amount' ? Number(b.value) || 0 : Math.round(income * (Number(b.value) || 0) / 100)),
    buckets, income,
  };
}
function monthlyIncomeOf(D) {
  // V2 §2.5: hũ theo %, chuẩn, gợi ý tính trên THU NHẬP NỀN
  if (D.api.incomeBase) { const v = Number(D.api.incomeBase()); if (v > 0) return v; }
  if (D.api.monthlyIncome) { const v = Number(D.api.monthlyIncome()); if (v > 0) return v; }
  if (isFn(PRESETS.incomeBaseOf) && arr(D.profile.incomes).length) { const v = PRESETS.incomeBaseOf(arr(D.profile.incomes).map((i) => i && { ...i, type: 'thu' })); if (v > 0) return v; }
  // tính đều theo lịch (§4.2): thưởng theo năm chia 12, không cộng thẳng như hằng tháng (sửa G3)
  const inc = arr(D.profile.incomes).reduce((s, i) => s + (i ? SCH.perMonth({ ...i, type: 'thu' }) : 0), 0);
  return Math.round(inc) || Number(D.settings.monthlyIncome) || 0;
}
const activeMembers = (D) => D.members.filter((m) => !m.archived);

/** Kỳ trước có được ghi chép đầy đủ không (khoản đầu tiên không muộn hơn đầu kỳ trước quá 3 ngày). */
export function covers(txs, from) {
  let first = null;
  for (const t of txs || []) if (t && validDate(t.date) && (!first || t.date < first)) first = t.date;
  return !!first && dayDiff(first, from) >= -3;
}

/**
 * Khoảng kỳ trước để so sánh (NT-32). Kỳ đang chạy (today nằm trong kỳ, chưa tới ngày cuối) thì chỉ lấy cùng số ngày
 * của kỳ trước: "tới ngày 26". → { from, to, partial, label, untilDay }
 */
export function prevCompareRange(R, today) {
  const partial = !!today && today >= R.from && today < R.to && R.kind !== 'day';
  if (!partial) return { from: R.prevFrom, to: R.prevTo, partial: false, label: R.prevLabel, untilDay: null };
  const n = dayDiff(R.from, today); // số ngày đã qua − 1
  const end = ymd(addDays(toDate(R.prevFrom), n));
  const to = end < R.prevTo ? end : R.prevTo;
  const untilDay = Number(today.slice(8, 10));
  const label = R.kind === 'month' ? `cùng kỳ ${R.prevLabel} (tới ngày ${untilDay})` : `cùng kỳ ${R.prevLabel}`;
  return { from: R.prevFrom, to, partial: true, label, untilDay };
}
const inRange = (txs, from, to) => txs.filter((t) => t.date >= from && t.date <= to);
const sum = (a, f = (x) => x) => a.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);
const P = (x) => `${Math.round(x * 100)}%`;
const round10k = (v) => Math.round(v / 10000) * 10000;
const round100k = (v) => Math.max(100000, Math.round(v / 100000) * 100000);
const spendIn = (D, from, to) => inRange(flows(D), from, to).filter(isSpend);
/** Chi tiêu đã chia đều rơi vào [from, to] (H2): [{ t, v, n }] — gồm cả phần của khoản kỳ trước. */
function spendSpreadIn(D, from, to) {
  const out = [];
  for (const t of flows(D)) {
    if (!isSpend(t) || t.date > to) continue;
    const n = spreadMonthsOf(t, D.recurrings);
    if (n <= 1 && t.date < from) continue;
    const v = spreadIn(t, from, to, { recurrings: D.recurrings, eff: D.eff });
    if (v > 0) out.push({ t, v, n });
  }
  return out;
}
const firstDate = (D) => { let f = null; for (const t of flows(D)) if (!f || t.date < f) f = t.date; return f; };
/** Thu nhập kỳ: thực tế (bỏ tiền chia được trả lại), nếu = 0 thì thu nhập tháng khai báo × số tháng. */
function incomeOf(D, from, to) {
  const actual = sum(inRange(flows(D), from, to).filter(isRealIncome), (t) => t.amount);
  if (actual > 0) return { income: actual, estimated: false };
  const months = Math.max(1, Math.round((dayDiff(from, to) + 1) / 30.4));
  const m = monthlyIncomeOf(D);
  return { income: m * months, estimated: m > 0 };
}
const isFixedTx = (t) => (t.fixed === true || t.fixed === false ? t.fixed : (!!t.recurringId || FIXED_CATS.includes(t.categoryId)));
/**
 * Ghi chú phần để dành cạnh tỉ lệ giữ lại (NT-31): "(kể cả 8tr đã để dành)" khi để dành nằm trong phần giữ lại;
 * để dành nhiều hơn phần giữ lại (lấy cả tiền sẵn có) thì nói rõ, không ghi "kể cả".
 */
export function keptNote(kept, saved) {
  if (!(saved > 0)) return '';
  return saved <= kept + 1 ? ` (kể cả ${moneyShort(saved)} đã để dành)` : ` (đã để dành ${moneyShort(saved)}, gồm cả tiền sẵn có)`;
}
/** Khoản thiết yếu: đã gắn thiết yếu, hoặc cố định, hoặc chưa gắn mà thuộc hạng mục thiết yếu. */
const isEssentialTx = (t) => t.necessity === 'thiet-yeu' || isFixedTx(t) || (!NECESSITY_IDS.includes(t.necessity) && ESSENTIAL.includes(t.categoryId));

// ---------------------------------------------------------------- Tổng hợp
/**
 * summarize(txs, {from,to}, {today?, eff?, recurrings?}) → {
 *   income (thu nhập thật, bỏ settlesTxId), refunds (tiền chia được trả lại), expense (= consume, tiền mặt thật đã tiêu),
 *   consume, saved (để dành, H1), net (thu − tiêu − để dành), kept (thu − tiêu), savingRate (0..1|null, theo chi đã chia đều),
 *   consumeSpread (chi tiêu đã chia đều H2), spread: [{ tx, months, perMonth }] (khoản chia đều ghi trong kỳ),
 *   count, byCategory: [{id, amount, count, share}] (chi tiêu, giảm dần), incomeByCategory, savedByGoal: [{goalId, amount}],
 *   byDay: [{date, expense, income, saved}], byMonth: [{ym, expense, income, saved}],
 *   avgPerDay (chi đã chia đều / số ngày đã qua), days, elapsedDays, topExpenses: Transaction[5]
 * }  Chi dùng effectiveAmount; bỏ chuyển ví và điều chỉnh. Để dành KHÔNG BAO GIỜ vào expense/consume.
 */
export function summarize(txs, { from, to }, { today, eff = effectiveAmount, recurrings = [] } = {}) {
  const src = (txs || []).filter(isFlow);
  const list = inRange(src, from, to);
  const exp = list.filter(isConsume);
  const inc = list.filter(isRealIncome);
  const refundsL = list.filter((t) => t.type === 'thu' && !isRealIncome(t));
  const sav = list.filter(isSaving);
  const val = (t) => (t.type === 'thu' ? Number(t.amount) || 0 : eff(t));
  const income = sum(inc, val), consume = sum(exp, val), saved = sum(sav, val), refunds = sum(refundsL, val);
  const expense = consume;

  // chia đều (H2): khoản kỳ/năm ghi trước `from` vẫn góp phần vào kỳ này
  let consumeSpread = 0, spreadPart = 0; const spread = [];
  for (const t of src) {
    if (!isConsume(t) || t.date > to) continue;
    const n = spreadMonthsOf(t, recurrings);
    if (n <= 1) { if (t.date >= from) consumeSpread += val(t); continue; }
    const v = spreadIn(t, from, to, { recurrings, eff });
    consumeSpread += v; spreadPart += v;
    if (t.date >= from) spread.push({ tx: t, months: n, perMonth: Math.round(val(t) / n) });
  }
  consumeSpread = Math.round(consumeSpread);

  const group = (a, total) => {
    const m = new Map();
    for (const t of a) { const g = m.get(t.categoryId) || { id: t.categoryId, amount: 0, count: 0 }; g.amount += val(t); g.count++; m.set(t.categoryId, g); }
    return [...m.values()].filter((g) => g.amount > 0).map((g) => ({ ...g, share: total ? g.amount / total : 0 })).sort((a, b) => b.amount - a.amount);
  };
  const gm = new Map();
  for (const t of sav) gm.set(t.goalId || null, (gm.get(t.goalId || null) || 0) + val(t));

  const days = dayDiff(from, to) + 1;
  const byDayMap = new Map();
  for (let i = 0; i < days; i++) { const k = ymd(addDays(toDate(from), i)); byDayMap.set(k, { date: k, expense: 0, income: 0, saved: 0 }); }
  const byMonthMap = new Map();
  for (const r of byDayMap.values()) { const k = r.date.slice(0, 7); if (!byMonthMap.has(k)) byMonthMap.set(k, { ym: k, expense: 0, income: 0, saved: 0 }); }
  for (const t of list) {
    const key = isConsume(t) ? 'expense' : isRealIncome(t) ? 'income' : isSaving(t) ? 'saved' : null;
    if (!key) continue;
    const r = byDayMap.get(t.date), mo = byMonthMap.get(t.date.slice(0, 7));
    if (r) r[key] += val(t);
    if (mo) mo[key] += val(t);
  }
  const todayStr = today || ymd(new Date());
  const elapsedDays = todayStr < from ? 0 : todayStr > to ? days : dayDiff(from, todayStr) + 1;

  return {
    from, to, income, refunds, expense, consume, saved, consumeSpread, spread,
    net: income - consume - saved, kept: income - consume, count: list.length,
    savingRate: income > 0 ? (income - consumeSpread) / income : null,
    byCategory: group(exp, consume), incomeByCategory: group(inc, income),
    savedByGoal: [...gm.entries()].map(([goalId, amount]) => ({ goalId, amount })).sort((a, b) => b.amount - a.amount),
    byDay: [...byDayMap.values()], byMonth: [...byMonthMap.values()],
    days, elapsedDays, avgPerDay: elapsedDays ? Math.round((consumeSpread - spreadPart + spreadPart * Math.min(1, elapsedDays / days)) / elapsedDays) : 0,
    topExpenses: [...exp].sort((a, b) => val(b) - val(a)).slice(0, 5),
  };
}

/** compare(cur, prev) — hai kết quả summarize → thay đổi tổng & theo hạng mục (giảm dần theo số tiền tăng). */
export function compare(cur, prev) {
  const ch = (a, b) => ({ cur: a, prev: b, diff: a - b, pct: b ? Math.round(((a - b) / b) * 100) : null });
  const ids = new Set([...cur.byCategory.map((c) => c.id), ...prev.byCategory.map((c) => c.id)]);
  const get = (s, id) => s.byCategory.find((c) => c.id === id)?.amount || 0;
  return {
    expense: ch(cur.expense, prev.expense), income: ch(cur.income, prev.income), consume: ch(cur.consume, prev.consume),
    byCategory: [...ids].map((id) => ({ id, ...ch(get(cur, id), get(prev, id)) })).sort((a, b) => b.diff - a.diff),
  };
}

/**
 * Chi theo hũ của công thức trong một khoảng → [{bucket, spent, limit, ratio, saving}] (limit theo tháng × số tháng).
 * H1.5: để dành có goalId vào hũ chứa goalId đó, nếu không vào hũ chứa 'tiet-kiem'. H2: dùng số đã chia đều.
 */
export function bucketUsage(src, { from, to }, months = 1) {
  const D = toData(src), H = helpers(D);
  // Cơ sở hạn mức theo H3: max(thu nhập khai báo, thu nhập thật đã ghi trong kỳ / số tháng)
  const actualM = sum(inRange(flows(D), from, to).filter(isRealIncome), (t) => t.amount) / Math.max(1, months);
  const base = Math.max(H.income, actualM);
  const limitOf = (b) => (!b ? 0 : b.mode === 'amount' ? Number(b.value) || 0 : Math.round(base * (Number(b.value) || 0) / 100));
  const spent = new Map(H.buckets.map((b) => [b, 0]));
  for (const t of flows(D)) {
    if (t.date > to || t.type === 'thu') continue;
    const b = H.bucketOfTx(t); if (!b) continue;
    const v = isSaving(t) ? (t.date >= from ? D.eff(t) : 0) : spreadIn(t, from, to, { recurrings: D.recurrings, eff: D.eff });
    if (v) spent.set(b, spent.get(b) + v);
  }
  return H.buckets.map((b) => {
    const s = Math.round(spent.get(b) || 0);
    const limit = limitOf(b) * months;
    return { bucket: b, spent: s, limit, ratio: limit ? s / limit : null, saving: isSavingBucket(b) };
  });
}

// ---------------------------------------------------------------- Chi theo chiều mới (PRODUCT_V2 §8.4)
const WHO_SPECIAL = {
  'ca-nha': { id: 'ca-nha', name: 'Cả nhà', icon: '🏠' },
  khac: { id: 'khac', name: OTHER_PERSON, icon: '🤝' },
  unknown: { id: 'unknown', name: 'Chưa rõ', icon: '❔' },
};
function rangeArgs(D, from, to, now) {
  if (from && to) return { from, to };
  return periodRange('month', now || new Date());
}

/** Chi tiêu (bỏ tiết kiệm) theo người được chi. Tổng các dòng = tổng chi tiêu (AC24). */
export function byMember({ store, from, to, now } = {}) {
  const D = toData(store); const R = rangeArgs(D, from, to, now);
  const exp = spendIn(D, R.from, R.to);
  const total = sum(exp, D.eff);
  const mMap = new Map(D.members.map((m) => [m.id, m]));
  const g = new Map();
  for (const t of exp) {
    let id = t.forWho || 'unknown';
    if (!WHO_SPECIAL[id] && !mMap.has(id)) id = id === 'me' ? 'me' : 'unknown';
    const e = g.get(id) || { id, amount: 0, count: 0, cats: new Map() };
    const v = D.eff(t); e.amount += v; e.count++; e.cats.set(t.categoryId, (e.cats.get(t.categoryId) || 0) + v);
    g.set(id, e);
  }
  return [...g.values()].filter((e) => e.amount > 0).map((e) => {
    const m = mMap.get(e.id) || WHO_SPECIAL[e.id] || (e.id === 'me' ? { id: 'me', name: 'Mình', icon: '🙂' } : WHO_SPECIAL.unknown);
    const topCategoryId = [...e.cats.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
    return { id: e.id, name: m.name, icon: m.icon || '🙂', color: m.color || null, amount: e.amount, count: e.count, pct: total ? e.amount / total : 0, topCategoryId };
  }).sort((a, b) => b.amount - a.amount);
}

/** Chi tiêu theo mức cần thiết. coverage = tỉ lệ khoản chi (theo số khoản) đã có necessity. */
export function byNecessity({ store, from, to, now } = {}) {
  const D = toData(store); const R = rangeArgs(D, from, to, now);
  const exp = spendIn(D, R.from, R.to);
  const out = { 'thiet-yeu': 0, 'nen-co': 0, 'mong-muon': 0, 'boc-dong': 0, unknown: 0, coverage: 0, count: exp.length, labelled: 0 };
  for (const t of exp) { const k = NECESSITY_IDS.includes(t.necessity) ? t.necessity : 'unknown'; out[k] += D.eff(t); if (k !== 'unknown') out.labelled++; }
  out.coverage = exp.length ? out.labelled / exp.length : 0;
  return out;
}

/** Cố định và linh hoạt. fixed=null (dữ liệu cũ) thì suy theo recurringId/FIXED_CATS như inferDefaults. */
export function fixedFlex({ store, from, to, now } = {}) {
  const D = toData(store); const R = rangeArgs(D, from, to, now);
  // H2: số đã chia đều (khoản kỳ/năm chỉ tính phần của kỳ này và luôn là cố định)
  const exp = spendSpreadIn(D, R.from, R.to);
  const fixedX = exp.filter((x) => isFixedTx(x.t) || x.n > 1);
  const fixed = Math.round(sum(fixedX, (x) => x.v)), flexible = Math.round(sum(exp, (x) => x.v)) - fixed;
  const { income } = incomeOf(D, R.from, R.to);
  // khoản cố định lớn nhất (gom theo định kỳ hoặc ghi chú)
  const g = new Map();
  for (const { t, v } of fixedX) {
    const rec = t.recurringId && D.recurrings.find((r) => r.id === t.recurringId);
    const key = rec ? 'r:' + rec.id : 'n:' + (normNote(t.note) || t.categoryId);
    const e = g.get(key) || { label: rec ? rec.name : (t.note || helpers(D).cat(t.categoryId).name), amount: 0 };
    e.amount += v; g.set(key, e);
  }
  for (const e of g.values()) e.amount = Math.round(e.amount);
  const top = [...g.values()].sort((a, b) => b.amount - a.amount)[0] || null;
  return { fixed, flexible, income, fixedPctIncome: income > 0 ? fixed / income : null, topFixed: top };
}

/**
 * "Chi khác" và khoản chưa có hạng mục trong kỳ (NT-31). → { count, amount, share (so với chi tiêu), ids }
 * Dùng cho thẻ "Gắn lại N khoản" ở Báo cáo khi share > 15%.
 */
export const OTHER_CATS = ['khac-chi'];
export function otherShare({ store, from, to, now } = {}) {
  const D = toData(store); const R = rangeArgs(D, from, to, now);
  const exp = spendIn(D, R.from, R.to);
  const cats = new Set(D.categories.map((c) => c.id));
  const isOther = (t) => !t.categoryId || OTHER_CATS.includes(t.categoryId) || (cats.size > 0 && !cats.has(t.categoryId));
  const o = exp.filter(isOther);
  const total = sum(exp, D.eff), amount = sum(o, D.eff);
  return { count: o.length, amount, share: total ? amount / total : 0, ids: o.map((t) => t.id) };
}

/** Nơi chi nhiều nhất (chỉ các khoản có place). */
export function byPlace({ store, from, to, now, limit = 5 } = {}) {
  const D = toData(store); const R = rangeArgs(D, from, to, now);
  const g = new Map();
  for (const t of spendIn(D, R.from, R.to)) {
    if (!t.place) continue;
    const k = String(t.place).trim(); const e = g.get(k.toLowerCase()) || { place: k, amount: 0, count: 0 };
    e.amount += D.eff(t); e.count++; g.set(k.toLowerCase(), e);
  }
  return [...g.values()].sort((a, b) => b.amount - a.amount).slice(0, limit);
}

/** Độ chi tiết dữ liệu: tỉ lệ khoản chi có necessity / forWho / place. overall = TB của necessity và forWho (khi có ≥ 2 thành viên). */
export function coverage({ store, from, to, now } = {}) {
  const D = toData(store); const R = rangeArgs(D, from, to, now);
  const exp = spendIn(D, R.from, R.to);
  const n = exp.length;
  const c = (f) => (n ? exp.filter(f).length / n : 0);
  const necessity = c((t) => NECESSITY_IDS.includes(t.necessity));
  const forWho = c((t) => !!t.forWho);
  const place = c((t) => !!t.place);
  const useWho = activeMembers(D).length >= 2;
  const overall = n ? (useWho ? (necessity + forWho) / 2 : necessity) : 0;
  return { necessity, forWho, place, overall, count: n, useWho,
    missing: { necessity: exp.filter((t) => !NECESSITY_IDS.includes(t.necessity)).length, forWho: exp.filter((t) => !t.forWho).length } };
}

/** Cảm xúc khi chi: trung bình mỗi khoản theo mood, so với 'binh-thuong'. */
export function moodStats({ store, from, to, now } = {}) {
  const D = toData(store); const R = rangeArgs(D, from, to, now);
  const g = new Map();
  for (const t of spendIn(D, R.from, R.to)) {
    if (!t.mood) continue;
    const e = g.get(t.mood) || { mood: t.mood, total: 0, count: 0 }; e.total += D.eff(t); e.count++; g.set(t.mood, e);
  }
  const normal = g.get('binh-thuong');
  const normalAvg = normal && normal.count ? normal.total / normal.count : null;
  return [...g.values()].map((e) => ({ mood: e.mood, avg: Math.round(e.total / e.count), count: e.count,
    ratioVsNormal: normalAvg ? (e.total / e.count) / normalAvg : null })).sort((a, b) => b.count - a.count);
}

// ---------------------------------------------------------------- Số dư, định kỳ, dòng tiền
function balanceOf(D, acc, asOf) {
  if (D.api.balance) { const v = Number(D.api.balance(acc.id, asOf ? { asOf } : undefined)); if (Number.isFinite(v)) return v; }
  let b = Number(acc.openingBalance) || 0; const from = acc.openingDate || '0000-00-00';
  for (const t of D.transactions) {
    if (t.date < from || (asOf && t.date > asOf)) continue;
    const a = Number(t.amount) || 0, src = t.accountId || t.sourceId;
    if (t.type === 'thu' && src === acc.id) b += a;
    else if (t.type === 'chi' && src === acc.id) b -= a;
    else if (t.type === 'chuyen' || t.type === 'de-danh') { if (src === acc.id) b -= a; if (t.toAccountId === acc.id) b += a; }
    else if (t.type === 'dieu-chinh' && src === acc.id) b += a;
  }
  return b;
}
const hasBalances = (D) => D.accounts.some((a) => !a.archived && (Number(a.openingBalance) || 0) !== 0) || D.accounts.some((a) => !a.archived && balanceOf(D, a) !== 0);

/** Các hạn của khoản định kỳ trong [from, to] (chuỗi ngày). Ngày 31 → ngày cuối tháng. Gọi lại js/schedule.js (sửa G9); khoản tắt → []. */
export function duesBetween(r, from, to) {
  if (!r || r.active === false) return [];
  return SCH.dueDates(r, from, to);
}
const PERIOD_DAYS = { week: 7, month: 30, quarter: 91, year: 365 };
/** Hạn `due` của khoản định kỳ đã ghi/bỏ qua chưa (AC26: không tính 2 lần). */
function isDueHandled(D, r, due) {
  if (arr(r.skipped).includes(due)) return true;
  if (r.lastLoggedDue && r.lastLoggedDue >= due) return true;
  const win = Math.min(10, Math.floor((PERIOD_DAYS[r.freq] || 30) / 2));
  return D.transactions.some((t) => t.recurringId === r.id && Math.abs(dayDiff(due, t.date)) <= win);
}
/** Quy đổi số tiền định kỳ ra tháng. */
const perMonth = (r) => SCH.perMonth(r); // §4.1 — một công thức cho mọi tần suất

/**
 * cashflow({ store, now, days=30 }) → { start, series:[{date,balance}], low:{date,balance}, events:[{date,label,amount}], dailyFlex, ok }
 * Số dư khởi điểm = Σ ví spendable. Mỗi ngày: + thu nhập/định kỳ thu, − định kỳ chi đến hạn (chưa ghi), − chi linh hoạt TB/ngày
 * (TB 60 ngày gần nhất của khoản fixed=false). ok=false khi không đủ điều kiện kích hoạt (§5 I-5).
 */
export function cashflow({ store, now = new Date(), days = 30 } = {}) {
  const D = toData(store);
  const today = ymd(now), end = ymd(addDays(now, days));
  const spendable = D.accounts.filter((a) => !a.archived && a.spendable !== false && !['tiet-kiem', 'dau-tu'].includes(a.kind));
  const start = sum(spendable, (a) => balanceOf(D, a));
  const incomes = incomeSources(D).filter((i) => i._src === 'income');
  const recs = D.recurrings.filter((r) => r.active !== false && Number(r.amount) > 0);
  const ok = spendable.length > 0 && hasBalances(D) && (recs.length > 0 || incomes.length > 0);
  const events = [];
  for (const r of recs) {
    const from = ymd(addDays(now, -10));
    for (const due of duesBetween(r, from, end)) {
      if (isDueHandled(D, r, due)) continue;
      const date = due < today ? today : due;
      events.push({ date, due, label: r.name + (due < today ? ' (quá hạn)' : ''), amount: r.type === 'thu' ? Number(r.amount) : -Number(r.amount), recurringId: r.id, kind: r.type === 'thu' ? 'in' : 'out' });
    }
  }
  for (const inc of incomes) {
    // mọi tần suất qua schedule.dueDates; kỳ đã nhận (khớp incomeId, lastLoggedDue, hoặc ghi gần đúng số tiền ± 10 ngày) thì bỏ
    // V2 §4.2: kịch bản Thường, bỏ nguồn 'chua-chac', không có tiền về ví (cashflow:false) thì bỏ, áp hạn đã lùi (shifted)
    if (inc.cashflow === false || incCertainty(inc) === 'chua-chac') continue;
    for (const due of incDues(inc, ymd(addDays(now, 1)), end)) {
      if (incomeDueHandled(D, inc, due, today)) continue;
      const amt = incExpected(D, inc, due, 'thuong', today);
      if (!(amt > 0)) continue;
      events.push({ date: due, due, label: inc.name || 'Thu nhập', amount: amt, kind: 'in', income: true, incomeId: inc.id });
    }
  }
  events.sort((a, b) => a.date.localeCompare(b.date) || a.amount - b.amount);
  // chi linh hoạt trung bình/ngày: 60 ngày gần nhất (hoặc số ngày đã có dữ liệu, tối thiểu 14)
  const fd = firstDate(D);
  const span = fd ? Math.min(60, dayDiff(fd, today) + 1) : 0;
  let dailyFlex = 0;
  if (span >= 14) {
    const from = ymd(addDays(now, -(span - 1)));
    const flex = spendIn(D, from, today).filter((t) => !isFixedTx(t) && !t.recurringId && spreadMonthsOf(t, D.recurrings) <= 1);
    dailyFlex = Math.round(sum(flex, D.eff) / span);
  }
  const series = []; let bal = start;
  const byDate = new Map(); for (const e of events) byDate.set(e.date, (byDate.get(e.date) || 0) + e.amount);
  bal += byDate.get(today) || 0;
  series.push({ date: today, balance: Math.round(bal) });
  for (let i = 1; i <= days; i++) {
    const d = ymd(addDays(now, i));
    bal += (byDate.get(d) || 0) - dailyFlex;
    series.push({ date: d, balance: Math.round(bal) });
  }
  const low = series.reduce((a, b) => (b.balance < a.balance ? b : a), series[0]);
  return { ok, start: Math.round(start), series, low, events, dailyFlex, flexDays: span };
}

// ---------------------------------------------------------------- Dự báo dòng tiền 12 tháng (INCOME_SCHEDULE_SPEC §4.4, §4.5)
const ymAddA = (ym, k) => { const [y, m] = ym.split('-').map(Number); const i = y * 12 + (m - 1) + k; return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`; };
const monthEndA = (ym) => { const [y, m] = ym.split('-').map(Number); return `${ym}-${pad(daysInMonth(y, m - 1))}`; };
const monthNo = (ym) => Number(ym.slice(5, 7));
const isSavingRec = (r) => r.categoryId === SAVING || r.kind === 'saving';
/** Thu nhập V2 (presets thuần; dự phòng khi presets cũ chưa có): mức chắc chắn, số tiền theo kịch bản, hạn đã lùi. */
const incCertainty = (x) => (isFnP('certaintyOf') ? PRESETS.certaintyOf(x) : 'chac-chan');
const incDues = (x, a, b) => (isFn(SCH.dueDatesShifted) ? SCH.dueDatesShifted(x, a, b) : SCH.dueDates(x, a, b));
function incExpected(D, x, due, scenario, today) {
  if (x._src === 'recurring' || !isFnP('expectedAmountOf')) return scenario === 'than-trong' && (x.variable || x.amountVaries) && x.amountMin != null ? Number(x.amountMin) : Number(x.amount) || 0;
  return Math.round(PRESETS.expectedAmountOf(x, due, { scenario, incomes: arr(D.profile.incomes), transactions: D.transactions, today }));
}
const incIsBase = (x, today) => (isFnP('isBaseIncomeOf') ? PRESETS.isBaseIncomeOf(x, { today }) : SCH.isMonthly(x));
const noForecastKind = (x) => (isFnP('incomeKindOf') ? !!PRESETS.incomeKindOf(x.incomeKind)?.noForecast && PRESETS.INCOME_KINDS.some((k) => k.id === x.incomeKind) : false);
/** Nguồn thu đã chuẩn hóa từ profile.incomes (+ Recurring khoản thu của dữ liệu chưa migrate). */
function incomeSources(D) {
  const list = arr(D.profile.incomes).filter((x) => x && x.active !== false && (Number(x.amount) > 0 || x.basis === 'salary-months') && !x.recurringId && !noForecastKind(x))
    .map((x) => ({ ...x, type: 'thu', freq: x.freq || 'month', _src: 'income' }));
  for (const r of D.recurrings) if (r.type === 'thu' && r.active !== false && Number(r.amount) > 0) list.push({ ...r, _src: 'recurring' });
  return list;
}
/** Kỳ `due` của nguồn thu đã nhận/bỏ qua chưa (AC-I15: khoản thu đã khớp không cộng lại). */
function incomeDueHandled(D, x, due, today) {
  if (x._src === 'recurring') return isDueHandled(D, x, due);
  if (arr(x.skipped).includes(due)) return true;
  if (x.lastLoggedDue && x.lastLoggedDue >= due) return true;
  return flows(D).some((t) => isRealIncome(t) && ((t.incomeId === x.id && (t.incomeDue === due || !t.incomeDue && Math.abs(dayDiff(due, t.date)) <= 10))
    || (!t.incomeId && t.date <= today && Math.abs(dayDiff(due, t.date)) <= 10 && Math.abs(t.amount - x.amount) <= x.amount * 0.1)));
}
/** Thu nhập tháng tính đều của dữ liệu (dùng khi không có store.monthlyIncome). */
function incomeAvgPlain(D, today) { return incomeSources(D).filter((x) => x._src === 'income').reduce((s, x) => s + SCH.perMonth(x, { today }), 0); }
/** Chi linh hoạt mỗi tháng: avg3 → budget → jars → none (§4.4). */
function flexMonthlyOf(D, now, Favg) {
  const today = ymd(now), fd = firstDate(D);
  if (fd && dayDiff(fd, today) >= 30) {
    const vals = [];
    for (let i = 1; i <= 3; i++) {
      const r = periodRange('month', new Date(now.getFullYear(), now.getMonth() - i, 1));
      if (!(r.from >= fd || dayDiff(fd, r.from) >= -3)) continue;
      vals.push(sum(spendIn(D, r.from, r.to).filter((t) => !isFixedTx(t) && !t.recurringId && spreadMonthsOf(t, D.recurrings) <= 1), D.eff));
    }
    if (vals.length) return { flexMonthly: Math.round(sum(vals) / vals.length), flexSource: 'avg3', flexMonths: vals.length };
  }
  const total = D.budgets.find((b) => b.scope === 'total' && Number(b.amount) > 0);
  if (total) return { flexMonthly: Math.max(0, Math.round(Number(total.amount) - Favg)), flexSource: 'budget' };
  const inc = D.api.incomeBase ? Number(D.api.incomeBase()) || 0 : D.api.monthlyIncome ? Number(D.api.monthlyIncome()) || 0 : incomeAvgPlain(D, today);
  const buckets = (D.formula?.buckets || []).filter((b) => !isSavingBucket(b) && !arr(b.categoryIds).includes(SAVING));
  const jars = sum(buckets, (b) => (b.mode === 'amount' ? Number(b.value) || 0 : Math.round(inc * (Number(b.value) || 0) / 100)));
  if (jars > 0) return { flexMonthly: Math.max(0, Math.round(jars - Favg)), flexSource: 'jars' };
  return { flexMonthly: 0, flexSource: 'none' };
}
const listNames = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} và ${xs[xs.length - 1]}`);
function warningText(w, months) {
  const m = monthNo(w.ym), mo = months.find((x) => x.ym === w.ym);
  const causes = w.causes.map((c) => `${c.name} (${moneyShort(c.amount)})`);
  const many = w.causes.length > 1;
  if (!w.plan.length) {
    const first = w.causes[0];
    const later = first ? mo.events.filter((e) => e.kind === 'in' && e.due > first.due).sort((a, b) => a.due.localeCompare(b.due))[0] : null;
    const when = first ? ` đến hạn ${dm(first.due)}${later ? `, trước khi ${later.name} về (${dm(later.due)})` : ''}` : '';
    const need = w.unfunded > 0 ? w.unfunded : w.shortfall;
    return `Tháng ${m} thiếu ~${moneyShort(need)}: ${causes[0] || 'các khoản cố định'}${when}. ${w.fromBalance > 0 ? `Giữ lại ${moneyShort(need)} từ bây giờ` : 'Để dành trước'} hoặc dùng quỹ dự phòng.`;
  }
  const head = `Tháng ${m} cần ~${moneyShort(mo.fix)}: ${listNames(causes)} ${many ? 'cùng đến hạn' : 'đến hạn'}, thu nhập tháng ${m} chỉ ${moneyShort(mo.in)}.`;
  const a = monthNo(w.plan[0].ym), b = monthNo(w.plan[w.plan.length - 1].ym);
  const big = w.plan.filter((p) => p.amount > w.perMonth * 1.5).map((p) => `tháng ${monthNo(p.ym)} có thêm tiền thì để ${moneyShort(p.amount)}`);
  let tail = ` Nên để dành ~${moneyShort(w.perMonth)}/tháng ${a === b ? `trong tháng ${a}` : `từ tháng ${a} đến tháng ${b}`}${big.length ? ` (${big.join(', ')})` : ''}.`;
  if (w.unfunded > 0) tail += ` Dù để dành hết phần dư vẫn thiếu ${moneyShort(w.unfunded)}: cân nhắc lùi khoản linh hoạt, dùng quỹ dự phòng hoặc hỏi đóng chia kỳ.`;
  return head + tail;
}
/**
 * forecast12({ store, now, months = 12, scenario = 'thuong'|'than-trong', tet = false })
 * → { start, today, flexMonthly, flexSource, months: [{ ym, in, fix, flex, goal, net, balance, events, tight, short, heavy }],
 *     totals, warnings: [{ ym, shortfall, fromBalance, plan:[{ym, amount}], perMonth, unfunded, slack, close, causes, text }],
 *     missed: [{ id, name, due, amount }], bigFund: { monthly, items }, lowCons }
 * Tháng đầu (months[0]) là phần còn lại của tháng hiện tại; độ dài mảng = months.
 */
export function forecast12({ store, now = new Date(), months = 12, scenario = 'thuong', tet = false, _inner = false } = {}) {
  const D = toData(store);
  const today = ymd(now), ym0 = today.slice(0, 7);
  const cautious = scenario === 'than-trong';
  const buffer = Number(D.settings.forecastBuffer) || 0;
  const spendable = D.accounts.filter((a) => !a.archived && a.spendable !== false && !['tiet-kiem', 'dau-tu'].includes(a.kind));
  const start = Math.round(sum(spendable, (a) => balanceOf(D, a)));
  const incs = incomeSources(D);
  const recs = D.recurrings.filter((r) => r.active !== false && r.type !== 'thu' && Number(r.amount) > 0);
  const Favg = sum(recs.filter((r) => !isSavingRec(r)), (r) => SCH.perMonth(r, { today }));
  const { flexMonthly, flexSource, flexMonths } = flexMonthlyOf(D, now, Favg);
  // mục tiêu: trừ mục tiêu đã có khoản để dành định kỳ gắn goalId (tránh tính 2 lần)
  const fundedGoals = new Set(recs.filter((r) => r.goalId).map((r) => r.goalId));
  const goalList = D.goals.filter((g) => (g.status || 'active') === 'active' && Number(g.monthlyNeed) > 0 && !fundedGoals.has(g.id));
  const goalMonthly = sum(goalList, (g) => g.monthlyNeed);
  const goalIds = new Set(goalList.map((g) => g.id));
  const savedNow = sum(flows(D).filter((t) => t.date.startsWith(ym0) && t.goalId && goalIds.has(t.goalId) && isSaving(t)), (t) => t.amount)
    + sum(D.transactions.filter((t) => t.type === 'chuyen' && t.date.startsWith(ym0) && t.goalId && goalIds.has(t.goalId)), (t) => t.amount);
  const missed = [];
  for (const x of incs) {
    if (x.cashflow === false) continue;
    for (const due of incDues(x, ymd(addDays(now, -45)), ymd(addDays(now, -11)))) {
      if (!incomeDueHandled(D, x, due, today)) missed.push({ id: x.id, name: x.name, due, amount: Number(x.amount) });
    }
  }
  const out = [];
  let bal = start;
  const n = Math.max(1, Math.round(Number(months) || 12));
  for (let k = 0; k < n; k++) {
    const ym = ymAddA(ym0, k);
    const a = k === 0 ? ymd(addDays(now, -10)) : `${ym}-01`, b = monthEndA(ym);
    const events = [];
    for (const x of incs) {
      for (const due of incDues(x, a, b)) {
        if (incomeDueHandled(D, x, due, today)) continue;
        // V2 §2.3: số tiền theo kịch bản và mức chắc chắn (expectedAmount); gửi tiếp cả gốc lẫn lãi → sự kiện 'grow' (không vào ví)
        const amt = incExpected(D, x, due, scenario, today);
        const certainty = x._src === 'recurring' ? 'chac-chan' : incCertainty(x);
        const extra = x._src === 'recurring' ? false : !incIsBase(x, today);
        if (x.cashflow === false) { events.push({ date: due < today ? today : due, due, id: x.id, name: x.name, amount: incExpected(D, x, due, 'thuong', today), kind: 'grow', certainty, extra, source: 'income', assetId: x.linkedAssetId || null }); continue; }
        if (!(amt > 0) && certainty !== 'chua-chac') continue;
        events.push({ date: due < today ? today : due, due, id: x.id, name: x.name, amount: amt, kind: 'in', certainty, extra, source: x._src === 'recurring' ? 'recurring' : 'income' });
      }
    }
    // gốc sổ tiết kiệm "Rút hết" về ví (xfer): cộng số dư, không cộng thu
    for (const s of D.assets) {
      if (!s || s.closed || s.kind !== 'tien-gui-co-ky-han' || s.onMaturity !== 'rut-het') continue;
      const md = s.maturityDate;
      if (md && md >= a && md <= b && md >= ymd(addDays(now, -10))) events.push({ date: md < today ? today : md, due: md, id: s.id, name: `Gốc ${s.name || 'sổ tiết kiệm'}`, amount: Math.round(Number(s.value) || 0), kind: 'xfer', source: 'asset' });
    }
    for (const r of recs) {
      for (const due of SCH.dueDates(r, a, b)) {
        if (isDueHandled(D, r, due)) continue;
        const amt = cautious && r.amountVaries && r.amountMax != null ? Number(r.amountMax) : Number(r.amount);
        events.push({ date: due < today ? today : due, due, id: r.id, name: r.name, amount: amt, kind: 'out', periodic: !SCH.isMonthly(r), source: 'recurring' });
      }
    }
    events.sort((p, q) => p.date.localeCompare(q.date) || (p.kind === 'in' ? -1 : 1));
    const inn = sum(events.filter((e) => e.kind === 'in'), (e) => e.amount);
    const inBase = sum(events.filter((e) => e.kind === 'in' && !e.extra), (e) => e.amount);
    const xfer = sum(events.filter((e) => e.kind === 'xfer'), (e) => e.amount);
    const grow = sum(events.filter((e) => e.kind === 'grow'), (e) => e.amount);
    const fix = sum(events.filter((e) => e.kind === 'out'), (e) => e.amount);
    const [yy, mm] = ym.split('-').map(Number);
    const dimM = daysInMonth(yy, mm - 1);
    const frac = k === 0 ? (dimM - now.getDate() + 1) / dimM : 1; // tháng 0: phần còn lại của tháng
    let factor = frac;
    if (cautious) factor *= 1.1;
    if (tet) {
      const td = PRESETS.TET_DATES?.[yy];
      const lastYear = `${yy - 1}-${pad(mm)}`;
      if (td && td.startsWith(ym) && !flows(D).some((t) => t.date.startsWith(lastYear))) factor *= 1.5;
    }
    const flex = Math.round(flexMonthly * factor);
    // tháng 0: để dành mục tiêu tính theo phần còn lại của tháng (như chi linh hoạt), trừ phần đã để dành trong tháng
    const goal = Math.round(k === 0 ? Math.max(0, Math.min(goalMonthly * frac, goalMonthly - savedNow)) : goalMonthly);
    const net = Math.round(inn - fix - flex - goal);
    bal += net + xfer;
    out.push({ ym, in: Math.round(inn), inBase: Math.round(inBase), inExtra: Math.round(inn - inBase), xfer: Math.round(xfer), grow: Math.round(grow), fix: Math.round(fix), flex, goal, net, balance: Math.round(bal), events, tight: net < 0, short: bal < buffer, heavy: fix > inn });
  }
  // §4.5 cảnh báo sớm + kế hoạch để dành (rải đều có trần)
  const left = out.map((m) => (m.tight ? 0 : Math.max(0, m.net)));
  let balLeft = Math.max(0, start - buffer);
  const warnings = [];
  out.forEach((m, i) => {
    if (!m.tight) return;
    const shortfall = -m.net;
    const fromBalance = Math.min(shortfall, balLeft);
    balLeft -= fromBalance;
    let remaining = shortfall - fromBalance;
    const need0 = remaining;
    const sources = [];
    for (let k = 0; k < i; k++) if (!out[k].tight && left[k] > 0) sources.push(k);
    const take = new Map(sources.map((k) => [k, 0]));
    let active = sources.slice();
    while (remaining > 0.5 && active.length) {
      const share = remaining / active.length;
      const capped = active.filter((k) => left[k] - take.get(k) <= share);
      if (capped.length) {
        for (const k of capped) { const v = left[k] - take.get(k); take.set(k, take.get(k) + v); remaining -= v; }
        active = active.filter((k) => !capped.includes(k));
      } else { for (const k of active) take.set(k, take.get(k) + share); remaining = 0; }
    }
    for (const [k, v] of take) left[k] -= v;
    const plan = sources.filter((k) => take.get(k) > 0.5).map((k) => ({ ym: out[k].ym, amount: Math.round(take.get(k)) }));
    const slack = Math.round(sources.reduce((s, k) => s + left[k], 0));
    // nguyên nhân: khoản theo kỳ (không hằng tháng) lớn nhất trước, thiếu thì thêm khoản hằng tháng
    const causes = m.events.filter((e) => e.kind === 'out').sort((p, q) => (q.periodic ? 1 : 0) - (p.periodic ? 1 : 0) || q.amount - p.amount).slice(0, 3).map((e) => ({ id: e.id, name: e.name, amount: e.amount, due: e.due }));
    const w = { ym: m.ym, shortfall: Math.round(shortfall), fromBalance: Math.round(fromBalance), plan, perMonth: sources.length ? Math.round(need0 / sources.length) : 0,
      unfunded: Math.round(Math.max(0, remaining)), slack, close: plan.length > 0 && slack < shortfall * 0.1, causes };
    w.text = warningText(w, out);
    warnings.push(w);
  });
  const bigItems = recs.filter((r) => !isSavingRec(r) && !SCH.isMonthly(r));
  const bigFund = { monthly: Math.round(sum(bigItems, (r) => SCH.perMonth(r, { today }))), items: bigItems.map((r) => r.id) };
  const totals = ['in', 'fix', 'flex', 'goal', 'net'].reduce((o, key) => ({ ...o, [key]: sum(out, (m) => m[key]) }), {});
  let lowCons = null, cautiousRes = null;
  if (!_inner && !cautious) {
    const c = forecast12({ store: D, now, months: n, scenario: 'than-trong', tet, _inner: true });
    lowCons = { minBalance: Math.min(...c.months.map((m) => m.balance)), net: c.totals.net, tight: c.months.filter((m) => m.tight).map((m) => m.ym), warnings: c.warnings.length };
    cautiousRes = c;
  }
  // V2 §4.2: "Tháng cần lưu ý" luôn theo Thận trọng (kể cả khi thưởng không về)
  const cs = cautiousRes || { months: out, warnings };
  const cautiousOut = _inner ? null : { months: cs.months.map((m) => ({ ym: m.ym, in: m.in, net: m.net, balance: m.balance, tight: m.tight })), warnings: cs.warnings };
  return { start, today, scenario, flexMonthly, flexSource, flexMonths: flexMonths || 0, favg: Math.round(Favg), buffer, months: out, totals, warnings, missed, bigFund, lowCons, cautious: cautiousOut };
}

/** Tài sản ròng (dự phòng khi store chưa có netWorth). */
export function netWorth({ store } = {}) {
  const D = toData(store);
  if (D.api.netWorth) { const v = D.api.netWorth(); if (v && Number.isFinite(Number(v.net))) return v; }
  let assets = 0, liabilities = 0, liquid = 0, emergency = 0;
  for (const a of D.accounts) { if (a.archived) continue; const b = balanceOf(D, a); if (b >= 0) assets += b; else liabilities -= b; if (b > 0 && a.spendable !== false) liquid += b; if (a.emergency && b > 0) emergency += b; }
  for (const s of D.assets) { const v = Number(s.value) || 0; assets += v; if (s.liquid) liquid += v; if (s.emergency) emergency += v; }
  const receivables = sum(D.transactions.filter((t) => t.split && Array.isArray(t.split.people)), (t) => sum(t.split.people.filter((p) => !p.settled), (p) => p.amount));
  for (const d of D.debts) if (!d.closed) { if (d.direction === 'cho-vay') assets += Number(d.balance) || 0; else liabilities += Number(d.balance) || 0; }
  return { assets, liabilities, receivables, net: assets + receivables - liabilities, liquid, emergency };
}

/**
 * emergencyMonths({ store, now }) → { months, fund, monthlyEssential, target: 3|6, basis: 'actual'|'estimate', marked } | null
 * Chi thiết yếu TB tháng = 3 tháng gần nhất (đủ tháng) của khoản necessity='thiet-yeu' hoặc cố định.
 * Chưa đủ dữ liệu (< 30 ngày) → Σ định kỳ chi/tháng + 70% hạn mức Ăn uống, Đi chợ.
 */
export function emergencyMonths({ store, now = new Date() } = {}) {
  const D = toData(store);
  const accs = D.accounts.filter((a) => !a.archived && a.emergency);
  const assets = D.assets.filter((a) => a.emergency);
  const marked = accs.length + assets.length > 0;
  const fund = sum(accs, (a) => Math.max(0, balanceOf(D, a))) + sum(assets, (a) => a.value);
  const today = ymd(now), fd = firstDate(D);
  let monthlyEssential = 0, basis = 'actual';
  if (fd && dayDiff(fd, today) >= 30) {
    // các tháng đầy đủ gần nhất (tối đa 3), nếu chưa có tháng đầy đủ thì dùng 30 ngày gần nhất
    const fullMonths = [];
    for (let i = 1; i <= 3; i++) { const r = periodRange('month', new Date(now.getFullYear(), now.getMonth() - i, 1)); if (r.from >= fd || dayDiff(fd, r.from) >= -3) fullMonths.push(r); }
    const ess = (x) => x.t.necessity === 'thiet-yeu' || isFixedTx(x.t) || x.n > 1;
    // H2: khoản kỳ/năm tính đều theo tháng, không dồn vào tháng đóng
    if (fullMonths.length) monthlyEssential = sum(fullMonths, (r) => sum(spendSpreadIn(D, r.from, r.to).filter(ess), (x) => x.v)) / fullMonths.length;
    else monthlyEssential = sum(spendSpreadIn(D, ymd(addDays(now, -29)), today).filter(ess), (x) => x.v);
  }
  if (!monthlyEssential) {
    basis = 'estimate';
    const recs = D.recurrings.filter((r) => r.active !== false && r.type !== 'thu');
    const food = D.budgets.filter((b) => b.scope === 'category' && ['an-uong', 'di-cho'].includes(b.refId) && (b.period || 'month') === 'month');
    monthlyEssential = sum(recs, perMonth) + 0.7 * sum(food, (b) => b.amount);
  }
  monthlyEssential = Math.round(monthlyEssential);
  if (!monthlyEssential) return null;
  // một người có thu nhập (đếm theo người nhận, không theo số nguồn: lương + thưởng của cùng một người vẫn là 1)
  const single = new Set(arr(D.profile.incomes).filter((i) => i && i.active !== false && Number(i.amount) > 0).map((i) => i.memberId || 'me')).size <= 1;
  const smallKid = activeMembers(D).some((m) => m.relation === 'con' && m.birthYear && now.getFullYear() - m.birthYear < 12);
  return { months: fund / monthlyEssential, fund, monthlyEssential, target: single || smallKid ? 6 : 3, basis, marked };
}

// ---------------------------------------------------------------- Mục tiêu
const localMonthsToReach = (rate, target, pmt, pv = 0) => {
  if (pv >= target) return 0;
  if (!(pmt > 0) && !(rate > 0 && pv > 0)) return Infinity;
  for (let n = 1; n <= 1200; n++) if (G.fv(rate, n, pmt, pv) >= target - 0.5) return n;
  return Infinity;
};
export const monthsToReach = isFn(G.monthsToReach) ? G.monthsToReach : localMonthsToReach;
const monthsBetween = (a, b) => (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());

function goalRate(D, g) {
  const a = Number(g?.assumptions?.returnRate);
  if (Number.isFinite(a) && a >= 0) return G.monthlyRate(a);
  const r = RISK_RETURN[D.profile.riskProfile];
  return r ? G.monthlyRate(r) : 0;
}
function goalSavedOf(D, g) {
  if (D.api.goalSaved) { const v = Number(D.api.goalSaved(g.id)); if (Number.isFinite(v)) return v; }
  let s = Number(g.startAmount) || 0;
  for (const t of D.transactions) if (t.goalId === g.id && (isSaving(t) || t.type === 'chuyen')) s += Number(t.amount) || 0;
  for (const id of arr(g.linkedAccountIds)) { const a = D.accounts.find((x) => x.id === id); if (a) s += balanceOf(D, a); }
  for (const id of arr(g.linkedAssetIds)) { const a = D.assets.find((x) => x.id === id); if (a) s += Number(a.value) || 0; }
  return s;
}

/** goalProgress → [{ goal, saved, pct, needMonthly, avgMonthly, onTrack, delayMonths, monthsLeft, rate }] theo ưu tiên. */
export function goalProgress({ store, now = new Date() } = {}) {
  const D = toData(store);
  const today = ymd(now);
  const goals = D.goals.filter((g) => (g.status || 'active') === 'active' && Number(g.targetAmount) > 0)
    .sort((a, b) => (a.priority || 99) - (b.priority || 99));
  return goals.map((g) => {
    const target = Number(g.targetAmount), saved = goalSavedOf(D, g), rate = goalRate(D, g);
    const monthsLeft = g.targetDate ? Math.max(0, monthsBetween(now, toDate(g.targetDate))) : null;
    let needMonthly = saved >= target ? 0 : monthsLeft != null ? Math.round(G.pmtToReach(rate, Math.max(1, monthsLeft), target, saved)) : (Number(g.monthlyNeed) || null);
    if (needMonthly != null && !(Number.isFinite(needMonthly) && needMonthly >= 0)) needMonthly = null;
    if (needMonthly === 0 && saved < target) needMonthly = null; // không bao giờ in "Cần 0đ/tháng" khi chưa đủ
    // TB 3 tháng gần nhất (hoặc từ khi tạo mục tiêu nếu mới hơn)
    const created = g.createdAt ? String(g.createdAt).slice(0, 10) : null;
    const firstC = D.transactions.filter((t) => t.goalId === g.id).reduce((m, t) => (!m || t.date < m ? t.date : m), null);
    const start = [created, firstC].filter((x) => x && x <= today).sort()[0] || today;
    const from = ymd(addDays(now, -89));
    const lo = start > from ? start : from;
    const contrib = sum(D.transactions.filter((t) => t.goalId === g.id && t.date >= lo && t.date <= today && (isSaving(t) || t.type === 'chuyen')),
      (t) => t.amount);
    const monthsObs = Math.max(1, Math.round((dayDiff(lo, today) + 1) / 30.4));
    const avgMonthly = Math.round(contrib / monthsObs);
    const onTrack = saved >= target || (needMonthly != null && avgMonthly >= needMonthly);
    let delayMonths = null;
    if (!onTrack && monthsLeft != null && avgMonthly > 0) {
      const n = monthsToReach(rate, target, avgMonthly, saved);
      delayMonths = Number.isFinite(n) ? Math.max(0, n - monthsLeft) : Infinity;
    }
    const phases = arr(g.plan?.phases).filter((x) => x && Number(x.amount) > 0);
    return { goal: g, saved, pct: target ? saved / target : 0, needMonthly, avgMonthly, onTrack, delayMonths, monthsLeft, rate, phases };
  });
}

/**
 * whatIf: góp thêm cutMonthly mỗi tháng thì mục tiêu xong sớm bao nhiêu tháng. Nhịp gốc = TB thực tế, chưa có thì theo kế hoạch.
 * Không có nhịp gốc (chưa góp và không có số cần/tháng) thì trả null (NT-15). Mốc "xong sớm" tính so với targetDate khi
 * chưa có nhịp góp thực tế (months0 = số tháng tới hạn).
 */
export function whatIf({ store, now = new Date(), cutMonthly = 0, goalId } = {}) {
  const D = toData(store);
  const gp = goalProgress({ store: D, now });
  const p = goalId ? gp.find((x) => x.goal.id === goalId) : gp[0];
  if (!p) return null;
  const target = Number(p.goal.targetAmount);
  const pmt = p.avgMonthly > 0 ? p.avgMonthly : (p.needMonthly || 0);
  if (!(pmt > 0) || !(cutMonthly > 0) || p.saved >= target) return null;
  // chưa có nhịp thực tế: mốc gốc là hạn của mục tiêu (targetDate), không phải một nhịp ảo
  const months0 = p.avgMonthly <= 0 && p.monthsLeft != null ? Math.max(1, p.monthsLeft) : monthsToReach(p.rate, target, pmt, p.saved);
  const months1 = monthsToReach(p.rate, target, pmt + cutMonthly, p.saved);
  const dt = (n) => (Number.isFinite(n) ? ymd(new Date(now.getFullYear(), now.getMonth() + n, 1)).slice(0, 7) : null);
  const saved = Number.isFinite(months0) && Number.isFinite(months1) ? Math.max(0, months0 - months1) : (Number.isFinite(months1) ? Infinity : 0);
  // useful: chỉ đáng nói khi nhịp mới xong trong vòng 12 tháng sau hạn (không hứa "xong 4/2047 thay vì 3/2048")
  const useful = saved >= 1 && Number.isFinite(months1) && (p.monthsLeft == null || months1 <= p.monthsLeft + 12);
  return { goal: p.goal, pmt, months0, months1, saved, date0: dt(months0), date1: dt(months1), vsTarget: p.avgMonthly <= 0 && p.monthsLeft != null,
    useful, monthsLeft: p.monthsLeft, targetDate: p.goal.targetDate || null };
}

// ---------------------------------------------------------------- Định kỳ ẩn trong lịch sử, chi cho con
const STOP = new Set(['ngày', 'lúc', 'hôm', 'nay', 'qua', 'sáng', 'trưa', 'chiều', 'tối', 'mua', 'tiền', 'trả', 'hết', 'k', 'đ', 'tr', 'nghìn', 'ngàn', 'triệu', 'cho', 'một', 'hai', 'ly', 'cốc', 'đi', 'ở', 'tại']);
const normNote = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\s]/gu, ' ').split(/\s+/)
  .filter((w) => w && !STOP.has(w)).join(' ');
const cleanLabel = (s) => { const r = String(s || '').replace(/[0-9][0-9.,]*\s*(k|đ|tr|nghìn|ngàn|triệu)?/gi, '').replace(/\s+/g, ' ').trim(); return r ? r.charAt(0).toUpperCase() + r.slice(1) : ''; };

/** detectRecurring: cùng nơi chi/ghi chú, số tiền lệch ≤ 5%, cách 26–35 ngày (tháng) hoặc 85–95 ngày (quý), ≥ 2 lần, chưa gắn recurringId. */
export function detectRecurring({ store, now = new Date() } = {}) {
  const D = toData(store); const today = ymd(now);
  const g = new Map();
  for (const t of flows(D)) {
    if (!isConsume(t) || t.recurringId || t.goalId || t.date > today) continue;
    const key = t.place ? 'p:' + String(t.place).toLowerCase() : 'n:' + normNote(t.note);
    if (key === 'n:') continue;
    if (!g.has(key)) g.set(key, []); g.get(key).push(t);
  }
  const known = D.recurrings.map((r) => normNote(r.name));
  const out = [];
  for (const [key, list] of g) {
    if (list.length < 2) continue;
    list.sort((a, b) => a.date.localeCompare(b.date));
    const last = list[list.length - 1];
    let freq = null; const run = [last];
    for (let i = list.length - 2; i >= 0; i--) {
      const gap = dayDiff(list[i].date, run[run.length - 1].date);
      const f = gap >= 26 && gap <= 35 ? 'month' : gap >= 85 && gap <= 95 ? 'quarter' : null;
      if (!f || (freq && f !== freq) || Math.abs(list[i].amount - last.amount) > last.amount * 0.05) break;
      freq = f; run.push(list[i]);
    }
    if (run.length < 2 || !freq) continue;
    // có khoản khác cùng nhóm xen giữa chuỗi → là chi thường xuyên, không phải định kỳ
    const firstRun = run[run.length - 1].date;
    if (list.some((t) => t.date > firstRun && !run.includes(t))) continue;
    if (dayDiff(last.date, today) > (freq === 'month' ? 40 : 100)) continue;
    const label = key.startsWith('p:') ? last.place : (cleanLabel(last.note) || helpers(D).cat(last.categoryId).name);
    if (known.includes(normNote(label))) continue;
    const sub = SUB_HINTS.some((h) => normNote(label).includes(h) || normNote(last.note).includes(h));
    out.push({ key, label, amount: last.amount, freq, txIds: run.map((t) => t.id).reverse(), lastDate: last.date, categoryId: last.categoryId, subscription: sub });
  }
  // đăng ký dịch vụ (Netflix, Google One…) lên trước, sau đó theo số tiền
  return out.sort((a, b) => (b.subscription - a.subscription) || b.amount - a.amount);
}

const MILESTONE = { 5: 'năm sau bé vào lớp 1', 14: 'năm sau bé vào lớp 10', 17: 'năm sau bé vào đại học' };
/** childCosts: mỗi con có năm sinh → TB tháng (các tháng đầy đủ gần nhất), xu hướng 3 tháng so với 3 tháng trước, top hạng mục. Cần ≥ 3 tháng dữ liệu. */
export function childCosts({ store, now = new Date(), months = 6 } = {}) {
  const D = toData(store); const fd = firstDate(D);
  if (!fd) return [];
  const ms = [];
  for (let i = 1; i <= months; i++) { const r = periodRange('month', new Date(now.getFullYear(), now.getMonth() - i, 1)); if (dayDiff(fd, r.from) >= -3) ms.push(r); }
  if (ms.length < 3) return [];
  const kids = activeMembers(D).filter((m) => m.relation === 'con' && m.birthYear);
  return kids.map((m) => {
    const per = ms.map((r) => spendIn(D, r.from, r.to).filter((t) => t.forWho === m.id));
    const totals = per.map((a) => sum(a, D.eff));
    const monthlyAvg = Math.round(sum(totals) / ms.length);
    let trendPct = null;
    if (ms.length >= 6) { const a = sum(totals.slice(0, 3)), b = sum(totals.slice(3, 6)); trendPct = b ? Math.round(((a - b) / b) * 100) : null; }
    const cats = new Map(); for (const t of per.flat()) cats.set(t.categoryId, (cats.get(t.categoryId) || 0) + D.eff(t));
    const age = now.getFullYear() - m.birthYear;
    return { member: m, age, monthlyAvg, trendPct, months: ms.length,
      topCategories: [...cats.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, amount]) => ({ id, amount })),
      milestone: MILESTONE[age] || null };
  }).filter((c) => c.monthlyAvg > 0);
}

// ---------------------------------------------------------------- Hạn mức (Budget) — dự phòng khi store chưa có budgetStatus
export function budgetStatus({ store, now = new Date(), ym } = {}) {
  const D = toData(store);
  const key = ym || ymd(now).slice(0, 7);
  if (D.api.budgetStatus) { const v = D.api.budgetStatus(key); if (Array.isArray(v)) return v; }
  const R = periodRange('month', toDate(key + '-01'));
  const mMap = new Map(D.members.map((m) => [m.id, m])); const H = helpers(D);
  return D.budgets.filter((b) => Number(b.amount) > 0).map((b) => {
    const list = b.period === 'event' ? flows(D).filter(isSpend) : spendIn(D, R.from, R.to);
    const f = { total: () => true, category: (t) => t.categoryId === b.refId, member: (t) => t.forWho === b.refId, necessity: (t) => t.necessity === b.refId, tag: (t) => arr(t.tags).includes(b.refId) }[b.scope] || (() => false);
    const spent = sum(list.filter(f), D.eff);
    const name = b.scope === 'total' ? 'Tổng chi' : b.scope === 'category' ? H.cat(b.refId).name : b.scope === 'member' ? (mMap.get(b.refId)?.name || 'Thành viên')
      : b.scope === 'necessity' ? NECESSITY_LABEL[b.refId] || b.refId : '#' + b.refId;
    return { budget: b, name, spent, limit: Number(b.amount), ratio: spent / Number(b.amount) };
  });
}

// ---------------------------------------------------------------- Thói quen nhỏ lặp lại (gom theo nơi chi khi có, nếu không theo ghi chú)
function smallHabits(exp, H, { maxEach = 200000, minCount = 4, eff = effectiveAmount } = {}) {
  const m = new Map();
  for (const t of exp) {
    const v = eff(t);
    if (v > maxEach || t.categoryId === SAVING || !v) continue;
    const key = t.place ? 'p:' + String(t.place).toLowerCase() : (normNote(t.note) || 'cat:' + t.categoryId);
    const g = m.get(key) || { key, count: 0, total: 0, categoryId: t.categoryId, notes: new Map(), place: t.place || null };
    g.count++; g.total += v;
    const raw = String(t.note || '').replace(/[0-9][0-9.,]*\s*(k|đ|tr|nghìn|ngàn|triệu)?/gi, '').replace(/\s+/g, ' ').trim();
    if (raw) g.notes.set(raw.toLowerCase(), { raw, n: (g.notes.get(raw.toLowerCase())?.n || 0) + 1 });
    m.set(key, g);
  }
  return [...m.values()].filter((g) => g.count >= minCount).map((g) => {
    const top = [...g.notes.values()].sort((a, b) => b.n - a.n)[0];
    const label = g.place ? g.place : g.key.startsWith('cat:') || !top ? H.cat(g.categoryId).name : top.raw.charAt(0).toUpperCase() + top.raw.slice(1);
    const { notes, ...rest } = g;
    return { ...rest, label, icon: H.cat(g.categoryId).icon };
  }).sort((a, b) => b.count - a.count || b.total - a.total);
}

// ---------------------------------------------------------------- Nhận xét
const TOO_LITTLE = { id: 'too-little', priority: 10, kind: 'tip', icon: '📝', title: 'Ghi thêm vài ngày để Kipi phân tích chính xác hơn', body: 'Khi có từ 5 khoản trở lên, Kipi sẽ chỉ ra bạn đang tiêu nhiều ở đâu và nên bớt khoản nào.' };

/**
 * insights({ store, now, period }) → [{ id, priority, kind:'warn'|'good'|'tip', icon, title, body, amount?, action?: {label, href}, ask? }]
 * Sắp theo priority giảm dần. Chỉ nói điều dữ liệu chứng minh; mỗi nhận xét đều có ngưỡng tối thiểu (PRODUCT_V2 §5).
 */
export function insights({ store, now = new Date(), period = 'month' } = {}) {
  const D = toData(store), H = helpers(D);
  const R = periodRange(period, now);
  const today = ymd(now);
  const all = flows(D);
  const rec = D.recurrings;
  const cur = summarize(all, R, { today, eff: D.eff, recurrings: rec });
  if (cur.count < 5) return [TOO_LITTLE];
  // so sánh hạng mục: bỏ khoản chia đều (học phí kỳ, bảo hiểm năm) để không báo tăng/giảm ảo; kỳ đang chạy so cùng số ngày
  const PR = prevCompareRange(R, today);
  const noSpread = all.filter((t) => !(isConsume(t) && spreadMonthsOf(t, rec) > 1));
  const curC = summarize(noSpread, R, { today, eff: D.eff });
  const prev = summarize(noSpread, { from: PR.from, to: PR.to }, { today, eff: D.eff });
  const out = [];
  const add = (x) => out.push(x);
  const months = R.months || 1;
  const isCurrent = today >= R.from && today <= R.to;
  const exp = inRange(all, R.from, R.to).filter(isConsume);
  const savList = inRange(all, R.from, R.to).filter(isSaving);
  const spend = exp;
  const dimLeft = daysInMonth(now.getFullYear(), now.getMonth()) - now.getDate();

  // Hũ vượt / sắp vượt hạn mức (kỳ tháng)
  if (period === 'month') {
    for (const u of bucketUsage(D, R)) {
      if (!u.limit || u.saving || (u.bucket.categoryIds || []).includes(SAVING)) continue; // hũ để dành: vượt là tốt, không cảnh báo
      const nm = u.bucket.name;
      if (u.spent > u.limit) add({ id: 'bucket-over:' + u.bucket.id, priority: 80, kind: 'warn', icon: '🚨', title: `Hũ ${nm} đã vượt hạn mức ${moneyShort(u.spent - u.limit)}`, body: `Đã chi ${moneyShort(u.spent)} / hạn mức ${moneyShort(u.limit)} trong ${R.label.toLowerCase()}.`, amount: u.spent - u.limit });
      else if (isCurrent && u.ratio >= 0.85 && dimLeft > 0) add({ id: 'bucket-near:' + u.bucket.id, priority: 72, kind: 'warn', icon: '⚠️', title: `Hũ ${nm} sắp chạm ngưỡng`, body: `Đã dùng ${Math.round(u.ratio * 100)}% hạn mức, chỉ còn ${moneyShort(u.limit - u.spent)} cho ${dimLeft} ngày còn lại.`, amount: u.limit - u.spent });
    }
    if (H.buckets.length && !bucketUsage(D, R).some((u) => u.limit > 0) && !D.budgets.length) add({ id: 'need-income', priority: 42, kind: 'tip', icon: '🎯', title: 'Nhập thu nhập tháng để có hạn mức cho từng hũ', body: 'Vào Cài đặt → Thu nhập, Kipi sẽ tự chia hạn mức theo công thức bạn chọn và báo khi sắp vượt.', action: { label: 'Mở Cài đặt', href: '#/settings' } });

    // I-15 Hạn mức theo hạng mục / thành viên / thẻ
    for (const b of budgetStatus({ store: D, now: toDate(R.from) })) {
      if (!b.limit) continue;
      const id = 'budget:' + (b.budget?.id || b.name);
      if (b.spent > b.limit) add({ id, priority: 80, kind: 'warn', icon: '🚨', title: `${b.name} đã vượt hạn mức ${moneyShort(b.spent - b.limit)}`, body: `Đã chi ${moneyShort(b.spent)} / ${moneyShort(b.limit)}.`, amount: b.spent - b.limit, action: { label: 'Xem hạn mức', href: '#/budgets' } });
      else if (isCurrent && b.ratio >= 0.85 && dimLeft > 0) add({ id, priority: 70, kind: 'warn', icon: '⚠️', title: `${b.name} đã dùng ${Math.round(b.ratio * 100)}% hạn mức`, body: `Còn ${moneyShort(b.limit - b.spent)} cho ${dimLeft} ngày còn lại.`, amount: b.limit - b.spent, action: { label: 'Xem hạn mức', href: '#/budgets' } });
      else if (isCurrent && b.budget?.period !== 'event' && now.getDate() >= 7 && dimLeft > 0) {
        const proj = (b.spent / now.getDate()) * (now.getDate() + dimLeft);
        if (proj > b.limit * 1.05) add({ id, priority: 62, kind: 'warn', icon: '🔮', title: `${b.name} có thể vượt hạn mức`, body: `Theo nhịp hiện tại, cả tháng khoảng ${moneyShort(proj)} so với hạn mức ${moneyShort(b.limit)}.`, amount: Math.round(proj - b.limit) });
      }
    }
  }

  // Hạng mục tăng / giảm mạnh so với kỳ trước (chỉ khi kỳ trước được ghi đầy đủ)
  if (prev.count >= 3 && covers(all, R.prevFrom)) {
    // kỳ đang chạy: bỏ hạng mục cố định (tiền nhà, điện nước… có thể chưa tới hạn) để không báo tăng/giảm ảo
    const cmp = compare(curC, prev).byCategory.filter((c) => c.id !== SAVING && !(isCurrent && FIXED_CATS.includes(c.id)));
    const minDiff = Math.max(200000 * months, curC.expense * 0.05);
    cmp.filter((c) => c.prev > 0 && c.pct >= 20 && c.diff >= minDiff).slice(0, 2).forEach((c) => {
      add({ id: 'cat-up:' + c.id, priority: 58, kind: 'warn', icon: '📈', title: `${H.cat(c.id).name} tăng ${c.pct}% so với ${PR.label} (+${moneyShort(c.diff)})`, body: `Từ ${moneyShort(c.prev)} lên ${moneyShort(c.cur)}. Xem lại vài khoản lớn nhất trong mục này nhé.`, amount: c.diff,
        action: { label: 'Xem các khoản', href: `#/history?cat=${encodeURIComponent(c.id)}&month=${R.from.slice(0, 7)}` } });
    });
    const down = [...cmp].reverse().find((c) => c.prev > 0 && c.pct <= -20 && -c.diff >= minDiff);
    if (down) add({ id: 'cat-down:' + down.id, priority: 30, kind: 'good', icon: '👏', title: `${H.cat(down.id).name} giảm ${-down.pct}% so với ${PR.label}`, body: `Bớt được ${moneyShort(-down.diff)} (từ ${moneyShort(down.prev)} còn ${moneyShort(down.cur)}). Giữ nhịp này nhé!`, amount: -down.diff });
  }

  // I-11 Nơi chi & thói quen nhỏ
  const habit = smallHabits(exp, H, { eff: D.eff })[0];
  if (habit && habit.total >= 150000 * months) {
    const cut = Math.max(1, Math.round(habit.count / 3));
    const perMonth = round10k((habit.total / habit.count) * cut / months);
    add({ id: 'habit:' + habit.key, priority: 25, kind: 'tip', icon: habit.icon || '☕', title: `${habit.label} ${habit.count} lần, tổng ${moneyShort(habit.total)}`, body: `Bớt ${cut} lần là để dành được khoảng ${moneyShort(perMonth)}/tháng.`, amount: perMonth });
  }

  // Tỉ lệ tiết kiệm
  // Tỉ lệ giữ lại: thu nhập thật (bỏ tiền chia được trả lại) − chi tiêu đã chia đều. Để dành KHÔNG phải chi.
  if (cur.income > 0 && (!isCurrent || cur.elapsedDays >= Math.min(cur.days, 10))) {
    const r = Math.round(cur.savingRate * 100);
    const keptS = cur.income - cur.consumeSpread;
    const savedTxt = keptNote(keptS, cur.saved);
    const spreadTxt = cur.consumeSpread !== cur.consume ? ' Khoản đóng theo kỳ, năm đã được tính đều theo tháng.' : '';
    // "để dành thêm" không bao giờ vượt phần thu còn lại sau chi thiết yếu (đã chia đều)
    const essential = sum(spendSpreadIn(D, R.from, R.to).filter((x) => isEssentialTx(x.t) || x.n > 1), (x) => x.v);
    const room = Math.max(0, cur.income - essential - Math.max(0, keptS));
    if (cur.consumeSpread > cur.income) add({ id: 'over-income', priority: 80, kind: 'warn', icon: '🔻', title: `Chi tiêu vượt thu nhập ${moneyShort(cur.consumeSpread - cur.income)}`, body: `Thu ${moneyShort(cur.income)}, đã tiêu ${moneyShort(cur.consumeSpread)}.${spreadTxt} Nên rà lại các khoản không thiết yếu.`, amount: cur.consumeSpread - cur.income });
    else if (r >= 20) add({ id: 'saving-good', priority: 30, kind: 'good', icon: '🐷', title: `Bạn giữ lại được ${r}% thu nhập${savedTxt}`, body: `Tương đương ${moneyShort(keptS)}, đạt mức thường được khuyên (từ 20%).${spreadTxt}`, amount: keptS });
    else {
      const need = Math.round(Math.min(cur.income * 0.2 - keptS, room));
      if (need >= 50000) add({ id: 'saving-low', priority: 36, kind: 'tip', icon: '🐷', title: `Mới giữ lại được ${r}% thu nhập${savedTxt}`, body: `Mức thường được khuyên là 20%. Bớt chi linh hoạt khoảng ${moneyShort(need)} là chạm mốc đó.${spreadTxt}`, amount: need });
      else add({ id: 'saving-low', priority: 30, kind: 'tip', icon: '🐷', title: `Mới giữ lại được ${r}% thu nhập${savedTxt}`, body: `Phần lớn thu nhập đang dành cho khoản thiết yếu, khó bớt thêm. Giữ nhịp hiện tại là ổn.${spreadTxt}` });
    }
  }

  // Ngày trong tuần tiêu nhiều nhất (cần ≥ 14 ngày, ≥ 7 ngày có chi)
  const spentDays = cur.byDay.filter((d) => d.date <= today);
  if (spentDays.length >= 14 && spentDays.filter((d) => d.expense > 0).length >= 7) {
    const consumeByDay = new Map(spentDays.map((d) => [d.date, 0]));
    for (const t of exp) if (!FIXED.includes(t.categoryId) && spreadMonthsOf(t, rec) <= 1 && consumeByDay.has(t.date)) consumeByDay.set(t.date, consumeByDay.get(t.date) + D.eff(t));
    const median = (a) => { const v = [...a].sort((x, y) => x - y); const k = v.length >> 1; return v.length % 2 ? v[k] : (v[k - 1] + v[k]) / 2; };
    const acc = Array.from({ length: 7 }, () => []);
    for (const [d, v] of consumeByDay) acc[toDate(d).getDay()].push(v);
    const overall = median([...consumeByDay.values()]);
    let best = -1, bestAvg = 0;
    acc.forEach((a, w) => { if (a.length >= 2 && median(a) > bestAvg) { bestAvg = median(a); best = w; } });
    if (best >= 0 && overall > 0 && bestAvg >= overall * 1.4) {
      add({ id: 'weekday', priority: 20, kind: 'tip', icon: '📅', title: `${WD[best]} là ngày bạn tiêu nhiều nhất`, body: `Thường khoảng ${moneyShort(bestAvg)} mỗi ${WD[best]}, gấp ${dec1(bestAvg / overall)} lần ngày thường. Lên kế hoạch trước cho ngày này sẽ dễ giữ ngân sách hơn.` });
    }
  }

  // Dự báo cuối tháng theo nhịp hiện tại (tháng đang diễn ra, đã qua ≥ 5 ngày)
  if (period === 'month' && isCurrent && now.getDate() >= 5 && dimLeft > 0) {
    const dim = daysInMonth(now.getFullYear(), now.getMonth());
    const soFar = exp.filter((t) => t.date <= today && spreadMonthsOf(t, rec) <= 1);
    const fixedP = (t) => FIXED.includes(t.categoryId) || t.fixed === true;
    // khoản chia đều (kể cả của tháng trước) chỉ tính phần của tháng này, coi như cố định
    const spreadShare = sum(spendSpreadIn(D, R.from, R.to).filter((x) => x.n > 1), (x) => x.v);
    const fixed = sum(soFar.filter(fixedP), D.eff) + spreadShare;
    const varTx = soFar.filter((t) => !fixedP(t));
    const sorted = varTx.map(D.eff).sort((x, y) => x - y);
    const med = sorted.length ? sorted[sorted.length >> 1] : 0;
    const isBig = (t) => D.eff(t) >= Math.max(500000, med * 3);
    const oneOff = sum(varTx.filter(isBig), D.eff);
    const regular = sum(varTx.filter((t) => !isBig(t)), D.eff);
    const variable = oneOff + regular;
    const projected = Math.round(fixed + oneOff + (regular / now.getDate()) * dim);
    const spendLimit = sum(bucketUsage(D, R).filter((u) => !u.saving && !(u.bucket.categoryIds || []).includes(SAVING)), (u) => u.limit);
    const cap = spendLimit || cur.income;
    const title = `Với nhịp này, tháng sẽ chi khoảng ${moneyShort(projected)}`;
    if (cap > 0 && projected > cap) add({ id: 'forecast', priority: 75, kind: 'warn', icon: '🔮', title, body: `Vượt ${spendLimit ? 'hạn mức chi tiêu' : 'thu nhập'} ${moneyShort(projected - cap)}. ${cap - fixed - variable > 0 ? `Mỗi ngày còn lại nên tiêu dưới ${moneyShort((cap - fixed - variable) / (dim - now.getDate()))} để kịp cân lại.` : 'Đã chạm hạn mức, những ngày còn lại chỉ nên chi khoản thiết yếu.'}`, amount: projected - cap });
    else if (cap > 0) add({ id: 'forecast', priority: 30, kind: 'good', icon: '🔮', title, body: `Vẫn trong ${spendLimit ? 'hạn mức chi tiêu' : 'thu nhập'} (${moneyShort(cap)}), dư khoảng ${moneyShort(cap - projected)}.`, amount: cap - projected });
    else if (variable > 0) add({ id: 'forecast', priority: 22, kind: 'tip', icon: '🔮', title, body: 'Đặt thu nhập hoặc hạn mức để biết con số này có ổn không nhé.' });
  }

  // Mục tiêu bản 1 (settings.goal.monthlySaving) — chỉ khi chưa có mục tiêu bản 2
  const goal = D.settings.goal;
  const target = Number(goal?.monthlySaving) || 0;
  if (target > 0 && period === 'month' && !D.goals.length) {
    const actual = cur.saved;
    const p = Math.round((actual / target) * 100);
    const title = goal.title || 'mục tiêu';
    if (actual >= target) add({ id: 'goal-v1', priority: 30, kind: 'good', icon: '🏁', title: `Đã để dành đủ cho "${title}" tháng này`, body: `${moneyShort(actual)} / ${moneyShort(target)} (${p}%). Tuyệt vời!`, amount: actual });
    else add({ id: 'goal-v1', priority: 50, kind: isCurrent ? 'tip' : 'warn', icon: '🏁', title: `Mục tiêu "${title}": đã để dành ${p}%`, body: `${moneyShort(actual)} / ${moneyShort(target)} mỗi tháng, ${isCurrent ? 'còn thiếu' : 'tháng này hụt'} ${moneyShort(target - actual)}.`, amount: target - actual });
  }

  // ======== Bản 2 ========
  const members = activeMembers(D);
  const cov = coverage({ store: D, from: R.from, to: R.to });

  // I-1 Chi theo thành viên
  if (members.length >= 2 && cov.forWho >= 0.5 && spend.length >= 10) {
    const rows = byMember({ store: D, from: R.from, to: R.to }).filter((r) => r.id !== 'unknown');
    const top = rows[0];
    if (top) {
      const others = rows.slice(1, 3).map((r) => `${r.id === 'me' || members.find((m) => m.id === r.id)?.isSelf ? 'cho bản thân' : 'cho ' + r.name} ${moneyShort(r.amount)}`);
      const who = top.id === 'ca-nha' ? 'chung cả nhà' : (members.find((m) => m.id === top.id)?.isSelf ? 'cho bản thân' : 'cho ' + top.name);
      add({ id: 'by-member', priority: 40, kind: 'tip', icon: top.icon || '👪', title: `${R.label}: chi ${who} nhiều nhất, ${moneyShort(top.amount)} (${P(top.pct)})`,
        body: `${top.topCategoryId ? `Chủ yếu ${H.cat(top.topCategoryId).name}. ` : ''}${others.length ? 'Tiếp theo: ' + others.join(', ') + '.' : ''}`.trim(),
        amount: top.amount, action: { label: 'Xem theo người', href: '#/reports?dim=member' } });
    }
  }

  // I-2 Chi cho con theo độ tuổi
  for (const c of childCosts({ store: D, now })) {
    if (!c.milestone && (c.trendPct == null || Math.abs(c.trendPct) < 15)) continue;
    const trend = c.trendPct != null && Math.abs(c.trendPct) >= 15 ? `, ${c.trendPct > 0 ? 'tăng' : 'giảm'} ${Math.abs(c.trendPct)}% so với quý trước` : '';
    add({ id: 'child:' + c.member.id, priority: c.milestone ? 44 : 38, kind: 'tip', icon: c.member.icon || '🧒',
      title: `${c.member.name} (${c.age} tuổi) trung bình ${moneyShort(c.monthlyAvg)}/tháng${trend}`,
      body: c.milestone ? `${c.milestone.charAt(0).toUpperCase() + c.milestone.slice(1)}. Bạn có muốn tạo mục tiêu để dành cho giai đoạn này không?` : `Chủ yếu ${c.topCategories.map((x) => H.cat(x.id).name).slice(0, 2).join(', ')}. Tính trên ${c.months} tháng gần nhất.`,
      amount: c.monthlyAvg, action: c.milestone ? { label: 'Tạo mục tiêu', href: '#/goals?new=1' } : undefined });
  }

  // I-3 Tỉ lệ chi bốc đồng
  const nec = byNecessity({ store: D, from: R.from, to: R.to });
  if (nec.labelled >= 5) {
    const base = NECESSITY_IDS.reduce((s, k) => s + nec[k], 0);
    const imp = base ? nec['boc-dong'] / base : 0;
    const targetImp = Number(D.settings.impulseTarget) > 0 ? Number(D.settings.impulseTarget) : 0.10;
    const impTx = spend.filter((t) => t.necessity === 'boc-dong');
    const userLabelled = spend.filter((t) => NECESSITY_IDS.includes(t.necessity) && !arr(t.auto).includes('necessity')).length;
    if (Math.round(imp * 100) > Math.round(targetImp * 100) && nec['boc-dong'] > 0) {
      const late = sum(impTx.filter((t) => t.time && (t.time >= '22:00' || t.time < '02:00')), D.eff);
      const lateTxt = late / nec['boc-dong'] >= 0.4 ? ` ${P(late / nec['boc-dong'])} số tiền đó chi sau 22 giờ.` : '';
      const big = [...impTx].sort((a, b) => D.eff(b) - D.eff(a))[0];
      add({ id: 'impulse', priority: 60, kind: 'warn', icon: '🛍️', title: `Chi ngẫu hứng chiếm ${P(imp)} (${moneyShort(nec['boc-dong'])}), vượt mức bạn đặt ${P(targetImp)}`,
        body: `${impTx.length} khoản, lớn nhất là ${big.note || H.cat(big.categoryId).name} ${moneyShort(D.eff(big))}.${lateTxt}`, amount: nec['boc-dong'],
        action: { label: 'Xem các khoản', href: '#/history?necessity=boc-dong' } });
    } else if (userLabelled >= 5) {
      add({ id: 'impulse', priority: 30, kind: 'good', icon: '👏', title: `Chỉ ${P(imp)} chi tiêu là ngẫu hứng`, body: `Trong mức bạn đặt ${P(targetImp)}. Giữ được kỷ luật rồi.` });
    }
  }

  // I-4 Cố định và linh hoạt
  if (period === 'month' || months > 1) {
    const ff = fixedFlex({ store: D, from: R.from, to: R.to });
    if (ff.fixedPctIncome != null && ff.fixed > 0) {
      const leftFlex = ff.income - ff.fixed;
      const topTxt = ff.topFixed ? ` Khoản cố định lớn nhất: ${ff.topFixed.label} ${moneyShort(ff.topFixed.amount)}.` : '';
      if (ff.fixedPctIncome > 0.6) add({ id: 'fixed-share', priority: 65, kind: 'warn', icon: '🧱', title: `Khoản cố định ${moneyShort(ff.fixed)}, chiếm ${P(ff.fixedPctIncome)} thu nhập`,
        body: `Chỉ còn ${moneyShort(Math.max(0, leftFlex))} cho chi linh hoạt. Muốn để dành thêm thì xem lại khoản cố định.${topTxt}`, amount: ff.fixed });
      else add({ id: 'fixed-share', priority: 18, kind: 'tip', icon: '🧱', title: `Khoản cố định ${moneyShort(ff.fixed)} (${P(ff.fixedPctIncome)} thu nhập)`,
        body: `Còn ${moneyShort(Math.max(0, leftFlex))} cho chi linh hoạt.${topTxt}`, amount: ff.fixed });
    }
  }

  // I-5 Dòng tiền 30 ngày tới (chỉ kỳ hiện tại)
  if (isCurrent && (period === 'month' || period === 'week')) {
    const cf = cashflow({ store: D, now });
    if (cf.ok) {
      const nextIn = cf.events.find((e) => e.kind === 'in' && e.date >= cf.low.date);
      const bigOut = cf.events.filter((e) => e.kind === 'out').sort((a, b) => a.amount - b.amount)[0];
      const outTxt = bigOut ? ` ${bigOut.label} ${moneyShort(-bigOut.amount)} đến hạn ngày ${dm(bigOut.date)}, nhớ để riêng nhé.` : '';
      if (cf.low.balance < 0) add({ id: 'cashflow', priority: 90, kind: 'warn', icon: '🌊', title: `Có thể hụt ~${moneyShort(-cf.low.balance)} vào ngày ${dm(cf.low.date)}`,
        body: `Tính từ số dư ${moneyShort(cf.start)} hiện có, các khoản đến hạn và mức chi linh hoạt trung bình ${moneyShort(cf.dailyFlex)}/ngày.${outTxt}`, amount: -cf.low.balance, action: { label: 'Xem 30 ngày tới', href: '#/reports?dim=cashflow' } });
      else if (cf.low.date !== cf.series[0].date && cf.low.balance < cf.start * 0.3) add({ id: 'cashflow', priority: 45, kind: 'tip', icon: '🌊',
        title: `Ngày ${dm(cf.low.date)} số dư có thể xuống ~${moneyShort(cf.low.balance)}`, body: `${nextIn ? `Trước khi nhận ${nextIn.label.toLowerCase()} ngày ${dm(nextIn.date)}.` : ''}${outTxt}`.trim() || 'Theo các khoản đến hạn và mức chi trung bình.', amount: cf.low.balance });
    }
  }

  // I-7 Quỹ dự phòng
  const em = emergencyMonths({ store: D, now });
  if (em && em.marked) {
    const t = em.target, short = Math.max(0, em.monthlyEssential * t - em.fund);
    const save3 = sum(inRange(all, ymd(addDays(now, -89)), today).filter(isSaving), (x) => x.amount) / 3;
    const eta = short > 0 && save3 > 0 ? ` Để dành ${moneyShort(save3)}/tháng như 3 tháng qua thì khoảng ${Math.ceil(short / save3)} tháng.` : '';
    if (em.months >= t) add({ id: 'emergency', priority: 28, kind: 'good', icon: '🛟', title: `Quỹ dự phòng đủ ${dec1(em.months)} tháng chi thiết yếu`, body: `Đã đạt mốc ${t} tháng (${moneyShort(em.fund)}).` });
    else add({ id: 'emergency', priority: em.months < 1 ? 56 : 46, kind: em.months < 1 ? 'warn' : 'tip', icon: '🛟', title: `Quỹ dự phòng đủ ${dec1(em.months)} tháng chi thiết yếu`,
      body: `Mục tiêu ${t} tháng còn thiếu ${moneyShort(short)}.${eta}${em.basis === 'estimate' ? ' (Chi thiết yếu đang ước từ khoản định kỳ.)' : ''}`, amount: short });
  }

  // I-8 Tiến độ mục tiêu
  const gp = goalProgress({ store: D, now });
  gp.forEach((p, i) => {
    const g = p.goal, name = `${g.icon ? g.icon + ' ' : ''}${g.title}`;
    const head = `${P(p.pct)} (${moneyShort(p.saved)}/${moneyShort(g.targetAmount)})`;
    if (p.saved >= g.targetAmount) { add({ id: 'goal:' + g.id, priority: 30, kind: 'good', icon: '🏁', title: `${name}: đã đủ ${moneyShort(g.targetAmount)}`, body: 'Xong mục tiêu rồi, chúc mừng bạn!' }); return; }
    if (p.needMonthly == null) return;
    const avgTxt = p.avgMonthly > 0 ? `3 tháng qua trung bình ${moneyShort(p.avgMonthly)}` : 'chưa ghi khoản góp nào trong 3 tháng qua';
    if (p.onTrack) add({ id: 'goal:' + g.id, priority: 30, kind: 'good', icon: '🏁', title: `${name}: ${head}, đúng nhịp`, body: `Cần ${moneyShort(p.needMonthly)}/tháng, ${avgTxt}.` });
    else {
      const due = /^\d{4}-\d{2}/.test(g.targetDate || '') ? my(g.targetDate) : null; // nhận cả 'YYYY-MM'
      const delay = p.avgMonthly <= 0 ? (due ? `hạn ${due}` : 'chưa đặt hạn') : p.delayMonths === Infinity ? 'nhịp hiện tại không kịp hạn' : p.delayMonths >= 1 && due ? `chậm khoảng ${p.delayMonths} tháng so với hạn ${due}` : 'cần tăng nhịp góp';
      add({ id: 'goal:' + g.id, priority: i === 0 ? 70 : 45, kind: i === 0 ? 'warn' : 'tip', icon: '🏁', title: `${name}: ${head}`,
        body: `Cần ${moneyShort(p.needMonthly)}/tháng, ${avgTxt}, ${delay}.`, action: { label: 'Xem mục tiêu', href: '#/goals' } });
    }
  });
  if (gp.length >= 2) {
    const slow = gp.filter((p) => !p.onTrack && p.needMonthly);
    if (slow.length && slow.length < gp.length) add({ id: 'goal-order', priority: 34, kind: 'tip', icon: '🧭', title: `Ưu tiên ${gp.findIndex((p) => p.onTrack) + 1} đủ nhịp, ${slow.map((p) => 'ưu tiên ' + (gp.indexOf(p) + 1)).join(', ')} đang chậm`, body: 'Tiền để dành chưa đủ cho tất cả mục tiêu. Kipi đang nhắc theo thứ tự ưu tiên bạn xếp.' });
  }

  // I-9 Nếu bớt X thì mục tiêu Y sớm Z tháng
  if (gp.length && period === 'month') {
    const cand = suggestCuts({ store: D, now }).filter((c) => c.flexible);
    const c = cand[0];
    const p = gp.find((x) => x.saved < x.goal.targetAmount);
    if (c && p) {
      const w = whatIf({ store: D, now, cutMonthly: c.saving, goalId: p.goal.id });
      if (w && w.useful) {
        const due = /^\d{4}-\d{2}/.test(w.targetDate || '') ? `, hạn ${my(w.targetDate)}` : '';
        const when = Number.isFinite(w.months0) ? ` (xong khoảng ${addMonthsStr(now, w.months1)} thay vì ${addMonthsStr(now, w.months0)}${due})` : ` (xong khoảng ${addMonthsStr(now, w.months1)}${due})`;
        add({ id: 'what-if', priority: 50, kind: 'tip', icon: '✨', title: `${c.title.replace(/^Bớt/, 'Bớt')} (~${moneyShort(c.saving)}/tháng) thì ${p.goal.title} xong sớm ${w.saved === Infinity ? 'hơn hẳn' : w.saved + ' tháng'}`,
          body: `Căn cứ: ${c.body}${when}.`, amount: c.saving });
      }
    }
  }

  // I-10 Khoản định kỳ ít dùng & đăng ký nghi vấn
  for (const r of D.recurrings.filter((x) => x.kind === 'subscription' && x.active !== false)) {
    const m = perMonth(r);
    if (r.usage === 'it-dung') add({ id: 'sub-unused:' + r.id, priority: 55, kind: 'warn', icon: '📺', title: `${r.name} ${moneyShort(m)}/tháng, bạn nói gần như không dùng`, body: `Cả năm là ${moneyShort(m * 12)}. Cân nhắc tạm dừng nhé.`, amount: Math.round(m * 12), action: { label: 'Sửa khoản định kỳ', href: `#/recurring?id=${encodeURIComponent(r.id)}` } });
    else if (!r.usageAskedAt || dayDiff(String(r.usageAskedAt).slice(0, 10), today) > 90) add({ id: 'sub-ask:' + r.id, priority: 52, kind: 'tip', icon: '📺', title: `Tháng qua bạn dùng ${r.name} thế nào?`, body: `${moneyShort(m)}/tháng, cả năm ${moneyShort(m * 12)}.`,
      ask: { recurringId: r.id, options: [['thuong-xuyen', 'Thường xuyên'], ['thinh-thoang', 'Thỉnh thoảng'], ['it-dung', 'Gần như không']] } });
  }
  for (const d of detectRecurring({ store: D, now }).slice(0, 2)) {
    add({ id: 'detect:' + d.key, priority: 54, kind: 'tip', icon: '🔁', title: `Có vẻ "${d.label} ${moneyShort(d.amount)}" lặp lại mỗi ${d.freq === 'month' ? 'tháng' : 'quý'}`,
      body: `${d.txIds.length} lần gần nhất cách nhau đều đặn. Thêm vào khoản định kỳ để được nhắc hạn?`, amount: d.amount, action: { label: 'Thêm định kỳ', href: `#/recurring?new=1&fromTx=${encodeURIComponent(d.txIds[d.txIds.length - 1])}` } });
  }

  // I-12 Cảm xúc khi chi
  if (D.settings.trackMood) {
    const ms = moodStats({ store: D, from: R.from, to: R.to });
    if (sum(ms, (m) => m.count) >= 15) {
      const top = ms.filter((m) => m.mood !== 'binh-thuong' && m.count >= 3 && m.ratioVsNormal >= 1.5).sort((a, b) => b.ratioVsNormal - a.ratioVsNormal)[0];
      if (top) add({ id: 'mood', priority: 35, kind: 'tip', icon: '💭', title: `Những lúc ${MOOD_LABEL[top.mood] || top.mood}, mỗi khoản chi trung bình ${moneyShort(top.avg)}`,
        body: `Gấp ${dec1(top.ratioVsNormal)} lần lúc bình thường (${top.count} khoản). Lần tới thử chờ 24 giờ trước khi mua?` });
    }
  }

  // I-14 Độ chi tiết dữ liệu
  if (spend.length >= 10) {
    const lacks = [];
    if (cov.necessity < 0.6) lacks.push(['necessity', 'mức cần thiết', cov.necessity, cov.missing.necessity]);
    if (cov.useWho && cov.forWho < 0.6) lacks.push(['forWho', 'chi cho ai', cov.forWho, cov.missing.forWho]);
    const l = lacks[0];
    if (l) {
      const mins = Math.max(1, Math.round(l[3] * 4 / 60));
      add({ id: 'coverage', priority: 45, kind: 'tip', icon: '🧩', title: `Mới ${P(l[2])} khoản chi có "${l[1]}"`, body: `Gắn thêm ${l[3]} khoản (khoảng ${mins} phút) để gợi ý chính xác hơn.`,
        action: { label: 'Dọn sổ', href: `#/history?review=1&missing=${l[0]}` } });
    }
  }

  // I-6 Tài sản ròng (chỉ khi đã khai báo ví/tài sản/nợ)
  if (isCurrent && (hasBalances(D) || D.assets.length || D.debts.length)) {
    const nw = netWorth({ store: D });
    const prevYm = ymd(new Date(now.getFullYear(), now.getMonth() - 1, 1)).slice(0, 7);
    const snap = D.snapshots?.[prevYm];
    if (nw && Number.isFinite(nw.net)) {
      const diff = snap && Number.isFinite(Number(snap.netWorth)) ? nw.net - Number(snap.netWorth) : null;
      add({ id: 'net-worth', priority: 22, kind: diff != null && diff > 0 ? 'good' : 'tip', icon: '🏦', title: `Tài sản ròng ${moneyShort(nw.net)}${diff != null && diff !== 0 ? `, ${diff > 0 ? 'tăng' : 'giảm'} ${moneyShort(Math.abs(diff))} so với tháng trước` : ''}`,
        body: `Tài sản ${moneyShort(nw.assets)}${nw.receivables ? `, phải thu ${moneyShort(nw.receivables)}` : ''}, nợ ${moneyShort(nw.liabilities)}.` });
    }
  }

  // Bỏ trùng id (giữ cái ưu tiên cao hơn), sắp theo priority
  const best = new Map();
  for (const x of out) if (!best.has(x.id) || best.get(x.id).priority < x.priority) best.set(x.id, x);
  const KIND = { warn: 0, good: 2, tip: 1 };
  return [...best.values()].sort((a, b) => b.priority - a.priority || KIND[a.kind] - KIND[b.kind]);
}

// ---------------------------------------------------------------- Nên giảm khoản nào
const FLEX = { 'an-uong': 0.15, 'mua-sam': 0.25, 'giai-tri': 0.25, 'khac-chi': 0.2, 'hieu-hi': 0.15, 'di-lai': 0.1, 'di-cho': 0.1, 'lam-dep': 0.2 };
const FLEX_CATS = ['an-uong', 'mua-sam', 'giai-tri', 'khac-chi', 'lam-dep'];

/** Khoản chi linh hoạt (cắt được): không cố định, không định kỳ, không chia đều, không phải để dành (H2, NT-32). */
export const isFlexibleTx = (t, recurrings = []) => isConsume(t) && !isFixedTx(t) && !t.recurringId
  && spreadMonthsOf(t, recurrings) <= 1 && !FIXED_CATS.includes(t.categoryId);

/**
 * suggestCuts({ store, now }) → [{ id, icon, title, body, action, saving (đ/tháng), categoryId?, flexible }]
 * Căn cứ: tháng của `now` (và tháng trước để so sánh). Sắp theo số tiền tiết kiệm được.
 * Chỉ xét chi linh hoạt (isFlexibleTx): không bao giờ đề xuất cắt khoản cố định, định kỳ, chia đều, để dành hay cả một hũ.
 * flexible=true: gợi ý chỉ đụng khoản mong muốn/bốc đồng hoặc hạng mục linh hoạt (dùng cho I-9).
 */
export function suggestCuts({ store, now = new Date() } = {}) {
  const D = toData(store), H = helpers(D);
  const R = periodRange('month', now);
  const today = ymd(now);
  const all = flows(D);
  const cur0 = summarize(all, R, { today, eff: D.eff, recurrings: D.recurrings });
  if (cur0.count < 5) return [];
  const flexAll = all.filter((t) => isFlexibleTx(t, D.recurrings));
  const cur = summarize(flexAll, R, { today, eff: D.eff });
  const prev = summarize(flexAll, { from: R.prevFrom, to: R.prevTo }, { today, eff: D.eff });
  const isCurrent = today <= R.to;
  const dim = cur.days, el = Math.max(1, Math.min(cur0.elapsedDays, dim));
  const scale = isCurrent && el >= 7 ? dim / el : 1;
  const list = new Map();
  const put = (key, s) => { if (s.saving >= 20000 && (!list.has(key) || list.get(key).saving < s.saving)) list.set(key, { id: key, ...s }); };

  const scaleOf = (id) => ((cur.byCategory.find((c) => c.id === id)?.count || 0) < 4 ? 1 : scale);
  // Khi đã gắn mức cần thiết đủ nhiều (≥ 60%), chỉ gợi ý cắt phần mong muốn/bốc đồng của hạng mục
  const exp = inRange(flexAll, R.from, R.to);
  const nec = byNecessity({ store: D, from: R.from, to: R.to });
  const useNec = nec.coverage >= 0.6;
  for (const c of cur.byCategory) {
    const rate = FLEX[c.id]; if (!rate) continue;
    const wantsAmt = useNec ? sum(exp.filter((t) => t.categoryId === c.id && ['mong-muon', 'boc-dong'].includes(t.necessity)), D.eff) : c.amount;
    const monthly = wantsAmt * scaleOf(c.id);
    if (monthly < 300000) continue;
    const cap = round100k(monthly * (1 - rate));
    const name = H.cat(c.id).name;
    put('cat:' + c.id, { icon: H.cat(c.id).icon, categoryId: c.id, saving: round10k(monthly - cap), flexible: FLEX_CATS.includes(c.id) || useNec,
      title: `Bớt ${Math.round(rate * 100)}% ${useNec ? 'phần mong muốn của ' : ''}${name}`, body: `${scaleOf(c.id) > 1 ? 'Theo nhịp hiện tại, tháng này khoảng' : 'Tháng này đã chi'} ${moneyShort(monthly)}${useNec ? ' cho khoản mong muốn, bốc đồng' : ''} (${c.count} khoản). Giảm về ${moneyShort(cap)} là để dành thêm được.`,
      action: `Đặt hạn mức ${name} ${moneyShort(useNec ? round100k(c.amount * scaleOf(c.id) - (monthly - cap)) : cap)}/tháng` });
  }
  if (prev.count >= 3 && covers(all, R.prevFrom)) {
    for (const c of compare(cur, prev).byCategory) {
      if (c.id === SAVING || !c.prev || FIXED_CATS.includes(c.id) || ESSENTIAL.includes(c.id) && !FLEX[c.id]) continue;
      const sc = scaleOf(c.id);
      const diff = c.cur * sc - c.prev;
      if (diff < 200000 || diff / c.prev < 0.2) continue;
      const name = H.cat(c.id).name;
      put('cat:' + c.id, { icon: H.cat(c.id).icon, categoryId: c.id, saving: round10k(diff), flexible: FLEX_CATS.includes(c.id),
        title: `Đưa ${name} về mức tháng trước`, body: `Tháng trước ${moneyShort(c.prev)}, tháng này ${sc > 1 ? 'dự kiến ' : ''}${moneyShort(c.cur * sc)} (+${Math.round((diff / c.prev) * 100)}%).`,
        action: `Đặt hạn mức ${name} ${moneyShort(round100k(c.prev))}/tháng` });
    }
  }
  // Khoản ngẫu hứng (chỉ khi người dùng đã gắn)
  const impulse = sum(exp.filter((t) => t.necessity === 'boc-dong'), D.eff);
  if (impulse >= 200000) {
    put('impulse', { icon: '🛍️', saving: round10k(impulse / 2), flexible: true, title: 'Bớt một nửa khoản ngẫu hứng',
      body: `Tháng này có ${moneyShort(impulse)} chi ngẫu hứng.`, action: 'Chờ 24 giờ trước khi mua món không định trước' });
  }
  smallHabits(exp, H, { eff: D.eff }).slice(0, 2).forEach((h) => {
    const saving = round10k((h.total * scaleOf(h.categoryId)) / 3);
    put('habit:' + h.key, { icon: h.icon, categoryId: h.categoryId, saving, flexible: true,
      title: `Bớt 1/3 khoản "${h.label}"`, body: `${h.count} lần trong tháng, tổng ${moneyShort(h.total)}, trung bình ${moneyShort(h.total / h.count)}/lần.`,
      action: `Tối đa ${Math.max(1, Math.round((h.count * scale * 2) / 3))} lần "${h.label.toLowerCase()}"/tháng` });
  });

  return [...list.values()].sort((a, b) => b.saving - a.saving).slice(0, 5);
}

// ---------------------------------------------------------------- So với chuẩn tham khảo
export const BENCH_NOTE = 'Chuẩn tham khảo, không phải tư vấn tài chính.';

/**
 * benchmarks({ store, now }) → { note, basis, base, hasIncome, split:{needs,wants,savings}, splitBasis:'necessity'|'category', items:[
 *   { id, icon, title, actual, target, unit:'%'|'đ'|'tháng', status:'ok'|'warn'|'over'|'na', body } ] }
 * Căn cứ: tháng hiện tại nếu đã qua ≥ 10 ngày hoặc tháng trước không có dữ liệu; ngược lại dùng tháng trước.
 * 50/30/20: tính theo necessity khi ≥ 60% khoản chi đã gắn, ngược lại theo hạng mục như bản 1.
 */
export function benchmarks({ store, now = new Date() } = {}) {
  const D = toData(store);
  const today = ymd(now);
  const all = flows(D);
  let R = periodRange('month', now);
  const prevCount = inRange(all, R.prevFrom, R.prevTo).length;
  if (now.getDate() < 10 && prevCount >= 5) R = { ...periodRange('month', shiftAnchor('month', now, -1)) };
  const s = summarize(all, R, { today, eff: D.eff, recurrings: D.recurrings });
  const basis = R.label;
  const nec = byNecessity({ store: D, from: R.from, to: R.to });
  const splitBasis = nec.coverage >= 0.6 ? 'necessity' : 'category';
  // H2: so với chuẩn dùng số đã chia đều (học phí kỳ 48tr → 8tr/tháng)
  const sp = spendSpreadIn(D, R.from, R.to);
  const spCat = new Map(); for (const x of sp) spCat.set(x.t.categoryId, (spCat.get(x.t.categoryId) || 0) + x.v);
  const amt = (ids) => sum(ids, (id) => spCat.get(id) || 0);
  const saveCat = s.saved;
  const totalSpend = sum(sp, (x) => x.v);
  let needs, wants;
  if (splitBasis === 'necessity') {
    // khoản chưa gắn: chia theo hạng mục để tổng vẫn khớp
    const isNeed = (t) => (NECESSITY_IDS.includes(t.necessity) ? ['thiet-yeu', 'nen-co'].includes(t.necessity) : ESSENTIAL.includes(t.categoryId));
    needs = sum(sp.filter((x) => isNeed(x.t)), (x) => x.v);
    wants = totalSpend - needs;
  } else { needs = sum(sp.filter((x) => ESSENTIAL.includes(x.t.categoryId)), (x) => x.v); wants = totalSpend - needs; }
  needs = Math.round(needs); wants = Math.round(wants);
  const hasIncome = s.income > 0;
  const base = hasIncome ? s.income : totalSpend + saveCat;
  const savings = hasIncome ? Math.max(0, s.income - needs - wants) : saveCat;
  const split = base ? { needs: needs / base, wants: wants / base, savings: savings / base } : { needs: 0, wants: 0, savings: 0 };
  const items = [];
  if (s.count < 5) return { note: BENCH_NOTE, basis, base, hasIncome, split, splitBasis, items: [], empty: true };
  const baseTxt = hasIncome ? 'thu nhập' : 'tổng chi (chưa ghi khoản thu)';
  const byTxt = splitBasis === 'necessity' ? ' Tính theo mức cần thiết bạn đã gắn.' : '';
  items.push({ id: 'needs', icon: '🏠', title: 'Nhu cầu thiết yếu', actual: split.needs, target: 0.5, unit: '%', status: split.needs <= 0.5 ? 'ok' : split.needs <= 0.6 ? 'warn' : 'over',
    body: `${P(split.needs)} ${baseTxt} (${moneyShort(needs)}), chuẩn 50/30/20 khuyên ≤ 50%.` });
  items.push({ id: 'wants', icon: '🎈', title: 'Mong muốn', actual: split.wants, target: 0.3, unit: '%', status: split.wants <= 0.3 ? 'ok' : split.wants <= 0.4 ? 'warn' : 'over',
    body: `${P(split.wants)} ${baseTxt} (${moneyShort(wants)}), khuyên ≤ 30%.${byTxt}` });
  items.push({ id: 'savings', icon: '🐷', title: hasIncome ? 'Tiết kiệm (phần giữ lại)' : 'Tiết kiệm', actual: split.savings, target: 0.2, unit: '%', status: !hasIncome && !saveCat ? 'na' : split.savings >= 0.2 ? 'ok' : split.savings >= 0.1 ? 'warn' : 'over',
    body: hasIncome ? `Giữ lại ${P(split.savings)} thu nhập, tức ${moneyShort(savings)}${keptNote(savings, saveCat)}. Khuyên ≥ 20%.` : 'Ghi khoản thu để biết tỉ lệ tiết kiệm thật, khuyên ≥ 20% thu nhập.' });

  // Quỹ dự phòng 3–6 tháng: MỘT cách tính duy nhất (NT-31) = ví đánh dấu quỹ dự phòng + tài sản dự phòng (emergencyMonths)
  const em = emergencyMonths({ store: D, now });
  if (em && em.marked) {
    items.push({ id: 'emergency', icon: '🛟', title: 'Quỹ dự phòng 3–6 tháng', actual: em.months, target: em.target, unit: 'tháng',
      status: em.months >= em.target ? 'ok' : em.months >= 1 ? 'warn' : 'over',
      body: `Quỹ ${moneyShort(em.fund)} ≈ ${dec1(em.months)} tháng chi thiết yếu (${moneyShort(em.monthlyEssential)}/tháng). Nên có ${em.target} tháng.` });
  } else if (em) {
    items.push({ id: 'emergency', icon: '🛟', title: 'Quỹ dự phòng 3–6 tháng', actual: 0, target: em.target, unit: 'tháng', status: 'na',
      body: `Nên có ${moneyShort(em.monthlyEssential * 3)}–${moneyShort(em.monthlyEssential * 6)} (3–6 tháng chi thiết yếu). Đánh dấu ví "quỹ dự phòng" trong Ví để Kipi theo dõi.` });
  }
  const housing = amt(HOUSING);
  if (hasIncome && housing > 0) {
    const r = housing / s.income;
    items.push({ id: 'housing', icon: '🏡', title: 'Nhà ở & hóa đơn', actual: r, target: 0.3, unit: '%', status: r <= 0.3 ? 'ok' : r <= 0.4 ? 'warn' : 'over',
      body: `${P(r)} thu nhập (${moneyShort(housing)}), khuyên ≤ 30%.` });
  }
  // Tổng tiền trả nợ mỗi tháng ≤ 35% thu nhập (từ Debt)
  const debts = D.debts.filter((d) => !d.closed && d.direction !== 'cho-vay' && Number(d.monthlyPayment) > 0);
  const inc = hasIncome ? s.income : monthlyIncomeOf(D);
  if (debts.length && inc > 0) {
    const pay = sum(debts, (d) => d.monthlyPayment), r = pay / inc;
    items.push({ id: 'debt', icon: '💳', title: 'Trả nợ mỗi tháng', actual: r, target: 0.35, unit: '%', status: r <= 0.35 ? 'ok' : r <= 0.45 ? 'warn' : 'over',
      body: `${moneyShort(pay)} = ${P(r)} thu nhập, khuyên ≤ 35%.` });
  }
  return { note: BENCH_NOTE, basis, base, hasIncome, split, splitBasis, items };
}

// ---------------------------------------------------------------- Tổng kết nhiều tháng (3-6-9-12)
/** review({store, now, period}) → { months, totalExpense, totalIncome, avgExpense, avgIncome, topMonth, topCategory, trend } */
export function review({ store, now = new Date(), period = '3m' } = {}) {
  const D = toData(store), H = helpers(D);
  const R = periodRange(period, now);
  const s = summarize(flows(D), R, { today: ymd(now), eff: D.eff });
  const today = ymd(now);
  const passed = s.byMonth.filter((m) => m.ym <= today.slice(0, 7));
  const active = passed.filter((m) => m.expense || m.income);
  const n = Math.max(1, active.length);
  const topMonth = [...passed].sort((a, b) => b.expense - a.expense)[0];
  const tc = s.byCategory[0];
  let trend = null;
  if (active.length >= 3) {
    const half = Math.floor(active.length / 2);
    const a = sum(active.slice(0, half), (m) => m.expense) / half;
    const b = sum(active.slice(-half), (m) => m.expense) / half;
    const p = a ? Math.round(((b - a) / a) * 100) : null;
    trend = p == null ? null : { pct: p, dir: p > 5 ? 'up' : p < -5 ? 'down' : 'flat' };
  }
  return {
    label: R.label, months: active.length, totalExpense: s.expense, totalIncome: s.income,
    avgExpense: Math.round(s.expense / n), avgIncome: Math.round(s.income / n), savingRate: s.savingRate,
    topMonth: topMonth && topMonth.expense ? { ym: topMonth.ym, label: monthLabel(topMonth.ym), amount: topMonth.expense } : null,
    topCategory: tc ? { id: tc.id, name: H.cat(tc.id).name, icon: H.cat(tc.id).icon, amount: tc.amount, share: tc.share } : null,
    trend,
  };
}

export const _internal = { normNote, smallHabits, ESSENTIAL, pct, balanceOf: (src, acc, asOf) => balanceOf(toData(src), acc, asOf), isDueHandled, perMonth };
