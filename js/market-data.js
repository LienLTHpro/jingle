// Logic thuần cho màn "Thị trường hôm nay" (không đụng DOM, chạy được bằng node để test).
// Dữ liệu: data/market/latest.json. Số liệu + tiêu đề tin do GitHub Actions cập nhật hằng ngày (tools/fetch-market.mjs);
// phần weekly (tóm tắt, xu hướng, so sánh kênh, bảng lãi suất) do Claude viết mỗi thứ Hai. Xem docs/market/SCHEMA.md.

export const MARKET_PATH = './data/market/latest.json';
export const STALE_HOURS = 36;        // số liệu hằng ngày quá 36 giờ → báo chưa cập nhật
export const WEEKLY_STALE_DAYS = 9;   // tóm tắt tuần quá 9 ngày → báo nhẹ
export const DISCLAIMER = 'Thông tin tổng hợp từ nguồn công khai, không phải khuyến nghị đầu tư.';

export const CATEGORIES = {
  'lai-suat': 'Lãi suất',
  'chung-khoan': 'Chứng khoán',
  vang: 'Vàng',
  'ty-gia': 'Tỷ giá',
  crypto: 'Tiền số',
  'kinh-te': 'Kinh tế',
  'bat-dong-san': 'Bất động sản',
};
export const CATEGORY_KEYS = Object.keys(CATEGORIES);

/** Thứ tự và tên mặc định của các chỉ số (tác vụ hằng ngày dùng đúng các id này). */
export const INDICATOR_IDS = ['lai-suat-12t', 'vnindex', 'vang-sjc', 'vang-nhan', 'usd-vnd', 'btc', 'eth'];

const pad = (n) => String(n).padStart(2, '0');

