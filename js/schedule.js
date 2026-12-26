// Bộ tính lịch DUY NHẤT của Kipi (docs/ba/INCOME_SCHEDULE_SPEC.md §5.1, §5.2).
// Thuần logic: không import gì, không đụng state/DOM. Dùng chung cho nguồn thu (profile.incomes) và khoản định kỳ (Recurring).
//
// Schedule = {
//   freq: 'week'|'month'|'quarter'|'year'|'months'|'once',
//   interval: 1 ('month' + 6 = mỗi kỳ; 'month' + N = mỗi N tháng),
//   day: 1–31 (31 = cuối tháng) | 0–6 khi 'week' | null = chưa rõ ngày,
//   days?: number[] (2 lần/tháng; có thì day = days[0]),
//   month?: 1–12 (tháng neo cho 'year' | 'quarter' | 'month' interval > 1),
//   months?: number[] (1–12, khi freq = 'months'),
//   startDate: 'YYYY-MM-DD' ('once' = ngày duy nhất), endDate: 'YYYY-MM-DD' | null }
//
// Quy tắc neo duy nhất: có `month` thì neo theo `month`, không thì theo tháng của `startDate`.
// `day: null`: khoản thu tính vào CUỐI THÁNG, khoản chi tính vào NGÀY 1 (thận trọng).

const pad = (n) => String(n).padStart(2, '0');
const ymdOfDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const toDate = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymdOfDate(d); };
const dayDiff = (a, b) => Math.round((toDate(b) - toDate(a)) / 86400000);
const dim = (y, m0) => new Date(y, m0 + 1, 0).getDate();
/** Ngày d của tháng chỉ số mi (= năm*12 + tháng0); d vượt số ngày của tháng → ngày cuối tháng. */
const ymdAt = (mi, d) => { const y = Math.floor(mi / 12), m0 = ((mi % 12) + 12) % 12; return `${y}-${pad(m0 + 1)}-${pad(Math.min(Math.max(1, d), dim(y, m0)))}`; };
const monthIndex = (s) => { const d = toDate(s); return d.getFullYear() * 12 + d.getMonth(); };
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const num = (v) => (v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null);

export const FREQS = ['week', 'month', 'quarter', 'year', 'months', 'once'];

/** Ngày áp dụng khi tính hạn: day null → thu: 31 (cuối tháng), chi: 1. */
export function effectiveDay(s) {
  const d = num(s?.day);
  if (d != null) return d;
  if (s?.freq === 'week') return 0;
  return s?.type === 'thu' ? 31 : 1;
}

/** Chuẩn hóa một lịch (không sửa đối tượng gốc). Dữ liệu cũ thiếu freq → 'month'. */
export function normalize(s = {}) {
  const freq = FREQS.includes(s.freq) ? s.freq : 'month';
  const interval = Math.max(1, Math.round(Number(s.interval) || 1));
  const days = Array.isArray(s.days) ? [...new Set(s.days.map(Number).filter((x) => x >= 1 && x <= 31))].sort((a, b) => a - b) : null;
  const months = Array.isArray(s.months) ? [...new Set(s.months.map(Number).filter((x) => x >= 1 && x <= 12))] : null;
  let day = num(s.day);
  if (days && days.length && day == null) day = days[0];
  const month = num(s.month) && Number(s.month) >= 1 && Number(s.month) <= 12 ? Number(s.month) : null;
  return {
    ...s, freq, interval, day, days: days && days.length ? days : null, month, months: months && months.length ? months : null,
    startDate: DATE_RE.test(s.startDate || '') ? s.startDate : null, endDate: DATE_RE.test(s.endDate || '') ? s.endDate : null,
  };
}

/** Lịch còn hiệu lực vào ngày `date` (chưa kết thúc, không tắt). */
export function isActiveOn(s, date) {
  if (!s || s.active === false) return false;
  if (s.endDate && date && s.endDate < date) return false;
  return true;
}

/**
 * Các ngày đến hạn của lịch s trong [from, to] (chuỗi 'YYYY-MM-DD', tăng dần).
 * Không xét `active` (store.dueDates xưa cũng không); analysis.duesBetween tự bỏ khoản tắt.
 */
