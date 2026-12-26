#!/usr/bin/env node
// Kiểm file dữ liệu thị trường theo docs/market/SCHEMA.md.
// Dùng:  node tools/validate-market.mjs [file.json ...] [--strict]
//   Mặc định kiểm data/market/latest.json (và weekly.json nếu có). File tên weekly.json được kiểm theo luật tóm tắt tuần.
//   --strict (tác vụ hằng ngày dùng): không được là dữ liệu mẫu, generatedAt phải trong 36 giờ, số nằm trong khoảng hợp lý.
// Thoát mã 0 khi hợp lệ, 1 khi có lỗi.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CATEGORY_KEYS, INDICATOR_IDS, LEVELS, DISCLAIMER, STALE_HOURS, vnDate } from '../js/market-data.js';

const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Khoảng hợp lý để bắt lỗi đơn vị (VD ghi giá vàng theo nghìn đồng). */
export const RANGES = {
  'lai-suat-12t': [0, 20],
  vnindex: [300, 5000],
  'vang-sjc': [10e6, 500e6],
  'vang-nhan': [10e6, 500e6],
  'usd-vnd': [15000, 40000],
  btc: [1000, 1e7],
  eth: [10, 1e6],
};

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const isNumOrNull = (v) => v === null || (typeof v === 'number' && Number.isFinite(v));
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const nonEmpty = (v) => typeof v === 'string' && v.trim().length > 0;

export function isHttpUrl(u) {
  if (typeof u !== 'string') return false;
  try { const x = new URL(u); return (x.protocol === 'https:' || x.protocol === 'http:') && !!x.hostname; } catch { return false; }
}
export function isIsoDateTime(s) { return typeof s === 'string' && ISO_RE.test(s) && Number.isFinite(Date.parse(s)); }
export function isDateOrDateTime(s) {
  if (typeof s !== 'string') return false;
  if (DATE_RE.test(s)) return Number.isFinite(Date.parse(s + 'T00:00:00Z'));
  return isIsoDateTime(s);
}
/** Đếm câu thô (dấu . ! ? … rồi khoảng trắng hoặc hết chuỗi). */
export function sentenceCount(s) {
  return String(s || '').trim().split(/(?<=[.!?…])\s+/).filter((x) => x.trim()).length;
}

/**
 * validateMarket(obj, { strict, now }) → { ok, errors: string[], warnings: string[] }
 */
