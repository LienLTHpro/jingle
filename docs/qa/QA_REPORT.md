# Báo cáo kiểm thử Jingle bản 2 — vòng QA2

- Ngày kiểm: 26/12/2026 · Người kiểm: trưởng nhóm QA
- Môi trường: Chrome (headless, Playwright) khổ 390×844, 360×740, 375×667 (iPhone SE), chế độ cảm ứng/mobile, `python3 -m http.server 8790`. Font Google bị chặn trong môi trường kiểm (app dùng font dự phòng).
- Kịch bản và ảnh: `/home/claude/qa/qa2/` (t1…t12, parser_cases.mjs, p2.mjs, p3.mjs) · ảnh trong `/home/claude/qa/qa2/shots/`
- Unit test hiện có: analysis 44/44, goals 18/18, io 13/13, parser 127/127, store 38/38. Tất cả đạt.

## 1. Tóm tắt

| Mức | Số lỗi |
|---|---|
| Nghiêm trọng | 2 |
| Cao | 4 |
| Trung bình | 7 |
| Thấp | 16 |
| **Tổng** | **29** |

AC1–AC29: **29/29 đạt** ở mức kiểm được trên Chrome. Có 3 AC chỉ kiểm được một phần: AC7 (chưa thử VoiceOver/TalkBack thật), AC14 (chưa mở file .ics trên Lịch iOS/Google thật), AC22 (chưa mở bằng Excel thật).

Nhận xét chung:
- Luồng chính chạy ổn trên cả 3 khổ màn. Không có lỗi JS nào ở luồng bình thường. Không có XSS: chèn `<img onerror>` vào ghi chú, tên thành viên, ví, mục tiêu, hạng mục, khoản định kỳ, tên người dùng rồi đi qua mọi màn, sự kiện không chạy lần nào. Không thấy chữ tiếng Anh, `undefined` hay `NaN` lọt ra giao diện. Không có phần tử tràn ngang.
- Parser rất tốt: đúng 68/70 câu khi kiểm trực tiếp, 35/37 câu qua giao diện. **Nhưng câu phổ biến nhất là "đi chợ …" lại bị hiểu thành khoản thu** (QA-01). Đây cũng là câu ví dụ có sẵn trong app.
- Rủi ro lớn nhất nằm ở **an toàn dữ liệu**: khôi phục từ file hỏng xoá sạch sổ (QA-02), localStorage hỏng thì bị ghi đè (QA-03), bấm nhầm "Khớp số dư" đưa ví về 0 (QA-05), bộ nhớ đầy thì lưu thất bại mà không báo (QA-06).
- Số liệu phân tích bị lệch vì tiền người khác trả lại khi chia tiền bị tính là thu nhập (QA-04).
- Hiệu năng tốt: 5.000 giao dịch vẫn vẽ mọi màn dưới 200 ms.

## 2. Bảng lỗi

Gói chịu trách nhiệm: A = store/parser/capture/home · B = onboarding/settings/profile/members/accounts/recurring/goals/budgets/formulas · C = analysis/charts/reports/history/io/data · Lead = app.js/ui.js/base.css/tokens.css/sw.js/lock.js/ocr.js

