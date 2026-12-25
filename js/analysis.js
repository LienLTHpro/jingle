// Phân tích chi tiêu & gợi ý — THUẦN LOGIC, không đụng DOM/localStorage, chạy được bằng node.
//
// Mọi hàm nhận "nguồn dữ liệu" `src` ở một trong hai dạng:
//   1) Đối tượng store thật (js/store.js) — có các hàm transactions(), settings(), activeFormula(), categories().
//   2) Dữ liệu thuần: { transactions: Transaction[], settings: Settings, formula: Formula, categories: Category[] }
//      (dùng trong tests/analysis.test.mjs — KHÔNG import store.js vì store dùng localStorage).
// Hạn mức hũ được tự tính từ formula + settings.monthlyIncome (giống store.budgetFor), nên không cần store.
//
// Quy ước: "chi tiêu thực" (consume) = tổng chi TRỪ hạng mục 'tiet-kiem' (vì để dành không phải tiêu xài).
// savingRate = (thu − chi tiêu thực) / thu  — phần thu nhập không bị tiêu đi (gồm cả khoản đã chuyển tiết kiệm).
import { moneyShort, monthLabel } from './format.js';

// ---------------------------------------------------------------- Ngày tháng (chuỗi 'YYYY-MM-DD', giờ địa phương)
const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
const dayDiff = (a, b) => Math.round((toDate(b) - toDate(a)) / 86400000); // số ngày từ a tới b
const dm = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
const my = (s) => `${Number(s.slice(5, 7))}/${s.slice(0, 4)}`;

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
  if (kind === 'day') {
    const s = ymd(d), p = ymd(addDays(d, -1));
    return { kind, from: s, to: s, label: `Ngày ${dm(s)}/${y}`, prevFrom: p, prevTo: p, prevLabel: 'hôm trước' };
  }
  if (kind === 'week') {
    const mon = addDays(d, -((d.getDay() + 6) % 7));
    const from = ymd(mon), to = ymd(addDays(mon, 6));
    return { kind, from, to, label: `Tuần ${dm(from)} – ${dm(to)}`, prevFrom: ymd(addDays(mon, -7)), prevTo: ymd(addDays(mon, -1)), prevLabel: 'tuần trước' };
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

// ---------------------------------------------------------------- Nguồn dữ liệu
const ESSENTIAL = ['an-uong', 'di-cho', 'nha-cua', 'hoa-don', 'di-lai', 'con-cai', 'bao-hiem', 'suc-khoe', 'tra-no'];
const SAVING = 'tiet-kiem';
const HOUSING = ['nha-cua', 'hoa-don'];
const FIXED = ['nha-cua', 'hoa-don', 'bao-hiem', 'tra-no', 'tiet-kiem']; // khoản cố định, không ngoại suy theo ngày
const WD = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

export function toData(src) {
  if (!src) return { transactions: [], settings: {}, formula: null, categories: [] };
  if (typeof src.transactions === 'function') {
    return { transactions: src.transactions(), settings: src.settings() || {}, formula: src.activeFormula?.() || null, categories: src.categories?.() || [] };
  }
  return { transactions: src.transactions || [], settings: src.settings || {}, formula: src.formula || null, categories: src.categories || [] };
}

function helpers(D) {
  const catMap = new Map(D.categories.map((c) => [c.id, c]));
  const buckets = D.formula?.buckets || [];
  const income = Number(D.settings.monthlyIncome) || 0;
  return {
    cat: (id) => catMap.get(id) || { id, name: id === 'khac-thu' ? 'Thu khác' : 'Chi khác', icon: '📦' },
    bucketOf: (cid) => buckets.find((b) => (b.categoryIds || []).includes(cid)) || null,
    limitOf: (b) => (!b ? 0 : b.mode === 'amount' ? Number(b.value) || 0 : Math.round(income * (Number(b.value) || 0) / 100)),
    buckets, income,
  };
}

/** Kỳ trước có được ghi chép đầy đủ không (khoản đầu tiên không muộn hơn đầu kỳ trước quá 3 ngày) — tránh so sánh lệch khi mới dùng app. */
export function covers(txs, from) {
  let first = null;
  for (const t of txs || []) if (!first || t.date < first) first = t.date;
  return !!first && dayDiff(first, from) >= -3;
}
const inRange = (txs, from, to) => txs.filter((t) => t.date >= from && t.date <= to);
const sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + (Number(f(x)) || 0), 0);
const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);
const round10k = (v) => Math.round(v / 10000) * 10000;
const round100k = (v) => Math.max(100000, Math.round(v / 100000) * 100000);

