// Dữ liệu mặc định: hạng mục, nguồn tiền, công thức mẫu, loại mục tiêu.
// Từ khóa viết thường, có dấu; parser tự so khớp cả bản bỏ dấu.
import { gapMonths, normalize as normalizeSchedule, perMonth as schPerMonth, isMonthly as schIsMonthly, amountAt as schAmountAt } from '../schedule.js';

export const DEFAULT_CATEGORIES = [
  // ---- CHI ----
  { id: 'an-uong', name: 'Ăn uống', icon: '🍜', kind: 'chi', keywords: ['ăn', 'cơm', 'phở', 'bún', 'cà phê', 'cafe', 'cf', 'highland', 'highlands', 'phúc long', 'katinat', 'cộng cà phê', 'mì cay', 'pizza', 'gà rán', 'kfc', 'lotteria', 'trà sữa', 'nhà hàng', 'quán', 'ăn sáng', 'ăn trưa', 'ăn tối', 'đồ ăn', 'grabfood', 'shopeefood', 'bánh', 'nước uống', 'lẩu', 'nướng', 'bia', 'nhậu', 'cơm trưa', 'bún chả', 'trà', 'sinh tố', 'ăn vặt', 'xôi', 'cháo', 'miến', 'hủ tiếu', 'bánh cuốn', 'chè', 'ốc', 'nước mía', 'trà chanh'] },
  { id: 'di-cho', name: 'Đi chợ, siêu thị', icon: '🛒', kind: 'chi', keywords: ['đi chợ', 'chợ', 'siêu thị', 'thịt', 'rau', 'cá', 'trứng', 'gạo', 'winmart', 'bách hóa xanh', 'coopmart', 'thực phẩm'] },
  { id: 'nha-cua', name: 'Nhà cửa', icon: '🏠', kind: 'chi', keywords: ['tiền nhà', 'thuê nhà', 'phòng', 'sửa nhà', 'đồ gia dụng', 'nội thất', 'phí dịch vụ', 'phí quản lý', 'chung cư', 'giúp việc', 'osin', 'dọn nhà', 'giặt đồ', 'giặt là', 'sửa ti vi', 'sửa tivi', 'sửa điều hòa', 'sửa máy giặt', 'sửa tủ lạnh', 'thợ'] },
  { id: 'hoa-don', name: 'Điện, nước, internet', icon: '💡', kind: 'chi', keywords: ['tiền điện', 'điện', 'tiền nước', 'nước sạch', 'internet', 'wifi', 'mạng', 'cước', 'cước điện thoại', 'nạp điện thoại', 'nạp tiền điện thoại', 'gas', 'truyền hình', '4g', '5g', 'data', 'gói cước', 'nạp 4g'] },
  { id: 'di-lai', name: 'Đi lại', icon: '🛵', kind: 'chi', keywords: ['xăng', 'grab', 'taxi', 'xe ôm', 'be', 'gửi xe', 'vé xe', 'bus', 'xe buýt', 'sửa xe', 'rửa xe', 'vé tàu', 'vé máy bay', 'thu phí', 'vetc', 'máy bay', 'đổ xăng', 'gửi xe tháng'] },
  { id: 'con-cai', name: 'Con cái', icon: '🧒', kind: 'chi', keywords: ['con', 'học phí', 'cho con', 'sữa', 'bỉm', 'đồ chơi', 'quỹ lớp', 'học thêm', 'trường'] },
  { id: 'bao-hiem', name: 'Bảo hiểm', icon: '🛡️', kind: 'chi', keywords: ['bảo hiểm', 'bhyt', 'bhxh', 'bảo hiểm y tế', 'bảo hiểm nhân thọ', 'prudential', 'manulife', 'aia', 'bảo việt'] },
  { id: 'suc-khoe', name: 'Sức khỏe', icon: '💊', kind: 'chi', keywords: ['thuốc', 'khám', 'bệnh viện', 'nha khoa', 'xét nghiệm', 'phòng khám', 'vitamin', 'gym', 'yoga', 'thể thao', 'răng', 'khám răng', 'nhổ răng', 'mắt kính'] },
  { id: 'hoc-tap', name: 'Học tập, phát triển', icon: '📚', kind: 'chi', keywords: ['sách', 'khóa học', 'học', 'lớp', 'tiếng anh', 'tiếng trung', 'hội thảo', 'workshop', 'udemy', 'coursera'] },
  { id: 'mua-sam', name: 'Mua sắm', icon: '🛍️', kind: 'chi', keywords: ['quần áo', 'giày', 'túi', 'shopee', 'sopi', 'shoppe', 'lazada', 'tiki', 'tiktok shop', 'mua', 'son', 'đồ', 'áo', 'quần', 'điện thoại mới', 'laptop'] },
  { id: 'giai-tri', name: 'Giải trí, du lịch', icon: '🎬', kind: 'chi', keywords: ['phim', 'xem phim', 'du lịch', 'khách sạn', 'karaoke', 'netflix', 'spotify', 'youtube', 'game', 'vé', 'đi chơi', 'resort', 'bar', 'pub', 'bi-a', 'bida', 'bi a'] },
  { id: 'hieu-hi', name: 'Hiếu hỉ, biếu tặng', icon: '🎁', kind: 'chi', keywords: ['đám cưới', 'mừng cưới', 'đám hiếu', 'phúng viếng', 'sinh nhật', 'quà', 'biếu', 'mừng', 'lì xì', 'tặng', 'viếng', 'đám ma', 'đám tang', 'phúng', 'tân gia', 'thôi nôi', 'đầy tháng'] },
  { id: 'tu-thien', name: 'Từ thiện, cho đi', icon: '🤲', kind: 'chi', keywords: ['từ thiện', 'ủng hộ', 'quyên góp', 'công đức', 'chùa', 'cúng dường', 'giúp đỡ'] },
  { id: 'tiet-kiem', name: 'Tiết kiệm, đầu tư', icon: '🐷', kind: 'chi', keywords: ['tiết kiệm', 'gửi tiết kiệm', 'đầu tư', 'chứng chỉ quỹ', 'vàng', 'cổ phiếu', 'tích lũy', 'quỹ hưu', 'gửi tk', 'mua vàng'] },
  { id: 'tho-cung', name: 'Thờ cúng, lễ, giỗ', icon: '🕯️', kind: 'chi', keywords: ['giỗ', 'đồ lễ', 'rằm', 'mùng một', 'mồng một', 'thắp hương', 'hương hoa', 'vàng mã', 'cúng', 'lễ chùa', 'ông công ông táo'] },
  { id: 'phung-duong', name: 'Phụng dưỡng bố mẹ', icon: '👵', kind: 'chi', keywords: ['phụng dưỡng', 'biếu bố', 'biếu mẹ', 'biếu bố mẹ', 'gửi về cho mẹ', 'gửi về cho bố', 'gửi bố mẹ', 'tiền cho bố mẹ', 'biếu ông bà'] },
  { id: 'lam-dep', name: 'Làm đẹp, cá nhân', icon: '💇', kind: 'chi', keywords: ['cắt tóc', 'gội đầu', 'làm tóc', 'spa', 'nail', 'làm móng', 'mỹ phẩm'] },
  { id: 'tra-no', name: 'Trả nợ, trả góp', icon: '💳', kind: 'chi', keywords: ['trả nợ', 'trả góp', 'thẻ tín dụng', 'khoản vay', 'lãi vay', 'trả tiền vay', 'trả góp xe', 'góp'] },
  { id: 'khac-chi', name: 'Chi khác', icon: '📦', kind: 'chi', keywords: [] },
  // ---- THU ----
  { id: 'luong', name: 'Lương', icon: '💼', kind: 'thu', keywords: ['lương', 'nhận lương', 'tiền lương', 'thưởng', 'lương tháng'] },
  { id: 'thu-them', name: 'Thu nhập thêm', icon: '✨', kind: 'thu', keywords: ['làm thêm', 'freelance', 'bán hàng', 'hoa hồng', 'tiền dạy', 'nhuận bút', 'dự án', 'bán đồ', 'thanh lý', 'tiền về'] },
  { id: 'dau-tu-thu', name: 'Lãi, cổ tức', icon: '📈', kind: 'thu', keywords: ['lãi', 'cổ tức', 'lãi tiết kiệm', 'tiền lãi', 'lợi nhuận'] },
  { id: 'duoc-cho', name: 'Được cho, tặng', icon: '💝', kind: 'thu', keywords: ['được cho', 'được tặng', 'mừng tuổi', 'lì xì', 'bố mẹ cho', 'hoàn tiền', 'cashback', 'mẹ cho', 'bố cho', 'ba cho', 'ông bà cho'] },
  { id: 'khac-thu', name: 'Thu khác', icon: '🪙', kind: 'thu', keywords: [] },
];

