// Nhập & xuất file — THUẦN LOGIC (trừ readFile/loadXLSX/download dùng API trình duyệt), chạy được bằng node để test.
//   • parseCSV / toCSV: CSV chuẩn RFC 4180 (ngoặc kép, "" thoát, xuống dòng trong ô), tự nhận dấu phân cách , ; tab.
//   • exportTransactionsCSV: file mở bằng Excel thấy đúng dấu tiếng Việt (UTF-8 có BOM, CRLF).
//   • Sao kê ngân hàng: tìm dòng tiêu đề, đoán cột (tiếng Việt + tiếng Anh), đọc số tiền và ngày kiểu VN, mã chống trùng importRef.

import * as PRESETS from './data/presets.js';

export const BOM = '\uFEFF';
const fold = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------- CSV
/** Đoán dấu phân cách từ dòng đầu có nội dung (bỏ qua phần trong ngoặc kép). */
export function detectDelimiter(text) {
  const line = String(text).replace(/^\uFEFF/, '').split(/\r?\n/).find((l) => l.trim()) || '';
  const cnt = { ',': 0, ';': 0, '\t': 0 };
  let q = false;
  for (const ch of line) { if (ch === '"') q = !q; else if (!q && ch in cnt) cnt[ch]++; }
  return Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][1] ? Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0] : ',';
}

/**
 * parseCSV(text, { delimiter }) → string[][]
 * Bỏ BOM, bỏ dòng trống (mọi ô rỗng), giữ dấu phẩy/xuống dòng trong ô có ngoặc kép, "" → ".
 */
export function parseCSV(text, { delimiter } = {}) {
  const s = String(text ?? '').replace(/^\uFEFF/, '');
  const d = delimiter || detectDelimiter(s);
  const rows = []; let row = [], cell = '', q = false;
  const endCell = () => { row.push(cell); cell = ''; };
  const endRow = () => { endCell(); if (row.some((c) => c.trim() !== '')) rows.push(row.map((c) => c.trim())); row = []; };
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (ch === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"' && cell.trim() === '') { q = true; cell = ''; }
    else if (ch === d) endCell();
    else if (ch === '\n') endRow();
    else if (ch === '\r') { if (s[i + 1] === '\n') i++; endRow(); }
    else cell += ch;
  }
  if (cell !== '' || row.length) endRow();
  return rows;
}

