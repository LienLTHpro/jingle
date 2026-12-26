// Test ô tiền dùng chung (logic con trỏ, xoá qua dấu chấm, đọc số). Chạy: node tests/money-input.test.mjs
import assert from 'node:assert/strict';
import { reformat, deleteAcrossSeparator, insertAt, groupDigits, caretAfterDigits, readVND, MAX_DIGITS } from '../js/money-input.js';

let pass = 0, fail = 0;
function check(name, fn) {
  try { fn(); pass++; } catch (e) { fail++; console.log(`✗ ${name}\n   ${String(e.message).split('\n').join('\n   ')}`); }
}
// Mô phỏng trình duyệt: "|" là con trỏ. type(ch) chèn ký tự; back()/del() xoá; trả chuỗi có "|" sau khi định dạng lại.
const parse = (s) => ({ v: s.replace('|', ''), c: s.indexOf('|') });
const show = (v, c) => v.slice(0, c) + '|' + v.slice(c);
function type(s, ch) { const { v, c } = parse(s); const r = reformat(v.slice(0, c) + ch + v.slice(c), c + ch.length); return show(r.value, r.caret); }
function back(s) {
  const { v, c } = parse(s);
  const d = deleteAcrossSeparator(v, c, c, 'back');
  const raw = d ? d.raw : v.slice(0, Math.max(0, c - 1)) + v.slice(c);
  const r = reformat(raw, d ? d.caret : Math.max(0, c - 1));
  return show(r.value, r.caret);
}
function del(s) {
  const { v, c } = parse(s);
  const d = deleteAcrossSeparator(v, c, c, 'fwd');
  const raw = d ? d.raw : v.slice(0, c) + v.slice(c + 1);
  const r = reformat(raw, d ? d.caret : c);
  return show(r.value, r.caret);
}
const eq = (a, b) => assert.equal(a, b);

check('groupDigits', () => { eq(groupDigits('6000000'), '6.000.000'); eq(groupDigits('45000'), '45.000'); eq(groupDigits('999'), '999'); eq(groupDigits('000000'), '000.000'); eq(groupDigits(''), ''); });
check('caretAfterDigits', () => { eq(caretAfterDigits('6.000.000', 1), 1); eq(caretAfterDigits('6.000.000', 2), 3); eq(caretAfterDigits('6.000.000', 0), 0); eq(caretAfterDigits('6.000.000', 7), 9); });

// gõ tuần tự từ trái sang
check('gõ tuần tự 6000000', () => {
  let s = '|';
  for (const ch of '6000000') s = type(s, ch);
  eq(s, '6.000.000|');
});
check('reformat trả number', () => { const r = reformat('6.000.0005', 10); eq(r.value, '60.000.005'); eq(r.number, 60000005); eq(r.caret, 10); });

// chèn ở giữa
check('chèn 5 sau "6." → 65.000.000? không: chèn sau số 6', () => eq(type('6|.000.000', '5'), '65|.000.000'));
check('chèn 5 sau chữ số 0 đầu tiên', () => eq(type('6.0|00.000', '5'), '60.5|00.000'));
check('chèn ngay sau dấu chấm', () => eq(type('6.|000.000', '5'), '65|.000.000'));
check('chèn vào đầu', () => eq(type('|500.000', '1'), '1|.500.000'));
check('chèn 2 chữ số liên tiếp ở giữa', () => eq(type(type('1.2|00.000', '3'), '4'), '123.4|00.000'));
check('dán "000" ở giữa', () => eq(type('45|', '000'), '45.000|'));
check('dán "000" vào giữa chuỗi', () => eq(type('4|5', '000'), '40.00|5'));

// xoá lùi
check('xoá lùi chữ số cuối', () => eq(back('6.000.000|'), '600.000|'));
check('xoá lùi số 5 ở giữa', () => eq(back('6.5|00.000'), '6|00.000'));
check('xoá lùi qua dấu chấm xoá chữ số trước nó', () => eq(back('6.|500.000'), '|500.000'));
check('xoá lùi qua dấu chấm giữa chuỗi', () => eq(back('12.345.|678'), '1.234|.678'));
check('xoá chữ số đầu giữ các số 0 để gõ số mới', () => eq(back('6|.000.000'), '|000.000'));
check('xoá 6 rồi gõ 7 → 7.000.000 (không phải xoá cả loạt số 0)', () => eq(type(back('6|.000.000'), '7'), '7|.000.000'));
check('xoá lùi ở đầu ô không làm gì', () => eq(back('|6.000'), '|6.000'));
check('xoá lùi tới khi rỗng', () => { let s = '1.000|'; for (let i = 0; i < 6; i++) s = back(s); eq(s, '|'); });

// xoá tới (phím Delete)
check('xoá tới qua dấu chấm', () => eq(del('6|.500.000'), '6|00.000'));
check('xoá tới chữ số ở giữa', () => eq(del('6.5|00.000'), '65|0.000'));
check('xoá tới ở cuối không làm gì', () => eq(del('6.000|'), '6.000|'));

// số 0 đầu
check('gõ "0" rồi "5" → 5', () => eq(type(type('|', '0'), '5'), '5|'));
check('gõ số 0 vào sau số 0 đầu khi con trỏ không ở đầu thì bỏ', () => { const r = reformat('0005', 4); eq(r.value, '5'); eq(r.caret, 1); });
check('số 0 đầu được giữ khi con trỏ ở đầu', () => { const r = reformat('000000', 0); eq(r.value, '000.000'); eq(r.number, 0); });

// vùng chọn
check('chọn tất cả rồi gõ thay', () => { const ins = insertAt('6.000.000', 0, 9, '7'); const r = reformat(ins.raw, ins.caret); eq(r.value, '7'); eq(r.caret, 1); });
check('chọn một phần ("000" giữa) rồi gõ', () => { const ins = insertAt('6.000.000', 2, 5, '5'); const r = reformat(ins.raw, ins.caret); eq(r.value, '65.000'); eq(show(r.value, r.caret), '65|.000'); });
check('deleteAcrossSeparator bỏ qua khi có vùng chọn', () => eq(deleteAcrossSeparator('6.000', 1, 3, 'back'), null));

// ký tự lạ, giới hạn độ dài
check('bỏ ký tự không phải số', () => { const r = reformat('6 000,000', 9); eq(r.value, '6.000.000'); });
check(`giới hạn ${MAX_DIGITS} chữ số, chữ số gõ thừa bị bỏ`, () => {
  const v = groupDigits('1'.repeat(MAX_DIGITS));
  const r = reformat(v + '9', v.length + 1);
  eq(r.value.replace(/\D/g, '').length, MAX_DIGITS); assert.ok(!r.value.includes('9'));
});

// đọc số
check('readVND', () => {
  eq(readVND(6000000), 'sáu triệu đồng');
  eq(readVND(1250000), 'một triệu hai trăm năm mươi nghìn đồng');
  eq(readVND(45000), 'bốn mươi lăm nghìn đồng');
  eq(readVND(21000), 'hai mươi mốt nghìn đồng');
  eq(readVND(105000), 'một trăm linh năm nghìn đồng');
  eq(readVND(1005000), 'một triệu không trăm linh năm nghìn đồng');
  eq(readVND(2000000000), 'hai tỷ đồng');
  eq(readVND(15000), 'mười lăm nghìn đồng');
  eq(readVND(24000), 'hai mươi tư nghìn đồng');
  eq(readVND(0), '');
});

console.log(`\nmoney-input: ${pass} đạt, ${fail} lỗi`);
if (fail) process.exit(1);
