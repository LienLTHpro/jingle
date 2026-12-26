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

// ================================================================ lịch (INCOME_SCHEDULE_SPEC 2.5, 4.1, 5.1, 5.2)
// Mọi tính lịch ở Gói B đi qua `sched`: dùng js/schedule.js (Gói A) khi đã có, chưa có thì bản tại chỗ bên dưới
// (cùng quy tắc neo: có `month` thì neo theo `month`, không thì theo tháng của startDate).
let SM = null;
export const scheduleReady = import('../schedule.js').then((m) => { SM = m; return m; }).catch(() => null);
const ymOf = (s) => { const d = parseYmd(s); return d.getFullYear() * 12 + d.getMonth(); };
const dayIn = (mi, day) => ymd(new Date(Math.floor(mi / 12), mi % 12, Math.min(Math.max(1, day), daysIn(Math.floor(mi / 12), mi % 12))));
const dayOf = (s) => (s.day == null || s.day === '' ? (s.type === 'thu' ? 31 : 1) : Number(s.day) || 1);
function dueDatesLocal(s, from, to) {
  const out = [];
  if (!s || !from || !to || from > to) return out;
  const start = s.startDate || '0000-01-01';
  const lo = from < start ? start : from;
  const hi = s.endDate && s.endDate < to ? s.endDate : to;
  if (lo > hi) return out;
  const iv = Math.max(1, Number(s.interval) || 1);
  if (s.freq === 'once') return s.startDate && s.startDate >= lo && s.startDate <= hi ? [s.startDate] : [];
  if (s.freq === 'week') {
    let d = lo; let g = 0;
    while (parseYmd(d).getDay() !== (Number(s.day) || 0) % 7 && g++ < 7) d = addDays(d, 1);
    const s0 = parseYmd(start === '0000-01-01' ? lo : start);
    for (; d <= hi; d = addDays(d, 7)) if (Math.floor(Math.round((parseYmd(d) - s0) / 864e5) / 7) % iv === 0) out.push(d);
    return out;
  }
  const days = (Array.isArray(s.days) && s.days.length ? s.days : [dayOf(s)]).map(Number);
  const mLo = ymOf(lo) - 1, mHi = ymOf(hi);
  let ok;
  if (s.freq === 'months') { const ms = (s.months || []).map(Number); ok = (mi) => ms.includes(mi % 12 + 1); }
  else {
    const step = s.freq === 'quarter' ? 3 * iv : s.freq === 'year' ? 12 * iv : iv;
    const sd = parseYmd(start === '0000-01-01' ? lo : start);
    const anchor = s.month ? sd.getFullYear() * 12 + Number(s.month) - 1 : sd.getFullYear() * 12 + sd.getMonth();
    ok = (mi) => (((mi - anchor) % step) + step) % step === 0;
  }
  for (let mi = mLo; mi <= mHi; mi++) {
    if (!ok(mi)) continue;
    for (const d of days) { const x = dayIn(mi, d); if (x >= lo && x <= hi && !out.includes(x)) out.push(x); }
  }
  return out.sort();
}
const handledLocal = (s, due) => (s.lastLoggedDue && due <= s.lastLoggedDue) || (s.skipped || []).includes(due);
function perMonthLocal(s) {
  if (!s || s.active === false) return 0;
  if (s.endDate && s.endDate < ymd(new Date())) return 0;
  const a = Number(s.amount) || 0, iv = Math.max(1, Number(s.interval) || 1);
  switch (s.freq) {
    case 'week': return a * 52 / 12 / iv;
    case 'quarter': return a / 3 / iv;
    case 'year': return a / 12 / iv;
    case 'months': return a * (s.months || []).length / 12;
    case 'once': return 0;
    default: return a * (Array.isArray(s.days) && s.days.length ? s.days.length : 1) / iv;
  }
}
export const MONTHS_VN = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'];
const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
/** Các tháng (1–12) có hạn của lịch trong một năm bất kỳ (cho dòng xem trước, dải 12 ô). */
export function monthsOfSchedule(s) {
  if (!s) return [];
  if (s.freq === 'months') return [...new Set((s.months || []).map(Number))].sort((a, b) => a - b);
  if (s.freq === 'once') return s.startDate ? [Number(s.startDate.slice(5, 7))] : [];
  if (s.freq === 'week') return MONTHS_VN.map((_, i) => i + 1);
  const iv = Math.max(1, Number(s.interval) || 1);
  const step = s.freq === 'quarter' ? 3 * iv : s.freq === 'year' ? 12 * iv : iv;
  if (step === 1) return MONTHS_VN.map((_, i) => i + 1);
  if (step > 12) return [Number(s.month) || (s.startDate ? Number(s.startDate.slice(5, 7)) : 1)];
  const m0 = Number(s.month) || (s.startDate ? Number(s.startDate.slice(5, 7)) : 1);
  const out = []; for (let m = m0; out.length < 12 / step; m += step) out.push(((m - 1) % 12) + 1);
  return out.sort((a, b) => a - b);
}
function scheduleLabelLocal(s) {
  if (!s) return '';
  const d = dayOf(s);
  const dd = (x) => (Number(x) >= 31 ? 'cuối tháng' : `ngày ${x}`);
  const dm2 = (x, m) => `${Number(x) >= 31 ? 'cuối' : x}/${m}`;
  const iv = Math.max(1, Number(s.interval) || 1);
  const noDay = s.day == null || s.day === '';
  switch (s.freq) {
    case 'once': return s.startDate ? `Một lần · ${s.startDate.slice(8, 10)}/${s.startDate.slice(5, 7)}/${s.startDate.slice(0, 4)}` : 'Một lần';
    case 'week': return `Hằng tuần · ${WD[(Number(s.day) || 0) % 7]}`;
    case 'year': return `Hằng năm · ${noDay ? `T${s.month || 1}` : dm2(d, s.month || 1)}`;
    case 'quarter': return `Hằng quý · ${monthsOfSchedule(s).map((m) => `T${m}`).join(', ')}${noDay ? '' : ` · ${dd(d)}`}`;
    case 'months': { const ms = monthsOfSchedule(s); return `Theo tháng · ${noDay ? ms.map((m) => `T${m}`).join(', ') : ms.map((m) => dm2(d, m)).join(', ')}`; }
    default:
      if (Array.isArray(s.days) && s.days.length > 1) return `2 lần/tháng · ${s.days.join(', ')}`;
      if (iv === 6) return `Mỗi kỳ · ${monthsOfSchedule(s).map((m) => `T${m}`).join(', ')}${noDay ? '' : ` · ${dd(d)}`}`;
      if (iv > 1) return `Mỗi ${iv} tháng · ${monthsOfSchedule(s).map((m) => `T${m}`).join(', ')}`;
      return noDay ? 'Hằng tháng' : `Hằng tháng · ${dd(d)}`;
  }
}
/** Cổng lịch dùng chung: ưu tiên js/schedule.js (Gói A), dự phòng bản tại chỗ. */
const viaSM = (k, fb) => (...a) => (SM && typeof SM[k] === 'function' ? SM[k](...a) : fb(...a));
export const sched = {
  dueDates: viaSM('dueDates', dueDatesLocal),
  nextDue: viaSM('nextDue', (s, after = ymd(new Date()), handled = (x) => handledLocal(s, x)) => {
    if (!s || s.active === false) return null;
    return dueDatesLocal(s, after, addDays(after, 800)).find((d) => !handled(d)) || null;
  }),
  perMonth: viaSM('perMonth', perMonthLocal),
  label: viaSM('scheduleLabel', scheduleLabelLocal),
  gapMonths: viaSM('gapMonths', (s, due) => {
    if (!s || s.freq === 'once') return 1;
    const nx = dueDatesLocal({ ...s, startDate: addDays(due, 1), endDate: null }, addDays(due, 1), addDays(due, 800))[0];
    return nx ? Math.max(1, ymOf(nx) - ymOf(due)) : 1;
  }),
};
/** Bình quân tháng của khoản chi (4.1). Giữ tên cũ cho settings.js. */
export const monthlyOf = (r) => sched.perMonth(r);
export const freqLabel = (r) => sched.label(r);
/** Hạn đầu tiên ≥ after (giữ tên cũ). */
export const nextDueLocal = (r, after = ymd(new Date())) => sched.nextDue(r, after);
/** Chu kỳ khoản cố định (bản 2.2, giữ cho mã cũ): kỳ học = {freq:'month', interval:6}. */
export const FIXED_FREQS = [
  { id: 'month', name: 'Hằng tháng', rec: { freq: 'month', interval: 1 } },
  { id: 'ky', name: 'Mỗi kỳ (6 tháng)', rec: { freq: 'month', interval: 6 } },
  { id: 'quarter', name: 'Hằng quý', rec: { freq: 'quarter', interval: 1 } },
  { id: 'year', name: 'Hằng năm', rec: { freq: 'year', interval: 1 } },
];
export const fixedFreqOf = (r) => (r?.freq === 'year' ? 'year' : r?.freq === 'quarter' ? 'quarter' : r?.freq === 'month' && Number(r.interval) === 6 ? 'ky' : 'month');
/** Trường lịch theo chu kỳ cũ (giữ cho mã cũ). Quy tắc neo mới: neo theo `month`, startDate = hôm nay. */
export function fixedSchedule(freqId, day, month, now = new Date()) {
  const f = FIXED_FREQS.find((x) => x.id === freqId) || FIXED_FREQS[0];
  const out = { ...f.rec, day: Math.min(31, Math.max(1, Number(day) || 1)), month: null, startDate: ymd(now) };
  if (f.id !== 'month') out.month = Math.min(12, Math.max(1, Number(month) || now.getMonth() + 1));
  return out;
}