/** Một ô CSV: thêm ngoặc kép khi cần; chặn công thức Excel (= + - @ ở đầu chuỗi chữ). */
export function csvCell(v) {
  if (v == null) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : '';
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+([.,]\d+)?$/.test(s)) s = "'" + s;
  return /[",\r\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
/** toCSV(rows, { bom = true }) → chuỗi CSV (dấu phẩy, CRLF). */
export function toCSV(rows, { bom = true } = {}) {
  return (bom ? BOM : '') + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------- Xuất giao dịch
// Đợt 2.1: thêm cột "Chia đều (tháng)" (H2) và "Mục tiêu" (để dành có gắn mục tiêu, H1) ở cuối để không lệch cột cũ.
export const EXPORT_HEADERS = ['Ngày', 'Giờ', 'Loại', 'Số tiền', 'Phần của tôi', 'Hạng mục', 'Ghi chú', 'Ví', 'Chi cho', 'Mức cần thiết', 'Cố định', 'Nơi chi', 'Thẻ', 'Định kỳ', 'Chia đều (tháng)', 'Mục tiêu'];
const TYPE_LABEL = { chi: 'Chi', thu: 'Thu', 'de-danh': 'Để dành', chuyen: 'Chuyển ví', 'dieu-chinh': 'Điều chỉnh' };
const NEC_LABEL = { 'thiet-yeu': 'Thiết yếu', 'nen-co': 'Nên có', 'mong-muon': 'Mong muốn', 'boc-dong': 'Bốc đồng' };
const WHO_LABEL = { 'ca-nha': 'Cả nhà', khac: 'Người khác' };
const isSavingTx = typeof PRESETS.isSaving === 'function' ? PRESETS.isSaving : (t) => !!t && (t.type === 'de-danh' || (t.type === 'chi' && t.categoryId === 'tiet-kiem'));
const spreadOf = typeof PRESETS.spreadMonthsOf === 'function' ? PRESETS.spreadMonthsOf : (t) => {
  const n = Number(t?.spreadMonths); return Number.isInteger(n) && n >= 2 && n <= 24 ? n : 1;
};
/** Nhãn loại khi xuất: để dành (cả dữ liệu cũ chi + tiet-kiem), tiền chia được trả lại. */
const typeLabel = (t) => (isSavingTx(t) ? TYPE_LABEL['de-danh'] : t.type === 'thu' && t.settlesTxId ? 'Thu (nhận lại tiền chia)' : TYPE_LABEL[t.type] || t.type);

/**
 * exportRows(txs, { categories, accounts, sources, members, recurrings }) → string[][] (có dòng tiêu đề)
 * Ngày dạng DD/MM/YYYY (Excel VN hiểu là ngày). "Phần của tôi" = effectiveAmount.
 */
export function exportRows(txs, { categories = [], accounts = [], sources = [], members = [], recurrings = [], goals = [] } = {}) {
  const by = (a) => new Map((a || []).filter(Boolean).map((x) => [x.id, x]));
  const C = by(categories), A = by([...(sources || []), ...(accounts || [])]), M = by(members), Rc = by(recurrings), Gl = by(goals);
  const recs = (recurrings || []).filter(Boolean);
  const rows = [EXPORT_HEADERS];
  const sorted = [...(txs || [])].filter((t) => t && typeof t.date === 'string').sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
  for (const t of sorted) {
    const [y, m, d] = String(t.date).split('-');
    const acc = A.get(t.accountId || t.sourceId)?.name || '';
    const to = t.toAccountId ? A.get(t.toAccountId)?.name || '' : '';
    const mine = t.split && Number.isFinite(Number(t.split.mine)) ? Number(t.split.mine) : Number(t.amount) || 0;
    rows.push([
      `${d}/${m}/${y}`, t.time || '', typeLabel(t), Number(t.amount) || 0, t.type === 'chi' && !isSavingTx(t) ? mine : '',
      C.get(t.categoryId)?.name || '', t.note || '', to ? `${acc} → ${to}` : acc,
      t.forWho ? (WHO_LABEL[t.forWho] || M.get(t.forWho)?.name || '') : '', NEC_LABEL[t.necessity] || '',
      t.fixed === true ? 'Có' : t.fixed === false ? 'Không' : '', t.place || '', (t.tags || []).join(' '),
      t.recurringId ? (Rc.get(t.recurringId)?.name || 'Có') : '',
      t.type === 'chi' && spreadOf(t, recs) > 1 ? spreadOf(t, recs) : '',
      t.goalId ? (Gl.get(t.goalId)?.title || Gl.get(t.goalId)?.name || '') : '',
    ]);
  }
  return rows;
}
export const exportTransactionsCSV = (txs, ctx) => toCSV(exportRows(txs, ctx));
export function exportFileName(now = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `jingle-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}.csv`;
}

// ---------------------------------------------------------------- Đọc số tiền & ngày trong sao kê
/**
 * parseAmountCell("1.234.567") → 1234567 · "1,234,567.00" → 1234567 · "-500.000 VND" → -500000 · "(200,000)" → -200000
 * "1.500,5" → 1501 (làm tròn). Rỗng/không phải số → null. Kết quả là số nguyên đồng.
 */
export function parseAmountCell(v) {
  if (v == null) return null;
  if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v) : null;
  let s = String(v).trim();
  if (!s) return null;
  let neg = /^\(.*\)$/.test(s) || /^-|^−|-$/.test(s.replace(/\s/g, '')) || /\bDR\b/i.test(s);
  s = s.replace(/[^\d.,]/g, '');
  if (!/\d/.test(s)) return null;
  const lastDot = s.lastIndexOf('.'), lastComma = s.lastIndexOf(',');
  let num;
  if (lastDot >= 0 && lastComma >= 0) {
    const dec = lastDot > lastComma ? '.' : ',';
    const th = dec === '.' ? ',' : '.';
    num = Number(s.split(th).join('').replace(dec, '.'));
  } else {
    const sep = lastDot >= 0 ? '.' : lastComma >= 0 ? ',' : null;
    if (!sep) num = Number(s);
    else {
      const parts = s.split(sep);
      // nhiều dấu, hoặc đúng 3 chữ số sau dấu → dấu ngăn nghìn; ngược lại là dấu thập phân
      num = parts.length > 2 || parts[parts.length - 1].length === 3 ? Number(parts.join('')) : Number(parts.join('.'));
    }
  }
  if (!Number.isFinite(num)) return null;
  num = Math.round(num);
  return neg ? -num : num;
}

/**
 * parseDateCell → { date: 'YYYY-MM-DD', time: 'HH:MM'|null } | null
 * Nhận: DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, DD/MM/YY, YYYY-MM-DD, kèm giờ "HH:MM[:SS]"; số seri ngày của Excel.
 * Ưu tiên kiểu VN (ngày trước tháng); nếu số thứ hai > 12 thì hiểu là MM/DD.
 */
export function parseDateCell(v) {
  if (v == null || v === '') return null;
  const p = (n) => String(n).padStart(2, '0');
  const ok = (y, m, d) => { const dt = new Date(y, m - 1, d); return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d; };
  if (typeof v === 'number' || /^\d{5}(\.\d+)?$/.test(String(v).trim())) {
    const n = Number(v);
    if (n > 20000 && n < 80000) { const dt = new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400000); return { date: `${dt.getUTCFullYear()}-${p(dt.getUTCMonth() + 1)}-${p(dt.getUTCDate())}`, time: null }; }
    return null;
  }
  const s = String(v).trim();
  const tm = s.match(/(\d{1,2}):(\d{2})(?::\d{2})?/);
  const time = tm ? `${p(tm[1])}:${tm[2]}` : null;
  let m = s.match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) { const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]; return ok(y, mo, d) ? { date: `${y}-${p(mo)}-${p(d)}`, time } : null; }
  m = s.match(/(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/);
  if (m) {
    let [a, b, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (y < 100) y += 2000;
    let d = a, mo = b;
    if (b > 12 && a <= 12) { d = b; mo = a; }
    return ok(y, mo, d) ? { date: `${y}-${p(mo)}-${p(d)}`, time } : null;
  }
  return null;
}

// ---------------------------------------------------------------- Đoán cột sao kê
const HEADS = {
  date: ['ngay giao dich', 'ngay gd', 'ngay hach toan', 'ngay', 'transaction date', 'trans date', 'posting date', 'value date', 'date', 'thoi gian giao dich', 'thoi gian'],
  desc: ['noi dung giao dich', 'noi dung', 'mo ta', 'dien giai', 'chi tiet giao dich', 'chi tiet', 'description', 'details', 'narrative', 'remark', 'transaction details', 'ghi chu', 'memo'],
  debit: ['so tien ghi no', 'ghi no', 'phat sinh no', 'ps no', 'tien ra', 'so tien chi', 'rut', 'debit', 'withdrawal', 'money out', 'chi'],
  credit: ['so tien ghi co', 'ghi co', 'phat sinh co', 'ps co', 'tien vao', 'so tien thu', 'nop', 'credit', 'deposit', 'money in', 'thu'],
  amount: ['so tien giao dich', 'so tien', 'gia tri', 'amount', 'transaction amount', 'value'],
};
const NOT = ['so du', 'balance', 'stt', 'so ct', 'so tham chieu', 'reference', 'ref'];

function headScore(h, words) {
  const f = fold(h);
  if (!f || NOT.some((w) => f.includes(w))) return 0;
  let best = 0;
  words.forEach((w, i) => {
    const sc = f === w ? 100 - i : (f.startsWith(w + ' ') || f.endsWith(' ' + w) || f.includes(' ' + w + ' ') || (w.length > 3 && f.includes(w))) ? 60 - i : 0;
    best = Math.max(best, sc);
  });
  return best;
}

/** Tìm dòng tiêu đề trong 20 dòng đầu (sao kê thường có vài dòng thông tin tài khoản ở trên). */
export function findHeaderRow(rows) {
  let best = 0, bestScore = 0;
  rows.slice(0, 20).forEach((r, i) => {
    const hits = new Set();
    r.forEach((c) => { for (const k of Object.keys(HEADS)) if (headScore(c, HEADS[k]) > 0) hits.add(k); });
    const score = hits.size + (hits.has('date') ? 1 : 0);
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return bestScore >= 2 ? best : 0;
}

/**
 * guessColumns(header, sample) → { date, desc, debit, credit, amount, mode: 'split'|'signed' } (chỉ số cột hoặc -1)
 * mode 'split': hai cột Ghi nợ (chi) / Ghi có (thu) · 'signed': một cột Số tiền có dấu (âm = chi).
 */
export function guessColumns(header, sample = []) {
  const pick = (k, taken) => {
    let bi = -1, bs = 0;
    header.forEach((h, i) => { if (taken.has(i)) return; const s = headScore(h, HEADS[k]); if (s > bs) { bs = s; bi = i; } });
    if (bi >= 0) taken.add(bi);
    return bi;
  };
  const taken = new Set();
  const out = { date: pick('date', taken), debit: pick('debit', taken), credit: pick('credit', taken), amount: -1, desc: -1 };
  out.amount = out.debit >= 0 && out.credit >= 0 ? -1 : pick('amount', taken);
  out.desc = pick('desc', taken);
  // Đoán theo dữ liệu khi tiêu đề không rõ
  const cols = header.length || (sample[0] || []).length;
  const isDateCol = (i) => sample.length && sample.filter((r) => parseDateCell(r[i])).length >= Math.ceil(sample.length * 0.6);
  const isNumCol = (i) => sample.length && sample.filter((r) => r[i] != null && r[i] !== '' && parseAmountCell(r[i]) != null && !parseDateCell(r[i])).length >= Math.ceil(sample.length * 0.5);
  if (out.date < 0) for (let i = 0; i < cols; i++) if (!taken.has(i) && isDateCol(i)) { out.date = i; taken.add(i); break; }
  if (out.amount < 0 && (out.debit < 0 || out.credit < 0)) {
    if (out.debit >= 0 && out.credit < 0) { out.amount = out.debit; out.debit = -1; }
    else if (out.credit >= 0 && out.debit < 0) { out.amount = out.credit; out.credit = -1; }
    else for (let i = 0; i < cols; i++) if (!taken.has(i) && isNumCol(i)) { out.amount = i; taken.add(i); break; }
  }
  if (out.desc < 0) {
    let bi = -1, bl = 0;
    for (let i = 0; i < cols; i++) { if (taken.has(i)) continue; const l = sample.reduce((s, r) => s + String(r[i] || '').length, 0); if (l > bl) { bl = l; bi = i; } }
    out.desc = bi;
  }
  out.mode = out.debit >= 0 && out.credit >= 0 ? 'split' : 'signed';
  return out;
}

/** Chữ ký bộ tiêu đề — khóa lưu "mẫu ngân hàng" để lần sau tự áp ghép cột. */
export const headerSignature = (header) => header.map(fold).join('|');

// ---------------------------------------------------------------- Dựng dòng nhập
/** FNV-1a 32-bit → base36 */
export function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36);
}
/** Mã chống trùng = hash(ngày|số tiền có dấu|mô tả chuẩn hóa); khoản giống hệt trong cùng file thêm #2, #3… */
export const importRefOf = (date, signed, desc, nth = 1) => 'imp:' + hash(`${date}|${signed}|${fold(desc)}`) + (nth > 1 ? '#' + nth : '');

/**
 * buildImportRows(rows, map, { headerRow = 0, signedDebitIsNegative = true }) → [{ i, date, time, desc, amount, type, importRef }]
 * map = guessColumns(...) (người dùng có thể sửa). Bỏ dòng thiếu ngày hoặc số tiền = 0 (dòng tổng, số dư đầu kỳ…).
 * mode 'signed': số âm = chi, dương = thu. Nếu cả cột không có số âm nào thì coi toàn bộ là chi (sao kê thẻ).
 */
export function buildImportRows(rows, map, { headerRow = 0 } = {}) {
  const body = rows.slice(headerRow + 1);
  const anyNeg = map.mode !== 'split' && body.some((r) => (parseAmountCell(r[map.amount]) || 0) < 0);
  const seen = new Map();
  const out = [];
  body.forEach((r, k) => {
    const dt = parseDateCell(r[map.date]);
    if (!dt) return;
    let signed = 0;
    if (map.mode === 'split') {
      const d = Math.abs(parseAmountCell(r[map.debit]) || 0), c = Math.abs(parseAmountCell(r[map.credit]) || 0);
      signed = c - d;
    } else {
      const a = parseAmountCell(r[map.amount]) || 0;
      signed = anyNeg ? a : -Math.abs(a);
    }
    if (!signed) return;
    const desc = String(r[map.desc] ?? '').replace(/\s+/g, ' ').trim();
    const base = `${dt.date}|${signed}|${fold(desc)}`;
    const nth = (seen.get(base) || 0) + 1; seen.set(base, nth);
    out.push({ i: headerRow + 1 + k, date: dt.date, time: dt.time, desc, amount: Math.abs(signed), type: signed < 0 ? 'chi' : 'thu', importRef: importRefOf(dt.date, signed, desc, nth) });
  });
  return out;
}

/**
 * Làm gọn mô tả sao kê để parser hiểu: bỏ mã giao dịch, số tham chiếu dài, tiền tố "TT", "CT DEN:", "MBVCB.123456.".
 * "MBVCB.5513.012345.Highlands Coffee thanh toan" → "Highlands Coffee thanh toan"
 */
export function cleanBankDesc(s) {
  return String(s || '')
    .replace(/\b(MBVCB|IBFT|CT DEN|CT DI|TT|FT|TKThe|REF|Ref)[:.\s]*\d*[.\s]*/gi, ' ')
    .replace(/\b[A-Z0-9]{10,}\b/g, ' ')
    .replace(/\b\d{6,}\b/g, ' ')
    .replace(/[._]{2,}/g, ' ')
    .replace(/^[\s.,:;_-]+|[\s.,:;_-]+$/g, '')
    .replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------- Trình duyệt
/** Đọc file người dùng chọn → { rows, kind } (csv/tsv/txt đọc trực tiếp; xlsx/xls tải SheetJS từ CDN). */
export async function readFile(file) {
  const name = String(file?.name || '').toLowerCase();
  if (/\.(xlsx|xlsm|xls)$/.test(name)) {
    const XLSX = await loadXLSX();
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: false });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' })
      .map((r) => r.map((c) => String(c ?? '').trim())).filter((r) => r.some((c) => c));
    return { rows, kind: 'xlsx' };
  }
  let text = await file.text();
  // Một số ngân hàng xuất CSV mã Windows-1258/UTF-16: thử giải mã lại nếu thấy ký tự hỏng
  if (/\uFFFD/.test(text) && typeof TextDecoder !== 'undefined') {
    try { text = new TextDecoder('windows-1258').decode(await file.arrayBuffer()); } catch { /* giữ bản UTF-8 */ }
  }
  return { rows: parseCSV(text), kind: 'csv' };
}
let xlsxPromise = null;
export const XLSX_CDN = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs';
export function loadXLSX() {
  if (!xlsxPromise) xlsxPromise = import(/* @vite-ignore */ XLSX_CDN).catch((e) => { xlsxPromise = null; throw e; });
  return xlsxPromise;
}
/** Tải chuỗi về máy dưới tên `filename`. */
export function download(text, filename, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
