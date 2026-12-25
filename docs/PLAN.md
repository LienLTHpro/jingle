# Khéo Chi — kế hoạch & hợp đồng kỹ thuật (bản 1)

App ghi chép chi tiêu bằng giọng nói cho người Việt. Mobile-first, chạy như app (PWA) từ GitHub Pages.
Tất cả chữ hiển thị là **tiếng Việt có dấu**, giọng thân thiện, ngắn gọn.

## Nguyên tắc
- **Không có bước build.** HTML + CSS + JavaScript ES modules thuần, mở trực tiếp được. Không framework, không npm runtime.
  Thư viện ngoài (nếu cần, ví dụ tesseract.js) chỉ tải lười từ CDN khi dùng tới.
- **Dữ liệu bản 1 lưu trên máy** qua `js/store.js` (localStorage). Mọi view chỉ đọc/ghi qua store, không tự đụng localStorage.
- **Đường dẫn tương đối** (`./js/...`) vì app chạy dưới `https://<user>.github.io/kheo-chi/`.
- Khổ thiết kế chuẩn: 390×844 (iPhone). Phải đẹp từ 360px tới 430px; trên máy tính hiển thị khung điện thoại giữa màn hình.
- Vùng chạm tối thiểu 44px. Tôn trọng `env(safe-area-inset-*)`. Hỗ trợ `prefers-reduced-motion`.
- Không dùng `alert/confirm/prompt` của trình duyệt — dùng `ui.toast`, `ui.sheet`, `ui.confirm` trong `js/ui.js`.

## Phong cách giao diện ("dùng là yêu")
- Nền kem ấm `--bg`, thẻ trắng bo 20–24px, bóng mềm. Màu chính xanh ngọc lục bảo, chi = san hô, thu = xanh bạc hà.
- Font **Be Vietnam Pro** (Google Fonts) — dấu tiếng Việt đẹp. Số tiền dùng `font-variant-numeric: tabular-nums`.
- Biểu tượng hạng mục dùng emoji (nhẹ, không cần thư viện icon). Icon điều hướng là SVG nội tuyến nét 1.75.
- Chuyển động nhẹ: thẻ trượt lên, nút mic "thở" khi đang nghe, rung nhẹ (navigator.vibrate) khi ghi nhận thành công.
- Mọi token màu/khoảng cách/bo góc nằm ở `css/tokens.css`. Không viết màu cứng trong file khác.

## Cấu trúc thư mục & người phụ trách
```
index.html                 khung app (Lead)
manifest.webmanifest, sw.js, icons/   (Team Nền tảng)
css/tokens.css, css/base.css          (Lead) — token + thành phần dùng chung
css/home.css                          (Team Màn hình chính)
css/settings.css                      (Team Cài đặt)
css/reports.css                       (Team Báo cáo)
js/app.js     router, tab bar, khởi động (Lead)
js/ui.js      toast, sheet, confirm, icon (Lead)
js/store.js   dữ liệu (Lead)
js/format.js  định dạng tiền/ngày (Lead)
js/data/presets.js  hạng mục mặc định, công thức mẫu, mục tiêu (Lead)
js/parser.js        hiểu câu nói/chữ → giao dịch (Team Bộ hiểu câu)
js/voice.js         ghi âm → chữ (Team Màn hình chính)
js/views/home.js    màn hình chính + nút mic + thẻ xác nhận (Team Màn hình chính)
js/views/capture.js luồng nhập: nói / gõ / dán / ảnh → thẻ xác nhận (Team Màn hình chính)
js/views/settings.js, js/views/formulas.js, js/views/onboarding.js, js/goals.js (Team Cài đặt)
js/views/reports.js, js/views/history.js, js/analysis.js (Team Báo cáo)
js/lock.js   khóa Face ID (passkey) / PIN (Team Nền tảng)
js/ocr.js    đọc chữ từ ảnh (Team Nền tảng)
tests/       test chạy bằng `node tests/<file>.test.mjs`
.github/workflows/pages.yml (Team Nền tảng)
```
Mỗi team **chỉ sửa file của mình**. Cần đổi file của Lead → ghi đề xuất vào báo cáo cuối, không tự sửa.

## Hợp đồng view
Mỗi file `js/views/*.js` export:
```js
export function render(root, ctx) { ... }   // vẽ vào root (đã được làm rỗng)
// ctx = { store, ui, navigate(path), params }  — params là query của hash, ví dụ #/formulas?id=abc
// có thể trả về hàm cleanup()
```
Route (hash): `#/home` (mặc định), `#/history`, `#/reports`, `#/settings`, `#/formulas`, `#/onboarding`,
`#/f=<chuỗi>` (mở công thức được chia sẻ → formulas.js xử lý qua `params.share`).
Tab bar dưới: Trang chủ · Lịch sử · [Mic nổi giữa] · Báo cáo · Cài đặt. Nút mic giữa gọi `ctx.ui.emit('capture:voice')`;
`js/views/capture.js` export `openCapture(ctx, mode)` với mode ∈ `'voice'|'text'|'paste'|'photo'|'camera'`.

