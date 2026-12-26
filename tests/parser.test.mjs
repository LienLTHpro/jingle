// Test bộ hiểu câu. Chạy: node tests/parser.test.mjs
import assert from 'node:assert/strict';
import { parseEntry, parseEntries, parseAmount, normalize } from '../js/parser.js';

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
entry('gửi tiết kiệm 5tr', { type: 'de-danh', amount: 5000000, categoryId: 'tiet-kiem' }); // đổi có chủ đích (ACCEPTANCE NT-04): chi → de-danh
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

/* ---------- Bản 2 (docs/PRODUCT_V2.md mục 6.6) ---------- */
const MEMBERS = [
  { id: 'me', name: 'Li', relation: 'ban-than', isSelf: true, aliases: [] },
  { id: 'c1', name: 'Bé Na', relation: 'con', aliases: ['na'] },
  { id: 'c2', name: 'Bin', relation: 'con', aliases: [] },
  { id: 'm1', name: 'Mẹ', relation: 'bo-me', aliases: [] },
];
const GOALS = [{ id: 'g1', title: 'Quỹ dự phòng' }, { id: 'g2', title: 'Quỹ du học cho Bin' }];
function entry2(text, exp, extra = {}) {
  check(`v2 parseEntry("${text}")`, () => {
    const r = parseEntry(text, { now: NOW, members: MEMBERS, goals: GOALS, ...extra });
    for (const [k, v] of Object.entries(exp)) {
      assert.deepEqual(r[k], v, `${k}: nhận ${JSON.stringify(r[k])}, cần ${JSON.stringify(v)}\n   kết quả: ${JSON.stringify(r)}`);
    }
  });
}
entry2('mua váy cho bé Na ở Aeon 450k', { type: 'chi', amount: 450000, categoryId: 'mua-sam', forWho: 'c1', place: 'Aeon' });
entry2('đóng học phí cho con 4tr5', { categoryId: 'con-cai', forWho: 'child?', amount: 4500000 });
entry2('biếu mẹ 2 triệu', { type: 'chi', forWho: 'm1', categoryId: 'phung-duong', amount: 2000000 }); // đổi có chủ đích (ACCEPTANCE NT-28): hieu-hi → phung-duong
entry2('mẹ cho 2 triệu', { type: 'thu', categoryId: 'duoc-cho', forWho: null, amount: 2000000 });
entry2('đi chợ Winmart 320k', { categoryId: 'di-cho', place: 'Winmart', forWho: null, amount: 320000 });
entry2('tiền internet 220k hằng tháng ngày 10', { categoryId: 'hoa-don', repeat: { freq: 'month', day: 10 }, amount: 220000, date: '2026-11-26', note: 'Tiền internet' });
entry2('đóng bảo hiểm nhân thọ mỗi năm 12 triệu', { categoryId: 'bao-hiem', repeat: { freq: 'year' }, amount: 12000000 });
entry2('ăn lẩu chia đôi với Lan 600k', { categoryId: 'an-uong', split: { people: 2, names: ['Lan'], mine: null, onBehalf: false }, amount: 600000 });
check('v2 "trả hộ chị Hà tiền taxi 150k" → di-lai, onBehalf', () => {
  const r = parseEntry('trả hộ chị Hà tiền taxi 150k', { now: NOW, members: MEMBERS });
  assert.equal(r.categoryId, 'di-lai'); assert.equal(r.split.onBehalf, true); assert.equal(r.amount, 150000);
  assert.deepEqual(r.split.names, ['chị Hà']);
});
entry2('lỡ tay mua son 350k trên Shopee', { categoryId: 'mua-sam', place: 'Shopee', necessityHint: 'boc-dong', planned: false, amount: 350000 });
entry2('cà phê Highlands 55k bằng tiền mặt', { place: 'Highlands', accountHint: 'tien-mat', categoryId: 'an-uong', amount: 55000, note: 'Cà phê Highlands' });
entry2('gửi tiết kiệm quỹ du học 5 triệu', { categoryId: 'tiet-kiem', goalId: 'g2', amount: 5000000 });
entry2('#tet mua bánh chưng 300k', { tags: ['tet'], amount: 300000, note: 'Mua bánh chưng' });
entry2('tự thưởng đi spa 800k', { mood: 'tu-thuong', amount: 800000 });
check('v2 parseEntries("phở 45k, gửi xe 5k") → 2 khoản', () => {
  const list = parseEntries('phở 45k, gửi xe 5k', { now: NOW });
  assert.equal(list.length, 2);
  assert.equal(list[0].amount, 45000); assert.equal(list[0].categoryId, 'an-uong');
  assert.equal(list[1].amount, 5000); assert.equal(list[1].categoryId, 'di-lai');
});
// thêm
entry2('mua sữa cho na 300k', { forWho: 'c1', amount: 300000 }); // AC12
entry2('mua áo cho mình 300k', { forWho: 'me', categoryId: 'mua-sam' });
entry2('đi ăn cả nhà 1tr2', { forWho: 'ca-nha', categoryId: 'an-uong', amount: 1200000 });
entry2('học thêm cho Bin 1tr', { forWho: 'c2', categoryId: 'con-cai' });
entry2('tiền nhà 6 triệu ngày 5 hằng tháng', { categoryId: 'nha-cua', repeat: { freq: 'month', day: 5 }, amount: 6000000 });
entry2('ăn trưa ở Quán Bà Ba 50k', { place: 'Quán Bà Ba', categoryId: 'an-uong', amount: 50000 });
entry2('nạp momo 500k', { accountHint: 'vi-dien-tu', place: null });
entry2('grab đi làm 62.000đ', { place: 'Grab', categoryId: 'di-lai' });
entry2('cho bé đi học bơi 500k', { forWho: 'child?' });
entry2('đặt đồ ăn đang sale 120k', { mood: 'khuyen-mai' });
entry2('mua đồ theo kế hoạch 2 triệu', { planned: true });
entry2('ăn tối chia 3 người 900k', { split: { people: 3, names: [], mine: null, onBehalf: false } });
entry2('ăn lẩu 600k phần mình 200k', { amount: 600000, split: { people: null, names: [], mine: 200000, onBehalf: false } });
check('v2 parseEntries 3 khoản có "và", không tách khi phần không có tiền', () => {
  assert.equal(parseEntries('phở 45k, gửi xe 5k và cà phê 30k', { now: NOW }).length, 3);
  assert.equal(parseEntries('ăn lẩu chia với Lan và Hà 900k', { now: NOW }).length, 1);
  assert.equal(parseEntries('1,5 triệu tiền điện', { now: NOW }).length, 1);
  const l = parseEntries('hôm qua phở 45k, gửi xe 5k', { now: NOW });
  assert.equal(l[1].date, '2026-11-25');
});
check('v2: không có thành viên thì "cho mẹ" → forWho null, phrase giữ lại', () => {
  const r = parseEntry('chuyển khoản cho mẹ 3 triệu', { now: NOW });
  assert.equal(r.forWho, null); assert.equal(r.forWhoPhrase, 'mẹ'); assert.equal(r.accountHint, 'ngan-hang');
});