// ---------------------------------------------------------------- bộ chọn lịch dùng chung (2.5)
/** Các lựa chọn tần suất. compact = hiện sẵn ở bản gọn (khởi tạo), còn lại sau "Khác". */
export const FREQ_OPTIONS = [
  { id: 'month', name: 'Hằng tháng', compact: true },
  { id: 'quarter', name: 'Hằng quý', compact: true },
  { id: 'ky', name: 'Mỗi kỳ (6 tháng)', compact: true },
  { id: 'year', name: 'Hằng năm', compact: true },
  { id: 'months', name: 'Theo tháng', compact: true },
  { id: 'twice', name: '2 lần/tháng' },
  { id: 'everyN', name: 'Mỗi N tháng' },
  { id: 'once', name: 'Một lần' },
  { id: 'week', name: 'Hằng tuần', weekOnly: true },
];
/** Lịch → id lựa chọn. */
export function freqIdOf(s) {
  if (!s) return 'month';
  if (['once', 'week', 'months', 'quarter', 'year'].includes(s.freq)) return s.freq;
  if (Array.isArray(s.days) && s.days.length > 1) return 'twice';
  const iv = Number(s.interval) || 1;
  return iv === 6 ? 'ky' : iv > 1 ? 'everyN' : 'month';
}
const SCHED_KEYS = ['freq', 'interval', 'day', 'days', 'month', 'months', 'startDate', 'endDate'];
/** Lấy riêng các trường lịch của một khoản. */
export const pickSchedule = (x = {}) => Object.fromEntries(SCHED_KEYS.map((k) => [k, x[k] ?? null]));
/** id lựa chọn + ô phụ → Schedule. */
export function toSchedule(id, f = {}, now = new Date()) {
  const clampD = (v, dflt) => { const n = parseInt(v, 10); return n >= 1 && n <= 31 ? n : dflt; };
  const clampM = (v) => { const n = parseInt(v, 10); return n >= 1 && n <= 12 ? n : now.getMonth() + 1; };
  const day = f.day === null ? null : clampD(f.day, 1);
  const today = ymd(now);
  const startDate = f.startDate && f.startDate <= today ? f.startDate : today;
  const base = { interval: 1, day, days: null, month: null, months: null, startDate, endDate: f.endDate || null };
  switch (id) {
    case 'twice': { const a = clampD(f.day, 5), b = clampD(f.day2, 20); const ds = [...new Set([a, b])].sort((x, y) => x - y); return { ...base, freq: 'month', day: ds[0], days: ds.length > 1 ? ds : null }; }
    case 'quarter': return { ...base, freq: 'quarter', month: ((clampM(f.month) - 1) % 3) + 1 };
    case 'ky': return { ...base, freq: 'month', interval: 6, month: clampM(f.month) };
    case 'year': return { ...base, freq: 'year', month: clampM(f.month) };
    case 'months': { const ms = [...new Set((f.months || []).map(Number).filter((m) => m >= 1 && m <= 12))].sort((a, b) => a - b); return { ...base, freq: 'months', months: ms.length ? ms : [clampM(f.month)] }; }
    case 'everyN': { const n = Math.min(24, Math.max(2, parseInt(f.n, 10) || 2)); return { ...base, freq: 'month', interval: n, month: clampM(f.month) }; }
    case 'once': { const d = /^\d{4}-\d{2}-\d{2}$/.test(f.date || '') ? f.date : today; return { ...base, freq: 'once', day: Number(d.slice(8, 10)), startDate: d, endDate: null }; }
    case 'week': return { ...base, freq: 'week', day: Math.min(6, Math.max(0, parseInt(f.wday, 10) || 0)) };
    default: return { ...base, freq: 'month' };
  }
}
/** Ô phụ từ một Schedule (để vẽ lại bộ chọn). */
function fieldsOf(s = {}) {
  const ms = monthsOfSchedule(s);
  return {
    day: s.day == null ? '' : (Array.isArray(s.days) && s.days.length ? s.days[0] : s.day), day2: Array.isArray(s.days) && s.days.length > 1 ? s.days[1] : 20,
    month: s.month || (s.freq === 'months' ? ms[0] : null) || (s.startDate ? Number(s.startDate.slice(5, 7)) : null),
    months: s.freq === 'months' ? (s.months || []).map(Number) : [],
    n: Number(s.interval) > 1 ? Number(s.interval) : 4, date: s.freq === 'once' ? s.startDate : '', wday: s.freq === 'week' ? Number(s.day) || 0 : 1,
    startDate: s.startDate || null, endDate: s.endDate || null,
  };
}
const fmtDMY = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '');
export { fmtDMY };
/**
 * Gắn bộ chọn lịch vào `box`. opts: { compact, week, type:'thu'|'chi', name, onChange(schedule), dayChips }.
 * Trả { get(): Schedule, set(schedule) }. Luôn có dòng "Kỳ tới"; kỳ tới > 300 ngày thì hỏi lại 1 chạm (G10).
 */
