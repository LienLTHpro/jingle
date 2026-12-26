// Bộ hiểu câu: chuyển câu nói/gõ/dán tiếng Việt thành một giao dịch.
// Chạy được cả trong trình duyệt lẫn Node (không dùng DOM, không dùng lookbehind cho Safari cũ).
//
// Ý tưởng chính:
//  - Giữ 2 bản song song cùng độ dài: R (chữ gốc, có dấu) và F (bỏ dấu, viết thường).
//    Regex chạy trên F, còn R dùng để kiểm tra dấu ("cà" khác "cá", "nhân" khác "nhận")
//    và để cắt ghi chú giữ nguyên dấu.
//  - Lần lượt bóc ngày → giờ → số tiền, "xóa trắng" vùng đã dùng để bước sau không lấy nhầm.
//  - Phần còn lại dùng để đoán chi/thu, hạng mục và tạo ghi chú.

import { DEFAULT_CATEGORIES, RELATIONS, KNOWN_PLACES } from './data/presets.js';

/* ------------------------------------------------------------------ */
/* Tiện ích chữ                                                         */
/* ------------------------------------------------------------------ */

// Bỏ dấu 1 ký tự, giữ nguyên độ dài chuỗi (quan trọng để ánh xạ vị trí R ↔ F).
function foldChar(c) {
  if (c === 'đ' || c === 'Đ') return 'd';
  const code = c.charCodeAt(0);
  if (code < 128) return c.toLowerCase();
  if (code >= 0xd800 && code <= 0xdfff) return c; // nửa cặp surrogate (emoji)
  const base = c.normalize('NFD')[0] || c;
  const low = base.toLowerCase();
  return low.length === 1 ? low : base;
}

function foldKeep(s) {
  let out = '';
  for (let i = 0; i < s.length; i++) out += foldChar(s[i]);
  return out;
}

/** Bỏ dấu, viết thường, gọn khoảng trắng: "Nộp BHYT" → "nop bhyt". */
export function normalize(text) {
  return foldKeep(String(text ?? '').normalize('NFC')).replace(/\s+/g, ' ').trim();
}

const isAscii = (s) => /^[\x00-\x7f]*$/.test(s);
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Chế độ so dấu cho lần phân tích hiện tại:
//  - câu CÓ dấu (giọng nói luôn ra chữ có dấu) → so chính xác: "cho" ≠ "chợ", "bay" ≠ "bảy";
//  - câu gõ KHÔNG dấu → chỉ so bản bỏ dấu.
let STRICT = false;
const hasAccents = (s) => foldKeep(s) !== s.toLowerCase();

// Từ gốc có dấu thì phải đúng dấu; gõ không dấu thì chấp nhận (trừ chế độ STRICT).
function accentOk(rawSub, expected) {
  const rw = rawSub.toLowerCase().split(/\s+/).filter(Boolean);
  const ew = String(expected).toLowerCase().split(/\s+/).filter(Boolean);
  if (rw.length !== ew.length) return !STRICT;
  return rw.every((w, i) => (!STRICT && isAscii(w)) || w === ew[i]);
}
const accentOkAny = (rawSub, list) => list.some((e) => accentOk(rawSub, e));

const reCache = new Map();
function phraseRe(pf) {
  let re = reCache.get(pf);
  if (!re) {
    re = new RegExp('(^|[^a-z0-9])(' + esc(pf).replace(/ +/g, '\\s+') + ')(?=$|[^a-z0-9])', 'g');
    reCache.set(pf, re);
  }
  re.lastIndex = 0;
  return re;
}

// Tìm mọi vị trí của một cụm (theo ranh giới từ, có kiểm tra dấu).
function findPhrase(F, R, phrase) {
  const pf = foldKeep(phrase.toLowerCase().normalize('NFC'));
  const re = phraseRe(pf);
  const out = [];
  let m;
  while ((m = re.exec(F))) {
    const s = m.index + m[1].length;
    const e = s + m[2].length;
    if (accentOk(R.slice(s, e), phrase)) out.push({ s, e });
    re.lastIndex = e;
  }
  return out;
}

// Chạy regex toàn cục, trả về các match kèm vị trí nhóm 2 (nhóm 1 là ký tự ranh giới).
function* matches(re, text) {
  re.lastIndex = 0;
  let m;
  while ((m = re.exec(text))) {
    const s = m.index + (m[1] ? m[1].length : 0);
    yield { m, s, e: s + m[2].length };
    if (re.lastIndex === m.index) re.lastIndex++;
  }
}

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const validDate = (y, m, d) => {
  if (m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(y, m, 0).getDate();
};

/* ------------------------------------------------------------------ */
/* Ngữ cảnh làm việc                                                    */
/* ------------------------------------------------------------------ */

function makeCtx(text) {
  const R = String(text ?? '').normalize('NFC');
  const F = foldKeep(R);
  return { R, F, W: F.split(''), holes: [] };
}
const cur = (ctx) => ctx.W.join('');
function blank(ctx, s, e, isHole = true) {
  for (let i = s; i < e; i++) ctx.W[i] = ' ';
  if (isHole) ctx.holes.push([s, e]);
}

// Đơn vị tiền dùng trong lookahead để không nhầm "1.5tr" là ngày 1/5, "9 giờ 35k" là 9:35.
const UNIT_AHEAD = '(?!\\s*(?:k|tr|trieu|nghin|ngan|ty|ti|cu|lit|xi|canh|tram|chuc|vnd)(?![a-z]))';
const PERIODS = { sang: 'sáng', trua: 'trưa', chieu: 'chiều', toi: 'tối', dem: 'đêm' };

/* ------------------------------------------------------------------ */
/* 1. Ngày                                                              */
/* ------------------------------------------------------------------ */

const RELATIVE_DAYS = [
  ['sáng hôm qua', -1, 'sang'], ['trưa hôm qua', -1, 'trua'], ['chiều hôm qua', -1, 'chieu'],
  ['tối hôm qua', -1, 'toi'], ['đêm hôm qua', -1, 'dem'],
  ['hôm nay', 0], ['sáng nay', 0, 'sang'], ['trưa nay', 0, 'trua'], ['chiều nay', 0, 'chieu'],
  ['tối nay', 0, 'toi'], ['đêm nay', 0, 'dem'], ['bữa nay', 0],
  ['hôm qua', -1], ['sáng qua', -1, 'sang'], ['trưa qua', -1, 'trua'], ['chiều qua', -1, 'chieu'],
  ['tối qua', -1, 'toi'], ['đêm qua', -1, 'dem'], ['bữa qua', -1],
  ['hôm kia', -2], ['hôm kìa', -3], ['ngày mai', 1],
];
const WEEKDAY_IDX = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, hai: 1, ba: 2, tu: 3, nam: 4, sau: 5, bay: 6 };
const WEEKDAY_WORD = { hai: 'hai', ba: 'ba', tu: 'tư', nam: 'năm', sau: 'sáu', bay: 'bảy' };

// Không có năm: lấy năm hiện tại, nếu rơi vào tương lai quá 7 ngày thì lùi 1 năm.
function resolveYear(now, m, d) {
  let y = now.getFullYear();
  if (new Date(y, m - 1, d) > addDays(now, 7)) y -= 1;
  return y;
}

function extractDate(ctx, now) {
  const { R } = ctx;
  let found = null; // { date: Date, period }
  const take = (s, e, date, period) => {
    // "sáng thứ 3", "tối 26/11": gộp buổi đứng ngay trước vào cụm ngày (trừ "ăn tối", "bữa trưa")
    const pm = /(^|[^a-z0-9])(?:(an|bua|buoi)\s+)?(sang|trua|chieu|toi|dem)\s+$/.exec(cur(ctx).slice(0, s));
    if (pm && !pm[2]) {
      const ps = s - pm[0].length + pm[1].length;
      if (accentOk(R.slice(ps, ps + pm[3].length), PERIODS[pm[3]])) { s = ps; period = period || pm[3]; }
    }
    blank(ctx, s, e);
    if (!found) found = { date, period };
  };

  // a) 26.11 | 26/11 | 26-11 | 26/11/2026 (có thể kèm "ngày", "mùng")
  const reNum = new RegExp(
    '(^|[^\\d.,/\\-])((?:(?:ngay|mung|mong|hom)\\s+)?(\\d{1,2})([./\\-])(\\d{1,2})(?:\\4(\\d{4}|\\d{2}))?)(?![\\d]|[.,]\\d)' + UNIT_AHEAD,
    'g');
  for (const { m, s, e } of matches(reNum, cur(ctx))) {
    const d = +m[3], mo = +m[5];
    let y = m[6] ? +m[6] : null;
    if (y !== null && y < 100) y += 2000;
    const yy = y ?? resolveYear(now, mo, d);
    if (!validDate(yy, mo, d)) continue;
    take(s, e, new Date(yy, mo - 1, d));
  }

  // b) "26 tháng 11 (năm 2026)"
  const reWords = /(^|[^a-z0-9])((?:(?:ngay|mung|mong)\s+)?(\d{1,2})\s+thang\s+(\d{1,2})(?:\s+nam\s+(\d{4}))?)(?![a-z0-9])/g;
  for (const { m, s, e } of matches(reWords, cur(ctx))) {
    const d = +m[3], mo = +m[4];
    const yy = m[5] ? +m[5] : resolveYear(now, mo, d);
    if (!validDate(yy, mo, d)) continue;
    take(s, e, new Date(yy, mo - 1, d));
  }

  // c) "ngày 5", "mùng 5": ngày trong tháng hiện tại (tương lai quá 7 ngày → tháng trước)
  const reDay = new RegExp('(^|[^a-z0-9])((?:ngay|mung|mong)\\s+(\\d{1,2}))(?![\\d.,/:]|\\s*(?:gio|h)(?![a-z]))' + UNIT_AHEAD + '(?![a-z0-9])', 'g');
  for (const { m, s, e } of matches(reDay, cur(ctx))) {
    if (!accentOkAny(R.slice(s, e).split(/\s+/)[0], ['ngày', 'mùng', 'mồng'])) continue;
    const d = +m[3];
    let dt = new Date(now.getFullYear(), now.getMonth(), d);
    if (dt > addDays(now, 7)) dt = new Date(now.getFullYear(), now.getMonth() - 1, d);
    if (dt.getDate() !== d) continue;
    take(s, e, dt);
  }

  // d) hôm nay / hôm qua / tối qua ...
  for (const [phrase, off, period] of RELATIVE_DAYS) {
    for (const { s, e } of findPhrase(cur(ctx), R, phrase)) take(s, e, addDays(now, off), period);
  }

  // e) thứ 2 … chủ nhật (kèm "tuần này/tuần trước/tuần sau")
  const reWeek = new RegExp(
    '(^|[^a-z0-9])((?:(thu)\\s*(2|3|4|5|6|7|hai|ba|tu|nam|sau|bay)|chu\\s*nhat|cn)(?:\\s+tuan\\s+(nay|truoc|roi|sau|toi))?)(?![a-z0-9])' +
      UNIT_AHEAD + '(?!\\s+(?:muoi|tram|chuc)(?![a-z]))',
    'g');
  for (const { m, s, e } of matches(reWeek, cur(ctx))) {
    const rawWords = R.slice(s, e).toLowerCase().split(/\s+/);
    if (m[3]) {
      const first = rawWords[0].replace(/\d+$/, '');
      if (first !== 'thứ' && !isAscii(first)) continue;
      const w = m[4];
      if (WEEKDAY_WORD[w] && rawWords[1] && !accentOk(rawWords[1], WEEKDAY_WORD[w])) continue;
    } else if (!accentOkAny(R.slice(s, s + (m[2].startsWith('cn') ? 2 : 8)).trim(), ['cn', 'chủ nhật'])) {
      continue;
    }
    const idx = m[3] ? WEEKDAY_IDX[m[4]] : 7; // thứ 2 = 1 … chủ nhật = 7
    const todayIdx = now.getDay() === 0 ? 7 : now.getDay();
    const monday = addDays(now, 1 - todayIdx);
    let dt;
    if (m[5] === 'nay') dt = addDays(monday, idx - 1);
    else if (m[5] === 'truoc' || m[5] === 'roi') dt = addDays(monday, idx - 8);
    else if (m[5] === 'sau' || m[5] === 'toi') dt = addDays(monday, idx + 6);
    else dt = addDays(now, -((todayIdx - idx + 7) % 7)); // gần nhất, không ở tương lai
    take(s, e, dt);
  }

  return found;
}

