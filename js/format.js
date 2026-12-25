// Định dạng tiền và ngày kiểu Việt Nam.
const nf = new Intl.NumberFormat('vi-VN');

/** 700000 → "700.000đ" */
export function money(n, { sign = false } = {}) {
  const v = Math.round(Number(n) || 0);
  const s = nf.format(Math.abs(v)) + 'đ';
  if (v < 0) return '−' + s;
  return sign && v > 0 ? '+' + s : s;
}

/** 1300000 → "1,3tr"; 700000 → "700k"; 2500000000 → "2,5 tỷ" */
export function moneyShort(n) {
  const v = Math.round(Number(n) || 0), a = Math.abs(v), neg = v < 0 ? '−' : '';
  const trim = (x) => String(Math.round(x * 10) / 10).replace('.', ',');
  if (a >= 1e9) return neg + trim(a / 1e9) + ' tỷ';
  if (a >= 1e6) return neg + trim(a / 1e6) + 'tr';
  if (a >= 1e3) return neg + Math.round(a / 1e3) + 'k';
  return neg + a + 'đ';
}

const WD = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
export const parseDate = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

/** '2026-11-26' → "26/11/2026" */
export function dateVN(s) { const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; }

/** Nhãn thân thiện: "Hôm nay", "Hôm qua", "Thứ 5, 26/11" */
export function dateLabel(s, now = new Date()) {
  const d = parseDate(s);
  const t0 = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((t0 - d) / 86400000);
  if (diff === 0) return 'Hôm nay';
  if (diff === 1) return 'Hôm qua';
  const [, m, dd] = s.split('-');
  const yr = d.getFullYear() !== now.getFullYear() ? '/' + d.getFullYear() : '';
  return `${WD[d.getDay()]}, ${dd}/${m}${yr}`;
}

/** 'YYYY-MM' → "Tháng 11/2026" */
export function monthLabel(ym) { const [y, m] = ym.split('-'); return `Tháng ${Number(m)}/${y}`; }

/** Lời chào theo giờ */
export function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 11) return 'Chào buổi sáng';
  if (h < 14) return 'Chào buổi trưa';
  if (h < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

export function escapeHTML(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
