// Lớp dữ liệu duy nhất của app (bản 2, giai đoạn 2A: lưu localStorage 'jingle:v2').
// Hợp đồng: docs/PRODUCT_V2.md mục 6. Mọi hàm đồng bộ; ghi xong gọi persist() và báo subscribe.
// Tương thích ngược: mọi API bản 1 giữ chữ ký; settings.sources / defaultSourceId / goal / monthlyIncome
// được giữ đồng bộ với accounts / defaultAccountId / goals[ưu tiên 1] / profile.incomes để view cũ không vỡ.
import {
  DEFAULT_CATEGORIES, DEFAULT_SOURCES, PRESET_FORMULAS, CATEGORY_DEFAULTS, NECESSITY_KEYWORDS, FIXED_CATS,
  KNOWN_PLACES, SUBSCRIPTION_HINTS, NECESSITY, ACCOUNT_KINDS,
  TX_TYPES, isSaving, isRealIncome, isConsume, spreadMonthsOf, monthShare,
  COMMON_FIXED, INCOME_KINDS, OCCASIONAL_INCOME_KINDS, normalizeIncome, incomeKindOf,
} from './data/presets.js';
import * as SCH from './schedule.js';

// Tên app đổi Jingle → Kipi (2.3) nhưng GIỮ NGUYÊN mọi khóa 'jingle:*' (localStorage, sự kiện, UID lịch, trường app trong file sao lưu):
// đổi khóa là máy người dùng đang dùng sẽ mất sổ cũ, file sao lưu/lịch cũ không khớp. Đây là khóa nội bộ, người dùng không thấy.
const KEY = 'jingle:v2';
const KEY_V1 = 'kheochi:v1';
const KEY_DEMO = 'jingle:demo';
const KEY_DEMO_ON = 'jingle:demo-on';
const KEY_BEFORE_RESTORE = 'jingle:v2:before-restore';
const KEY_CORRUPT = 'jingle:v2:corrupt-';
const listeners = new Set();

const uid = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
const clone = (o) => JSON.parse(JSON.stringify(o));
const pad = (n) => String(n).padStart(2, '0');
export const todayStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const nowTime = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

// ---------------------------------------------------------------- tiện ích ngày & chữ
const toDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return todayStr(d); };
const dayDiff = (a, b) => Math.round((toDate(b) - toDate(a)) / 86400000); // b − a (ngày)
const dim = (y, m0) => new Date(y, m0 + 1, 0).getDate();
const ymdOf = (y, m0, d) => { const dt = new Date(y, m0, 1); const yy = dt.getFullYear(), mm = dt.getMonth(); return `${yy}-${pad(mm + 1)}-${pad(Math.min(d, dim(yy, mm)))}`; };
/** bỏ dấu + viết thường */
export const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase();
const isEmpty = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
const ACC_KIND_OF = { 'tien-mat': 'tien-mat', 'ngan-hang': 'ngan-hang', 'vi-dien-tu': 'vi-dien-tu', 'the-tin-dung': 'the-tin-dung', 'tiet-kiem': 'tiet-kiem', 'dau-tu': 'dau-tu' };
const NOT_SPENDABLE = ['tiet-kiem', 'dau-tu'];
const NON_FLOW = ['chuyen', 'dieu-chinh'];
export const LEARNABLE = ['categoryId', 'forWho', 'necessity', 'place', 'accountId', 'fixed', 'planned', 'tags'];
const MAX_RULES = 2000;

// ---------------------------------------------------------------- mặc định
function defaultProfile() {
  return {
    city: null, area: null,
    housing: { status: null, monthlyCost: 0, recurringId: null },
    incomes: [], insurances: [],
    habits: { eatOutPerWeek: null, onlineShopping: null, coffeePerWeek: null, transport: null, eventsPerMonth: null },
    riskProfile: null, snoozed: {},
    // cờ "đã trả lời" để tính % hoàn thiện (6.3)
    livesAlone: null, noDebt: false, noAssets: false, noInsurance: false, accountsConfirmed: false,
    singleEarner: false, // INCOME_SCHEDULE_SPEC 2.6: "Chỉ mình tôi có thu nhập"
  };
}
function selfMember(name) {
  return { id: 'me', name: name || 'Mình', relation: 'ban-than', birthYear: null, icon: '🙂', color: 'b1', aliases: [], isSelf: true, archived: false, order: 0, userId: null };
}
function accountFromSource(src, i, openingDate) {
  const kind = ACC_KIND_OF[src.id] || 'khac';
  return {
    id: src.id, name: src.name, icon: src.icon || (ACCOUNT_KINDS.find((k) => k.id === kind)?.icon) || '👛', kind,
    openingBalance: 0, openingDate, spendable: !NOT_SPENDABLE.includes(kind), emergency: false, archived: false, order: i,
  };
}
function defaultSettings() {
  return {
    name: '', monthlyIncome: 0,
    sources: clone(DEFAULT_SOURCES),
    activeFormulaId: 'preset-50-30-20', goal: null,
    reports: { daily: false, weekly: true, monthly: true, reviews: [3, 6, 9, 12] },
    lock: { type: 'none' }, onboarded: false,
    defaultBookId: 'personal', defaultSourceId: 'ngan-hang', defaultAccountId: 'ngan-hang',
    // --- v2
    captureMode: 'can-bang', trackMood: false, askPlannedFrom: 200000, impulseTarget: 0.10,
    activeTag: null, theme: 'auto',
    reminders: { daysBefore: 2, weeklyReviewDay: 0, backupEveryDays: 30 },
    forecastBuffer: 0, // số dư tối thiểu muốn giữ khi dự báo 12 tháng (cờ short)
  };
}
function defaults() {
  const t = todayStr();
  return {
    version: 2, rev: 0,
    settings: defaultSettings(), profile: defaultProfile(),
    categories: clone(DEFAULT_CATEGORIES), formulas: [],
    books: [{ id: 'personal', name: 'Sổ của tôi', shared: false }],
    members: [selfMember('')],
    accounts: DEFAULT_SOURCES.map((s, i) => accountFromSource(s, i, t)),
    transactions: [], recurrings: [], debts: [], assets: [], goals: [], budgets: [],
    rules: {}, snapshots: {},
    meta: { nudges: {} },
  };
}

/** Bổ sung trường v2 còn thiếu cho một giao dịch (không suy đoán). */
function normalizeTx(t, s) {
  const tx = {
    note: '', purpose: null, time: null, bookId: 'personal', input: 'text', raw: '',
    forWho: null, necessity: null, fixed: null, planned: null, recurringId: null, place: null, mood: null,
    split: null, goalId: null, createdBy: null, ...t,
  };
  if (!Array.isArray(tx.tags)) tx.tags = [];
  if (!Array.isArray(tx.auto)) tx.auto = [];
  if (!tx.accountId) tx.accountId = tx.sourceId || s?.defaultAccountId || s?.defaultSourceId || 'ngan-hang';
  tx.sourceId = tx.accountId;
  if (!tx.createdAt) tx.createdAt = (tx.date || todayStr()) + 'T00:00:00.000Z';
  if (tx.type === 'chuyen' || tx.type === 'dieu-chinh') tx.categoryId = null;
  // H1: dữ liệu cũ chi + tiet-kiem → để dành (idempotent)
  if (tx.type === 'chi' && tx.categoryId === 'tiet-kiem') tx.type = 'de-danh';
  if (tx.type === 'de-danh') { tx.categoryId = 'tiet-kiem'; tx.forWho = null; }
  if (tx.spreadMonths === undefined) tx.spreadMonths = null;
  return tx;
}

// ---------------------------------------------------------------- kiểm hợp lệ (H4)
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
/** Giao dịch hợp lệ: object, có id, type ∈ TX_TYPES, amount hữu hạn (> 0 trừ dieu-chinh), date YYYY-MM-DD. */
export function isValidTx(t) {
  if (!isObj(t)) return false;
  if (!(typeof t.id === 'string' && t.id) && !(typeof t.id === 'number' && Number.isFinite(t.id))) return false;
  if (!TX_TYPES.includes(t.type)) return false;
  if (typeof t.amount !== 'number' || !Number.isFinite(t.amount)) return false;
  if (t.type !== 'dieu-chinh' && !(t.amount > 0)) return false;
  return typeof t.date === 'string' && DATE_RE.test(t.date);
}
/** Lỗi nhập file sao lưu — message tiếng Việt, hiện thẳng cho người dùng. */
export class ImportError extends Error {
  constructor(message) { super(message); this.name = 'ImportError'; }
}

// ---------------------------------------------------------------- di chuyển v1 → v2
/** v1 settings.goal → Goal v2 (ưu tiên 1). Giữ nguyên các trường v1 để mã cũ đọc lại được. */
function goalFromV1(g, createdAt) {
  return {
    ...clone(g), id: g.id || uid(), type: g.type || 'tu-do', title: g.title || 'Mục tiêu', icon: g.icon || '🎯',
    priority: 1, targetAmount: Number(g.targetAmount) || 0, targetDate: /^\d{4}-\d{2}$/.test(g.targetDate || '') ? `${g.targetDate}-01` : g.targetDate || null,
    monthlyNeed: Number(g.monthlySaving || g.monthlyNeed) || 0, startAmount: Number(g.startAmount) || 0,
    linkedAccountIds: g.linkedAccountIds || [], linkedAssetIds: g.linkedAssetIds || [],
    inputs: g.inputs || {}, assumptions: g.assumptions || {}, plan: g.plan || g.result || null,
    status: g.status || 'active', createdAt: g.createdAt || createdAt || new Date().toISOString(), fromSettings: true,
  };
}

export function migrateV1(v1) {
  const d = defaults();
  const s1 = v1.settings || {};
  const txs1 = Array.isArray(v1.transactions) ? v1.transactions : [];
  const oldest = txs1.reduce((m, t) => (t.date && t.date < m ? t.date : m), todayStr());
  const sources = s1.sources && s1.sources.length ? s1.sources : DEFAULT_SOURCES;
  const accounts = sources.map((src, i) => accountFromSource(src, i, oldest));
  txs1.forEach((t) => {
    if (t.sourceId && !accounts.some((a) => a.id === t.sourceId)) accounts.push({ ...accountFromSource({ id: t.sourceId, name: 'Ví cũ', icon: '👛' }, accounts.length, oldest) });
  });
  const settings = { ...d.settings, ...s1, sources: sources.map((x) => ({ id: x.id, name: x.name, icon: x.icon })) };
  settings.defaultAccountId = settings.defaultSourceId && accounts.some((a) => a.id === settings.defaultSourceId) ? settings.defaultSourceId : accounts[0].id;
  settings.defaultSourceId = settings.defaultAccountId;
  settings.reminders = { ...d.settings.reminders, ...(s1.reminders || {}) };
  const st = {
    ...d,
    settings,
    categories: Array.isArray(v1.categories) && v1.categories.length ? v1.categories : d.categories,
    formulas: Array.isArray(v1.formulas) ? v1.formulas : [],
    books: Array.isArray(v1.books) && v1.books.length ? v1.books : d.books,
    members: [selfMember(s1.name)],
    accounts,
    goals: s1.goal ? [goalFromV1(s1.goal)] : [],
    meta: { migratedFrom: 1, nudges: {} },
  };
  if (Number(s1.monthlyIncome) > 0) {
    st.profile.incomes = [{ id: uid(), name: 'Lương', kind: 'luong', amount: Number(s1.monthlyIncome), day: null, variable: false, accountId: settings.defaultAccountId, recurringId: null, startDate: oldest }];
  }
  st.transactions = txs1.map((t) => {
    const tx = normalizeTx(t, settings);
    if (tx.type === 'chi') {
      const { patch, auto } = inferDefaultsIn(st, tx);
      Object.assign(tx, patch); tx.auto = [...new Set([...tx.auto, ...auto])];
    }
    return tx;
  });
  return st;
}

/** Bổ sung mọi trường thiếu cho state v2 (đọc từ máy hoặc nhập file). */
const ARRAY_FIELDS = ['members', 'accounts', 'transactions', 'recurrings', 'debts', 'assets', 'goals', 'budgets', 'categories', 'formulas', 'books'];
function ensureShape(s) {
  const d = defaults();
  if (!isObj(s)) s = {};
  const o = (x) => (isObj(x) ? x : {});
  const st = { ...d, ...s, version: 2 };
  st.settings = { ...d.settings, ...o(s.settings) };
  st.settings.reminders = { ...d.settings.reminders, ...o(o(s.settings).reminders) };
  st.profile = { ...d.profile, ...o(s.profile) };
  st.profile.housing = { ...d.profile.housing, ...o(o(s.profile).housing) };
  st.profile.habits = { ...d.profile.habits, ...o(o(s.profile).habits) };
  if (!Array.isArray(st.profile.incomes)) st.profile.incomes = [];
  if (!Array.isArray(st.profile.insurances)) st.profile.insurances = [];
  for (const k of ARRAY_FIELDS) {
    if (!Array.isArray(st[k])) st[k] = d[k];
    else st[k] = st[k].filter(isObj);
  }
  // H4: bỏ giao dịch hỏng thay vì để màn Báo cáo/Lịch sử vỡ
  st.transactions = st.transactions.filter(isValidTx);
  if (!st.accounts.length) st.accounts = d.accounts;
  if (!st.books.length) st.books = d.books;
  // H5: hạng mục mặc định còn thiếu (theo id)
  if (!st.categories.length) st.categories = d.categories;
  else {
    const have = new Set(st.categories.map((c) => c.id));
    // hạng mục mặc định người dùng đã xoá (meta.removedCats) thì không thêm lại
    const removed = new Set(Array.isArray(o(s.meta).removedCats) ? o(s.meta).removedCats : []);
    DEFAULT_CATEGORIES.forEach((c) => { if (!have.has(c.id) && !removed.has(c.id)) st.categories.push(clone(c)); });
    // từ khóa mới của hạng mục mặc định (NT-03): gộp vào bản đã lưu (idempotent)
    for (const c of st.categories) {
      const def = DEFAULT_CATEGORIES.find((x) => x.id === c.id);
      if (!def) continue;
      const kw = Array.isArray(c.keywords) ? c.keywords : [];
      const add = def.keywords.filter((k) => !kw.includes(k));
      if (add.length) c.keywords = [...kw, ...add];
    }
    if (!o(s.meta).catsV21) { const ms = st.categories.find((c) => c.id === 'mua-sam'); if (ms?.keywords) ms.keywords = ms.keywords.filter((k) => k !== 'mỹ phẩm'); }
  }
  if (!st.members.some((m) => m.id === 'me')) st.members.unshift(selfMember(st.settings.name));
  st.rules = st.rules && typeof st.rules === 'object' ? st.rules : {};
  st.snapshots = st.snapshots && typeof st.snapshots === 'object' ? st.snapshots : {};
  st.meta = { nudges: {}, ...(st.meta || {}) };
  if (!st.meta.nudges) st.meta.nudges = {};
  if (!st.meta.catsV21) {
    // công thức người dùng tự tạo: thêm hạng mục mới vào hũ phù hợp (1 lần)
    for (const f of st.formulas) {
      if (!Array.isArray(f.buckets)) continue;
      f.buckets.forEach((b) => { if (!Array.isArray(b.categoryIds)) b.categoryIds = []; });
      const all = new Set(f.buckets.flatMap((b) => b.categoryIds));
      const put = (catId, near) => { if (all.has(catId)) return; const b = f.buckets.find((x) => x.categoryIds.includes(near)); if (b) { b.categoryIds.push(catId); all.add(catId); } };
      put('tho-cung', 'hoa-don'); put('phung-duong', 'hoa-don'); put('lam-dep', 'mua-sam');
    }
    st.meta.catsV21 = true;
  }
  st.transactions = st.transactions.map((t) => normalizeTx(t, st.settings));
  st.recurrings = st.recurrings.map((r) => ({ interval: 1, skipped: [], lastLoggedDue: null, active: true, autoLog: 'ask', remindDaysBefore: st.settings.reminders.daysBefore, endDate: null, amountVaries: false, usage: null, usageAskedAt: null, forWho: null, necessity: null, amountMin: null, amountMax: null, splitDismissed: false, ...r }));
  if (!st.settings.defaultAccountId) st.settings.defaultAccountId = st.settings.defaultSourceId || st.accounts[0]?.id || 'ngan-hang';
  migrateIncomeSchedule(st);
  return st;
}