export const DEFAULT_SOURCES = [
  { id: 'tien-mat', name: 'Tiền mặt', icon: '💵' },
  { id: 'ngan-hang', name: 'Tài khoản ngân hàng', icon: '🏦' },
  { id: 'vi-dien-tu', name: 'Ví điện tử', icon: '📱' },
  { id: 'the-tin-dung', name: 'Thẻ tín dụng', icon: '💳' },
];

// Công thức mẫu nổi tiếng — chỉ là GỢI Ý, người dùng tự chỉnh hoặc tự tạo công thức riêng.
export const PRESET_FORMULAS = [
  {
    id: 'preset-6-hu', name: '6 chiếc hũ', author: 'T. Harv Eker', builtin: true, goalType: 'tu-do',
    description: 'Chia thu nhập vào 6 hũ: thiết yếu, tự do tài chính, giáo dục, tiết kiệm dài hạn, hưởng thụ, cho đi.',
    buckets: [
      { id: 'nec', name: 'Thiết yếu', icon: '🏠', color: 'b1', mode: 'percent', value: 55, categoryIds: ['an-uong', 'di-cho', 'nha-cua', 'hoa-don', 'tho-cung', 'phung-duong', 'di-lai', 'con-cai', 'bao-hiem', 'suc-khoe', 'tra-no', 'khac-chi'] },
      { id: 'ffa', name: 'Tự do tài chính', icon: '🌱', color: 'b2', mode: 'percent', value: 10, categoryIds: ['tiet-kiem'] },
      { id: 'edu', name: 'Giáo dục', icon: '📚', color: 'b3', mode: 'percent', value: 10, categoryIds: ['hoc-tap'] },
      { id: 'ltss', name: 'Tiết kiệm dài hạn', icon: '🐷', color: 'b4', mode: 'percent', value: 10, categoryIds: [] },
      { id: 'play', name: 'Hưởng thụ', icon: '🎉', color: 'b5', mode: 'percent', value: 10, categoryIds: ['giai-tri', 'mua-sam', 'lam-dep'] },
      { id: 'give', name: 'Cho đi', icon: '🤲', color: 'b6', mode: 'percent', value: 5, categoryIds: ['tu-thien', 'hieu-hi'] },
    ],
  },
  {
    id: 'preset-50-30-20', name: '50/30/20', author: 'Elizabeth Warren', builtin: true, goalType: 'tu-do',
    description: '50% nhu cầu thiết yếu, 30% mong muốn, 20% tiết kiệm và trả nợ. Đơn giản, dễ bắt đầu.',
    buckets: [
      { id: 'needs', name: 'Nhu cầu', icon: '🏠', color: 'b1', mode: 'percent', value: 50, categoryIds: ['an-uong', 'di-cho', 'nha-cua', 'hoa-don', 'tho-cung', 'phung-duong', 'di-lai', 'con-cai', 'bao-hiem', 'suc-khoe', 'khac-chi'] },
      { id: 'wants', name: 'Mong muốn', icon: '🎈', color: 'b5', mode: 'percent', value: 30, categoryIds: ['giai-tri', 'mua-sam', 'lam-dep', 'hoc-tap', 'hieu-hi', 'tu-thien'] },
      { id: 'save', name: 'Tiết kiệm & trả nợ', icon: '🐷', color: 'b2', mode: 'percent', value: 20, categoryIds: ['tiet-kiem', 'tra-no'] },
    ],
  },
  {
    id: 'preset-70-20-10', name: '70/20/10', author: 'Phổ biến', builtin: true, goalType: 'tu-do',
    description: '70% chi tiêu sinh hoạt, 20% tiết kiệm và đầu tư, 10% trả nợ hoặc cho đi.',
    buckets: [
      { id: 'live', name: 'Sinh hoạt', icon: '🏠', color: 'b1', mode: 'percent', value: 70, categoryIds: ['an-uong', 'di-cho', 'nha-cua', 'hoa-don', 'tho-cung', 'phung-duong', 'lam-dep', 'di-lai', 'con-cai', 'bao-hiem', 'suc-khoe', 'hoc-tap', 'mua-sam', 'giai-tri', 'khac-chi'] },
      { id: 'grow', name: 'Tiết kiệm & đầu tư', icon: '🌱', color: 'b2', mode: 'percent', value: 20, categoryIds: ['tiet-kiem'] },
      { id: 'give', name: 'Trả nợ & cho đi', icon: '🤲', color: 'b6', mode: 'percent', value: 10, categoryIds: ['tra-no', 'tu-thien', 'hieu-hi'] },
    ],
  },
  {
    id: 'preset-kakeibo', name: 'Kakeibo (Nhật Bản)', author: 'Hani Motoko', builtin: true, goalType: 'tu-do',
    description: 'Phương pháp ghi chép của Nhật: 4 nhóm thiết yếu, tùy chọn, văn hóa, phát sinh — cuối tháng tự hỏi mình đã tiêu đúng chưa.',
    buckets: [
      { id: 'survival', name: 'Thiết yếu', icon: '🍚', color: 'b1', mode: 'percent', value: 50, categoryIds: ['an-uong', 'di-cho', 'nha-cua', 'hoa-don', 'tho-cung', 'phung-duong', 'di-lai', 'con-cai', 'bao-hiem', 'suc-khoe', 'tra-no'] },
      { id: 'optional', name: 'Tùy chọn', icon: '🛍️', color: 'b5', mode: 'percent', value: 20, categoryIds: ['mua-sam', 'giai-tri', 'lam-dep'] },
      { id: 'culture', name: 'Văn hóa', icon: '📚', color: 'b3', mode: 'percent', value: 10, categoryIds: ['hoc-tap'] },
      { id: 'extra', name: 'Phát sinh', icon: '⚡', color: 'b6', mode: 'percent', value: 5, categoryIds: ['hieu-hi', 'tu-thien', 'khac-chi'] },
      { id: 'savings', name: 'Để dành', icon: '🐷', color: 'b2', mode: 'percent', value: 15, categoryIds: ['tiet-kiem'] },
    ],
  },
];

