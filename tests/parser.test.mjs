// Test bộ hiểu câu. Chạy: node tests/parser.test.mjs
import assert from 'node:assert/strict';
import { parseEntry, parseAmount, normalize } from '../js/parser.js';

const NOW = new Date(2026, 10, 26, 10, 0); // Thứ Năm 26/11/2026 10:00
let pass = 0, fail = 0;

function check(name, fn) {
  try { fn(); pass++; }
  catch (e) { fail++; console.log(`✗ ${name}\n   ${e.message.split('\n').join('\n   ')}`); }
}

// Kiểm tra các trường được nêu trong `exp` (trường không nêu thì bỏ qua)
function entry(text, exp) {
  check(`parseEntry("${text}")`, () => {
    const r = parseEntry(text, { now: NOW });
    for (const [k, v] of Object.entries(exp)) {
      assert.deepEqual(r[k], v, `${k}: nhận ${JSON.stringify(r[k])}, cần ${JSON.stringify(v)}\n   kết quả: ${JSON.stringify(r)}`);
    }
  });
}
function amount(text, v) {
  check(`parseAmount("${text}") = ${v}`, () => assert.equal(parseAmount(text), v));
}

/* ---------- Ví dụ bắt buộc ---------- */
entry('ngày 26.11, 9:19 nộp tiền BHYT 700k', { type: 'chi', amount: 700000, date: '2026-11-26', time: '09:19', categoryId: 'bao-hiem', note: 'Nộp tiền BHYT', missing: [] });
entry('nộp tiền BHYT cho con 700k', { type: 'chi', amount: 700000, categoryId: 'bao-hiem', purpose: 'cho con', note: 'Nộp tiền BHYT cho con' });
entry('an pho 45k', { type: 'chi', amount: 45000, categoryId: 'an-uong' });
entry('đổ xăng 80 nghìn', { type: 'chi', amount: 80000, categoryId: 'di-lai', note: 'Đổ xăng' });
entry('hôm qua đi chợ hết 350 nghìn', { type: 'chi', amount: 350000, date: '2026-11-25', categoryId: 'di-cho', note: 'Đi chợ' });
entry('nhận lương tháng 11 25 triệu', { type: 'thu', amount: 25000000, categoryId: 'luong', note: 'Nhận lương tháng 11' });
entry('tiền điện tháng này 1tr2', { type: 'chi', amount: 1200000, categoryId: 'hoa-don' });
entry('mừng cưới bạn 500k', { type: 'chi', amount: 500000, categoryId: 'hieu-hi' });
entry('mua sách tiếng anh 2 trăm rưỡi', { type: 'chi', amount: 250000, categoryId: 'hoc-tap', note: 'Mua sách tiếng anh' });
entry('cà phê 9h sáng 35k', { type: 'chi', amount: 35000, time: '09:00', categoryId: 'an-uong', note: 'Cà phê' });
entry('grab đi làm 62.000đ', { type: 'chi', amount: 62000, categoryId: 'di-lai' });
entry('chuyển 500k', { type: null, amount: 500000, categoryId: null, missing: ['type', 'category'] });
entry('tối qua ăn lẩu với team 1 triệu rưỡi', { type: 'chi', amount: 1500000, date: '2026-11-25', categoryId: 'an-uong', note: 'Ăn lẩu với team' });
entry('được bố mẹ cho 2 củ', { type: 'thu', amount: 2000000, categoryId: 'duoc-cho' });
entry('bảo hiểm nhân thọ năm nay 12 triệu', { type: 'chi', amount: 12000000, categoryId: 'bao-hiem' });
entry('gửi tiết kiệm 5tr', { type: 'chi', amount: 5000000, categoryId: 'tiet-kiem' });
entry('ck cho chị Hoa tiền học tiếng Trung 1.800.000', { type: 'chi', amount: 1800000, categoryId: 'hoc-tap' });
entry('khám răng 300', { type: 'chi', amount: 300000, categoryId: 'suc-khoe', note: 'Khám răng' });

