// Chạy: node tests/io.test.mjs
import assert from 'node:assert/strict';
import { parseCSV, toCSV, csvCell, detectDelimiter, parseAmountCell, parseDateCell, findHeaderRow, guessColumns, buildImportRows,
  exportRows, exportTransactionsCSV, exportFileName, cleanBankDesc, headerSignature, EXPORT_HEADERS, BOM } from '../js/io.js';

let pass = 0, fail = 0;
function test(name, fn) { try { fn(); pass++; console.log('  ✓', name); } catch (e) { fail++; console.log('  ✗', name, '\n    ', e.message); } }

console.log('parseCSV (AC23)');
test('dấu phẩy trong ngoặc kép, "" thoát, dòng trống', () => {
  const rows = parseCSV('Ngày,Mô tả,Số tiền\r\n\r\n01/12/2026,"Ăn trưa, cà phê",-85000\n,,\n02/12/2026,"Nói ""xin chào""",1000\n');
  assert.deepEqual(rows, [['Ngày', 'Mô tả', 'Số tiền'], ['01/12/2026', 'Ăn trưa, cà phê', '-85000'], ['02/12/2026', 'Nói "xin chào"', '1000']]);
});
test('xuống dòng trong ô, BOM, không có \\n cuối', () => {
  const rows = parseCSV('\uFEFFa,b\n"dòng 1\ndòng 2",x');
  assert.deepEqual(rows, [['a', 'b'], ['dòng 1\ndòng 2', 'x']]);
});
test('tự nhận dấu ; và tab', () => {
  assert.equal(detectDelimiter('Ngày;Mô tả;Số tiền\n1;2;3'), ';');
  assert.deepEqual(parseCSV('a;"b;c";d'), [['a', 'b;c', 'd']]);
  assert.deepEqual(parseCSV('a\tb\tc'), [['a', 'b', 'c']]);
});
test('toCSV ↔ parseCSV khứ hồi', () => {
  const data = [['Ghi chú', 'Số'], ['Phở, bún "ngon"', 45000], ['Dòng\nmới', -1]];
  const csv = toCSV(data);
  assert.ok(csv.startsWith(BOM));
  assert.deepEqual(parseCSV(csv), data.map((r) => r.map(String)));
});
test('chặn công thức Excel', () => {
  assert.equal(csvCell('=HYPERLINK("x")'), `"'=HYPERLINK(""x"")"`);
  assert.equal(csvCell('-50000'), '-50000');
  assert.equal(csvCell(-50000), '-50000');
});

console.log('số tiền & ngày');
test('parseAmountCell kiểu VN và quốc tế', () => {
  const cases = { '1.234.567': 1234567, '1,234,567': 1234567, '1,234,567.00': 1234567, '1.234.567,00': 1234567, '-500.000 VND': -500000,
    '(200,000)': -200000, '45.000': 45000, '45,000đ': 45000, '+2.000.000': 2000000, '1.5': 2, '': null, 'abc': null, '0': 0 };
  for (const [k, v] of Object.entries(cases)) assert.equal(parseAmountCell(k), v, k);
  assert.equal(parseAmountCell(12345.6), 12346);
});
test('parseDateCell', () => {
  assert.deepEqual(parseDateCell('05/12/2026'), { date: '2026-12-05', time: null });
  assert.deepEqual(parseDateCell('05-12-2026 14:30:01'), { date: '2026-12-05', time: '14:30' });
  assert.deepEqual(parseDateCell('2026-12-05'), { date: '2026-12-05', time: null });
  assert.deepEqual(parseDateCell('5/12/26'), { date: '2026-12-05', time: null });
  assert.equal(parseDateCell('12/25/2026').date, '2026-12-25'); // số thứ hai > 12 → MM/DD
  assert.equal(parseDateCell('31/02/2026'), null);
  assert.equal(parseDateCell(46381).date, '2026-12-25'); // số seri Excel
  assert.equal(parseDateCell('Số dư đầu kỳ'), null);
});