export function validateMarket(d, { strict = false, now = new Date() } = {}) {
  const errors = [], warnings = [];
  const err = (m) => errors.push(m), warn = (m) => warnings.push(m);
  if (!isObj(d)) return { ok: false, errors: ['Gốc JSON phải là một object'], warnings };

  if (d.schemaVersion !== 2) err('schemaVersion phải là 2');
  if (d.sample !== undefined && typeof d.sample !== 'boolean') err('sample phải là true/false');
  if (strict && d.sample === true) err('Chế độ --strict: không được ghi dữ liệu mẫu (sample: true)');

  if (!isIsoDateTime(d.generatedAt)) err('generatedAt phải là ISO 8601 có múi giờ, VD 2026-12-26T07:30:00+07:00');
  else {
    const t = Date.parse(d.generatedAt);
    if (t - now.getTime() > 2 * 3600e3) err('generatedAt nằm ở tương lai');
    if (strict && (now.getTime() - t) / 3600e3 > STALE_HOURS) err(`Chế độ --strict: generatedAt cũ hơn ${STALE_HOURS} giờ`);
    if (!/\+07:00$/.test(d.generatedAt)) warn('generatedAt nên ghi theo giờ Việt Nam (+07:00)');
  }
  if (typeof d.date !== 'string' || !DATE_RE.test(d.date)) err('date phải có dạng YYYY-MM-DD');
  else if (isIsoDateTime(d.generatedAt) && vnDate(new Date(Date.parse(d.generatedAt))) !== d.date) err('date phải trùng ngày (giờ Việt Nam) của generatedAt');

  if (d.disclaimer !== DISCLAIMER) err(`disclaimer phải đúng câu: "${DISCLAIMER}"`);

  const checkSource = (s, where, required = true) => {
    if (s == null) { if (required) err(`${where}: thiếu source`); return; }
    if (!isObj(s)) { err(`${where}: source phải là object {name, url}`); return; }
    if (!nonEmpty(s.name)) err(`${where}: source.name bắt buộc`);
    if (!isHttpUrl(s.url)) err(`${where}: source.url phải là link http(s) hợp lệ`);
  };

  // ---- indicators
  if (!Array.isArray(d.indicators)) err('indicators phải là mảng');
  else {
    const seen = new Set();
    d.indicators.forEach((i, k) => {
      const w = `indicators[${k}]${i?.id ? ` (${i.id})` : ''}`;
      if (!isObj(i)) { err(`${w}: phải là object`); return; }
      if (!nonEmpty(i.id)) err(`${w}: id bắt buộc`);
      else if (seen.has(i.id)) err(`${w}: id bị trùng`);
      else seen.add(i.id);
      if (!nonEmpty(i.name)) err(`${w}: name bắt buộc`);
      if (typeof i.unit !== 'string') err(`${w}: unit phải là chuỗi`);
      for (const f of ['value', 'change', 'changePct']) if (!isNumOrNull(i[f])) err(`${w}: ${f} phải là number hoặc null`);
      for (const f of ['buy', 'sell']) if (i[f] !== undefined && !isNumOrNull(i[f])) err(`${w}: ${f} phải là number hoặc null`);
      if (i.range !== undefined && i.range !== null) {
        if (!isObj(i.range) || !isNumOrNull(i.range.min) || !isNumOrNull(i.range.max)) err(`${w}: range phải là {min, max} với number/null`);
        else if (isNum(i.range.min) && isNum(i.range.max) && i.range.min > i.range.max) err(`${w}: range.min lớn hơn range.max`);
      }
      if (i.asOf !== null && i.asOf !== undefined && !isDateOrDateTime(i.asOf)) err(`${w}: asOf phải là YYYY-MM-DD hoặc ISO 8601`);
      if (i.note !== null && i.note !== undefined && typeof i.note !== 'string') err(`${w}: note phải là chuỗi hoặc null`);

      const nums = ['value', 'buy', 'sell'].map((f) => i[f]).concat(i.range ? [i.range.min, i.range.max] : []).filter(isNum);
      const bankNums = Array.isArray(i.banks) ? i.banks.flatMap((b) => [b?.term6, b?.term12]).filter(isNum) : [];
      const hasData = nums.length > 0 || bankNums.length > 0;
      if (hasData) {
        if (!nonEmpty(i.asOf)) err(`${w}: có số liệu thì phải có asOf`);
        checkSource(i.source, w, true);
      } else {
        if (!nonEmpty(i.note)) err(`${w}: không có số liệu thì phải ghi note giải thích (không bịa số)`);
        if (i.source != null) checkSource(i.source, w, false);
      }
      const r = RANGES[i.id];
      if (r) for (const v of nums.concat(bankNums)) if (v < r[0] || v > r[1]) (strict ? err : warn)(`${w}: số ${v} ngoài khoảng hợp lý ${r[0]}–${r[1]} (kiểm lại đơn vị)`);
      if (isNum(i.buy) && isNum(i.sell) && i.buy > i.sell) warn(`${w}: giá mua vào lớn hơn bán ra`);
      if (isNum(i.changePct) && Math.abs(i.changePct) > 50) warn(`${w}: changePct ${i.changePct}% bất thường`);

      if (i.banks !== undefined) {
        if (!Array.isArray(i.banks)) err(`${w}: banks phải là mảng`);
        else i.banks.forEach((b, j) => {
          const bw = `${w}.banks[${j}]`;
          if (!isObj(b)) { err(`${bw}: phải là object`); return; }
          if (!nonEmpty(b.bank)) err(`${bw}: bank bắt buộc`);
          if (!isNumOrNull(b.term6)) err(`${bw}: term6 phải là number hoặc null`);
          if (!isNumOrNull(b.term12)) err(`${bw}: term12 phải là number hoặc null`);
          if ((isNum(b.term6) || isNum(b.term12)) && !isHttpUrl(b.url)) err(`${bw}: có lãi suất thì phải có url nguồn http(s)`);
          if (b.url != null && !isHttpUrl(b.url)) err(`${bw}: url phải là link http(s)`);
          if (b.asOf != null && !isDateOrDateTime(b.asOf)) err(`${bw}: asOf sai định dạng`);
        });
      }
    });
    for (const id of INDICATOR_IDS) if (!seen.has(id)) err(`indicators: thiếu chỉ số "${id}" (không có số thì để value null kèm note)`);
  }

  // ---- news (tác vụ hằng ngày lấy từ RSS: chỉ tiêu đề + link + giờ; summary có thể null)
  if (!Array.isArray(d.news)) err('news phải là mảng (có thể rỗng)');
  else {
    if (d.news.length > 10) err(`news tối đa 10 tin (đang có ${d.news.length})`);
    else if (d.news.length < 5) warn(`news nên có 5–8 tin (đang có ${d.news.length})`);
    d.news.forEach((n, k) => {
      const w = `news[${k}]`;
      if (!isObj(n)) { err(`${w}: phải là object`); return; }
      if (!nonEmpty(n.title)) err(`${w}: title bắt buộc`);
      else if (n.title.length > 140) err(`${w}: title dài quá 140 ký tự`);
      if (n.summary != null) {
        if (typeof n.summary !== 'string') err(`${w}: summary phải là chuỗi hoặc null`);
        else { if (n.summary.length > 320) err(`${w}: summary dài quá 320 ký tự`); if (sentenceCount(n.summary) > 2) err(`${w}: summary tối đa 2 câu`); }
      }
      if (!CATEGORY_KEYS.includes(n.category)) err(`${w}: category phải là một trong ${CATEGORY_KEYS.join('|')}`);
      checkSource(n.source, w, true);
      if (n.publishedAt != null && !isDateOrDateTime(n.publishedAt)) err(`${w}: publishedAt sai định dạng`);
    });
  }

  // ---- weekly (tóm tắt tuần do Claude viết, ghép từ weekly.json; null khi chưa có)
  if (d.weekly !== null && d.weekly !== undefined) {
    const r = validateWeeklyBody(d.weekly, 'weekly', { now });
    errors.push(...r.errors); warnings.push(...r.warnings);
  } else warn('Chưa có tóm tắt tuần (weekly: null)');

  return { ok: errors.length === 0, errors, warnings };
}