| ID | Mức | Màn | Bước tái hiện | Kết quả thực tế | Kỳ vọng | Gói | Ảnh |
|---|---|---|---|---|---|---|---|
| QA-01 | **Nghiêm trọng** | Ghi khoản (parser) | Gõ hoặc nói "đi chợ 230k", "đi chợ 750k", "đi chợ bảy trăm rưỡi" | Thẻ hiện **Khoản thu**, không có hạng mục, mở sẵn bảng chọn hạng mục **thu** (Lương, Thu nhập thêm…). Người dùng phải tự đổi sang Khoản chi rồi chọn lại hạng mục. "Đi chợ 230k sáng nay" chính là câu ví dụ trong `EXAMPLES` của capture.js. | Chi · Đi chợ, siêu thị | A (`parser.js` ~dòng 567) | `cap390_picker_07.png`, `bug_dicho_card.png` |
| QA-02 | **Nghiêm trọng** | Cài đặt → Khôi phục | Khôi phục file `{"version":2,"transactions":[{"id":1},null,"x"],"accounts":5}` rồi bấm "Khôi phục" | File được nhận. Sổ thật **127 khoản → 3 khoản rác**, `onboarded=false`, app đẩy về màn khởi tạo. Không có bản dự phòng tự động trước khi thay. | Kiểm cấu trúc kỹ (giao dịch phải có id/type/amount/date hợp lệ, accounts phải là mảng…). File sai thì báo lỗi và giữ nguyên dữ liệu. Nên tự lưu bản trước khi thay (`jingle:v2:before-restore`). | A (`store.importJSON`) + B (`settings.js` importData) | `set_restore_broken.png` |
| QA-03 | Cao | Khởi động app | localStorage `jingle:v2` bị hỏng (JSON cắt cụt) → mở app → bấm 1 bước khởi tạo | `load()` âm thầm dùng dữ liệu mặc định và đưa về màn khởi tạo. Lần `persist()` đầu tiên **ghi đè chuỗi gốc**, mất hẳn khả năng cứu dữ liệu. | Lưu chuỗi hỏng sang khoá dự phòng (`jingle:v2:corrupt-<ts>`) trước khi ghi đè, kèm thông báo cho người dùng | A (`store.js` load/persist) | — |
| QA-04 | Cao | Báo cáo, Trang chủ, Lịch sử | Ghi khoản chia tiền 300k (phần mình 100k) → `settleSplit` (Lan trả 100k) | Khoản 'thu' có `settlesTxId` bị cộng vào **thu nhập**: `monthSummary.income` +100k, `analysis.summarize().income` +100k, kéo theo tỉ lệ tiết kiệm, "Thu tháng này", tổng "Đã thu" ở Lịch sử, 50/30/20. Chính `store.js:882` đã ghi chú "phân tích nên loại khỏi thu nhập" nhưng chưa nơi nào loại. | Bỏ khoản có `settlesTxId` khỏi thu nhập ở `summarize` (analysis.js:198, 178, 445), `monthSummary` (store.js:1056), `history.js:153`, home | C + A | — |
| QA-05 | Cao | Ví & tài khoản → Khớp số dư | Mở "Khớp số dư", không nhập gì, bấm "Khớp" | Ví Techcombank về **0đ**, tạo điều chỉnh −44.771.000đ, "Có thể tiêu" 45,9tr → 1,2tr. Không hỏi xác nhận, không có Hoàn tác. | Ô trống thì không cho bấm Khớp (hoặc điền sẵn số dư hiện tại). Chênh lớn thì hỏi xác nhận. Thêm nút Hoàn tác vào toast. | B (`accounts.js` matchSheet) | `match_empty.png` |
| QA-06 | Cao | Toàn app (lưu) | Dữ liệu lớn hoặc bộ nhớ trình duyệt đầy | `persist()` bắt lỗi QuotaExceeded và chỉ ghi `console.warn`. Người dùng vẫn thấy "Đã ghi" nhưng dữ liệu không được lưu. Thực đo: 5.000 giao dịch ≈ 2,1 MB (43% của 5 MB). Cảnh báo dung lượng chỉ hiện trong Cài đặt khi ≥70%. | Lưu thất bại thì báo lỗi rõ và gợi ý sao lưu hoặc xuất file. Hiện cảnh báo dung lượng ở Trang chủ từ khoảng 60%. | A (`store.js` persist) | — |
| QA-07 | Trung bình | Link chia sẻ công thức | Người dùng mới mở `#/f=%E0%A4%A` (link bị cắt khi gửi qua chat) | `decodeURIComponent` ném `URIError: URI malformed` không được bắt → **màn hình trắng**. | Bắt lỗi rồi hiện màn "Link công thức bị hỏng" (màn này đã có sẵn) | Lead (`app.js` parseHash) | `badlink_newuser.png` |
| QA-08 | Trung bình | Mọi sheet chồng sheet (thẻ xác nhận → chọn hạng mục/người/ngày) | Mở thẻ xác nhận → mở bảng chọn → chạm vào vùng của thẻ bên dưới | Mọi `.sheet` cùng z-index 51, mọi backdrop cùng 50. Backdrop của sheet thứ 2 nằm **dưới** sheet thứ 1: sheet dưới không bị làm mờ, chạm vào nó thì bấm nhầm nút bên dưới, còn bảng chọn vẫn mở. Chỉ chạm phần trên cùng màn hình mới đóng được. | Sheet mở sau phải có z-index cao hơn (tăng dần theo thứ tự mở) | Lead (`ui.js` sheet, `base.css`) | `cap390_picker2_07.png` |
| QA-09 | Trung bình | Lịch sử → chọn nhiều | Nhấn giữ 1 dòng → kéo xuống cuối danh sách | Thanh "Đã chọn…" che 1–2 dòng cuối, không cuộn thêm được, không chọn được các dòng đó | Thêm khoảng đệm dưới bằng chiều cao thanh công cụ khi đang chọn nhiều | C (`history.js`/CSS) | `hist_bulk_bottom.png` |
| QA-10 | Trung bình | Lịch sử → sửa hàng loạt → Hạng mục | Lọc "Thu" → chọn 2 khoản thu → Hạng mục → "Ăn uống" | Danh sách chỉ có hạng mục chi. Sau khi áp: giao dịch `type=thu` mà `categoryId=an-uong` (dữ liệu mâu thuẫn). `updateTransactions` không kiểm. | Chỉ hiện hạng mục cùng loại; chọn lẫn thu + chi thì ẩn nút Hạng mục. Store từ chối hạng mục khác loại. | C + A | — |
| QA-11 | Trung bình | Toast (ghi liên tục) | Dùng "Lưu & ghi tiếp" 3 lần liên tiếp | Toast xếp chồng không giới hạn ở đầu màn, che tiêu đề và nút **X đóng** của thẻ xác nhận trong ~4,5 giây. Ở Lịch sử, các toast "Đã bỏ khoản vừa ghi" che tiêu đề. | Giữ tối đa 1–2 toast (toast mới thay toast cũ), hoặc đặt toast ở cạnh dưới phía trên tab bar | Lead (`ui.js` toast) | `contact_cards.png`, `cap375_toast_saved.png` |
| QA-12 | Trung bình | Trang chủ | Khởi tạo "Để sau" → ghi "nhận lương 25 triệu" | Thẻ chính vẫn ghi "Nhập thu nhập để biết mỗi ngày tiêu được bao nhiêu" và không hiện "Thu tháng này" dù đã có 25–50tr thu | Khi chưa khai thu nhập, dùng tổng thu đã ghi trong tháng (hoặc gợi ý "Dùng 25tr làm thu nhập tháng?") | A (`home.js`) | `cap390_home_after.png` |
| QA-13 | Trung bình | Báo cáo/Lịch sử với dữ liệu sai kiểu | Nạp state có giao dịch `date:null`, phần tử `null`, `accounts:"abc"` (có thể đến từ QA-02/CSV hỏng) | `pageerror: Cannot read properties of null (reading 'startsWith')` / `(reading 'split')` ở Báo cáo | `ensureShape` lọc bỏ hoặc sửa giao dịch thiếu trường bắt buộc | A (`store.js` ensureShape) | `edge_badshape_home.png` |
| QA-14 | Thấp | Chia tiền | Ghi khoản chia → thu lại 1 người → xoá khoản gốc | Khoản "Nhận lại tiền chia" vẫn còn (mồ côi). Hoàn tác xoá thì tạo lại giao dịch với **id mới**, làm đứt liên kết `settlesTxId`. | Xoá khoản gốc thì hỏi có xoá khoản thu lại không. Hoàn tác thì giữ nguyên id. | A | — |
| QA-15 | Thấp | Store (nhập liệu) | `addTransaction({amount: 0 \| '45k' \| -50000})` | Lưu được 0đ; '45k' thành 0; số âm tự đổi thành dương. Giao diện chặn được nhưng đường nhập file/API thì không. | Từ chối số tiền ≤ 0 hoặc không phải số (trừ loại 'dieu-chinh') | A | — |
| QA-16 | Thấp | Thẻ xác nhận (luật học) | Ghi "cà phê Highlands 55k" → sau đó "cà phê ba chục" | Viên **🏪 Highlands ✨** tự gắn vào khoản cà phê chung chung | Chỉ học nơi chi khi ghi chú trùng hẳn hoặc độ tin cao; với cụm chung như "cà phê" thì để trống | A (`store.suggestFor`) | — |
| QA-17 | Thấp | Lịch sử → tìm kiếm | Tìm chuỗi có chữ số, VD `<img src=x onerror=alert(1)>` hay "phở 45" | Ra 7 kết quả không liên quan: mọi số tiền chứa chữ số "1" đều khớp (OR giữa chữ và số) | Chỉ so số tiền khi cả câu tìm là số; nếu không thì so chữ | C (`history.js:127`) | `hist_search_xss.png` |
| QA-18 | Thấp | Nhiều màn | Đo vùng chạm | Dưới 44px: chip Lịch sử/Dữ liệu cao 32px; nút chọn kỳ Báo cáo 34px; chip khởi tạo 40px; ↑↓ ở Mục tiêu 32×28; switch cao 26px; "Ẩn gợi ý" trên Trang chủ 32×32; icon-btn 40×40 | ≥ 44×44 (có thể nới vùng chạm bằng padding hoặc ::after) | Lead (base.css) + B/C | `s390_history.png` |
| QA-19 | Thấp | Nút chọn kỳ/chế độ (segmented), nền sáng | Đo tương phản | Chữ nút chưa chọn `#66716C` trên `#F1F1EC` = 4,47:1 (< 4,5) | Đậm thêm 1 bậc (`--ink-3` tối hơn) | Lead (tokens.css) | — |
| QA-20 | Thấp | Khởi tạo | Điền tên, con, đang ở bước Thu nhập → tải lại trang | Dữ liệu đã lưu (tên, con) nhưng quay về màn Chào. Thu nhập gõ dở bị mất. | Nhớ bước đang làm (`meta.onboardStep`) và mở lại đúng bước | B | `reload_onboarding.png` |
| QA-21 | Thấp | Khởi tạo bước 6 | Xem lưới chip khoản cố định | Thiếu chip **"Khác"** (đặc tả 4.2 có) | Thêm chip Khác cùng ô nhập tên | B | `w390_ob_5.png` |
| QA-22 | Thấp | Báo cáo | Xem tháng có khoản "Tiết kiệm" | "Còn lại 13,6tr" nhưng "giữ lại 67%" (tỉ lệ tính cả hạng mục tiết kiệm) → người dùng thấy hai số mâu thuẫn. Sheet "Chọn kỳ khác" lặp lại 3/6/12 tháng đã có trên thanh. Khối Tài sản: "Quỹ dự phòng 70tr" ngay trên "Quỹ dự phòng 6 tháng 79tr/120tr". | Ghi rõ "kể cả 8tr đã để dành"; sheet chỉ hiện kỳ chưa có trên thanh; thống nhất cách tính quỹ dự phòng | C | `rep_month_crop.png` |
| QA-23 | Thấp | Màn khoá → "Quên mã PIN" | Xem mã lock.js | Nút "Xóa dữ liệu và bắt đầu lại" gán cứng `background:#fff` (lộ trắng ở chế độ tối, trái AC19) và xoá sạch mà không gợi ý sao lưu | Dùng token màu; nhắc "dữ liệu sẽ mất, không khôi phục được" | Lead (`lock.js`) | — |
| QA-24 | Thấp | Ví → thẻ tín dụng | Đặt ngày đến hạn 30 hoặc 31 | `dueLabel` cắt ngày tối đa 28 → hiện "đến hạn 28/1" | Dùng ngày cuối tháng nếu tháng không có ngày 30/31 | B (`accounts.js` dueLabel) | — |
| QA-25 | Thấp | Parser — ngày | "ngày 30/2 ăn phở 45k", "ngày 31/11…", "ngày mai đóng học 2tr" | Ngày không hợp lệ thì lặng lẽ thành hôm nay; ngày tương lai được nhận dù ô chọn ngày giới hạn tối đa là hôm nay | Báo "ngày không hợp lệ" trên thẻ; hỏi lại khi là ngày tương lai | A | — |
| QA-26 | Thấp | Khoản định kỳ → "Đã trả" | Bấm Đã trả ở màn Khoản định kỳ | Ghi luôn, không có Hoàn tác (Trang chủ thì có) | Thống nhất: thêm Hoàn tác | B (`recurring.js`) | — |
| QA-27 | Thấp | Service worker | Xem mã sw.js | Chỉ đăng ký trên https. Khi tự đăng ký trên localhost và chuyển ngoại tuyến thì Trang chủ, Báo cáo vẫn chạy tốt. Hai điểm cần sửa: SHELL đang cache cả `tests/fixtures/state-v2.json` (đưa file test lên bản phát hành); chiến lược stale-while-revalidate có thể trộn module cũ và mới trong lần cập nhật giữa chừng (an toàn nếu luôn đổi VERSION). | Bỏ file fixture khỏi SHELL (hoặc chuyển sang `data/demo.json`); nhắc đổi VERSION mỗi lần phát hành | Lead | `edge_offline_reports.png` |
| QA-28 | Thấp | Thẻ xác nhận khổ nhỏ | Mở thẻ ở 360×740 và 375×667 | Thẻ phải cuộn 83px (360) và 151px (SE). Nút Lưu vẫn dính đáy nên vẫn bấm được, nhưng ô ghi chú và viên chi tiết bị chân thẻ che. AC4 chỉ yêu cầu khổ 390. | Ở màn thấp, thu gọn khối câu hỏi tuỳ chọn hoặc giảm khoảng cách | A (capture CSS) | `cap375_card_00.png` |
| QA-29 | Thấp | Chữ trên giao diện | Trang chủ "Hôm nay có thể tiêu ~2,2tr" và Ví "Có thể tiêu 45,9tr" | Cùng chữ "có thể tiêu" cho hai khái niệm khác nhau | Ví: đổi thành "Tiền đang có (ví tiêu được)" | A/B (copy) | `c_dark.png` |