## Mô hình dữ liệu (store.js)
```js
Transaction {
  id, type: 'chi'|'thu', amount: number /* VND, số nguyên */,
  categoryId, note /* nội dung ngắn: "Nộp BHYT cho con" */, purpose /* mục đích, tùy chọn */,
  date: 'YYYY-MM-DD', time: 'HH:MM', sourceId /* nguồn tiền */, bookId,
  input: 'voice'|'text'|'paste'|'photo', raw /* câu gốc */, createdAt /* ISO */
}
Category { id, name, icon, kind: 'chi'|'thu', keywords: string[] }
Formula {            // "Công thức chi tiêu"
  id, name, author, description, goalType /* 'nghi-huu'|'mua-nha'|'du-hoc'|'quy-du-phong'|'tu-do'|... */,
  buckets: [ { id, name, icon, color /* tên token: 'b1'..'b8' */, mode: 'percent'|'amount', value, categoryIds: [] } ],
  builtin: boolean
}
Settings {
  name, monthlyIncome, sources: [{id,name,icon}], activeFormulaId,
  goal: { type, title, targetAmount, targetDate, monthlyNeed, ... } | null,
  reports: { daily: bool, weekly: bool, monthly: bool, reviews: [3,6,9,12] },
  lock: { type: 'none'|'pin'|'passkey', pinHash?, credentialId? },
  onboarded: bool, defaultBookId
}
Book { id, name, shared: false }   // bản 2: shared + members
```

### API store (đồng bộ, gọi `store.subscribe(fn)` để nghe thay đổi)
```
store.settings()                     store.saveSettings(patch)
store.categories(kind?)              store.category(id)          store.saveCategory(cat)
store.formulas()                     store.formula(id)           store.activeFormula()
store.saveFormula(f)                 store.deleteFormula(id)
store.books()                        store.book(id)
store.transactions({from,to,type,categoryId,bookId})  // from/to 'YYYY-MM-DD', mới nhất trước
store.addTransaction(partial) → tx   store.updateTransaction(id, patch)   store.deleteTransaction(id)
store.bucketOf(categoryId) → bucket|null  (theo công thức đang dùng)
store.budgetFor(bucket, income?) → số tiền hạn mức/tháng
store.monthSummary('YYYY-MM') → { income, expense, byCategory:{id:sum}, byBucket:{id:{spent,limit}} }
store.checkLimit(tx) → { bucketId, bucketName, limit, spentBefore, spentAfter, remaining, over: bool }
store.exportJSON() → string          store.importJSON(str)        store.resetAll()
store.subscribe(fn) → unsubscribe
```

## Hợp đồng bộ hiểu câu (parser.js)
```js
export function parseEntry(text, { now = new Date(), categories }) → {
  type: 'chi'|'thu'|null, amount: number|null, date: 'YYYY-MM-DD', time: 'HH:MM'|null,
  categoryId: string|null, note: string, purpose: string|null,
  missing: string[]   // trong ['amount','type','category'] — trường còn thiếu cần hỏi lại
  confidence: number  // 0..1
}
export function parseAmount(text) → number|null    // "700k", "1tr2", "1,5 triệu", "bảy trăm nghìn", "2 lít" (=200k), "50 cành" (=50k)
```
Ví dụ bắt buộc đúng: `"ngày 26.11, 9:19 nộp tiền BHYT 700k"` → chi, 700000, 2026-11-26 (năm hiện tại), 09:19, hạng mục Bảo hiểm.

## Luồng ghi nhận (quan trọng nhất)
1. Màn hình chính: nút mic to nổi bật. Nhấn → nghe (Web Speech API `vi-VN`), hiện chữ đang nghe trực tiếp.
   Không hỗ trợ → mở ô gõ có gợi ý "bấm biểu tượng 🎤 trên bàn phím để đọc".
2. Chữ → `parseEntry` → **thẻ xác nhận**: Chi/Thu · số tiền to · hạng mục (chạm để đổi) · ghi chú · ngày giờ · nguồn tiền ·
   dải trạng thái hạn mức (`store.checkLimit`): xanh "Trong ngưỡng, còn 1,3tr" / cam "Sắp chạm ngưỡng" / đỏ "Vượt ngưỡng 200k".
3. Thiếu thông tin → hỏi đúng 1 câu bằng chip chọn nhanh (VD "Khoản này là chi hay thu?" [Chi] [Thu]).
4. "Lưu" → rung nhẹ + toast "Đã ghi 700.000đ · Bảo hiểm". Có "Hoàn tác".
Phụ: dán chữ, chọn ảnh từ thư viện, chụp ảnh → OCR → cùng thẻ xác nhận.

## Ngoài phạm vi bản 1 (ghi vào README mục "Bản tiếp theo")
Sổ chung nhiều người (cần backend Supabase), nhận giọng nói bằng AI trên mây, AI phân tích nâng cao, đồng bộ nhiều máy.