export function dueDates(s, from, to) {
  const out = [];
  if (!s || !from || !to || from > to) return out;
  const n = normalize(s);
  const start = n.startDate || '0000-01-01';
  const lo = from < start ? start : from;
  const hi = n.endDate && n.endDate < to ? n.endDate : to;
  if (lo > hi) return out;
  const iv = n.interval;
  if (n.freq === 'once') {
    const d = n.startDate;
    if (d && d >= lo && d <= hi) out.push(d);
    return out;
  }
  if (n.freq === 'week') {
    const wd = ((Math.round(effectiveDay(n)) % 7) + 7) % 7;
    let d = lo; let guard = 0;
    while (toDate(d).getDay() !== wd && guard++ < 7) d = addDays(d, 1);
    for (; d <= hi; d = addDays(d, 7)) {
      if (iv > 1 && n.startDate && (((Math.floor(dayDiff(n.startDate, d) / 7)) % iv) + iv) % iv !== 0) continue;
      out.push(d);
    }
    return out;
  }
  const loM = monthIndex(lo), hiM = monthIndex(hi);
  const day = effectiveDay(n);
  const dayList = n.freq === 'month' && n.days ? n.days : [day];
  let test;
  if (n.freq === 'months') {
    const set = new Set(n.months || [n.month || (n.startDate ? toDate(n.startDate).getMonth() + 1 : 1)]);
    test = (mi) => set.has((((mi % 12) + 12) % 12) + 1);
  } else if (n.freq === 'month' && iv === 1) {
    test = () => true;
  } else {
    const step = n.freq === 'quarter' ? 3 * iv : n.freq === 'year' ? 12 * iv : iv;
    const sd = n.startDate ? toDate(n.startDate) : toDate(lo);
    const anchor = n.month ? sd.getFullYear() * 12 + (n.month - 1) : sd.getFullYear() * 12 + sd.getMonth();
    test = (mi) => (((mi - anchor) % step) + step) % step === 0;
  }
  for (let mi = loM; mi <= hiM; mi++) {
    if (!test(mi)) continue;
    const seen = new Set();
    for (const dd of dayList) {
      const d = ymdAt(mi, dd);
      if (seen.has(d)) continue;
      seen.add(d);
      if (d >= lo && d <= hi) out.push(d);
    }
  }
  return out.sort();
}

/**
 * Số tiền của hạn `due` (V2 §4.1): lịch 2 lần/tháng có `dayAmounts` (song song `days`) → số của ngày đó; không thì `amount`.
 * Ngày 31 trong tháng ngắn (hạn rơi vào ngày cuối tháng) vẫn khớp ô 31.
 */
export function amountAt(s, due) {
  if (!s) return 0;
  const n = normalize(s);
  const amts = Array.isArray(s.dayAmounts) ? s.dayAmounts : null;
  if (amts && amts.length && n.days && due && DATE_RE.test(due)) {
    const dd = Number(due.slice(8, 10));
    const [y, m] = due.split('-').map(Number);
    const last = dim(y, m - 1);
    const raw = Array.isArray(s.days) ? s.days.map(Number) : n.days;
    let i = raw.findIndex((x) => Math.min(x, last) === dd);
    if (i < 0) i = n.days.findIndex((x) => Math.min(x, last) === dd);
    if (i >= 0 && amts[i] != null && Number.isFinite(Number(amts[i]))) return Number(amts[i]);
  }
  return Number(s.amount) || 0;
}

/**
 * Như dueDates nhưng áp `s.shifted` ({ [hạn gốc]: hạn mới }, V2 §3.3 "Lùi 1 tháng"): bỏ hạn gốc, thêm hạn mới nếu nằm trong [from, to].
 */
export function dueDatesShifted(s, from, to) {
  const sh = s && s.shifted && typeof s.shifted === 'object' ? s.shifted : null;
  if (!sh || !Object.keys(sh).length) return dueDates(s, from, to);
  const moved = new Set(Object.keys(sh));
  const out = dueDates(s, from, to).filter((d) => !moved.has(d));
  for (const [orig, nd] of Object.entries(sh)) {
    if (!DATE_RE.test(orig) || !DATE_RE.test(String(nd))) continue;
    if (nd >= from && nd <= to && !out.includes(nd)) out.push(nd);
  }
  return out.sort();
}

/** Số hạn của lịch trong tháng ym ('YYYY-MM'). */
export function duesInMonth(s, ym) {
  const [y, m] = ym.split('-').map(Number);
  return dueDates(s, `${ym}-01`, `${ym}-${pad(dim(y, m - 1))}`);
}

/** Số ngày tìm tới khi dò hạn kế tiếp (đủ cho 'year' interval 24). */
function horizon(s) {
  const n = normalize(s);
  const months = n.freq === 'year' ? 12 * n.interval : n.freq === 'quarter' ? 3 * n.interval : n.freq === 'months' ? 12 : n.freq === 'month' ? n.interval : 1;
  return Math.max(800, months * 31 + 62);
}

