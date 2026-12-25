// Lớp dữ liệu duy nhất của app. Bản 1 lưu localStorage; bản 2 thay phần persist bằng Supabase
// mà không đổi API công khai bên dưới.
import { DEFAULT_CATEGORIES, DEFAULT_SOURCES, PRESET_FORMULAS } from './data/presets.js';

const KEY = 'kheochi:v1';
const listeners = new Set();

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
const clone = (o) => JSON.parse(JSON.stringify(o));
const pad = (n) => String(n).padStart(2, '0');
export const todayStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const nowTime = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

function defaults() {
  return {
    version: 1,
    settings: {
      name: '',
      monthlyIncome: 0,
      sources: clone(DEFAULT_SOURCES),
      activeFormulaId: 'preset-50-30-20',
      goal: null,
      reports: { daily: false, weekly: true, monthly: true, reviews: [3, 6, 9, 12] },
      lock: { type: 'none' },
      onboarded: false,
      defaultBookId: 'personal',
      defaultSourceId: 'ngan-hang',
    },
    categories: clone(DEFAULT_CATEGORIES),
    formulas: [],               // công thức người dùng tạo (preset nằm trong code)
    books: [{ id: 'personal', name: 'Sổ của tôi', shared: false }],
    transactions: [],
  };
}

let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    const s = JSON.parse(raw);
    const d = defaults();
    return { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) } };
  } catch (e) {
    console.warn('Không đọc được dữ liệu, dùng mặc định', e);
    return defaults();
  }
}

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('Không lưu được', e); }
  listeners.forEach((fn) => { try { fn(state); } catch (e) { console.error(e); } });
}

// ---------- Settings ----------
export function settings() { return state.settings; }
export function saveSettings(patch) { state.settings = { ...state.settings, ...patch }; persist(); return state.settings; }

// ---------- Categories ----------
export function categories(kind) { return kind ? state.categories.filter((c) => c.kind === kind) : state.categories; }
export function category(id) { return state.categories.find((c) => c.id === id) || null; }
export function saveCategory(cat) {
  const c = { keywords: [], ...cat, id: cat.id || uid() };
  const i = state.categories.findIndex((x) => x.id === c.id);
  if (i >= 0) state.categories[i] = c; else state.categories.push(c);
  persist(); return c;
}

// ---------- Formulas ----------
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

// ---------- Books ----------
export function books() { return state.books; }
export function book(id) { return state.books.find((b) => b.id === id) || null; }

// ---------- Transactions ----------
export function transactions({ from, to, type, categoryId, bookId } = {}) {
  return state.transactions
    .filter((t) => (!from || t.date >= from) && (!to || t.date <= to) && (!type || t.type === type)
      && (!categoryId || t.categoryId === categoryId) && (!bookId || t.bookId === bookId))
    .sort((a, b) => (b.date + (b.time || '')).localeCompare(a.date + (a.time || '')) || b.createdAt.localeCompare(a.createdAt));
}
export function addTransaction(p) {
  const tx = {
    id: uid(), type: 'chi', amount: 0, categoryId: null, note: '', purpose: null,
    date: todayStr(), time: nowTime(), sourceId: state.settings.defaultSourceId, bookId: state.settings.defaultBookId,
    input: 'text', raw: '', ...p, createdAt: new Date().toISOString(),
  };
  tx.amount = Math.round(Number(tx.amount) || 0);
  if (!tx.categoryId) tx.categoryId = tx.type === 'thu' ? 'khac-thu' : 'khac-chi';
  state.transactions.push(tx); persist(); return tx;
}
export function updateTransaction(id, patch) {
  const t = state.transactions.find((x) => x.id === id); if (!t) return null;
  Object.assign(t, patch); persist(); return t;
}
export function deleteTransaction(id) { state.transactions = state.transactions.filter((t) => t.id !== id); persist(); }

// ---------- Budget ----------
export function bucketOf(categoryId, f = activeFormula()) {
  return f.buckets.find((b) => b.categoryIds.includes(categoryId)) || null;
}
export function budgetFor(bucket, income = state.settings.monthlyIncome) {
  if (!bucket) return 0;
  return bucket.mode === 'amount' ? Number(bucket.value) || 0 : Math.round((Number(income) || 0) * (Number(bucket.value) || 0) / 100);
}
export function monthSummary(ym = todayStr().slice(0, 7)) {
  const txs = state.transactions.filter((t) => t.date.startsWith(ym));
  const f = activeFormula();
  const out = { income: 0, expense: 0, byCategory: {}, byBucket: {} };
  f.buckets.forEach((b) => { out.byBucket[b.id] = { spent: 0, limit: budgetFor(b) }; });
  for (const t of txs) {
    if (t.type === 'thu') { out.income += t.amount; continue; }
    out.expense += t.amount;
    out.byCategory[t.categoryId] = (out.byCategory[t.categoryId] || 0) + t.amount;
    const b = bucketOf(t.categoryId, f); if (b) out.byBucket[b.id].spent += t.amount;
  }
  return out;
}
export function checkLimit(tx) {
  if (!tx || tx.type !== 'chi') return null;
  const b = bucketOf(tx.categoryId); if (!b) return null;
  const limit = budgetFor(b); if (!limit) return { bucketId: b.id, bucketName: b.name, limit: 0, spentBefore: 0, spentAfter: 0, remaining: 0, over: false, noLimit: true };
  const ym = (tx.date || todayStr()).slice(0, 7);
  const spentBefore = state.transactions
    .filter((t) => t.type === 'chi' && t.date.startsWith(ym) && t.id !== tx.id && bucketOf(t.categoryId)?.id === b.id)
    .reduce((s, t) => s + t.amount, 0);
  const spentAfter = spentBefore + (Number(tx.amount) || 0);
  return { bucketId: b.id, bucketName: b.name, limit, spentBefore, spentAfter, remaining: limit - spentAfter, over: spentAfter > limit };
}

// ---------- Backup ----------
export function exportJSON() { return JSON.stringify({ app: 'kheo-chi', exportedAt: new Date().toISOString(), ...state }, null, 2); }
export function importJSON(str) {
  const s = JSON.parse(str);
  if (!s || !Array.isArray(s.transactions)) throw new Error('File sao lưu không hợp lệ');
  const d = defaults();
  state = { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) } };
  delete state.app; delete state.exportedAt; persist();
}
export function resetAll() { state = defaults(); persist(); }

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export const store = {
  settings, saveSettings, categories, category, saveCategory, formulas, formula, activeFormula, saveFormula, deleteFormula,
  books, book, transactions, addTransaction, updateTransaction, deleteTransaction, bucketOf, budgetFor, monthSummary, checkLimit,
  exportJSON, importJSON, resetAll, subscribe, todayStr, nowTime,
};
export default store;