/* ---------- Đợt sửa 2.1 (docs/qa/ACCEPTANCE.md) ---------- */
const M = [{ id: 'me', isSelf: true }, { id: 'c1', name: 'Uyên', relation: 'con', aliases: ['uyên'] }, { id: 'c2', name: 'Bin', relation: 'con', aliases: ['bin'] },
  { id: 'h', name: 'Anh Tuấn', relation: 'vo-chong', aliases: ['anh tuấn', 'chồng'] }, { id: 'm1', name: 'Mẹ', relation: 'bo-me', aliases: ['mẹ'] }];
const G = [{ id: 'g1', title: 'Du học Mỹ' }, { id: 'g2', title: 'Mua xe' }];
const NOW2 = new Date(2026, 11, 26, 10, 0);
function e21(text, exp) {
  check(`2.1 parseEntry("${text}")`, () => {
    const r = parseEntry(text, { now: NOW2, members: M, goals: G });
    for (const [k, v] of Object.entries(exp)) {
      assert.deepEqual(r[k], v, `${k}: nhận ${JSON.stringify(r[k])}, cần ${JSON.stringify(v)}\n   kết quả: ${JSON.stringify(r)}`);
    }
  });
}
// NT-01: "đi chợ" là chi, "dì cho"/"mẹ cho" vẫn là thu
e21('đi chợ 230k', { type: 'chi', categoryId: 'di-cho', amount: 230000 });
e21('di cho 230k', { type: 'chi', categoryId: 'di-cho', amount: 230000 });
e21('đi chợ 150 nghìn', { type: 'chi', categoryId: 'di-cho', amount: 150000 });
e21('đi chợ bảy trăm rưỡi', { type: 'chi', categoryId: 'di-cho', amount: 750000 });
e21('đi chợ năm trăm', { type: 'chi', categoryId: 'di-cho', amount: 500000 });
e21('Đi chợ 230 nghìn', { type: 'chi', categoryId: 'di-cho' });
e21('dì cho 500k', { type: 'thu', amount: 500000 });
e21('mẹ cho 2 triệu', { type: 'thu', categoryId: 'duoc-cho', forWho: null });
// NT-02: tiền người khác đưa → thu
e21('thằng cả gửi cho 5 triệu', { type: 'thu', categoryId: 'duoc-cho', forWho: null, amount: 5000000 });
e21('con gái gửi 2 triệu', { type: 'thu', categoryId: 'duoc-cho', forWho: null });
e21('anh Tuấn chuyển cho 10 triệu tiền chợ', { type: 'thu', categoryId: 'khac-thu', forWho: null, fromWho: 'h' });
e21('Uyên gửi 1 triệu', { type: 'thu', categoryId: 'duoc-cho', fromWho: 'c1' });
e21('bà nội cho 500k tiền ăn', { type: 'thu', categoryId: 'duoc-cho' });
e21('gửi về cho mẹ 2tr', { type: 'chi' });
e21('chuyển cho chị Lan 500k', { type: 'chi' });
e21('gửi xe 5k', { type: 'chi', categoryId: 'di-lai' });
e21('ck tiền nhà 3tr5', { type: 'chi', categoryId: 'nha-cua', amount: 3500000 });
e21('chị gửi tiền điện 500k', { type: 'chi', categoryId: 'hoa-don' });
e21('anh Tuấn mua tivi 10 triệu', { type: 'chi' });
// NT-03: câu chi đời thường không bị hỏi chi/thu
for (const [t, c] of [['cf 35k', 'an-uong'], ['highland 65k', 'an-uong'], ['cắt tóc 80k', 'lam-dep'], ['mì cay 79k', 'an-uong'], ['đi spa 800k', 'lam-dep'],
  ['đi bar 850k', 'giai-tri'], ['sửa ti vi 300k', 'nha-cua'], ['viếng đám ma 500k', 'hieu-hi'], ['tân gia 500k', 'hieu-hi'], ['giặt đồ 60k', 'nha-cua'],
  ['nạp 4g 90k', 'hoa-don'], ['giúp việc 3 triệu', 'nha-cua'], ['bi-a 120k', 'giai-tri'], ['làm móng 200k', 'lam-dep'], ['katinat 59k', 'an-uong']]) {
  check(`2.1 NT-03 "${t}" → chi · ${c}, không hỏi loại`, () => {
    const r = parseEntry(t, { now: NOW2, members: M });
    assert.equal(r.type, 'chi'); assert.equal(r.categoryId, c); assert.ok(!r.missing.includes('type'));
  });
}
check('2.1 NT-03 không từ khóa nào → mặc định chi, typeGuessed, không thiếu type', () => {
  const r = parseEntry('xyz abc 120k', { now: NOW2 });
  assert.equal(r.type, 'chi'); assert.equal(r.typeGuessed, true); assert.ok(!r.missing.includes('type'));
  assert.equal(parseEntry('cf 35k', { now: NOW2 }).typeGuessed, false);
});
check('2.1 NT-03 mượn/vay vẫn hỏi, "+500k" là thu', () => {
  assert.equal(parseEntry('mượn Lan 500k', { now: NOW2 }).type, null);
  assert.ok(parseEntry('vay anh Nam 5 triệu', { now: NOW2 }).missing.includes('type'));
  assert.equal(parseEntry('+500k', { now: NOW2 }).type, 'thu');
});
// NT-04: để dành
e21('chuyển 10 triệu vào quỹ du học', { type: 'de-danh', categoryId: 'tiet-kiem', goalId: 'g1', forWho: null });
e21('bỏ heo 2 triệu mua xe', { type: 'de-danh', categoryId: 'tiet-kiem', goalId: 'g2' });
e21('gửi tiết kiệm 5tr', { type: 'de-danh', categoryId: 'tiet-kiem' });
e21('để dành 3 triệu', { type: 'de-danh', categoryId: 'tiet-kiem' });
e21('nạp quỹ 1 triệu', { type: 'de-danh' });
e21('mua chứng chỉ quỹ 2 triệu', { type: 'de-danh' });
e21('lãi tiết kiệm 500k', { type: 'thu', categoryId: 'dau-tu-thu' });
e21('rút tiết kiệm 10 triệu', { type: null });
// NT-27: tách theo "với"
check('2.1 NT-27 "cafe highland 55k với grab về 85k" → 2 khoản', () => {
  const l = parseEntries('cafe highland 55k với grab về 85k', { now: NOW2 });
  assert.equal(l.length, 2);
  assert.equal(l[0].amount, 55000); assert.equal(l[0].categoryId, 'an-uong');
  assert.equal(l[1].amount, 85000); assert.equal(l[1].categoryId, 'di-lai');
  const one = parseEntries('ăn lẩu chia đôi với Lan 600k', { now: NOW2 });
  assert.equal(one.length, 1); assert.equal(one[0].split.people, 2);
});
// NT-28: thờ cúng, phụng dưỡng, nhóm con
e21('giỗ bố mua đồ lễ 1tr', { type: 'chi', categoryId: 'tho-cung' });
e21('rằm mua hoa quả lễ 200k', { type: 'chi', categoryId: 'tho-cung' });
e21('biếu mẹ 2 triệu', { type: 'chi', categoryId: 'phung-duong', forWho: 'm1' });
e21('gửi về cho mẹ 2tr', { categoryId: 'phung-duong', forWho: 'm1' });
e21('biếu sếp 500k', { categoryId: 'hieu-hi' });
e21('mừng cưới 1tr', { categoryId: 'hieu-hi' });
e21('mua thuốc cho mẹ 150k', { categoryId: 'suc-khoe', forWho: 'm1' });
e21('quà noel cho 2 đứa 500k', { forWho: 'child?' });
e21('quà noel cho 2 đứa', { amount: null, forWho: 'child?' }); // vòng 2: "2 đứa" là số lượng, không phải 2.000đ
e21('sopi 239k', { type: 'chi', categoryId: 'mua-sam' }); // vòng 2: cách gõ tắt Shopee
e21('xôi 20k', { type: 'chi', categoryId: 'an-uong' }); // vòng 2: món sáng phổ biến
e21('hủ tiếu 45k', { categoryId: 'an-uong' });
e21('cháo cho bin 30k', { categoryId: 'an-uong', forWho: 'c2' });
e21('viếng đám ma bà Năm 500 nghìn', { categoryId: 'hieu-hi', spreadHint: null }); // vòng 2: 'bà Năm' là tên, không chia đều 12 tháng
e21('bảo hiểm xe năm 2tr', { spreadHint: 12 });
e21('mua đồ chơi cho các con 300k', { forWho: 'child?', categoryId: 'con-cai' });
// H2: gợi ý chia đều
e21('học phí kỳ 1 48 triệu', { spreadHint: 6, categoryId: 'con-cai' });
e21('học phí học kỳ 2 30 triệu', { spreadHint: 6 });
e21('bảo hiểm cả năm 24 triệu', { spreadHint: 12, categoryId: 'bao-hiem' });
e21('học phí quý 6 triệu', { spreadHint: 3 });
e21('đi chợ năm trăm', { spreadHint: null });
e21('tiền quỹ lớp 200k', { spreadHint: null });
// Phụ lục USER_FEEDBACK: những gì app hiểu đúng (không làm hỏng)
for (const [t, v] of [['90 cành', 90000], ['12 củ', 12e6], ['3tr5', 3.5e6], ['1tr29', 1.29e6], ['1,25 triệu', 1.25e6], ['2tr7', 2.7e6],
  ['bốn mươi lăm nghìn', 45000], ['một triệu rưỡi', 1.5e6], ['sáu triệu năm trăm', 6.5e6], ['1 triệu 2', 1.2e6]]) amount(t, v);