## 3. Kiểm tra AC1–AC29

| AC | Kết quả | Bằng chứng |
|---|---|---|
| AC1 | Đạt | "ăn phở 45k" (người dùng mới): Lưu bấm được ngay. Câu hỏi "Khoản này là…" là tuỳ chọn, có nút Bỏ qua. `cap390_card_00.png` |
| AC2 | Đạt | Cân bằng: tối đa 1 câu hỏi ở cả 37 câu. Nhanh: 0 câu hỏi ("mua áo 500k", "tiền điện 1tr", "ăn trưa 50k"). Nút Lưu luôn bấm được. |
| AC3 | Đạt | Từ lần 2 đã có sẵn `🙂 Mình ✨`, `🟡 Mong muốn ✨`, không hỏi gì. `ac3_third.png` |
| AC4 | Đạt (390×844) | Thẻ không phải cuộn (scrollHeight − clientHeight = 0), nút Lưu đáy ở 812/844. Ở khổ nhỏ hơn: xem QA-28. |
| AC5 | Đạt | "học phí cho con 4tr5 hằng tháng ngày 10" → Recurring "Học phí cho con" 4.500.000, day=10, giao dịch có `recurringId`. Hoàn tác thì xoá cả Recurring. |
| AC6 | Đạt | Màn sửa hiện đủ viên. Đổi "Chi cho" thì `auto` từ `[necessity, fixed, forWho]` còn `[necessity, fixed]`. |
| AC7 | Đạt (code) | aria-label "Chi cho: Mình, Jingle đoán" trên `<button>`. Chưa thử bằng VoiceOver/TalkBack thật. |
| AC8 | Đạt | Khoản hạn ngày mai hiện trong "Sắp đến hạn". Bấm "Đã trả" thì tạo 1 giao dịch và dòng biến mất ngay. `set_home_due.png` |
| AC9 | Đạt | Trang chủ luôn chỉ có 1 `.home-tip`. |
| AC10 | Đạt | Người dùng mới: lời chào + mic + Gõ/Ảnh/Dán + 1 dòng hướng dẫn, không có khối rỗng. `w390_ob_10.png` |
| AC11 | Đạt | `runAutoLog()` gọi 3 lần liên tiếp: lần lượt ghi 2, 0, 0 khoản. |
| AC12 | Đạt | "mua sữa cho na 300k" → forWho = id Bé Na |
| AC13 | Đạt | Ví 5tr, chi 200k → 4.800.000. Chuyển 1tr sang ví khác: tổng tiêu được không đổi (kiểm cả bằng store lẫn giao diện). |
| AC14 | Đạt (một phần) | Có `RRULE:FREQ=MONTHLY;BYMONTHDAY=10`, `VALARM TRIGGER:-P2D`, xuống dòng CRLF, escape `, ; \ \n` đúng. Ngày 31 → `BYMONTHDAY=-1`. Chưa mở thử trên Lịch iOS/Google. |
| AC15 | Đạt | `#/recurring?fromTx=tx001` điền sẵn tên "Highlands" (lấy nơi chi thay ghi chú "Cà phê"), 65.000, ngày 1, bắt đầu 2026-10-01, Hằng tháng. `set_rec_fromtx.png` |
| AC16 | Đạt | Đi hết bằng "Để sau": 10 chạm, khoảng 5 giây (máy); sau đó ghi được ngay. Đúng ở cả 3 khổ màn. |
| AC17 | Đạt | Chọn Tiền nhà/Điện/Nước → đúng 3 Recurring |
| AC18 | Đạt | Thêm mục tiêu: 40% → 50%. Trọng số khớp bảng 4.1 (tổng 100). |
| AC19 | Đạt (ghi chú) | Rà 12 màn và thẻ xác nhận ở chế độ tối: không có nền trắng. Riêng nút trong màn khoá gán cứng #fff (QA-23). |
| AC20 | Đạt | Dữ liệu v1 (73 khoản) → v2 đủ 73, tổng chi từng tháng khớp, `kheochi:v1` được giữ lại. Mục tiêu "Mua nhà" ở ưu tiên 1. `edge_v1_goals.png` |
| AC21 | Đạt | Nhập CSV sao kê lần 1 thêm 4 khoản; lần 2 nút thành "Nhập 0 khoản" và bị khoá, không thêm gì. |
| AC22 | Đạt (một phần) | Có BOM UTF-8, tiêu đề tiếng Việt đúng. Chưa mở thử bằng Excel thật. |
| AC23 | Đạt | Unit test io; CSV tự tạo có `"THANH TOAN WINMART, HN"` và dòng trống được đọc đúng. |
| AC24 | Đạt | Unit test analysis (fixture) |
| AC25 | Đạt | Unit test analysis "AC25 whatIf 3 ca" |
| AC26 | Đạt | Unit test analysis "AC26 cashflow" |
| AC27 | Đạt | Báo cáo tháng: 1 biểu đồ đang hiện, 3 nhận xét, "Xem thêm 15 gợi ý". `rep_month_crop.png` |
| AC28 | Đạt | Sửa hàng loạt 11 khoản: đếm `setItem('jingle:v2')` = 1 lần |
| AC29 | Đạt | Khoản 300k chia 3 (phần mình 100k): `effectiveAmount` = 100k, ăn uống chỉ cộng phần của mình. Phần thu lại thì bị tính sai: xem QA-04. |