export const GOAL_TYPES = [
  { id: 'nghi-huu', name: 'Nghỉ hưu', icon: '🌅', hint: 'Tích lũy đủ để sống thoải mái khi không còn đi làm' },
  { id: 'mua-nha', name: 'Mua nhà', icon: '🏡', hint: 'Đủ tiền trả trước và khả năng trả góp' },
  { id: 'du-hoc', name: 'Du học', icon: '🎓', hint: 'Học phí, sinh hoạt phí và dự phòng cho bản thân hoặc con' },
  { id: 'quy-du-phong', name: 'Quỹ dự phòng', icon: '🛟', hint: 'Đủ sống 3–6 tháng nếu có biến cố' },
  { id: 'mua-xe', name: 'Mua xe', icon: '🚗', hint: 'Tiền mua xe và chi phí nuôi xe' },
  { id: 'tu-do', name: 'Chi tiêu cân đối', icon: '⚖️', hint: 'Chưa có mục tiêu lớn, chỉ muốn tiêu hợp lý' },
];

export const BUCKET_COLORS = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6', 'b7', 'b8'];

// ======================================================================
// Bản 2 — hằng số dùng chung (Gói A sở hữu; Gói B, C chỉ import). Xem docs/PRODUCT_V2.md mục 6.4.
// ======================================================================

export const RELATIONS = [
  { id: 'ban-than', name: 'Bản thân', icon: '🙂', words: ['mình', 'tôi', 'tớ', 'tui', 'bản thân'] },
  { id: 'vo-chong', name: 'Vợ/chồng', icon: '💑', words: ['vợ', 'chồng', 'ông xã', 'bà xã', 'anh nhà', 'nhà mình'] },
  { id: 'con', name: 'Con', icon: '🧒', words: ['con', 'bé', 'cu', 'con gái', 'con trai'] },
  { id: 'bo-me', name: 'Bố mẹ', icon: '👵', words: ['bố', 'mẹ', 'ba', 'má', 'bố mẹ', 'ba mẹ', 'bố mẹ chồng', 'bố mẹ vợ', 'ông bà nội', 'ông bà ngoại'] },
  { id: 'ong-ba', name: 'Ông bà', icon: '🧓', words: ['ông', 'bà', 'ông bà'] },
  { id: 'anh-chi-em', name: 'Anh chị em', icon: '🧑‍🤝‍🧑', words: ['anh', 'chị', 'em', 'anh trai', 'chị gái', 'em gái', 'em trai'] },
  { id: 'khac', name: 'Khác', icon: '👤', words: [] },
];

export const NECESSITY = [
  { id: 'thiet-yeu', name: 'Thiết yếu', icon: '🟢', hint: 'Không chi thì ảnh hưởng cuộc sống' },
  { id: 'nen-co', name: 'Nên có', icon: '🔵', hint: 'Có ích, cắt được khi cần' },
  { id: 'mong-muon', name: 'Mong muốn', icon: '🟡', hint: 'Cho vui, cho thích' },
  { id: 'boc-dong', name: 'Bốc đồng', icon: '🔴', hint: 'Không định mua mà vẫn mua' },
];

export const MOODS = [
  { id: 'vui', name: 'Vui', icon: '😊' },
  { id: 'binh-thuong', name: 'Bình thường', icon: '😐' },
  { id: 'met', name: 'Mệt, căng thẳng', icon: '😮‍💨' },
  { id: 'buon', name: 'Buồn, chán', icon: '😔' },
  { id: 'tu-thuong', name: 'Tự thưởng', icon: '🎁' },
  { id: 'khuyen-mai', name: 'Khuyến mãi', icon: '🏷️' },
];