/** Hạn đầu tiên ≥ after chưa xử lý (handled(due) = false), hoặc null. */
export function nextDue(s, after, handled = () => false) {
  if (!s) return null;
  const a = after || ymdOfDate(new Date());
  if (normalize(s).freq === 'once') { const d = dueDates(s, a, '9999-12-31')[0]; return d && !handled(d) ? d : null; }
  const list = dueDates(s, a, addDays(a, horizon(s)));
  return list.find((d) => !handled(d)) || null;
}

/** Hạn gần nhất trước `before` (không gồm before), hoặc null. */
export function prevDue(s, before) {
  if (!s || !before) return null;
  const list = dueDates(s, addDays(before, -horizon(s)), addDays(before, -1));
  return list.length ? list[list.length - 1] : null;
}

/**
 * Quy đều một khoản ra tháng (§4.1). Khoản tắt hoặc đã kết thúc (endDate < today) = 0; 'once' = 0.
 * opts.amount: số tiền dùng thay s.amount (kịch bản thận trọng). opts.today: 'YYYY-MM-DD' để xét kết thúc.
 */
export function perMonth(s, { amount, today } = {}) {
  if (!s || s.active === false) return 0;
  const t = today || ymdOfDate(new Date());
  if (s.endDate && s.endDate < t) return 0;
  const n = normalize(s);
  const a = Number(amount ?? s.amount) || 0;
  switch (n.freq) {
    case 'month': return (a * (n.days ? n.days.length : 1)) / n.interval;
    case 'quarter': return a / 3 / n.interval;
    case 'year': return a / 12 / n.interval;
    case 'months': return (a * (n.months ? n.months.length : 1)) / 12;
    case 'week': return (a * 52) / 12 / n.interval;
    default: return 0; // once
  }
}

/** Lịch hằng tháng đều đặn (1 lần mỗi tháng, mỗi tháng đều có) — không phải "khoản theo kỳ". */
export function isMonthly(s) {
  const n = normalize(s);
  return (n.freq === 'month' && n.interval === 1) || n.freq === 'week';
}

/**
 * Số tháng mà một lần đóng ứng với (cho spreadMonthsOf, H2): month → interval, quarter → 3·iv, year → 12·iv,
 * months → số tháng từ hạn `due` tới hạn kế (T8→T1 = 5, T1→T8 = 7), week/once → 1. Tối đa 24.
 */
export function gapMonths(s, due) {
  if (!s) return 1;
  const n = normalize(s);
  let m;
  if (n.freq === 'month') m = n.days && n.days.length > 1 ? 1 : n.interval;
  else if (n.freq === 'quarter') m = 3 * n.interval;
  else if (n.freq === 'year') m = 12 * n.interval;
  else if (n.freq === 'months') {
    const ms = [...(n.months || [1])].sort((a, b) => a - b);
    if (ms.length <= 1) m = 12;
    else if (due && DATE_RE.test(due)) {
      const cur = Number(due.slice(5, 7));
      const nxt = ms.find((x) => x > cur) ?? ms[0] + 12;
      m = nxt - cur;
    } else m = Math.round(12 / ms.length);
  } else m = 1;
  return Math.min(24, Math.max(1, m));
}

