// Đọc chữ từ ảnh (chụp màn hình chuyển khoản, hóa đơn) — chạy ngay trên máy bằng tesseract.js, không gửi ảnh đi đâu.
//
// Lần đầu dùng cần tải bộ đọc chữ: thư viện + lõi WebAssembly + dữ liệu tiếng Việt & tiếng Anh, tổng ~10MB.
// UI nên báo: "Lần đầu cần tải bộ đọc chữ ~10MB, các lần sau dùng ngay cả khi không có mạng."
// Sau lần đầu, dữ liệu được giữ trong IndexedDB (tesseract tự lưu) và cache của service worker.

const TESSERACT_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
export const FIRST_RUN_NOTE = 'Lần đầu cần tải bộ đọc chữ ~10MB';

let libPromise = null;
let workerPromise = null;
let progressCb = null;   // callback của lần nhận dạng hiện tại

function loadLibrary() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (libPromise) return libPromise;
  libPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = TESSERACT_URL;
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.onload = () => (window.Tesseract ? resolve(window.Tesseract) : reject(new Error('Không tải được bộ đọc chữ')));
    s.onerror = () => { libPromise = null; s.remove(); reject(new Error('Không tải được bộ đọc chữ. Bạn kiểm tra mạng nhé.')); };
    document.head.append(s);
  });
  return libPromise;
}

// Ánh xạ trạng thái của tesseract sang tiến trình 0..1 tổng thể
// 0–0.05 tải thư viện · 0.05–0.55 tải lõi + dữ liệu ngôn ngữ · 0.55–0.6 khởi tạo · 0.6–1 nhận dạng
function mapProgress(m) {
  const p = typeof m.progress === 'number' ? m.progress : 0;
  const st = m.status || '';
  if (st.includes('loading tesseract core')) return { value: 0.05 + p * 0.15, stage: 'download' };
  if (st.includes('loading language')) return { value: 0.2 + p * 0.35, stage: 'download' };
  if (st.includes('initializ')) return { value: 0.55 + p * 0.05, stage: 'init' };
  if (st.includes('recognizing')) return { value: 0.6 + p * 0.4, stage: 'recognize' };
  return null;
}
function report(value, stage) {
  try { progressCb?.(Math.max(0, Math.min(1, value)), stage); } catch { /* bỏ qua */ }
}

async function getWorker() {
  if (workerPromise) return workerPromise;
  workerPromise = (async () => {
    report(0, 'download');
    const T = await loadLibrary();
    report(0.05, 'download');
    const worker = await T.createWorker('vie+eng', 1 /* OEM LSTM */, {
      logger: (m) => { const r = mapProgress(m); if (r) report(r.value, r.stage); },
    });
    // Ảnh chụp màn hình thường có nhiều khối chữ rời → để tesseract tự chia khối
    try { await worker.setParameters({ tessedit_pageseg_mode: '3', preserve_interword_spaces: '1' }); } catch { /* bỏ qua */ }
    return worker;
  })().catch((e) => { workerPromise = null; throw e; });
  return workerPromise;
}

/** Tiền xử lý: thu nhỏ cạnh dài về ~1600px, chuyển xám, tăng tương phản nhẹ. Trả canvas. */
async function preprocess(file, maxSide = 1600) {
  let src;
  try {
    src = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    src = await new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Không mở được ảnh này')); };
      img.src = url;
    });
  }
  const w0 = src.width, h0 = src.height;
  const scale = Math.min(1, maxSide / Math.max(w0, h0));
  const w = Math.max(1, Math.round(w0 * scale)), h = Math.max(1, Math.round(h0 * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, w, h);
  src.close?.();

  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  // Xám theo độ sáng cảm nhận + tìm ngưỡng 2%–98% để giãn tương phản
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) {
    const y = (d[i] * 299 + d[i + 1] * 587 + d[i + 2] * 114) / 1000 | 0;
    d[i] = y; hist[y]++;
  }
  const total = w * h; let acc = 0, lo = 0, hi = 255;
  for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= total * 0.02) { lo = i; break; } }
  acc = 0;
  for (let i = 255; i >= 0; i--) { acc += hist[i]; if (acc >= total * 0.02) { hi = i; break; } }
  const range = Math.max(1, hi - lo);
  // Màn hình tối (dark mode ngân hàng) → đảo màu để chữ đen trên nền sáng
  let sum = 0; for (let i = 0; i < 256; i++) sum += hist[i] * i;
  const invert = sum / total < 110;
  for (let i = 0; i < d.length; i += 4) {
    let v = ((d[i] - lo) * 255) / range;
    v = (v - 128) * 1.15 + 128;          // tăng tương phản nhẹ
    v = v < 0 ? 0 : v > 255 ? 255 : v;
    if (invert) v = 255 - v;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return canvas;
}