/* ---------- Tin nhắn ngân hàng dán vào ---------- */
entry('TK 1234xxx -700,000VND luc 26-11-2026 09:19:22. ND: NOP TIEN BHYT CHO CON', { type: 'chi', amount: 700000, date: '2026-11-26', time: '09:19', categoryId: 'bao-hiem', note: 'Nop tien BHYT cho con', purpose: 'cho con' });
entry('TK 0011004xxxxxx +25,000,000 VND luc 25-11-2026 15:02:10. SD: 31,250,000 VND. ND: LUONG T11', { type: 'thu', amount: 25000000, date: '2026-11-25', time: '15:02', categoryId: 'luong', note: 'Luong T11' });
entry('SD TK 0451000123456 -55,000VND luc 24-11-2026 12:05:00. SD 9,120,000VND. Ref MBVCB.123456. ND: GRABFOOD COM TRUA', { type: 'chi', amount: 55000, date: '2026-11-24', categoryId: 'an-uong' });
entry('Tài khoản 1903xxxx4567 vừa giảm 1.250.000 VND vào 20/11/2026 08:30. Nội dung: thanh toan tien dien thang 11', { amount: 1250000, date: '2026-11-20', time: '08:30', categoryId: 'hoa-don', type: 'chi' });

/* ---------- Ngày ---------- */
entry('26/11 mua rau 30k', { date: '2026-11-26', amount: 30000, categoryId: 'di-cho' });
entry('20-11 tặng quà cô giáo 500k', { date: '2026-11-20', categoryId: 'hieu-hi', amount: 500000 });
entry('15/12/2025 đóng học phí 3 triệu', { date: '2025-12-15', amount: 3000000, categoryId: 'con-cai' });
entry('ngày 30.12 mua quần áo 400k', { date: '2025-12-30', amount: 400000, categoryId: 'mua-sam' }); // tương lai xa → năm trước
entry('ngày 5 đóng tiền nhà 6 triệu', { date: '2026-11-05', amount: 6000000, categoryId: 'nha-cua' });
entry('hôm kia mua thuốc cảm 120k', { date: '2026-11-24', amount: 120000, categoryId: 'suc-khoe' });
entry('thứ 2 tuần này đổ xăng 70k', { date: '2026-11-23', amount: 70000, categoryId: 'di-lai' });
entry('thứ 6 tuần trước đi xem phim 200k', { date: '2026-11-20', amount: 200000, categoryId: 'giai-tri' });
entry('chủ nhật đi siêu thị 1tr5', { date: '2026-11-22', amount: 1500000, categoryId: 'di-cho' });
entry('sáng nay ăn sáng 30k', { date: '2026-11-26', amount: 30000, categoryId: 'an-uong' });
entry('ngày 3 tháng 11 khám bệnh viện 850k', { date: '2026-11-03', amount: 850000, categoryId: 'suc-khoe' });

/* ---------- Giờ ---------- */
entry('21h30 ăn đêm 50k', { time: '21:30', amount: 50000, categoryId: 'an-uong' });
entry('9 giờ tối nạp tiền điện thoại 100k', { time: '21:00', amount: 100000, categoryId: 'hoa-don' });
entry('8 rưỡi sáng gửi xe 5k', { time: '08:30', amount: 5000, categoryId: 'di-lai' });
entry('tối qua 9h đi karaoke 600k', { date: '2026-11-25', time: '21:00', amount: 600000, categoryId: 'giai-tri' });
entry('lúc 14 giờ 15 phút trả góp laptop 2 triệu 300', { time: '14:15', amount: 2300000, categoryId: 'tra-no' });

/* ---------- Chi / thu ---------- */
entry('bán được cái tủ cũ 1 triệu', { type: 'thu', amount: 1000000 });
entry('được hoàn tiền shopee 45k', { type: 'thu', categoryId: 'duoc-cho', amount: 45000 });
entry('anh Nam chuyển cho em 2 triệu', { type: 'thu', amount: 2000000 });
entry('chuyển khoản cho mẹ 3 triệu', { type: 'chi', amount: 3000000 });
entry('lãi tiết kiệm tháng này 1.250.000', { type: 'thu', categoryId: 'dau-tu-thu', amount: 1250000 });
entry('thưởng tết 10 củ', { type: 'thu', categoryId: 'luong', amount: 10000000 });
entry('được lì xì 500k', { type: 'thu', categoryId: 'duoc-cho' });
entry('lì xì cháu 200k', { type: 'chi', categoryId: 'hieu-hi' });
entry('bao hiem nhan tho 15 trieu', { type: 'chi', categoryId: 'bao-hiem', amount: 15000000 });
entry('thu phí cao tốc 50k', { type: 'chi', categoryId: 'di-lai' });
entry('công đức chùa 200 nghìn', { type: 'chi', categoryId: 'tu-thien', amount: 200000 });
entry('trả góp xe máy tháng 11 2tr1', { type: 'chi', categoryId: 'tra-no', amount: 2100000 });

