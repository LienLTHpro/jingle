# Kipi

<img src="icons/icon-512.png" alt="Biểu tượng Kipi" width="96" align="right">

**Kipi** là app ghi chép chi tiêu bằng giọng nói cho người Việt. Vừa chuyển khoản đóng BHYT cho con? Chỉ cần mở app,
bấm mic và nói *"ngày 26.11, 9:19 nộp tiền BHYT 700k"* — app tự hiểu đó là khoản **chi 700.000đ**, hạng mục **Bảo hiểm**,
lúc **09:19 ngày 26/11**, rồi cho bạn biết khoản này còn **trong ngưỡng** hay đã **vượt ngưỡng** của tháng.

Mở app: **https://lienlthpro.github.io/jingle/**

> Tên app đổi từ *Jingle* thành **Kipi** (đọc "Ki-pi", từ *keep*: giữ tiền) ở bản 2.3. Đường dẫn và khóa dữ liệu trên máy
> (`jingle:v2`) giữ nguyên để app đã cài và sổ đang có không bị mất.

## Tính năng chính

- 🎙️ **Nói là ghi** — nút mic to ngay màn hình chính, nghe tiếng Việt, tự tách số tiền, chi/thu, hạng mục, ngày giờ.
  Thiếu gì thì hỏi lại đúng một câu.
- 📸 **Ảnh chụp màn hình chuyển khoản / hóa đơn** — chọn từ thư viện ảnh hoặc chụp tại chỗ, app đọc chữ ngay trên máy
  (không gửi ảnh đi đâu) rồi điền sẵn thẻ xác nhận.
- 📋 **Dán chữ** từ tin nhắn ngân hàng, Zalo… hoặc gõ tay.
- 🧭 **Công thức chi tiêu** — chọn mô hình nổi tiếng (50/30/20, 6 chiếc hũ, 70/20/10…) hoặc tự tạo công thức của mình theo mục tiêu:
  nghỉ hưu, mua nhà, du học, quỹ dự phòng… Có thể **chia sẻ công thức** cho người khác dùng bằng một đường link.
- 📊 **Báo cáo** theo ngày, tuần, tháng và tổng kết 3–6–9–12 tháng; so sánh với chuẩn chung và **gợi ý nên giảm khoản nào**.
- 🔒 **Khóa app** bằng Face ID / vân tay (passkey trên máy), có mã PIN dự phòng; tự khóa lại khi rời app quá 5 phút.
- 📴 **Dùng được khi không có mạng** sau lần mở đầu tiên.

## Cài lên điện thoại

Kipi là ứng dụng web cài được (PWA) — không cần App Store hay CH Play, cài xong có biểu tượng riêng như app thường.

### iPhone / iPad (Safari)
1. Mở **Safari** và vào https://lienlthpro.github.io/jingle/
2. Chạm nút **Chia sẻ** (ô vuông có mũi tên lên) ở thanh dưới.
3. Kéo xuống, chọn **Thêm vào MH chính** (Add to Home Screen) → **Thêm**.
4. Mở Kipi từ biểu tượng trên màn hình chính.

> Cần mở bằng Safari (iOS 16.4 trở lên cho phép cài từ cả Chrome). Face ID cho web cần iOS 16+.
> Lần đầu bấm mic, iPhone sẽ hỏi quyền dùng micro và nhận dạng giọng nói — bạn chọn **Cho phép**.

### Android (Chrome)
1. Mở **Chrome** và vào https://lienlthpro.github.io/jingle/
2. Chạm **⋮** (góc trên bên phải) → **Cài đặt ứng dụng** (hoặc **Thêm vào màn hình chính**).
3. Chọn **Cài đặt**. Nhấn giữ biểu tượng app để thấy lối tắt **Ghi bằng giọng nói** và **Báo cáo**.

## Quyền riêng tư

- **Dữ liệu nằm trên máy của bạn** (bộ nhớ của trình duyệt). Bản này không có máy chủ, không có tài khoản, không gửi
  chi tiêu của bạn đi đâu.