// ---------------------------------------------------------------- Migrate nguồn thu & lịch (INCOME_SCHEDULE_SPEC §5.4)
const MIG_INCOME = 'income-schedule-1';
const TEMPLATE_BY_NAME = new Map(COMMON_FIXED.map((c) => [fold(c.name), c.id]));
const INCOME_KIND_BY_CAT = { luong: 'luong', 'thu-them': 'lam-them', 'dau-tu-thu': 'lai-co-tuc', 'duoc-cho': 'duoc-cho' };
/** Bảo hiểm ở Hồ sơ (bản cũ) → Recurring kind 'insurance'. Trả về Recurring đã cập nhật/tạo. */
function insuranceToRecurring(st, ins, today) {
  const extra = { insuredIds: Array.isArray(ins.memberIds) ? [...ins.memberIds] : null, coverage: ins.coverage ?? null, insKind: ins.kind || null, provider: ins.provider || ins.company || null, templateId: 'bao-hiem', kind: 'insurance' };
  const linked = ins.recurringId ? st.recurrings.find((r) => r.id === ins.recurringId) : null;
  if (linked) { Object.assign(linked, extra); return linked; }
  const rd = /^\d{4}-\d{2}-\d{2}$/.test(ins.renewDate || '') ? ins.renewDate : null;
  const freq = ['week', 'month', 'quarter', 'year', 'months', 'once'].includes(ins.freq) ? ins.freq : 'year';
  const r = {
    id: 'r-' + uid().slice(0, 8), type: 'chi', name: ins.name || 'Bảo hiểm', amount: Math.round(Number(ins.premium ?? ins.amount) || 0), amountVaries: false,
    amountMin: null, amountMax: null, categoryId: 'bao-hiem', accountId: st.settings.defaultAccountId, forWho: (ins.memberIds || []).length === 1 ? ins.memberIds[0] : null,
    necessity: 'thiet-yeu', freq, interval: 1, day: rd ? Number(rd.slice(8, 10)) : null, month: rd && freq !== 'month' ? Number(rd.slice(5, 7)) : null,
    startDate: rd || today, endDate: null, remindDaysBefore: 7, autoLog: rd ? 'ask' : 'off', lastLoggedDue: null, skipped: [],
    usage: null, usageAskedAt: null, active: true, splitDismissed: false, fromInsuranceId: ins.id || null, ...extra,
  };
  st.recurrings.push(r);
  return r;
}
/**
 * Chạy MỘT lần (meta.migrations có 'income-schedule-1'): nguồn thu thiếu trường → đủ lịch; Recurring type 'thu' → nguồn thu;
 * profile.insurances → Recurring bảo hiểm; Recurring thiếu templateId → suy ra. Phần "điền trường thiếu" của nguồn thu
 * chạy mỗi lần nạp (idempotent) để dữ liệu ghi bằng saveProfile kiểu cũ vẫn đủ trường.
 */
function migrateIncomeSchedule(st) {
  const today = todayStr();
  const migs = Array.isArray(st.meta.migrations) ? st.meta.migrations : [];
  const first = !migs.includes(MIG_INCOME);
  if (first) {
    const oldest = st.transactions.reduce((m, t) => (t.date && t.date < m ? t.date : m), today);
    // 2. Recurring khoản thu → nguồn thu (giữ id, lịch, lastLoggedDue, skipped)
    const thu = st.recurrings.filter((r) => r.type === 'thu');
    for (const r of thu) {
      const { kind: _k, type: _t, forWho, necessity: _n, usage: _u, usageAskedAt: _ua, ...rest } = r;
      st.profile.incomes.push({ ...rest, memberId: forWho && forWho !== 'ca-nha' ? forWho : 'me', incomeKind: INCOME_KIND_BY_CAT[r.categoryId] || 'khac', variable: !!r.amountVaries, fromRecurring: true });
      for (const t of st.transactions) if (t.recurringId === r.id) { t.incomeId = r.id; t.incomeDue = t.recurringDue || t.date; }
    }
    if (thu.length) st.recurrings = st.recurrings.filter((r) => r.type !== 'thu');
    // 3. Bảo hiểm ở Hồ sơ → Recurring
    for (const ins of st.profile.insurances || []) if (ins && typeof ins === 'object') insuranceToRecurring(st, ins, today);
    st.profile.insurances = [];
    // 4. templateId
    for (const r of st.recurrings) {
      if (r.templateId !== undefined) continue;
      r.templateId = TEMPLATE_BY_NAME.get(fold(r.name)) || (r.kind === 'insurance' ? 'bao-hiem' : r.kind === 'debt' ? 'tra-gop' : null);
    }
    // 1. nguồn thu: startDate = ngày giao dịch cũ nhất hoặc hôm nay
    st.profile.incomes = st.profile.incomes.filter(isObj).map((x) => (x.startDate ? x : { ...x, startDate: oldest }));
    st.meta.migrations = [...migs, MIG_INCOME];
  }
  st.profile.incomes = st.profile.incomes.filter(isObj).map((x) => normalizeIncome(x, { accountId: st.settings.defaultAccountId, remindDaysBefore: st.settings.reminders?.daysBefore ?? 2 }));
  for (const x of st.profile.incomes) if (!x.id) x.id = 'i-' + uid().slice(0, 8);
  if (!Array.isArray(st.profile.insurances)) st.profile.insurances = [];
  if (st.profile.insurances.length) { // ghi bằng mã cũ sau migrate → vẫn chuyển sang Recurring (một nơi lưu)
    for (const ins of st.profile.insurances) if (isObj(ins)) insuranceToRecurring(st, ins, today);
    st.profile.insurances = [];
  }
  return st;
}

// ---------------------------------------------------------------- nạp & lưu
let demo = false;
const ls = () => globalThis.localStorage;
let state = load();

let _lastSaveError = null;
function load() {
  let raw = null;
  try {
    demo = ls()?.getItem(KEY_DEMO_ON) === '1';
    if (demo) { const rd = ls().getItem(KEY_DEMO); if (rd) return withMirrors(ensureShape(JSON.parse(rd))); demo = false; }
    raw = ls()?.getItem(KEY);
    if (raw) {
      let parsed;
      try { parsed = JSON.parse(raw); } catch (e) { return recoverCorrupt(raw, e); }
      return withMirrors(ensureShape(parsed));
    }
    const raw1 = ls()?.getItem(KEY_V1);
    if (raw1) {
      const st = withMirrors(ensureShape(migrateV1(JSON.parse(raw1))));
      try { ls().setItem(KEY, JSON.stringify(st)); } catch (e) { console.warn('Không ghi được jingle:v2', e); }
      return st; // giữ nguyên kheochi:v1 làm bản dự phòng
    }
    return withMirrors(defaults());
  } catch (e) {
    console.warn('Không đọc được dữ liệu, dùng mặc định', e);
    if (raw) return recoverCorrupt(raw, e);
    return withMirrors(defaults());
  }
}
/** H4/NT-09: chuỗi jingle:v2 hỏng → cất bản gốc sang jingle:v2:corrupt-<ts> trước khi dùng dữ liệu mặc định. */
function recoverCorrupt(raw, err) {
  console.warn('Dữ liệu jingle:v2 bị lỗi, đã cất bản gốc', err);
  const key = KEY_CORRUPT + Date.now();
  let saved = false;
  try { ls()?.setItem(key, raw); saved = true; } catch (e) { console.warn('Không cất được bản gốc', e); }
  const st = withMirrors(defaults());
  st.meta.recoveredFrom = saved ? key : null;
  if (saved) {
    const fire = () => { try { globalThis.dispatchEvent?.(new CustomEvent('jingle:data-recovered', { detail: { key } })); } catch { /* môi trường không có CustomEvent */ } };
    if (typeof queueMicrotask === 'function') queueMicrotask(fire); else fire();
  }
  // khóa ghi đè: lần lưu đầu sẽ ghi state mới, chuỗi gốc đã nằm ở khóa corrupt-*
  return st;
}

/** Lưu xuống localStorage. Trả true/false; lỗi thì ghi lastSaveError và phát 'jingle:save-error' (H4). */
function persist() {
  state.rev = (state.rev || 0) + 1;
  let ok = true;
  try {
    ls()?.setItem(demo ? KEY_DEMO : KEY, JSON.stringify(state));
    _lastSaveError = null;
  } catch (e) {
    ok = false;
    console.warn('Không lưu được', e);
    _lastSaveError = { reason: e?.name === 'QuotaExceededError' || e?.code === 22 ? 'quota' : 'unknown', at: new Date().toISOString() };
    try { globalThis.dispatchEvent?.(new CustomEvent('jingle:save-error', { detail: { ..._lastSaveError } })); } catch { /* bỏ qua */ }
  }
  listeners.forEach((fn) => { try { fn(state); } catch (e) { console.error(e); } });
  return ok;
}
/** Lỗi lưu gần nhất { reason: 'quota'|'unknown', at } hoặc null. */
export function lastSaveError() { return _lastSaveError ? { ..._lastSaveError } : null; }

/** Đồng bộ các trường "gương" cho mã bản 1. */
function withMirrors(st) {
  const s = st.settings;
  s.sources = st.accounts.filter((a) => !a.archived).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((a) => ({ id: a.id, name: a.name, icon: a.icon }));
  if (!st.accounts.some((a) => a.id === s.defaultAccountId && !a.archived)) s.defaultAccountId = s.sources[0]?.id || s.defaultAccountId;
  s.defaultSourceId = s.defaultAccountId;
  const g1 = [...st.goals].filter((g) => g.status !== 'done').sort((a, b) => a.priority - b.priority)[0];
  s.goal = g1 ? clone(g1) : null;
  if (st.profile.incomes?.length) s.monthlyIncome = incomeAvgOf(st.profile.incomes);
  return st;
}
const commit = () => { withMirrors(state); persist(); };
/** Thu nhập tháng tính đều (§4.2) của một danh sách nguồn thu. mode 'regular': chỉ nguồn hằng tháng, dao động lấy mức thấp. */
function incomeAvgOf(list, { mode = 'avg', today = todayStr() } = {}) {
  let sum = 0;
  for (const x of list || []) {
    if (!x || x.active === false) continue;
    if (mode === 'regular') {
      const n = SCH.normalize(x);
      if (n.freq !== 'month' || n.interval !== 1) continue;
      const amt = (x.variable || x.amountVaries) && x.amountMin != null ? Number(x.amountMin) : Number(x.amount) || 0;
      sum += SCH.perMonth(x, { amount: amt, today });
    } else sum += SCH.perMonth(x, { today });
  }
  return Math.round(sum);
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function rev() { return state.rev || 0; }

// ================================================================ Settings
export function settings() { return state.settings; }
export function saveSettings(patch = {}) {
  const p = { ...patch };
  // ví (mã cũ sửa settings.sources) → accounts
  if (Array.isArray(p.sources)) {
    const ids = p.sources.map((x) => x.id);
    p.sources.forEach((src, i) => {
      const a = state.accounts.find((x) => x.id === src.id);
      if (a) Object.assign(a, { name: src.name, icon: src.icon || a.icon, archived: false, order: i });
      else state.accounts.push(accountFromSource(src, i, todayStr()));
    });
    state.accounts.forEach((a) => { if (!ids.includes(a.id)) a.archived = true; });
    delete p.sources;
  }
  if (p.defaultSourceId && !p.defaultAccountId) p.defaultAccountId = p.defaultSourceId;
  // mục tiêu bản 1 → goals ưu tiên 1
  if ('goal' in p) {
    const g = p.goal; delete p.goal;
    const cur = [...state.goals].sort((a, b) => a.priority - b.priority)[0];
    if (g) {
      if (cur) { const keep = { id: cur.id, priority: cur.priority, createdAt: cur.createdAt, linkedAccountIds: cur.linkedAccountIds, linkedAssetIds: cur.linkedAssetIds, startAmount: cur.startAmount }; Object.assign(cur, goalFromV1({ ...g, ...keep }), keep); }
      else state.goals.push(goalFromV1(g));
    } else if (cur?.fromSettings) state.goals = state.goals.filter((x) => x.id !== cur.id);
    renumberGoals();
  }
  // thu nhập bản 1 → profile.incomes (chỉ khi ≤ 1 nguồn)
  if ('monthlyIncome' in p && state.profile.incomes.length <= 1) {
    const v = Number(p.monthlyIncome) || 0;
    if (state.profile.incomes.length) state.profile.incomes[0].amount = v;
    else if (v > 0) state.profile.incomes = [normalizeIncome({ id: 'i-' + uid().slice(0, 8), name: 'Lương', kind: 'luong', amount: v, day: null, variable: false, accountId: state.settings.defaultAccountId, recurringId: null, startDate: todayStr() }, { accountId: state.settings.defaultAccountId })];
  }
  if (p.name !== undefined) { const me = state.members.find((m) => m.id === 'me'); if (me && (!me.name || me.name === 'Mình' || me.name === state.settings.name)) me.name = p.name || 'Mình'; }
  if (p.reminders) p.reminders = { ...state.settings.reminders, ...p.reminders };
  state.settings = { ...state.settings, ...p };
  commit(); return state.settings;
}

// ================================================================ Categories / formulas / books (bản 1)
/** Hạng mục hệ thống: không xoá, không ẩn (là chỗ rơi về khi không đoán được, hoặc gắn với để dành). */
export const SYSTEM_CATS = ['khac-chi', 'khac-thu', 'tiet-kiem'];
/**
 * categories(kind, { visible }) — theo thứ tự người dùng sắp. Mặc định trả cả hạng mục ẩn (để tra tên giao dịch cũ);
 * `visible: true` chỉ trả hạng mục đang hiện (dùng cho bảng chọn và cho việc đoán hạng mục).
 */
export function categories(kind, { visible = false } = {}) {
  return state.categories.filter((c) => (!kind || c.kind === kind) && (!visible || !c.hidden));
}
export function category(id) { return state.categories.find((c) => c.id === id) || null; }
const catSlug = (s) => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
export function saveCategory(cat) {
  let id = cat.id;
  if (!id) { const base = catSlug(cat.name) || 'hang-muc'; id = base; let n = 2; while (category(id)) id = `${base}-${n++}`; }
  const c = { keywords: [], ...cat, id };
  if (c.name) c.name = String(c.name).trim().slice(0, 30);
  if (!c.kind) c.kind = 'chi';
  const i = state.categories.findIndex((x) => x.id === c.id);
  if (i >= 0) state.categories[i] = c; else state.categories.push(c);
  if (state.meta?.removedCats?.includes(c.id)) state.meta.removedCats = state.meta.removedCats.filter((x) => x !== c.id);
  persist(); return c;
}
/** Ẩn/hiện hạng mục. Hạng mục ẩn vẫn giữ giao dịch cũ, nhưng không hiện ở bảng chọn và không được đoán khi ghi. */
export function hideCategory(id, hidden = true) {
  const c = category(id);
  if (!c || (hidden && SYSTEM_CATS.includes(id))) return null;
  if (hidden) c.hidden = true; else delete c.hidden;
  persist(); return c;
}
/** Số giao dịch, khoản định kỳ, hạn mức đang dùng hạng mục (để hỏi trước khi xoá). */
export function categoryUsage(id) {
  return {
    transactions: state.transactions.filter((t) => t.categoryId === id).length,
    recurrings: state.recurrings.filter((r) => r.categoryId === id).length,
    budgets: state.budgets.filter((b) => b.scope === 'category' && b.refId === id).length,
  };
}
/**
 * Xoá hạng mục. Đang có giao dịch/định kỳ thì cần `moveTo` (id hạng mục cùng loại) để chuyển sang,
 * không thì trả { ok:false, reason:'in-use', usage } và không đổi gì.
 * Chuyển cả: giao dịch, khoản định kỳ, hạn mức (gộp vào hạn mức sẵn có của hạng mục đích), luật học, hũ của công thức tự tạo.
 * → { ok:true, moved } | { ok:false, reason: 'system'|'not-found'|'bad-target'|'in-use', usage? }
 */
export function deleteCategory(id, { moveTo = null } = {}) {
  const c = category(id);
  if (!c) return { ok: false, reason: 'not-found' };
  if (SYSTEM_CATS.includes(id)) return { ok: false, reason: 'system' };
  const usage = categoryUsage(id);
  const target = moveTo ? category(moveTo) : null;
  if (moveTo && (!target || target.id === id || target.kind !== c.kind)) return { ok: false, reason: 'bad-target' };
  if ((usage.transactions || usage.recurrings) && !target) return { ok: false, reason: 'in-use', usage };
  const to = target ? target.id : null;
  let moved = 0;
  if (to) {
    for (const t of state.transactions) if (t.categoryId === id) { t.categoryId = to; moved++; }
    for (const r of state.recurrings) if (r.categoryId === id) r.categoryId = to;
  }
  // hạn mức: có hạn mức ở hạng mục đích thì cộng dồn, không thì trỏ sang; không có đích thì bỏ
  const tb = to ? state.budgets.find((b) => b.scope === 'category' && b.refId === to) : null;
  state.budgets = state.budgets.filter((b) => {
    if (!(b.scope === 'category' && b.refId === id)) return true;
    if (!to) return false;
    if (tb) { tb.amount = (Number(tb.amount) || 0) + (Number(b.amount) || 0); return false; }
    b.refId = to; return true;
  });
  // luật học: đổi phiếu bầu sang hạng mục đích (hoặc bỏ)
  for (const r of Object.values(state.rules || {})) {
    const cnt = r?.fields?.categoryId; if (!cnt || !(id in cnt)) continue;
    if (to) cnt[to] = (cnt[to] || 0) + cnt[id];
    delete cnt[id];
  }
  for (const f of state.formulas) for (const b of f.buckets || []) {
    if (!Array.isArray(b.categoryIds) || !b.categoryIds.includes(id)) continue;
    b.categoryIds = b.categoryIds.filter((x) => x !== id);
  }
  state.categories = state.categories.filter((x) => x.id !== id);
  if (DEFAULT_CATEGORIES.some((d) => d.id === id)) state.meta.removedCats = [...new Set([...(state.meta.removedCats || []), id])];
  commit();
  return { ok: true, moved };
}
/** Sắp xếp lại: `ids` là thứ tự mới (một loại hoặc tất cả). Hạng mục không có trong ids giữ vị trí tương đối, xếp sau. */
export function reorderCategories(ids) {
  const pos = new Map((ids || []).map((x, i) => [x, i]));
  const kinds = new Set(state.categories.filter((c) => pos.has(c.id)).map((c) => c.kind));
  const inKind = state.categories.filter((c) => kinds.has(c.kind));
  const sorted = [...inKind].sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : 1e6 + inKind.indexOf(a)) - (pos.has(b.id) ? pos.get(b.id) : 1e6 + inKind.indexOf(b)));
  let k = 0;
  state.categories = state.categories.map((c) => (kinds.has(c.kind) ? sorted[k++] : c));
  persist(); return categories();
}
export function formulas() { return [...PRESET_FORMULAS, ...state.formulas]; }
export function formula(id) { return formulas().find((f) => f.id === id) || null; }
export function activeFormula() { return formula(state.settings.activeFormulaId) || PRESET_FORMULAS[1]; }
export function saveFormula(f) {
  const item = { ...clone(f), builtin: false, id: f.id && !String(f.id).startsWith('preset-') ? f.id : uid() };
  const i = state.formulas.findIndex((x) => x.id === item.id);
  if (i >= 0) state.formulas[i] = item; else state.formulas.push(item);
  persist(); return item;
}
export function deleteFormula(id) {
  state.formulas = state.formulas.filter((f) => f.id !== id);
  if (state.settings.activeFormulaId === id) state.settings.activeFormulaId = 'preset-50-30-20';
  persist();
}
export function books() { return state.books; }
export function book(id) { return state.books.find((b) => b.id === id) || null; }

