#!/usr/bin/env node
// Lấy số liệu thị trường + tiêu đề tin hằng ngày từ nguồn công khai miễn phí (không dùng Claude), ghi data/market/.
// Chạy bởi .github/workflows/market-daily.yml lúc ~07:00 giờ VN. Node 20+, không thư viện ngoài.
//
//   node tools/fetch-market.mjs               lấy mạng → ghi latest.json + YYYY-MM-DD.json, xoá bản ngày > 30 ngày
//   node tools/fetch-market.mjs --merge-only  không lấy mạng: ghép lại data/market/weekly.json vào latest.json (tác vụ tuần dùng)
//   node tools/fetch-market.mjs --dry-run     lấy mạng, in kết quả, không ghi file
//
// Nguyên tắc: nguồn nào lỗi thì chỉ số đó để null + note + link trang gốc, KHÔNG bịa. Nếu mọi nguồn số liệu
// và tin đều lỗi (mất mạng) thì không ghi đè latest.json. Tin chỉ lấy tiêu đề + link + giờ đăng + tên nguồn.
import { readFileSync, writeFileSync, readdirSync, unlinkSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { validateMarket } from './validate-market.mjs';
import { DISCLAIMER, INDICATOR_IDS, vnDate } from '../js/market-data.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DIR = join(ROOT, 'data', 'market');
export const KEEP_DAYS = 30;
const UA = 'Mozilla/5.0 (compatible; KipiMarketBot/1.0; +https://github.com/)';

export const SOURCES = {
  vcb: { name: 'Vietcombank', url: 'https://portal.vietcombank.com.vn/Usercontrols/TVPortal.TyGia/pXML.aspx', page: 'https://www.vietcombank.com.vn/vi-VN/KHCN/Cong-cu-tien-ich/Ty-gia' },
  coingecko: { name: 'CoinGecko', url: 'https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,ethereum&vs_currencies=usd,vnd&include_24hr_change=true&include_last_updated_at=true', page: 'https://www.coingecko.com/' },
  sjcJson: { name: 'SJC', url: 'https://sjc.com.vn/GoldPrice/Services/PriceService.ashx', page: 'https://sjc.com.vn/' },
  sjcXml: { name: 'SJC', url: 'https://sjc.com.vn/xml/tygiavang.xml', page: 'https://sjc.com.vn/' },
  vnindexPage: { name: 'HOSE', page: 'https://www.hsx.vn/' },
};
export const FEEDS = [
  { name: 'VnExpress', url: 'https://vnexpress.net/rss/kinh-doanh.rss' },
  { name: 'Tuổi Trẻ', url: 'https://tuoitre.vn/rss/kinh-doanh.rss' },
  { name: 'CafeF', url: 'https://cafef.vn/thi-truong-chung-khoan.rss' },
  { name: 'Vietstock', url: 'https://vietstock.vn/830/chung-khoan/co-phieu.rss' },
];

// ================================================================ tiện ích
const pad = (n) => String(n).padStart(2, '0');
/** Date → ISO theo giờ VN: 2026-12-26T07:30:00+07:00 */
export function isoVN(d) {
  const t = new Date(d.getTime() + 7 * 3600e3);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}T${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}:${pad(t.getUTCSeconds())}+07:00`;
}
/** "84.500" | "84,500" | "84500000.0" → số; giá vàng dạng nghìn đồng được nhân 1000. */
export function parseVnNumber(s, { goldThousand = false } = {}) {
  if (typeof s === 'number') return Number.isFinite(s) ? s : null;
  if (typeof s !== 'string') return null;
  const t = s.trim();
  if (!t || t === '-') return null;
  let v;
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) v = Number(t.replace(/[.,]/g, ''));                 // 84.500 / 25,480
  else if (/^\d{1,3}(,\d{3})+\.\d+$/.test(t)) v = Number(t.replace(/,/g, ''));             // 25,480.00
  else if (/^\d{1,3}(\.\d{3})+,\d+$/.test(t)) v = Number(t.replace(/\./g, '').replace(',', '.')); // 25.480,00
  else if (/^\d+([.,]\d+)?$/.test(t)) v = Number(t.replace(',', '.'));
  else return null;
  if (!Number.isFinite(v)) return null;
  if (goldThousand && v > 0 && v < 1e6) v *= 1000;
  return v;
}
const attr = (tag, name) => { const m = new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i').exec(tag); return m ? decodeEntities(m[1]) : null; };
export function decodeEntities(s) {
  return String(s).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
}
const stripTags = (s) => decodeEntities(String(s).replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

// ================================================================ bộ đọc từng nguồn (thuần, test bằng fixture)
/** Vietcombank pXML → { buy, transfer, sell, asOf } của USD, hoặc null. */
export function parseVcbXml(xml) {
  const tag = /<Exrate\b[^>]*CurrencyCode\s*=\s*"USD"[^>]*>/i.exec(xml || '')?.[0];
  if (!tag) return null;
  const buy = parseVnNumber(attr(tag, 'Buy')), transfer = parseVnNumber(attr(tag, 'Transfer')), sell = parseVnNumber(attr(tag, 'Sell'));
  if (sell == null && transfer == null) return null;
  // <DateTime>12/26/2026 7:30:15 AM</DateTime> (giờ VN)
  let asOf = null;
  const dm = /<DateTime>\s*(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?\s*<\/DateTime>/i.exec(xml);
  if (dm) {
    let [, mo, d, y, h, mi, se = '0', ap] = dm; h = +h;
    if (ap) { if (/pm/i.test(ap) && h < 12) h += 12; if (/am/i.test(ap) && h === 12) h = 0; }
    asOf = `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}:${pad(se)}+07:00`;
  }
  return { buy, transfer, sell, asOf };
}

/** CoinGecko simple/price → { btc: {usd, vnd, changePct, asOf}, eth: {...} } */
export function parseCoinGecko(json) {
  const o = typeof json === 'string' ? JSON.parse(json) : json;
  const one = (k) => {
    const x = o?.[k]; if (!x || typeof x.usd !== 'number') return null;
    return { usd: x.usd, vnd: typeof x.vnd === 'number' ? x.vnd : null, changePct: typeof x.usd_24h_change === 'number' ? Math.round(x.usd_24h_change * 100) / 100 : null,
      asOf: typeof x.last_updated_at === 'number' ? isoVN(new Date(x.last_updated_at * 1000)) : null };
  };
  return { btc: one('bitcoin'), eth: one('ethereum') };
}

const isSjcBar = (name) => /sjc/i.test(name) && /(1\s*l|1\s*lượng|10\s*l|1\s*kg|miếng)/i.test(name) && !/nhẫn|nữ trang|trang sức/i.test(name);
const isRing = (name) => /nhẫn/i.test(name) && /99[,.]?99|9999/.test(name);
const isHcm = (city) => !city || /hồ chí minh|hcm|tp\.?\s*hcm/i.test(city);

/** SJC PriceService.ashx (JSON) → { sjc: {buy, sell}, ring: {buy, sell}, asOf } */
export function parseSjcJson(json) {
  const o = typeof json === 'string' ? JSON.parse(json) : json;
  const rows = Array.isArray(o?.data) ? o.data : [];
  if (!rows.length) return null;
  const pick = (fn) => {
    const r = rows.find((x) => fn(String(x.TypeName || '')) && isHcm(String(x.BranchName || ''))) || rows.find((x) => fn(String(x.TypeName || '')));
    return r ? { buy: parseVnNumber(r.BuyValue ?? r.Buy, { goldThousand: true }), sell: parseVnNumber(r.SellValue ?? r.Sell, { goldThousand: true }) } : null;
  };
  return { sjc: pick(isSjcBar), ring: pick(isRing), asOf: sjcTime(o.latestDate) };
}

/** SJC tygiavang.xml → cùng dạng như parseSjcJson */
export function parseSjcXml(xml) {
  if (!xml || !/<ratelist/i.test(xml)) return null;
  const updated = attr(/<ratelist\b[^>]*>/i.exec(xml)?.[0] || '', 'updated');
  const cities = [...xml.matchAll(/<city\b([^>]*)>([\s\S]*?)<\/city>/gi)].map((m) => ({ name: attr(m[1], 'name') || '', items: [...m[2].matchAll(/<item\b[^>]*\/?>/gi)].map((t) => t[0]) }));
  const city = cities.find((c) => isHcm(c.name) && c.name) || cities[0];
  if (!city) return null;
  const pick = (fn) => {
    const t = city.items.find((it) => fn(attr(it, 'type') || ''));
    return t ? { buy: parseVnNumber(attr(t, 'buy'), { goldThousand: true }), sell: parseVnNumber(attr(t, 'sell'), { goldThousand: true }) } : null;
  };
  return { sjc: pick(isSjcBar), ring: pick(isRing), asOf: sjcTime(updated) };
}
/** "07:30:12 AM 26/12/2026" | "07:30 26/12/2026" → ISO +07:00 */
export function sjcTime(s) {
  const m = /(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/i.exec(s || '');
  if (!m) return null;
  let [, h, mi, se = '0', ap, d, mo, y] = m; h = +h;
  if (ap) { if (/pm/i.test(ap) && h < 12) h += 12; if (/am/i.test(ap) && h === 12) h = 0; }
  return `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}:${pad(se)}+07:00`;
}

/** RSS 2.0 → [{ title, link, publishedAt }] (chỉ tiêu đề, link, giờ — không lấy nội dung). */
export function parseRss(xml) {
  const out = [];
  for (const m of String(xml || '').matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const body = m[1];
    const title = stripTags(/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(body)?.[1] || '');
    let link = stripTags(/<link\b[^>]*>([\s\S]*?)<\/link>/i.exec(body)?.[1] || '');
    if (!link) link = stripTags(/<guid\b[^>]*>([\s\S]*?)<\/guid>/i.exec(body)?.[1] || '');
    const pub = stripTags(/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i.exec(body)?.[1] || '');
    const t = Date.parse(pub);
    if (!title || !/^https?:\/\//i.test(link)) continue;
    out.push({ title: title.slice(0, 140), link, publishedAt: Number.isFinite(t) ? isoVN(new Date(t)) : null });
  }
  return out;
}

/** Phân loại chủ đề bằng từ khoá (thứ tự ưu tiên từ trên xuống). */
export const TOPIC_RULES = [
  ['crypto', /bitcoin|\bbtc\b|ethereum|\beth\b|tiền số|tiền mã hoá|tiền mã hóa|tiền điện tử|crypto|\bcoin\b|tài sản số|tài sản mã hóa|blockchain/i],
  ['vang', /\bvàng\b|sjc|vàng nhẫn|kim loại quý/i],
  ['lai-suat', /lãi suất|tiết kiệm|huy động|cho vay|tín dụng/i],
  ['ty-gia', /tỷ giá|tỉ giá|\busd\b|đô la|đồng đô|ngoại tệ|ngoại hối|\bnhnn\b/i],
  ['chung-khoan', /chứng khoán|vn-?index|cổ phiếu|hose|hnx|upcom|niêm yết|khối ngoại|thanh khoản|trái phiếu|chứng chỉ quỹ|\betf\b/i],
  ['bat-dong-san', /bất động sản|nhà đất|căn hộ|chung cư|dự án nhà|giá nhà|đất nền/i],
];
export function classify(title) {
  for (const [k, re] of TOPIC_RULES) if (re.test(title)) return k;
  return 'kinh-te';
}

/** Chọn tối đa `max` tin mới nhất trong 48 giờ, mỗi nguồn ≤ perSource, bỏ trùng tiêu đề. */
export function pickNews(lists, { now = new Date(), max = 8, perSource = 3, hours = 48 } = {}) {
  const seen = new Set(), count = {}, all = [];
  for (const { source, items } of lists) for (const it of items) all.push({ ...it, source });
  all.sort((a, b) => (Date.parse(b.publishedAt || 0) || 0) - (Date.parse(a.publishedAt || 0) || 0));
  const out = [];
  for (const it of all) {
    const t = Date.parse(it.publishedAt || '');
    if (Number.isFinite(t) && (now - t) / 3600e3 > hours) continue;
    const key = it.title.toLowerCase().replace(/\W+/g, ' ').trim();
    if (seen.has(key) || (count[it.source.name] || 0) >= perSource) continue;
    seen.add(key); count[it.source.name] = (count[it.source.name] || 0) + 1;
    out.push({ title: it.title, summary: null, category: classify(it.title), source: { name: it.source.name, url: it.link }, publishedAt: it.publishedAt });
    if (out.length >= max) break;
  }
  return out;
}

// ================================================================ ghép thành file
const change = (cur, prev) => (typeof cur === 'number' && typeof prev === 'number' ? Math.round((cur - prev) * 100) / 100 : null);
const changePct = (cur, prev) => (typeof cur === 'number' && typeof prev === 'number' && prev ? Math.round(((cur - prev) / prev) * 10000) / 100 : null);
const missing = (id, name, unit, src, why) => ({ id, name, value: null, unit, change: null, changePct: null, asOf: null, source: { name: src.name, url: src.page }, note: why });

/**
 * buildDaily({ vcb, coin, gold, news, prev, weekly, now }) → object latest.json.
 * prev: bản ngày trước (để tính thay đổi cho USD, vàng). weekly: nội dung weekly.json (hoặc null).
 */
export function buildDaily({ vcb = null, coin = null, gold = null, news = [], prev = null, weekly = null, now = new Date() } = {}) {
  const pv = (id, f = 'value') => prev?.indicators?.find((i) => i.id === id)?.[f];
  const ind = [];
  ind.push(ratesIndicator(weekly));
  ind.push(missing('vnindex', 'VN-Index', 'điểm', SOURCES.vnindexPage, 'Chưa có nguồn dữ liệu công khai ổn định để tự cập nhật. Bấm nguồn để xem trên trang HOSE.'));
  const goldInd = (id, name, g) => (g && (g.sell != null || g.buy != null)
    ? { id, name, value: g.sell ?? g.buy, unit: 'VND/lượng', buy: g.buy, sell: g.sell, change: change(g.sell ?? g.buy, pv(id)), changePct: changePct(g.sell ?? g.buy, pv(id)),
      asOf: gold.asOf || isoVN(now), source: { name: SOURCES.sjcJson.name, url: SOURCES.sjcJson.page }, note: 'Giá tại TP.HCM. Thay đổi so với bản ngày trước, theo giá bán ra.' }
    : missing(id, name, 'VND/lượng', SOURCES.sjcJson, 'Hôm nay chưa lấy được giá từ SJC. Bấm nguồn để xem trực tiếp.'));
  ind.push(goldInd('vang-sjc', 'Vàng miếng SJC', gold?.sjc));
  ind.push(goldInd('vang-nhan', 'Vàng nhẫn SJC 99,99', gold?.ring));
  ind.push(vcb && vcb.sell != null
    ? { id: 'usd-vnd', name: 'USD/VND (Vietcombank bán ra)', value: vcb.sell, unit: 'VND/USD', buy: vcb.buy, sell: vcb.sell, change: change(vcb.sell, pv('usd-vnd')), changePct: changePct(vcb.sell, pv('usd-vnd')),
      asOf: vcb.asOf || isoVN(now), source: { name: SOURCES.vcb.name, url: SOURCES.vcb.page }, note: 'Giá bán chuyển khoản/tiền mặt tại Vietcombank. Thay đổi so với bản ngày trước.' }
    : missing('usd-vnd', 'USD/VND (Vietcombank bán ra)', 'VND/USD', SOURCES.vcb, 'Hôm nay chưa lấy được tỷ giá từ Vietcombank. Bấm nguồn để xem trực tiếp.'));
  const coinInd = (id, name, c) => (c
    ? { id, name, value: c.usd, unit: 'USD', change: c.changePct != null ? Math.round((c.usd - c.usd / (1 + c.changePct / 100)) * 100) / 100 : null, changePct: c.changePct,
      asOf: c.asOf || isoVN(now), source: { name: SOURCES.coingecko.name, url: SOURCES.coingecko.page }, note: `Biến động 24 giờ.${c.vnd ? ` Khoảng ${Math.round(c.vnd / 1e6).toLocaleString('vi-VN')} triệu đồng.` : ''}` }
    : missing(id, name, 'USD', SOURCES.coingecko, 'Hôm nay chưa lấy được giá từ CoinGecko.'));
  ind.push(coinInd('btc', 'Bitcoin (BTC)', coin?.btc));
  ind.push(coinInd('eth', 'Ethereum (ETH)', coin?.eth));
  return {
    schemaVersion: 2,
    sample: false,
    generatedAt: isoVN(now),
    date: vnDate(now),
    indicators: ind,
    news,
    weekly: weeklyBlock(weekly),
    disclaimer: DISCLAIMER,
  };
}

/** Lãi suất 12 tháng lấy từ weekly.json (rates) vì không có nguồn API ổn định; tóm tắt tuần cập nhật mỗi thứ Hai. */
export function ratesIndicator(weekly) {
  const r = weekly?.rates;
  const banks = Array.isArray(r?.banks) ? r.banks.filter((b) => b && b.bank) : [];
  const vals = banks.map((b) => b.term12).filter((v) => typeof v === 'number');
  if (!vals.length) return { ...missing('lai-suat-12t', 'Lãi suất tiết kiệm 12 tháng', '%/năm', { name: 'Website các ngân hàng', page: 'https://www.vietcombank.com.vn/' }, 'Chưa có bảng lãi suất trong tóm tắt tuần.'), range: null, banks: [] };
  return {
    id: 'lai-suat-12t', name: 'Lãi suất tiết kiệm 12 tháng', value: null, unit: '%/năm', change: null, changePct: null,
    range: { min: Math.min(...vals), max: Math.max(...vals) }, banks,
    asOf: r.asOf || weekly.generatedAt?.slice(0, 10) || null,
    source: r.source && r.source.url ? r.source : { name: 'Website các ngân hàng', url: banks.find((b) => b.url)?.url || 'https://www.vietcombank.com.vn/' },
    note: r.note || 'Cập nhật hằng tuần trong bản tóm tắt thứ Hai. Gửi tại quầy, khách hàng cá nhân, lĩnh lãi cuối kỳ.',
  };
}

/** Phần do tóm tắt tuần viết (giữ nguyên, chỉ chọn trường biết). */
export function weeklyBlock(w) {
  if (!w || typeof w !== 'object' || !w.summary) return null;
  return {
    weekOf: w.weekOf ?? null, generatedAt: w.generatedAt ?? null, summary: w.summary,
    highlights: Array.isArray(w.highlights) ? w.highlights : [],
    outlook: Array.isArray(w.outlook) ? w.outlook : [],
    channels: Array.isArray(w.channels) ? w.channels : [],
  };
}

/** Có lấy được gì không (để quyết định có ghi đè hay không). */
export function hasAnyData(d) {
  const nums = d.indicators.filter((i) => i.id !== 'lai-suat-12t' && (i.value != null || i.sell != null)).length;
  return nums > 0 || d.news.length > 0;
}

/** Danh sách file ngày cần xoá (cũ hơn keep ngày so với today). */
export function filesToPrune(names, today, keep = KEEP_DAYS) {
  const t0 = Date.parse(today + 'T00:00:00Z');
  return names.filter((n) => /^\d{4}-\d{2}-\d{2}\.json$/.test(n) && (t0 - Date.parse(n.slice(0, 10) + 'T00:00:00Z')) / 86400e3 >= keep);
}

// ================================================================ chạy thật
async function get(url, { method = 'GET', body, headers = {}, timeout = 15000 } = {}) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const res = await fetch(url, { method, body, headers: { 'User-Agent': UA, Accept: '*/*', ...headers }, signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally { clearTimeout(t); }
}
async function attempt(label, fn) {
  try { const v = await fn(); console.log(`  ${v ? '✓' : '✗'} ${label}${v ? '' : ' (không đọc được dữ liệu)'}`); return v || null; } catch (e) { console.log(`  ✗ ${label}: ${e.message}`); return null; }
}
const readJson = (p) => { try { return JSON.parse(readFileSync(p, 'utf8')); } catch { return null; } };
const writeJson = (p, o) => writeFileSync(p, JSON.stringify(o, null, 2) + '\n');

async function main() {
  const args = process.argv.slice(2);
  const mergeOnly = args.includes('--merge-only'), dry = args.includes('--dry-run');
  if (!existsSync(DIR)) mkdirSync(DIR, { recursive: true });
  const latestPath = join(DIR, 'latest.json');
  const weekly = readJson(join(DIR, 'weekly.json'));

  if (mergeOnly) {
    const cur = readJson(latestPath);
    if (!cur || cur.sample) { console.log('latest.json chưa có dữ liệu thật, bỏ qua bước ghép'); return 0; }
    cur.schemaVersion = 2;
    delete cur.summary; delete cur.outlook; delete cur.channels;
    cur.weekly = weeklyBlock(weekly);
    cur.indicators = cur.indicators.map((i) => (i.id === 'lai-suat-12t' ? ratesIndicator(weekly) : i));
    const v = validateMarket(cur);
    if (!v.ok) { console.log('✗ Ghép xong nhưng không hợp lệ:\n  ' + v.errors.join('\n  ')); return 1; }
    writeJson(latestPath, cur); writeJson(join(DIR, `${cur.date}.json`), cur);
    console.log('✓ Đã ghép weekly.json vào latest.json'); return 0;
  }

  const now = new Date();
  console.log('Lấy số liệu:');
  const vcb = await attempt('Tỷ giá Vietcombank', async () => parseVcbXml(await get(SOURCES.vcb.url)));
  const coin = await attempt('CoinGecko BTC/ETH', async () => { const c = parseCoinGecko(await get(SOURCES.coingecko.url, { headers: { Accept: 'application/json' } })); return c.btc || c.eth ? c : null; });
  // Thử GET trước (trang trả JSON đủ dữ liệu), rồi mới thử POST theo chi nhánh, cuối cùng là XML.
  let gold = await attempt('Giá vàng SJC (JSON GET)', async () => { const g = parseSjcJson(await get(SOURCES.sjcJson.url, { headers: { Referer: 'https://sjc.com.vn/', Accept: 'application/json, text/plain, */*' } })); return g?.sjc || g?.ring ? g : null; });
  if (!gold) gold = await attempt('Giá vàng SJC (JSON)', async () => { const g = parseSjcJson(await get(SOURCES.sjcJson.url, { method: 'POST', body: 'method=GetCurrentGoldPricesByBranch&BranchId=1', headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })); return g?.sjc || g?.ring ? g : null; });
  if (!gold) gold = await attempt('Giá vàng SJC (XML)', async () => { const g = parseSjcXml(await get(SOURCES.sjcXml.url)); return g?.sjc || g?.ring ? g : null; });
  console.log('Lấy tin (RSS):');
  const lists = [];
  for (const f of FEEDS) { const items = await attempt(f.name, async () => { const r = parseRss(await get(f.url)); return r.length ? r : null; }); if (items) lists.push({ source: f, items }); }

  const today = vnDate(now);
  const prevName = readdirSync(DIR).filter((n) => /^\d{4}-\d{2}-\d{2}\.json$/.test(n) && n.slice(0, 10) < today).sort().pop();
  const prev = prevName ? readJson(join(DIR, prevName)) : null;
  const data = buildDaily({ vcb, coin, gold, news: pickNews(lists, { now }), prev, weekly, now });

  if (!hasAnyData(data)) { console.log('✗ Không lấy được số liệu hay tin nào (mất mạng?). Giữ nguyên latest.json cũ.'); return 1; }
  const v = validateMarket(data, { strict: true, now });
  v.warnings.forEach((w) => console.log('  ! ' + w));
  if (!v.ok) { console.log('✗ Dữ liệu không hợp lệ, không ghi:\n  ' + v.errors.join('\n  ')); return 1; }
  if (dry) { console.log(JSON.stringify(data, null, 2)); return 0; }
  writeJson(latestPath, data);
  writeJson(join(DIR, `${today}.json`), data);
  for (const n of filesToPrune(readdirSync(DIR), today)) { unlinkSync(join(DIR, n)); console.log('  - xoá', n); }
  console.log(`✓ Đã ghi latest.json và ${today}.json (${data.indicators.filter((i) => i.value != null || i.range).length}/${INDICATOR_IDS.length} chỉ số, ${data.news.length} tin)`);
  return 0;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) main().then((c) => process.exit(c), (e) => { console.error(e); process.exit(1); });
