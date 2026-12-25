// Dữ liệu mặc định: hạng mục, nguồn tiền, công thức mẫu, loại mục tiêu.
// Từ khóa viết thường, có dấu; parser tự so khớp cả bản bỏ dấu.

export const DEFAULT_CATEGORIES = [
  // ---- CHI ----
  { id: 'an-uong', name: 'Ăn uống', icon: '🍜', kind: 'chi', keywords: ['ăn', 'cơm', 'phở', 'bún', 'cà phê', 'cafe', 'trà sữa', 'nhà hàng', 'quán', 'ăn sáng', 'ăn trưa', 'ăn tối', 'đồ ăn', 'grabfood', 'shopeefood', 'bánh', 'nước uống', 'lẩu', 'nướng', 'bia', 'nhậu', 'cơm trưa', 'bún chả', 'trà', 'sinh tố', 'ăn vặt'] },
  { id: 'di-cho', name: 'Đi chợ, siêu thị', icon: '🛒', kind: 'chi', keywords: ['đi chợ', 'chợ', 'siêu thị', 'thịt', 'rau', 'cá', 'trứng', 'gạo', 'winmart', 'bách hóa xanh', 'coopmart', 'thực phẩm'] },
  { id: 'nha-cua', name: 'Nhà cửa', icon: '🏠', kind: 'chi', keywords: ['tiền nhà', 'thuê nhà', 'phòng', 'sửa nhà', 'đồ gia dụng', 'nội thất', 'phí dịch vụ', 'phí quản lý', 'chung cư'] },
  { id: 'hoa-don', name: 'Điện, nước, internet', icon: '💡', kind: 'chi', keywords: ['tiền điện', 'điện', 'tiền nước', 'nước sạch', 'internet', 'wifi', 'mạng', 'cước', 'cước điện thoại', 'nạp điện thoại', 'nạp tiền điện thoại', 'gas', 'truyền hình'] },
  { id: 'di-lai', name: 'Đi lại', icon: '🛵', kind: 'chi', keywords: ['xăng', 'grab', 'taxi', 'xe ôm', 'be', 'gửi xe', 'vé xe', 'bus', 'xe buýt', 'sửa xe', 'rửa xe', 'vé tàu', 'vé máy bay', 'thu phí', 'vetc', 'máy bay', 'đổ xăng', 'gửi xe tháng'] },
  { id: 'con-cai', name: 'Con cái', icon: '🧒', kind: 'chi', keywords: ['con', 'học phí', 'cho con', 'sữa', 'bỉm', 'đồ chơi', 'quỹ lớp', 'học thêm', 'trường'] },
  { id: 'bao-hiem', name: 'Bảo hiểm', icon: '🛡️', kind: 'chi', keywords: ['bảo hiểm', 'bhyt', 'bhxh', 'bảo hiểm y tế', 'bảo hiểm nhân thọ', 'prudential', 'manulife', 'aia', 'bảo việt'] },
  { id: 'suc-khoe', name: 'Sức khỏe', icon: '💊', kind: 'chi', keywords: ['thuốc', 'khám', 'bệnh viện', 'nha khoa', 'xét nghiệm', 'phòng khám', 'vitamin', 'gym', 'yoga', 'thể thao', 'răng', 'khám răng', 'nhổ răng', 'mắt kính'] },
  { id: 'hoc-tap', name: 'Học tập, phát triển', icon: '📚', kind: 'chi', keywords: ['sách', 'khóa học', 'học', 'lớp', 'tiếng anh', 'tiếng trung', 'hội thảo', 'workshop', 'udemy', 'coursera'] },
  { id: 'mua-sam', name: 'Mua sắm', icon: '🛍️', kind: 'chi', keywords: ['quần áo', 'giày', 'túi', 'mỹ phẩm', 'shopee', 'lazada', 'tiki', 'tiktok shop', 'mua', 'son', 'đồ', 'áo', 'quần', 'điện thoại mới', 'laptop'] },
  { id: 'giai-tri', name: 'Giải trí, du lịch', icon: '🎬', kind: 'chi', keywords: ['phim', 'xem phim', 'du lịch', 'khách sạn', 'karaoke', 'netflix', 'spotify', 'youtube', 'game', 'vé', 'đi chơi', 'resort'] },
  { id: 'hieu-hi', name: 'Hiếu hỉ, biếu tặng', icon: '🎁', kind: 'chi', keywords: ['đám cưới', 'mừng cưới', 'đám hiếu', 'phúng viếng', 'sinh nhật', 'quà', 'biếu', 'mừng', 'lì xì', 'tặng'] },
  { id: 'tu-thien', name: 'Từ thiện, cho đi', icon: '🤲', kind: 'chi', keywords: ['từ thiện', 'ủng hộ', 'quyên góp', 'công đức', 'chùa', 'cúng dường', 'giúp đỡ'] },
  { id: 'tiet-kiem', name: 'Tiết kiệm, đầu tư', icon: '🐷', kind: 'chi', keywords: ['tiết kiệm', 'gửi tiết kiệm', 'đầu tư', 'chứng chỉ quỹ', 'vàng', 'cổ phiếu', 'tích lũy', 'quỹ hưu', 'gửi tk', 'mua vàng'] },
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
      { id: 'nec', name: 'Thiết yếu', icon: '🏠', color: 'b1', mode: 'percent', value: 55, categoryIds: ['an-uong', 'di-cho', 'nha-cua', 'hoa-don', 'di-lai', 'con-cai', 'bao-hiem', 'suc-khoe', 'tra-no', 'khac-chi'] },
      { id: 'ffa', name: 'Tự do tài chính', icon: '🌱', color: 'b2', mode: 'percent', value: 10, categoryIds: ['tiet-kiem'] },
      { id: 'edu', name: 'Giáo dục', icon: '📚', color: 'b3', mode: 'percent', value: 10, categoryIds: ['hoc-tap'] },
      { id: 'ltss', name: 'Tiết kiệm dài hạn', icon: '🐷', color: 'b4', mode: 'percent', value: 10, categoryIds: [] },
      { id: 'play', name: 'Hưởng thụ', icon: '🎉', color: 'b5', mode: 'percent', value: 10, categoryIds: ['giai-tri', 'mua-sam'] },
      { id: 'give', name: 'Cho đi', icon: '🤲', color: 'b6', mode: 'percent', value: 5, categoryIds: ['tu-thien', 'hieu-hi'] },
    ],
  },
  {
    id: 'preset-50-30-20', name: '50/30/20', author: 'Elizabeth Warren', builtin: true, goalType: 'tu-do',
    description: '50% nhu cầu thiết yếu, 30% mong muốn, 20% tiết kiệm và trả nợ. Đơn giản, dễ bắt đầu.',
    buckets: [
      { id: 'needs', name: 'Nhu cầu', icon: '🏠', color: 'b1', mode: 'percent', value: 50, categoryIds: ['an-uong', 'di-cho', 'nha-cua', 'hoa-don', 'di-lai', 'con-cai', 'bao-hiem', 'suc-khoe', 'khac-chi'] },
      { id: 'wants', name: 'Mong muốn', icon: '🎈', color: 'b5', mode: 'percent', value: 30, categoryIds: ['giai-tri', 'mua-sam', 'hoc-tap', 'hieu-hi', 'tu-thien'] },
      { id: 'save', name: 'Tiết kiệm & trả nợ', icon: '🐷', color: 'b2', mode: 'percent', value: 20, categoryIds: ['tiet-kiem', 'tra-no'] },
    ],
  },
  {
    id: 'preset-70-20-10', name: '70/20/10', author: 'Phổ biến', builtin: true, goalType: 'tu-do',
    description: '70% chi tiêu sinh hoạt, 20% tiết kiệm và đầu tư, 10% trả nợ hoặc cho đi.',
    buckets: [
      { id: 'live', name: 'Sinh hoạt', icon: '🏠', color: 'b1', mode: 'percent', value: 70, categoryIds: ['an-uong', 'di-cho', 'nha-cua', 'hoa-don', 'di-lai', 'con-cai', 'bao-hiem', 'suc-khoe', 'hoc-tap', 'mua-sam', 'giai-tri', 'khac-chi'] },
      { id: 'grow', name: 'Tiết kiệm & đầu tư', icon: '🌱', color: 'b2', mode: 'percent', value: 20, categoryIds: ['tiet-kiem'] },
      { id: 'give', name: 'Trả nợ & cho đi', icon: '🤲', color: 'b6', mode: 'percent', value: 10, categoryIds: ['tra-no', 'tu-thien', 'hieu-hi'] },
    ],
  },
  {
    id: 'preset-kakeibo', name: 'Kakeibo (Nhật Bản)', author: 'Hani Motoko', builtin: true, goalType: 'tu-do',
    description: 'Phương pháp ghi chép của Nhật: 4 nhóm thiết yếu, tùy chọn, văn hóa, phát sinh — cuối tháng tự hỏi mình đã tiêu đúng chưa.',
    buckets: [
      { id: 'survival', name: 'Thiết yếu', icon: '🍚', color: 'b1', mode: 'percent', value: 50, categoryIds: ['an-uong', 'di-cho', 'nha-cua', 'hoa-don', 'di-lai', 'con-cai', 'bao-hiem', 'suc-khoe', 'tra-no'] },
      { id: 'optional', name: 'Tùy chọn', icon: '🛍️', color: 'b5', mode: 'percent', value: 20, categoryIds: ['mua-sam', 'giai-tri'] },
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