const ADVICE = /(^|[^\p{L}])(nên mua|nên bán|hãy mua|hãy bán|khuyên mua|khuyên bán|mua ngay|bán ngay|chốt lời ngay|all[- ]in)(?![\p{L}])/iu;
/** Tìm câu mang tính khuyến nghị mua/bán trong văn bản tự viết. */
export function adviceHits(texts) { return texts.filter((t) => typeof t === 'string' && ADVICE.test(t)); }

/** Kiểm phần nội dung tuần (dùng cho cả latest.weekly và weekly.json). */
export function validateWeeklyBody(w, where = 'weekly', { now = new Date() } = {}) {
  const errors = [], warnings = [];
  const err = (m) => errors.push(`${where}: ${m}`), warn = (m) => warnings.push(`${where}: ${m}`);
  if (!isObj(w)) return { errors: [`${where}: phải là object`], warnings };
  if (typeof w.weekOf !== 'string' || !DATE_RE.test(w.weekOf)) err('weekOf phải là ngày thứ Hai đầu tuần, dạng YYYY-MM-DD');
  else if (new Date(w.weekOf + 'T00:00:00Z').getUTCDay() !== 1) warn('weekOf nên là thứ Hai');
  if (!isIsoDateTime(w.generatedAt)) err('generatedAt phải là ISO 8601 có múi giờ');
  else if (Date.parse(w.generatedAt) - now.getTime() > 2 * 3600e3) err('generatedAt nằm ở tương lai');
  if (!nonEmpty(w.summary)) err('summary bắt buộc');
  else {
    if (w.summary.length > 1200) err('summary dài quá 1200 ký tự');
    const n = sentenceCount(w.summary); if (n < 2 || n > 7) warn(`summary nên có 3–6 câu (đang có ${n})`);
  }
  if (w.highlights !== undefined) {
    if (!Array.isArray(w.highlights)) err('highlights phải là mảng chuỗi');
    else { if (w.highlights.length > 6) err('highlights tối đa 6 ý'); w.highlights.forEach((h, k) => { if (!nonEmpty(h) || h.length > 200) err(`highlights[${k}]: chuỗi 1–200 ký tự`); }); }
  }
  const src = (s, ww) => { if (!isObj(s) || !nonEmpty(s.name) || !isHttpUrl(s.url)) err(`${ww}: source {name, url http(s)} bắt buộc`); };
  if (!Array.isArray(w.outlook)) err('outlook phải là mảng (có thể rỗng)');
  else w.outlook.forEach((o, k) => {
    const ww = `outlook[${k}]`;
    if (!isObj(o)) { err(`${ww}: phải là object`); return; }
    if (!nonEmpty(o.topic)) err(`${ww}: topic bắt buộc`);
    if (!nonEmpty(o.text)) err(`${ww}: text bắt buộc`); else if (o.text.length > 500) err(`${ww}: text dài quá 500 ký tự`);
    src(o.source, ww);
    if (!isDateOrDateTime(o.date)) err(`${ww}: date bắt buộc, dạng YYYY-MM-DD`);
  });
  if (!Array.isArray(w.channels)) err('channels phải là mảng');
  else w.channels.forEach((c, k) => {
    const ww = `channels[${k}]`;
    if (!isObj(c)) { err(`${ww}: phải là object`); return; }
    if (!nonEmpty(c.name)) err(`${ww}: name bắt buộc`);
    if (!LEVELS.includes(c.risk)) err(`${ww}: risk phải là ${LEVELS.join('|')}`);
    if (!LEVELS.includes(c.liquidity)) err(`${ww}: liquidity phải là ${LEVELS.join('|')}`);
    if (c.note != null && typeof c.note !== 'string') err(`${ww}: note phải là chuỗi`);
  });
  const hits = adviceHits([w.summary, ...(w.highlights || []), ...(w.outlook || []).map((o) => o?.text), ...(w.channels || []).map((c) => c?.note)]);
  hits.forEach((t) => err(`có câu mang tính khuyến nghị mua/bán: "${t.slice(0, 80)}"`));
  return { errors, warnings };
}