/** Ngày theo giờ Việt Nam (UTC+7), dạng YYYY-MM-DD. */
export function vnDate(now = new Date()) {
  const t = new Date(now.getTime() + 7 * 3600e3);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** Đường dẫn có tham số theo ngày để tránh bộ nhớ đệm HTTP giữ bản hôm qua. */
export function dataUrl(now = new Date(), base = MARKET_PATH) {
  return `${base}?d=${vnDate(now)}`;
}

/** Chỉ nhận link http(s) tuyệt đối; còn lại trả null (chặn javascript:, data:…). */
export function safeUrl(u) {
  if (typeof u !== 'string' || !u.trim()) return null;
  try {
    const x = new URL(u.trim());
    return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null;
  } catch { return null; }
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const num = (v) => (isNum(v) ? v : null);
const str = (v, max = 400) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const arr = (v) => (Array.isArray(v) ? v : []);

function source(s) {
  if (!s || typeof s !== 'object') return null;
  const name = str(s.name, 80);
  const url = safeUrl(s.url);
  return name || url ? { name: name || hostOf(url), url } : null;
}

export function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

/**
 * Chuẩn hoá dữ liệu đọc từ JSON: bỏ trường lạ, ép kiểu, lọc link không an toàn.
 * Màn hình chỉ dùng kết quả của hàm này nên dù file hỏng một phần vẫn không vỡ giao diện.
 */
export function normalize(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const indicators = arr(raw.indicators).filter((i) => i && typeof i === 'object' && str(i.id, 40)).map((i) => ({
    id: str(i.id, 40),
    name: str(i.name, 60) || str(i.id, 40),
    value: num(i.value),
    unit: str(i.unit, 30) || '',
    change: num(i.change),
    changePct: num(i.changePct),
    buy: num(i.buy),
    sell: num(i.sell),
    range: i.range && (isNum(i.range.min) || isNum(i.range.max)) ? { min: num(i.range.min), max: num(i.range.max) } : null,
    banks: arr(i.banks).filter((b) => b && str(b.bank, 60)).map((b) => ({
      bank: str(b.bank, 60), term6: num(b.term6), term12: num(b.term12), asOf: str(b.asOf, 40), url: safeUrl(b.url),
    })),
    asOf: str(i.asOf, 40),
    source: source(i.source),
    note: str(i.note, 200),
  }));
  indicators.sort((a, b) => rank(a.id) - rank(b.id));
  return {
    sample: raw.sample === true,
    generatedAt: str(raw.generatedAt, 40),
    date: str(raw.date, 10),
    indicators,
    news: arr(raw.news).filter((n) => n && str(n.title, 200)).slice(0, 10).map((n) => ({
      title: str(n.title, 200),
      summary: str(n.summary, 400),
      category: CATEGORIES[n.category] ? n.category : 'kinh-te',
      source: source(n.source),
      publishedAt: str(n.publishedAt, 40),
    })),
    weekly: normalizeWeekly(raw.weekly),
    disclaimer: DISCLAIMER,
  };
}

/** Phần tóm tắt tuần (Claude viết mỗi thứ Hai). null khi chưa có. */
export function normalizeWeekly(w) {
  if (!w || typeof w !== 'object' || !str(w.summary, 1200)) return null;
  return {
    weekOf: str(w.weekOf, 10),
    generatedAt: str(w.generatedAt, 40),
    summary: str(w.summary, 1200),
    highlights: arr(w.highlights).map((h) => str(h, 200)).filter(Boolean).slice(0, 6),
    outlook: arr(w.outlook).filter((o) => o && str(o.text, 600)).slice(0, 8).map((o) => ({
      topic: str(o.topic, 60) || 'Xu hướng',
      text: str(o.text, 600),
      source: source(o.source),
      date: str(o.date, 40),
    })),
    channels: arr(w.channels).filter((c) => c && str(c.name, 40)).slice(0, 8).map((c) => ({
      id: str(c.id, 40) || '',
      name: str(c.name, 40),
      risk: LEVELS.includes(c.risk) ? c.risk : null,
      liquidity: LEVELS.includes(c.liquidity) ? c.liquidity : null,
      note: str(c.note, 300),
    })),
  };
}
function rank(id) { const i = INDICATOR_IDS.indexOf(id); return i < 0 ? 99 : i; }

export const LEVELS = ['thap', 'trung-binh', 'cao', 'rat-cao'];
export const LEVEL_LABEL = { thap: 'Thấp', 'trung-binh': 'Trung bình', cao: 'Cao', 'rat-cao': 'Rất cao' };

/** Số giờ kể từ generatedAt (null nếu không đọc được). */
export function ageHours(data, now = new Date()) {
  const t = Date.parse(data?.generatedAt || '');
  if (!Number.isFinite(t)) return null;
  return (now.getTime() - t) / 3600e3;
}

/** Quá 36 giờ (hoặc không có giờ cập nhật) → coi là chưa cập nhật. */
export function isStale(data, now = new Date(), limit = STALE_HOURS) {
  const h = ageHours(data, now);
  return h == null || h > limit;
}

/** "26/12" hoặc "26/12/2026" (khi khác năm) từ chuỗi ISO / YYYY-MM-DD, theo giờ Việt Nam. */
export function shortDate(s, now = new Date()) {
  if (!s) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  let y, mo, d;
  if (m) { [, y, mo, d] = m; }
  else {
    const t = Date.parse(s); if (!Number.isFinite(t)) return '';
    [y, mo, d] = vnDate(new Date(t)).split('-');
  }
  return `${d}/${mo}` + (String(y) !== vnDate(now).slice(0, 4) ? `/${y}` : '');
}

/** Giờ:phút theo giờ Việt Nam từ chuỗi ISO. */
export function vnTime(s) {
  const t = Date.parse(s || ''); if (!Number.isFinite(t)) return '';
  const x = new Date(t + 7 * 3600e3);
  return `${pad(x.getUTCHours())}:${pad(x.getUTCMinutes())}`;
}

/**
 * Dòng trạng thái đầu trang.
 * → { stale, sample, offline, text }
 */
export function statusLine(data, now = new Date(), { fromCache = false } = {}) {
  if (!data) return { stale: true, sample: false, offline: fromCache, text: 'Chưa có dữ liệu thị trường' };
  const stale = isStale(data, now);
  const day = shortDate(data.date || data.generatedAt, now);
  const time = vnTime(data.generatedAt);
  let text;
  if (fromCache) text = `Bản lưu ngày ${day}${time ? ` lúc ${time}` : ''} (đang ngoại tuyến)`;
  else if (stale) text = `Số liệu chưa cập nhật hôm nay, đang hiện bản ngày ${day}`;
  else text = `Số liệu cập nhật hằng ngày, bản ${time ? time + ' ' : ''}ngày ${day}`;
  return { stale, sample: !!data.sample, offline: fromCache, text };
}

/**
 * Trạng thái tóm tắt tuần → { stale, missing, text }.
 * Quá 9 ngày kể từ generatedAt (hoặc weekOf) → báo nhẹ.
 */
export function weeklyStatus(data, now = new Date(), limitDays = WEEKLY_STALE_DAYS) {
  const w = data?.weekly;
  if (!w) return { stale: true, missing: true, text: 'Tóm tắt tuần sẽ có vào sáng thứ Hai' };
  const t = Date.parse(w.generatedAt || '') || Date.parse((w.weekOf || '') + 'T09:00:00+07:00');
  const stale = !Number.isFinite(t) || (now.getTime() - t) / 86400e3 > limitDays;
  const wk = shortDate(w.weekOf || w.generatedAt, now);
  return { stale, missing: false, text: stale ? `Chưa có bản tuần mới, đang hiện tuần ${wk}` : `Tuần ${wk} · cập nhật mỗi sáng thứ Hai` };
}

// ---------- định dạng số ----------
const nf = (d) => new Intl.NumberFormat('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d });
export function fmtNum(v, digits = 0) { return isNum(v) ? nf(digits).format(v) : '—'; }

/** Số tiền VND gọn: 85.500.000 → "85,5 tr"; 25.410 → "25.410". */
export function fmtVnd(v) {
  if (!isNum(v)) return '—';
  const a = Math.abs(v);
  if (a >= 1e9) return fmtNum(v / 1e9, 2) + ' tỷ';
  if (a >= 1e6) return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(v / 1e6) + ' tr';
  return fmtNum(v, 0);
}

/** Giá trị chính của một chỉ số theo đơn vị. */
export function formatValue(ind) {
  if (!ind) return '—';
  const u = ind.unit || '';
  if (ind.id === 'lai-suat-12t' && ind.range && (isNum(ind.range.min) || isNum(ind.range.max))) {
    const { min, max } = ind.range;
    if (isNum(min) && isNum(max) && min !== max) return `${fmtNum(min, 1)}–${fmtNum(max, 1)}%`;
    return `${fmtNum(isNum(min) ? min : max, 1)}%`;
  }
  const v = isNum(ind.value) ? ind.value : isNum(ind.sell) ? ind.sell : null;
  if (v == null) return '—';
  if (u.startsWith('%')) return `${fmtNum(v, 2)}%`;
  if (u === 'USD') return `$${fmtNum(v, v >= 1000 ? 0 : 2)}`;
  if (u === 'điểm') return fmtNum(v, 2);
  if (u === 'VND/lượng' || u === 'VND/chỉ') return fmtVnd(v);
  if (u === 'VND/USD') return fmtNum(v, 0);
  return fmtNum(v, Math.abs(v) < 100 ? 2 : 0) + (u ? ` ${u}` : '');
}

/** Đơn vị hiển thị ngắn bên dưới số. */
export function unitLabel(ind) {
  const u = ind?.unit || '';
  if (ind?.id === 'lai-suat-12t') return 'kỳ hạn 12 tháng, /năm';
  if (u === 'VND/lượng') return isNum(ind.sell) ? 'bán ra, đồng/lượng' : 'đồng/lượng';
  if (u === 'VND/chỉ') return 'đồng/chỉ';
  if (u === 'VND/USD') return 'đồng/USD';
  if (u === 'USD') return 'USD';
  return u;
}

/** Biến động: { text, dir } — dir: 'up' | 'down' | 'flat' | null. */
export function formatChange(ind) {
  if (!ind) return { text: '', dir: null };
  const c = ind.change, p = ind.changePct;
  if (!isNum(c) && !isNum(p)) return { text: '', dir: null };
  const ref = isNum(p) ? p : c;
  const dir = ref > 0 ? 'up' : ref < 0 ? 'down' : 'flat';
  const sign = dir === 'up' ? '+' : dir === 'down' ? '−' : '';
  const parts = [];
  if (isNum(c)) {
    const a = Math.abs(c);
    const u = ind.unit || '';
    if (u === 'VND/lượng' || u === 'VND/chỉ') parts.push(sign + fmtVnd(a));
    else if (u.startsWith('%')) parts.push(sign + fmtNum(a, 2) + ' điểm %');
    else if (u === 'USD') parts.push(sign + '$' + fmtNum(a, a >= 100 ? 0 : 2));
    else parts.push(sign + fmtNum(a, u === 'điểm' ? 2 : 0));
  }
  if (isNum(p)) parts.push(`${isNum(c) ? '(' : ''}${sign}${fmtNum(Math.abs(p), 2)}%${isNum(c) ? ')' : ''}`);
  if (dir === 'flat') return { text: 'Đứng giá', dir };
  return { text: parts.join(' '), dir };
}

/** Khoảng lãi suất 12 tháng từ bảng ngân hàng (hoặc range nếu không có bảng). */
export function rateRange(data) {
  const ind = data?.indicators?.find((i) => i.id === 'lai-suat-12t');
  if (!ind) return null;
  const vals = ind.banks.map((b) => b.term12).filter(isNum);
  if (vals.length) return { min: Math.min(...vals), max: Math.max(...vals), asOf: ind.asOf };
  if (ind.range && (isNum(ind.range.min) || isNum(ind.range.max))) {
    const min = isNum(ind.range.min) ? ind.range.min : ind.range.max;
    const max = isNum(ind.range.max) ? ind.range.max : ind.range.min;
    return { min, max, asOf: ind.asOf };
  }
  return null;
}

/**
 * Gợi ý trung tính gắn với dữ liệu của người dùng (không khuyến nghị).
 * assets: store.assets(); accounts: store.accounts().
 * → mảng câu, tối đa 2.
 */
export function personalHints(data, { assets = [], accounts = [] } = {}) {
  if (!data) return [];
  const out = [];
  const hasSaving = assets.some((a) => a && a.kind === 'tien-gui-co-ky-han' && Number(a.value) > 0)
    || accounts.some((a) => a && !a.archived && a.kind === 'tiet-kiem');
  const r = rateRange(data);
  if (hasSaving && r) {
    const txt = r.min === r.max ? `${fmtNum(r.min, 1)}%` : `${fmtNum(r.min, 1)}–${fmtNum(r.max, 1)}%`;
    out.push(`Bạn có sổ tiết kiệm: lãi suất 12 tháng hiện khoảng ${txt}/năm (tham khảo). Khi sổ đến hạn có thể so lại với ngân hàng đang gửi.`);
  }
  const hasGold = assets.some((a) => a && a.kind === 'vang' && Number(a.value) > 0);
  const gold = data.indicators.find((i) => i.id === 'vang-sjc');
  if (hasGold && gold && (isNum(gold.buy) || isNum(gold.sell))) {
    out.push(`Bạn có vàng trong Tài sản: SJC hôm nay mua vào ${fmtVnd(gold.buy)}, bán ra ${fmtVnd(gold.sell)} mỗi lượng (tham khảo).`);
  }
  return out.slice(0, 2);
}

/** Ba chỉ số cho thẻ nhỏ ở Trang chủ (bỏ qua chỉ số không có số). */
export function teaserItems(data, ids = ['vnindex', 'vang-sjc', 'usd-vnd', 'lai-suat-12t', 'btc']) {
  if (!data) return [];
  const out = [];
  for (const id of ids) {
    const i = data.indicators.find((x) => x.id === id);
    if (i && formatValue(i) !== '—') out.push(i);
    if (out.length === 3) break;
  }
  return out;
}

/** Tên ngắn cho thẻ nhỏ. */
export const SHORT_NAME = { 'lai-suat-12t': 'Lãi 12 tháng', vnindex: 'VN-Index', 'vang-sjc': 'Vàng SJC', 'vang-nhan': 'Vàng nhẫn', 'usd-vnd': 'USD', btc: 'Bitcoin', eth: 'Ethereum' };