export function mountSchedulePicker(box, initial, opts = {}) {
  const uid = `sp${Math.random().toString(36).slice(2, 7)}`;
  let fid = freqIdOf(initial);
  if (fid === 'week' && !opts.week) fid = 'month';
  const f = fieldsOf(initial || {});
  let more = !opts.compact || !FREQ_OPTIONS.find((o) => o.id === fid)?.compact;
  let confirmed = false;
  const get = () => ({ ...toSchedule(fid, { ...f, day: f.day === '' || f.day == null ? (opts.type === 'thu' ? null : 1) : f.day }), ...(opts.keepStart && initial?.startDate && fid !== 'once' ? { startDate: initial.startDate } : {}) });
  const nm = esc(opts.name || 'khoản này');
  const dayChips = opts.dayChips || null;
  const monthChips = (sel, multi, only) => `<div class="chips sp-months${only ? ' sp-months--3' : ''}" role="group" aria-label="Tháng" data-sp-months ${multi ? 'data-multi' : ''}>${MONTHS_VN.slice(0, only || 12).map((t, i) => `<button type="button" class="chip chip--sm" data-m="${i + 1}" aria-pressed="${multi ? sel.includes(i + 1) : Number(sel) === i + 1}">${t}</button>`).join('')}</div>`;
  const dayInput = (key, val, label) => `<label class="sp-lbl">${esc(label)}<input class="input sp-day" data-sp="${key}" inputmode="numeric" maxlength="2" placeholder="1–31" value="${esc(val ?? '')}" aria-label="${esc(label)} ${nm}"></label>`;
  function detail() {
    switch (fid) {
      case 'twice': return `<div class="sp-row">${dayInput('day', f.day || 5, 'Ngày 1')}${dayInput('day2', f.day2 || 20, 'Ngày 2')}</div>`;
      case 'quarter': return `<p class="sp-cap">Tháng đóng đầu tiên trong quý</p>${monthChips(((Number(f.month) || 1) - 1) % 3 + 1, false, 3)}<div class="sp-row">${dayInput('day', f.day, 'Ngày')}</div>`;
      case 'ky': case 'year': return `<p class="sp-cap">${fid === 'year' ? 'Tháng đóng' : 'Một tháng đóng (Kipi tự tính tháng kia)'}</p>${monthChips(f.month, false)}<div class="sp-row">${dayInput('day', f.day, 'Ngày')}</div>`;
      case 'months': return `<p class="sp-cap">Chọn các tháng đóng</p>${monthChips(f.months.length ? f.months : [Number(f.month) || new Date().getMonth() + 1], true)}<div class="sp-row">${dayInput('day', f.day, 'Ngày')}</div>`;
      case 'everyN': return `<div class="sp-row"><label class="sp-lbl">Mỗi<input class="input sp-day" data-sp="n" inputmode="numeric" maxlength="2" value="${esc(f.n)}" aria-label="Số tháng mỗi kỳ"> tháng</label>${dayInput('day', f.day, 'Ngày')}</div><p class="sp-cap">Tháng đóng gần nhất</p>${monthChips(f.month, false)}`;
      case 'once': return `<div class="sp-row"><label class="sp-lbl sp-lbl--date">Ngày<input class="input" type="date" data-sp="date" value="${esc(f.date || ymd(new Date()))}" aria-label="Ngày ${nm}"></label></div>`;
      case 'week': return `<div class="chips" data-sp-wday role="group" aria-label="Vào thứ">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<button type="button" class="chip chip--sm" data-w="${d}" aria-pressed="${Number(f.wday) === d}">${WD[d]}</button>`).join('')}</div>`;
      default:
        if (dayChips) return `<div class="chips sp-days" data-sp-days role="group" aria-label="Ngày">${dayChips.map((d) => `<button type="button" class="chip chip--sm" data-d="${d}" aria-pressed="${Number(f.day) === d}">Ngày ${d}</button>`).join('')}<input class="input sp-day sp-day--other" data-sp="day" inputmode="numeric" maxlength="2" placeholder="Khác" value="${dayChips.includes(Number(f.day)) ? '' : esc(f.day ?? '')}" aria-label="Ngày khác ${nm}"></div>`;
        return `<div class="sp-row">${dayInput('day', f.day, 'Ngày')}</div>`;
    }
  }
  function preview() {
    const s = get();
    const nx = sched.nextDue({ ...s, type: opts.type }, ymd(new Date()), () => false);
    const far = nx && (parseYmd(nx) - parseYmd(ymd(new Date()))) / 864e5 > 300 && !confirmed;
    return `<span class="sp-prev__lbl">${esc(sched.label({ ...s, type: opts.type }))}</span>${nx ? `<span class="sp-prev__next">Kỳ tới: <b>${fmtDMY(nx)}</b></span>` : ''}
      ${far ? `<span class="sp-ask" role="group" aria-label="Xác nhận kỳ tới">Kỳ tới là ${fmtDMY(nx)}, đúng không? <button type="button" class="chip chip--sm" data-sp-ok>Đúng</button><button type="button" class="chip chip--sm" data-sp-chg>Đổi tháng</button></span>` : ''}`;
  }
  function draw() {
    const shown = FREQ_OPTIONS.filter((o) => (o.weekOnly ? opts.week : true) && (more || o.compact || o.id === fid));
    box.innerHTML = `<div class="sp" data-sp-root>
      <div class="chips sp-freq" role="group" aria-label="Tần suất ${nm}">${shown.map((o) => `<button type="button" class="chip chip--sm" data-fq="${o.id}" aria-pressed="${o.id === fid}">${esc(o.name)}</button>`).join('')}
        ${!more ? '<button type="button" class="chip chip--sm chip--ghost" data-sp-more>Khác…</button>' : ''}</div>
      <div class="sp-detail">${detail()}</div>
      <p class="sp-prev" data-sp-prev aria-live="polite">${preview()}</p></div>`;
  }
  const changed = () => { const p = box.querySelector('[data-sp-prev]'); if (p) p.innerHTML = preview(); opts.onChange?.(get()); };
  box.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-sp-more]')) { more = true; draw(); return; }
    const fq = t.closest('[data-fq]');
    if (fq) { if (fq.dataset.fq !== fid) { fid = fq.dataset.fq; confirmed = false; if (!f.month) f.month = new Date().getMonth() + 1; if (fid === 'months' && !f.months.length) f.months = [Number(f.month)]; draw(); opts.onChange?.(get()); } return; }
    const m = t.closest('[data-m]');
    if (m) {
      const v = Number(m.dataset.m); const grp = m.parentElement;
      if (grp.hasAttribute('data-multi')) { const on = m.getAttribute('aria-pressed') !== 'true'; if (!on && f.months.length <= 1) return; m.setAttribute('aria-pressed', String(on)); f.months = on ? [...f.months, v] : f.months.filter((x) => x !== v); if (!f.months.length) f.months = [v]; }
      else { grp.querySelectorAll('[data-m]').forEach((x) => x.setAttribute('aria-pressed', String(x === m))); f.month = v; }
      confirmed = false; changed(); return;
    }
    const d = t.closest('[data-d]');
    if (d) { f.day = Number(d.dataset.d); box.querySelectorAll('[data-d]').forEach((x) => x.setAttribute('aria-pressed', String(x === d))); const o = box.querySelector('.sp-day--other'); if (o) o.value = ''; changed(); return; }
    const w = t.closest('[data-w]');
    if (w) { f.wday = Number(w.dataset.w); box.querySelectorAll('[data-w]').forEach((x) => x.setAttribute('aria-pressed', String(x === w))); changed(); return; }
    if (t.closest('[data-sp-ok]')) { confirmed = true; changed(); return; }
    if (t.closest('[data-sp-chg]')) { box.querySelector('[data-sp-months] [aria-pressed="true"]')?.focus(); box.querySelector('[data-sp-months]')?.classList.add('is-hl'); return; }
  });
  box.addEventListener('input', (e) => {
    const k = e.target.dataset?.sp; if (!k) return;
    f[k] = e.target.value;
    if (k === 'day' && box.querySelector('[data-sp-days]')) { const n = parseInt(e.target.value, 10); box.querySelectorAll('[data-d]').forEach((x) => x.setAttribute('aria-pressed', String(Number(x.dataset.d) === n))); }
    changed();
  });
  draw();
  return {
    get,
    set(s) { fid = freqIdOf(s); Object.assign(f, fieldsOf(s)); draw(); },
    /** Thêm 'ngày bắt đầu/kết thúc' từ ngoài vào. */
    setRange(startDate, endDate) { f.startDate = startDate || f.startDate; f.endDate = endDate || null; },
  };
}

// ---------------------------------------------------------------- lịch hạn (dự phòng; store v2 có nextDue/upcoming/icsFor)
function upcomingLocal(list, { days = 7, now = new Date() } = {}) {
  const today = ymd(now), lo = addDays(today, -10), out = [];
  for (const r of list) {
    if (r.active === false) continue;
    const hi = addDays(today, Math.max(days, Number(r.remindDaysBefore) || 0));
    for (const due of sched.dueDates(r, lo, hi)) {
      if (handledLocal(r, due)) continue;
      const daysLeft = Math.round((parseYmd(due) - parseYmd(today)) / 864e5);
      out.push({ recurring: r, due, daysLeft, kind: r.type === 'thu' ? 'in' : 'out', status: daysLeft < 0 ? 'qua-han' : daysLeft === 0 ? 'hom-nay' : 'sap-den' });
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
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kipi//Nhac han//VI', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Kipi – nhắc hạn'];
  for (const r of list) {
    const first = sched.nextDue(r, ymd(now)); if (!first) continue;
    const day = Number(r.day) || 1, iv = Math.max(1, Number(r.interval) || 1);
    const bmd = Array.isArray(r.days) && r.days.length ? r.days.join(',') : day >= 31 ? -1 : day;
    let rule = null;
    if (SM && typeof SM.toRRule === 'function') rule = SM.toRRule(r) || null;
    else if (r.freq === 'once') rule = null;
    else if (r.freq === 'week') rule = `FREQ=WEEKLY${iv > 1 ? `;INTERVAL=${iv}` : ''};BYDAY=${BYDAY[day % 7]}`;
    else if (r.freq === 'months') rule = `FREQ=YEARLY;BYMONTH=${(r.months || []).join(',')};BYMONTHDAY=${bmd}`;
    else if (r.freq === 'year') rule = `FREQ=YEARLY${iv > 1 ? `;INTERVAL=${iv}` : ''};BYMONTH=${Number(r.month) || 1};BYMONTHDAY=${bmd}`;
    else if (r.freq === 'quarter') rule = `FREQ=MONTHLY;INTERVAL=${3 * iv};BYMONTHDAY=${bmd}`;
    else rule = `FREQ=MONTHLY${iv > 1 ? `;INTERVAL=${iv}` : ''};BYMONTHDAY=${bmd}`;
    if (rule && r.endDate && !/UNTIL=/.test(rule)) rule += `;UNTIL=${icsDate(r.endDate)}`;
    const amt = Number(r.amount) ? ` · ${new Intl.NumberFormat('vi-VN').format(r.amount)}đ` : '';
    const before = Math.max(0, Number(r.remindDaysBefore ?? 2));
    lines.push('BEGIN:VEVENT', `UID:${r.id}@jingle`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${icsDate(first)}`,
      `DTEND;VALUE=DATE:${icsDate(addDays(first, 1))}`, ...(rule ? [`RRULE:${rule.replace(/^RRULE:/, '')}`] : []), `SUMMARY:${icsEsc((r.type === 'thu' ? '💰 ' : '🔔 ') + r.name + amt)}`,
      `DESCRIPTION:${icsEsc('Nhắc từ Kipi. Mở app để bấm "Đã trả".')}`, 'TRANSP:TRANSPARENT',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(r.name)}`, `TRIGGER:-P${before}D`, 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------- nguồn thu (2.2, 2.3) và nhóm khoản (3.1)
/**
 * Loại thu nhập V2 (INCOME_V2_CB_SPEC §1.2): nhóm, tính chất, mức chắc chắn mặc định, có vào thu nhập nền không,
 * có bắt chạm tháng nhận không, gợi ý 1 câu. Gói A sở hữu presets.INCOME_KINDS; bảng dưới là dự phòng và bổ sung
 * trường còn thiếu (presets có `group` thì giá trị của presets thắng).
 */
export const INCOME_GROUPS = [
  { id: 'luong', name: 'Lương' }, { id: 'thuong', name: 'Thưởng' },
  { id: 'dau-tu', name: 'Đầu tư & tiết kiệm' }, { id: 'kinh-doanh', name: 'Kinh doanh & khác' },
];
export const BONUS_HINT = 'Tháng nhận thưởng thường bị khấu trừ thuế thu nhập cá nhân nhiều hơn nên thực nhận có thể thấp hơn đáng kể. Nhập số về tài khoản, gần đúng là được.';
const L = (id, name, icon, group, o = {}) => ({ id, name, icon, group, categoryId: 'luong', legacy: 'luong', variable: false, nature: 'co-dinh', certainty: 'chac-chan', inBase: false, askMonth: false, ...o });
const KINDS_V2 = [
  L('luong', 'Lương', '💼', 'luong', { sched: { freq: 'month', day: 5 }, inBase: true }),
  L('phu-cap', 'Phụ cấp', '🍱', 'luong', { sched: { freq: 'month', day: 5 }, inBase: true }),
  L('luong-13', 'Lương tháng 13', '🧧', 'thuong', { short: 'Lương 13', sched: { freq: 'months', months: [1], day: null }, certainty: 'du-kien', basis: 'salary-months', hint: BONUS_HINT }),
  L('thuong-tet', 'Thưởng Tết', '🎁', 'thuong', { sched: { freq: 'months', months: [1], day: null }, nature: 'bien-dong', certainty: 'du-kien', hint: BONUS_HINT }),
  L('thuong-quy', 'Thưởng quý', '📊', 'thuong', { sched: { freq: 'months', months: [3, 6, 9, 12], day: null }, nature: 'bien-dong', certainty: 'du-kien', hint: BONUS_HINT }),
  L('thuong-nua-nam', 'Thưởng nửa năm', '🗓️', 'thuong', { sched: { freq: 'months', months: [6, 12], day: null }, nature: 'bien-dong', certainty: 'du-kien', hint: BONUS_HINT }),
  L('thuong-kpi', 'Thưởng KPI năm', '🏆', 'thuong', { short: 'Thưởng KPI', sched: { freq: 'year', day: null }, nature: 'bien-dong', certainty: 'du-kien', askMonth: true, suggestMonths: [3], hint: BONUS_HINT }),
  L('thuong-du-an', 'Thưởng dự án', '🚀', 'thuong', { sched: { freq: 'once', day: null }, nature: 'bat-dinh', certainty: 'chua-chac', askMonth: true, hint: BONUS_HINT }),
  L('hoa-hong', 'Hoa hồng, thưởng doanh số', '🤝', 'thuong', { short: 'Hoa hồng', sched: { freq: 'month', day: 10 }, variable: true, nature: 'bien-dong', certainty: 'du-kien', inBase: 'floor', basis: 'avg' }),
  L('thuong', 'Thưởng khác', '🎁', 'thuong', { short: 'Thưởng', sched: { freq: 'months', months: [1], day: null }, variable: true, nature: 'bien-dong', certainty: 'du-kien', askMonth: true, hidden: true, hint: BONUS_HINT }),
  L('lai-tiet-kiem', 'Lãi tiết kiệm', '🏦', 'dau-tu', { categoryId: 'dau-tu-thu', legacy: 'thu-them', sched: { freq: 'month', interval: 6, day: null }, fromAsset: true }),
  L('co-tuc', 'Cổ tức', '📈', 'dau-tu', { categoryId: 'dau-tu-thu', legacy: 'thu-them', sched: { freq: 'year', day: null }, nature: 'bat-dinh', certainty: 'chua-chac', askMonth: true, suggestMonths: [5, 6, 7, 8, 9] }),
  L('trai-phieu', 'Lãi trái phiếu, chứng chỉ quỹ', '📜', 'dau-tu', { short: 'Lãi trái phiếu', categoryId: 'dau-tu-thu', legacy: 'thu-them', sched: { freq: 'month', interval: 6, day: null }, askMonth: true }),
  L('lai-dau-tu', 'Lãi chứng khoán, coin đã chốt', '💹', 'dau-tu', { short: 'Lãi đầu tư', categoryId: 'dau-tu-thu', legacy: 'thu-them', sched: { freq: 'once', day: null }, nature: 'bat-dinh', certainty: 'chua-chac', noSchedule: true }),
  L('lai-co-tuc', 'Lãi, cổ tức', '📈', 'dau-tu', { categoryId: 'dau-tu-thu', legacy: 'thu-them', sched: { freq: 'year', day: null }, variable: true, certainty: 'chua-chac', hidden: true }),
  L('kinh-doanh', 'Lợi nhuận kinh doanh', '🏪', 'kinh-doanh', { short: 'Kinh doanh', categoryId: 'thu-them', legacy: 'kinh-doanh', sched: { freq: 'month', day: 31 }, variable: true, nature: 'bien-dong', certainty: 'du-kien', inBase: 'floor', basis: 'avg', hint: 'Nhập phần lợi nhuận rút về cho gia đình, không phải doanh thu.' }),
  L('lam-them', 'Làm thêm, freelance', '✨', 'kinh-doanh', { short: 'Làm thêm', categoryId: 'thu-them', legacy: 'thu-them', sched: { freq: 'month', day: 20 }, variable: true, nature: 'bien-dong', certainty: 'du-kien', inBase: 'floor', basis: 'avg' }),
  L('cho-thue', 'Cho thuê nhà', '🏠', 'kinh-doanh', { short: 'Cho thuê', categoryId: 'thu-them', legacy: 'cho-thue', sched: { freq: 'month', day: 1 }, inBase: true, hint: 'Tiền cọc không phải thu nhập.' }),
  L('luong-huu', 'Lương hưu', '👵', 'kinh-doanh', { legacy: 'luong-huu', sched: { freq: 'month', day: 5 }, inBase: true }),
  L('duoc-cho', 'Con, bố mẹ cho', '💝', 'kinh-doanh', { categoryId: 'duoc-cho', legacy: 'khac', sched: { freq: 'month', day: 1 }, inBase: true }),
  L('khac', 'Khác', '🪙', 'kinh-doanh', { categoryId: 'khac-thu', legacy: 'khac', sched: { freq: 'once', day: null }, certainty: 'chua-chac' }),
];
const PRESET_KINDS = Array.isArray(PRESETS.INCOME_KINDS) ? PRESETS.INCOME_KINDS : [];
const PRESET_V2 = PRESET_KINDS.some((k) => k.group);
export const INCOME_KINDS = [
  ...KINDS_V2.map((k) => { const p = PRESET_KINDS.find((x) => x.id === k.id); return p ? (PRESET_V2 ? { ...k, ...p } : { ...k, categoryId: p.categoryId || k.categoryId, legacy: p.legacy || k.legacy }) : k; }),
  ...PRESET_KINDS.filter((p) => !KINDS_V2.some((k) => k.id === p.id)).map((p) => ({ group: 'kinh-doanh', certainty: 'chua-chac', inBase: false, ...p })),
];
export const incomeKind = (id) => INCOME_KINDS.find((k) => k.id === id) || INCOME_KINDS.find((k) => k.id === 'khac');
const LEGACY_TO_KIND = { luong: 'luong', 'kinh-doanh': 'kinh-doanh', 'thu-them': 'lam-them', 'cho-thue': 'cho-thue', 'luong-huu': 'luong-huu', khac: 'khac' };
/** Tên ngắn của loại (cho tên tự sinh, dòng tóm tắt): "Lợi nhuận kinh doanh" → "Kinh doanh". */
export const kindShort = (id) => { const k = incomeKind(id); return k.short || k.name.replace(/\s*\(.*\)$/, ''); };
export const isBonusKind = (id) => incomeKind(id).group === 'thuong';
/** Nguồn thu đủ trường (mục 5.4 bước 1), không đụng dữ liệu gốc. */
export function normIncome(x = {}) {
  const k = incomeKind(x.incomeKind || LEGACY_TO_KIND[x.kind] || 'luong');
  return {
    type: 'thu', freq: 'month', interval: 1, day: k.sched.day ?? 5, days: null, month: null, months: null, startDate: ymd(new Date()), endDate: null,
    memberId: 'me', amountMin: null, amountMax: null, variable: false, accountId: null, autoLog: 'ask', remindDaysBefore: 0,
    lastLoggedDue: null, skipped: [], active: true, gross: null, recurringId: null,
    ...x, incomeKind: k.id, kind: x.kind || k.legacy || 'khac', categoryId: x.categoryId || k.categoryId, name: x.name || k.name,
    ...(x.freq ? {} : { freq: 'month', day: x.day === undefined ? (k.sched.day ?? 5) : x.day }),
  };
}
/** Nhóm có thể có nhiều hợp đồng (3.3). */
const MULTI_FALLBACK = ['bao-hiem', 'hoc-phi', 'tra-gop', 'dien-thoai', 'gui-xe'];
export const isMultiTemplate = (tid) => !!tid && (String(tid).startsWith('custom:') || (COMMON_FIXED.find((c) => c.id === tid)?.multi ?? MULTI_FALLBACK.includes(tid)));
export const slugOf = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'khoan';
/** templateId của một Recurring: có sẵn, trùng tên gợi ý, theo loại (bảo hiểm, nợ), hoặc null. */
export function templateOf(r) {
  if (!r) return null;
  if (r.templateId) return r.templateId;
  const base = String(r.name || '').replace(/\s+\d+$/, '');
  const c = COMMON_FIXED.find((x) => x.name === r.name || x.name === base);
  if (c) return c.id;
  if (r.kind === 'insurance') return 'bao-hiem';
  if (r.kind === 'debt') return 'tra-gop';
  return null;
}
/** Tên + icon của nhóm. */
export function groupMeta(tid, sample) {
  const c = COMMON_FIXED.find((x) => x.id === tid);
  if (c) return { name: c.name, icon: c.icon };
  return { name: String(sample?.name || 'Khoản').replace(/\s+\d+$/, ''), icon: sample?.icon || '🔁' };
}
/** Placeholder ô tên theo nhóm (3.2). */
export const NAME_HINT = { 'bao-hiem': 'VD: Nhân thọ Prudential – anh Tuấn', 'hoc-phi': 'VD: Học phí Uyên – kỳ 1', 'tra-gop': 'VD: Góp nhà VCB', 'dien-thoai': 'VD: Số của bố', 'gui-xe': 'VD: Xe máy anh Tuấn' };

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
    // --- nguồn thu (INCOME_SCHEDULE_SPEC 2, 5.5): Gói A có store.incomes… thì dùng, chưa có thì đọc/ghi profile.incomes tại chỗ
    v3: has(S, 'incomes'),
    incomes: call('incomes', ({ memberId, active = true } = {}) => (api.profile().incomes || []).map(normIncome)
      .filter((x) => (active == null || (x.active !== false) === active) && (!memberId || x.memberId === memberId))),
    income: call('income', (id) => { const x = (api.profile().incomes || []).find((y) => y.id === id); return x ? normIncome(x) : null; }),
    saveIncome: call('saveIncome', (partial) => {
      const list = [...(api.profile().incomes || [])];
      const i = partial.id ? list.findIndex((y) => y.id === partial.id) : -1;
      const it = normIncome({ ...(i >= 0 ? list[i] : {}), ...clone(partial), id: partial.id || rid('inc') });
      if (i >= 0) list[i] = it; else list.push(it);
      api.saveProfile({ incomes: list }); return it;
    }),
    deleteIncome: call('deleteIncome', (id) => {
      const used = S.transactions({ includeTransfers: true }).some((t) => t.incomeId === id);
      const list = (api.profile().incomes || []).map((y) => (y.id === id && used ? { ...y, active: false } : y)).filter((y) => used || y.id !== id);
      api.saveProfile({ incomes: list });
    }),
    // Thu nhập bình quân năm (nội bộ, 4.2). Hàm cũ của store cộng thẳng amount nên chỉ gọi khi Gói A đã nâng cấp (có store.incomes).
    monthlyIncome: (o = {}) => {
      if (has(S, 'incomes') && has(S, 'monthlyIncome')) return S.monthlyIncome(o);
      const inc = api.incomes();
      if (!inc.length) return (api.profile().incomes || []).length ? 0 : Number(S.settings().monthlyIncome) || 0;
      if (o.mode === 'regular') return inc.filter((x) => x.freq === 'month' && (Number(x.interval) || 1) === 1).reduce((s, x) => s + (x.variable ? Number(x.amountMin ?? x.amount) || 0 : sched.perMonth(x)), 0);
      return inc.reduce((s, x) => s + sched.perMonth(x), 0);
    },
    // --- thu nhập V2 (INCOME_V2_CB_SPEC §2, §4.2): ưu tiên API Gói A, dự phòng tại chỗ
    isBaseIncome: (x) => (has(S, 'isBaseIncome') ? S.isBaseIncome(x) : isBaseLocal(x)),
    expectedAmount: (x, due, o = {}) => (has(S, 'expectedAmount') ? S.expectedAmount(x, due, o) : expectedLocal(x, due, o.scenario || 'thuong', api.incomes({ active: null }))),
    /** Thu nhập nền: cơ sở duy nhất của ngân sách hằng tháng (hũ, hạn mức, mục tiêu, công thức). */
    incomeBase: (o = {}) => {
      if (has(S, 'incomeBase')) return Number(S.incomeBase(o)) || 0;
      const inc = api.incomes();
      if (!inc.length) return (api.profile().incomes || []).length ? 0 : Number(S.settings().monthlyIncome) || 0;
      return Math.round(inc.filter((x) => isBaseLocal(x)).reduce((s, x) => s + baseAmountLocal(x), 0));
    },
    incomeSummary: (o = {}) => {
      if (has(S, 'incomeSummary')) { const r = S.incomeSummary(o); if (r) return { ...r, text: r.text || incomeSummaryText(r) }; }
      return incomeSummaryLocal(api.incomes(), { ...o, expected: has(S, 'expectedAmount') ? (x, due, sc) => S.expectedAmount(x, due, { scenario: sc }) : null });
    },
    savingsInterest: (a) => (has(S, 'savingsInterest') ? S.savingsInterest(a) : savingsInterestLocal(a)),
    maturityOf: (a) => (has(S, 'maturityOf') ? S.maturityOf(a) : maturityLocal(a)),
    /** Lưu tài sản; sổ tiết kiệm thì tạo/cập nhật nguồn lãi (store.saveAsset của Gói A tự gọi syncAssetIncome). */
    saveAssetSynced: (a) => {
      const saved = api.saveAsset(a) || a;
      if (has(S, 'syncAssetIncome')) return api.assets().find((x) => x.id === saved.id) || saved;
      if (saved.kind !== 'tien-gui-co-ky-han') return saved;
      const prev = (saved.incomeId && api.income(saved.incomeId)) || api.incomes({ active: null }).find((x) => x.linkedAssetId === saved.id) || null;
      const inc = savingsIncomeOf(saved, prev);
      if (!inc) return saved;
      const si = api.saveIncome(inc);
      const mat = maturityLocal(saved);
      const out = { ...saved, incomeId: si?.id || prev?.id || null, maturityDate: mat };
      if (out.incomeId !== saved.incomeId || mat !== saved.maturityDate) return api.saveAsset(out) || out;
      return out;
    },
    // --- nhóm hợp đồng (3.1, 3.4, 3.5)
    recurringGroups: call('recurringGroups', ({ type = 'chi' } = {}) => {
      const map = new Map();
      for (const r of api.recurrings()) {
        if ((r.type === 'thu') !== (type === 'thu')) continue;
        const tid = templateOf(r);
        const key = tid ? `t:${tid}` : `r:${r.id}`;
        if (!map.has(key)) map.set(key, { key, templateId: tid, items: [] });
        map.get(key).items.push(r);
      }
      return [...map.values()].map((g) => {
        const meta = groupMeta(g.templateId, g.items[0]);
        const live = g.items.filter((r) => r.active !== false);
        const dues = live.map((r) => sched.nextDue(r)).filter(Boolean).sort();
        return { ...g, name: meta.name, icon: meta.icon, count: g.items.length, monthly: live.reduce((s, r) => s + sched.perMonth(r), 0), nextDue: dues[0] || null };
      });
    }),
    duplicateRecurring: call('duplicateRecurring', (id, patch = {}) => {
      const r = api.recurring(id); if (!r) return null;
      const { id: _x, ...rest } = clone(r);
      return api.saveRecurring({ ...rest, templateId: templateOf(r), name: '', amount: 0, lastLoggedDue: null, skipped: [], splitDismissed: false, ...patch });
    }),
    splitRecurring: call('splitRecurring', (id, n) => {
      const r = api.recurring(id); if (!r) return [];
      const tid = templateOf(r);
      const g = groupMeta(tid, r);
      const first = api.saveRecurring({ ...r, templateId: tid, name: `${g.name} 1` });
      const out = [first];
      for (let i = 2; i <= Math.min(9, Math.max(2, n)); i++) out.push(api.duplicateRecurring(id, { name: `${g.name} ${i}`, amount: 0 }));
      return out;
    }),
    suggestSplits: call('suggestSplits', () => {
      const all = api.recurrings({ active: true });
      const nMem = api.members().length;
      return all.filter((r) => {
        const tid = templateOf(r);
        if (!['bao-hiem', 'hoc-phi', 'tra-gop'].includes(tid) || r.splitDismissed || r.type === 'thu') return false;
        if (all.filter((x) => templateOf(x) === tid).length !== 1) return false;
        if (r.name !== COMMON_FIXED.find((c) => c.id === tid)?.name) return false;
        return nMem >= 2 || (tid === 'bao-hiem' && Number(r.amount) >= 10e6);
      }).map((r) => ({ recurringId: r.id, templateId: templateOf(r), reason: nMem >= 2 ? 'members' : 'amount' }));
    }),
    // --- lịch năm (4.6)
    calendar: call('calendar', ({ from, months = 12, type } = {}) => {
      const f = from || `${ymd(new Date()).slice(0, 7)}-01`;
      const d0 = parseYmd(f); const out = [];
      const srcIn = type === 'chi' ? [] : api.incomes();
      const srcOut = type === 'thu' ? [] : api.recurrings({ active: true }).filter((r) => r.type !== 'thu');
      for (let k = 0; k < months; k++) {
        const y = d0.getFullYear(), m0 = d0.getMonth() + k;
        const a = ymd(new Date(y, m0, 1)), b = ymd(new Date(y, m0 + 1, 0));
        const items = [];
        for (const s of srcIn) for (const due of sched.dueDates(s, a, b)) items.push({ source: s, due, amount: Number(s.amount) || 0, kind: 'in' });
        for (const s of srcOut) for (const due of sched.dueDates(s, a, b)) items.push({ source: s, due, amount: Number(s.amount) || 0, kind: 'out' });
        items.sort((p, q) => p.due.localeCompare(q.due));
        const totalIn = items.filter((i) => i.kind === 'in').reduce((s, i) => s + i.amount, 0);
        const totalOut = items.filter((i) => i.kind === 'out').reduce((s, i) => s + i.amount, 0);
        out.push({ ym: a.slice(0, 7), items, totalIn, totalOut, heavy: false });
      }
      return out;
    }),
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
  { key: 'incomes', label: 'Ngày nhận lương', weight: 15, route: '#/profile?section=incomes', why: 'Để Kipi báo trước tuần nào có thể hụt tiền' },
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

/** Lịch mặc định của một khoản gợi ý (COMMON_FIXED). Năm/quý/kỳ mặc định tháng sau để kỳ tới không xa quá 1 năm (G10). */
export function defaultScheduleFor(c = {}, now = new Date()) {
  const fq = c.defaultFreq || 'month';
  const next = ((now.getMonth() + 1) % 12) + 1;
  const day = c.defaultDay || 1;
  if (fq === 'months') return toSchedule('months', { day, months: c.defaultMonths || [next] }, now);
  if (fq === 'ky') return toSchedule('ky', { day, month: c.id === 'hoc-phi' ? 9 : next }, now);
  if (fq === 'quarter' || fq === 'year') return toSchedule(fq, { day, month: next }, now);
  return toSchedule('month', { day }, now);
}
/** Dải 12 ô T1…T12: tổng tiền đến hạn của các khoản trong 12 tháng tới, xếp theo tháng lịch. */
export function monthStrip(items, now = new Date()) {
  const a = ymd(new Date(now.getFullYear(), now.getMonth(), 1)), b = ymd(new Date(now.getFullYear(), now.getMonth() + 12, 0));
  const sum = Array(12).fill(0); const cnt = Array(12).fill(0);
  for (const r of items) {
    if (r.active === false) continue;
    for (const d of sched.dueDates(r, a, b)) { const m = Number(d.slice(5, 7)) - 1; sum[m] += Number(r.amount) || 0; cnt[m]++; }
  }
  return sum.map((v, i) => ({ m: i + 1, amount: v, count: cnt[i] }));
}
export function monthStripHTML(items, now = new Date()) {
  const cells = monthStrip(items, now);
  const on = cells.filter((c) => c.count);
  const max = Math.max(...cells.map((c) => c.amount), 1);
  return `<div class="pf-strip" role="img" aria-label="Lịch đóng trong năm: ${esc(on.map((c) => `tháng ${c.m} ${moneyShort(c.amount)}`).join(', ') || 'chưa có')}">
    ${cells.map((c) => `<span class="pf-strip__cell${c.count ? ' is-on' : ''}${c.count && c.amount >= max * 0.6 && on.length > 1 ? ' is-big' : ''}"><b>T${c.m}</b><i>${c.count ? esc(c.amount ? moneyShort(c.amount) : '•') : ''}</i></span>`).join('')}
  </div>`;
}
/** Tên người (thành viên) cho dòng phụ. */
export function whoName(api, id) {
  if (!id) return '';
  if (id === 'ca-nha') return 'Cả nhà';
  if (id === 'me') return api.member?.('me')?.name && api.member('me').name !== 'Mình' ? api.member('me').name : 'Tôi';
  return api.member?.(id)?.name || '';
}
/** Tên tự sinh cho nguồn thu: "Lương của tôi", "Lương của anh Tuấn", "Thưởng Tết của tôi", "Cho thuê". */
export function incomeAutoName(kindId, memberId, api, months = null) {
  let base = kindShort(kindId);
  if (kindId === 'thuong' && (months || []).some((m) => [1, 2].includes(Number(m)))) base = 'Thưởng Tết';
  if (memberId === 'ca-nha') return kindId === 'luong' ? 'Lương chung' : base;
  if (!memberId || memberId === 'me') return `${base} của tôi`;
  const n = api?.member?.(memberId)?.name;
  return n ? `${base} của ${n}` : base;
}

// ================================================================ thu nhập V2 (INCOME_V2_CB_SPEC §1–§3)
// Mọi hàm dưới đây có bản tại chỗ; data(store) ưu tiên API của Gói A (incomeBase, expectedAmount, incomeSummary,
// savingsInterest, maturityOf, syncAssetIncome) khi đã có.
export const CERTAINTY = [
  { id: 'chac-chan', name: 'Chắc chắn', word: 'chắc chắn' },
  { id: 'du-kien', name: 'Dự kiến', word: 'dự kiến' },
  { id: 'chua-chac', name: 'Chưa chắc', word: 'chưa chắc' },
];
export const CERTAINTY_HINT = 'Ghi trong hợp đồng hoặc quy chế lương thì chọn Chắc chắn.';
/** Lịch hằng tháng (kể cả 2 lần/tháng) hoặc hằng tuần: đủ điều kiện vào thu nhập nền (§2.2). */
export const isMonthlySched = (x) => !!x && (x.freq === 'week' || ((x.freq || 'month') === 'month' && Math.max(1, Number(x.interval) || 1) === 1));
/** Mức chắc chắn: lưu sẵn, không có thì theo luật migrate §4.4 bước 3. */
export function certaintyOf(x = {}) {
  if (x.certainty) return x.certainty;
  const k = incomeKind(x.incomeKind);
  if (k.group === 'thuong' && !['hoa-hong'].includes(k.id)) return x.variable ? 'du-kien' : 'chac-chan';
  if (['luong', 'phu-cap', 'luong-huu', 'cho-thue'].includes(k.id)) return 'chac-chan';
  if (['kinh-doanh', 'lam-them', 'hoa-hong'].includes(k.id)) return 'du-kien';
  if (['duoc-cho', 'khac'].includes(k.id)) return isMonthlySched(x) ? 'chac-chan' : 'chua-chac';
  return k.certainty || 'chua-chac';
}
/** Mức chắc chắn mặc định khi TẠO MỚI theo loại (+ lịch cho "được cho"). */
export function defaultCertainty(kindId, s = null) {
  const k = incomeKind(kindId);
  if (kindId === 'duoc-cho') return s && !isMonthlySched(s) ? 'chua-chac' : 'chac-chan';
  return k.certainty || 'du-kien';
}
/** Nguồn này có vào thu nhập nền không (§2.2). */
export function isBaseLocal(x, today = ymd(new Date())) {
  if (!x || x.active === false || x.cashflow === false) return false;
  if (x.endDate && x.endDate < today) return false;
  if (!isMonthlySched(x) || certaintyOf(x) !== 'chac-chan') return false;
  const k = incomeKind(x.incomeKind);
  const def = k.id === 'duoc-cho' ? true : k.inBase === true;
  return (x.inBase ?? def) !== false;
}
/** Lý do không bật được "Tính vào thu nhập nền" (null = bật được). */
export function baseBlockReason(x) {
  if (!isMonthlySched(x)) return 'Chỉ khoản nhận hằng tháng mới tính vào thu nhập nền.';
  if (certaintyOf(x) !== 'chac-chan') return 'Chọn "Chắc chắn" thì mới tính vào thu nhập nền.';
  return null;
}
const isFloorKind = (x) => incomeKind(x.incomeKind).inBase === 'floor';
/** Phần của nguồn vào thu nhập nền mỗi tháng. */
export function baseAmountLocal(x) {
  if (x.variable || isFloorKind(x)) return Number(x.amountMin) || 0;
  return sched.perMonth({ ...x, type: 'thu' });
}
/** Ước tính số tiền một kỳ (§2.3 `est`, bản tại chỗ: theo lương → số từng ngày của lịch 2 kỳ → số nhập). */
export function estLocal(x, due, all = []) {
  if (x.basis === 'salary-months' && Number(x.salaryMonths) > 0) {
    const ref = all.find((y) => y.id && y.id === x.salaryRefId);
    if (ref && Number(ref.amount)) return Math.round(Number(x.salaryMonths) * Number(ref.amount));
  }
  if (Array.isArray(x.dayAmounts) && Array.isArray(x.days) && due) {
    const i = x.days.map(Number).indexOf(Number(due.slice(8, 10)));
    if (i >= 0 && x.dayAmounts[i] != null) return Number(x.dayAmounts[i]) || 0;
  }
  return Number(x.amount) || 0;
}
/** Số tiền kỳ `due` theo kịch bản (§2.3). */
export function expectedLocal(x, due, scenario = 'thuong', all = []) {
  const est = estLocal(x, due, all);
  const c = certaintyOf(x);
  const max = x.amountMax != null && x.amountMax !== '' ? Number(x.amountMax) : null;
  const min = x.amountMin != null && x.amountMin !== '' ? Number(x.amountMin) : null;
  if (scenario === 'lac-quan') return max ?? est;
  if (c === 'chac-chan') return scenario === 'than-trong' && x.variable ? (min ?? est) : est;
  if (c === 'du-kien') return scenario === 'than-trong' ? (min ?? 0) : est;
  return 0;
}
const ymStart = (now) => ymd(new Date(now.getFullYear(), now.getMonth(), 1));
const ymEnd12 = (now) => ymd(new Date(now.getFullYear(), now.getMonth() + 12, 0));
/** Thẻ tổng thu nhập (§2.5) tính tại chỗ trên một danh sách nguồn (cả bản nháp ở khởi tạo). */
export function incomeSummaryLocal(list = [], { now = new Date(), expected = null } = {}) {
  const today = ymd(now);
  const live = list.filter((x) => x && x.active !== false && !(x.endDate && x.endDate < today) && x.incomeKind !== 'lai-dau-tu');
  const exp = expected || ((x, due, sc) => expectedLocal(x, due, sc, list));
  let base = 0, extrasYear = 0, extrasCertain = 0, extrasUnsure = 0;
  const months = new Set(); const variableMonthly = [];
  const a = ymStart(now), b = ymEnd12(now);
  for (const x of live) {
    const inBase = isBaseLocal(x, today);
    if (inBase) base += baseAmountLocal(x);
    if (x.cashflow === false) continue;
    const floor = inBase && (x.variable || isFloorKind(x)) ? Number(x.amountMin) || 0 : 0;
    if (inBase && !floor) continue;
    const monthly = isMonthlySched(x);
    const c = certaintyOf(x);
    let sum = 0, n = 0;
    for (const due of sched.dueDates({ ...x, type: 'thu' }, a, b)) {
      const amt = Math.max(0, exp(x, due, 'thuong') - floor);
      if (c === 'chua-chac') { extrasUnsure += Math.max(0, exp(x, due, 'lac-quan') - floor); continue; }
      sum += amt; n++;
      if (c === 'chac-chan') extrasCertain += amt;
      if (amt > 0 && !monthly) months.add(Number(due.slice(5, 7)));
    }
    extrasYear += sum;
    if (monthly && c !== 'chua-chac' && n) variableMonthly.push({ id: x.id || null, name: x.name || '', label: kindShort(x.incomeKind).toLowerCase(), avg: Math.round(sum / n) });
  }
  const sum = { base: Math.round(base), extrasYear: Math.round(extrasYear), extrasCertain: Math.round(extrasCertain), extrasUnsure: Math.round(extrasUnsure),
    extraMonths: [...months].sort((p, q) => p - q), variableMonthly };
  sum.text = incomeSummaryText(sum);
  return sum;
}
/** "Thu nhập nền ~45tr/tháng · Thưởng & thu khác dự kiến 158tr/năm (T1, T3; kinh doanh ~4tr/tháng) · chưa tính 3tr chưa chắc". */
export function incomeSummaryText(sum = {}) {
  const out = [`Thu nhập nền ~${moneyShort(sum.base || 0)}/tháng`];
  const ex = extrasLine(sum);
  if (ex) out.push(ex);
  if (sum.extrasUnsure > 0) out.push(`chưa tính ${moneyShort(sum.extrasUnsure)} chưa chắc`);
  return out.join(' · ');
}
/** Vế thu thêm: "Thưởng & thu khác dự kiến 45tr/năm (T1, T2)" hoặc ''. */
export function extrasLine(sum = {}) {
  if (!(sum.extrasYear > 0)) return '';
  const vm = (sum.variableMonthly || []).map((v) => `${v.label || v.name} ~${moneyShort(v.avg)}/tháng`).join(', ');
  const inner = [(sum.extraMonths || []).map((m) => `T${m}`).join(', '), vm].filter(Boolean).join('; ');
  return `Thưởng & thu khác dự kiến ${moneyShort(sum.extrasYear)}/năm${inner ? ` (${inner})` : ''}`;
}
/** Thẻ tổng thu nhập dùng chung cho khởi tạo và Hồ sơ (§2.5): nhãn, 1 số to, 1 dòng thu thêm, 1 dòng ghi chú. */
export function incomeCardHTML(sum, { cls = '', strip = '' } = {}) {
  const ex = extrasLine(sum);
  return `<div class="card pf-isum ${cls}" aria-live="polite">
    <p class="pf-isum__label">Thu nhập nền</p>
    <p class="pf-isum__big money">~${esc(moneyShort(sum.base || 0))}<small>/tháng</small></p>
    ${ex ? `<p class="pf-isum__extra">${esc(ex)}${sum.extrasUnsure > 0 ? ` · chưa tính ${esc(moneyShort(sum.extrasUnsure))} chưa chắc` : ''}</p>` : sum.extrasUnsure > 0 ? `<p class="pf-isum__extra">Chưa tính ${esc(moneyShort(sum.extrasUnsure))} chưa chắc</p>` : ''}
    ${strip}
    ${ex || sum.extrasUnsure > 0 ? '<p class="pf-isum__note">Không tính vào tiền chi hằng tháng. Khi về, Kipi gợi ý chia.</p>' : '<p class="pf-isum__note">Là tiền chi tiêu hằng tháng: lương, phụ cấp và khoản chắc chắn nhận mỗi tháng.</p>'}
  </div>`;
}
/** Dòng ngắn: "3 nguồn · nền 45tr/tháng · +45tr thưởng/năm". */
export function incomeFootText(n, sum) {
  if (!n) return '';
  return `${n} nguồn · nền ${moneyShort(sum.base || 0)}/tháng${sum.extrasYear > 0 ? ` · +${moneyShort(sum.extrasYear)} thưởng/năm` : ''}`;
}

// ---------------------------------------------------------------- tháng mặc định theo loại (§3.1)
const TET_FALLBACK = { 2026: '2026-02-17', 2027: '2027-02-06', 2028: '2028-01-26', 2029: '2029-02-13', 2030: '2030-02-03', 2031: '2031-01-23', 2032: '2032-02-11' };
export const TET_DATES = PRESETS.TET_DATES || TET_FALLBACK;
/** Tháng nhận thưởng Tết/lương 13 sắp tới = tháng chứa (mùng 1 Tết − 10 ngày) của Tết kế tiếp. */
export function tetMonth(now = new Date()) {
  const today = ymd(now);
  for (const y of [now.getFullYear(), now.getFullYear() + 1]) {
    const t = TET_DATES[y]; if (!t) continue;
    const d = addDays(t, -10);
    if (d >= today.slice(0, 7) + '-01') return Number(d.slice(5, 7));
  }
  return 1;
}
/** Lịch mặc định của loại cho tầng nhanh. Loại `askMonth` trả months rỗng (chưa chọn, bắt buộc chạm). */
export function kindScheduleDefault(kindId, now = new Date()) {
  const k = incomeKind(kindId);
  if (k.askMonth) return { freq: k.sched?.freq || 'year', months: [], month: null, day: null };
  if (kindId === 'luong-13' || kindId === 'thuong-tet') return toSchedule('months', { day: null, months: [tetMonth(now)] }, now);
  const s = k.sched || { freq: 'month', day: 5 };
  if (s.freq === 'months') return toSchedule('months', { day: s.day ?? null, months: s.months }, now);
  if (s.freq === 'once') return toSchedule('once', { date: ymd(new Date(now.getFullYear(), now.getMonth() + 1, 0)) }, now);
  if (s.freq === 'month' && Number(s.interval) > 1) return toSchedule('everyN', { n: s.interval, day: null, month: ((now.getMonth() + 1) % 12) + 1 }, now);
  if (s.freq === 'year') return toSchedule('year', { day: null, month: ((now.getMonth() + 1) % 12) + 1 }, now);
  return toSchedule('month', { day: s.day ?? null }, now);
}
/** Lịch từ tháng chọn cho loại askMonth: KPI/cổ tức = hằng năm, dự án = một lần (cuối tháng đó), trái phiếu = mỗi 6 tháng. */
export function scheduleForMonth(kindId, m, now = new Date()) {
  const k = incomeKind(kindId);
  if (k.sched?.freq === 'once') {
    const y = m >= now.getMonth() + 1 ? now.getFullYear() : now.getFullYear() + 1;
    return toSchedule('once', { date: ymd(new Date(y, m, 0)) }, now);
  }
  if (k.sched?.freq === 'month' && Number(k.sched.interval) === 6) return toSchedule('ky', { day: null, month: m }, now);
  if (k.sched?.freq === 'months') return toSchedule('months', { day: null, months: [m] }, now);
  return toSchedule('year', { day: null, month: m }, now);
}
/** Có tháng nhận chưa (để chặn "Xong" với KPI, dự án, cổ tức). */
export function hasMonthPicked(r) {
  if (!r) return false;
  if (r.freq === 'months') return (r.months || []).length > 0;
  if (r.freq === 'year' || (r.freq === 'month' && Number(r.interval) > 1)) return !!r.month;
  if (r.freq === 'once') return !!r.startDate;
  return true;
}

// ---------------------------------------------------------------- sổ tiết kiệm (§3.4)
export const TERM_CHIPS = [1, 3, 6, 12];
export const PAYOUTS = [{ id: 'cuoi-ky', name: 'Cuối kỳ' }, { id: 'hang-thang', name: 'Hằng tháng' }];
export const ON_MATURITY = [{ id: 'rut-lai', name: 'Rút lãi, gửi tiếp gốc' }, { id: 'tai-tuc-goc-lai', name: 'Gửi tiếp cả gốc lẫn lãi' }, { id: 'rut-het', name: 'Rút hết' }];
const addMonths = (s, n) => { const d = parseYmd(s); const day = d.getDate(); const t = new Date(d.getFullYear(), d.getMonth() + n, 1); t.setDate(Math.min(day, daysIn(t.getFullYear(), t.getMonth()))); return ymd(t); };
export function maturityLocal(a) {
  if (!a?.openDate || !(Number(a.termMonths) > 0)) return null;
  return addMonths(a.openDate, Number(a.termMonths));
}
export function savingsInterestLocal(a) {
  const p = Number(a?.value) || 0, r = Number(a?.ratePct) || 0, t = Number(a?.termMonths) || 0;
  if (!p || !r) return 0;
  const v = a.payout === 'hang-thang' ? p * r / 100 / 12 : p * r / 100 * t / 12;
  return Math.round(v / 1000) * 1000;
}
/** Nguồn lãi sinh từ sổ (bản tại chỗ của store.syncAssetIncome). */
export function savingsIncomeOf(a, prev = null) {
  const mat = maturityLocal(a); if (!mat || !(Number(a.ratePct) > 0)) return null;
  const term = Number(a.termMonths);
  const day = Number(a.openDate.slice(8, 10));
  const base = { ...(prev || {}), type: 'thu', incomeKind: 'lai-tiet-kiem', kind: 'thu-them', categoryId: 'dau-tu-thu', memberId: prev?.memberId || 'me',
    name: `Lãi sổ ${a.bank || a.name || 'tiết kiệm'}`.replace(/^Lãi sổ Sổ /, 'Lãi sổ '), linkedAssetId: a.id, autoFromAsset: true, certainty: 'chac-chan',
    accountId: a.payoutAccountId || prev?.accountId || null, amount: savingsInterestLocal(a), variable: false, amountMin: null, amountMax: null,
    cashflow: a.onMaturity !== 'tai-tuc-goc-lai', active: !a.closed, inBase: prev?.inBase ?? false, days: null, months: null, endDate: null };
  if (a.payout === 'hang-thang') return { ...base, freq: 'month', interval: 1, day, month: null, startDate: addMonths(a.openDate, 1) };
  if (a.onMaturity === 'rut-het') return { ...base, freq: 'once', interval: 1, day, month: null, startDate: mat };
  if (term === 12) return { ...base, freq: 'year', interval: 1, day, month: Number(mat.slice(5, 7)), startDate: mat };
  return { ...base, freq: 'month', interval: term, day, month: Number(mat.slice(5, 7)), startDate: mat };
}
/** "Sổ VCB · 500tr · 5%/năm · đáo hạn 15/06/2027 · lãi ~12,5tr". */
export function savingsLine(a, { interest, maturity } = {}) {
  const mat = maturity ?? maturityLocal(a);
  const it = interest ?? savingsInterestLocal(a);
  const parts = [moneyShort(a.value || 0)];
  if (Number(a.ratePct)) parts.push(`${String(a.ratePct).replace('.', ',')}%/năm`);
  if (mat) parts.push(`đáo hạn ${fmtDMY(mat)}`);
  if (it) parts.push(`lãi ~${moneyShort(it)}${a.payout === 'hang-thang' ? '/tháng' : ''}`);
  return parts.join(' · ');
}
/** Dải 12 ô cho thu thêm (không gồm nguồn hằng tháng): tổng kỳ vọng (kịch bản Thường) theo tháng lịch. */
export function extrasStripHTML(list, { now = new Date(), expected = null } = {}) {
  const a = ymStart(now), b = ymEnd12(now);
  const exp = expected || ((x, due) => expectedLocal(x, due, 'thuong', list));
  const sum = Array(12).fill(0); const cnt = Array(12).fill(0);
  for (const x of list) {
    if (x.active === false || x.cashflow === false || isMonthlySched(x) || isBaseLocal(x) || x.incomeKind === 'lai-dau-tu') continue;
    for (const d of sched.dueDates({ ...x, type: 'thu' }, a, b)) { const v = exp(x, d, 'thuong'); if (!v) continue; const m = Number(d.slice(5, 7)) - 1; sum[m] += v; cnt[m]++; }
  }
  if (!cnt.some(Boolean)) return '';
  const on = sum.map((v, i) => ({ m: i + 1, v, c: cnt[i] })).filter((c) => c.c);
  return `<div class="pf-strip pf-strip--in" role="img" aria-label="Thưởng và thu khác theo tháng: ${esc(on.map((c) => `tháng ${c.m} ${moneyShort(c.v)}`).join(', '))}">
    ${sum.map((v, i) => `<span class="pf-strip__cell${cnt[i] ? ' is-on' : ''}"><b>T${i + 1}</b><i>${cnt[i] ? esc(moneyShort(v).replace('tr', '')) : ''}</i></span>`).join('')}</div>`;
}