- Ảnh chụp màn hình được đọc chữ **ngay trên máy** (tesseract.js). Lần đầu dùng cần tải bộ đọc chữ khoảng 10MB.
- Nhận giọng nói dùng tính năng có sẵn của trình duyệt/điện thoại (Web Speech API); tùy máy, âm thanh có thể được
  xử lý bởi dịch vụ nhận dạng của Apple/Google.
- **Sao lưu bằng file**: trong *Cài đặt* xuất file sao lưu `.json`, rồi nhập lại trên máy mới. Hãy sao lưu định kỳ —
  xóa dữ liệu trình duyệt hoặc gỡ app sẽ mất dữ liệu.
- Khóa app là **khóa cục bộ**: ngăn người khác cầm máy mở xem, không thay thế mật khẩu máy. Quên mã PIN thì chỉ có
  thể xóa dữ liệu để bắt đầu lại (vì không có máy chủ giữ hộ).

## Chạy thử trên máy tính

Không cần cài gì thêm, không có bước build:

```bash
cd jingle
python3 -m http.server 8000
# mở http://localhost:8000
```

Ghi chú: service worker và Face ID chỉ chạy trên HTTPS hoặc `localhost`. Muốn thử trên điện thoại cùng mạng Wi-Fi thì
dùng bản trên GitHub Pages (HTTPS). Chạy test: `node tests/<tên>.test.mjs`.

## Cấu trúc thư mục

```
index.html               khung app
manifest.webmanifest     thông tin cài đặt PWA (tên, biểu tượng, lối tắt)
sw.js                    service worker — chạy offline, cache khung app
icons/                   biểu tượng app (SVG, PNG 192/512, maskable, apple-touch-icon)
css/
  tokens.css             màu, chữ, khoảng cách, bo góc
  base.css               thành phần dùng chung (thẻ, nút, chip, sheet, toast, tab bar)
  home.css, settings.css, reports.css
js/
  app.js                 khởi động, router (#/home, #/history, #/reports, #/settings…)
  ui.js                  toast, bottom sheet, hộp xác nhận, icon
  store.js               dữ liệu trên máy (localStorage)
  format.js              định dạng tiền/ngày kiểu Việt
  parser.js              hiểu câu nói/chữ → khoản chi/thu
  voice.js               ghi âm → chữ
  ocr.js                 đọc chữ từ ảnh + trích số tiền, ngày giờ, nội dung chuyển khoản
  lock.js                khóa Face ID (passkey) / mã PIN
  goals.js, analysis.js, charts.js   mục tiêu, phân tích, biểu đồ
  data/presets.js        hạng mục mặc định, công thức mẫu, mục tiêu
  views/                 các màn hình: home, capture, history, reports, settings, formulas, onboarding
tests/                   test chạy bằng Node
docs/PLAN.md             kế hoạch & hợp đồng kỹ thuật
.github/workflows/pages.yml   tự triển khai lên GitHub Pages khi đẩy lên nhánh main
```

## Triển khai

Mỗi lần đẩy code lên nhánh `main`, GitHub Actions tự đăng lên GitHub Pages. Lần đầu cần vào
**Settings → Pages → Build and deployment → Source: GitHub Actions**. Khi phát hành bản mới, đổi hằng số `VERSION`
trong `sw.js` để điện thoại tải bản mới.

## Bản tiếp theo

- 👨‍👩‍👧 **Sổ chung cả nhà** — nhiều người cùng ghi vào một quỹ, ai chi/thu đều được cộng vào (cần máy chủ, dự kiến Supabase).
- 🤖 **Nhận giọng nói bằng AI trên mây** — hiểu câu nói tự nhiên, giọng vùng miền, câu dài nhiều khoản tốt hơn.
- 🔄 **Đồng bộ nhiều máy** — điện thoại, máy tính bảng, máy tính dùng chung một dữ liệu.
- 📈 **Phân tích AI nâng cao** — phát hiện thói quen, dự báo cuối tháng, gợi ý cá nhân hóa theo mục tiêu.