// ---------------------------------------------------------------- Tổng hợp
/**
 * summarize(txs, {from,to}, {today?}) → {
 *   income, expense, consume, saved, net, savingRate (0..1|null), count,
 *   byCategory: [{id, amount, count, share}] (chi, giảm dần), incomeByCategory: [...],
 *   byDay: [{date, expense, income}] (đủ mọi ngày trong khoảng), byMonth: [{ym, expense, income}],
 *   avgPerDay (chi tiêu thực / số ngày đã qua), days, elapsedDays, topExpenses: Transaction[5]
 * }
 */
export function summarize(txs, { from, to }, { today } = {}) {
  const list = inRange(txs || [], from, to);
  const exp = list.filter((t) => t.type === 'chi');
  const inc = list.filter((t) => t.type === 'thu');
  const income = sum(inc, (t) => t.amount), expense = sum(exp, (t) => t.amount);
  const saved = sum(exp.filter((t) => t.categoryId === SAVING), (t) => t.amount);
  const consume = expense - saved;

  const group = (arr, total) => {
    const m = new Map();
    for (const t of arr) { const g = m.get(t.categoryId) || { id: t.categoryId, amount: 0, count: 0 }; g.amount += t.amount; g.count++; m.set(t.categoryId, g); }
    return [...m.values()].map((g) => ({ ...g, share: total ? g.amount / total : 0 })).sort((a, b) => b.amount - a.amount);
  };

  const days = dayDiff(from, to) + 1;
  const byDayMap = new Map();
  for (let i = 0; i < days; i++) byDayMap.set(ymd(addDays(toDate(from), i)), { date: ymd(addDays(toDate(from), i)), expense: 0, income: 0 });
  const byMonthMap = new Map();
  for (const r of byDayMap.values()) { const k = r.date.slice(0, 7); if (!byMonthMap.has(k)) byMonthMap.set(k, { ym: k, expense: 0, income: 0 }); }
  for (const t of list) {
    const r = byDayMap.get(t.date), mo = byMonthMap.get(t.date.slice(0, 7));
    const key = t.type === 'thu' ? 'income' : 'expense';
    if (r) r[key] += t.amount;
    if (mo) mo[key] += t.amount;
  }
  const todayStr = today || ymd(new Date());
  const elapsedDays = todayStr < from ? 0 : todayStr > to ? days : dayDiff(from, todayStr) + 1;

  return {
    from, to, income, expense, consume, saved, net: income - expense, count: list.length,
    savingRate: income > 0 ? (income - consume) / income : null,
    byCategory: group(exp, expense), incomeByCategory: group(inc, income),
    byDay: [...byDayMap.values()], byMonth: [...byMonthMap.values()],
    days, elapsedDays, avgPerDay: elapsedDays ? Math.round(consume / elapsedDays) : 0,
    topExpenses: [...exp].sort((a, b) => b.amount - a.amount).slice(0, 5),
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

/** Chi theo hũ của công thức trong một khoảng → [{bucket, spent, limit, ratio}] (limit tính theo tháng × số tháng). */
export function bucketUsage(src, { from, to }, months = 1) {
  const D = toData(src), H = helpers(D);
  const exp = inRange(D.transactions, from, to).filter((t) => t.type === 'chi');
  return H.buckets.map((b) => {
    const spent = sum(exp.filter((t) => (b.categoryIds || []).includes(t.categoryId)), (t) => t.amount);
    const limit = H.limitOf(b) * months;
    return { bucket: b, spent, limit, ratio: limit ? spent / limit : null };
  });
}

// ---------------------------------------------------------------- Thói quen nhỏ lặp lại
const STOP = new Set(['ngày', 'lúc', 'hôm', 'nay', 'qua', 'sáng', 'trưa', 'chiều', 'tối', 'mua', 'tiền', 'trả', 'hết', 'k', 'đ', 'tr', 'nghìn', 'ngàn', 'triệu', 'cho', 'một', 'hai', 'ly', 'cốc', 'đi']);
const normNote = (s) => String(s || '').toLowerCase().replace(/[^\p{L}\s]/gu, ' ').split(/\s+/)
  .filter((w) => w && !STOP.has(w)).join(' ');

function smallHabits(exp, H, { maxEach = 200000, minCount = 4 } = {}) {
  const m = new Map();
  for (const t of exp) {
    if (t.amount > maxEach || t.categoryId === SAVING) continue;
    const key = normNote(t.note) || 'cat:' + t.categoryId;
    const g = m.get(key) || { key, count: 0, total: 0, categoryId: t.categoryId, notes: new Map() };
    g.count++; g.total += t.amount;
    const raw = String(t.note || '').replace(/[0-9][0-9.,]*\s*(k|đ|tr|nghìn|ngàn|triệu)?/gi, '').replace(/\s+/g, ' ').trim();
    if (raw) g.notes.set(raw.toLowerCase(), { raw, n: (g.notes.get(raw.toLowerCase())?.n || 0) + 1 });
    m.set(key, g);
  }
  // Thói quen = lặp lại nhiều lần → ưu tiên số lần, sau đó tới tổng tiền
  return [...m.values()].filter((g) => g.count >= minCount).map((g) => {
    const top = [...g.notes.values()].sort((a, b) => b.n - a.n)[0];
    const label = g.key.startsWith('cat:') || !top ? H.cat(g.categoryId).name : top.raw.charAt(0).toUpperCase() + top.raw.slice(1);
    const { notes, ...rest } = g;
    return { ...rest, label, icon: H.cat(g.categoryId).icon };
  }).sort((a, b) => b.count - a.count || b.total - a.total);
}

// ---------------------------------------------------------------- Nhận xét
const ORDER = { warn: 0, good: 1, tip: 2 };
const TOO_LITTLE = { kind: 'tip', icon: '📝', title: 'Ghi thêm vài ngày để mình phân tích chính xác hơn', body: 'Khi có từ 5 khoản trở lên, Khéo Chi sẽ chỉ ra bạn đang tiêu nhiều ở đâu và nên bớt khoản nào.' };

/**
 * insights({ store, now, period }) → [{kind:'warn'|'good'|'tip', icon, title, body, amount?}]
 * `store` là store thật hoặc dữ liệu thuần (xem đầu file). `period` ∈ PERIODS (mặc định 'month').
 * Chỉ nói điều dữ liệu chứng minh; mỗi nhận xét đều có ngưỡng tối thiểu.
 */
export function insights({ store, now = new Date(), period = 'month' } = {}) {
  const D = toData(store), H = helpers(D);
  const R = periodRange(period, now);
  const today = ymd(now);
  const cur = summarize(D.transactions, R, { today });
  if (cur.count < 5) return [TOO_LITTLE];
  const prev = summarize(D.transactions, { from: R.prevFrom, to: R.prevTo }, { today });
  const out = [];
  const months = R.months || 1;
  const isCurrent = today >= R.from && today <= R.to;
  const exp = inRange(D.transactions, R.from, R.to).filter((t) => t.type === 'chi');

  // 1) Hũ vượt / sắp vượt hạn mức (kỳ tháng)
  if (period === 'month') {
    for (const u of bucketUsage(D, R)) {
      if (!u.limit) continue;
      const nm = u.bucket.name;
      if (u.spent > u.limit) out.push({ kind: 'warn', icon: '🚨', title: `Hũ ${nm} đã vượt hạn mức ${moneyShort(u.spent - u.limit)}`, body: `Đã chi ${moneyShort(u.spent)} / hạn mức ${moneyShort(u.limit)} trong ${R.label.toLowerCase()}.`, amount: u.spent - u.limit });
      else if (isCurrent && u.ratio >= 0.85 && daysInMonth(now.getFullYear(), now.getMonth()) > now.getDate()) out.push({ kind: 'warn', icon: '⚠️', title: `Hũ ${nm} sắp chạm ngưỡng`, body: `Đã dùng ${Math.round(u.ratio * 100)}% hạn mức, chỉ còn ${moneyShort(u.limit - u.spent)} cho ${daysInMonth(now.getFullYear(), now.getMonth()) - now.getDate()} ngày còn lại.`, amount: u.limit - u.spent });
    }
    if (!H.buckets.some((b) => H.limitOf(b) > 0)) out.push({ kind: 'tip', icon: '🎯', title: 'Nhập thu nhập tháng để có hạn mức cho từng hũ', body: 'Vào Cài đặt → Thu nhập, Khéo Chi sẽ tự chia hạn mức theo công thức bạn chọn và báo khi sắp vượt.' });
  }

  // 2) Hạng mục tăng / giảm mạnh so với kỳ trước (chỉ khi kỳ trước được ghi đầy đủ)
  if (prev.count >= 3 && covers(D.transactions, R.prevFrom)) {
    const cmp = compare(cur, prev).byCategory.filter((c) => c.id !== SAVING);
    const minDiff = Math.max(200000 * months, cur.expense * 0.05);
    cmp.filter((c) => c.prev > 0 && c.pct >= 20 && c.diff >= minDiff).slice(0, 2).forEach((c) => {
      out.push({ kind: 'warn', icon: '📈', title: `${H.cat(c.id).name} tăng ${c.pct}% so với ${R.prevLabel} (+${moneyShort(c.diff)})`, body: `Từ ${moneyShort(c.prev)} lên ${moneyShort(c.cur)}. Xem lại vài khoản lớn nhất trong mục này nhé.`, amount: c.diff });
    });
    const down = [...cmp].reverse().find((c) => c.prev > 0 && c.pct <= -20 && -c.diff >= minDiff);
    if (down) out.push({ kind: 'good', icon: '👏', title: `${H.cat(down.id).name} giảm ${-down.pct}% so với ${R.prevLabel}`, body: `Bớt được ${moneyShort(-down.diff)} (từ ${moneyShort(down.prev)} còn ${moneyShort(down.cur)}). Giữ nhịp này nhé!`, amount: -down.diff });
  }

  // 3) Khoản nhỏ lặp lại nhiều
  const habit = smallHabits(exp, H)[0];
  if (habit && habit.total >= 150000 * months) {
    const perMonth = round10k(habit.total / 3 / months);
    out.push({ kind: 'tip', icon: habit.icon || '☕', title: `${habit.label} ${habit.count} lần, tổng ${moneyShort(habit.total)}`, body: `Bớt 1/3 số lần là tiết kiệm được khoảng ${moneyShort(perMonth)}/tháng.`, amount: perMonth });
  }

  // 4) Tỉ lệ tiết kiệm
  if (cur.income > 0 && (!isCurrent || cur.elapsedDays >= Math.min(cur.days, 10))) {
    const r = Math.round(cur.savingRate * 100);
    if (cur.consume > cur.income) out.push({ kind: 'warn', icon: '🔻', title: `Chi tiêu vượt thu nhập ${moneyShort(cur.consume - cur.income)}`, body: `Thu ${moneyShort(cur.income)}, đã tiêu ${moneyShort(cur.consume)}. Nên rà lại các khoản không thiết yếu.`, amount: cur.consume - cur.income });
    else if (r >= 20) out.push({ kind: 'good', icon: '🐷', title: `Bạn giữ lại được ${r}% thu nhập`, body: `Tương đương ${moneyShort(cur.income - cur.consume)} — đạt mức khuyến nghị từ 20% trở lên.`, amount: cur.income - cur.consume });
    else out.push({ kind: 'tip', icon: '🐷', title: `Mới giữ lại được ${r}% thu nhập`, body: `Mức thường được khuyên là 20%. Cần để dành thêm khoảng ${moneyShort(cur.income * 0.2 - (cur.income - cur.consume))} để chạm mốc đó.`, amount: Math.round(cur.income * 0.2 - (cur.income - cur.consume)) });
  }

  // 5) Ngày trong tuần tiêu nhiều nhất (cần ≥ 14 ngày, ≥ 7 ngày có chi)
  const spentDays = cur.byDay.filter((d) => d.date <= today);
  if (spentDays.length >= 14 && spentDays.filter((d) => d.expense > 0).length >= 7) {
    const consumeByDay = new Map(spentDays.map((d) => [d.date, 0]));
    for (const t of exp) if (t.categoryId !== SAVING && !FIXED.includes(t.categoryId) && consumeByDay.has(t.date)) consumeByDay.set(t.date, consumeByDay.get(t.date) + t.amount);
    // Dùng trung vị để một khoản mua lớn bất thường không làm lệch kết luận
    const median = (a) => { const v = [...a].sort((x, y) => x - y); const k = v.length >> 1; return v.length % 2 ? v[k] : (v[k - 1] + v[k]) / 2; };
    const acc = Array.from({ length: 7 }, () => []);
    for (const [d, v] of consumeByDay) acc[toDate(d).getDay()].push(v);
    const overall = median([...consumeByDay.values()]);
    let best = -1, bestAvg = 0;
    acc.forEach((a, w) => { if (a.length >= 2 && median(a) > bestAvg) { bestAvg = median(a); best = w; } });
    if (best >= 0 && overall > 0 && bestAvg >= overall * 1.4) {
      out.push({ kind: 'tip', icon: '📅', title: `${WD[best]} là ngày bạn tiêu nhiều nhất`, body: `Thường khoảng ${moneyShort(bestAvg)} mỗi ${WD[best]}, gấp ${String(Math.round((bestAvg / overall) * 10) / 10).replace('.', ',')} lần ngày thường. Lên kế hoạch trước cho ngày này sẽ dễ giữ ngân sách hơn.` });
    }
  }

  // 6) Dự báo cuối tháng theo nhịp hiện tại (tháng đang diễn ra, đã qua ≥ 5 ngày)
  if (period === 'month' && isCurrent && now.getDate() >= 5 && now.getDate() < daysInMonth(now.getFullYear(), now.getMonth())) {
    const dim = daysInMonth(now.getFullYear(), now.getMonth());
    const soFar = exp.filter((t) => t.date <= today && t.categoryId !== SAVING);
    const fixed = sum(soFar.filter((t) => FIXED.includes(t.categoryId)), (t) => t.amount);
    // Khoản lẻ lớn bất thường (≥ 500k và gấp 3 trung vị) không nhân theo ngày — chỉ cộng một lần
    const varTx = soFar.filter((t) => !FIXED.includes(t.categoryId));
    const sorted = varTx.map((t) => t.amount).sort((x, y) => x - y);
    const med = sorted.length ? sorted[sorted.length >> 1] : 0;
    const isBig = (t) => t.amount >= Math.max(500000, med * 3);
    const oneOff = sum(varTx.filter(isBig), (t) => t.amount);
    const regular = sum(varTx.filter((t) => !isBig(t)), (t) => t.amount);
    const variable = oneOff + regular;
    const projected = Math.round(fixed + oneOff + (regular / now.getDate()) * dim);
    const spendLimit = sum(H.buckets.filter((b) => !(b.categoryIds || []).includes(SAVING)), (b) => H.limitOf(b));
    const cap = spendLimit || cur.income;
    if (cap > 0 && projected > cap) out.push({ kind: 'warn', icon: '🔮', title: `Với nhịp này, tháng sẽ chi khoảng ${moneyShort(projected)}`, body: `Vượt ${spendLimit ? 'hạn mức chi tiêu' : 'thu nhập'} ${moneyShort(projected - cap)}. ${cap - fixed - variable > 0 ? `Mỗi ngày còn lại nên tiêu dưới ${moneyShort((cap - fixed - variable) / (dim - now.getDate()))} để kịp cân lại.` : 'Đã chạm hạn mức — những ngày còn lại chỉ nên chi khoản thiết yếu.'}`, amount: projected - cap });
    else if (cap > 0) out.push({ kind: 'good', icon: '🔮', title: `Với nhịp này, tháng sẽ chi khoảng ${moneyShort(projected)}`, body: `Vẫn trong ${spendLimit ? 'hạn mức chi tiêu' : 'thu nhập'} (${moneyShort(cap)}), dư khoảng ${moneyShort(cap - projected)}.`, amount: cap - projected });
    else if (variable > 0) out.push({ kind: 'tip', icon: '🔮', title: `Với nhịp này, tháng sẽ chi khoảng ${moneyShort(projected)}`, body: 'Đặt thu nhập hoặc hạn mức để biết con số này có ổn không nhé.' });
  }

  // 7) Tiến độ mục tiêu tiết kiệm hằng tháng
  const goal = D.settings.goal;
  const target = Number(goal?.monthlySaving) || 0;
  if (target > 0 && period === 'month') {
    const saveBucket = H.bucketOf(SAVING);
    const actual = saveBucket ? sum(exp.filter((t) => saveBucket.categoryIds.includes(t.categoryId)), (t) => t.amount) : cur.saved;
    const p = Math.round((actual / target) * 100);
    const title = goal.title || 'mục tiêu';
    if (actual >= target) out.push({ kind: 'good', icon: '🏁', title: `Đã để dành đủ cho "${title}" tháng này`, body: `${moneyShort(actual)} / ${moneyShort(target)} (${p}%). Tuyệt vời!`, amount: actual });
    else out.push({ kind: isCurrent ? 'tip' : 'warn', icon: '🏁', title: `Mục tiêu "${title}": đã để dành ${p}%`, body: `${moneyShort(actual)} / ${moneyShort(target)} mỗi tháng — ${isCurrent ? 'còn thiếu' : 'tháng này hụt'} ${moneyShort(target - actual)}.`, amount: target - actual });
  }

  return out.sort((a, b) => ORDER[a.kind] - ORDER[b.kind]).slice(0, 8);
}

// ---------------------------------------------------------------- Nên giảm khoản nào
const FLEX = { 'an-uong': 0.15, 'mua-sam': 0.25, 'giai-tri': 0.25, 'khac-chi': 0.2, 'hieu-hi': 0.15, 'di-lai': 0.1, 'di-cho': 0.1 };

/**
 * suggestCuts({ store, now }) → [{ id, icon, title, body, action, saving (đ/tháng), categoryId? }]
 * Căn cứ: tháng của `now` (và tháng trước để so sánh). Sắp theo số tiền tiết kiệm được.
 */
export function suggestCuts({ store, now = new Date() } = {}) {
  const D = toData(store), H = helpers(D);
  const R = periodRange('month', now);
  const today = ymd(now);
  const cur = summarize(D.transactions, R, { today });
  if (cur.count < 5) return [];
  const prev = summarize(D.transactions, { from: R.prevFrom, to: R.prevTo }, { today });
  const isCurrent = today <= R.to;
  // Ước số chi cả tháng cho tháng đang chạy (chỉ khi đã qua ≥ 7 ngày), để so với hạn mức tháng
  const dim = cur.days, el = Math.max(1, Math.min(cur.elapsedDays, dim));
  const scale = isCurrent && el >= 7 ? dim / el : 1;
  const list = new Map(); // key → gợi ý (mỗi hạng mục giữ gợi ý tiết kiệm nhiều nhất)
  const put = (key, s) => { if (s.saving >= 20000 && (!list.has(key) || list.get(key).saving < s.saving)) list.set(key, { id: key, ...s }); };

  // a) Hũ vượt hạn mức
  for (const u of bucketUsage(D, R)) {
    if (!u.limit || u.spent <= u.limit) continue;
    put('bucket:' + u.bucket.id, { icon: u.bucket.icon || '🚨', saving: round10k(u.spent - u.limit),
      title: `Kéo hũ ${u.bucket.name} về dưới hạn mức`, body: `Tháng này đã chi ${moneyShort(u.spent)}, vượt ${moneyShort(u.spent - u.limit)} so với hạn mức ${moneyShort(u.limit)}.`,
      action: `Giữ ${u.bucket.name} dưới ${moneyShort(u.limit)}/tháng` });
  }
  // b) Hạng mục linh hoạt chi nhiều
  // Chỉ ngoại suy hạng mục chi đều đặn (≥ 4 khoản, không phải khoản cố định) — khoản lẻ lớn giữ nguyên
  const scaleOf = (id) => (FIXED.includes(id) || (cur.byCategory.find((c) => c.id === id)?.count || 0) < 4 ? 1 : scale);
  for (const c of cur.byCategory) {
    const rate = FLEX[c.id]; if (!rate) continue;
    const monthly = c.amount * scaleOf(c.id);
    if (monthly < 300000) continue;
    const cap = round100k(monthly * (1 - rate));
    const name = H.cat(c.id).name;
    put('cat:' + c.id, { icon: H.cat(c.id).icon, categoryId: c.id, saving: round10k(monthly - cap),
      title: `Bớt ${Math.round(rate * 100)}% ${name}`, body: `${scaleOf(c.id) > 1 ? 'Theo nhịp hiện tại, tháng này khoảng' : 'Tháng này đã chi'} ${moneyShort(monthly)} (${c.count} khoản). Giảm về ${moneyShort(cap)} là để dành thêm được.`,
      action: `Đặt hạn mức ${name} ${moneyShort(cap)}/tháng` });
  }
  // c) Hạng mục tăng so với tháng trước → quay về mức cũ
  if (prev.count >= 3 && covers(D.transactions, R.prevFrom)) {
    for (const c of compare(cur, prev).byCategory) {
      if (c.id === SAVING || !c.prev) continue;
      const sc = scaleOf(c.id);
      const diff = c.cur * sc - c.prev;
      if (diff < 200000 || diff / c.prev < 0.2) continue;
      const name = H.cat(c.id).name;
      put('cat:' + c.id, { icon: H.cat(c.id).icon, categoryId: c.id, saving: round10k(diff),
        title: `Đưa ${name} về mức tháng trước`, body: `Tháng trước ${moneyShort(c.prev)}, tháng này ${sc > 1 ? 'dự kiến ' : ''}${moneyShort(c.cur * sc)} (+${Math.round((diff / c.prev) * 100)}%).`,
        action: `Đặt hạn mức ${name} ${moneyShort(round100k(c.prev))}/tháng` });
    }
  }
  // d) Thói quen nhỏ lặp lại
  const exp = inRange(D.transactions, R.from, R.to).filter((t) => t.type === 'chi');
  smallHabits(exp, H).slice(0, 2).forEach((h) => {
    const saving = round10k((h.total * scaleOf(h.categoryId)) / 3);
    put('habit:' + h.key, { icon: h.icon, categoryId: h.categoryId, saving,
      title: `Bớt 1/3 khoản "${h.label}"`, body: `${h.count} lần trong tháng, tổng ${moneyShort(h.total)} — trung bình ${moneyShort(h.total / h.count)}/lần.`,
      action: `Tối đa ${Math.max(1, Math.round((h.count * scale * 2) / 3))} lần "${h.label.toLowerCase()}"/tháng` });
  });

  return [...list.values()].sort((a, b) => b.saving - a.saving).slice(0, 5);
}

// ---------------------------------------------------------------- So với chuẩn tham khảo
export const BENCH_NOTE = 'Chuẩn tham khảo, không phải tư vấn tài chính.';

/**
 * benchmarks({ store, now }) → { note, basis, base, hasIncome, split:{needs,wants,savings} (tỉ lệ 0..1), items:[
 *   { id, icon, title, actual (0..1|đ|null), target, unit:'%'|'đ', status:'ok'|'warn'|'over'|'na', body } ] }
 * Căn cứ: tháng hiện tại nếu đã qua ≥ 10 ngày hoặc tháng trước không có dữ liệu; ngược lại dùng tháng trước.
 * Ánh xạ 50/30/20: thiết yếu = ESSENTIAL · tiết kiệm = 'tiet-kiem' · còn lại = mong muốn.
 */
export function benchmarks({ store, now = new Date() } = {}) {
  const D = toData(store), H = helpers(D);
  const today = ymd(now);
  let R = periodRange('month', now);
  const prevR = { from: R.prevFrom, to: R.prevTo };
  const prevCount = inRange(D.transactions, prevR.from, prevR.to).length;
  if (now.getDate() < 10 && prevCount >= 5) R = { ...periodRange('month', shiftAnchor('month', now, -1)) };
  const s = summarize(D.transactions, R, { today });
  const basis = R.label;
  const amt = (ids) => sum(s.byCategory.filter((c) => ids.includes(c.id)), (c) => c.amount);
  const needs = amt(ESSENTIAL), saveCat = amt([SAVING]), wants = s.expense - needs - saveCat;
  const hasIncome = s.income > 0;
  const base = hasIncome ? s.income : s.expense;
  const savings = hasIncome ? Math.max(0, s.income - needs - wants) : saveCat;
  const split = base ? { needs: needs / base, wants: wants / base, savings: savings / base } : { needs: 0, wants: 0, savings: 0 };
  const P = (x) => `${Math.round(x * 100)}%`;
  const items = [];
  if (s.count < 5) {
    return { note: BENCH_NOTE, basis, base, hasIncome, split, items: [], empty: true };
  }
  const baseTxt = hasIncome ? 'thu nhập' : 'tổng chi (chưa ghi khoản thu)';
  items.push({ id: 'needs', icon: '🏠', title: 'Nhu cầu thiết yếu', actual: split.needs, target: 0.5, unit: '%', status: split.needs <= 0.5 ? 'ok' : split.needs <= 0.6 ? 'warn' : 'over',
    body: `${P(split.needs)} ${baseTxt} (${moneyShort(needs)}) — chuẩn 50/30/20 khuyên ≤ 50%.` });
  items.push({ id: 'wants', icon: '🎈', title: 'Mong muốn', actual: split.wants, target: 0.3, unit: '%', status: split.wants <= 0.3 ? 'ok' : split.wants <= 0.4 ? 'warn' : 'over',
    body: `${P(split.wants)} ${baseTxt} (${moneyShort(wants)}) — khuyên ≤ 30%.` });
  items.push({ id: 'savings', icon: '🐷', title: hasIncome ? 'Tiết kiệm (phần giữ lại)' : 'Tiết kiệm', actual: split.savings, target: 0.2, unit: '%', status: !hasIncome && !saveCat ? 'na' : split.savings >= 0.2 ? 'ok' : split.savings >= 0.1 ? 'warn' : 'over',
    body: hasIncome ? `Giữ lại ${P(split.savings)} thu nhập (${moneyShort(savings)}) — khuyên ≥ 20%.` : 'Ghi khoản thu để biết tỉ lệ tiết kiệm thật — khuyên ≥ 20% thu nhập.' });

  // Quỹ dự phòng 3–6 tháng chi thiết yếu (đối chiếu với tổng các khoản "Tiết kiệm, đầu tư" đã ghi trong app)
  const allSaved = sum(D.transactions.filter((t) => t.type === 'chi' && t.categoryId === SAVING && t.date <= today), (t) => t.amount);
  const monthlyNeeds = needs * (R.to >= today && s.elapsedDays >= 7 ? s.days / s.elapsedDays : 1);
  if (monthlyNeeds > 0) {
    const lo = monthlyNeeds * 3, hi = monthlyNeeds * 6;
    const months = allSaved / monthlyNeeds;
    items.push({ id: 'emergency', icon: '🛟', title: 'Quỹ dự phòng 3–6 tháng', actual: allSaved, target: lo, unit: 'đ',
      status: allSaved ? (allSaved >= lo ? 'ok' : allSaved >= monthlyNeeds ? 'warn' : 'over') : 'na',
      body: allSaved ? `Đã ghi để dành ${moneyShort(allSaved)} ≈ ${String(Math.round(months * 10) / 10).replace('.', ',')} tháng chi thiết yếu. Nên có ${moneyShort(lo)}–${moneyShort(hi)}.`
        : `Nên có ${moneyShort(lo)}–${moneyShort(hi)} (3–6 tháng chi thiết yếu). Ghi các khoản "Tiết kiệm" để theo dõi.` });
  }
  // Nhà ở ≤ 30% thu nhập
  const housing = amt(HOUSING);
  if (hasIncome && housing > 0) {
    const r = housing / s.income;
    items.push({ id: 'housing', icon: '🏡', title: 'Nhà ở & hóa đơn', actual: r, target: 0.3, unit: '%', status: r <= 0.3 ? 'ok' : r <= 0.4 ? 'warn' : 'over',
      body: `${P(r)} thu nhập (${moneyShort(housing)}) — khuyên ≤ 30%.` });
  }
  return { note: BENCH_NOTE, basis, base, hasIncome, split, items };
}

// ---------------------------------------------------------------- Tổng kết nhiều tháng (3-6-9-12)
/** review({store, now, period}) → { months, totalExpense, totalIncome, avgExpense, avgIncome, topMonth, topCategory, trend } */
export function review({ store, now = new Date(), period = '3m' } = {}) {
  const D = toData(store), H = helpers(D);
  const R = periodRange(period, now);
  const s = summarize(D.transactions, R, { today: ymd(now) });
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

export const _internal = { normNote, smallHabits, ESSENTIAL, pct };