## 4. Câu parser hiểu sai / đáng chú ý

Đã thử 70 câu trực tiếp (`parser_cases.mjs`, có thành viên Bé Na/Mẹ) + 25 câu ca biên (`p2.mjs`) + 15 câu về ngày (`p3.mjs`) + 40 câu qua giao diện ở mỗi khổ màn. Các dạng sau **đều đúng**: có dấu và không dấu, "2 củ", "1tr2", "1 tr 5", "1,5tr", "1.5 triệu", "bảy trăm rưỡi", "hai triệu rưỡi", "một trăm năm mươi nghìn", "ba chục", "5 chục", "2 lít"=200k, "1 lít rưỡi"=150k, tin nhắn ngân hàng VCB/TPBank (dấu ±, ND:, SD), câu nhiều khoản "phở 45k, gửi xe 5k và cà phê 30k" (tách 3), "cho na/bé na/con/mẹ/cả nhà", "ở Winmart", "hằng tháng ngày 10", "lỡ tay"→bốc đồng, "chia đôi"→phần mình 60k, "hôm qua/hôm kia/thứ 2 tuần trước/tối qua 22h", qua năm (1/1 "hôm qua" → 31/12), 29/2 năm nhuận.

| Câu | Kết quả | Kỳ vọng | Mức |
|---|---|---|---|
| đi chợ 230k | **thu**, không hạng mục | chi · di-cho | Nghiêm trọng (QA-01) |
| đi chợ 750k | **thu**, không hạng mục | chi · di-cho | QA-01 |
| đi chợ bảy trăm rưỡi | **thu**, không hạng mục | chi · di-cho | QA-01 |
| đi chợ năm trăm | **thu**, không hạng mục | chi · di-cho | QA-01 |
| (đối chứng) chợ 200k / đi chợ hết bảy trăm rưỡi / đi chợ Winmart 320k | chi · di-cho (đúng) | — | — |
| ngày 30/2 ăn phở 45k · ngày 31/11 ăn phở 45k | ngày = hôm nay, ghi chú giữ "Ngày 31/11 ăn phở" | báo ngày không hợp lệ | Thấp (QA-25) |
| đêm giao thừa mua hoa 300k | ngày = hôm nay | (Could) hiểu "giao thừa" | Thấp |
| ngày mai đóng học 2tr · 28/12 (khi hôm nay 26/12) | ngày tương lai | hỏi lại | Thấp (QA-25) |
| chi 10 tỷ mua nhà | mua-sam | nha-cua hoặc tiết kiệm/đầu tư | Thấp |
| chuyển khoản cho chị Lan 500k | chi, không hạng mục (app hỏi) | chấp nhận được; có thể gợi ý "trả hộ/cho mượn" | Thấp |
| ăn phở 0k | 1.000đ | hỏi lại số tiền | Thấp |
| ăn phở -45k | 45.000 chi (bỏ dấu trừ) | chấp nhận được | — |
| cà phê ba chục (sau khi đã ghi cà phê Highlands) | tự gắn nơi chi Highlands ✨ | để trống nơi chi | Thấp (QA-16) |