// ================================================================ Thành viên
export function members({ includeArchived = false } = {}) {
  return state.members.filter((m) => includeArchived || !m.archived).sort((a, b) => (a.isSelf ? -1 : b.isSelf ? 1 : (a.order ?? 0) - (b.order ?? 0)));
}
export function member(id) { return state.members.find((m) => m.id === id) || null; }
export function self() { return member('me'); }
export function saveMember(m) {
  const cur = m.id ? member(m.id) : null;
  const item = {
    relation: 'khac', birthYear: null, icon: '👤', color: 'b' + ((state.members.length % 8) + 1), aliases: [],
    isSelf: false, archived: false, order: state.members.length, userId: null, ...(cur || {}), ...clone(m),
  };
  if (!item.id) item.id = 'm-' + uid().slice(0, 8);
  item.aliases = [...new Set((item.aliases || []).map((a) => String(a).trim().toLowerCase()).filter(Boolean))];
  if (item.id === 'me') { item.isSelf = true; item.relation = 'ban-than'; item.archived = false; }
  if (cur) Object.assign(cur, item); else state.members.push(item);
  persist(); return cur || item;
}
export function archiveMember(id) { const m = member(id); if (!m || m.isSelf) return; m.archived = true; persist(); }
export function memberAge(id, now = new Date()) { const m = member(id); return m?.birthYear ? now.getFullYear() - Number(m.birthYear) : null; }
const children = () => members().filter((m) => m.relation === 'con');