/* ---------- Không nhầm từ ngắn / dấu ---------- */
entry('mua cá 120k', { categoryId: 'di-cho' });
entry('cà phê với khách 90k', { categoryId: 'an-uong' });
entry('mua đồ chơi cho bé 250k', { categoryId: 'con-cai', amount: 250000 });
entry('học phí lớp 5 cho con 3 triệu', { categoryId: 'con-cai', amount: 3000000 });
entry('mua 2 ly trà sữa 70k', { amount: 70000, categoryId: 'an-uong' });
entry('vé máy bay 2 triệu 450', { amount: 2450000, categoryId: 'di-lai' });
entry('mua sữa cho con', { amount: null, missing: ['amount'], categoryId: 'con-cai' });
entry('cafe 15 đô', { amount: null, foreignCurrency: 'USD' });

/* ---------- Hồi quy: dấu tiếng Việt & tín hiệu chi/thu ---------- */
entry('mua cho mình cái áo 300k', { type: 'chi', categoryId: 'mua-sam' }); // "cho" không phải "chợ"
entry('chuyển cho em 200k', { type: 'chi', categoryId: null });
entry('ăn tối 200k', { note: 'Ăn tối', categoryId: 'an-uong' });
entry('đi khám răng hết 1 triệu 200 nghìn sáng thứ 3 lúc 9h', { date: '2026-11-24', time: '09:00', amount: 1200000, note: 'Đi khám răng' });
entry('chiều nay 3h đón con mua bánh 40k', { time: '15:00', amount: 40000 });
entry('mua 2 lít xăng 50k', { amount: 50000, categoryId: 'di-lai' });
check('categories tùy chỉnh', () => {
  const cats = [{ id: 'meo', name: 'Mèo', icon: '🐱', kind: 'chi', keywords: ['pate', 'cát mèo'] }];
  const r = parseEntry('mua cát mèo 120k', { now: NOW, categories: cats });
  assert.equal(r.categoryId, 'meo');
  assert.equal(r.type, 'chi');
});
check('không truyền tùy chọn', () => assert.equal(parseEntry('phở 40k').amount, 40000));

/* ---------- parseAmount ---------- */
amount('700k', 700000);
amount('700 k', 700000);
amount('700 nghìn', 700000);
amount('700 ngàn', 700000);
amount('7 trăm', 700000);
amount('bảy trăm nghìn', 700000);
amount('1tr2', 1200000);
amount('1 triệu 2', 1200000);
amount('1,5 triệu', 1500000);
amount('1.5tr', 1500000);
amount('2 củ', 2000000);
amount('2 lít', 200000);
amount('50 cành', 50000);
amount('1 xị', 100000);
amount('1 tỷ', 1000000000);
amount('350.000', 350000);
amount('350,000đ', 350000);
amount('350000 đồng', 350000);
amount('15 đô', null);
amount('hai triệu rưỡi', 2500000);
amount('một trăm rưỡi', 150000);
amount('năm chục', 50000);
amount('ba trăm năm mươi nghìn', 350000);
amount('hai mươi lăm nghìn', 25000);
amount('một triệu hai trăm nghìn', 1200000);
amount('1 tỷ 2', 1200000000);
amount('700', 700000);
amount('ngày 26.11 lúc 9:19', null);
amount('mười lăm nghìn', 15000);
amount('trăm rưỡi', 150000);

/* ---------- normalize ---------- */
check('normalize', () => assert.equal(normalize('  Nộp tiền BHYT  Đóng '), 'nop tien bhyt dong'));

console.log(`\nParser: ${pass} đạt, ${fail} trượt (tổng ${pass + fail})`);
process.exit(fail ? 1 : 0);