Nguyên nhân QA-01: trong `typeCues()` (parser.js ~567), regex đuôi câu `^(?:duoc )?(?:…|di|…)(?: [a-z]+)? cho$` chạy trên chữ đã bỏ dấu. "đi chợ" bỏ dấu thành "di cho", trùng với "dì cho" (dì cho tiền → thu). Cách sửa: kiểm trên chữ gốc còn dấu (`R`) khi câu có dấu, hoặc loại trường hợp từ cuối là "chợ".

## 5. Hiệu năng

Đo thời gian từ đổi route tới 2 khung hình sau khi vẽ (Chrome headless, máy chủ kiểm):

| Dữ liệu | Trang chủ | Lịch sử | Báo cáo (tháng) | Báo cáo 12T | Thêm 1 khoản (persist + vẽ) | Dung lượng |
|---|---|---|---|---|---|---|
| 1 giao dịch | 48 ms | 46 ms | 62 ms | 69 ms | 27 ms | 19 KB |
| 5.000 giao dịch (2 năm) | 61 ms | 90 ms | 170 ms | 168 ms | 69 ms | 2.166 KB (≈43% hạn mức 5 MB) |

- Gõ tìm kiếm trong Lịch sử với 5.000 khoản: khoảng 45 ms, chưa tính 160 ms chờ gõ xong.
- Kết luận: đủ nhanh. Giới hạn thật là **dung lượng localStorage**: khoảng 11–12 nghìn giao dịch thì đầy, tương đương 7–8 năm nếu ghi 4 khoản/ngày, sớm hơn nếu ghi chú dài. Cần xử lý QA-06 trước khi phát hành rộng.
- Ngoại tuyến: tự đăng ký `sw.js` trên localhost → tải lần đầu → `set_offline(True)` → tải lại: Trang chủ và Báo cáo vẫn chạy đúng. App thật chỉ đăng ký SW trên https nên trên bản cài từ GitHub Pages cần thử lại.