// ---------------------------------------------------------------- Nhãn & .ics
const WD = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
const dayText = (s) => { const d = num(s.day); return d == null ? 'chưa rõ ngày' : d >= 31 ? 'cuối tháng' : `ngày ${d}`; };
const dmText = (d, m) => (d == null ? `T${m}` : d >= 31 ? `cuối T${m}` : `${d}/${m}`);
/** Các tháng (1–12) có hạn trong một năm, theo thứ tự từ tháng neo: quý neo T1 → [1,4,7,10]. */
export function monthsOfYear(s) {
  const n = normalize(s);
  if (n.freq === 'months') return [...(n.months || [])];
  if (n.freq === 'year') return [n.month || (n.startDate ? toDate(n.startDate).getMonth() + 1 : 1)];
  const step = n.freq === 'quarter' ? 3 * n.interval : n.freq === 'month' ? n.interval : 0;
  if (!step || step === 1) return [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const a = n.month || (n.startDate ? toDate(n.startDate).getMonth() + 1 : 1);
  if (step > 12) return [a];
  const out = [];
  for (let k = 0; k < 12 / step + 1; k++) { const m = ((a - 1 + k * step) % 12) + 1; if (!out.includes(m)) out.push(m); }
  return out.sort((x, y) => x - y);
}

/** "Hằng tháng · ngày 5", "2 lần/tháng · 5, 20", "Hằng quý · T1, T4, T7, T10", "Hằng năm · 15/8", "Theo tháng · 10/8, 10/1", … */
export function scheduleLabel(s) {
  if (!s) return '';
  const n = normalize(s);
  const d = num(n.day);
  switch (n.freq) {
    case 'week': return (n.interval > 1 ? `Mỗi ${n.interval} tuần` : 'Hằng tuần') + ` · ${WD[((d ?? 0) % 7 + 7) % 7]}`;
    case 'month':
      if (n.days && n.days.length > 1) return `${n.days.length} lần/tháng · ${n.days.map((x) => (x >= 31 ? 'cuối tháng' : x)).join(', ')}`;
      if (n.interval === 1) return `Hằng tháng · ${dayText(n)}`;
      return `${n.interval === 6 ? 'Mỗi kỳ (6 tháng)' : `Mỗi ${n.interval} tháng`} · ${monthsOfYear(n).map((m) => `T${m}`).join(', ')}${d == null ? '' : ` · ${dayText(n)}`}`;
    case 'quarter': return `Hằng quý · ${monthsOfYear(n).map((m) => `T${m}`).join(', ')}${d == null ? '' : ` · ${dayText(n)}`}`;
    case 'year': return `Hằng năm · ${dmText(d, monthsOfYear(n)[0])}`;
    case 'months': return `Theo tháng · ${(n.months || []).map((m) => dmText(d, m)).join(', ')}`;
    case 'once': return n.startDate ? `Một lần · ${n.startDate.slice(8, 10)}/${n.startDate.slice(5, 7)}/${n.startDate.slice(0, 4)}` : 'Một lần';
    default: return '';
  }
}

/**
 * Chuỗi RRULE (không có tiền tố "RRULE:") cho file .ics. 'once' → '' (không lặp).
 * 'months' → FREQ=YEARLY;BYMONTH=8,1;BYMONTHDAY=10 · days → BYMONTHDAY=5,20 · ngày 31 → BYMONTHDAY=-1.
 */
export function toRRule(s) {
  if (!s) return '';
  const n = normalize(s);
  if (n.freq === 'once') return '';
  const md = (x) => (x >= 31 ? -1 : x);
  const ed = effectiveDay(n);
  let rule;
  if (n.freq === 'week') rule = `FREQ=WEEKLY;BYDAY=${['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][((ed % 7) + 7) % 7]}${n.interval > 1 ? `;INTERVAL=${n.interval}` : ''}`;
  else if (n.freq === 'quarter') rule = `FREQ=MONTHLY;INTERVAL=${3 * n.interval};BYMONTHDAY=${md(ed)}`;
  else if (n.freq === 'year') rule = `FREQ=YEARLY;BYMONTH=${monthsOfYear(n)[0]};BYMONTHDAY=${md(ed)}${n.interval > 1 ? `;INTERVAL=${n.interval}` : ''}`;
  else if (n.freq === 'months') rule = `FREQ=YEARLY;BYMONTH=${(n.months || []).join(',')};BYMONTHDAY=${md(ed)}`;
  else rule = `FREQ=MONTHLY;BYMONTHDAY=${(n.days || [ed]).map(md).join(',')}${n.interval > 1 ? `;INTERVAL=${n.interval}` : ''}`;
  if (n.endDate) rule += `;UNTIL=${n.endDate.replace(/-/g, '')}`;
  return rule;
}

// ---------------------------------------------------------------- Bộ chọn lịch (§2.5)
/**
 * Các lựa chọn của bộ chọn lịch dùng chung. Mỗi mục:
 *  id, name, match(s) → boolean, toSchedule(fields) → phần Schedule, fromSchedule(s) → fields cho form.
 * fields: { day, days, month, months, interval, startDate, weekday }.
 */
const pickDay = (f, dflt = 1) => (f.day === null ? null : num(f.day) ?? dflt);
export const FREQ_OPTIONS = [
  { id: 'month', name: 'Hằng tháng',
    match: (s) => { const n = normalize(s); return n.freq === 'month' && n.interval === 1 && !(n.days && n.days.length > 1); },
    toSchedule: (f = {}) => ({ freq: 'month', interval: 1, day: pickDay(f), days: null, month: null, months: null }),
    fromSchedule: (s) => ({ day: normalize(s).day }) },
  { id: 'twice', name: '2 lần/tháng',
    match: (s) => { const n = normalize(s); return n.freq === 'month' && n.interval === 1 && !!(n.days && n.days.length > 1); },
    toSchedule: (f = {}) => { const days = (f.days && f.days.length ? f.days : [num(f.day) ?? 5, 20]).map(Number); return { freq: 'month', interval: 1, days, day: days[0], month: null, months: null }; },
    fromSchedule: (s) => { const n = normalize(s); return { days: n.days || [n.day ?? 5, 20] }; } },
  { id: 'quarter', name: 'Hằng quý',
    match: (s) => normalize(s).freq === 'quarter',
    toSchedule: (f = {}) => ({ freq: 'quarter', interval: 1, day: pickDay(f), month: num(f.month) ?? 1, days: null, months: null }),
    fromSchedule: (s) => { const n = normalize(s); return { day: n.day, month: n.month ?? monthsOfYear(n)[0] }; } },
  { id: 'ky', name: 'Mỗi kỳ (6 tháng)',
    match: (s) => { const n = normalize(s); return n.freq === 'month' && n.interval === 6; },
    toSchedule: (f = {}) => ({ freq: 'month', interval: 6, day: pickDay(f), month: num(f.month) ?? 1, days: null, months: null }),
    fromSchedule: (s) => { const n = normalize(s); return { day: n.day, month: n.month ?? monthsOfYear(n)[0] }; } },
  { id: 'year', name: 'Hằng năm',
    match: (s) => normalize(s).freq === 'year',
    toSchedule: (f = {}) => ({ freq: 'year', interval: 1, day: pickDay(f), month: num(f.month) ?? 1, days: null, months: null }),
    fromSchedule: (s) => { const n = normalize(s); return { day: n.day, month: n.month ?? monthsOfYear(n)[0] }; } },
  { id: 'months', name: 'Theo tháng',
    match: (s) => normalize(s).freq === 'months',
    toSchedule: (f = {}) => ({ freq: 'months', interval: 1, day: pickDay(f), months: (f.months && f.months.length ? f.months : [num(f.month) ?? 1]).map(Number), month: null, days: null }),
    fromSchedule: (s) => { const n = normalize(s); return { day: n.day, months: n.months || [] }; } },
  { id: 'every-n', name: 'Mỗi N tháng',
    match: (s) => { const n = normalize(s); return n.freq === 'month' && n.interval > 1 && n.interval !== 6; },
    toSchedule: (f = {}) => ({ freq: 'month', interval: Math.min(24, Math.max(2, num(f.interval) ?? 2)), day: pickDay(f), month: num(f.month) ?? 1, days: null, months: null }),
    fromSchedule: (s) => { const n = normalize(s); return { day: n.day, interval: n.interval, month: n.month ?? monthsOfYear(n)[0] }; } },
  { id: 'once', name: 'Một lần',
    match: (s) => normalize(s).freq === 'once',
    toSchedule: (f = {}) => ({ freq: 'once', interval: 1, startDate: f.startDate || null, day: f.startDate ? Number(f.startDate.slice(8, 10)) : null, days: null, month: null, months: null }),
    fromSchedule: (s) => ({ startDate: normalize(s).startDate }) },
  { id: 'week', name: 'Hằng tuần',
    match: (s) => normalize(s).freq === 'week',
    toSchedule: (f = {}) => ({ freq: 'week', interval: Math.max(1, num(f.interval) ?? 1), day: num(f.weekday ?? f.day) ?? 1, days: null, month: null, months: null }),
    fromSchedule: (s) => { const n = normalize(s); return { weekday: n.day ?? 1, interval: n.interval }; } },
];
/** id lựa chọn của bộ chọn lịch ứng với một lịch ('month' | 'twice' | 'quarter' | 'ky' | 'year' | 'months' | 'every-n' | 'once' | 'week'). */
export function freqOptionOf(s) { return (FREQ_OPTIONS.find((o) => o.match(s || {})) || FREQ_OPTIONS[0]).id; }

/** Kỳ tới cách `today` bao nhiêu ngày (null nếu không còn hạn) — giao diện hỏi lại khi > 300 ngày (§2.5, AC-I22). */
export function daysToNext(s, today = ymdOfDate(new Date())) {
  const d = nextDue(s, today);
  return d ? dayDiff(today, d) : null;
}

export const _util = { toDate, addDays, dayDiff, ymdOfDate, dim, monthIndex };
export default { amountAt, dueDatesShifted, dueDates, duesInMonth, nextDue, prevDue, perMonth, gapMonths, isMonthly, scheduleLabel, toRRule, FREQ_OPTIONS, freqOptionOf, normalize, effectiveDay, isActiveOn, monthsOfYear, daysToNext };