check('2.1 phụ lục: tách phẩy, chia 4, hôm qua, trả momo, hằng tháng', () => {
  assert.equal(parseEntries('phở 45k, gửi xe 5k', { now: NOW2 }).length, 2);
  assert.equal(parseEntry('ăn lẩu 800k chia 4', { now: NOW2 }).split.people, 4);
  assert.equal(parseEntry('hôm qua ăn phở 45k', { now: NOW2 }).date, '2026-12-25');
  assert.equal(parseEntry('trà sữa 50k trả momo', { now: NOW2 }).accountHint, 'vi-dien-tu');
  assert.equal(parseEntry('internet 220k hằng tháng', { now: NOW2 }).repeat.freq, 'month');
});
check('2.1 phụ lục: nơi chi Shopee, Lazada, Grab, CGV, Aeon, Netflix', () => {
  for (const [t, p] of [['mua áo shopee 200k', 'Shopee'], ['lazada 150k', 'Lazada'], ['grab 50k', 'Grab'], ['xem phim CGV 180k', 'CGV'], ['đi Aeon 900k', 'Aeon'], ['netflix 260k', 'Netflix']]) {
    assert.equal(parseEntry(t, { now: NOW2 }).place, p, t);
  }
});
check('2.1 phụ lục: gắn người cho Bin, cho uyên, cả nhà; mục tiêu quỹ du học', () => {
  assert.equal(parseEntry('mua sách cho Bin 120k', { now: NOW2, members: M }).forWho, 'c2');
  assert.equal(parseEntry('mua váy cho uyên 300k', { now: NOW2, members: M }).forWho, 'c1');
  assert.equal(parseEntry('đi ăn cả nhà 900k', { now: NOW2, members: M }).forWho, 'ca-nha');
  assert.equal(parseEntry('góp quỹ du học 5 triệu', { now: NOW2, goals: G }).goalId, 'g1');
});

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