// ================================================================ Ví
export function accounts({ includeArchived = false, kind } = {}) {
  return state.accounts.filter((a) => (includeArchived || !a.archived) && (!kind || a.kind === kind)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}
export function account(id) { return state.accounts.find((a) => a.id === id) || null; }
export function saveAccount(a) {
  const cur = a.id ? account(a.id) : null;
  const kind = a.kind || cur?.kind || 'khac';
  const item = {
    icon: ACCOUNT_KINDS.find((k) => k.id === kind)?.icon || '👛', openingBalance: 0, openingDate: todayStr(),
    spendable: !NOT_SPENDABLE.includes(kind), emergency: false, archived: false, order: state.accounts.length,
    ...(cur || {}), ...clone(a), kind,
  };
  if (!item.id) item.id = 'a-' + uid().slice(0, 8);
  item.openingBalance = Math.round(Number(item.openingBalance) || 0);
  if (cur) Object.assign(cur, item); else state.accounts.push(item);
  commit(); return cur || item;
}
export function archiveAccount(id) { const a = account(id); if (!a) return; a.archived = true; commit(); }
export function balance(id, { asOf } = {}) {
  const a = account(id); if (!a) return 0;
  let b = Number(a.openingBalance) || 0;
  for (const t of state.transactions) {
    if (t.date < (a.openingDate || '0000') || (asOf && t.date > asOf)) continue;
    if (t.type === 'thu' && t.accountId === id) b += t.amount;
    else if (t.type === 'chi' && t.accountId === id) b -= t.amount;
    else if (t.type === 'de-danh') { if (t.accountId === id) b -= t.amount; if (t.toAccountId && t.toAccountId === id) b += t.amount; }
    else if (t.type === 'chuyen') { if (t.accountId === id) b -= t.amount; if (t.toAccountId === id) b += t.amount; }
    else if (t.type === 'dieu-chinh' && t.accountId === id) b += t.amount;
  }
  return b;
}
export function balances() { return Object.fromEntries(accounts().map((a) => [a.id, balance(a.id)])); }
export function spendableTotal() { return accounts().filter((a) => a.spendable).reduce((s, a) => s + balance(a.id), 0); }
export function adjustBalance(id, actual, note) {
  const diff = Math.round(Number(actual) || 0) - balance(id);
  if (!diff) return null;
  return addTransaction({ type: 'dieu-chinh', amount: diff, accountId: id, categoryId: null, note: note || 'Khớp số dư', input: 'text' }, { learn: false });
}
export function transfer({ fromId, toId, amount, date, note, goalId = null } = {}) {
  return addTransaction({ type: 'chuyen', amount: Math.abs(Number(amount) || 0), accountId: fromId, toAccountId: toId, categoryId: null, date: date || todayStr(), note: note || 'Chuyển tiền', goalId, input: 'text' }, { learn: false });
}

// ================================================================ Học từ lần trước (6.5)
const STOP = new Set(['cho', 'mua', 'tiền', 'trả', 'hết', 'ngày', 'lúc', 'ở', 'tại', 'đi', 'bằng', 'nộp', 'đóng', 'chuyển', 'vào', 'bỏ']);
const CUT_WORDS = new Set(['cho', 'ở', 'tại', 'bên', 'với', 'trên', 'biếu', 'bằng']);
const UNIT_RE = /^(\d[\d.,]*(k|tr|đ|d|củ|lít|xị)?|k|tr|triệu|nghìn|ngàn|đ|đồng|củ|lít|trăm|rưỡi|tỷ)$/;
const KNOWN_FOLD = KNOWN_PLACES.map((p) => fold(p)).sort((a, b) => b.length - a.length);

/** Khóa chuẩn hóa của ghi chú: "Mua trà sữa cho bé Na 45k" → "tra sua". */
export function noteKey(note) {
  let words = String(note || '').toLowerCase().replace(/[#,.;:!?()"“”]/g, ' ').split(/\s+/).filter(Boolean);
  const cut = words.findIndex((w, i) => i > 0 && CUT_WORDS.has(w));
  if (cut > 0) words = words.slice(0, cut);
  words = words.filter((w) => !STOP.has(w) && !UNIT_RE.test(w) && !/^\d/.test(w));
  let s = ' ' + words.map(fold).join(' ') + ' ';
  for (const p of KNOWN_FOLD) s = s.replace(' ' + p + ' ', ' ');
  for (const p of safePlaces()) s = s.replace(' ' + p + ' ', ' ');
  return s.trim().split(/\s+/).filter(Boolean).slice(0, 3).join(' ');
}
let _placesCache = { rev: -1, list: [] };
function safePlaces() { try { return state ? placesFold() : []; } catch { return []; } }
function placesFold() {
  if (_placesCache.rev !== state.rev) {
    const set = new Set(state.transactions.map((t) => t.place && fold(t.place)).filter(Boolean));
    _placesCache = { rev: state.rev, list: [...set].sort((a, b) => b.length - a.length) };
  }
  return _placesCache.list;
}
const enc = (v) => (typeof v === 'string' ? v : JSON.stringify(v));
const dec = (s) => (s === 'true' ? true : s === 'false' ? false : s === 'null' ? null : s);
function ruleKeys(tx) {
  const keys = [];
  // NT-25: để dành học theo mục tiêu, không theo chữ ("chuyển vào quỹ…" trùng nhau)
  if (tx.type === 'de-danh') return tx.goalId ? ['g:' + tx.goalId] : [];
  const nk = noteKey(tx.note || '');
  if (nk) keys.push('n:' + nk);
  if (tx.place) keys.push('p:' + fold(tx.place));
  return keys;
}
function topOf(counts) {
  let best = null, c = 0, total = 0;
  for (const [v, n] of Object.entries(counts || {})) { total += n; if (n > c) { c = n; best = v; } }
  return { best, count: c, total };
}

/** Ghi nhận lựa chọn của người dùng. before: giá trị app đoán (lúc thêm) hoặc giao dịch cũ (lúc sửa). */
export function learn(tx, before) {
  if (!tx || NON_FLOW.includes(tx.type)) return;
  learnType(tx, before);
  const keys = ruleKeys(tx); if (!keys.length) return;
  const auto = tx.auto || [];
  const now = new Date().toISOString();
  for (const key of keys) {
    const r = state.rules[key] || (state.rules[key] = { n: 0, fields: {}, updatedAt: now });
    if (!before || !before.__update) r.n++;
    r.updatedAt = now;
    for (const f of LEARNABLE) {
      if (key.startsWith('p:') && f === 'place') continue;
      if (tx.type === 'de-danh' && (f === 'forWho' || f === 'necessity' || f === 'categoryId')) continue;
      const val = tx[f];
      if (isEmpty(val)) continue;
      const counts = r.fields[f] || (r.fields[f] = {});
      const changed = before && before[f] !== undefined && enc(before[f]) !== enc(val);
      if (before?.__update && !changed) continue; // sửa: chỉ học trường đổi
      let inc = 0;
      if (!auto.includes(f)) inc = changed && (before.auto || []).includes(f) ? 2 : 1;
      else if (f !== 'tags' && topOf(counts).best === enc(val)) inc = 1; // chấp nhận "như lần trước"
      if (!inc) continue;
      if (f === 'tags') val.forEach((tg) => { counts[tg] = (counts[tg] || 0) + inc; });
      else counts[enc(val)] = (counts[enc(val)] || 0) + inc;
    }
  }
  const ks = Object.keys(state.rules);
  if (ks.length > MAX_RULES) {
    ks.sort((a, b) => String(state.rules[a].updatedAt).localeCompare(String(state.rules[b].updatedAt)))
      .slice(0, ks.length - MAX_RULES).forEach((k) => delete state.rules[k]);
  }
}

/** NT-25: học loại chi/thu/để dành khi người dùng sửa loại app đoán. Lưu ở rules['n:'+noteKey].types. */
function learnType(tx, before) {
  const nk = noteKey(tx.note || tx.raw || ''); if (!nk) return;
  const corrected = before && before.type !== undefined && before.type !== null && before.type !== tx.type;
  const key = 'n:' + nk;
  const r0 = state.rules[key];
  if (!corrected && !r0?.types) return;
  const r = r0 || (state.rules[key] = { n: 0, fields: {}, updatedAt: new Date().toISOString() });
  r.types = r.types || {};
  if (corrected) r.types[tx.type] = (r.types[tx.type] || 0) + 1;
  else if (topOf(r.types).best === tx.type) r.types[tx.type] += 1; // xác nhận loại đã học
  r.updatedAt = new Date().toISOString();
}
/** Loại đã học cho câu này ('chi'|'thu'|'de-danh') khi người dùng đã sửa ≥ 2 lần, hoặc null. */
export function learnedType(note) {
  const nk = noteKey(note || ''); if (!nk) return null;
  const t = state.rules['n:' + nk]?.types; if (!t) return null;
  const { best, count, total } = topOf(t);
  return best && count >= 2 && count / total >= 0.7 ? best : null;
}

const PARENT_RELATIONS = ['bo-me', 'ong-ba'];
function inferDefaultsIn(st, tx) {
  const patch = {}, auto = [], conf = {};
  if (tx.type !== 'chi') return { patch, auto, conf };
  const def = CATEGORY_DEFAULTS[tx.categoryId] || {};
  // NT-13: chi cho bố mẹ, ông bà là thiết yếu
  const forMem = tx.forWho ? st.members.find((m) => m.id === tx.forWho) : null;
  if (tx.necessity == null && forMem && PARENT_RELATIONS.includes(forMem.relation)) {
    patch.necessity = 'thiet-yeu'; auto.push('necessity'); conf.necessity = 0.7;
  } else if (tx.necessity == null) {
    const text = ' ' + fold(`${tx.note || ''} ${tx.raw || ''}`) + ' ';
    let kw = null;
    for (const [nec, words] of Object.entries(NECESSITY_KEYWORDS)) {
      if (words.some((w) => text.includes(' ' + fold(w) + ' ') || text.includes(' ' + fold(w)))) { kw = nec; break; }
    }
    // từ khóa chỉ ghi đè trong hạng mục linh hoạt (ăn uống, mua sắm, giải trí…), không đổi "học phí" thành mong muốn
    const v = kw && (!def.necessity || ['an-uong', 'mua-sam', 'giai-tri', 'di-lai', 'suc-khoe', 'hoc-tap', 'con-cai', 'khac-chi', 'di-cho'].includes(tx.categoryId)) ? kw : def.necessity;
    if (v && v !== 'boc-dong') { patch.necessity = v; auto.push('necessity'); conf.necessity = kw ? 0.7 : 0.5; }
  }
  if (tx.fixed == null) { patch.fixed = tx.recurringId ? true : FIXED_CATS.includes(tx.categoryId); auto.push('fixed'); conf.fixed = 0.8; }
  if (tx.planned == null && (tx.recurringId || FIXED_CATS.includes(tx.categoryId))) { patch.planned = true; auto.push('planned'); conf.planned = 0.8; }
  if (tx.forWho == null && def.forWho) {
    let v = def.forWho, c = 0.7;
    if (v === 'child') { const kids = st.members.filter((m) => m.relation === 'con' && !m.archived); v = kids.length === 1 ? kids[0].id : null; c = 0.8; }
    if (v === 'me') c = 0.3;
    if (v) { patch.forWho = v; auto.push('forWho'); conf.forWho = c; }
  }
  return { patch, auto, conf };
}
/** Mặc định theo hạng mục (6.4) cho các trường còn trống → { patch, auto, confidence }. */
export function inferDefaults(tx) { const r = inferDefaultsIn(state, tx); return { patch: r.patch, auto: r.auto, confidence: r.conf }; }

/** Gợi ý cho các trường còn trống: luật học trước (source 'history'), rồi mặc định hạng mục ('default'). */
export function suggestFor(draft = {}) {
  const patch = {}, source = {}, confidence = {};
  const keys = ruleKeys(draft);
  for (const f of LEARNABLE) {
    if (!isEmpty(draft[f])) continue;
    if (draft.type === 'de-danh' && (f === 'forWho' || f === 'necessity' || f === 'categoryId')) continue;
    for (const key of keys) {
      if (key.startsWith('p:') && f === 'place') continue;
      const r = state.rules[key]; const counts = r?.fields?.[f]; if (!counts) continue;
      if (f === 'tags') {
        const tg = Object.entries(counts).filter(([, n]) => n >= 2 && n / Math.max(1, r.n) >= 0.7).map(([t]) => t);
        if (tg.length) { patch.tags = tg; source.tags = 'history'; confidence.tags = 0.8; break; }
        continue;
      }
      const { best, count, total } = topOf(counts);
      if (f === 'categoryId' && (!category(best) || category(best).hidden)) continue; // hạng mục đã ẩn/xoá: không gợi ý
      const c = count / total;
      if (count >= 2 && c >= 0.7) { patch[f] = dec(best); source[f] = 'history'; confidence[f] = c; break; }
      // NT-25: nơi mua chỉ gợi ý khi đã chắc (≥ 2 lần, ≥ 70%) để "cà phê" không tự gắn Highlands
      if (f !== 'place' && count === 1 && total === 1) { patch[f] = dec(best); source[f] = 'history'; confidence[f] = 0.5; break; }
    }
  }
  const merged = { ...draft, ...patch };
  const d = inferDefaultsIn(state, merged);
  for (const f of d.auto) { if (patch[f] === undefined && isEmpty(draft[f])) { patch[f] = d.patch[f]; source[f] = 'default'; confidence[f] = d.conf[f]; } }
  return { patch, source, confidence };
}

/** Câu hỏi đã bỏ qua (không hỏi lại cho cùng noteKey trong 30 ngày). */
export function skipQuestion(draft, qid) {
  const nk = noteKey(draft?.note || ''); if (!nk) return;
  const r = state.rules['n:' + nk] || (state.rules['n:' + nk] = { n: 0, fields: {}, updatedAt: new Date().toISOString() });
  r.skipped = { ...(r.skipped || {}), [qid]: new Date().toISOString() };
  persist();
}
export function questionSkipped(draft, qid, now = new Date()) {
  const iso = state.rules['n:' + noteKey(draft?.note || '')]?.skipped?.[qid];
  return !!iso && (now - new Date(iso)) < 30 * 86400000;
}
/** Số lần đã học cho một trường (để UI biết đã có luật học chưa). */
export function ruleCount(draft, field) {
  let n = 0;
  for (const key of ruleKeys(draft || {})) n += topOf(state.rules[key]?.fields?.[field]).total;
  return n;
}

export function places({ q, limit = 8 } = {}) {
  const map = new Map();
  for (const t of state.transactions) {
    if (!t.place) continue;
    const k = fold(t.place);
    const e = map.get(k) || { name: t.place, count: 0, cats: {} };
    e.count++; if (t.categoryId) e.cats[t.categoryId] = (e.cats[t.categoryId] || 0) + 1;
    map.set(k, e);
  }
  const fq = q ? fold(q) : '';
  return [...map.entries()].filter(([k]) => !fq || k.includes(fq)).map(([, e]) => ({ name: e.name, count: e.count, categoryId: topOf(e.cats).best }))
    .sort((a, b) => b.count - a.count).slice(0, limit);
}
export function tags() {
  const m = {};
  state.transactions.forEach((t) => (t.tags || []).forEach((g) => { m[g] = (m[g] || 0) + 1; }));
  return Object.entries(m).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
}

// ================================================================ Giao dịch
const sortTx = (a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')) || String(b.createdAt).localeCompare(String(a.createdAt));
export function transactions(filter = {}) {
  const { from, to, type, categoryId, bookId, accountId, forWho, necessity, place, tag, recurringId, goalId, q, missing, includeTransfers = false } = filter;
  const fq = q ? fold(q) : '';
  const fp = place ? fold(place) : '';
  return state.transactions.filter((t) => {
    if (!includeTransfers && !type && NON_FLOW.includes(t.type)) return false;
    if (from && t.date < from) return false;
    if (to && t.date > to) return false;
    if (type && t.type !== type) return false;
    if (categoryId && t.categoryId !== categoryId) return false;
    if (bookId && t.bookId !== bookId) return false;
    if (accountId && t.accountId !== accountId && t.toAccountId !== accountId) return false;
    if (forWho && t.forWho !== forWho) return false;
    if (necessity && t.necessity !== necessity) return false;
    if (fp && fold(t.place) !== fp) return false;
    if (tag && !(t.tags || []).includes(tag)) return false;
    if (recurringId && t.recurringId !== recurringId) return false;
    if (goalId && t.goalId !== goalId) return false;
    if (fq && !fold(`${t.note} ${t.place || ''} ${t.raw || ''}`).includes(fq)) return false;
    if (missing) {
      if (missing === 'forWho' && !(t.type === 'chi' && !t.forWho)) return false;
      if (missing === 'necessity' && !(t.type === 'chi' && !t.necessity)) return false;
      if (missing === 'place' && t.place) return false;
      if (missing === 'category' && !(!t.categoryId || t.categoryId === 'khac-chi' || t.categoryId === 'khac-thu')) return false;
    }
    return true;
  }).sort(sortTx);
}
export function transaction(id) { return state.transactions.find((t) => t.id === id) || null; }
export function effectiveAmount(tx) { return tx?.split && tx.split.mine != null ? Number(tx.split.mine) || 0 : Number(tx?.amount) || 0; }

function guessRecurringKind(type, categoryId, name) {
  if (type === 'thu') return 'income';
  const n = fold(name);
  if (SUBSCRIPTION_HINTS.some((h) => n.includes(fold(h)))) return 'subscription';
  if (categoryId === 'bao-hiem') return 'insurance';
  if (categoryId === 'tra-no') return 'debt';
  if (categoryId === 'tiet-kiem') return 'saving';
  if (['hoa-don', 'nha-cua', 'con-cai'].includes(categoryId)) return 'bill';
  return 'other';
}

/** Tạo nguồn thu từ một giao dịch thu + repeat của parser ("nhận lương hằng tháng ngày 5"). */
export function incomeFromTx(tx, repeat) {
  const d = toDate(tx.date || todayStr());
  const freq = repeat?.freq || 'month';
  const day = repeat?.day != null ? Number(repeat.day) : freq === 'week' ? d.getDay() : d.getDate();
  const ik = INCOME_KIND_BY_CAT[tx.categoryId] || 'khac';
  return saveIncome({
    name: tx.note || incomeKindOf(ik).name, incomeKind: ik, amount: tx.amount, categoryId: tx.categoryId || incomeKindOf(ik).categoryId,
    accountId: tx.accountId, memberId: tx.forWho && tx.forWho !== 'ca-nha' ? tx.forWho : 'me', freq, interval: 1, day,
    month: freq === 'year' || freq === 'quarter' ? (repeat?.month || d.getMonth() + 1) : null, startDate: tx.date || todayStr(), endDate: null, autoLog: 'ask',
  }, { silent: true });
}
/** Tạo khoản định kỳ từ một giao dịch + repeat của parser. Khoản thu → nguồn thu (INCOME_SCHEDULE_SPEC 2.1). */
export function recurringFromTx(tx, repeat) {
  if (tx.type === 'thu') return incomeFromTx(tx, repeat);
  const d = toDate(tx.date || todayStr());
  const freq = repeat?.freq || 'month';
  const day = repeat?.day != null ? Number(repeat.day) : freq === 'week' ? d.getDay() : d.getDate();
  return saveRecurring({
    type: tx.type === 'thu' ? 'thu' : 'chi', name: tx.note || category(tx.categoryId)?.name || 'Khoản định kỳ',
    kind: guessRecurringKind(tx.type, tx.categoryId, tx.note), amount: tx.amount, amountVaries: false,
    categoryId: tx.categoryId, accountId: tx.accountId, forWho: tx.forWho || null, necessity: tx.necessity || null,
    freq, interval: 1, day, month: freq === 'year' || freq === 'quarter' ? (repeat?.month || d.getMonth() + 1) : undefined,
    startDate: tx.date || todayStr(), endDate: null, autoLog: 'ask', goalId: tx.goalId || undefined,
  }, { silent: true });
}

function applyTxSideEffects(tx) {
  // khoản thu khớp nguồn thu: đánh dấu kỳ đã nhận (nhớ giá trị cũ để hoàn lại khi xoá)
  if (tx.incomeId) {
    const inc = income(tx.incomeId);
    if (inc) {
      if (!tx.incomeDue) tx.incomeDue = closestDue(inc, tx.date) || null;
      if (tx.incomePrevDue === undefined) tx.incomePrevDue = inc.lastLoggedDue ?? null;
      if (tx.incomeDue && (!inc.lastLoggedDue || tx.incomeDue > inc.lastLoggedDue)) inc.lastLoggedDue = tx.incomeDue;
    }
  }
  // khoản định kỳ: đánh dấu kỳ gần nhất đã trả
  if (tx.recurringId) {
    const r = recurring(tx.recurringId);
    if (r) {
      const due = tx.recurringDue || cycleDue(r, tx.date) || closestDue(r, tx.date);
      if (due && (!r.lastLoggedDue || due > r.lastLoggedDue)) r.lastLoggedDue = due;
      // nợ: giảm dư nợ theo phần gốc ước tính
      const debtId = r.debtId;
      const dbt = debtId && state.debts.find((x) => x.id === debtId);
      if (dbt && tx.type === 'chi' && !tx.debtPrincipal) {
        const interest = Math.round((Number(dbt.balance) || 0) * (Number(dbt.ratePct) || 0) / 12 / 100);
        const principal = Math.max(0, Math.min(Number(dbt.balance) || 0, tx.amount - interest));
        dbt.balance = (Number(dbt.balance) || 0) - principal; dbt.balanceDate = tx.date;
        tx.debtPrincipal = principal; tx.debtId = dbt.id;
      }
    }
  }
}
function revertTxSideEffects(tx) {
  if (tx.debtId && tx.debtPrincipal) { const d = state.debts.find((x) => x.id === tx.debtId); if (d) d.balance += tx.debtPrincipal; }
  // AC-I5: xoá/sửa khoản thu đã khớp → lastLoggedDue của nguồn thu trở về như cũ
  if (tx.incomeId && tx.incomeDue) {
    const inc = income(tx.incomeId);
    if (inc && inc.lastLoggedDue === tx.incomeDue) {
      const others = state.transactions.filter((t) => t !== tx && t.id !== tx.id && t.incomeId === inc.id && t.incomeDue).map((t) => t.incomeDue);
      const cand = [tx.incomePrevDue, ...others].filter(Boolean).sort();
      inc.lastLoggedDue = cand.length ? cand[cand.length - 1] : null;
    }
  }
}

/** H4/NT-08: số tiền phải là số hữu hạn (hoặc chuỗi số thuần) > 0; riêng dieu-chinh được âm nhưng khác 0. */
function checkAmount(p) {
  const type = p.type || 'chi';
  const raw = p.amount;
  const ok = typeof raw === 'number' ? Number.isFinite(raw) : typeof raw === 'string' && /^\s*-?\d+(\.\d+)?\s*$/.test(raw);
  if (!ok) throw new TypeError('Số tiền không hợp lệ');
  const n = Math.round(Number(raw));
  if (type === 'dieu-chinh' ? n === 0 : n <= 0) throw new RangeError('Số tiền phải lớn hơn 0');
  if (!TX_TYPES.includes(type)) throw new TypeError('Loại giao dịch không hợp lệ');
  return n;
}

function buildTx(p, { guessed } = {}) {
  const s = state.settings;
  const amount = checkAmount(p);
  const explicit = new Set(Object.keys(p));
  const { repeat, ...rest } = p;
  const tx = normalizeTx({
    id: uid(), type: 'chi', amount: 0, categoryId: null, note: '', purpose: null,
    date: todayStr(), time: nowTime(), bookId: s.defaultBookId, input: 'text', raw: '',
    ...rest, accountId: rest.accountId || rest.sourceId || s.defaultAccountId, createdAt: new Date().toISOString(),
  }, s);
  tx.amount = amount;
  // ghi chú chỉ là con số ("10000000", "10 000 000đ") không phải ghi chú: để trống, không làm khóa học thói quen
  if (typeof tx.note === 'string' && /^[\s\d.,]*\d[\s\d.,]*(k|đ|d|tr|vnd|vnđ|đồng)?\s*$/i.test(tx.note)) tx.note = '';
  tx.tags = [...new Set((tx.tags || []).map((x) => String(x).toLowerCase().replace(/^#/, '')).filter(Boolean))];
  if (s.activeTag && tx.type === 'chi' && !explicit.has('tags') && !tx.tags.includes(s.activeTag)) { tx.tags.push(s.activeTag); tx.auto.push('tags'); }
  if (tx.type === 'chi' || tx.type === 'thu') {
    // khoản định kỳ: parser nghe "hằng tháng…" → tạo Recurring; nếu không thì thử khớp khoản sẵn có
    if (tx.type === 'thu' && !tx.incomeId && !tx.recurringId && repeat && repeat.freq) {
      // "nhận lương hằng tháng" → nguồn thu (không tạo Recurring khoản thu nữa)
      const inc = incomeFromTx(tx, repeat);
      tx.incomeId = inc.id; tx.incomeDue = closestDue(inc, tx.date);
    } else if (!tx.recurringId && repeat && repeat.freq) tx.recurringId = recurringFromTx(tx, repeat).id;
    else if (!tx.recurringId && !explicit.has('recurringId') && !tx.incomeId && !(tx.type === 'thu' && tx.noIncomeMatch)) { const m = matchRecurringDue(tx); if (m) { tx.recurringId = m.recurring.id; tx.recurringDue = m.due; } }
    // gợi ý cho trường còn trống (không đè trường người gọi đã truyền)
    const empty = {}; for (const f of [...LEARNABLE, 'fixed', 'planned']) if (!explicit.has(f) && isEmpty(tx[f])) empty[f] = true;
    if (Object.keys(empty).length) {
      const { patch } = suggestFor(tx);
      for (const [f, v] of Object.entries(patch)) if (empty[f]) { tx[f] = v; if (!tx.auto.includes(f)) tx.auto.push(f); }
    }
    if (!tx.categoryId) {
      tx.categoryId = tx.type === 'thu' ? 'khac-thu' : 'khac-chi';
      const d = inferDefaultsIn(state, tx);
      for (const f of d.auto) if (!explicit.has(f) && isEmpty(tx[f])) { tx[f] = d.patch[f]; tx.auto.push(f); }
    }
    if (tx.recurringId) { if (tx.fixed == null || tx.auto.includes('fixed')) tx.fixed = true; if (tx.planned == null) { tx.planned = true; if (!tx.auto.includes('planned')) tx.auto.push('planned'); } }
    // 2.7: khoản thu thực tế → khớp nguồn thu (gắn incomeId, incomeDue)
    // "Bỏ khớp" ở capture: incomeId: null + noIncomeMatch: true → không tự khớp lại
    if (tx.type === 'thu' && !tx.incomeId && !tx.recurringId && !explicit.has('incomeId') && !tx.noIncomeMatch) {
      const m = matchIncomeDue(tx);
      if (m) { tx.incomeId = m.income.id; tx.incomeDue = m.due; }
    }
  } else if (tx.type === 'de-danh') {
    if (!tx.recurringId && repeat && repeat.freq) tx.recurringId = recurringFromTx(tx, repeat).id;
    for (const f of ['forWho', 'necessity', 'place']) if (!explicit.has(f)) tx[f] = null;
  }
  // H2: khoản định kỳ theo kỳ/quý/năm → chia đều (nếu người dùng chưa đặt)
  if (tx.recurringId && !explicit.has('spreadMonths') && tx.spreadMonths == null) {
    const n = spreadMonthsOf(tx, state.recurrings);
    if (n >= 2) tx.spreadMonths = n;
  }
  { const n = Number(tx.spreadMonths); tx.spreadMonths = Number.isInteger(n) && n >= 2 && n <= 24 ? n : null; }
  tx.auto = [...new Set(tx.auto)].filter((f) => !isEmpty(tx[f]) || f === 'fixed');
  return { tx, guessed };
}

/**
 * Thêm giao dịch. opts.learn (mặc định true) — học từ lựa chọn của người dùng.
 * opts.guessed — { field: giá trị app đã đoán } để luật học biết người dùng có sửa không (+2).
 * partial.repeat = { freq, day? } (từ parser) → tạo Recurring và gắn recurringId.
 */
export function addTransaction(p, { learn: doLearn = true, guessed } = {}) {
  const { tx } = buildTx(p || {}, { guessed });
  applyTxSideEffects(tx);
  state.transactions.push(tx);
  if (doLearn) learn(tx, guessed ? { ...guessed, auto: Object.keys(guessed) } : undefined);
  persist(); return tx;
}
export function addTransactions(list, { source = 'import' } = {}) {
  const refs = new Set(state.transactions.map((t) => t.importRef).filter(Boolean));
  const out = [];
  for (const p of list || []) {
    if (!p || (p.importRef && refs.has(p.importRef))) continue;
    let tx;
    try { ({ tx } = buildTx({ input: source, ...p })); } catch { continue; } // bỏ dòng hỏng, không làm hỏng cả lô
    applyTxSideEffects(tx);
    state.transactions.push(tx); out.push(tx);
    if (tx.importRef) refs.add(tx.importRef);
  }
  if (out.length) persist();
  return out;
}
function patchTx(t, patch) {
  const before = { ...t, auto: [...(t.auto || [])], __update: true };
  const p = { ...patch };
  if (p.tags && !Array.isArray(p.tags) && typeof p.tags === 'object') {
    const cur = new Set(t.tags || []); (p.tags.add || []).forEach((x) => cur.add(x)); (p.tags.remove || []).forEach((x) => cur.delete(x)); p.tags = [...cur];
  }
  if (p.sourceId && !p.accountId) p.accountId = p.sourceId;
  if (p.accountId) p.sourceId = p.accountId;
  if ('amount' in p) p.amount = checkAmount({ type: p.type || t.type, amount: p.amount });
  const money = 'recurringId' in p || 'date' in p || 'amount' in p || 'incomeId' in p || 'incomeDue' in p;
  if (money) revertTxSideEffects(t);
  Object.assign(t, p, { updatedAt: new Date().toISOString() });
  t.auto = (t.auto || []).filter((f) => !(f in p));
  if (t.type === 'chi' && t.categoryId === 'tiet-kiem') t.type = 'de-danh';
  if (t.type === 'de-danh') { t.categoryId = 'tiet-kiem'; t.forWho = null; }
  if (money) { delete t.debtPrincipal; delete t.debtId; if ('incomeId' in p && !p.incomeId) { t.incomeDue = null; delete t.incomePrevDue; } applyTxSideEffects(t); }
  return before;
}
export function updateTransaction(id, patch, { learn: doLearn = true } = {}) {
  const t = transaction(id); if (!t) return null;
  const before = patchTx(t, patch);
  if (doLearn) learn(t, before);
  persist(); return t;
}
export function updateTransactions(ids, patch) {
  let n = 0;
  const newCat = patch && 'categoryId' in patch && patch.categoryId ? category(patch.categoryId) : null;
  for (const id of ids || []) {
    const t = transaction(id); if (!t) continue;
    // NT-24: không gán hạng mục khác loại (thu ↔ chi), để dành chỉ giữ tiet-kiem
    if (newCat && !patch.type) {
      if (t.type === 'chuyen' || t.type === 'dieu-chinh') continue;
      if (t.type === 'de-danh' ? newCat.id !== 'tiet-kiem' : newCat.kind !== t.type) continue;
    }
    const before = patchTx(t, patch); learn(t, before); n++; }
  if (n) persist();
  return n;
}
export function deleteTransaction(id) {
  const t = transaction(id);
  state.transactions = state.transactions.filter((x) => x.id !== id);
  if (t) revertTxSideEffects(t);
  persist();
}
export function deleteTransactions(ids) {
  const set = new Set(ids || []);
  const gone = state.transactions.filter((t) => set.has(t.id));
  state.transactions = state.transactions.filter((t) => !set.has(t.id));
  gone.forEach(revertTxSideEffects);
  persist();
}

// ================================================================ Định kỳ
export function recurrings({ active, kind } = {}) {
  return state.recurrings.filter((r) => (active == null || !!r.active === !!active) && (!kind || r.kind === kind));
}
export function recurring(id) { return state.recurrings.find((r) => r.id === id) || null; }
export function saveRecurring(r, { silent = false } = {}) {
  const cur = r.id ? recurring(r.id) : null;
  // khoản thu định kỳ (form cũ) → nguồn thu (INCOME_SCHEDULE_SPEC 2.1); không còn Recurring type 'thu'
  if (!cur && r.type === 'thu') {
    const { type: _t, kind: _k, forWho, ...rest } = clone(r);
    return saveIncome({ ...rest, memberId: forWho && forWho !== 'ca-nha' ? forWho : (rest.memberId || 'me'), incomeKind: rest.incomeKind || INCOME_KIND_BY_CAT[rest.categoryId] || 'khac', variable: !!rest.amountVaries }, { silent });
  }
  const item = {
    type: 'chi', name: 'Khoản định kỳ', kind: 'bill', amount: 0, amountVaries: false, categoryId: 'khac-chi',
    accountId: state.settings.defaultAccountId, forWho: null, necessity: null, freq: 'month', interval: 1, day: 1,
    startDate: todayStr(), endDate: null, remindDaysBefore: state.settings.reminders?.daysBefore ?? 2, autoLog: 'ask',
    lastLoggedDue: null, skipped: [], usage: null, usageAskedAt: null, active: true,
    ...(cur || {}), ...clone(r),
  };
  if (!item.id) item.id = 'r-' + uid().slice(0, 8);
  item.amount = Math.round(Number(item.amount) || 0);
  // day null = chưa rõ ngày (chi tính vào ngày 1, không nhắc) — chỉ khi người gọi truyền null tường minh
  item.day = item.day === null && item.freq !== 'week' && ('day' in r) ? null : Number(item.day) || (item.freq === 'week' ? 0 : 1);
  if ((item.freq === 'year' || item.freq === 'quarter') && !item.month) item.month = toDate(item.startDate).getMonth() + 1;
  if (item.freq === 'months' && !(Array.isArray(item.months) && item.months.length)) item.months = [Number(item.month) || toDate(item.startDate).getMonth() + 1];
  if (item.freq === 'once' && item.day == null) item.day = toDate(item.startDate).getDate();
  if (item.templateId === undefined) item.templateId = TEMPLATE_BY_NAME.get(fold(item.name)) || (item.kind === 'insurance' ? 'bao-hiem' : item.kind === 'debt' ? 'tra-gop' : null);
  for (const k of ['amountMin', 'amountMax']) if (item[k] === undefined) item[k] = null;
  if (cur) Object.assign(cur, item); else state.recurrings.push(item);
  if (!silent) persist();
  return cur || item;
}
export function deleteRecurring(id) {
  state.recurrings = state.recurrings.filter((r) => r.id !== id);
  state.transactions.forEach((t) => { if (t.recurringId === id) t.recurringId = null; });
  persist();
}
/** Các ngày đến hạn của r trong [from, to] — gọi lại bộ tính lịch duy nhất js/schedule.js (sửa G9). */
export function dueDates(r, from, to) { return SCH.dueDates(r, from, to); }
function handled(r, due) { return (r.lastLoggedDue && due <= r.lastLoggedDue) || (r.skipped || []).includes(due); }
function span(r) {
  if (r.freq === 'week') return 4;
  if (r.freq === 'once') return 36500;
  return Math.round(SCH.gapMonths(r) * 31 / 2) + 3;
}
function closestDue(r, date) {
  const w = span(r);
  const list = dueDates(r, addDays(date, -w), addDays(date, w));
  return list.sort((a, b) => Math.abs(dayDiff(date, a)) - Math.abs(dayDiff(date, b)))[0] || null;
}
export function nextDue(r, after) {
  if (typeof r === 'string') r = recurring(r) || income(r);
  if (!r) return null;
  return SCH.nextDue(r, after || todayStr(), (d) => handled(r, d));
}
/**
 * Khoản sắp đến hạn. Mỗi khoản báo trước max(days, remindDaysBefore) ngày (sửa G11); quá hạn ≤ 10 ngày vẫn hiện.
 * includeIncome: thêm nguồn thu (kind 'in'). Khoản chưa rõ ngày (day null) hoặc autoLog 'off' không nhắc.
 * → [{ recurring|income, source, kind: 'out'|'in', due, daysLeft, status, amount, name }]
 */
export function upcoming({ days = 7, now = new Date(), includeIncome = false } = {}) {
  const today = todayStr(now);
  const out = [];
  const push = (src, kind) => {
    if (src.active === false || src.autoLog === 'off' || (src.day === null && src.freq !== 'week')) return;
    const win = Math.max(Number(days) || 0, Number(src.remindDaysBefore) || 0);
    for (const due of dueDates(src, addDays(today, -10), addDays(today, win))) {
      if (handled(src, due)) continue;
      const daysLeft = dayDiff(today, due);
      const item = { source: src, kind, due, daysLeft, status: daysLeft < 0 ? 'qua-han' : daysLeft === 0 ? 'hom-nay' : 'sap-den', amount: Number(src.amount) || 0, name: src.name };
      if (kind === 'in') item.income = src; else item.recurring = src;
      out.push(item);
    }
  };
  for (const r of state.recurrings) if (r.type !== 'thu') push(r, 'out');
  if (includeIncome) for (const x of state.profile.incomes) push(x, 'in');
  return out.sort((a, b) => a.due.localeCompare(b.due) || (a.kind === 'in' ? -1 : 1));
}
export function logRecurring(id, { due, amount, date, accountId } = {}) {
  const r = recurring(id); if (!r) return null;
  const d = due || nextDue(r, addDays(todayStr(), -10)) || todayStr();
  const tx = addTransaction({
    type: r.type, amount: amount != null ? amount : r.amount, categoryId: r.categoryId, note: r.name,
    date: date || (d > todayStr() ? todayStr() : d), time: null, accountId: accountId || r.accountId,
    forWho: r.forWho ?? null, necessity: r.necessity ?? null, fixed: true, planned: true, recurringId: r.id,
    goalId: r.goalId || null, input: 'recurring', raw: '', recurringDue: d,
  }, { learn: false });
  if (!r.lastLoggedDue || d > r.lastLoggedDue) r.lastLoggedDue = d;
  persist(); return tx;
}
export function skipRecurring(id, due) {
  const r = recurring(id); if (!r) return;
  const d = due || nextDue(r);
  if (d && !r.skipped.includes(d)) r.skipped.push(d);
  persist();
}
/** Độ dài 1 chu kỳ (ngày, xấp xỉ). */
function cycleDays(r) {
  const iv = Math.max(1, Number(r.interval) || 1);
  if (r.freq === 'week') return 7 * iv;
  if (r.freq === 'once') return 36500;
  if (r.freq === 'months') return 366;
  return SCH.gapMonths(r) * 31 + (r.freq === 'year' || r.freq === 'quarter' ? iv : 0);
}
/**
 * NT-26: kỳ mà một khoản trả ngày `date` thuộc về: hạn đầu tiên ≥ date − 7 ngày
 * (từ sau hạn trước tới hạn này, cộng 7 ngày trễ). Kỳ đó đã trả rồi thì không khớp.
 */
function cycleDue(r, date) {
  if (!r || !date) return null;
  const current = dueDates(r, addDays(date, -7), addDays(date, cycleDays(r) + 7))[0];
  return current && !handled(r, current) ? current : null;
}
/** Khớp giao dịch nháp với khoản định kỳ → { recurring, due } hoặc null. Cùng loại, cùng hạng mục, lệch ≤ 20% (hoặc trùng tên). */
export function matchRecurringDue(draft) {
  if (!draft) return null;
  const type = draft.type === 'de-danh' ? 'chi' : draft.type;
  if (type !== 'chi' && type !== 'thu') return null;
  const cat = draft.type === 'de-danh' ? 'tiet-kiem' : draft.categoryId;
  const date = draft.date || todayStr();
  const nk = noteKey(draft.note || '');
  for (const r of state.recurrings) {
    if (!r.active || r.type !== type || r.categoryId !== cat) continue;
    const amt = Number(draft.amount) || 0;
    const amtOk = r.amount > 0 && Math.abs(amt - r.amount) <= r.amount * 0.2;
    const nameOk = nk && noteKey(r.name) === nk && (r.amountVaries || !r.amount || Math.abs(amt - r.amount) <= r.amount * 0.5);
    if (!amtOk && !nameOk) continue;
    const due = cycleDue(r, date);
    if (due) return { recurring: r, due };
  }
  return null;
}
export function matchRecurring(draft) { return matchRecurringDue(draft)?.recurring || null; }
export function runAutoLog(now = new Date()) {
  const today = todayStr(now);
  const out = [];
  for (const x of state.profile.incomes) {
    if (x.active === false || x.autoLog !== 'auto' || !(Number(x.amount) > 0)) continue;
    const from = x.lastLoggedDue ? addDays(x.lastLoggedDue, 1) : addDays(today, -60);
    for (const due of dueDates(x, from, today)) { if (!handled(x, due)) out.push(logIncome(x.id, { due, date: due })); }
  }
  for (const r of state.recurrings) {
    if (!r.active || r.autoLog !== 'auto') continue;
    const from = r.lastLoggedDue ? addDays(r.lastLoggedDue, 1) : addDays(today, -60);
    for (const due of dueDates(r, from, today)) {
      if (handled(r, due)) continue;
      out.push(logRecurring(r.id, { due, date: due }));
    }
  }
  return out;
}
const icsEsc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
const icsDate = (s) => s.replace(/-/g, '');
export function icsFor(ids = 'all') {
  const list = ids === 'all' ? recurrings({ active: true }) : (ids || []).map((id) => recurring(id) || income(id)).filter(Boolean);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kipi//Nhac han//VI', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const r of list) {
    const first = nextDue(r, r.startDate && r.startDate > todayStr() ? r.startDate : todayStr()) || r.startDate || todayStr();
    const rule = SCH.toRRule(r); // AC-I23: 'months' → FREQ=YEARLY;BYMONTH=8,1;BYMONTHDAY=10 · 'once' → không có RRULE
    const amt = r.amount ? ` · ${new Intl.NumberFormat('vi-VN').format(r.amount)}đ` : '';
    const n = Number(r.remindDaysBefore ?? 2);
    lines.push('BEGIN:VEVENT', `UID:${r.id}@jingle`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${icsDate(first)}`,
      `DTEND;VALUE=DATE:${icsDate(addDays(first, 1))}`);
    if (rule) lines.push(`RRULE:${rule}`);
    lines.push(`SUMMARY:${icsEsc(r.name + amt)}`,
      `DESCRIPTION:${icsEsc('Nhắc từ Kipi: ' + (r.type === 'thu' ? 'khoản thu' : 'khoản chi') + ' định kỳ')}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(r.name)}`, `TRIGGER:-P${n}D`, 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

// ================================================================ Nguồn thu (INCOME_SCHEDULE_SPEC §2, §5.5)
const ymOf = (d) => d.slice(0, 7);
const monthEndOf = (ym) => { const [y, m] = ym.split('-').map(Number); return `${ym}-${pad(dim(y, m - 1))}`; };
const isEnded = (x, today = todayStr()) => !!(x.endDate && x.endDate < today);
/** Danh sách nguồn thu. active: true (mặc định) = đang hoạt động; false = đã tắt/kết thúc; null = tất cả. */
export function incomes({ memberId, active = true } = {}) {
  const today = todayStr();
  return state.profile.incomes.filter((x) => {
    const on = x.active !== false && !isEnded(x, today);
    if (active != null && on !== !!active) return false;
    return !memberId || x.memberId === memberId;
  });
}
export function income(id) { return state.profile.incomes.find((x) => x.id === id) || null; }
/** Tên tự sinh: "Lương của tôi", "Lương của Tuấn", "Cho thuê chung". */
export function incomeName(incomeKind, memberId = 'me') {
  const K = incomeKindOf(incomeKind);
  const base = K.short || K.name;
  if (!memberId || memberId === 'me') return `${base} của tôi`;
  if (memberId === 'ca-nha') return `${base} chung`;
  return `${base} của ${member(memberId)?.name || 'người nhà'}`;
}
/** Thêm/sửa nguồn thu: điền mặc định theo loại (lịch, hạng mục, kind cũ, tên); commit + mirror settings.monthlyIncome. */
export function saveIncome(partial = {}, { silent = false } = {}) {
  const cur = partial.id ? income(partial.id) : null;
  const p = clone(partial);
  if (cur && p.incomeKind && p.incomeKind !== cur.incomeKind && !p.categoryId && cur.categoryId === incomeKindOf(cur.incomeKind).categoryId) p.categoryId = incomeKindOf(p.incomeKind).categoryId;
  if (cur && p.incomeKind && p.incomeKind !== cur.incomeKind && !('kind' in p)) p.kind = undefined;
  const merged = { ...(cur || {}), ...p };
  if (merged.kind === undefined) delete merged.kind;
  if ('amountVaries' in p && !('variable' in p)) merged.variable = !!p.amountVaries;
  if (!merged.name) merged.name = incomeName(merged.incomeKind || 'luong', merged.memberId || 'me');
  const item = normalizeIncome(merged, { kindSchedule: !cur, startDate: todayStr(), accountId: state.settings.defaultAccountId, remindDaysBefore: state.settings.reminders?.daysBefore ?? 2 });
  if (!item.id) item.id = 'i-' + uid().slice(0, 8);
  if (item.freq === 'months' && !(item.months || []).length) item.months = [Number(item.month) || Number((item.startDate || todayStr()).slice(5, 7))];
  if (cur) { for (const k of Object.keys(cur)) if (!(k in item)) delete cur[k]; Object.assign(cur, item); } else state.profile.incomes.push(item);
  withMirrors(state);
  if (!silent) persist();
  return cur || item;
}
/** Xoá nguồn thu: đã có giao dịch khớp → tắt (active:false) để giữ lịch sử; chưa có → xoá hẳn. */
export function deleteIncome(id) {
  const x = income(id); if (!x) return;
  if (state.transactions.some((t) => t.incomeId === id)) x.active = false;
  else state.profile.incomes = state.profile.incomes.filter((y) => y.id !== id);
  commit();
}
/** Ghi khoản thu đã nhận cho một kỳ (nút "Đã nhận") → giao dịch input 'recurring', gắn incomeId/incomeDue. */
export function logIncome(id, { due, amount, date, accountId } = {}) {
  const x = income(id); if (!x) return null;
  const d = due || nextDue(x, addDays(todayStr(), -10)) || todayStr();
  const tx = addTransaction({
    type: 'thu', amount: amount != null ? amount : x.amount, categoryId: x.categoryId, note: x.name,
    date: date || (d > todayStr() ? todayStr() : d), time: null, accountId: accountId || x.accountId || state.settings.defaultAccountId,
    forWho: x.memberId && x.memberId !== 'me' ? x.memberId : null, planned: true, incomeId: x.id, incomeDue: d, input: 'recurring', raw: '',
  }, { learn: false });
  return tx;
}
export function skipIncome(id, due) {
  const x = income(id); if (!x) return;
  const d = due || nextDue(x);
  if (d && !x.skipped.includes(d)) x.skipped.push(d);
  persist();
}
/** Cửa sổ khớp: ± 10 ngày; thưởng, lương 13, một lần: ± 30 ngày (2.7). */
const incomeWindow = (x) => (OCCASIONAL_INCOME_KINDS.includes(x.incomeKind) || x.freq === 'once' ? 30 : 10);
/** Ứng viên khớp của một khoản thu nháp, điểm giảm dần: [{ income, due, score, dist }]. */
function incomeCandidates(draft) {
  if (!draft || draft.type !== 'thu' || draft.settlesTxId) return [];
  const date = draft.date || todayStr();
  const amt = Number(draft.amount) || 0;
  const nk = noteKey(draft.note || '');
  const out = [];
  for (const x of incomes()) {
    const w = incomeWindow(x);
    const dues = dueDates(x, addDays(date, -w), addDays(date, w)).filter((d) => !handled(x, d));
    if (!dues.length) continue;
    const due = dues.sort((a, b) => Math.abs(dayDiff(date, a)) - Math.abs(dayDiff(date, b)) || a.localeCompare(b))[0];
    let score = 0;
    const lo = x.amountMin != null ? Number(x.amountMin) : null, hi = x.amountMax != null ? Number(x.amountMax) : null;
    const inRange = (lo != null || hi != null) && amt >= (lo ?? -Infinity) && amt <= (hi ?? Infinity);
    if (amt > 0 && ((x.amount > 0 && Math.abs(amt - x.amount) <= x.amount * 0.2) || inRange)) score += 3;
    if (nk && noteKey(x.name) === nk) score += 3;
    if (draft.categoryId && draft.categoryId === x.categoryId) score += 2;
    if (draft.accountId && draft.accountId === x.accountId) score += 2;
    if (draft.forWho && draft.forWho === x.memberId) score += 2;
    out.push({ income: x, due, score, dist: Math.abs(dayDiff(date, due)) });
  }
  return out.sort((a, b) => b.score - a.score || a.dist - b.dist);
}
/**
 * 2.7: khớp khoản thu thực tế với nguồn thu → { income, due } | null. Điểm ≥ 4; hòa điểm lấy hạn gần nhất;
 * vẫn hòa (cùng điểm, cùng khoảng cách) thì không tự khớp — capture hỏi "Khoản này là lương của ai?" (incomeMatchCandidates).
 */
export function matchIncomeDue(draft) {
  const c = incomeCandidates(draft).filter((x) => x.score >= 4);
  if (!c.length) return null;
  if (c[1] && c[1].score === c[0].score && c[1].dist === c[0].dist) return null;
  return { income: c[0].income, due: c[0].due };
}
/** Các nguồn thu đang hòa điểm cao nhất (≥ 4) cho khoản thu nháp — để capture hỏi "Lương của ai?". [] nếu không hòa. */
export function incomeMatchCandidates(draft) {
  const c = incomeCandidates(draft).filter((x) => x.score >= 4);
  if (c.length < 2 || c[1].score !== c[0].score || c[1].dist !== c[0].dist) return [];
  return c.filter((x) => x.score === c[0].score && x.dist === c[0].dist).map(({ income: i, due, score }) => ({ income: i, due, score }));
}
/** Thu nhập tháng: 'avg' = tính đều Σ perMonth (dùng cho hũ, %, mục tiêu); 'regular' = chỉ nguồn hằng tháng, dao động lấy mức thấp. */
export function monthlyIncome({ mode = 'avg' } = {}) {
  const inc = state.profile.incomes || [];
  return inc.length ? incomeAvgOf(inc, { mode }) : Number(state.settings.monthlyIncome) || 0;
}

// ---------------------------------------------------------------- Lịch: tháng này, lịch năm, nhóm khoản
const isOutRec = (r) => r && r.type !== 'thu' && r.active !== false;
/** Trạng thái một hạn của nguồn thu / khoản chi trong tháng (cho monthPlan). */
function dueStatus(src, kind, due, today) {
  const key = kind === 'in' ? 'incomeId' : 'recurringId', dkey = kind === 'in' ? 'incomeDue' : 'recurringDue';
  const tx = state.transactions.find((t) => t[key] === src.id && t[dkey] === due);
  if (tx) return { status: kind === 'in' ? 'da-nhan' : 'da-tra', txId: tx.id, paid: effectiveAmount(tx) };
  if ((src.skipped || []).includes(due)) return { status: 'bo-qua', txId: null, paid: 0 };
  if (src.lastLoggedDue && due <= src.lastLoggedDue) return { status: kind === 'in' ? 'da-nhan' : 'da-tra', txId: null, paid: 0 };
  return { status: due < today ? 'tre' : 'cho', txId: null, paid: 0 };
}
/**
 * Thẻ "Tháng này" (§6): thu dự kiến/đã nhận/ngoài kế hoạch, cố định dự kiến/đã trả, và từng hạn.
 * → { ym, incomeExpected, incomeReceived, incomeUnplanned, fixedExpected, fixedPaid, items: [{ source, sourceType, kind, name, due, amount, status, txId }] }
 */
export function monthPlan(ym = todayStr().slice(0, 7), now = new Date()) {
  const today = todayStr(now);
  const from = ym + '-01', to = monthEndOf(ym);
  const items = [];
  for (const x of state.profile.incomes) {
    if (x.active === false) continue;
    for (const due of dueDates(x, from, to)) items.push({ source: x, sourceType: 'income', kind: 'in', name: x.name, due, amount: Number(x.amount) || 0, ...dueStatus(x, 'in', due, today) });
  }
  for (const r of state.recurrings) {
    if (!isOutRec(r)) continue;
    for (const due of dueDates(r, from, to)) items.push({ source: r, sourceType: 'recurring', kind: 'out', name: r.name, due, amount: Number(r.amount) || 0, ...dueStatus(r, 'out', due, today) });
  }
  items.sort((a, b) => a.due.localeCompare(b.due) || (a.kind === 'in' ? -1 : 1));
  const monthTx = state.transactions.filter((t) => t.date >= from && t.date <= to);
  const real = monthTx.filter(isRealIncome);
  const sumA = (a) => a.reduce((s, t) => s + effectiveAmount(t), 0);
  return {
    ym,
    incomeExpected: items.filter((i) => i.kind === 'in' && i.status !== 'bo-qua').reduce((s, i) => s + i.amount, 0),
    incomeReceived: sumA(real.filter((t) => t.incomeId)),
    incomeUnplanned: sumA(real.filter((t) => !t.incomeId)),
    fixedExpected: items.filter((i) => i.kind === 'out' && i.status !== 'bo-qua').reduce((s, i) => s + i.amount, 0),
    fixedPaid: sumA(state.transactions.filter((t) => t.recurringId && t.recurringDue && t.recurringDue >= from && t.recurringDue <= to && t.type !== 'thu')),
    items,
  };
}
/**
 * Lịch năm "tháng nào đóng gì" (§4.6). from: 'YYYY-MM' | 'YYYY-MM-DD' | Date (mặc định tháng này). type: 'chi' | 'thu' | (cả hai).
 * → [{ ym, items: [{ source, sourceType, id, name, due, amount, kind: 'in'|'out', periodic }], totalIn, totalOut, heavy }]
 * heavy = chi theo lịch của tháng > thu theo lịch (tính trên cả thu lẫn chi, không phụ thuộc bộ lọc type).
 */
export function calendar({ from, months = 12, type } = {}) {
  let ym0 = from instanceof Date ? todayStr(from).slice(0, 7) : typeof from === 'string' && /^\d{4}-\d{2}/.test(from) ? from.slice(0, 7) : todayStr().slice(0, 7);
  const out = [];
  for (let k = 0; k < Math.max(1, Number(months) || 12); k++) {
    const ym = ymAdd(ym0, k), a = ym + '-01', b = monthEndOf(ym);
    const items = [];
    for (const x of state.profile.incomes) {
      if (x.active === false) continue;
      for (const due of dueDates(x, a, b)) items.push({ source: x, sourceType: 'income', id: x.id, name: x.name, due, amount: Number(x.amount) || 0, kind: 'in', periodic: !SCH.isMonthly(x) });
    }
    for (const r of state.recurrings) {
      if (!isOutRec(r)) continue;
      for (const due of dueDates(r, a, b)) items.push({ source: r, sourceType: 'recurring', id: r.id, name: r.name, due, amount: Number(r.amount) || 0, kind: 'out', periodic: !SCH.isMonthly(r) });
    }
    items.sort((p, q) => p.due.localeCompare(q.due) || q.amount - p.amount);
    const allIn = items.filter((i) => i.kind === 'in').reduce((s, i) => s + i.amount, 0);
    const allOut = items.filter((i) => i.kind === 'out').reduce((s, i) => s + i.amount, 0);
    const shown = type === 'chi' ? items.filter((i) => i.kind === 'out') : type === 'thu' ? items.filter((i) => i.kind === 'in') : items;
    out.push({ ym, items: shown, totalIn: type === 'chi' ? 0 : allIn, totalOut: type === 'thu' ? 0 : allOut, heavy: allOut > 0 && allOut > allIn });
  }
  return out;
}
const TEMPLATE = new Map(COMMON_FIXED.map((c) => [c.id, c]));
/** Dải 12 ô T1…T12 (số tiền theo tháng) của một nhóm khoản, tính trên 12 tháng tới kể từ hôm nay. */
function strip12(list, today = todayStr()) {
  const cells = Array.from({ length: 12 }, (_, i) => ({ month: i + 1, amount: 0, count: 0 }));
  const end = addDays(ymAdd(today.slice(0, 7), 12) + '-01', -1);
  for (const r of list) for (const d of dueDates(r, today.slice(0, 7) + '-01', end)) { const c = cells[Number(d.slice(5, 7)) - 1]; c.amount += Number(r.amount) || 0; c.count++; }
  return cells;
}
/**
 * Nhóm khoản để hiển thị gọn (§3.4). type 'chi': Recurring nhóm theo templateId (không có → nhóm 1 khoản);
 * type 'thu': nguồn thu nhóm theo người nhận (memberId).
 * → [{ key, templateId|memberId, name, icon, unit, items, count, monthly, nextDue, strip: [{month, amount, count}×12] }]
 */
export function recurringGroups({ type = 'chi', active = true, now = new Date() } = {}) {
  const today = todayStr(now);
  const map = new Map();
  if (type === 'thu') {
    for (const x of incomes({ active: active ? true : null })) {
      const key = 'm:' + (x.memberId || 'me');
      if (!map.has(key)) map.set(key, { key, memberId: x.memberId || 'me', name: memberLabel(x.memberId || 'me'), icon: member(x.memberId)?.icon || '💼', unit: 'nguồn', items: [] });
      map.get(key).items.push(x);
    }
  } else {
    for (const r of state.recurrings) {
      if (r.type === 'thu' || (active && r.active === false)) continue;
      const key = r.templateId ? 't:' + r.templateId : 'r:' + r.id;
      if (!map.has(key)) {
        const T = r.templateId ? TEMPLATE.get(r.templateId) : null;
        map.set(key, { key, templateId: r.templateId || null, name: T?.name || r.name, icon: T?.icon || category(r.categoryId)?.icon || '📌', unit: r.templateId === 'bao-hiem' || r.kind === 'insurance' ? 'hợp đồng' : 'khoản', items: [] });
      }
      map.get(key).items.push(r);
    }
  }
  return [...map.values()].map((g) => {
    const nexts = g.items.map((x) => nextDue(x, today)).filter(Boolean).sort();
    return { ...g, count: g.items.length, monthly: Math.round(g.items.reduce((s, x) => s + SCH.perMonth(x, { today }), 0)), nextDue: nexts[0] || null, strip: strip12(g.items, today) };
  });
}
/** Nhân bản khoản định kỳ ("+ Thêm hợp đồng nữa", "Nhân bản"): giữ lịch, hạng mục, nhóm; patch để đổi tên/số tiền. */
export function duplicateRecurring(id, patch = {}) {
  const r = recurring(id); if (!r) return null;
  const { id: _i, lastLoggedDue: _l, skipped: _s, usage: _u, usageAskedAt: _ua, debtId: _d, fromInsuranceId: _f, ...rest } = clone(r);
  return saveRecurring({ ...rest, lastLoggedDue: null, skipped: [], splitDismissed: true, ...clone(patch) });
}
const SPLIT_TEMPLATES = ['bao-hiem', 'hoc-phi', 'tra-gop'];
/** 3.5: khoản gộp cũ nên tách (bảo hiểm/học phí/trả góp duy nhất trong nhóm, chưa đặt tên riêng, nhà ≥ 2 người hoặc bảo hiểm ≥ 10tr). */
export function suggestSplits() {
  const people = members().length;
  const out = [];
  for (const tid of SPLIT_TEMPLATES) {
    const list = state.recurrings.filter((r) => r.type !== 'thu' && r.active !== false && r.templateId === tid);
    if (list.length !== 1) continue;
    const r = list[0];
    if (r.splitDismissed) continue;
    if (fold(r.name).trim() !== fold(TEMPLATE.get(tid)?.name || '')) continue;
    if (!(people >= 2 || (tid === 'bao-hiem' && Number(r.amount) >= 10e6))) continue;
    out.push({ recurringId: r.id, templateId: tid, reason: tid === 'bao-hiem' ? 'Nhà mình có mấy hợp đồng bảo hiểm? Tách ra để Kipi nhắc đúng ngày từng hợp đồng.' : `Tách "${r.name}" thành từng khoản để Kipi nhắc đúng ngày từng khoản.` });
  }
  return out;
}
/** "Chỉ 1 hợp đồng": không gợi ý tách khoản này nữa. */
export function dismissSplit(id) { const r = recurring(id); if (!r) return null; r.splitDismissed = true; persist(); return r; }
/** Tách khoản gộp thành n (2–9): bản gốc thành khoản 1 (giữ id, lịch sử, lastLoggedDue), thêm n − 1 bản trống cùng lịch. */
export function splitRecurring(id, n = 2) {
  const r = recurring(id); if (!r) return [];
  const k = Math.min(9, Math.max(2, Math.round(Number(n) || 2)));
  const base = TEMPLATE.get(r.templateId)?.name || r.name;
  if (fold(r.name).trim() === fold(base)) r.name = `${base} 1`;
  r.splitDismissed = true;
  const out = [r];
  for (let i = 2; i <= k; i++) {
    const { id: _i, lastLoggedDue: _l, skipped: _s, usage: _u, usageAskedAt: _ua, debtId: _d, fromInsuranceId: _f, ...rest } = clone(r);
    const c = { ...rest, id: 'r-' + uid().slice(0, 8), name: `${base} ${i}`, amount: 0, lastLoggedDue: null, skipped: [], splitDismissed: true, usage: null, usageAskedAt: null };
    state.recurrings.push(c); out.push(c);
  }
  persist();
  return out;
}

// ================================================================ Nợ, tài sản, phải thu
export function debts({ includeClosed = false } = {}) { return state.debts.filter((d) => includeClosed || !d.closed); }
export function debt(id) { return state.debts.find((d) => d.id === id) || null; }
export function saveDebt(d) {
  const cur = d.id ? debt(d.id) : null;
  const item = { direction: 'no', kind: 'khac', principal: 0, balance: 0, balanceDate: todayStr(), ratePct: 0, termMonths: null, monthlyPayment: null, dueDay: null, counterpart: null, recurringId: null, note: '', closed: false, ...(cur || {}), ...clone(d) };
  if (!item.id) item.id = 'd-' + uid().slice(0, 8);
  if (cur) Object.assign(cur, item); else state.debts.push(item);
  persist(); return cur || item;
}
export function deleteDebt(id) { state.debts = state.debts.filter((d) => d.id !== id); persist(); }
export function assets() { return state.assets; }
export function asset(id) { return state.assets.find((a) => a.id === id) || null; }
export function saveAsset(a) {
  const cur = a.id ? asset(a.id) : null;
  const item = { kind: 'khac', value: 0, valueDate: todayStr(), liquid: false, emergency: false, note: '', ...(cur || {}), ...clone(a) };
  if (!item.id) item.id = 's-' + uid().slice(0, 8);
  if (cur) Object.assign(cur, item); else state.assets.push(item);
  persist(); return cur || item;
}
export function deleteAsset(id) { state.assets = state.assets.filter((a) => a.id !== id); persist(); }
export function receivables() {
  const out = [];
  for (const t of state.transactions) {
    (t.split?.people || []).forEach((p, i) => { if (!p.settled && Number(p.amount) > 0) out.push({ txId: t.id, personIndex: i, name: p.name, amount: Number(p.amount), date: t.date }); });
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}
export function settleSplit(txId, personIndex, { accountId } = {}) {
  const t = transaction(txId); const p = t?.split?.people?.[personIndex];
  if (!p || p.settled) return null;
  p.settled = true;
  // settlesTxId: khoản nhận lại tiền chia — phân tích nên loại khỏi "thu nhập"
  return addTransaction({ type: 'thu', amount: p.amount, categoryId: 'khac-thu', note: `Nhận lại tiền chia: ${p.name}`, accountId: accountId || t.accountId, settlesTxId: t.id, input: 'text' }, { learn: false });
}
export function netWorth() {
  let assetsSum = 0, liabilities = 0, liquid = 0, emergency = 0;
  for (const a of accounts()) {
    const b = balance(a.id);
    if (b >= 0) assetsSum += b; else liabilities += -b;
    if (a.spendable) liquid += b;
    if (a.emergency) emergency += Math.max(0, b);
  }
  for (const s of state.assets) {
    const v = Number(s.value) || 0; assetsSum += v;
    if (s.liquid) liquid += v; if (s.emergency) emergency += v;
  }
  let recv = receivables().reduce((s, r) => s + r.amount, 0);
  for (const d of debts()) { if (d.direction === 'cho-vay') recv += Number(d.balance) || 0; else liabilities += Number(d.balance) || 0; }
  return { assets: assetsSum, liabilities, receivables: recv, net: assetsSum + recv - liabilities, liquid, emergency };
}

// ================================================================ Mục tiêu
function renumberGoals() { [...state.goals].sort((a, b) => (a.priority ?? 99) - (b.priority ?? 99)).forEach((g, i) => { g.priority = i + 1; }); }
export function goals({ status } = {}) { return state.goals.filter((g) => !status || g.status === status).sort((a, b) => a.priority - b.priority); }
export function goal(id) { return state.goals.find((g) => g.id === id) || null; }
export function saveGoal(g) {
  const cur = g.id ? goal(g.id) : null;
  const item = { type: 'tu-tao', title: 'Mục tiêu', icon: '🎯', priority: state.goals.length + 1, targetAmount: 0, targetDate: null, monthlyNeed: 0, startAmount: 0, linkedAccountIds: [], linkedAssetIds: [], inputs: {}, assumptions: {}, plan: null, status: 'active', createdAt: new Date().toISOString(), ...(cur || {}), ...clone(g) };
  if (!item.id) item.id = 'g-' + uid().slice(0, 8);
  if (cur) Object.assign(cur, item); else state.goals.push(item);
  if (!cur && g.priority != null) { state.goals.forEach((x) => { if (x !== item && x.priority >= item.priority) x.priority += 1; }); }
  renumberGoals(); commit(); return cur || item;
}
export function deleteGoal(id) { state.goals = state.goals.filter((g) => g.id !== id); renumberGoals(); commit(); }
export function reorderGoals(ids) {
  (ids || []).forEach((id, i) => { const g = goal(id); if (g) g.priority = i + 1; });
  const rest = goals().filter((g) => !(ids || []).includes(g.id));
  rest.forEach((g, i) => { g.priority = (ids || []).length + i + 1; });
  renumberGoals(); commit();
}
export function goalSaved(id) {
  const g = goal(id); if (!g) return 0;
  let s = Number(g.startAmount) || 0;
  for (const t of state.transactions) {
    if (t.goalId !== id) continue;
    if (t.type === 'chi' || t.type === 'chuyen' || t.type === 'de-danh') s += t.amount;
  }
  (g.linkedAccountIds || []).forEach((a) => { s += balance(a); });
  (g.linkedAssetIds || []).forEach((a) => { s += Number(asset(a)?.value) || 0; });
  return s;
}

// ================================================================ Hồ sơ
export function profile() { return state.profile; }
/**
 * Sửa Hồ sơ. `incomes` thay cả mảng (mỗi mục được điền đủ trường lịch). `insurances` (mã cũ) được chuyển ngay sang
 * Recurring kind 'insurance' — bảo hiểm chỉ còn một nơi lưu (INCOME_SCHEDULE_SPEC 3.1).
 */
export function saveProfile(patch = {}) {
  const p = clone(patch);
  state.profile = { ...state.profile, ...p };
  if (Array.isArray(p.incomes)) {
    state.profile.incomes = p.incomes.filter(isObj).map((x) => normalizeIncome(x, { accountId: state.settings.defaultAccountId, remindDaysBefore: state.settings.reminders?.daysBefore ?? 2 }));
    for (const x of state.profile.incomes) if (!x.id) x.id = 'i-' + uid().slice(0, 8);
  }
  if (Array.isArray(p.insurances) && p.insurances.length) {
    for (const ins of p.insurances) if (isObj(ins)) insuranceToRecurring(state, ins, todayStr());
    state.profile.insurances = [];
  }
  commit(); return state.profile;
}
const PROFILE_ITEMS = [
  { key: 'incomes', label: 'Thu nhập & ngày nhận', weight: 15, route: '#/profile?section=incomes', why: 'Thêm ngày nhận lương để Kipi báo trước tuần nào hụt tiền' },
  { key: 'accounts', label: 'Số dư các ví', weight: 15, route: '#/accounts', why: 'Nhập số dư để biết còn bao nhiêu tiền có thể tiêu' },
  { key: 'recurring', label: 'Khoản cố định', weight: 15, route: '#/recurring?new=1', why: 'Thêm tiền nhà, học phí… để được nhắc trước hạn' },
  { key: 'members', label: 'Thành viên gia đình', weight: 10, route: '#/members', why: 'Thêm người thân để biết chi cho ai bao nhiêu' },
  { key: 'debts', label: 'Khoản nợ', weight: 10, route: '#/profile?section=debts', why: 'Theo dõi dư nợ và tiền trả mỗi tháng' },
  { key: 'assets', label: 'Tài sản', weight: 10, route: '#/profile?section=assets', why: 'Biết tài sản ròng và quỹ dự phòng đủ mấy tháng' },
  { key: 'goals', label: 'Mục tiêu', weight: 10, route: '#/goals?new=1', why: 'Đặt mục tiêu để biết mỗi tháng cần để dành bao nhiêu' },
  { key: 'home', label: 'Nơi sống', weight: 5, route: '#/profile?section=home', why: 'Biết chi phí nhà ở để so sánh hợp lý' },
  { key: 'insurance', label: 'Bảo hiểm', weight: 5, route: '#/profile?section=insurance', why: 'Nhắc tái tục và xem ai chưa có bảo hiểm' },
  { key: 'habits', label: 'Thói quen chi tiêu', weight: 3, route: '#/profile?section=habits', why: 'Trả lời 5 câu ngắn để Kipi gợi ý hạn mức' },
  { key: 'risk', label: 'Khẩu vị rủi ro', weight: 2, route: '#/profile?section=risk', why: 'Để tính mục tiêu sát với cách bạn đầu tư' },
];
export function profileCompletion() {
  const p = state.profile;
  const done = {
    members: state.members.some((m) => !m.isSelf && !m.archived) || p.livesAlone === true,
    home: !!p.housing?.status,
    // ≥ 1 nguồn có ngày nhận, và (không có vợ/chồng, hoặc ≥ 2 nguồn, hoặc "chỉ mình tôi có thu nhập")
    incomes: incomes().some((x) => x.day != null && x.day !== '') && (!state.members.some((m) => m.relation === 'vo-chong' && !m.archived) || incomes().length >= 2 || !!p.singleEarner),
    accounts: accounts().some((a) => Number(a.openingBalance) !== 0) || !!p.accountsConfirmed,
    recurring: state.recurrings.length > 0,
    debts: state.debts.length > 0 || !!p.noDebt,
    assets: state.assets.length > 0 || !!p.noAssets,
    insurance: state.recurrings.some((r) => r.kind === 'insurance' && r.active !== false) || (p.insurances || []).length > 0 || !!p.noInsurance,
    goals: state.goals.some((g) => g.status !== 'done'),
    habits: Object.values(p.habits || {}).filter((v) => v != null).length >= 3,
    risk: !!p.riskProfile,
  };
  const items = PROFILE_ITEMS.map((it) => ({ ...it, done: !!done[it.key] }));
  const pct = items.reduce((s, it) => s + (it.done ? it.weight : 0), 0);
  return { pct, items };
}
export function snooze(key, days = 7) {
  const until = new Date(Date.now() + days * 86400000).toISOString();
  state.profile.snoozed = { ...(state.profile.snoozed || {}), [key]: until };
  persist();
}
export function isSnoozed(key, now = new Date()) { const u = state.profile.snoozed?.[key]; return !!u && new Date(u) > now; }

// ================================================================ Gợi ý theo ngữ cảnh sau khi lưu (4.4)
export function nudgeFor(tx, now = new Date()) {
  if (!tx || tx.type !== 'chi') return null;
  const recent = (k) => { const iso = state.meta.nudges?.[k]; return iso && now - new Date(iso) < 7 * 86400000; };
  const pick = (key, text, label, href) => (recent(key) ? null : { key, text, action: { label, href } });
  if (tx.categoryId === 'con-cai' && !children().length) { const n = pick('child', 'Thêm con vào thành viên để biết chi cho con bao nhiêu?', 'Thêm', '#/members?new=1&relation=con'); if (n) return n; }
  if (tx.categoryId === 'tra-no' && !state.debts.length) { const n = pick('debt', 'Theo dõi dư nợ khoản này?', 'Thêm', '#/profile?section=debts&new=1'); if (n) return n; }
  if (tx.categoryId === 'bao-hiem' && tx.amount >= 2000000 && !(state.profile.insurances || []).length && !state.recurrings.some((r) => r.kind === 'insurance')) { const n = pick('insurance', 'Thêm vào bảo hiểm đang có để được nhắc tái tục?', 'Thêm', '#/profile?section=insurance&new=1'); if (n) return n; }
  const a = account(tx.accountId);
  if (a && !Number(a.openingBalance)) {
    const cnt = state.transactions.filter((t) => t.type === 'chi' && t.accountId === a.id).length;
    if (cnt >= 3) { const n = pick('balance:' + a.id, `Nhập số dư ${a.name} để biết còn bao nhiêu?`, 'Nhập', `#/accounts?id=${encodeURIComponent(a.id)}`); if (n) return n; }
  }
  return null;
}
export function markNudge(key, now = new Date()) { state.meta.nudges = { ...(state.meta.nudges || {}), [key]: now.toISOString() }; persist(); }
export function meta() { return state.meta; }
export function saveMeta(patch = {}) { state.meta = { ...state.meta, ...patch }; persist(); return state.meta; }

// ================================================================ Ngân sách & hạn mức
export function bucketOf(categoryId, f = activeFormula()) { return f.buckets.find((b) => (b.categoryIds || []).includes(categoryId)) || null; }
/** H1.5: hũ của một giao dịch. Để dành có goalId thuộc goalIds của hũ nào thì vào hũ đó, không thì vào hũ chứa 'tiet-kiem'. */
export function bucketOfTx(tx, formula = activeFormula()) {
  if (!tx || !formula) return null;
  if (isSaving(tx)) {
    if (tx.goalId) { const g = formula.buckets.find((b) => (b.goalIds || []).includes(tx.goalId)); if (g) return g; }
    return bucketOf('tiet-kiem', formula);
  }
  return tx.categoryId ? bucketOf(tx.categoryId, formula) : null;
}
/** Hũ "để dành/quỹ": có goalIds, hoặc chứa 'tiet-kiem' mà không chứa hạng mục chi tiêu nào khác, hoặc không chứa hạng mục nào (không có khoản chi nào vào được). */
export function isSavingBucket(b) {
  if (!b) return false;
  if ((b.goalIds || []).length) return true;
  const ids = b.categoryIds || [];
  if (!ids.length) return true;
  return ids.includes('tiet-kiem') && ids.every((id) => id === 'tiet-kiem');
}
export function budgetFor(bucket, income = state.settings.monthlyIncome) {
  if (!bucket) return 0;
  return bucket.mode === 'amount' ? Number(bucket.value) || 0 : Math.round((Number(income) || 0) * (Number(bucket.value) || 0) / 100);
}
export function budgets() { return state.budgets; }
export function saveBudget(b) {
  const cur = b.id ? state.budgets.find((x) => x.id === b.id) : null;
  const item = { scope: 'category', refId: null, amount: 0, period: 'month', rollover: false, ...(cur || {}), ...clone(b) };
  if (!item.id) item.id = 'b-' + uid().slice(0, 8);
  item.amount = Math.round(Number(item.amount) || 0);
  if (cur) Object.assign(cur, item); else state.budgets.push(item);
  persist(); return cur || item;
}
export function deleteBudget(id) { state.budgets = state.budgets.filter((b) => b.id !== id); persist(); }
function budgetName(b) {
  if (b.scope === 'total') return 'Tổng chi tiêu';
  if (b.scope === 'category') return category(b.refId)?.name || 'Hạng mục';
  if (b.scope === 'member') return memberLabel(b.refId);
  if (b.scope === 'necessity') return NECESSITY.find((n) => n.id === b.refId)?.name || 'Mức cần thiết';
  if (b.scope === 'tag') return '#' + b.refId;
  return 'Hạn mức';
}
export function memberLabel(id) {
  if (id === 'me') return 'Mình';
  if (id === 'ca-nha') return 'Cả nhà';
  if (id === 'khac') return 'Người khác';
  return member(id)?.name || 'Chưa rõ';
}
function inBudget(b, t) {
  // để dành không tính vào hạn mức chi tiêu, trừ hạn mức đặt riêng cho hạng mục tiết kiệm
  if (isSaving(t)) return b.scope === 'category' && b.refId === 'tiet-kiem';
  if (t.type !== 'chi') return false;
  if (b.scope === 'total') return true;
  if (b.scope === 'category') return t.categoryId === b.refId;
  if (b.scope === 'member') return t.forWho === b.refId;
  if (b.scope === 'necessity') return t.necessity === b.refId;
  if (b.scope === 'tag') return (t.tags || []).includes(b.refId);
  return false;
}
function budgetSpent(b, ym, excludeId) {
  return state.transactions.filter((t) => t.id !== excludeId && inBudget(b, t) && (b.period === 'event' || t.date.startsWith(ym)))
    .reduce((s, t) => s + effectiveAmount(t), 0);
}
export function budgetStatus(ym = todayStr().slice(0, 7)) {
  return state.budgets.map((b) => {
    const spent = budgetSpent(b, ym);
    const limit = Number(b.amount) || 0;
    return { budget: b, name: budgetName(b), spent, limit, ratio: limit ? spent / limit : 0 };
  });
}
const ymAdd = (ym, k) => { const [y, m] = ym.split('-').map(Number); const i = y * 12 + (m - 1) + k; return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`; };
/** Giao dịch có thể có phần chia đều rơi vào tháng ym (tối đa 24 tháng trước). */
function spreadCandidates(ym) {
  const lo = ymAdd(ym, -23) + '-01', hi = ym + '-31';
  return state.transactions.filter((t) => t.date >= lo && t.date <= hi);
}
/** Tổng tháng. income = thu nhập thật (bỏ tiền chia được trả lại), expense = consume = chi tiêu thật (tiền mặt, không chia đều),
 *  saved = Σ để dành. byBucket dùng bucketOfTx + monthShare (H1.5, H2). */
export function monthSummary(ym = todayStr().slice(0, 7)) {
  const txs = state.transactions.filter((t) => t.date.startsWith(ym) && !NON_FLOW.includes(t.type));
  const f = activeFormula();
  const out = { income: 0, incomeReal: 0, settled: 0, expense: 0, consume: 0, saved: 0, byCategory: {}, byBucket: {}, byMember: {}, byNecessity: {}, fixed: 0, flexible: 0, impulse: 0 };
  f.buckets.forEach((b) => { out.byBucket[b.id] = { spent: 0, limit: budgetFor(b) }; });
  for (const t of spreadCandidates(ym)) {
    if (!isSaving(t) && !isConsume(t)) continue;
    const b = bucketOfTx(t, f); if (!b) continue;
    out.byBucket[b.id].spent += monthShare(t, ym, { recurrings: state.recurrings, eff: effectiveAmount });
  }
  Object.values(out.byBucket).forEach((x) => { x.spent = Math.round(x.spent); });
  let necTotal = 0;
  for (const t of txs) {
    const a = effectiveAmount(t);
    if (t.type === 'thu') { if (isRealIncome(t)) out.incomeReal += a; else out.settled += a; continue; }
    if (isSaving(t)) { out.saved += a; continue; }
    if (!isConsume(t)) continue;
    out.expense += a;
    out.byCategory[t.categoryId] = (out.byCategory[t.categoryId] || 0) + a;
    const who = t.forWho || 'unknown'; out.byMember[who] = (out.byMember[who] || 0) + a;
    const nec = t.necessity || 'unknown'; out.byNecessity[nec] = (out.byNecessity[nec] || 0) + a;
    if (t.necessity) necTotal += a;
    if (t.fixed) out.fixed += a; else out.flexible += a;
  }
  out.impulse = necTotal ? (out.byNecessity['boc-dong'] || 0) / necTotal : 0;
  out.income = out.incomeReal;
  out.consume = out.expense;
  return out;
}

/**
 * H3/NT-05: "Hôm nay có thể tiêu".
 * base = max(thu nhập khai báo, thu nhập thật đã ghi trong tháng); limit theo hạn mức tổng → hũ chi tiêu → thu nhập − mục tiêu.
 * spent dùng số đã chia đều (monthShare). unpaid = định kỳ chi còn tới hạn trong tháng chưa trả (khoản theo kỳ chỉ tính 1 tháng).
 */
export function spendPlan(ym = todayStr().slice(0, 7), now = new Date()) {
  const recs = state.recurrings;
  const monthTx = state.transactions.filter((t) => t.date.startsWith(ym));
  const incomeLogged = monthTx.filter(isRealIncome).reduce((a, t) => a + effectiveAmount(t), 0);
  const base = Math.max(monthlyIncome(), incomeLogged);
  const f = activeFormula();
  let limit = 0, source = 'none';
  const total = state.budgets.find((b) => b.scope === 'total' && Number(b.amount) > 0);
  if (total) { limit = Number(total.amount); source = 'budget'; }
  else if (base > 0) {
    // hũ có 'tiet-kiem' (kể cả hũ gộp như 50/30/20 'Tiết kiệm & trả nợ') không tính là tiền tiêu được
    const jars = (f?.buckets || []).filter((b) => !isSavingBucket(b) && !(b.categoryIds || []).includes('tiet-kiem')).reduce((a, b) => a + budgetFor(b, base), 0);
    if (jars > 0) { limit = jars; source = 'jars'; }
    else {
      const need = goals({ status: 'active' }).reduce((a, g) => a + (Number(g.monthlyNeed) || 0), 0);
      limit = Math.max(0, base - need); source = 'income';
    }
  }
  // chi tiêu thật đã chia đều, theo hạng mục để tìm lý do vượt
  const byCat = {};
  let spent = 0;
  for (const t of spreadCandidates(ym)) {
    if (!isConsume(t)) continue;
    const a = monthShare(t, ym, { recurrings: recs, eff: effectiveAmount });
    if (!a) continue;
    spent += a; byCat[t.categoryId] = (byCat[t.categoryId] || 0) + a;
  }
  spent = Math.round(spent);
  // định kỳ còn phải trả trong tháng
  const today = todayStr(now);
  const monthStart = ym + '-01';
  const [yy, mm] = ym.split('-').map(Number);
  const monthEnd = `${ym}-${pad(dim(yy, mm - 1))}`;
  let unpaid = 0;
  for (const r of recs) {
    if (!r.active || r.type !== 'chi' || r.categoryId === 'tiet-kiem' || !(Number(r.amount) > 0)) continue;
    const n = spreadMonthsOf({ recurringId: r.id }, recs);
    for (const d of dueDates(r, monthStart, monthEnd)) { if (!handled(r, d)) unpaid += Number(r.amount) / n; }
  }
  unpaid = Math.round(unpaid);
  const room = limit - spent - unpaid;
  let daysLeft;
  if (today.slice(0, 7) === ym) daysLeft = dayDiff(today, monthEnd) + 1;
  else daysLeft = today < monthStart ? dim(yy, mm - 1) : 0;
  const perDay = daysLeft > 0 ? Math.max(0, Math.round(room / daysLeft / 1000) * 1000) : 0;
  const over = source !== 'none' && room < 0;
  let overReason = null;
  if (over) {
    const top = Object.entries(byCat).sort((a, b) => b[1] - a[1])[0];
    if (top) overReason = { categoryId: top[0], amount: Math.round(top[1]) };
  }
  const enoughData = !(base === 0 && monthTx.filter((t) => !NON_FLOW.includes(t.type)).length < 3);
  return { base, limit, spent, unpaid, room, daysLeft, perDay, over, overReason, source, enoughData, incomeLogged };
}
export function checkLimit(tx) {
  if (!tx || tx.type !== 'chi') return null;
  const ym = (tx.date || todayStr()).slice(0, 7);
  const n = Number(tx.spreadMonths);
  const amt = Number.isInteger(n) && n >= 2 ? effectiveAmount(tx) / n : effectiveAmount(tx);
  const limits = state.budgets.filter((b) => inBudget(b, { ...tx, tags: tx.tags || [] })).map((b) => {
    const limit = Number(b.amount) || 0;
    const spentAfter = budgetSpent(b, ym, tx.id) + amt;
    return { scope: b.scope, refId: b.refId, name: budgetName(b), limit, spentAfter, remaining: limit - spentAfter, over: spentAfter > limit };
  });
  const b = bucketOf(tx.categoryId);
  if (!b) return { bucketId: null, bucketName: null, limit: 0, spentBefore: 0, spentAfter: 0, remaining: 0, over: false, noLimit: true, limits };
  const limit = budgetFor(b);
  if (!limit) return { bucketId: b.id, bucketName: b.name, limit: 0, spentBefore: 0, spentAfter: 0, remaining: 0, over: false, noLimit: true, limits };
  const spentBefore = Math.round(spreadCandidates(ym)
    .filter((t) => (isConsume(t) || isSaving(t)) && t.id !== tx.id && bucketOfTx(t)?.id === b.id)
    .reduce((s, t) => s + monthShare(t, ym, { recurrings: state.recurrings, eff: effectiveAmount }), 0));
  const spentAfter = spentBefore + amt;
  return { bucketId: b.id, bucketName: b.name, limit, spentBefore, spentAfter, remaining: limit - spentAfter, over: spentAfter > limit, limits };
}

// ================================================================ Hệ thống
export function storageInfo() {
  let chars = 0;
  try { const s = ls(); for (let i = 0; i < (s?.length || 0); i++) { const k = s.key(i); chars += k.length + (s.getItem(k) || '').length; } } catch { chars = JSON.stringify(state).length; }
  if (!chars) chars = JSON.stringify(state).length;
  return { bytes: chars * 2, pct: Math.round((chars / (5 * 1024 * 1024)) * 1000) / 10 };
}
export function snapshotMonth(ym) {
  const key = ym || todayStr().slice(0, 7);
  const nw = netWorth();
  state.snapshots[key] = { netWorth: nw.net, assets: nw.assets, liabilities: nw.liabilities, emergency: nw.emergency, at: new Date().toISOString() };
  persist(); return state.snapshots[key];
}
export function snapshots() { return state.snapshots; }

export function exportJSON() { return JSON.stringify({ app: 'jingle', exportedAt: new Date().toISOString(), ...state }, null, 2); }
/** Nhận file sao lưu v1 hoặc v2 (v1 thì di chuyển sang v2). */
/**
 * H4/NT-08: nhập an toàn. Kiểm trước, ném ImportError (tiếng Việt) nếu file hỏng; state không đổi.
 * dryRun: chỉ kiểm và đếm. Không dryRun: cất state hiện tại vào jingle:v2:before-restore rồi mới thay.
 * → { counts: { transactions, accounts, members, goals, recurrings }, dropped, warnings }
 */
export function importJSON(str, { dryRun = false } = {}) {
  let s = str;
  if (typeof str === 'string') {
    try { s = JSON.parse(str); } catch { throw new ImportError('File không đọc được: đây không phải file sao lưu của Kipi (không phải JSON).'); }
  }
  if (!isObj(s)) throw new ImportError('File sao lưu không hợp lệ: không có dữ liệu.');
  if (!Array.isArray(s.transactions)) throw new ImportError('File sao lưu không hợp lệ: thiếu danh sách giao dịch.');
  for (const k of ['accounts', 'members', 'goals', 'recurrings', 'categories']) {
    if (k in s && s[k] != null && !Array.isArray(s[k])) throw new ImportError(`File sao lưu bị hỏng: phần "${k}" sai định dạng.`);
  }
  const isV2 = s.version === 2 || Array.isArray(s.accounts) || Array.isArray(s.members);
  const src = isV2 ? s.transactions : s.transactions.map((t) => (isObj(t) ? normalizeTx(t, s.settings) : t));
  const total = src.length;
  const valid = src.filter(isValidTx).length;
  const dropped = total - valid;
  if (total > 0 && (valid === 0 || dropped / total > 0.05)) {
    throw new ImportError(`File sao lưu bị hỏng: ${dropped}/${total} giao dịch không đọc được. Dữ liệu hiện tại được giữ nguyên.`);
  }
  let next;
  try { next = withMirrors(ensureShape(isV2 ? clone(s) : migrateV1(clone(s)))); } catch { throw new ImportError('File sao lưu bị hỏng, không đọc được. Dữ liệu hiện tại được giữ nguyên.'); }
  delete next.app; delete next.exportedAt;
  const warnings = [];
  if (dropped) warnings.push(`Bỏ qua ${dropped} giao dịch bị hỏng.`);
  const counts = { transactions: next.transactions.length, accounts: next.accounts.length, members: next.members.length, goals: next.goals.length, recurrings: next.recurrings.length };
  if (dryRun) return { counts, dropped, warnings };
  try { ls()?.setItem(KEY_BEFORE_RESTORE, JSON.stringify(state)); } catch { warnings.push('Không cất được bản dữ liệu cũ để hoàn tác (bộ nhớ đầy).'); }
  state = next;
  if (!persist()) warnings.push('Chưa lưu được dữ liệu mới vào máy (bộ nhớ đầy).');
  return { counts, dropped, warnings };
}
/** Có bản dữ liệu trước lần khôi phục gần nhất không. */
export function hasRestoreBackup() { try { return !!ls()?.getItem(KEY_BEFORE_RESTORE); } catch { return false; } }
/** Hoàn tác lần khôi phục gần nhất → true nếu thành công. */
export function undoRestore() {
  let raw = null;
  try { raw = ls()?.getItem(KEY_BEFORE_RESTORE); } catch { return false; }
  if (!raw) return false;
  let s; try { s = JSON.parse(raw); } catch { return false; }
  state = withMirrors(ensureShape(s));
  const ok = persist();
  if (ok) { try { ls()?.removeItem(KEY_BEFORE_RESTORE); } catch { /* bỏ qua */ } }
  return true;
}
export function resetAll() { state = withMirrors(defaults()); persist(); }

// ---- Dữ liệu mẫu (Could): tách khóa 'jingle:demo', dữ liệu thật không bị đụng
export function isDemo() { return demo; }
export function enterDemo(data) {
  const s = typeof data === 'string' ? JSON.parse(data) : data;
  if (!s) throw new Error('Thiếu dữ liệu mẫu');
  demo = true;
  try { ls()?.setItem(KEY_DEMO_ON, '1'); } catch { /* bỏ qua */ }
  state = withMirrors(ensureShape(s.version === 2 ? clone(s) : migrateV1(s)));
  state.settings.onboarded = true;
  persist();
}
export function exitDemo() {
  demo = false;
  try { ls()?.removeItem(KEY_DEMO_ON); ls()?.removeItem(KEY_DEMO); } catch { /* bỏ qua */ }
  state = load();
  listeners.forEach((fn) => { try { fn(state); } catch (e) { console.error(e); } });
}
/** Chỉ dùng cho test: đọc lại từ localStorage. */
export function _reload() { state = load(); return state; }

export const store = {
  // bản 1
  settings, saveSettings, categories, category, saveCategory, formulas, formula, activeFormula, saveFormula, deleteFormula,
  books, book, transactions, addTransaction, updateTransaction, deleteTransaction, bucketOf, budgetFor, monthSummary, checkLimit,
  exportJSON, importJSON, resetAll, subscribe, todayStr, nowTime,
  // bản 2
  rev, transaction, addTransactions, updateTransactions, deleteTransactions, effectiveAmount, transfer,
  members, member, self, saveMember, archiveMember, memberAge, memberLabel,
  accounts, account, saveAccount, archiveAccount, balance, balances, spendableTotal, adjustBalance,
  recurrings, recurring, saveRecurring, deleteRecurring, nextDue, dueDates, upcoming, logRecurring, skipRecurring, matchRecurring, runAutoLog, icsFor, recurringFromTx,
  debts, debt, saveDebt, deleteDebt, assets, asset, saveAsset, deleteAsset, receivables, settleSplit, netWorth,
  goals, goal, saveGoal, deleteGoal, reorderGoals, goalSaved,
  profile, saveProfile, monthlyIncome, profileCompletion, snooze, isSnoozed, nudgeFor, markNudge, meta, saveMeta,
  budgets, saveBudget, deleteBudget, budgetStatus,
  suggestFor, inferDefaults, learn, places, tags, noteKey, fold, skipQuestion, questionSkipped, ruleCount,
  storageInfo, snapshotMonth, snapshots, enterDemo, exitDemo, isDemo, migrateV1,
  // đợt 2.1
  bucketOfTx, isSavingBucket, spendPlan, hasRestoreBackup, undoRestore, lastSaveError, learnedType, matchRecurringDue, isValidTx,
  // đợt 2.2
  hideCategory, deleteCategory, reorderCategories, categoryUsage, SYSTEM_CATS,
  // nhiều nguồn thu, lịch riêng từng khoản (INCOME_SCHEDULE_SPEC §5.5)
  incomes, income, incomeName, saveIncome, deleteIncome, logIncome, skipIncome, matchIncomeDue, incomeMatchCandidates, incomeFromTx,
  monthPlan, calendar, recurringGroups, splitRecurring, suggestSplits, dismissSplit, duplicateRecurring,
};
export default store;