/** necessity, fixed, forWho mặc định theo hạng mục. forWho: 'ca-nha'|'me'|'child'|'khac'|null ('child' = con duy nhất nếu chỉ có 1 con). */
export const CATEGORY_DEFAULTS = {
  'an-uong': { necessity: 'nen-co', fixed: false, forWho: 'me' },
  'di-cho': { necessity: 'thiet-yeu', fixed: false, forWho: 'ca-nha' },
  'nha-cua': { necessity: 'thiet-yeu', fixed: true, forWho: 'ca-nha' },
  'hoa-don': { necessity: 'thiet-yeu', fixed: true, forWho: 'ca-nha' },
  'di-lai': { necessity: 'thiet-yeu', fixed: false, forWho: 'me' },
  'con-cai': { necessity: 'thiet-yeu', fixed: false, forWho: 'child' },
  'bao-hiem': { necessity: 'thiet-yeu', fixed: true, forWho: null },
  'suc-khoe': { necessity: 'thiet-yeu', fixed: false, forWho: 'me' },
  'hoc-tap': { necessity: 'nen-co', fixed: false, forWho: 'me' },
  'mua-sam': { necessity: 'mong-muon', fixed: false, forWho: 'me' },
  'giai-tri': { necessity: 'mong-muon', fixed: false, forWho: 'me' },
  'hieu-hi': { necessity: 'nen-co', fixed: false, forWho: 'khac' },
  'tu-thien': { necessity: 'nen-co', fixed: false, forWho: 'khac' },
  'tiet-kiem': { necessity: null, fixed: false, forWho: null },
  'tra-no': { necessity: 'thiet-yeu', fixed: true, forWho: null },
  'tho-cung': { necessity: 'thiet-yeu', fixed: false, forWho: 'ca-nha' },
  'phung-duong': { necessity: 'thiet-yeu', fixed: false, forWho: null },
  'lam-dep': { necessity: 'mong-muon', fixed: false, forWho: 'me' },
  'khac-chi': { necessity: null, fixed: false, forWho: null },
};

/** Ghi đè mức cần thiết theo từ khóa trong ghi chú (so bỏ dấu). */
export const NECESSITY_KEYWORDS = {
  'mong-muon': ['trà sữa', 'cà phê', 'cafe', 'nhậu', 'bia', 'lẩu', 'nướng', 'ăn vặt', 'đồ chơi', 'netflix', 'spotify', 'game'],
  'thiet-yeu': ['cơm trưa', 'ăn sáng', 'thuốc', 'học phí', 'sữa', 'bỉm', 'xăng', 'gạo'],
  'nen-co': ['grab', 'taxi', 'gym', 'yoga', 'khóa học', 'sách'],
};

export const FIXED_CATS = ['nha-cua', 'hoa-don', 'bao-hiem', 'tra-no'];
export const ASK_WHO_CATS = ['mua-sam', 'suc-khoe', 'hoc-tap', 'giai-tri', 'con-cai'];
export const LIKELY_RECURRING_CATS = ['hoa-don', 'bao-hiem', 'nha-cua', 'tra-no'];
/** Hạng mục "mơ hồ" — hỏi mức cần thiết khi chưa có luật học. */
export const VAGUE_NECESSITY_CATS = ['an-uong', 'mua-sam', 'khac-chi'];

export const KNOWN_PLACES = ['Winmart', 'WinMart+', 'Bách Hóa Xanh', 'Co.op Mart', 'Aeon', 'Lotte Mart', 'Big C', 'GO!', 'Circle K',
  'Highlands', 'Phúc Long', 'Starbucks', 'The Coffee House', 'Katinat', 'Shopee', 'Lazada', 'Tiki', 'TikTok Shop',
  'Grab', 'Be', 'Xanh SM', 'Long Châu', 'Pharmacity', 'An Khang', 'Điện Máy Xanh', 'Thế Giới Di Động', 'FPT Shop',
  'Vinmec', 'Netflix', 'Spotify', 'YouTube', 'Google One', 'iCloud', 'CGV', 'Lotte Cinema', 'MoMo', 'ZaloPay'];

export const SUBSCRIPTION_HINTS = ['netflix', 'spotify', 'youtube premium', 'google one', 'icloud', 'apple music', 'chatgpt', 'claude', 'fpt play', 'vieon', 'k+'];

/** Chip ở bước khởi tạo 6. multi: nhóm có thể có nhiều hợp đồng/khoản riêng (INCOME_SCHEDULE_SPEC §3.3). */
export const COMMON_FIXED = [
  { id: 'tien-nha', name: 'Tiền nhà', icon: '🏠', categoryId: 'nha-cua', kind: 'bill', defaultDay: 5 },
  { id: 'dien', name: 'Điện', icon: '💡', categoryId: 'hoa-don', kind: 'bill', defaultDay: 15, amountVaries: true },
  { id: 'nuoc', name: 'Nước', icon: '🚰', categoryId: 'hoa-don', kind: 'bill', defaultDay: 15, amountVaries: true },
  { id: 'internet', name: 'Internet', icon: '🌐', categoryId: 'hoa-don', kind: 'bill', defaultDay: 10 },
  { id: 'dien-thoai', name: 'Điện thoại', icon: '📱', categoryId: 'hoa-don', kind: 'bill', defaultDay: 10, multi: true },
  // defaultFreq (2.2, hội đồng R3): học phí mặc định đóng theo kỳ, bảo hiểm theo năm, còn lại hằng tháng
  { id: 'hoc-phi', name: 'Học phí', icon: '🎒', categoryId: 'con-cai', kind: 'bill', defaultDay: 10, defaultFreq: 'ky', multi: true },
  { id: 'bao-hiem', name: 'Bảo hiểm', icon: '🛡️', categoryId: 'bao-hiem', kind: 'insurance', defaultDay: 1, defaultFreq: 'year', multi: true },
  { id: 'tra-gop', name: 'Trả góp', icon: '💳', categoryId: 'tra-no', kind: 'debt', defaultDay: 25, multi: true },
  { id: 'gui-xe', name: 'Gửi xe', icon: '🅿️', categoryId: 'di-lai', kind: 'bill', defaultDay: 1, multi: true },
  { id: 'giup-viec', name: 'Giúp việc', icon: '🧹', categoryId: 'nha-cua', kind: 'bill', defaultDay: 1 },
  { id: 'hoc-them', name: 'Học thêm', icon: '📝', categoryId: 'con-cai', kind: 'bill', defaultDay: 5 },
  { id: 'bieu-bo-me', name: 'Biếu bố mẹ', icon: '👵', categoryId: 'phung-duong', kind: 'bill', defaultDay: 10 },
  { id: 'phi-chung-cu', name: 'Phí chung cư', icon: '🏢', categoryId: 'nha-cua', kind: 'bill', defaultDay: 10 },
  { id: 'gas', name: 'Gas', icon: '🔥', categoryId: 'hoa-don', kind: 'bill', defaultDay: 15, amountVaries: true },
  { id: 'sua-bim', name: 'Sữa bỉm', icon: '🍼', categoryId: 'con-cai', kind: 'bill', defaultDay: 1, amountVaries: true },
  { id: 'quy-tet', name: 'Quỹ Tết', icon: '🧧', categoryId: 'hieu-hi', kind: 'bill', defaultDay: 1 },
];