/**
 * Nhận dạng chữ trong ảnh. file: File/Blob ảnh.
 * onProgress(value 0..1, stage 'download'|'init'|'recognize').
 * Trả chuỗi chữ (đã gọn khoảng trắng, giữ xuống dòng).
 */
export async function recognize(file, { onProgress } = {}) {
  if (!file) throw new Error('Chưa có ảnh');
  progressCb = onProgress || null;
  try {
    const [worker, canvas] = await Promise.all([getWorker(), preprocess(file)]);
    report(0.6, 'recognize');
    const { data } = await worker.recognize(canvas);
    report(1, 'recognize');
    return (data?.text || '')
      .split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('\n');
  } finally {
    progressCb = null;
  }
}

/** Đã tải bộ đọc chữ trong phiên này chưa (để UI quyết định có hiện ghi chú ~10MB không). */
export function isReady() { return !!workerPromise; }

/** Giải phóng worker (gọi khi không cần nữa, không bắt buộc). */
export async function terminate() {
  const p = workerPromise; workerPromise = null;
  if (p) { try { (await p).terminate(); } catch { /* bỏ qua */ } }
}

// ---------- Trích thông tin từ màn hình chuyển khoản ngân hàng VN ----------
const pad2 = (n) => String(n).padStart(2, '0');

/** "1.500.000", "1,500,000", "700 000", "700000.00" → số nguyên VND; null nếu không hợp lệ */
function toAmount(raw) {
  let s = String(raw).replace(/\s/g, '');
  const grouped = s.match(/^(\d{1,3}(?:[.,]\d{3})+)(?:[.,]\d{2})?$/);   // 1.500.000 · 1,500,000.00
  if (grouped) s = grouped[1];
  else s = s.replace(/^(\d+)[.,]\d{2}$/, '$1');                          // 700000.00
  s = s.replace(/[.,]/g, '');
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return n >= 1000 && n <= 50_000_000_000 ? n : null;
}

// Dòng có nhãn: "Nội dung: ...", hoặc nhãn một dòng và giá trị ở dòng sau
function labelValue(lines, re) {
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(re);
    if (!m) continue;
    const rest = lines[i].slice(m.index + m[0].length).replace(/^[\s:：\-–]+/, '').trim();
    if (rest.length >= 2) return rest;
    if (lines[i + 1] && !/^(số tiền|thời gian|ngày|phí|mã giao dịch|tài khoản)/i.test(lines[i + 1])) return lines[i + 1].trim();
  }
  return null;
}

/**
 * Trích nhanh: { amount, date 'YYYY-MM-DD'|null, time 'HH:MM'|null, content, counterpart }.
 * Không chắc thì để null — parser và thẻ xác nhận sẽ hỏi lại.
 */