console.log('sao kê');
const VCB = [
  ['NGÂN HÀNG TMCP NGOẠI THƯƠNG VIỆT NAM'],
  ['Số tài khoản: 0011000123456', '', '', '', ''],
  ['STT', 'Ngày giao dịch', 'Số tham chiếu', 'Số tiền ghi nợ', 'Số tiền ghi có', 'Số dư', 'Nội dung giao dịch'],
  ['1', '01/12/2026', 'FT123', '45.000', '', '9.955.000', 'MBVCB.5513.012345.Highlands Coffee'],
  ['2', '05/12/2026', 'FT124', '', '25.000.000', '34.955.000', 'CONG TY ABC TRA LUONG T12'],
  ['3', '06/12/2026', 'FT125', '320.000', '', '34.635.000', 'Winmart di cho'],
  ['4', '06/12/2026', 'FT126', '320.000', '', '34.315.000', 'Winmart di cho'],
  ['', 'Tổng cộng', '', '685.000', '25.000.000', '', ''],
];
test('tìm dòng tiêu đề & đoán cột Ghi nợ / Ghi có', () => {
  const h = findHeaderRow(VCB);
  assert.equal(h, 2);
  const m = guessColumns(VCB[h], VCB.slice(h + 1, h + 6));
  assert.equal(m.date, 1); assert.equal(m.debit, 3); assert.equal(m.credit, 4); assert.equal(m.desc, 6); assert.equal(m.mode, 'split');
});
test('dựng dòng: bỏ dòng tổng, chi/thu đúng, chống trùng ổn định', () => {
  const h = findHeaderRow(VCB), m = guessColumns(VCB[h], VCB.slice(h + 1));
  const rows = buildImportRows(VCB, m, { headerRow: h });
  assert.equal(rows.length, 4);
  assert.deepEqual(rows.map((r) => [r.type, r.amount]), [['chi', 45000], ['thu', 25000000], ['chi', 320000], ['chi', 320000]]);
  // 2 khoản giống hệt trong 1 file vẫn có mã khác nhau; nhập lại cùng file ra đúng mã cũ (AC21)
  assert.notEqual(rows[2].importRef, rows[3].importRef);
  const again = buildImportRows(VCB, m, { headerRow: h });
  assert.deepEqual(again.map((r) => r.importRef), rows.map((r) => r.importRef));
});
test('một cột Số tiền có dấu (tiếng Anh)', () => {
  const csv = 'Date,Description,Amount,Balance\n2026-12-01,GRAB*RIDE,-56000,1000\n2026-12-02,Salary,"20,000,000",2000\n';
  const r = parseCSV(csv), m = guessColumns(r[0], r.slice(1));
  assert.equal(m.mode, 'signed'); assert.equal(m.amount, 2); assert.equal(m.desc, 1);
  const rows = buildImportRows(r, m);
  assert.deepEqual(rows.map((x) => [x.type, x.amount]), [['chi', 56000], ['thu', 20000000]]);
});
test('sao kê thẻ chỉ có số dương → coi là chi', () => {
  const r = parseCSV('Ngày,Diễn giải,Số tiền\n01/12/2026,Shopee,350000\n');
  const rows = buildImportRows(r, guessColumns(r[0], r.slice(1)));
  assert.equal(rows[0].type, 'chi');
});
test('làm gọn mô tả ngân hàng & chữ ký tiêu đề', () => {
  assert.equal(cleanBankDesc('MBVCB.5513.012345.Highlands Coffee'), 'Highlands Coffee');
  assert.equal(headerSignature(['Ngày GD', 'Mô tả']), 'ngay gd|mo ta');
});

console.log('xuất (AC22)');
test('đủ cột, UTF-8 BOM, tiếng Việt giữ nguyên, phần của tôi = split.mine', () => {
  const txs = [
    { id: 'a', type: 'chi', amount: 600000, split: { total: 600000, mine: 300000, people: [] }, categoryId: 'an-uong', note: 'Lẩu, chia đôi', date: '2026-12-02', time: '19:00', accountId: 'tm', forWho: 'me', necessity: 'mong-muon', fixed: false, place: 'Manwah', tags: ['ban-be'], recurringId: null },
    { id: 'b', type: 'thu', amount: 25000000, categoryId: 'luong', note: 'Lương', date: '2026-12-01', time: null, sourceId: 'nh' },
  ];
  const ctx = { categories: [{ id: 'an-uong', name: 'Ăn uống' }, { id: 'luong', name: 'Lương' }], accounts: [{ id: 'tm', name: 'Tiền mặt' }], sources: [{ id: 'nh', name: 'Ngân hàng' }], members: [{ id: 'me', name: 'Mình' }] };
  const rows = exportRows(txs, ctx);
  assert.deepEqual(rows[0], EXPORT_HEADERS);
  assert.equal(rows[0].length, 16); // đợt 2.1 (đổi có chủ đích): + 'Chia đều (tháng)', 'Mục tiêu'
  assert.deepEqual(rows[1].slice(0, 6), ['01/12/2026', '', 'Thu', 25000000, '', 'Lương']);
  assert.deepEqual(rows[2].slice(3, 13), [600000, 300000, 'Ăn uống', 'Lẩu, chia đôi', 'Tiền mặt', 'Mình', 'Mong muốn', 'Không', 'Manwah', 'ban-be']);
  const csv = exportTransactionsCSV(txs, ctx);
  assert.ok(csv.startsWith('\uFEFFNgày,Giờ,Loại,Số tiền,Phần của tôi'));
  assert.ok(csv.includes('"Lẩu, chia đôi"'));
  assert.equal(Buffer.from(csv, 'utf8').subarray(0, 3).toString('hex'), 'efbbbf');
  assert.equal(exportFileName(new Date(2026, 11, 5)), 'jingle-20261205.csv');
});