/** Kiểm file data/market/weekly.json (do tác vụ tuần ghi). Có thêm rates {asOf, source, banks[]}. */
export function validateWeekly(w, { now = new Date() } = {}) {
  const r = validateWeeklyBody(w, 'weekly.json', { now });
  if (isObj(w) && w.rates != null) {
    const x = w.rates;
    if (!isObj(x)) r.errors.push('weekly.json: rates phải là object');
    else {
      if (!isDateOrDateTime(x.asOf)) r.errors.push('weekly.json: rates.asOf bắt buộc');
      if (!Array.isArray(x.banks)) r.errors.push('weekly.json: rates.banks phải là mảng');
      else x.banks.forEach((b, j) => {
        const bw = `weekly.json: rates.banks[${j}]`;
        if (!isObj(b) || !nonEmpty(b.bank)) { r.errors.push(`${bw}: bank bắt buộc`); return; }
        for (const f of ['term6', 'term12']) if (!isNumOrNull(b[f]) || (isNum(b[f]) && (b[f] < 0 || b[f] > 20))) r.errors.push(`${bw}: ${f} phải là number 0–20 hoặc null`);
        if ((isNum(b.term6) || isNum(b.term12)) && !isHttpUrl(b.url)) r.errors.push(`${bw}: có lãi suất thì phải có url nguồn`);
      });
    }
  } else if (isObj(w)) r.warnings.push('weekly.json: chưa có rates (bảng lãi suất)');
  return { ok: r.errors.length === 0, errors: r.errors, warnings: r.warnings };
}

// ---- chạy từ dòng lệnh
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const args = process.argv.slice(2);
  const strict = args.includes('--strict');
  const files = args.filter((a) => !a.startsWith('--'));
  if (!files.length) {
    files.push(new URL('../data/market/latest.json', import.meta.url).pathname);
    const wk = new URL('../data/market/weekly.json', import.meta.url).pathname;
    if (existsSync(wk)) files.push(wk);
  }
  let bad = 0;
  for (const f of files) {
    let obj;
    try { obj = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { console.log(`✗ ${f}: không đọc được JSON (${e.message})`); bad++; continue; }
    const r = /weekly\.json$/.test(f) ? validateWeekly(obj) : validateMarket(obj, { strict });
    r.warnings.forEach((w) => console.log(`  ! ${w}`));
    r.errors.forEach((e) => console.log(`  ✗ ${e}`));
    console.log(`${r.ok ? '✓' : '✗'} ${f}${r.ok ? ' hợp lệ' : ` có ${r.errors.length} lỗi`}${r.warnings.length ? `, ${r.warnings.length} lưu ý` : ''}`);
    if (!r.ok) bad++;
  }
  process.exit(bad ? 1 : 0);
}