/** Đơn giá giả định tham khảo cho suggestBudgets — người dùng sửa được. */
export const HABIT_PRICES = { meal: 60000, coffee: 35000, motorbikeMonth: 300000, eventGift: 500000 };

/** Loại ví (Account.kind). spendable mặc định = true trừ tiết kiệm / đầu tư. */
export const ACCOUNT_KINDS = [
  { id: 'tien-mat', name: 'Tiền mặt', icon: '💵' },
  { id: 'ngan-hang', name: 'Ngân hàng', icon: '🏦' },
  { id: 'vi-dien-tu', name: 'Ví điện tử', icon: '📱' },
  { id: 'the-tin-dung', name: 'Thẻ tín dụng', icon: '💳' },
  { id: 'tiet-kiem', name: 'Sổ tiết kiệm', icon: '🐷' },
  { id: 'dau-tu', name: 'Đầu tư', icon: '📈' },
  { id: 'khac', name: 'Khác', icon: '👛' },
];

/** Chu kỳ lặp lại (Recurring.freq) — nhãn hiển thị. */
export const FREQS = [
  { id: 'week', name: 'Hằng tuần' },
  { id: 'month', name: 'Hằng tháng' },
  { id: 'quarter', name: 'Hằng quý' },
  { id: 'year', name: 'Hằng năm' },
  { id: 'months', name: 'Theo tháng' },
  { id: 'once', name: 'Một lần' },
];

// ======================================================================
// Đợt sửa 2.1 — hợp đồng H1, H2 (docs/qa/ACCEPTANCE.md mục 3.5). Gói A sở hữu; B, C import.
// ======================================================================

export const TX_TYPES = ['chi', 'thu', 'de-danh', 'chuyen', 'dieu-chinh'];
export const TX_TYPE_LABEL = { chi: 'Khoản chi', thu: 'Khoản thu', 'de-danh': 'Để dành', chuyen: 'Chuyển ví', 'dieu-chinh': 'Điều chỉnh' };
/** Để dành: loại mới, hoặc dữ liệu cũ chi + tiet-kiem. */
export const isSaving = (t) => !!t && (t.type === 'de-danh' || (t.type === 'chi' && t.categoryId === 'tiet-kiem'));
/** Thu nhập thật: bỏ tiền người khác trả lại khi chia tiền. */
export const isRealIncome = (t) => !!t && t.type === 'thu' && !t.settlesTxId;
/** Chi tiêu thật (tiêu xài). */
export const isConsume = (t) => !!t && t.type === 'chi' && t.categoryId !== 'tiet-kiem';
/**
 * Số tháng chia đều của một giao dịch (H2). recurrings: mảng Recurring để tra theo recurringId.
 * Lịch 'months' (học phí T8 và T1): số tháng từ hạn này tới hạn kế (T8→T1 = 5, T1→T8 = 7); 'once' = 1 (schedule.gapMonths).
 */
export function spreadMonthsOf(t, recurrings = []) {
  const n = Number(t?.spreadMonths);
  if (Number.isInteger(n) && n >= 2 && n <= 24) return n;
  const r = t?.recurringId ? (recurrings || []).find((x) => x.id === t.recurringId) : null;
  if (!r) return 1;
  return gapMonths(r, t.recurringDue || t.date || null);
}
/** Phần của giao dịch tính vào tháng ym ('YYYY-MM'). eff: hàm số tiền hiệu lực (split). */
export function monthShare(t, ym, { recurrings = [], eff = (x) => Number(x.amount) || 0 } = {}) {
  if (!t?.date) return 0;
  const n = spreadMonthsOf(t, recurrings);
  const [y0, m0] = t.date.slice(0, 7).split('-').map(Number);
  const [y1, m1] = ym.split('-').map(Number);
  const k = (y1 * 12 + m1) - (y0 * 12 + m0);
  return k >= 0 && k < n ? eff(t) / n : 0;
}
/** Hạng mục hay đóng theo kỳ/năm — capture hiện chip "Đóng cho: 1 · 3 · 6 · 12 tháng" khi số tiền ≥ 2tr (H2). */
export const SPREAD_HINT_CATS = ['bao-hiem', 'con-cai', 'hoc-tap', 'nha-cua', 'giai-tri'];
/** Hạng mục mới đợt 2.1 (H5) — ensureShape bổ sung cho dữ liệu cũ. */
export const NEW_CATS_V21 = ['tho-cung', 'phung-duong', 'lam-dep'];

// ======================================================================
// Nhiều nguồn thu, lịch đóng riêng từng khoản (docs/ba/INCOME_SCHEDULE_SPEC.md §2.3, §3.1, §4.4). Gói A sở hữu.
// ======================================================================

/**
 * Loại thu nhập V2 (docs/ba/INCOME_V2_CB_SPEC.md §1.2). legacy = `kind` bản cũ (mã cũ vẫn đọc được). sched = lịch mặc định khi tạo mới.
 * day null với khoản thu = tính vào cuối tháng.
 *  group: 'luong'|'thuong'|'dau-tu'|'kinh-doanh' · nature: 'co-dinh'|'bien-dong'|'bat-dinh' (suy ra, không lưu)
 *  certainty: mức chắc chắn mặc định · inBase: true | false | 'floor' (chỉ phần thấp nhất vào nền khi người dùng bật)
 *  basis: cách tính số tiền mặc định · askMonth: bắt chạm tháng nhận · hint: 1 câu dưới ô số tiền · hidden: không có trong lưới chọn
 *  tetMonth: tháng mặc định = tháng chứa (mùng 1 Tết − 10 ngày) · fromAsset: sinh từ sổ tiết kiệm · noForecast: không dự báo
 */