/* ---------- 2.2: hạng mục ẩn không được đoán ---------- */
import { DEFAULT_CATEGORIES as DC22 } from '../js/data/presets.js';
check('2.2: hạng mục ẩn không được đoán (cắt tóc → không vào Làm đẹp khi đã ẩn)', () => {
  assert.equal(parseEntry('cắt tóc 80k', { now: NOW }).categoryId, 'lam-dep');
  const cats = DC22.map((c) => (c.id === 'lam-dep' ? { ...c, hidden: true } : c));
  assert.notEqual(parseEntry('cắt tóc 80k', { now: NOW, categories: cats }).categoryId, 'lam-dep');
  const pet = [...DC22, { id: 'thu-cung', name: 'Thú cưng', icon: '🐶', kind: 'chi', keywords: ['pate', 'cát mèo'] }];
  assert.equal(parseEntry('mua cát mèo 120k', { now: NOW, categories: pet }).categoryId, 'thu-cung');
});


/* ---------- Nhiều nguồn thu (INCOME_SCHEDULE_SPEC 2.7): giữ người nhận khoản thu ---------- */
const MI = [{ id: 'me', name: 'Li', relation: 'ban-than', isSelf: true, aliases: [] }, { id: 'h', name: 'anh Tuấn', relation: 'vo-chong', aliases: ['tuấn', 'anh tuấn'] }, { id: 'c1', name: 'Uyên', relation: 'con', aliases: ['uyên'] }];
const inc = (text, exp) => check(`thu: parseEntry("${text}")`, () => {
  const r = parseEntry(text, { now: NOW, members: MI });
  for (const [k, v] of Object.entries(exp)) assert.deepEqual(r[k], v, `${k}: nhận ${JSON.stringify(r[k])}, cần ${JSON.stringify(v)}`);
});
inc('lương anh Tuấn về 20tr', { type: 'thu', categoryId: 'luong', amount: 20000000, forWho: 'h' });
inc('chồng nhận thưởng 20 triệu', { type: 'thu', categoryId: 'luong', forWho: 'h' });
inc('lương của chồng 20tr', { type: 'thu', forWho: 'h' });
inc('thưởng tết của anh Tuấn 20 triệu', { type: 'thu', categoryId: 'luong', forWho: 'h' });
inc('lương tôi về 25tr', { type: 'thu', forWho: 'me' });
inc('nhận lương 20 triệu', { type: 'thu', forWho: null });
// người cho/gửi không phải người nhận (giữ hành vi cũ)
inc('anh Tuấn chuyển cho 10 triệu tiền chợ', { type: 'thu', forWho: null, fromWho: 'h' });
inc('Uyên gửi 1 triệu', { type: 'thu', forWho: null, fromWho: 'c1' });
inc('mẹ cho 2 triệu', { type: 'thu', forWho: null });