export function extractHints(text, { now = new Date() } = {}) {
  const src = String(text || '');
  const lines = src.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const hints = { amount: null, date: null, time: null, content: null, counterpart: null };

  // --- Số tiền ---
  const numRe = /((?:[+\-−]\s?)?(?:\d{1,3}(?:[.,\s]\d{3})+(?:[.,]\d{2})?|\d{4,12}))/g;
  const candidates = [];
  lines.forEach((line, idx) => {
    if (/(số tài khoản|stk|tài khoản|mã giao dịch|mã gd|số tham chiếu|ref|hotline|điện thoại|sđt|số dư)/i.test(line) &&
        !/(số tiền|amount)/i.test(line)) return;
    const hasCurrency = /(vnd|vnđ|đ(?![a-zà-ỹ])|đồng|₫)/i.test(line);
    const hasSign = /^[+\-−]\s?\d/.test(line);
    const labeled = /(số tiền|amount|tổng tiền|thành tiền|tổng cộng|total|đã chuyển|chuyển tiền thành công)/i.test(line) ||
      (idx > 0 && /(số tiền|amount|tổng tiền|tổng cộng)/i.test(lines[idx - 1]));
    for (const m of line.matchAll(numRe)) {
      const raw = m[1];
      // bỏ ngày/giờ dính vào (26/11/2026, 09:19)
      const before = line.slice(Math.max(0, m.index - 2), m.index);
      const after = line.charAt(m.index + raw.length);
      if (/\d[/:.\-]$/.test(before) || /[/:]/.test(after)) continue;
      const n = toAmount(raw.replace(/^[+\-−]\s?/, ''));
      if (!n) continue;
      const score = (labeled ? 4 : 0) + (hasCurrency ? 3 : 0) + (hasSign ? 2 : 0) + (/[.,\s]\d{3}/.test(raw) ? 1 : 0);
      if (score > 0) candidates.push({ n, score });
    }
  });
  if (candidates.length) {
    candidates.sort((a, b) => b.score - a.score || b.n - a.n);
    hints.amount = candidates[0].n;
  }

  // --- Ngày & giờ ---
  const dm = src.match(/\b(\d{1,2})\s?[/.\-]\s?(\d{1,2})\s?[/.\-]\s?(\d{2,4})\b/);
  if (dm) {
    let [, d, mo, y] = dm.map(Number);
    if (y < 100) y += 2000;
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) hints.date = `${y}-${pad2(mo)}-${pad2(d)}`;
  } else {
    const dm2 = src.match(/\bngày\s+(\d{1,2})\s*(?:tháng|\/)\s*(\d{1,2})(?:\s*(?:năm|\/)\s*(\d{4}))?/i);
    if (dm2) {
      const d = +dm2[1], mo = +dm2[2], y = dm2[3] ? +dm2[3] : now.getFullYear();
      if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) hints.date = `${y}-${pad2(mo)}-${pad2(d)}`;
    }
  }
  const tm = src.match(/\b([01]?\d|2[0-3])\s?[:h]\s?([0-5]\d)(?::[0-5]\d)?\b/);
  if (tm) hints.time = `${pad2(+tm[1])}:${tm[2]}`;

  // --- Nội dung chuyển khoản ---
  const content = labelValue(lines, /(nội dung( chuyển khoản| ck| giao dịch)?|lời nhắn|diễn giải|mô tả|\bND\b|message|description|remark)/i);
  if (content) hints.content = content.replace(/\s{2,}/g, ' ').slice(0, 140);

  // --- Người nhận / đối tác ---
  const who = labelValue(lines, /(người nhận|tên người nhận|người thụ hưởng|tên thụ hưởng|đơn vị thụ hưởng|chuyển (?:tiền )?tới|chuyển đến|\btới\b|\bđến\b|beneficiary|to account name|merchant|cửa hàng)/i);
  if (who && !/^\d[\d\s.\-]*$/.test(who)) hints.counterpart = who.replace(/\s{2,}/g, ' ').slice(0, 80);

  return hints;
}

/** Ghép gợi ý thành một câu gọn để đưa vào parser.parseEntry. */
export function toSentence(h = {}) {
  const parts = [];
  if (h.date) { const [y, m, d] = h.date.split('-'); parts.push(`${d}/${m}/${y}`); }
  if (h.time) parts.push(h.time);
  const what = h.content || (h.counterpart ? `cho ${h.counterpart}` : '');
  parts.push(`chuyển khoản${what ? ' ' + what : ''}`);
  if (h.content && h.counterpart && !h.content.toLowerCase().includes(h.counterpart.toLowerCase())) parts.push(`tới ${h.counterpart}`);
  if (h.amount) parts.push(`${h.amount}đ`);
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export default { recognize, extractHints, toSentence, isReady, terminate, FIRST_RUN_NOTE };