export const BONUS_HINT = 'Tháng nhận thưởng thường bị khấu trừ thuế thu nhập cá nhân nhiều hơn nên thực nhận có thể thấp hơn đáng kể. Nhập số về tài khoản, gần đúng là được.';
const IK = (id, name, icon, group, o = {}) => ({ id, name, icon, group, categoryId: 'luong', legacy: 'luong', variable: false, nature: 'co-dinh', certainty: 'chac-chan', inBase: false, basis: 'fixed', askMonth: false, ...o });
export const INCOME_GROUPS = [
  { id: 'luong', name: 'Lương' }, { id: 'thuong', name: 'Thưởng' },
  { id: 'dau-tu', name: 'Đầu tư & tiết kiệm' }, { id: 'kinh-doanh', name: 'Kinh doanh & khác' },
];
export const INCOME_KINDS = [
  IK('luong', 'Lương', '💼', 'luong', { sched: { freq: 'month', day: 5 }, inBase: true }),
  IK('phu-cap', 'Phụ cấp', '🍱', 'luong', { sched: { freq: 'month', day: 5 }, inBase: true }),
  IK('luong-13', 'Lương tháng 13', '🧧', 'thuong', { short: 'Lương 13', sched: { freq: 'months', months: [1], day: null }, tetMonth: true, certainty: 'du-kien', basis: 'salary-months', hint: BONUS_HINT }),
  IK('thuong-tet', 'Thưởng Tết', '🎁', 'thuong', { sched: { freq: 'months', months: [1], day: null }, tetMonth: true, nature: 'bien-dong', certainty: 'du-kien', hint: BONUS_HINT }),
  IK('thuong-quy', 'Thưởng quý', '📊', 'thuong', { sched: { freq: 'months', months: [3, 6, 9, 12], day: null }, altMonths: [1, 4, 7, 10], nature: 'bien-dong', certainty: 'du-kien', hint: BONUS_HINT }),
  IK('thuong-nua-nam', 'Thưởng nửa năm', '🗓️', 'thuong', { sched: { freq: 'months', months: [6, 12], day: null }, altMonths: [7, 1], nature: 'bien-dong', certainty: 'du-kien', hint: BONUS_HINT }),
  IK('thuong-kpi', 'Thưởng KPI / hiệu suất năm', '🏆', 'thuong', { short: 'Thưởng KPI', sched: { freq: 'year', month: 3, day: null }, nature: 'bien-dong', certainty: 'du-kien', askMonth: true, suggestMonths: [3], hint: BONUS_HINT }),
  IK('thuong-du-an', 'Thưởng dự án', '🚀', 'thuong', { sched: { freq: 'once', day: null }, nature: 'bat-dinh', certainty: 'chua-chac', askMonth: true, hint: BONUS_HINT }),
  IK('hoa-hong', 'Thưởng doanh số, hoa hồng', '🤝', 'thuong', { short: 'Hoa hồng', sched: { freq: 'month', day: 10 }, variable: true, nature: 'bien-dong', certainty: 'du-kien', inBase: 'floor', basis: 'avg' }),
  IK('thuong', 'Thưởng khác', '🎁', 'thuong', { short: 'Thưởng', sched: { freq: 'months', months: [1], day: null }, variable: true, nature: 'bien-dong', certainty: 'du-kien', askMonth: true, hidden: true, hint: BONUS_HINT }),
  IK('lai-tiet-kiem', 'Lãi tiết kiệm', '🏦', 'dau-tu', { categoryId: 'dau-tu-thu', legacy: 'thu-them', sched: { freq: 'month', interval: 6, day: null }, fromAsset: true }),
  IK('co-tuc', 'Cổ tức', '📈', 'dau-tu', { categoryId: 'dau-tu-thu', legacy: 'thu-them', sched: { freq: 'year', month: 7, day: null }, nature: 'bat-dinh', certainty: 'chua-chac', askMonth: true, suggestMonths: [5, 6, 7, 8, 9] }),
  IK('trai-phieu', 'Lãi trái phiếu, chứng chỉ quỹ chia lãi', '📜', 'dau-tu', { short: 'Lãi trái phiếu', categoryId: 'dau-tu-thu', legacy: 'thu-them', sched: { freq: 'month', interval: 6, day: null }, askMonth: true }),
  IK('lai-dau-tu', 'Lãi chứng khoán, coin đã chốt', '💹', 'dau-tu', { short: 'Lãi đầu tư', categoryId: 'dau-tu-thu', legacy: 'thu-them', sched: { freq: 'once', day: null }, nature: 'bat-dinh', certainty: 'chua-chac', noForecast: true }),
  IK('lai-co-tuc', 'Lãi, cổ tức', '📈', 'dau-tu', { categoryId: 'dau-tu-thu', legacy: 'thu-them', sched: { freq: 'year', day: null }, variable: true, nature: 'bat-dinh', certainty: 'chua-chac', hidden: true }),
  IK('kinh-doanh', 'Lợi nhuận kinh doanh', '🏪', 'kinh-doanh', { short: 'Kinh doanh', categoryId: 'thu-them', legacy: 'kinh-doanh', sched: { freq: 'month', day: 31 }, variable: true, nature: 'bien-dong', certainty: 'du-kien', inBase: 'floor', basis: 'avg', hint: 'Nhập phần lợi nhuận rút về cho gia đình, không phải doanh thu.' }),
  IK('lam-them', 'Làm thêm, freelance', '✨', 'kinh-doanh', { short: 'Làm thêm', categoryId: 'thu-them', legacy: 'thu-them', sched: { freq: 'month', day: 20 }, variable: true, nature: 'bien-dong', certainty: 'du-kien', inBase: 'floor', basis: 'avg' }),
  IK('cho-thue', 'Cho thuê nhà', '🏠', 'kinh-doanh', { short: 'Cho thuê', categoryId: 'thu-them', legacy: 'cho-thue', sched: { freq: 'month', day: 1 }, inBase: true, hint: 'Tiền cọc không phải thu nhập.' }),
  IK('luong-huu', 'Lương hưu', '👵', 'kinh-doanh', { legacy: 'luong-huu', sched: { freq: 'month', day: 5 }, inBase: true }),
  IK('duoc-cho', 'Con, bố mẹ cho', '💝', 'kinh-doanh', { categoryId: 'duoc-cho', legacy: 'khac', sched: { freq: 'month', day: 1 }, inBase: true }),
  IK('khac', 'Khác', '🪙', 'kinh-doanh', { categoryId: 'khac-thu', legacy: 'khac', sched: { freq: 'month', day: null }, certainty: 'chua-chac' }),
];
/** incomeKind → kind bản cũ ('luong'|'kinh-doanh'|'thu-them'|'cho-thue'|'luong-huu'|'khac'). */
export const INCOME_KIND_LEGACY = Object.fromEntries(INCOME_KINDS.map((k) => [k.id, k.legacy]));
/** kind bản cũ → incomeKind (ánh xạ ngược khi migrate). */
export const LEGACY_INCOME_KIND = { luong: 'luong', 'kinh-doanh': 'kinh-doanh', 'thu-them': 'lam-them', 'cho-thue': 'cho-thue', 'luong-huu': 'luong-huu', khac: 'khac' };
export const incomeKindOf = (id) => INCOME_KINDS.find((k) => k.id === id) || INCOME_KINDS[INCOME_KINDS.length - 1];
/**
 * Loại khoản thu "theo dịp": cửa sổ khớp giao dịch ± 30 ngày thay vì ± 10 (S1 2.7, V2 §3.3: mọi loại nhóm Thưởng, cổ tức, trái phiếu).
 * Hoa hồng (hằng tháng) giữ ± 10 ngày để không khớp nhầm sang tháng kề.
 */