test('đợt 2.1: xuất "Để dành" (cả dữ liệu cũ chi + tiet-kiem), mục tiêu, cột chia đều', () => {
  const txs = [
    { id: 'd', type: 'de-danh', amount: 10e6, categoryId: 'tiet-kiem', goalId: 'g1', note: 'Chuyển vào quỹ du học', date: '2026-12-05', accountId: 'tm', toAccountId: 'so' },
    { id: 'o', type: 'chi', amount: 2e6, categoryId: 'tiet-kiem', note: 'Gửi tiết kiệm', date: '2026-12-06', accountId: 'tm' },
    { id: 'h', type: 'chi', amount: 48e6, categoryId: 'hoc-tap', note: 'Học phí kỳ', date: '2026-12-07', spreadMonths: 6 },
    { id: 'b', type: 'chi', amount: 24e6, categoryId: 'bao-hiem', note: 'Bảo hiểm năm', date: '2026-12-08', recurringId: 'bh' },
    { id: 's', type: 'thu', amount: 100000, categoryId: 'khac-thu', settlesTxId: 'x', date: '2026-12-09' },
  ];
  const ctx = { categories: [{ id: 'tiet-kiem', name: 'Tiết kiệm, đầu tư' }], accounts: [{ id: 'tm', name: 'Tiền mặt' }, { id: 'so', name: 'Sổ tiết kiệm' }],
    goals: [{ id: 'g1', title: 'Du học Mỹ' }], recurrings: [{ id: 'bh', name: 'Bảo hiểm', freq: 'year' }] };
  const rows = exportRows(txs, ctx);
  const H = Object.fromEntries(EXPORT_HEADERS.map((h, i) => [h, i]));
  assert.equal(rows[1][H['Loại']], 'Để dành'); assert.equal(rows[1][H['Mục tiêu']], 'Du học Mỹ'); assert.equal(rows[1][H['Ví']], 'Tiền mặt → Sổ tiết kiệm');
  assert.equal(rows[1][H['Phần của tôi']], '');
  assert.equal(rows[2][H['Loại']], 'Để dành');
  assert.equal(rows[3][H['Chia đều (tháng)']], 6);
  assert.equal(rows[4][H['Chia đều (tháng)']], 12);
  assert.equal(rows[5][H['Loại']], 'Thu (nhận lại tiền chia)');
  assert.ok(!exportTransactionsCSV(txs, ctx).includes('Người ngoài'));
});
test('đợt 2.1: nhập sao kê chỉ ra chi/thu (không tạo để dành), dữ liệu hỏng không làm vỡ xuất', () => {
  const r = parseCSV('Ngày,Diễn giải,Ghi nợ,Ghi có\n01/12/2026,Gui tiet kiem online,5.000.000,\n02/12/2026,Luong,,20.000.000\n');
  const rows = buildImportRows(r, guessColumns(r[0], r.slice(1)));
  assert.deepEqual(rows.map((x) => x.type), ['chi', 'thu']);
  assert.doesNotThrow(() => exportRows([null, { id: 1 }, { id: 2, type: 'chi', amount: 1, date: '2026-12-01' }], {}));
  assert.equal(exportRows([{ id: 2, type: 'chi', amount: 1, date: '2026-12-01', forWho: 'khac' }], {})[1][8], 'Người khác');
});

console.log(`\n${pass} đạt, ${fail} lỗi`);
if (fail) process.exit(1);