## 6. Giao diện (thoáng, gọn, tươi)

- Bố cục gọn, khoảng trắng đều, thẻ bo tròn, chữ tiếng Việt đúng dấu. Không thấy chữ tiếng Anh hay chính tả sai trên các màn đã rà. Chế độ tối đẹp và đủ tương phản.
- Màu chủ đạo xanh ngọc nhạt còn "an toàn", chưa thật tươi trẻ: thẻ chính gần như trắng xanh, nút mic là điểm nhấn duy nhất. Đề xuất cho nhóm thiết kế (không tính là lỗi): tăng độ bão hoà của thẻ chính, dùng màu nhấn thứ hai (cam san hô/vàng) cho số liệu tích cực và chip đang chọn.
- Chỗ chật: hàng viên chi tiết trong thẻ xác nhận phải cuộn ngang (chữ "Tài khoản ngân hà…" bị cắt ở mép), có thể rút gọn tên ví thành "Ngân hàng". Màn Lịch sử có 3 hàng bộ lọc (loại, hạng mục/lọc, tháng) chiếm khoảng 1/4 màn.

## 7. Code review nhanh

- **escapeHTML**: các chỗ chèn dữ liệu người dùng đều qua `esc/escapeHTML`. Phép thử XSS lúc chạy (12 màn + sheet + báo cáo mở hết các khối) không kích hoạt lần nào.
- **Listener**: các view đều trả về hàm huỷ `store.subscribe`. history.js gỡ cả `window scroll`. lock.js gỡ `keydown` khi bàn phím PIN rời DOM. `installAutoLock` có cờ chống cài trùng. Không thấy rò rỉ.
- **Tính tiền**: `amount` được làm tròn khi lưu (1234,56 → 1235). Các phép chia có chặn 0 (`income > 0 ? … : null`, `daysLeft ≥ 1`). Unit test kiểm insight không ra NaN.
- **Insight**: số liệu đều có nguồn (hạn mức, khoản định kỳ, thói quen). Đơn giá giả định có ghi "giả định tham khảo". Có 2 chỗ dễ gây hiểu nhầm: tỉ lệ "giữ lại 67%" tính cả tiết kiệm (QA-22); so sánh "−26% so với tháng trước" khi tháng này chưa hết (nên ghi "tới ngày 26").
- **`settlesTxId`**: bị tính là thu nhập ở mọi nơi (QA-04).
- `store.importJSON` / `ensureShape` kiểm dữ liệu quá lỏng (QA-02, QA-13). `load()` nuốt lỗi rồi ghi đè dữ liệu (QA-03). `persist()` nuốt lỗi (QA-06).
- `app.js parseHash`: `decodeURIComponent` không có try (QA-07).

## 8. Ưu tiên sửa đề xuất

1. QA-01 (parser "đi chợ"): sửa nhanh, ảnh hưởng ngay tới trải nghiệm hằng ngày.
2. Gói an toàn dữ liệu: QA-02, QA-03, QA-05, QA-06, QA-13.
3. QA-04 (thu nhập bị cộng sai).
4. QA-07, QA-08, QA-11 (Lead, giao diện chung), rồi QA-09, QA-10, QA-12.