export const OCCASIONAL_INCOME_KINDS = INCOME_KINDS.filter((k) => (k.group === 'thuong' && k.id !== 'hoa-hong') || k.id === 'co-tuc' || k.id === 'trai-phieu').map((k) => k.id);
export const CERTAINTIES = [
  { id: 'chac-chan', name: 'Chắc chắn' }, { id: 'du-kien', name: 'Dự kiến' }, { id: 'chua-chac', name: 'Chưa chắc' },
];
export const SCENARIOS = [
  { id: 'than-trong', name: 'Thận trọng' }, { id: 'thuong', name: 'Thường' }, { id: 'lac-quan', name: 'Lạc quan' },
];

/**
 * Chuẩn hóa một nguồn thu (Income = Schedule & {...}, §5.3). Không đổi `day` (kể cả null), không đoán startDate.
 * opts.kindSchedule: true khi TẠO MỚI → lấy lịch mặc định theo loại cho trường lịch còn thiếu.
 * opts.startDate: ngày bắt đầu khi thiếu (migrate: ngày giao dịch cũ nhất hoặc hôm nay).
 */
export function normalizeIncome(x = {}, { kindSchedule = false, startDate = null, accountId = null, remindDaysBefore = 2 } = {}) {
  const ik = x.incomeKind && INCOME_KINDS.some((k) => k.id === x.incomeKind) ? x.incomeKind : (LEGACY_INCOME_KIND[x.kind] || (kindSchedule ? 'luong' : 'luong'));
  const K = incomeKindOf(ik);
  const base = kindSchedule && !x.freq ? { ...K.sched, ...('day' in x ? { day: x.day } : {}) } : {};
  if (kindSchedule && !x.freq && K.tetMonth && !(Array.isArray(x.months) && x.months.length)) base.months = [tetBonusMonth(x.startDate || startDate || undefined)];
  const variable = x.variable ?? x.amountVaries ?? (kindSchedule ? K.variable : false);
  const out = {
    type: 'thu', freq: 'month', interval: 1, memberId: 'me', amountMin: null, amountMax: null,
    accountId, autoLog: 'ask', remindDaysBefore, lastLoggedDue: null, skipped: [], active: true, gross: null, recurringId: null,
    endDate: null,
    ...base, ...x,
    incomeKind: ik, kind: x.kind && LEGACY_INCOME_KIND[x.kind] === ik ? x.kind : K.legacy, type: 'thu',
    categoryId: x.categoryId || K.categoryId, variable: !!variable, amountVaries: !!variable,
  };
  if (!('day' in out)) out.day = null;
  if (!out.startDate && startDate) out.startDate = startDate;
  if (!out.name) out.name = K.short || K.name;
  out.amount = Math.round(Number(out.amount) || 0);
  if (!Array.isArray(out.skipped)) out.skipped = [];
  if (out.recurringId === undefined) out.recurringId = null;
  if (out.freq === 'year' && !out.month && out.startDate) out.month = Number(out.startDate.slice(5, 7));
  const n = normalizeSchedule(out);
  out.interval = n.interval; out.freq = n.freq;
  return out;
}

/** Ngày mùng 1 Tết âm lịch (hệ số chi Tết trong dự báo, §4.4 — Should). */
export const TET_DATES = {
  2025: '2025-01-29', 2026: '2026-02-17', 2027: '2027-02-06', 2028: '2028-01-26', 2029: '2029-02-13', 2030: '2030-02-03',
  2031: '2031-01-23', 2032: '2032-02-11', 2033: '2033-01-31', 2034: '2034-02-19', 2035: '2035-02-08',
};

const ymdLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/**
 * Tháng nhận lương 13 / thưởng Tết mặc định (V2 §3.1): tháng chứa (mùng 1 Tết − 10 ngày) của cái Tết SẮP TỚI tính từ `date`.
 * 26/12/2026 → Tết 6/2/2027 → 27/1/2027 → 1.
 */
export function tetBonusMonth(date) {
  const today = typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : ymdLocal(date instanceof Date ? date : new Date());
  const y = Number(today.slice(0, 4));
  for (const yy of [y, y + 1]) {
    const t = TET_DATES[yy];
    if (!t) continue;
    const [a, b, c] = t.split('-').map(Number);
    const d = new Date(a, b - 1, c - 10);
    if (ymdLocal(d) >= today) return d.getMonth() + 1;
  }
  return 1;
}

// ======================================================================
// Thu nhập V2: thu nhập nền, mức chắc chắn, số tiền theo kịch bản (INCOME_V2_CB_SPEC §1.1, §2.2, §2.3). Gói A sở hữu.
// Hàm THUẦN: store.js và analysis.js (cả dữ liệu thuần trong test) dùng chung một công thức.
// ======================================================================
const CERT_IDS = ['chac-chan', 'du-kien', 'chua-chac'];
const FLOOR_KINDS = ['hoa-hong', 'kinh-doanh', 'lam-them'];
/**
 * Mức chắc chắn mặc định cho nguồn thu CHƯA có `certainty` (dữ liệu cũ, migrate §4.4 bước 3):
 * nhóm Thưởng → dao động ? 'du-kien' : 'chac-chan' (người dùng cũ tự nhập số cố định thì coi là chắc);
 * luong, phu-cap, luong-huu, cho-thue → 'chac-chan'; kinh-doanh, lam-them, hoa-hong → 'du-kien' (cũ không bật dao động → 'chac-chan', như thưởng);
 * duoc-cho, khac → hằng tháng ? 'chac-chan' : 'chua-chac'; co-tuc → 'chua-chac'; còn lại → mặc định của loại.
 */