/* ---------- Gõ chỉ một con số: không lấy số làm ghi chú, không đoán hạng mục ---------- */
for (const t of ['10000000', '10.000.000', '10 000 000', '10000000đ', '  2500000 ', '200']) {
  check(`chỉ con số "${t}" → note rỗng, categoryId null, missing có category`, () => {
    const r = parseEntry(t, { now: NOW });
    assert.equal(r.note, ''); assert.equal(r.categoryId, null); assert.ok(r.missing.includes('category'), JSON.stringify(r.missing));
    assert.deepEqual(r.categoryCandidates, []);
  });
}
check('"10 000 000" là 10 triệu; "2 700k" vẫn là 700k (không gộp khi có đơn vị)', () => {
  assert.equal(parseEntry('10 000 000', { now: NOW }).amount, 10000000);
  assert.equal(parseEntry('tiền nhà 6 500 000', { now: NOW }).amount, 6500000);
  assert.equal(parseEntry('mua 2 700k', { now: NOW }).amount, 700000);
});
check('số rất dài (bị coi là số tài khoản) không thành ghi chú', () => {
  assert.equal(parseEntry('1000000000', { now: NOW }).note, '');
});
/* ---------- Thu nhập V2 (INCOME_V2_CB_SPEC §3.3, AC-V10) ---------- */
const v2 = (text, exp) => check(`V2: parseEntry("${text}")`, () => {
  const r = parseEntry(text, { now: new Date(2027, 2, 31, 10, 0), members: MI });
  for (const [k, v] of Object.entries(exp)) assert.deepEqual(r[k], v, `${k}: nhận ${JSON.stringify(r[k])}, cần ${JSON.stringify(v)}\n   kết quả: ${JSON.stringify(r)}`);
});
v2('nhận thưởng quý 15 triệu', { type: 'thu', amount: 15000000, categoryId: 'luong', incomeKindHint: 'thuong-quy', ticker: null });
v2('lương tháng 13 của chồng 20 triệu', { type: 'thu', amount: 20000000, incomeKindHint: 'luong-13', forWho: 'h' });
v2('thưởng Tết 25 triệu', { type: 'thu', amount: 25000000, incomeKindHint: 'thuong-tet' });
v2('hoa hồng tháng này 7 triệu', { type: 'thu', amount: 7000000, incomeKindHint: 'hoa-hong' });
v2('tiền lời bán hàng online 4 triệu', { type: 'thu', amount: 4000000, incomeKindHint: 'kinh-doanh' });
v2('lợi nhuận shop 4tr', { type: 'thu', amount: 4000000, incomeKindHint: 'kinh-doanh' });
v2('lãi tiết kiệm 2tr3', { type: 'thu', amount: 2300000, categoryId: 'dau-tu-thu', incomeKindHint: 'lai-tiet-kiem' });
v2('cổ tức FPT 1tr2', { type: 'thu', amount: 1200000, categoryId: 'dau-tu-thu', incomeKindHint: 'co-tuc', ticker: 'FPT' });
v2('bán cổ phiếu lãi 5 triệu', { type: 'thu', amount: 5000000, incomeKindHint: 'lai-dau-tu', needsSplit: false });
v2('chốt lời coin 3 triệu', { type: 'thu', amount: 3000000, incomeKindHint: 'lai-dau-tu', needsSplit: false });
v2('bán cổ phiếu được 50 triệu', { type: 'thu', amount: 50000000, incomeKindHint: 'lai-dau-tu', needsSplit: true });
v2('bán cổ phiếu lỗ 2 triệu', { type: null, amount: 2000000, loss: true, categoryId: null });
v2('sổ tiết kiệm đáo hạn 512 triệu', { type: 'chuyen', amount: 512000000, incomeKindHint: 'lai-tiet-kiem', principal: null, categoryId: null, missing: [] });
v2('tất toán sổ 512tr', { type: 'chuyen', amount: 512000000, incomeKindHint: 'lai-tiet-kiem', principal: null });
// thêm: các loại thưởng, không dấu, không làm lệch câu cũ
v2('thưởng nửa năm 30tr', { type: 'thu', incomeKindHint: 'thuong-nua-nam' });
v2('thưởng KPI 40 triệu', { type: 'thu', incomeKindHint: 'thuong-kpi' });
v2('thưởng dự án 10tr', { type: 'thu', incomeKindHint: 'thuong-du-an' });
v2('thưởng doanh số 3tr', { type: 'thu', incomeKindHint: 'hoa-hong' });
v2('nhan thuong quy 15 trieu', { type: 'thu', amount: 15000000, incomeKindHint: 'thuong-quy' });
v2('so tiet kiem dao han 512 trieu', { type: 'chuyen', amount: 512000000 });
v2('cổ tức của VNM 3 triệu', { ticker: 'VNM', incomeKindHint: 'co-tuc' });
v2('nhận lương 25 triệu', { type: 'thu', incomeKindHint: null });
v2('trả lãi ngân hàng 3 triệu', { type: 'chi', incomeKindHint: null });
v2('tự thưởng đi spa 800k', { incomeKindHint: null });
v2('rút tiết kiệm 10 triệu', { type: null, incomeKindHint: null });
v2('ăn phở 45k', { type: 'chi', incomeKindHint: null, loss: false, needsSplit: false });

console.log(`\nParser: ${pass} đạt, ${fail} trượt (tổng ${pass + fail})`);
process.exit(fail ? 1 : 0);