/* ------------------------------------------------------------------ */
/* 2. Giờ                                                               */
/* ------------------------------------------------------------------ */

const HOUR_WORDS = { 'muoi mot': 11, 'muoi hai': 12, mot: 1, hai: 2, ba: 3, bon: 4, nam: 5, sau: 6, bay: 7, tam: 8, chin: 9, muoi: 10 };
const HW = 'muoi\\s+mot|muoi\\s+hai|mot|hai|ba|bon|nam|sau|bay|tam|chin|muoi';
const PER = '(?:\\s+(sang|trua|chieu|toi|dem))?';

function applyPeriod(h, period) {
  if (!period) return h;
  if (period === 'trua' && h >= 1 && h <= 3) return h + 12;
  if ((period === 'chieu' || period === 'toi') && h >= 1 && h <= 11) return h + 12;
  if (period === 'dem') {
    if (h >= 7 && h <= 11) return h + 12;
    if (h === 12) return 0;
  }
  return h;
}

function extractTime(ctx, periodHint) {
  const { R } = ctx;
  const toHour = (x) => (/^\d/.test(x) ? +x : HOUR_WORDS[x.replace(/\s+/g, ' ')]);
  const periodOk = (m, idx, s) => {
    const p = m[idx];
    if (!p) return null;
    const pos = s + m[2].lastIndexOf(p);
    return accentOk(R.slice(pos, pos + p.length), PERIODS[p]) ? p : undefined;
  };
  const minuteGroup = '(?:\\s*(\\d{1,2})(?!\\d)' + UNIT_AHEAD + '(?:\\s*(?:phut|p)(?![a-z]))?|\\s*(ruoi))?';
  const patterns = [
    // 9:19, 09:19:22
    { re: new RegExp('(^|[^\\d])((?:luc\\s+)?(\\d{1,2})\\s*:\\s*(\\d{2})(?::\\d{2})?' + PER + ')(?![\\d])', 'g'), h: 3, mi: 4, p: 5 },
    // 9h, 9h19, 21h30, 9 giờ 19, 9g sáng
    { re: new RegExp('(^|[^a-z0-9])((?:luc\\s+)?(\\d{1,2})\\s*(?:h|g|gio)' + minuteGroup + PER + ')(?![a-z0-9])', 'g'), h: 3, mi: 4, half: 5, p: 6 },
    // chín giờ (rưỡi) tối
    { re: new RegExp('(^|[^a-z0-9])((?:luc\\s+)?(' + HW + ')\\s+gio' + minuteGroup + PER + ')(?![a-z0-9])', 'g'), h: 3, mi: 4, half: 5, p: 6, word: true },
    // 8 rưỡi sáng (bắt buộc có buổi để khỏi nhầm tiền)
    { re: new RegExp('(^|[^a-z0-9])((?:luc\\s+)?(\\d{1,2}|' + HW + ')\\s+(ruoi)\\s+(sang|trua|chieu|toi|dem))(?![a-z0-9])', 'g'), h: 3, half: 4, p: 5 },
    // lúc 9 (sáng)
    { re: new RegExp('(^|[^a-z0-9])(luc\\s+(\\d{1,2}|' + HW + ')' + PER + ')(?![a-z0-9:.,])' + UNIT_AHEAD, 'g'), h: 3, p: 4 },
  ];
  for (const pt of patterns) {
    for (const { m, s, e } of matches(pt.re, cur(ctx))) {
      let h = toHour(m[pt.h]);
      if (h === undefined) continue;
      // "nạp 4g", "gói 5g": mạng di động, không phải giờ
      if (/^\d{1,2}\s*g(?![a-z])/.test(m[2].replace(/^luc\s+/, '')) && /(nap|goi|mang|data|sim|cuoc|wifi|dang ky)\s*$/.test(cur(ctx).slice(0, s))) continue;
      if (pt.word || !/^\d/.test(m[pt.h])) {
        const pos = s + m[2].indexOf(m[pt.h]);
        const rawH = R.slice(pos, pos + m[pt.h].length);
        const ok = { mot: 'một', hai: 'hai', ba: 'ba', bon: 'bốn', nam: 'năm', sau: 'sáu', bay: 'bảy', tam: 'tám', chin: 'chín', muoi: 'mười' };
        const first = m[pt.h].split(/\s+/)[0];
        if (!accentOk(rawH.split(/\s+/)[0], ok[first] || first)) continue;
      }
      let mi = pt.mi && m[pt.mi] ? +m[pt.mi] : 0;
      if (pt.half && m[pt.half]) mi = 30;
      let period = pt.p ? periodOk(m, pt.p, s) : null;
      if (period === undefined) continue;
      if (h === 24) h = 0;
      if (h > 23 || mi > 59) continue;
      if (!period && h <= 12) period = periodHint;
      h = applyPeriod(h, period);
      blank(ctx, s, e);
      return `${pad(h)}:${pad(mi)}`;
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* 3. Vùng được bảo vệ (không phải số tiền nhưng vẫn giữ trong ghi chú)  */
/* ------------------------------------------------------------------ */

const PROTECT = [
  /(^|[^a-z0-9])((?:sd|so du)(?: (?:cuoi|kha dung|hien tai|moi))? ?:? ?[+-]?\d[\d.,]*(?: ?(?:vnd|dong|d)(?![a-z]))?)/g, // số dư (đặt trước để không nối qua vùng đã che)
  /(^|[^a-z0-9])(thang\s+\d{1,2})(?![\d.,])/g, // tháng 11
  /(^|[^a-z0-9])(t\d{1,2})(?![a-z0-9])/g, // T11 (nội dung chuyển khoản)
  /(^|[^a-z0-9])(nam\s+(?:19|20)\d{2})(?!\d)/g, // năm 2026
  /(^|[^a-z0-9])((?:lan|so|phong|tang|ban|lop|ky|dot|quy|tuan|x)\s*\d+)(?![\d.,]|\s*(?:k|tr|trieu|nghin|ngan|cu|d|dong|vnd)(?![a-z]))/g,
  /(^|[^a-z0-9])((?:tk|stk|so tk|tai khoan|the)\s*[:.#]?\s*[\dx*]{4,})/g, // số tài khoản
  /(^|[^\d])(\d+[x*]+\d*)/g, // 0011004xxxx
  /(^|[^a-z0-9])((?:ref|ma gd|ma giao dich|so gd|so tham chieu|trace|ft)\s*[:.#]?\s*[a-z0-9]*\d[a-z0-9]*)/g,
  /(^|[^\d.,])(\d{10,})(?![\d])/g, // số điện thoại, số tài khoản dài
  /(^|[^\d])(\d+(?:[.,]\d+)?\s*%)/g, // phần trăm
  // số lượng: "2 ly", "3 cái", "2 vé"
  /(^|[^\d.,])(\d+\s*(?:cai|chiec|ly|coc|hop|chai|lon|goi|kg|can|lang|bo|doi|nguoi|phan|suat|to|bat|dia|qua|trai|cuon|quyen|thang|tuan|ngay|nam|tuoi|lan|km|cm|gb|ve|buoi|dem|tieng|thung|bich|tui|mon|dua|lit xang)(?![a-z]))/g,
];

function protect(ctx) {
  for (const re of PROTECT) {
    for (const { s, e } of matches(re, cur(ctx))) {
      // "2 lít" là tiếng lóng 200k → không bảo vệ; "lít xăng" mới là số lượng.
      blank(ctx, s, e, false);
    }
  }
}

/* ------------------------------------------------------------------ */
/* 4. Số tiền                                                           */
/* ------------------------------------------------------------------ */

const WORD_NUM = {
  khong: [0, ['không']], mot: [1, ['một', 'mốt']], hai: [2, ['hai']], ba: [3, ['ba']], bon: [4, ['bốn']],
  tu: [4, ['tư']], nam: [5, ['năm']], lam: [5, ['lăm']], nham: [5, ['nhăm']], sau: [6, ['sáu']],
  bay: [7, ['bảy', 'bẩy']], tam: [8, ['tám']], chin: [9, ['chín']],
};
const BIG = {
  k: [1e3, ['k']], nghin: [1e3, ['nghìn']], ngan: [1e3, ['ngàn']], canh: [1e3, ['cành']],
  lit: [1e5, ['lít']], xi: [1e5, ['xị']], cu: [1e6, ['củ']], tr: [1e6, ['tr']], trieu: [1e6, ['triệu']],
  ty: [1e9, ['tỷ', 'tỉ']], ti: [1e9, ['tỉ', 'tỷ']],
};
const SMALL = { tram: [100, ['trăm']], chuc: [10, ['chục']] };
const CUR = { d: ['đ', 'd'], dong: ['đồng'], vnd: ['vnd', 'vnđ'] };
const FOREIGN = { usd: ['usd'], do: ['đô'], eur: ['eur'], euro: ['euro'], yen: ['yên'], te: ['tệ'], $: ['$'] };

// Đọc số viết bằng chữ số: "350.000" → 350000, "1,5" → 1.5
function digitValue(txt) {
  if (/^\d{1,3}([.,]\d{3})+$/.test(txt)) return { v: +txt.replace(/[.,]/g, ''), grouped: true, len: txt.length };
  if (/^\d+$/.test(txt)) return { v: +txt, grouped: false, len: txt.length };
  if (/^\d+[.,]\d+$/.test(txt)) return { v: +txt.replace(',', '.'), grouped: false, decimal: true, len: 9 };
  return null;
}

function classify(tok, R, F) {
  const t = tok.f;
  const raw = R.slice(tok.s, tok.e).toLowerCase();
  if (/^\d/.test(t)) {
    const dv = digitValue(t);
    return dv ? { kind: 'num', digit: true, ...dv } : null;
  }
  const ok = (list) => (!STRICT && isAscii(raw)) || list.includes(raw);
  if (t === 'muoi' && ok(['mười', 'mươi'])) return { kind: 'muoi' };
  if (WORD_NUM[t] && ok(WORD_NUM[t][1])) return { kind: 'num', digit: false, v: WORD_NUM[t][0], len: 1 };
  if (SMALL[t] && ok(SMALL[t][1])) return { kind: t, mult: SMALL[t][0] };
  if (BIG[t] && ok(BIG[t][1])) return { kind: 'big', mult: BIG[t][0], unit: t };
  if (t === 'ruoi' && ok(['rưỡi', 'rưởi'])) return { kind: 'ruoi' };
  if ((t === 'linh' || t === 'le') && ok(['linh', 'lẻ'])) return { kind: 'linh' };
  if (CUR[t] && ok(CUR[t])) return { kind: 'cur' };
  if (FOREIGN[t]) {
    if (t === 'do') {
      // "đô" có dấu, hoặc gõ "do la"/"do my"
      if (raw === 'đô' || (!STRICT && /^\s+(?:la|my)(?![a-z])/.test(F.slice(tok.e)))) return { kind: 'foreign', cur: 'USD' };
      return null;
    }
    if (ok(FOREIGN[t])) return { kind: 'foreign', cur: t === '$' ? 'USD' : t.toUpperCase() };
  }
  return null;
}

// Tính giá trị một cụm số tiền theo ngữ pháp số đếm tiếng Việt.
function evalRun(items) {
  let total = 0, group = 0, pend = 0, pendLen = 0, last = null, lastBig = 0;
  let hasBig = false, hasCur = false, hasSmall = false, foreign = null, afterBigPend = false, afterTramPend = false;
  for (const it of items) {
    switch (it.kind) {
      case 'num':
        afterBigPend = last === 'big';
        afterTramPend = last === 'tram';
        pend += it.v;
        pendLen = it.digit ? it.len : 1;
        last = 'num';
        break;
      case 'muoi':
        group += (pend || 1) * 10; pend = 0; last = 'muoi'; hasSmall = true; afterBigPend = afterTramPend = false;
        break;
      case 'chuc':
        group = (group + pend || 1) * 10; pend = 0; last = 'chuc'; hasSmall = true; afterBigPend = afterTramPend = false;
        break;
      case 'tram':
        group = (group + pend || 1) * 100; pend = 0; last = 'tram'; hasSmall = true; afterBigPend = afterTramPend = false;
        break;
      case 'big':
        total += (group + pend || 1) * it.mult; group = pend = 0; last = 'big'; lastBig = it.mult; hasBig = true;
        afterBigPend = afterTramPend = false;
        break;
      case 'ruoi':
        if (last === 'big') total += lastBig / 2;
        else if (last === 'tram') group += 50;
        else if (last === 'chuc' || last === 'muoi') group += 5;
        last = 'ruoi';
        break;
      case 'linh':
        last = 'linh';
        break;
      case 'cur': hasCur = true; break;
      case 'foreign': foreign = it.cur; break;
    }
  }
  // "2 trăm 5" (nói tắt) = 250; "hai trăm linh năm" = 205
  if (afterTramPend && pend > 0 && pendLen <= 2) { group += pend * (pendLen === 1 ? 10 : 1); pend = 0; }
  if (lastBig) {
    if (afterBigPend && group === 0 && pend > 0 && pendLen <= 3) {
      // "1tr2" = 1.200.000, "1 triệu 250" = 1.250.000
      total += (pend * lastBig) / 10 ** pendLen;
    } else if (lastBig >= 1e6 && group + pend > 0 && group + pend < 1000) {
      // "1 triệu 2 trăm" = 1.200.000 (phần sau hiểu theo đơn vị nhỏ hơn 1 bậc)
      total += ((group + pend) * lastBig) / 1000;
    } else total += group + pend;
  } else total = group + pend;
  let value = total;
  let implied = false;
  if (!hasBig && !hasCur && !foreign && value > 0 && value < 1000) { value *= 1000; implied = true; }
  return { value: Math.round(value), hasBig, hasCur, hasSmall, foreign, implied };
}

function extractAmount(ctx) {
  const { R, F } = ctx;
  const text = cur(ctx);
  const toks = [];
  const reTok = /\d+(?:[.,]\d+)*|[a-z]+|\$/g;
  let m;
  while ((m = reTok.exec(text))) toks.push({ s: m.index, e: m.index + m[0].length, f: m[0] });
  // Số tách nhóm bằng dấu cách: "10 000 000" = 10.000.000 (không phải "10" và ghi chú "000 000").
  // Chỉ gộp khi có ≥ 2 nhóm 3 chữ số, hoặc 1 nhóm "000"; nhóm cuối không có đơn vị k/tr/nghìn… theo sau ("2 700k" vẫn là 2 cụm).
  for (let i = 0; i < toks.length; i++) {
    if (!/^\d{1,3}$/.test(toks[i].f)) continue;
    let j = i;
    while (j + 1 < toks.length && /^\d{3}$/.test(toks[j + 1].f) && text.slice(toks[j].e, toks[j + 1].s) === ' ') j++;
    const groups = j - i;
    if (!groups || !(groups >= 2 || toks[j].f === '000')) continue;
    const nxt = toks[j + 1];
    if (nxt && /^[a-z]+$/.test(nxt.f) && BIG[nxt.f] && /^\s*$/.test(text.slice(toks[j].e, nxt.s))) continue;
    const merged = { s: toks[i].s, e: toks[j].e, f: toks.slice(i, j + 1).map((t) => t.f).join('.') };
    toks.splice(i, j - i + 1, merged);
  }

  // Gom các token liền nhau thành cụm số tiền
  const runs = [];
  let run = null;
  const close = () => { if (run && run.items.length) runs.push(run); run = null; };
  for (const tok of toks) {
    const c = classify(tok, R, F);
    const adjacent = run && /^\s*$/.test(F.slice(run.e, tok.s));
    if (!c) { close(); continue; }
    if (!adjacent) close();
    const items = run ? run.items : [];
    const last = items[items.length - 1];
    const hasNumber = items.some((x) => x.kind === 'num');
    let startNew = false;
    let accept = true;
    switch (c.kind) {
      case 'num':
        if (last && last.kind === 'num') startNew = true; // "2 700k", "bảy hai"
        else if (c.digit && items.some((x) => x.kind === 'num' && !x.digit) && !(last && last.kind === 'big')) startNew = true;
        else if (last && (last.kind === 'cur' || last.kind === 'foreign')) startNew = true;
        break;
      case 'big':
        if (!last) accept = ['nghin', 'ngan', 'trieu', 'ty', 'ti'].includes(c.unit); // "triệu rưỡi" vẫn được
        else if (!['num', 'tram', 'chuc', 'muoi', 'ruoi'].includes(last.kind) || last.kind === 'ruoi') accept = false;
        break;
      case 'tram': case 'chuc':
        if (last && !['num', 'muoi', 'big'].includes(last.kind)) accept = false;
        break;
      case 'muoi':
        if (last && !['num', 'tram', 'big', 'linh'].includes(last.kind)) accept = false;
        break;
      case 'ruoi':
        accept = !!last && ['big', 'tram', 'chuc', 'muoi'].includes(last.kind);
        break;
      case 'linh':
        accept = !!last && last.kind === 'tram';
        break;
      case 'cur': case 'foreign':
        accept = !!last && hasNumber && last.kind !== 'cur' && last.kind !== 'foreign';
        break;
    }
    if (!accept) { close(); continue; }
    if (startNew) close();
    if (!run) run = { s: tok.s, e: tok.e, items: [] };
    run.items.push({ ...c, s: tok.s, e: tok.e });
    run.e = tok.e;
    if (c.kind === 'cur' || c.kind === 'foreign') close();
  }
  close();

  // Chấm điểm từng cụm
  const cands = [];
  for (const r of runs) {
    // bỏ đuôi không có nghĩa (vd "linh" ở cuối)
    while (r.items.length && r.items[r.items.length - 1].kind === 'linh') r.items.pop();
    if (!r.items.length) continue;
    r.e = r.items[r.items.length - 1].e;
    const hasDigit = r.items.some((x) => x.kind === 'num' && x.digit);
    const hasMult = r.items.some((x) => ['big', 'tram', 'chuc'].includes(x.kind));
    if (!hasDigit && !hasMult) continue; // "năm nay", "hai cái" không phải tiền
    const ev = evalRun(r.items);
    if (!ev.value && !ev.foreign) continue;
    let score;
    let sign = null;
    const first = r.items[0];
    if (first.kind === 'num' && first.digit && first.s > 0) {
      const ch = F[first.s - 1];
      const before = first.s > 1 ? F[first.s - 2] : ' ';
      if ((ch === '-' || ch === '+' || ch === '−') && /[\s:(]/.test(before)) sign = ch === '+' ? '+' : '-';
    }
    if (ev.hasBig || ev.hasCur) score = 10;
    else if (ev.hasSmall) score = 8;
    else if (first.grouped) score = 7;
    else if (ev.value >= 1000 && !ev.implied) score = 5;
    else score = 3;
    if (sign) score += 100;
    cands.push({ s: sign ? first.s - 1 : r.s, e: r.e, ...ev, sign, score });
  }
  if (!cands.length) return null;
  let best = cands[0];
  for (const c of cands) if (c.score >= best.score) best = c; // hòa điểm → lấy cụm sau
  return best;
}

/** Đọc số tiền (VND) từ một đoạn chữ. Ngoại tệ hoặc không thấy → null. */
export function parseAmount(text) {
  const ctx = makeCtx(text);
  STRICT = hasAccents(ctx.R);
  extractDate(ctx, new Date());
  extractTime(ctx, null);
  protect(ctx);
  const a = extractAmount(ctx);
  if (!a || a.foreign) return null;
  return a.value || null;
}

/* ------------------------------------------------------------------ */
/* 5. Chi hay thu                                                       */
/* ------------------------------------------------------------------ */

const THU_CUES = [
  ['nhận', 3], ['nhận được', 3], ['được nhận', 3], ['lương', 3], ['thu', 2], ['thu về', 3], ['thu được', 3],
  ['bán được', 3], ['bán', 2], ['hoàn tiền', 3], ['được hoàn', 3], ['hoàn lại', 3], ['tiền lãi', 3], ['lãi', 2],
  ['thưởng', 3], ['được thưởng', 3], ['được cho', 3], ['được tặng', 3], ['được biếu', 3], ['được lì xì', 3],
  ['được mừng', 3], ['được mừng tuổi', 3], ['cổ tức', 3], ['hoa hồng', 3], ['thu nợ', 3], ['đòi được', 3],
  ['trúng', 3], ['nhặt được', 3], ['được trả', 3], ['được', 1], ['tiền về', 3], ['ting ting', 3],
  ['báo có', 3], ['ghi có', 3], ['trả lại', 2], ['vừa tăng', 3], ['được cộng', 3], ['cộng tiền', 3],
];
const CHI_CUES = [
  ['chi', 3], ['trả', 3], ['mua', 2], ['nộp', 3], ['đóng', 3], ['ck', 3], ['chuyển khoản', 2],
  ['chuyển tiền cho', 3], ['chuyển cho', 3], ['ck cho', 3], ['thanh toán', 3], ['tt', 2], ['tiêu', 3],
  ['mất', 2], ['hết', 1], ['cho vay', 3], ['ủng hộ', 3], ['biếu', 3], ['mừng', 2], ['tặng', 2], ['gửi', 2],
  ['nạp', 3], ['đổ', 2], ['ăn', 1], ['uống', 1], ['báo nợ', 3], ['ghi nợ', 3], ['phí', 2], ['tốn', 3],
  ['sắm', 2], ['đặt', 2], ['thuê', 3], ['đi chợ', 2], ['vừa giảm', 3], ['bị trừ', 3], ['trừ tiền', 3],
];
const SELF = '(?:minh|to|toi|tao|tui)';
const GIVER_RE = /^(?:duoc )?(bo me|ba me|bo|me|ba|ma|ong ba|ong|ba noi|ba ngoai|ong noi|ong ngoai|chong|vo|anh|chi|co|chu|bac|di|cau|mo|thim|sep|cong ty)(?: [a-z]+)? cho$/;

/** Từ tại vị trí [s,e) của F, kèm chữ gốc tương ứng. */
function wordsAt(F, R) {
  const out = [];
  const re = /\S+/g; let m;
  while ((m = re.exec(F))) out.push({ f: m[0], r: R.slice(m.index, m.index + m[0].length), s: m.index, e: m.index + m[0].length });
  return out;
}
// "mẹ cho", "dì cho" ở cuối câu (đã che số tiền). "đi chợ" / "di cho" (không dấu) không tính.
function tailGiver(F, R) {
  const ws = wordsAt(F, R);
  const tail = ws.map((w) => w.f).join(' ');
  const m = GIVER_RE.exec(tail);
  if (!m) return false;
  const last = ws[ws.length - 1];
  if (!accentOk(last.r, 'cho') || (STRICT && last.r.toLowerCase() !== 'cho')) return false;
  const first = ws[tail.startsWith('duoc ') ? 1 : 0];
  if (first.f === 'di' && first.r.toLowerCase() !== 'dì') return false; // "đi chợ", "di cho"
  if (STRICT && PERSON_RAW[first.f] && !PERSON_RAW[first.f].includes(first.r.toLowerCase())) return false;
  return true;
}
// Dạng có dấu chấp nhận cho từ chỉ người (so khi câu có dấu)
const PERSON_RAW = {
  bo: ['bố'], me: ['mẹ', 'mệ'], ba: ['ba', 'bà'], ma: ['má'], ong: ['ông'], chong: ['chồng'], vo: ['vợ'], anh: ['anh'], chi: ['chị'],
  co: ['cô'], chu: ['chú'], bac: ['bác'], di: ['dì'], cau: ['cậu'], mo: ['mợ'], thim: ['thím'], sep: ['sếp'], em: ['em'], con: ['con'],
  thang: ['thằng'], cai: ['cái'], chau: ['cháu'], ban: ['bạn'], cong: ['công'], nha: ['nhà'], dua: ['đứa'], be: ['bé'], cu: ['cu'],
};

/**
 * NT-02: "<người> gửi/chuyển/ck/cho/biếu (về) (cho) <tiền>" là tiền người khác đưa mình → thu.
 * Trả { fromWho, rel } hoặc null. TF: chữ bỏ dấu đã che số tiền, ngày, giờ. amtS: vị trí số tiền.
 */
const GIVE_VERB_RE = /(^|\s)(chuyen khoan|chuyen tien|chuyen|ck|gui|cho|bieu|dua|li xi|mung tuoi)(?=\s|$)/g;
const GIVE_VERB_RAW = { chuyen: ['chuyển'], 'chuyen khoan': ['chuyển khoản'], 'chuyen tien': ['chuyển tiền'], ck: ['ck'], gui: ['gửi'], cho: ['cho'], bieu: ['biếu'], dua: ['đưa'], 'li xi': ['lì xì'], 'mung tuoi': ['mừng tuổi'] };
const SPEND_VERB_RE = /(^|\s)(mua|tra|dong|nop|thanh toan|tt|chi|tien (?:nha|dien|nuoc|hoc|mang|internet|wifi|gas|xang|phi|thue|gui xe|bao hiem))(?=\s|$)/;
const AFTER_OK_RE = /^(?:ve(?: cho)?|cho(?: (?:minh|to|toi|tui|em|bo|me|ong|ba|con|chau|ca nha|nha minh))?)?$/;
const SUBJECT_HEAD = new Set(['con', 'thang', 'cai', 'bo', 'me', 'ba', 'ma', 'ong', 'anh', 'chi', 'em', 'co', 'chu', 'di', 'cau', 'mo', 'thim', 'bac', 'vo', 'chong', 'sep', 'cong', 'ban', 'chau', 'nha', 'be', 'cu', 'dua']);
function giverSubject(TF, R, amtS, members) {
  GIVE_VERB_RE.lastIndex = 0;
  const m = GIVE_VERB_RE.exec(TF);
  if (!m) return null;
  const vs = m.index + m[1].length, ve = vs + m[2].length;
  const vRaw = R.slice(vs, ve).toLowerCase().replace(/\s+/g, ' ');
  if (STRICT && !(GIVE_VERB_RAW[m[2]] || []).includes(vRaw)) return null;
  if (!STRICT && !accentOkAny(vRaw, GIVE_VERB_RAW[m[2]] || [m[2]])) return null;
  const subjF = TF.slice(0, vs).replace(/\s+/g, ' ').trim().replace(/^duoc /, '');
  if (!subjF) return null;
  const sw = wordsAt(TF.slice(0, vs), R).filter((w) => w.f !== 'duoc');
  const head = sw[0];
  if (!head || new RegExp('^' + SELF + '$').test(head.f)) return null;
  // người đưa: thành viên (tên/biệt danh) hoặc từ chỉ người
  let fromWho = null, rel = null;
  const subjRaw = R.slice(head.s, vs).toLowerCase().trim();
  for (const mem of members || []) {
    if (!mem || mem.archived || mem.isSelf) continue;
    const names = [mem.name, ...(mem.aliases || [])].map((x) => String(x || '').toLowerCase().trim()).filter(Boolean);
    if (names.some((n) => normalize(subjRaw) === normalize(n) || normalize(subjRaw).endsWith(' ' + normalize(n)) || normalize(subjRaw).startsWith(normalize(n) + ' '))) { fromWho = mem.id; rel = mem.relation; break; }
  }
  if (!fromWho) {
    if (!SUBJECT_HEAD.has(head.f)) return null;
    if (head.f === 'di' && head.r.toLowerCase() !== 'dì') return null; // "đi", "di" (không dấu) không phải người
    if (STRICT && PERSON_RAW[head.f] && !PERSON_RAW[head.f].includes(head.r.toLowerCase())) return null;
    if (sw.length > 3) return null;
  }
  // sau động từ: chỉ còn "cho", "về cho", "cho mình/mẹ…" hoặc không còn gì (tới số tiền)
  const end = amtS != null && amtS > ve ? amtS : TF.length;
  const afterF = TF.slice(ve, end).replace(/\s+/g, ' ').trim();
  if (!AFTER_OK_RE.test(afterF)) return null;
  const choAt = TF.indexOf('cho', ve);
  if (afterF.includes('cho') && choAt >= 0 && !accentOk(R.slice(choAt, choAt + 3), 'cho')) return null;
  if (afterF.includes('cho') && choAt >= 0 && STRICT && R.slice(choAt, choAt + 3).toLowerCase() !== 'cho') return null;
  // không có động từ chi tiêu
  if (SPEND_VERB_RE.test(TF.slice(ve))) return null;
  return { fromWho, rel };
}

function typeCues(F, R, insideSpans, insideKind) {
  const all = [];
  for (const [p, w] of THU_CUES) for (const x of findPhrase(F, R, p)) all.push({ ...x, w, t: 'thu' });
  for (const [p, w] of CHI_CUES) for (const x of findPhrase(F, R, p)) all.push({ ...x, w, t: 'chi' });
  // "X chuyển cho mình/em" → thu
  const reSelf = new RegExp('(^|[^a-z0-9])((?:(chuyen khoan|chuyen tien|chuyen|ck|gui|li xi|mung tuoi|tang|bieu)\\s+)?cho\\s+(' + SELF.slice(3, -1) + '|em))(?![a-z])', 'g');
  for (const { m, s, e } of matches(reSelf, F)) {
    const verb = m[3];
    const isEm = m[4] === 'em';
    const hasSubject = F.slice(0, s).trim().length > 0;
    if (isEm && !(verb && hasSubject)) continue;
    all.push({ s, e, w: verb ? 4 : 1.5, t: 'thu' });
  }
  // "bố mẹ cho" / "mẹ cho" ở cuối câu → thu. So dấu trên chữ gốc: "đi chợ" ≠ "dì cho" (NT-01)
  if (tailGiver(F, R)) all.push({ s: 0, e: 0, w: 3, t: 'thu' });
  // cụm dài thắng cụm ngắn chồng lên nó
  all.sort((a, b) => (b.e - b.s) - (a.e - a.s));
  const used = [];
  let thu = 0, chi = 0;
  for (const c of all) {
    if (c.e > c.s && used.some((u) => c.s < u.e && u.s < c.e)) continue;
    // tín hiệu ngược loại nằm gọn trong từ khóa hạng mục: "nhân" trong "bảo hiểm nhân thọ", "thu" trong "thu phí"
    if (c.t !== insideKind && insideSpans.some((k) => c.s >= k.s && c.e <= k.e && c.e > c.s)) continue;
    used.push(c);
    if (c.t === 'thu') thu += c.w; else chi += c.w;
  }
  return { thu, chi };
}

/* ------------------------------------------------------------------ */
/* 6. Hạng mục                                                          */
/* ------------------------------------------------------------------ */

// Từ chung chung, dễ khớp nhầm → điểm thấp.
const COMMON = new Set(['an', 'con', 'do', 'mua', 've', 'be', 'hoc', 'lop', 'cho', 'tien', 'di', 'qua', 'nha', 'quan',
  'nuoc', 'mang', 'son', 'tui', 'ca', 'lai', 'thu', 'ban', 'gui', 'tra', 'nap', 'the', 'phong', 'nhan', 'tang', 'mung', 'gio', 'xe']);

function wordWeight(w) {
  if (COMMON.has(w)) return 1;
  if (w.length <= 2) return 2;
  if (w.length === 3) return 3;
  return 4;
}
function keywordScore(kwFolded) {
  const words = kwFolded.split(/\s+/);
  return words.reduce((a, w) => a + wordWeight(w), 0) + (words.length > 1 ? 1 : 0);
}

function scoreCategories(F, R, categories) {
  const res = [];
  for (const cat of categories) {
    const hits = [];
    for (const kw of cat.keywords || []) {
      const kf = normalize(kw);
      if (!kf) continue;
      const found = findPhrase(F, R, kw.toLowerCase());
      if (found.length) hits.push({ score: keywordScore(kf), spans: found });
    }
    if (!hits.length) continue;
    hits.sort((a, b) => b.score - a.score);
    const score = hits[0].score + 0.25 * hits.slice(1).reduce((a, h) => a + h.score, 0);
    res.push({ cat, score, spans: hits.flatMap((h) => h.spans) });
  }
  return res;
}

/* ------------------------------------------------------------------ */
/* 7. Ghi chú & mục đích                                                */
/* ------------------------------------------------------------------ */

const FILLERS = ['vào lúc', 'vào ngày', 'ngày', 'lúc', 'hết', 'mất', 'khoảng', 'tầm', 'cỡ', 'chừng', 'tổng cộng',
  'tổng', 'là', 'giá', 'với giá', 'số tiền', 'hết tổng cộng', 'tốn', 'được'];
const BEFORE_HOLE = ['vào'];
const TRAIL = ['là', 'hết', 'mất', 'với', 'và', 'khoảng', 'tầm', 'giá', 'tốn', 'lúc', 'ngày', 'vào'];
const ACRONYMS = new Set(['ck', 'bhyt', 'bhxh', 'bhtn', 'atm', 'vnd', 'usd', 'stk', 'tk', 'qr', 'ctv', 'vat', 'nd', 'gd']);

function buildNote(R, F, start, end, holes) {
  const isHole = new Uint8Array(R.length);
  for (const [s, e] of holes) for (let i = s; i < e; i++) isHole[i] = 1;
  let r = '', f = '';
  for (let i = start; i < end; i++) {
    if (isHole[i]) {
      if (i === start || !isHole[i - 1]) { r += '\u0001'; f += '\u0001'; }
    } else { r += R[i]; f += F[i]; }
  }
  // bỏ từ đệm đứng sát chỗ vừa cắt ("hết 350 nghìn", "lúc 9h") hoặc ở cuối câu
  const cut = (s, e) => { r = r.slice(0, s) + ' '.repeat(e - s) + r.slice(e); f = f.slice(0, s) + ' '.repeat(e - s) + f.slice(e); };
  for (let pass = 0; pass < 3; pass++) {
    for (const fl of FILLERS) {
      for (const { s, e } of findPhrase(f, r, fl)) {
        const after = f.slice(e).replace(/^[\s,]*/, '');
        const before = f.slice(0, s).replace(/[\s,]*$/, '');
        if (after.startsWith('\u0001') || (fl !== 'được' && after === '') || (before.endsWith('\u0001') && ['ngày', 'lúc'].includes(fl))) cut(s, e);
      }
    }
    for (const fl of BEFORE_HOLE) {
      for (const { s, e } of findPhrase(f, r, fl)) {
        if (f.slice(e).replace(/^\s*/, '').startsWith('\u0001')) cut(s, e);
      }
    }
    for (const fl of TRAIL) {
      for (const { s, e } of findPhrase(f, r, fl)) {
        if (/^[\s\u0001,.;:]*$/.test(f.slice(e))) cut(s, e);
      }
    }
  }
  let note = r.replace(/\u0001/g, ' ').replace(/\s+/g, ' ');
  note = note.replace(/\s+([,.;:!?])/g, '$1').replace(/([,.;:])(\s*[,.;:])+/g, '$1');
  note = note.replace(/^[\s,.;:!?\-–+]+/, '').replace(/[\s,.;:\-–+]+$/, '').trim();
  if (note && !/[a-zà-ỹđ]/.test(note)) note = note.toLowerCase(); // nội dung VIẾT HOA toàn bộ (tin ngân hàng)
  note = note.split(' ').map((w) => (ACRONYMS.has(w.toLowerCase()) || /^t\d{1,2}$/i.test(w) ? w.toUpperCase() : w)).join(' ');
  if (note) note = note[0].toUpperCase() + note.slice(1);
  if (/^[\d\s.,:;+\-–]*$/.test(note)) note = ''; // chỉ còn con số (số dài bị coi là số tài khoản…) → không phải ghi chú
  return note;
}

function extractPurpose(note) {
  if (!note) return null;
  const F = foldKeep(note);
  const re = /(^|[^a-z0-9])((cho|de)\s+(\S[\s\S]*))$/;
  let from = 0;
  while (from < F.length) {
    const sub = F.slice(from);
    const m = re.exec(sub);
    if (!m) return null;
    const s = from + m.index + m[1].length;
    const word = note.slice(s, s + m[3].length);
    const next = (m[4].split(/\s+/)[0] || '');
    if (accentOkAny(word, ['cho', 'để']) && !new RegExp('^' + SELF + '$').test(next)) {
      let p = note.slice(s);
      const pf = foldKeep(p);
      const stop = pf.search(/[,;]|\s(?:tien|voi|luc|ngay)(?![a-z])/);
      if (stop > 0) p = p.slice(0, stop);
      p = p.trim();
      return p.split(/\s+/).length >= 2 ? p : null;
    }
    from = s + m[3].length;
  }
  return null;
}


/* ------------------------------------------------------------------ */
/* 8. Bản 2: lặp lại, thẻ, chi cho ai, nơi chi, ví, chia tiền, mục tiêu  */
/* ------------------------------------------------------------------ */

const REPEAT_PHRASES = [
  ['tháng nào cũng', 'month'], ['hằng tháng', 'month'], ['hàng tháng', 'month'], ['mỗi tháng', 'month'], ['định kỳ', 'month'],
  ['hằng quý', 'quarter'], ['hàng quý', 'quarter'], ['mỗi quý', 'quarter'],
  ['năm nào cũng', 'year'], ['hằng năm', 'year'], ['hàng năm', 'year'], ['mỗi năm', 'year'],
  ['tuần nào cũng', 'week'], ['hằng tuần', 'week'], ['hàng tuần', 'week'], ['mỗi tuần', 'week'],
];

// Chạy TRƯỚC khi bóc ngày: "ngày 10 hằng tháng" là ngày lặp lại, không phải ngày giao dịch.
function extractRepeat(ctx) {
  const { R } = ctx;
  for (const [phrase, freq] of REPEAT_PHRASES) {
    const hit = findPhrase(cur(ctx), R, phrase)[0];
    if (!hit) continue;
    blank(ctx, hit.s, hit.e);
    const out = { freq };
    const F = cur(ctx);
    const winS = Math.max(0, hit.s - 24), winE = Math.min(F.length, hit.e + 24);
    if (freq === 'week') {
      const re = /(^|[^a-z0-9])((?:vao\s+)?(?:thu\s*(2|3|4|5|6|7|hai|ba|tu|nam|sau|bay)|chu\s*nhat))(?![a-z0-9])/g;
      for (const { m, s, e } of matches(re, F)) {
        if (s < winS || e > winE) continue;
        out.day = m[3] ? WEEKDAY_IDX[m[3]] % 7 : 0;
        blank(ctx, s, e); break;
      }
    } else {
      const re = /(^|[^a-z0-9])((?:vao\s+)?(?:ngay|mung|mong)\s+(\d{1,2}))(?![\d.,/:\-])/g;
      let best = null;
      for (const { m, s, e } of matches(re, F)) {
        if (s < winS || e > winE) continue;
        const d = +m[3]; if (d < 1 || d > 31) continue;
        const dist = s >= hit.e ? s - hit.e : hit.s - e;
        if (!best || dist < best.dist) best = { s, e, d, dist };
      }
      if (best) { out.day = best.d; blank(ctx, best.s, best.e); }
    }
    return out;
  }
  return null;
}

function extractTags(ctx) {
  const tags = [];
  const re = /#([\p{L}\p{N}_-]+)/gu;
  let m;
  while ((m = re.exec(ctx.R))) {
    const t = normalize(m[1]).replace(/\s+/g, '-');
    if (t && !tags.includes(t)) tags.push(t);
    blank(ctx, m.index, m.index + m[0].length);
  }
  return tags;
}

// "phần mình 200k" / "mình trả 200k phần mình": số tiền của riêng mình khi chia tiền
function extractMine(ctx) {
  const re = /(^|[^a-z0-9])((?:minh tra|phan (?:cua )?minh(?: la)?)\s+(\d[\d.,]*\s*(?:k|nghin|ngan|tr|trieu)?)(?:\s+phan (?:cua )?minh)?)(?![a-z0-9])/g;
  for (const { m, s, e } of matches(re, cur(ctx))) {
    const v = parseAmount(m[3]);
    if (!v) continue;
    blank(ctx, s, e);
    return v;
  }
  return null;
}

/** Dấu hiệu theo cụm cố định → { value, span } (có kiểm tra dấu). */
function firstHit(F, R, list) {
  let best = null;
  for (const [phrase, value] of list) {
    for (const h of findPhrase(F, R, phrase)) if (!best || h.s < best.s || (h.s === best.s && h.e > best.e)) best = { ...h, value };
  }
  return best;
}
const NECESSITY_CUES = [['lỡ tay', 'boc-dong'], ['bốc đồng', 'boc-dong'], ['mua ngẫu hứng', 'boc-dong'], ['ngẫu hứng', 'boc-dong'], ['tiện tay', 'boc-dong']];
const PLANNED_CUES = [['theo kế hoạch', true], ['đã lên kế hoạch', true], ['đã định', true], ['dự định', true], ['tự nhiên', false]];
const MOOD_CUES = [['tự thưởng', 'tu-thuong'], ['thưởng cho bản thân', 'tu-thuong'], ['đang sale', 'khuyen-mai'], ['săn sale', 'khuyen-mai'], ['flash sale', 'khuyen-mai'],
  ['sale', 'khuyen-mai'], ['giảm giá', 'khuyen-mai'], ['khuyến mãi', 'khuyen-mai'], ['khuyến mại', 'khuyen-mai'], ['buồn quá', 'buon'], ['buồn', 'buon'],
  ['chán quá', 'buon'], ['stress', 'met'], ['căng thẳng', 'met'], ['mệt quá', 'met'], ['mệt', 'met'], ['vui quá', 'vui']];
const ACCOUNT_CUES = [ // [cụm, loại ví, có bỏ khỏi ghi chú không]
  ['bằng tiền mặt', 'tien-mat', true], ['trả tiền mặt', 'tien-mat', false], ['tiền mặt', 'tien-mat', true],
  ['quẹt thẻ', 'the-tin-dung', true], ['bằng thẻ tín dụng', 'the-tin-dung', true], ['bằng thẻ', 'the-tin-dung', true], ['cà thẻ', 'the-tin-dung', true],
  ['chuyển khoản', 'ngan-hang', false], ['ck', 'ngan-hang', false], ['qua ngân hàng', 'ngan-hang', true], ['bằng tài khoản', 'ngan-hang', true],
  ['qua momo', 'vi-dien-tu', true], ['bằng momo', 'vi-dien-tu', true], ['momo', 'vi-dien-tu', false], ['zalopay', 'vi-dien-tu', false],
  ['shopeepay', 'vi-dien-tu', false], ['vnpay', 'vi-dien-tu', false], ['ví điện tử', 'vi-dien-tu', true],
];

const GIVE_BEFORE = /(?:^|[^a-z0-9])(cho|bieu|tang|bieu cho|mua cho|cua|dua)\s+$/;
const OUTSIDERS = ['bạn', 'bạn bè', 'đồng nghiệp', 'sếp', 'hàng xóm', 'người ta', 'khách'];

/** Các cụm chỉ người (tên, biệt danh, quan hệ) → id thành viên. */
function whoCands(members) {
  const mem = (members || []).filter((m) => m && !m.archived);
  const cands = [];
  for (const m of mem) {
    const names = new Set([m.name, ...(m.aliases || [])].map((x) => String(x || '').toLowerCase().trim()).filter(Boolean));
    for (const n of names) cands.push({ phrase: n, who: m.isSelf ? 'me' : m.id });
  }
  for (const rel of RELATIONS) {
    if (rel.id === 'khac') continue;
    const same = rel.id === 'ban-than' ? [{ id: 'me', isSelf: true }] : mem.filter((m) => m.relation === rel.id);
    let who = same.length === 1 ? (same[0].isSelf ? 'me' : same[0].id) : null;
    if (rel.id === 'con' && same.length !== 1) who = 'child?';
    for (const w of rel.words) cands.push({ phrase: w, who, rel: rel.id });
  }
  return cands.sort((a, b) => b.phrase.length - a.phrase.length);
}
// Người NHẬN khoản thu (INCOME_SCHEDULE_SPEC 2.7): "lương (của) anh Tuấn", "thưởng của vợ", "chồng nhận thưởng", "vợ được thưởng".
const INCOME_BEFORE = /(?:^|\s)(?:luong|tien luong|thuong|thuong tet|phu cap|luong huu|luong thang \d{1,2})(?: cua)?\s+$/;
const INCOME_AFTER = /^\s+(?:nhan|duoc nhan|duoc thuong|duoc tra luong|linh|ve luong)(?![a-z])/;
function incomeRecipient(F, R, members) {
  for (const c of whoCands(members)) {
    if (!c.who) continue;
    for (const h of findPhrase(F, R, c.phrase)) {
      if (INCOME_BEFORE.test(F.slice(0, h.s)) || INCOME_AFTER.test(F.slice(h.e))) return { forWho: c.who, phrase: R.slice(h.s, h.e) };
    }
  }
  return null;
}

// Chi cho ai: "cho bé Na", "biếu mẹ", "cả nhà", "cho mình". Trả { forWho, phrase, mask: [s,e][] }.
function extractForWho(F, R, members) {
  const mem = (members || []).filter((m) => m && !m.archived);
  const kids = mem.filter((m) => m.relation === 'con');
  const cands = []; // { phrase, who, needGive, keep (không che khi chấm hạng mục) }
  for (const m of mem) {
    const names = new Set([m.name, ...(m.aliases || [])].map((x) => String(x || '').toLowerCase().trim()).filter(Boolean));
    for (const n of names) cands.push({ phrase: n, who: m.isSelf ? 'me' : m.id, needGive: n.split(/\s+/).length < 2 });
  }
  for (const rel of RELATIONS) {
    if (rel.id === 'khac') continue;
    const same = rel.id === 'ban-than' ? [{ id: 'me' }] : mem.filter((m) => m.relation === rel.id);
    for (const w of rel.words) {
      let who = same.length === 1 ? (same[0].isSelf ? 'me' : same[0].id) : null;
      if (rel.id === 'ban-than') who = 'me';
      if (rel.id === 'con' && same.length !== 1) who = 'child?';
      cands.push({ phrase: w, who, needGive: true, keep: rel.id === 'con' && /^con/.test(w), rel: rel.id });
    }
  }
  cands.push({ phrase: 'cả nhà', who: 'ca-nha', needGive: false }, { phrase: 'cả gia đình', who: 'ca-nha', needGive: false });
  // NT-28: "cho 2 đứa", "cho các con" → nhiều con thì hỏi (child?)
  const kidsWho = kids.length === 1 ? kids[0].id : 'child?';
  ['2 đứa', 'hai đứa', 'mấy đứa', 'các con', 'hai con', '2 con', 'bọn trẻ', 'lũ trẻ', 'tụi nhỏ', 'hai bé', '2 bé', 'các bé'].forEach((w) => cands.push({ phrase: w, who: kidsWho, needGive: true, rel: 'con' }));
  OUTSIDERS.forEach((w) => cands.push({ phrase: w, who: 'khac', needGive: true }));
  cands.sort((a, b) => b.phrase.length - a.phrase.length);
  const taken = [];
  for (const c of cands) {
    for (const h of findPhrase(F, R, c.phrase)) {
      if (taken.some((t) => h.s < t.e && t.s < h.e)) continue;
      const before = F.slice(0, h.s);
      const give = GIVE_BEFORE.exec(before);
      if (give && give[1].includes('cho')) {
        // "cho" phải đúng dấu (không phải "chợ")
        const cs = before.lastIndexOf('cho');
        if (!accentOk(R.slice(cs, cs + 3), 'cho')) continue;
      }
      if (c.needGive && !give) continue;
      // "mẹ cho 2 triệu": người đứng trước "cho" ở đầu câu là người cho mình → không phải chi cho ai
      if (!give && /^\s*cho(?![a-z])/.test(F.slice(h.e)) && !before.replace(/(^|\s)duoc\s*$/, '').trim()) continue;
      // "bé" một mình sau "cho" mà có tên theo sau thì để cụm dài hơn (bé Na) thắng — đã sắp theo độ dài
      return { forWho: c.who, phrase: R.slice(h.s, h.e), mask: c.keep ? [] : [[h.s, h.e]], rel: c.rel || null };
    }
  }
  return { forWho: null, phrase: null, mask: [] };
}

const PLACE_SKIP = new Set(['momo', 'zalopay']);
const PLACE_PREP = /(^|[^a-z0-9])(o|tai|ben|tren)\s+$/;
// Nơi chi: tên quen (KNOWN_PLACES + nơi đã dùng) hoặc "ở/tại X" (X viết hoa).
function extractPlace(F, R, extraPlaces) {
  const names = [...new Set([...(extraPlaces || []).map((p) => (typeof p === 'string' ? p : p?.name)).filter(Boolean), ...KNOWN_PLACES])]
    .filter((n) => !PLACE_SKIP.has(normalize(n)))
    .sort((a, b) => b.length - a.length);
  for (const name of names) {
    const short = normalize(name).replace(/[^a-z0-9 ]/g, '').length <= 2;
    for (const h of findPhrase(F, R, name.toLowerCase())) {
      const raw = R.slice(h.s, h.e);
      if (short && raw !== name) continue; // "Be" phải viết hoa đúng, tránh nhầm "bé"
      const pre = PLACE_PREP.exec(F.slice(0, h.s));
      const ps = pre ? h.s - pre[0].length + pre[1].length : h.s;
      return { place: name, mask: pre ? [[ps, h.s]] : [] };
    }
  }
  // "ở Quán Bà Ba", "tại Nhà sách Fahasa"
  const re = /(^|[^a-z0-9])(o|tai)\s+(?=[a-z])/g;
  for (const { m, s } of matches(re, F)) {
    const word = R.slice(s, s + m[2].length).toLowerCase();
    if (!accentOkAny(word, ['ở', 'tại'])) continue;
    const st = s + m[0].length - m[1].length;
    const rest = R.slice(st);
    const mm = /^((?:[A-ZÀ-ỸĐ][^\s,.;:!?0-9]*)(?:\s+[A-ZÀ-ỸĐ][^\s,.;:!?0-9]*){0,3})/u.exec(rest);
    if (!mm) continue;
    return { place: mm[1].trim(), mask: [[s, st + mm[1].length]] };
  }
  return { place: null, mask: [] };
}

const NUM_WORD = { hai: 2, ba: 3, bon: 4, nam: 5, sau: 6, bay: 7, tam: 8 };
function extractSplit(F, R, mine) {
  const mask = [];
  let people = null, onBehalf = false;
  const names = [];
  const takeNames = (fromIdx) => {
    const seg = R.slice(fromIdx).split(/[,;.\d]|\s(?:tiền|hết|mất|lúc|ngày|hôm|ở|tại|trên|bằng)\s/i)[0];
    seg.split(/\s+(?:và|với)\s+|,/).map((x) => x.trim()).filter(Boolean).slice(0, 6).forEach((n) => {
      const w = n.split(/\s+/).slice(0, 3).join(' ');
      if (w && !/^(nhau|mọi người|cả nhóm|team)$/i.test(w)) names.push(w);
    });
    return fromIdx + seg.length;
  };
  const div = /(^|[^a-z0-9])(chia\s+(doi|\d+|hai|ba|bon|nam|sau|bay|tam|deu)(?:\s+nguoi)?)(?![a-z0-9])/.exec(F);
  if (div) {
    const k = div[3];
    people = k === 'doi' ? 2 : /^\d/.test(k) ? +k : NUM_WORD[k] || null;
  }
  const withRe = /(^|[^a-z0-9])((?:chia(?:\s+(?:doi|deu|\d+|hai|ba|bon))?\s+)?voi\s+)/g;
  if (div || /(^|[^a-z0-9])(chia|gop)(?![a-z])/.test(F)) {
    for (const { m, s, e } of matches(withRe, F)) {
      if (!/chia|gop/.test(F.slice(Math.max(0, s - 20), e))) continue;
      const end = takeNames(e);
      mask.push([e, end]);
      break;
    }
    if (!people && names.length) people = names.length + 1;
  }
  const hoRe = /(^|[^a-z0-9])((?:tra|mua|thanh toan|ung)\s+ho)\s+/g;
  for (const { m, s, e } of matches(hoRe, F)) {
    const raw = R.slice(s, e).toLowerCase();
    if (!/hộ|ho/.test(raw)) continue;
    onBehalf = true;
    const after = s + m[0].length - m[1].length;
    const end = takeNames(after);
    mask.push([after, end]);
    break;
  }
  if (!people && !onBehalf && mine == null) return null;
  return { split: { people: onBehalf ? (people || 2) : people, names, mine: onBehalf ? 0 : mine, onBehalf }, mask };
}

const GOAL_GENERIC = new Set(['quy', 'muc', 'tieu', 'cho', 'de', 'danh', 'tiet', 'kiem', 'tien', 'cua', 'nam', 'thang', 'gui']);
function extractGoal(F, goals) {
  for (const g of goals || []) {
    const words = normalize(g.title || '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w && !GOAL_GENERIC.has(w) && !/^\d+$/.test(w));
    if (!words.length) continue;
    const core = words.slice(0, Math.min(2, words.length)).join(' ');
    if (core.length < 3) continue;
    const re = phraseRe(core);
    const m = re.exec(F);
    if (m) {
      const s = m.index + m[1].length;
      // kéo dài vùng che về trước nếu có "quỹ"/"mục tiêu"
      const pre = /(?:quy|muc tieu)\s+$/.exec(F.slice(0, s));
      return { goalId: g.id, mask: [[pre ? s - pre[0].length : s, s + m[2].length]] };
    }
  }
  return { goalId: null, mask: [] };
}

/* ------------------------------------------------------------------ */
/* Đợt sửa 2.1: để dành, chia đều, phụng dưỡng                         */
/* ------------------------------------------------------------------ */

// H1.2: cụm "để dành" → type 'de-danh'
const SAVE_PHRASES = ['để dành', 'bỏ heo', 'bỏ ống', 'nuôi heo', 'gửi tiết kiệm', 'gửi tk', 'tiết kiệm', 'góp quỹ', 'nạp quỹ',
  'mua vàng tích lũy', 'mua vàng tích luỹ', 'mua chứng chỉ quỹ', 'tích lũy', 'tích luỹ', 'đầu tư', 'mua vàng'];
const SAVE_INTO_RE = /(^|\s)(chuyen|chuyen khoan|ck|gui|bo|nap|gop|dong)\s+(?:\S+\s+){0,3}?vao\s+(quy|so|muc tieu|heo|tai khoan tiet kiem|tk tiet kiem)(?=\s|$)/;
const NOT_SAVE_RE = /(^|\s)(lai|rut|tien lai|lai suat|tat toan)(?=\s|$)/;
function savingHit(F, R) {
  if (NOT_SAVE_RE.test(F)) return false;
  for (const p of SAVE_PHRASES) if (findPhrase(F, R, p).length) return true;
  const m = SAVE_INTO_RE.exec(F);
  if (m) {
    const qs = m.index + m[0].length - m[3].length;
    const raw = R.slice(qs, qs + m[3].length).toLowerCase();
    if (!STRICT || ['quỹ', 'sổ', 'mục tiêu', 'heo', 'tài khoản tiết kiệm', 'tk tiết kiệm'].includes(raw)) return true;
  }
  return false;
}

// H2: "kỳ/học kỳ" → 6, "năm/cả năm/hằng năm" → 12, "quý" → 3
function spreadHintOf(F, R, repeat) {
  if (repeat?.freq === 'year') return 12;
  if (repeat?.freq === 'quarter') return 3;
  if (findPhrase(F, R, 'học kỳ').length || findPhrase(F, R, 'học kì').length || findPhrase(F, R, 'nửa năm').length) return 6;
  for (const h of findPhrase(F, R, 'kỳ').concat(findPhrase(F, R, 'kì'))) {
    const raw = R.slice(h.s, h.e).toLowerCase();
    if (raw === 'kỳ' || raw === 'kì') {
      if (/(dinh|ky)\s*$/.test(F.slice(0, h.s))) continue;
      return 6;
    }
  }
  for (const p of ['cả năm', 'hằng năm', 'hàng năm', 'mỗi năm', 'năm nay', '1 năm', 'một năm']) if (findPhrase(F, R, p).length) return 12;
  for (const h of findPhrase(F, R, 'năm')) {
    if (R.slice(h.s, h.e).toLowerCase() !== 'năm') continue;
    const after = F.slice(h.e).trimStart();
    if (/^(trieu|tram|muoi|chuc|nghin|ngan|tuoi|nguoi|cai|lan|thang|\d)/.test(after)) continue; // "năm trăm", "năm người"
    const before = F.slice(0, h.s).trimEnd();
    if (/(thu|thang|muoi|tram|trieu|ngay)$/.test(before)) continue; // "thứ năm", "mười năm…"
    if (/(^|\s)(ba|ong|chu|bac|co|di|anh|chi|thang|chau|cau|mo|thim|cu)$/.test(before)) continue; // "bà Năm", "ông Năm": tên người, không phải chu kỳ năm
    return 12;
  }
  for (const p of ['hằng quý', 'hàng quý', 'mỗi quý', 'quý']) {
    for (const h of findPhrase(F, R, p)) {
      if (p === 'quý' && R.slice(h.s, h.e).toLowerCase() !== 'quý') continue; // không nhầm "quỹ"
      return 3;
    }
  }
  return null;
}

// NT-28: chi cho bố mẹ/ông bà theo kiểu biếu, gửi, cho → Phụng dưỡng
const PARENT_GIVE_RE = /(^|\s)(bieu|gui|dua|phung duong|cho)(?=\s|$)/;
const NOT_PARENT_GIVE_RE = /(^|\s)(qua|mung|sinh nhat|li xi|mua|thuoc|kham|vien phi)(?=\s|$)/;

/* ------------------------------------------------------------------ */
/* Thu nhập V2 (INCOME_V2_CB_SPEC §3.3): loại thu, mã cổ phiếu, đáo hạn */
/* ------------------------------------------------------------------ */

const anyPhrase = (F, R, list) => list.some((p) => findPhrase(F, R, p).length > 0);
// "quý" (không nhầm "quỹ" khi câu có dấu)
const hasQuarter = (F, R) => findPhrase(F, R, 'quý').some((h) => !STRICT || R.slice(h.s, h.e).toLowerCase() === 'quý');
const INVEST_SELL = ['bán cổ phiếu', 'bán chứng khoán', 'bán cp', 'bán coin', 'bán bitcoin', 'bán vàng', 'bán chứng chỉ quỹ',
  'chốt lời', 'chốt lãi', 'lãi chứng khoán', 'lời chứng khoán', 'lãi cổ phiếu', 'lời cổ phiếu', 'lãi coin', 'lời coin', 'cắt lỗ', 'chốt lỗ'];
const INVEST_WORDS = ['cổ phiếu', 'chứng khoán', 'cp', 'coin', 'bitcoin', 'crypto', 'chứng chỉ quỹ'];
const MATURITY = ['đáo hạn', 'tất toán', 'rút sổ', 'tất toán sổ'];

/**
 * Loại khoản thu từ chữ (đã che số tiền/ngày). Trả { kind, ticker?, needsSplit?, loss?, maturity? } hoặc null.
 * Không đổi cách chấm thu/chi; hàm chính dùng kết quả để chỉnh loại cho vài trường hợp đặc biệt.
 */
function incomeKindHintOf(F, R) {
  const P = (list) => anyPhrase(F, R, Array.isArray(list) ? list : [list]);
  const isSell = P(INVEST_SELL) || (P(INVEST_WORDS) && P(['bán', 'chốt']));
  // lỗ đầu tư: không phải chi tiêu
  if ((isSell || P(INVEST_WORDS)) && P(['lỗ', 'cắt lỗ', 'chốt lỗ', 'bị lỗ'])) return { kind: 'lai-dau-tu', loss: true };
  // sổ tiết kiệm đáo hạn/tất toán: gốc là tiền chuyển về ví, chỉ phần lãi là thu
  if (P(MATURITY)) return { kind: 'lai-tiet-kiem', maturity: true };
  if (isSell) return { kind: 'lai-dau-tu', needsSplit: !P(['lãi', 'lời', 'chốt lời', 'chốt lãi', 'tiền lãi', 'tiền lời']) };
  const ct = findPhrase(F, R, 'cổ tức');
  if (ct.length) {
    // mã 2–4 chữ in hoa ngay sau: "cổ tức FPT", "cổ tức của VNM"
    const m = /^\s+(?:(?:của|cua|từ|tu|mã|ma)\s+)?([A-Z][A-Z0-9]{1,3})(?![A-Za-z0-9À-ỹ])/.exec(R.slice(ct[0].e));
    return { kind: 'co-tuc', ticker: m ? m[1] : null };
  }
  if (P(['lãi tiết kiệm', 'lãi sổ', 'lãi sổ tiết kiệm', 'tiền lãi ngân hàng', 'lãi ngân hàng', 'lãi gửi', 'lãi tiền gửi', 'lãi gửi tiết kiệm'])) return { kind: 'lai-tiet-kiem' };
  if (P(['lãi trái phiếu', 'coupon trái phiếu', 'trái phiếu'])) return { kind: 'trai-phieu' };
  if (P(['tháng 13', 'lương 13', 'lương tháng mười ba', 'tháng mười ba'])) return { kind: 'luong-13' };
  if (P(['thưởng tết', 'tiền thưởng tết'])) return { kind: 'thuong-tet' };
  const bonus = P(['thưởng', 'tiền thưởng']);
  if (P(['hoa hồng', 'thưởng doanh số', 'thưởng doanh thu', 'tiền hoa hồng'])) return { kind: 'hoa-hong' };
  if (bonus && P(['dự án', 'nghiệm thu'])) return { kind: 'thuong-du-an' };
  if (bonus && P(['nửa năm', '6 tháng', 'sáu tháng', 'giữa năm'])) return { kind: 'thuong-nua-nam' };
  if (bonus && hasQuarter(F, R)) return { kind: 'thuong-quy' };
  if (P(['kpi', 'thưởng hiệu suất', 'thưởng năm', 'thưởng cuối năm', 'hiệu suất'])) return { kind: 'thuong-kpi' };
  if (P(['lợi nhuận', 'tiền lời', 'lãi bán hàng', 'lời bán hàng', 'lãi kinh doanh', 'lợi nhuận kinh doanh'])) return { kind: 'kinh-doanh' };
  if (bonus) return { kind: 'thuong' };
  return null;
}
// Hạng mục hợp với từng loại thu (khi hạng mục đang chọn không cùng nhóm)
const HINT_CATEGORY = {
  'lai-dau-tu': 'dau-tu-thu', 'co-tuc': 'dau-tu-thu', 'lai-tiet-kiem': 'dau-tu-thu', 'trai-phieu': 'dau-tu-thu',
  'hoa-hong': 'thu-them', 'kinh-doanh': 'thu-them',
  'luong-13': 'luong', 'thuong-tet': 'luong', 'thuong-quy': 'luong', 'thuong-nua-nam': 'luong', 'thuong-kpi': 'luong', 'thuong-du-an': 'luong', thuong: 'luong',
};

/* ------------------------------------------------------------------ */
/* Hàm chính                                                            */
/* ------------------------------------------------------------------ */

/**
 * Hiểu một câu ghi chép. VD "ngày 26.11, 9:19 nộp tiền BHYT 700k"
 * → { type:'chi', amount:700000, date:'2026-11-26', time:'09:19', categoryId:'bao-hiem', note:'Nộp tiền BHYT', ... }
 */
export function parseEntry(text, opts = {}) {
  const { now = new Date(), categories, members = [], places = [], tags: knownTags = [], goals = [] } = opts || {};
  // hạng mục người dùng đã ẩn: không đoán vào đó
  const cats = (Array.isArray(categories) && categories.length ? categories : DEFAULT_CATEGORIES).filter((c) => c && !c.hidden);
  const catOK = (id) => cats.some((c) => c.id === id);
  const ctx = makeCtx(text);
  const { R, F } = ctx;
  STRICT = hasAccents(R);

  // Bản 2 (trước ngày/tiền): lặp lại "ngày 10 hằng tháng", #thẻ, "phần mình 200k"
  const repeat = extractRepeat(ctx);
  const tags = extractTags(ctx);
  const mine = extractMine(ctx);

  // Ngày, giờ
  const d = extractDate(ctx, now);
  const time = extractTime(ctx, d ? d.period : null);
  const date = ymd(d ? d.date : now);

  // Số tiền (sau khi đã che vùng ngày/giờ/số tài khoản…)
  const holesBeforeProtect = ctx.holes.length;
  protect(ctx);
  ctx.holes.length = holesBeforeProtect;
  const amt = extractAmount(ctx);
  const amount = amt && !amt.foreign ? amt.value : null;

  // Nội dung chuyển khoản trong tin ngân hàng: "ND: NOP TIEN BHYT CHO CON"
  let regionS = 0, regionE = R.length;
  const nd = /(^|[^a-z0-9])(nd|noi dung(?: ck| gd)?|ndck|dien giai)\s*[:\-]\s*/.exec(F);
  if (nd) {
    regionS = nd.index + nd[0].length;
    const rest = F.slice(regionS);
    const stop = rest.search(/\s(?:sd|so du|ref|ma gd)(?![a-z])|[\r\n]/);
    if (stop >= 0) regionE = regionS + stop;
  }

  STRICT = hasAccents(R.slice(regionS, regionE)); // tin ngân hàng: nội dung ND thường không dấu

  // Chữ dùng để đoán loại/hạng mục: che ngày, giờ, số tiền, ngoài vùng ND
  const holes = ctx.holes.slice();
  if (amt && !amt.foreign) holes.push([amt.s, amt.e]);
  const blankOf = (spans) => { const T = F.split(''); for (const [s, e] of spans) for (let i = s; i < e; i++) T[i] = ' '; return T.join(''); };

  // Bản 2 (sau tiền): mức cần thiết, dự định, cảm xúc, ví, chi cho ai, nơi chi, chia tiền, mục tiêu
  let Fh = blankOf(holes);
  const nec = firstHit(Fh, R, NECESSITY_CUES);
  if (nec) holes.push([nec.s, nec.e]);
  const plan = nec ? null : firstHit(Fh, R, PLANNED_CUES);
  if (plan && plan.value === true) holes.push([plan.s, plan.e]);
  const mood = firstHit(Fh, R, MOOD_CUES);
  const acc = firstHit(Fh, R, ACCOUNT_CUES);
  if (acc && ACCOUNT_CUES.find((c) => c[1] === acc.value && findPhrase(F.slice(acc.s, acc.e), R.slice(acc.s, acc.e), c[0]).length)?.[2]) holes.push([acc.s, acc.e]);
  Fh = blankOf(holes);
  const who = extractForWho(Fh, R, members);
  const plc = extractPlace(Fh, R, places);
  const spl = extractSplit(Fh, R, mine);
  const gl = extractGoal(Fh, goals);
  for (const t of knownTags || []) {
    const name = typeof t === 'string' ? t : t?.name;
    if (!name || name.length < 4 || tags.includes(name)) continue;
    if (phraseRe(normalize(name).replace(/-/g, ' ')).test(Fh)) tags.push(name);
  }
  const masks = [...who.mask, ...plc.mask, ...(spl ? spl.mask : []), ...gl.mask];

  const T = F.split('');
  for (let i = 0; i < T.length; i++) if (i < regionS || i >= regionE) T[i] = ' ';
  for (const [s, e] of holes) for (let i = s; i < e; i++) T[i] = ' ';
  const TF = T.join('');            // cho tín hiệu chi/thu
  for (const [s, e] of masks) for (let i = s; i < e; i++) T[i] = ' ';
  const TC = T.join('');            // cho chấm hạng mục: che thêm người/nơi chi (giữ từ "con")

  // Hạng mục sơ bộ → tín hiệu chi/thu → hạng mục cuối
  let scored = scoreCategories(TC, R, cats);
  const prelim = scored.slice().sort((a, b) => b.score - a.score)[0];
  const cues = typeCues(TF, R, prelim ? prelim.spans : [], prelim ? prelim.cat.kind : null);
  let hint = cues.thu > cues.chi ? 'thu' : cues.chi > cues.thu ? 'chi' : null;
  const strength = Math.max(cues.thu, cues.chi);

  const pick = (kind) => {
    let best = null;
    for (const x of scored) {
      if (kind && x.cat.kind !== kind) continue;
      const sc = x.score + (hint && x.cat.kind === hint ? 1.5 : 0);
      if (!best || sc > best.sc) best = { ...x, sc };
    }
    return best;
  };

  let type = amt && amt.sign ? (amt.sign === '+' ? 'thu' : 'chi') : null;
  let typeStrength = type ? 100 : strength;
  let fromWho = null, giver = null;
  // NT-02: người khác gửi/chuyển cho mình → thu
  if (!type) {
    giver = giverSubject(TF, R, amt && !amt.foreign ? amt.s : null, members);
    if (giver) { type = 'thu'; hint = 'thu'; typeStrength = 4; fromWho = giver.fromWho; }
  }
  let best = pick(type);
  if (!type) {
    if (hint && best && best.cat.kind !== hint && strength <= 1) type = best.cat.kind; // tín hiệu yếu → theo hạng mục
    else if (hint) type = hint;
    else if (best) type = best.cat.kind;
  }
  if (type && best && best.cat.kind !== type) best = pick(type);
  let categoryId = best ? best.cat.id : null;
  if (giver) categoryId = giver.rel === 'vo-chong' || !catOK('duoc-cho') ? 'khac-thu' : 'duoc-cho';
  // H1.2/NT-04: để dành (trừ "lãi tiết kiệm", "rút tiết kiệm"; trừ khi có dấu ±)
  const saveText = TF;
  const withdraw = /(^|\s)(rut|tat toan)(?=\s|$)/.test(TF) && (categoryId === 'tiet-kiem' || savingHit(TF.replace(/(^|\s)(rut|tat toan)(?=\s|$)/g, ' '), R));
  if (withdraw) { type = null; categoryId = null; typeStrength = 0; } // rút tiết kiệm: hỏi lại, không tính là thu nhập hay chi
  else if (!(amt && amt.sign) && !giver && (savingHit(saveText, R) || (gl.goalId && SAVE_INTO_RE.test(saveText)) || (type !== 'thu' && categoryId === 'tiet-kiem'))) {
    type = 'de-danh'; categoryId = 'tiet-kiem'; typeStrength = Math.max(typeStrength, 4);
  } else if (type === 'chi' && categoryId === 'tiet-kiem') type = 'de-danh';
  // NT-03: có số tiền, không tín hiệu thu, không dấu "+" → mặc định chi (trừ mượn/vay/chuyển trống — vẫn hỏi)
  let typeGuessed = false;
  const AMBIG_RE = /(^|\s)(muon|vay|chuyen|chuyen tien|rut|tat toan)(?=\s|$)/;
  if (!type && amount !== null && !(amt && amt.sign === '+') && !AMBIG_RE.test(TF)) {
    type = 'chi'; typeGuessed = true;
    best = pick('chi'); categoryId = best ? best.cat.id : null;
  }
  // NT-28: biếu/gửi/cho bố mẹ, ông bà → Phụng dưỡng
  const whoMem = who.forWho ? (members || []).find((x) => x && x.id === who.forWho) : null;
  const toParent = (whoMem && ['bo-me', 'ong-ba'].includes(whoMem.relation)) || (!whoMem && ['bo-me', 'ong-ba'].includes(who.rel));
  if (type === 'chi' && toParent && PARENT_GIVE_RE.test(TF) && !NOT_PARENT_GIVE_RE.test(TF) && catOK('phung-duong') && (!categoryId || ['hieu-hi', 'khac-chi', 'phung-duong', 'tu-thien'].includes(categoryId))) {
    categoryId = 'phung-duong';
  }

  // Thu nhập V2 (§3.3): loại thu, mã cổ phiếu, lỗ đầu tư, đáo hạn sổ
  let incomeKindHint = null, ticker = null, needsSplit = false, loss = false, principal;
  const ih = (amt && amt.sign === '-') || (mood && mood.value === 'tu-thuong') ? null : incomeKindHintOf(TF, R);
  if (ih && ih.loss) {
    // "bán cổ phiếu lỗ 2 triệu": không phải thu, không phải chi
    type = null; categoryId = null; loss = true; incomeKindHint = 'lai-dau-tu'; typeGuessed = false;
  } else if (ih && ih.maturity) {
    // "sổ tiết kiệm đáo hạn 512 triệu": gốc là tiền chuyển về ví; phần lãi tách ở thẻ xác nhận
    type = 'chuyen'; categoryId = null; incomeKindHint = 'lai-tiet-kiem'; principal = null; typeGuessed = false;
  } else if (ih) {
    const strongInvest = ['lai-dau-tu', 'co-tuc', 'lai-tiet-kiem', 'trai-phieu'].includes(ih.kind);
    // chữ đầu tư rõ ràng ("chốt lời coin") mà bị đoán là chi do tín hiệu yếu → thu
    if (strongInvest && type !== 'thu' && !(amt && amt.sign) && !giver && cues.chi < 3) { type = 'thu'; typeGuessed = false; categoryId = null; }
    if (type === 'thu') {
      incomeKindHint = ih.kind;
      ticker = ih.ticker || null;
      needsSplit = !!ih.needsSplit;
      const want = HINT_CATEGORY[ih.kind];
      const isBonus = want === 'luong';
      if (want && catOK(want) && (!categoryId || (!isBonus && categoryId !== want) || (isBonus && !['luong', 'thu-them'].includes(categoryId)))) categoryId = want;
    }
  }

  // Ghi chú, mục đích
  const note = buildNote(R, F, regionS, regionE, holes);
  const purpose = extractPurpose(note);

  const missing = [];
  if (amount === null) missing.push('amount');
  if (!type && !loss) missing.push('type');
  if (!categoryId && type !== 'chuyen' && !loss) missing.push('category');
  const spreadHint = type === 'chi' ? spreadHintOf(TF, R, repeat) : null;

  let confidence = 0.1;
  if (amount !== null) confidence += amt.implied ? 0.3 : 0.4;
  if (type) confidence += amt && amt.sign ? 0.25 : strength >= 2 ? 0.25 : 0.15;
  if (categoryId) confidence += best && best.cat.id === categoryId && best.score >= 3 ? 0.25 : 0.15;
  confidence = Math.round(Math.min(1, confidence) * 100) / 100;

  const necessityHint = nec ? 'boc-dong' : null;
  const recv = type === 'thu' && !giver && !fromWho ? incomeRecipient(TF, R, members) : null;
  const out = {
    type, amount, date, time, categoryId, note, purpose, missing, confidence,
    // --- đợt 2.1
    typeGuessed, typeStrength, fromWho, spreadHint,
    // --- bản 2
    // khoản thu: giữ NGƯỜI NHẬN ("lương anh Tuấn về 20tr", "chồng nhận thưởng") để khớp nguồn thu (INCOME_SCHEDULE_SPEC 2.7);
    // người cho/gửi tiền (fromWho) không phải người nhận → null
    forWho: type === 'de-danh' || (type === 'thu' && (giver || fromWho)) ? null : type === 'thu' ? (recv ? recv.forWho : who.forWho) : who.forWho,
    forWhoPhrase: type === 'de-danh' || (type === 'thu' && (giver || fromWho)) ? null : type === 'thu' ? (recv ? recv.phrase : who.phrase) : who.phrase,
    place: plc.place, repeat, tags,
    necessityHint, planned: necessityHint ? false : plan ? plan.value : null, mood: mood ? mood.value : null,
    split: spl ? spl.split : null, accountHint: acc ? acc.value : null, goalId: gl.goalId,
    // hạng mục khả dĩ theo điểm (để thẻ xác nhận gợi ý 3 hạng mục tiếp theo)
    // --- thu nhập V2 (INCOME_V2_CB_SPEC §3.3)
    incomeKindHint, ticker, needsSplit, loss,
    ...(principal !== undefined ? { principal } : {}),
    categoryCandidates: (type === 'de-danh' || type === 'chuyen' || loss ? [] :scored.filter((x) => !type || x.cat.kind === type).sort((a, b) => b.score - a.score).map((x) => x.cat.id)).slice(0, 4),
  };
  if (amt && amt.foreign) out.foreignCurrency = amt.foreign; // ngoại tệ: chưa quy đổi, UI hỏi lại
  return out;
}

/**
 * (Bản 2) Tách một câu có nhiều khoản: "phở 45k, gửi xe 5k và cà phê 30k" → 3 khoản.
 * Chỉ tách khi MỌI phần đều có số tiền; nếu không thì trả về [parseEntry(text)].
 * Ngày/giờ nói một lần ở đầu câu áp cho các phần không tự nói ngày.
 */
export function parseEntries(text, opts = {}) {
  const whole = parseEntry(text, opts);
  const raw = String(text ?? '');
  const parts = raw.split(/\s*[;\n]\s*|,\s+|\s+(?:và|với cả|với|rồi|thêm|xong)\s+/i).map((x) => x.trim()).filter(Boolean);
  if (parts.length < 2) return [whole];
  const list = parts.map((p) => parseEntry(p, opts));
  if (list.some((e) => e.amount == null)) return [whole];
  const today = ymd(opts.now || new Date());
  for (const e of list) {
    if (e.date === today && whole.date !== today) e.date = whole.date;
    if (!e.time && whole.time) e.time = whole.time;
  }
  return list;
}