export function defaultCertainty(x = {}) {
  const K = incomeKindOf(x.incomeKind);
  const variable = !!(x.variable ?? x.amountVaries);
  if (K.group === 'thuong' && K.id !== 'hoa-hong') return variable ? 'du-kien' : 'chac-chan';
  if (['luong', 'phu-cap', 'luong-huu', 'cho-thue'].includes(K.id)) return 'chac-chan';
  if (FLOOR_KINDS.includes(K.id)) return variable ? 'du-kien' : 'chac-chan';
  if (K.id === 'duoc-cho' || K.id === 'khac') return schIsMonthly(x) ? 'chac-chan' : 'chua-chac';
  if (K.id === 'lai-co-tuc') return /tiet kiem|lai so|gui/.test(foldVN(x.name)) ? 'chac-chan' : 'chua-chac';
  return K.certainty || 'chua-chac';
}
const foldVN = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
/** Mức chắc chắn hiệu lực của một nguồn thu. */
export const certaintyOf = (x) => (x && CERT_IDS.includes(x.certainty) ? x.certainty : defaultCertainty(x || {}));
/** Tính chất (suy ra từ loại): 'co-dinh' | 'bien-dong' | 'bat-dinh'. */
export const incomeNature = (x) => (x?.variable && incomeKindOf(x?.incomeKind).nature === 'co-dinh' ? 'bien-dong' : incomeKindOf(x?.incomeKind).nature);
const endedOn = (x, today) => !!(x.endDate && today && x.endDate < today);
/** Có tính vào thu nhập nền không, theo loại khi `inBase` chưa đặt. Loại ◐ (hoa hồng, kinh doanh, làm thêm): chỉ khi số tiền cố định (không dao động). */
const inBaseFlag = (x) => {
  if (x.inBase === true || x.inBase === false) return x.inBase;
  const K = incomeKindOf(x.incomeKind);
  return K.inBase === true || (K.inBase === 'floor' && !x.variable);
};
/**
 * §2.2: inBaseOf(x) = đang hoạt động && chưa kết thúc && hằng tháng (kể cả 2 lần/tháng, hằng tuần)
 *   && certainty 'chac-chan' && inBase !== false && có dòng tiền về ví (cashflow !== false) && loại có dự báo.
 */
export function isBaseIncomeOf(x, { today } = {}) {
  if (!x || x.active === false || endedOn(x, today)) return false;
  if (x.cashflow === false || incomeKindOf(x.incomeKind).noForecast) return false;
  if (!schIsMonthly(x)) return false;
  if (certaintyOf(x) !== 'chac-chan') return false;
  return inBaseFlag(x) !== false;
}
/** Phần của nguồn nền tính vào thu nhập nền mỗi tháng: dao động → mức thấp nhất (amountMin ?? 0), cố định → perMonth. */
export function baseAmountOf(x, { today } = {}) {
  if (!isBaseIncomeOf(x, { today })) return 0;
  if (x.variable) return schPerMonth(x, { amount: Number(x.amountMin) || 0, today });
  return schPerMonth(x, { today });
}
/** §2.2: Σ baseAmount của các nguồn nền. */
export function incomeBaseOf(list = [], { today } = {}) {
  return Math.round((list || []).reduce((s, x) => s + (x ? baseAmountOf(x, { today }) : 0), 0));
}
const addMonthsYmd = (ymd, k) => { const [y, m, d] = ymd.split('-').map(Number); const dt = new Date(y, m - 1 + k, Math.min(d, 28)); return ymdLocal(dt); };
/**
 * Ước tính số tiền một kỳ (§2.3 `est`) → { value, source: 'avg'|'salary'|'day'|'user', n }.
 * (1) thu biến động hằng tháng có ≥ 3 giao dịch khớp incomeId trong 6 tháng gần nhất → TB tối đa avgWindow (3|6) lần gần nhất;
 * (2) basis 'salary-months' → salaryMonths × amount của nguồn lương salaryRefId; (3) lịch 2 lần/tháng có dayAmounts → số của ngày đó; (4) amount.
 * ctx: { incomes, transactions, today, due }.
 */
export function incomeEstimateOf(x, { incomes = [], transactions = [], today, due } = {}) {
  if (!x) return { value: 0, source: 'user', n: 0 };
  const t = today || ymdLocal(new Date());
  if (x.variable && schIsMonthly(x) && x.basis !== 'fixed' && x.basis !== 'salary-months') {
    const from = addMonthsYmd(t, -6);
    const got = (transactions || []).filter((tx) => tx && tx.type === 'thu' && !tx.settlesTxId && tx.incomeId === x.id && tx.date >= from && tx.date <= t)
      .sort((a, b) => b.date.localeCompare(a.date));
    if (got.length >= 3) {
      const w = Number(x.avgWindow) === 3 ? 3 : 6;
      const use = got.slice(0, w);
      const amt = (tx) => (tx.split && Number.isFinite(Number(tx.split.mine)) ? Number(tx.split.mine) : Number(tx.amount) || 0);
      return { value: Math.round(use.reduce((s, tx) => s + amt(tx), 0) / use.length), source: 'avg', n: use.length };
    }
  }
  if (x.basis === 'salary-months' && x.salaryRefId) {
    const ref = (incomes || []).find((y) => y && y.id === x.salaryRefId);
    if (ref) return { value: Math.round((Number(x.salaryMonths) || 1) * (Number(ref.amount) || 0)), source: 'salary', n: 0 };
  }
  if (due && Array.isArray(x.dayAmounts) && x.dayAmounts.length) return { value: Math.round(schAmountAt(x, due)), source: 'day', n: 0 };
  return { value: Math.round(Number(x.amount) || 0), source: 'user', n: 0 };
}
/**
 * §2.3: số tiền một hạn theo kịch bản — nguồn duy nhất cho dự báo, lịch, tháng này.
 * |           | than-trong                         | thuong | lac-quan          |
 * | chac-chan | variable ? (amountMin ?? est) : est | est    | amountMax ?? est  |
 * | du-kien   | amountMin ?? 0                     | est    | amountMax ?? est  |
 * | chua-chac | 0                                  | 0      | amountMax ?? est  |
 * Lãi đầu tư đã chốt (noForecast) luôn 0.
 */
export function expectedAmountOf(x, due, { scenario = 'thuong', ...ctx } = {}) {
  if (!x || incomeKindOf(x.incomeKind).noForecast) return 0;
  const est = incomeEstimateOf(x, { ...ctx, due }).value;
  const c = certaintyOf(x);
  const min = x.amountMin != null && x.amountMin !== '' ? Number(x.amountMin) : null;
  const max = x.amountMax != null && x.amountMax !== '' ? Number(x.amountMax) : null;
  if (scenario === 'lac-quan') return max ?? est;
  if (scenario === 'than-trong') {
    if (c === 'chac-chan') return x.variable ? (min ?? est) : est;
    if (c === 'du-kien') return min ?? 0;
    return 0;
  }
  return c === 'chua-chac' ? 0 : est;
}
