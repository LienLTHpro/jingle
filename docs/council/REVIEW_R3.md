# Hội đồng review sản phẩm, vòng 3 (R3)

- Ngày: 26/12/2026. Bản kiểm: `kheo-chi` commit `8f871f6` (SW `jingle-v2.1.1`), chạy local cổng 8820.
- Cách làm: Chrome thật + Playwright, khổ 390×844, vi-VN, giờ Asia/Ho_Chi_Minh, **cả chế độ Sáng và Tối** (`color_scheme='dark'`). Đi trọn khởi tạo như chị Li (tên Liên, chồng anh Tuấn, con Uyên 2009, có bố mẹ, thu nhập 45tr, 3 ví, 6 khoản cố định), ghi 7 câu, rồi xem Trang chủ, Lịch sử, Báo cáo, Cài đặt, Khoản định kỳ, Mục tiêu, Hồ sơ.
- Script: `/home/claude/qa/council/walk.py` (đi trọn luồng), `amt.py`, `amt2.py` (ô tiền), `icon.py` (icon trên nền tối). Ảnh gốc: `/home/claude/qa/council/shots/` (`l_` sáng, `d_` tối). **Ảnh ghép Sáng (trái) | Tối (phải):** `/home/claude/qa/council/pairs/`.
- Hội đồng 6 vai, mỗi vai review độc lập rồi thảo luận chéo. Hội đồng **không sửa code app** (một team khác đang sửa onboarding và ô nhập tiền).

---

## 0. Tóm tắt cho chị Li

1. **Chị nói đúng ở cả 7 điểm.** Hội đồng tái hiện được hết. Tên "Jingle" và slogan là do AI tự chọn, chưa qua duyệt. Hội đồng xin lỗi vì để lọt.
2. **Tên:** đề xuất top 3 là **Chipi**, **Sayvi**, **Kipi**. Hội đồng nghiêng về **Chipi**: đọc "Chi-pi" tự nhiên, gọi "Chipi ơi" rất dễ thương, gợi "chi" và "chíp chíp", chưa thấy app tài chính nào trùng. Jingle xếp thứ 5/8.
3. **Slogan:** đề xuất **"Nói một câu, tiền rõ đường đi"**. Hai phương án dự phòng: "Biết tiền đi đâu, giữ tiền cho nhà" và "Mỗi đồng đều có chỗ về".
4. **Màn "Xong rồi":** đổi thành màn **"Sổ nhà Liên đã sẵn sàng!"** có tổng hợp những gì vừa thiết lập. Câu mời không bắt "nói khoản chi đầu tiên" mà hỏi "Hôm nay đã tiêu gì?" (3 phương án ở mục 5).
5. **Khởi tạo, bước Khoản cố định:** 6 khoản dài 1.870px, khoảng 2,2 màn hình. Hội đồng thống nhất: mỗi lần chỉ mở 1 thẻ, nhập xong thì co thành 1 dòng, cuối bước hiện tổng "6 khoản · ~X/tháng". Thêm nút **"＋ Khoản khác"** để tự đặt tên.
6. **Danh mục:** thêm hạng mục đã làm được nhưng giấu sâu trong Cài đặt. **Bớt (ẩn/xoá) thì giao diện chưa có**, dù code bên dưới đã có sẵn. Cần đưa ra ngay trong thẻ ghi khoản và trong khởi tạo.
7. **Ô số tiền:** sửa giữa số chưa thuận tay. Xoá ngay sau dấu chấm thì không có tác dụng. Trên iPhone, con trỏ dễ nhảy về cuối. Cần sửa theo hướng "chạm vào là chọn cả số, gõ đè", thêm phím "000".
8. **Chế độ tối:** chữ đọc tốt (đều ≥ 5:1), nhưng **khung và viền gần như biến mất**: viền ô nhập 1,5:1, thẻ so với nền 1,1:1, hero so với nền 2,0:1. Chip đang chọn tô kín bạc hà neon thì chói khi xem ban đêm. Có bảng token mới ở mục 6.
9. **Số liệu (kế toán):** khoản 24tr bảo hiểm và 48tr học phí để mặc định "Hằng tháng" nên app tính cố định 73,7tr/tháng, lớn hơn thu nhập 45tr, mà không hỏi lại. Ví chưa nhập số dư lại hiện "−61,6tr". Khởi tạo ngày 26 mà vẫn tính "có thể tiêu ~6tr/ngày".
10. **Đề xuất quyết định:** chị chọn tên (mục 3) và slogan (mục 4), chọn 1 trong 3 câu cho màn Xong (mục 5). Team kỹ sư làm ngay 8 việc P0 ở mục 7, xong thì hội đồng nghiệm thu lại cả Sáng và Tối.

---

## 1. Những gì hội đồng thấy (bằng chứng chung)

| # | Quan sát | Ảnh |
|---|---|---|
| Q1 | Slogan đang dùng ở 2 nơi khác nhau: màn chào "Nói là ghi. 2 phút để Jingle hiểu nhà mình." (`js/views/onboarding.js:296`), chân Cài đặt "Nói là ghi, tiêu khéo mỗi ngày" (`js/views/settings.js:151`). Không thống nhất. | `pairs/01_welcome.png` |
| Q2 | Bước Khoản cố định: mỗi khoản là một thẻ cao khoảng 230px (ô tiền, dòng "= 200.000đ", 4 chip chu kỳ chiếm 2 hàng, ô ngày). Chọn 6 khoản thì `scrollHeight` 1.870px. Không có thẻ nào co lại, không có dòng tổng, không có nút thêm khoản riêng. | `pairs/08_fixed_top.png`, `shots/l_09_fixed_full.png` |
| Q3 | Chip chu kỳ mặc định là "Hằng tháng" cho cả **Học phí** và **Bảo hiểm**. Gõ 48tr và 24tr rồi bấm Tiếp, app ghi nhận cố định **73.650.000đ/tháng** (thu nhập 45tr) mà không cảnh báo gì. Báo cáo sau đó: "Có thể hụt ~85,6tr vào ngày 1/1". | `pairs/33_recurring.png`, `pairs/25_reports.png` |
| Q4 | Màn Xong: "Xong rồi, Liên!" + "Thử nói khoản chi đầu tiên nhé." Không có tóm tắt gì về những thứ vừa thiết lập. | `pairs/16_done.png` |
| Q5 | Trang chủ ngay sau khởi tạo (26/12): "Hôm nay có thể tiêu **~6.000.000đ**", tức cả ngân sách tháng 36tr chia cho 6 ngày cuối tháng. | `pairs/17_home.png` |
| Q6 | Sau 6 khoản (đi chợ, biếu mẹ, giỗ, để dành 10tr, học phí 48tr, mừng cưới): trang chủ hiện nhãn vàng "Tháng này đã chi hơn dự kiến **15.570.000đ**", "Nhiều nhất: Con cái 48tr". Khoản học phí này đã có trong kế hoạch và đã khớp với khoản định kỳ, nhưng vẫn bị tính là "chi hơn dự kiến". | `pairs/21_home_after.png` |
| Q7 | Cài đặt → Ví & tài khoản: "1 ví · có thể tiêu **−61,6tr**", vì chưa có số dư đầu nên lấy 0 trừ đi các khoản đã chi. | `pairs/27_settings.png` |
| Q8 | Hiểu câu: "đi chợ 420k" ra Đi chợ, Thiết yếu. "biếu mẹ" ra Phụng dưỡng bố mẹ. "giỗ ông" ra Thờ cúng. "chuyển 10 triệu vào quỹ du học" ra **Để dành**, không tính vào chi (Báo cáo: Đã chi 51,57tr, Để dành 10tr, cộng đúng). "cf highland 55k với grab về 85k" tách được 2 khoản. | `pairs/18_confirm_0.png`, `pairs/19_confirm_1.png`, `pairs/20_confirm_4.png`, `pairs/23_history.png` |
| Q9 | Hạng mục: Cài đặt → Hạng mục có nút "Thêm hạng mục chi/thu" (`settings.js:213`), nhưng hạng mục mới **phải tự vào Công thức gán hũ** mới có hạn mức. **Không có nút Ẩn/Xoá** ở giao diện, dù `store.hideCategory` và `store.deleteCategory` đã có (`store.js:385, 405`). Thẻ ghi khoản chỉ có "Khác ›" để chọn trong danh sách sẵn có. | `pairs/27_settings.png` |
| Q10 | Ô tiền khởi tạo (`bindMoneyInput`, `js/views/formulas.js:63-98`): trên máy ảo, chèn hoặc xoá giữa số thì được (45.000.000, đặt con trỏ sau số 4, xoá rồi gõ 3, ra 35.000.000). **Xoá ngay sau dấu chấm thì không có tác dụng** (45.000.000 vẫn là 45.000.000, con trỏ chỉ lùi qua dấu chấm). Ô tiền ở thẻ ghi khoản (`capture.js:691-699`) định dạng lại và gọi `setSelectionRange(cuối)` sau mỗi lần gõ. Trên iPhone Safari, đặt lại `value` trong sự kiện `input` thường đẩy con trỏ về cuối, đúng như chị mô tả "phải xoá cả loạt số 0". **Cần kiểm trên iPhone thật.** | log `amt.py`/`amt2.py` |
| Q11 | Gợi ý hạn mức khi khởi tạo chỉ có **Ăn uống** (ăn ngoài, cà phê) và **Mua sắm**. Không có **Đi chợ**, khoản lớn nhất của nhà Việt. | `pairs/14_formula.png` |
| Q12 | Mục tiêu Nghỉ hưu tạo bằng giá trị mặc định ra "0đ / **29,8 tỷ** · cần 44tr/tháng · bằng 98% thu nhập". App có cảnh báo và nút Lùi hạn, nhưng con số mặc định quá xa thực tế nên gây hoảng. | `pairs/31_goals.png` |
| Q13 | Lịch sử: tên khoản bị cắt cụt ("Đóng học phí cho U…", "Chuyển vào quỹ du h…") vì cột số tiền rộng. | `pairs/23_history.png` |
| Q14 | Icon app (nền rừng đêm) trên hình nền đen hoặc xanh đậm: viền icon gần như mất, chỉ còn đồng xu và chữ j trôi nổi. Trên nền sáng thì rất nổi. | `shots/icon_on_bg.png` |

---

## 2. Nhận xét từng vai

### 2.1 Kế toán

**Đúng:** tách Chi / Thu / Để dành đúng. Báo cáo tháng 12: Đã chi 51.570.000 = 420k + 2tr + 650k + 48tr + 500k, đúng. Để dành 10tr không cộng vào chi. Khoản chuyển ví và điều chỉnh số dư không tính vào thu chi (thiết kế ở PRODUCT_V2 §3.10). Khớp học phí với khoản định kỳ ("Đánh dấu đã trả Học phí tháng 1?") là tốt.

**Sai hoặc thiếu:**
1. **Kiểm hợp lý khi khởi tạo (Q3).** Một khoản cố định hằng tháng lớn hơn 30% thu nhập, hoặc tổng cố định lớn hơn thu nhập, là dấu hiệu chọn nhầm chu kỳ. Phải hỏi lại: "24.000.000đ bảo hiểm này đóng **mỗi tháng** hay **mỗi năm**?". Mặc định chu kỳ theo loại: Học phí là Mỗi kỳ, Bảo hiểm là Hằng năm, còn lại là Hằng tháng.
2. **Số dư đầu kỳ (Q7).** Không nhập số dư thì không được hiện số âm. Ghi "Chưa có số dư đầu" kèm nút "Nhập số dư". Cuối tháng gợi ý "Khớp số dư" (đối soát) với ví ngân hàng.
3. **Kỳ đầu tiên (Q5).** Khởi tạo ngày 26 thì kỳ đầu chỉ còn 6 ngày. Ngân sách linh hoạt phải tính theo tỉ lệ ngày còn lại (36tr × 6/31 ≈ 7tr), hoặc ghi rõ "Tháng đầu, tính từ hôm nay". Nên có tuỳ chọn **kỳ theo ngày nhận lương** (10/12 đến 9/1), vì nhiều nhà Việt tính tháng theo kỳ lương.
4. **"Chi hơn dự kiến" (Q6).** Khoản cố định đã có kế hoạch và đã khớp (học phí 48tr) không phải là chi vượt. Hero nên tách: "Chi theo kế hoạch 48tr · Chi linh hoạt 3,6tr / 7tr".
5. **Khoản trả trước chia đều.** Báo cáo đã có `monthShare` (bảo hiểm năm chia 12). Nhưng biểu đồ "Chi tiêu đi đâu" dùng tiền thật (học phí 48tr chiếm gần hết donut). Cần nút gạt "Tiền thật / Tính đều theo tháng" (T-06 của R2), mặc định "Tính đều" trên Trang chủ.
6. **Cảnh báo dòng tiền.** "Có thể hụt ~85,6tr vào 1/1" xuất phát từ dữ liệu khởi tạo sai chu kỳ. Chỉ nên hiện khi đã có số dư thật, kèm nguyên nhân và nút sửa.

Ảnh: `pairs/25_reports.png`, `pairs/27_settings.png`, `pairs/33_recurring.png`.

### 2.2 Chuyên gia hoạch định tài chính cá nhân (CFP)

1. **Thứ tự ưu tiên** chuẩn là: chi thiết yếu và cố định, rồi **quỹ dự phòng 3–6 tháng chi cố định**, trả nợ lãi cao, bảo hiểm, rồi mới đến mục tiêu dài hạn (du học, nghỉ hưu). Khởi tạo hiện cho chọn "mục tiêu quan trọng nhất" mà không nhắc dự phòng. Đề xuất: nếu chưa có quỹ dự phòng, đặt nó làm mục tiêu số 1 mặc định, có câu giải thích ngắn.
2. **Giá trị mặc định của mục tiêu** (Q12) phải thận trọng và dựa trên thu nhập đã khai, không phải một con số "chuẩn" 29,8 tỷ. Hiện rõ giả định (lạm phát, lợi nhuận, tuổi nghỉ) **ngay trên thẻ**, không giấu trong phần thu gọn.
3. **Tỉ lệ:** 50/30/20 là mẫu Mỹ. Với nhà Việt có con và hỗ trợ bố mẹ, phần "nhu cầu" thường 60–70%. Gợi ý từ thói quen là đúng hướng, nhưng phải tính cả tiền chợ và các con (Q11).
4. **Gợi ý cắt giảm:** chỉ gợi ý cắt nhóm "Mong muốn" và "Bốc đồng", không bao giờ đụng khoản cố định, thờ cúng, phụng dưỡng (R2 đã làm phần lớn). Câu chữ nên dạng "Nếu bớt 500k cà phê/tháng thì quỹ du học xong sớm 2 tháng", không dùng câu ra lệnh.
5. **Miễn trừ:** thêm một dòng nhỏ cố định ở Mục tiêu và Báo cáo: "Số liệu tham khảo, không phải tư vấn đầu tư". Không gợi ý sản phẩm tài chính cụ thể.
6. **Lời hứa thương hiệu:** tránh slogan kiểu "tháng nào cũng dư" vì app không bảo đảm được điều đó.

Ảnh: `pairs/31_goals.png`, `pairs/14_formula.png`.

### 2.3 Quản gia / nội trợ đảm đang

1. **Danh mục phải theo nhà mình.** Mỗi nhà một kiểu: nhà có giúp việc, nhà nuôi chó mèo, nhà có người ốm thường xuyên, nhà buôn bán. Phải thêm được hạng mục **ngay lúc đang ghi** ("Thêm hạng mục 'Thú cưng'") và **ẩn** được hạng mục không dùng (nhà không có xe thì ẩn "Gửi xe, xăng").
2. **Khoản cố định hay gặp mà đang thiếu:** Giúp việc, Học thêm / năng khiếu, Biếu bố mẹ hằng tháng, Phí chung cư / dịch vụ, Gas, Sữa bỉm, Tiền chợ cố định đưa cho người đi chợ, Họ / hụi, Đóng quỹ lớp, Quỹ Tết. Cần thêm nút "＋ Khoản khác" để tự đặt tên.
3. **Đi chợ** là khoản lớn và đều nhất. Khởi tạo nên hỏi "Mỗi tuần đi chợ khoảng bao nhiêu?" thay cho câu trà sữa.
4. **Lịch Việt:** rằm, mùng một, giỗ (âm lịch), mùa cưới (tháng 9–12 âm), Tết (chia đều cả năm). App đã có hạng mục Thờ cúng. Bước tiếp theo là nhắc theo lịch âm.
5. **Câu nói đời thường** app đã hiểu tốt (đi chợ, biếu mẹ, giỗ ông, mừng cưới). Gợi ý thêm: "đưa tiền chợ cho bà 3 triệu" (chuyển cho người nhà, không phải chi ngay), "góp họ 5 triệu" (để dành, không phải chi).
6. **Thói quen thật:** chị Li ghi buổi tối khi rảnh, nên câu ví dụ buổi tối nên là "hôm nay đi chợ 350 nghìn, đổ xăng 80 nghìn" (nhiều khoản một câu).

Ảnh: `pairs/08_fixed_top.png`, `pairs/14_formula.png`, `pairs/18_confirm_0.png`.

### 2.4 UI/UX

1. **Thu gọn + tổng hợp (Q2).** Mẫu đề xuất cho bước Khoản cố định:
   ```
   ✓ 🏠 Tiền nhà        5.000.000đ · tháng · ngày 5   ✎
   ✓ 💡 Điện            ~1.200.000đ · tháng · ngày 15 ✎
   ▾ 🎒 Học phí         [ 48.000.000 ] đ
        ( Tháng ) (●Mỗi kỳ 6 th) ( Quý ) ( Năm )   Ngày [10]  Tháng [9]
        [ Xong ]
   ＋ Khoản khác
   ────────────────────────────────────────
   6 khoản · tính đều ~11,7tr/tháng (26% thu nhập)
   ```
   Chỉ một thẻ mở tại một thời điểm. Bấm "Xong", chạm ra ngoài hoặc chọn khoản khác thì thẻ đang mở co lại thành 1 dòng. Dòng tổng dính phía trên nút Tiếp tục. Áp dụng cùng mẫu này cho bước Ví (số dư từng ví).
2. **Ô số tiền (Q10).** (a) Chạm vào ô thì **chọn hết số** để gõ đè ngay. (b) Không định dạng lại trong lúc đang gõ trên iOS, chỉ định dạng khi rời ô. Nếu vẫn định dạng thì phải giữ vị trí con trỏ theo số chữ số đứng sau, như `formulas.js` đang làm. Riêng `capture.js:695` đang ép con trỏ về cuối, cần bỏ. (c) Xoá ngay sau dấu chấm thì xoá luôn chữ số đứng trước. (d) Hàng chip nhanh dưới ô: "000", "+100k", "−100k". (e) Kiểm trên iPhone Safari và Android Chrome thật.
3. **Thêm/bớt danh mục:** trong thẻ ghi khoản, mục "Khác ›" mở danh sách có ô tìm và dòng cuối "＋ Tạo hạng mục '…'" (tự gán vào hũ gần nhất, hỏi 1 chạm). Trong Cài đặt → Hạng mục, mỗi dòng có nút "Ẩn", và có "Xoá (chuyển các khoản cũ sang…)".
4. **Màn Xong (Q4):** thêm thẻ tổng hợp (thu nhập, ví, khoản cố định tính đều theo tháng, mục tiêu, còn lại để chi linh hoạt), mỗi dòng có ✎ để sửa. Nút chính "Vào trang chủ", mic là lựa chọn phụ (xem mục 5).
5. **Chế độ tối:** chữ đạt chuẩn, nhưng các thành phần UI không đạt mức 3:1 của WCAG 1.4.11 (viền ô, viền chip chưa chọn, mép thẻ). Chip đang chọn tô kín neon thì chói, nhất là màn Gia đình có 3 chip chọn cùng lúc (`pairs/03_household.png`). Chi tiết ở mục 6.
6. **Người 40+ và ban đêm:** thêm "Cỡ chữ: Vừa / Lớn" (UX-18 của R1). Nâng `--ink-3` tối lên một bậc. Tên khoản ở Lịch sử cho xuống 2 dòng thay vì cắt (Q13).
7. **Microcopy:** bỏ cảm thán rỗng ("Xong rồi!"). Mỗi câu nên nói được *điều gì vừa xảy ra* và *bước tiếp theo nên làm gì*.

Ảnh: `pairs/08_fixed_top.png`, `pairs/03_household.png`, `pairs/16_done.png`, `pairs/23_history.png`.

### 2.5 Sản phẩm

1. **Định vị đề xuất:** "Sổ chi tiêu của gia đình Việt: nói một câu là ghi xong, không cần liên kết ngân hàng, dữ liệu nằm trên máy mình." Ba điểm khác biệt nên giữ: (a) hiểu tiếng nói đời thường ("90 cành", "biếu mẹ", "giỗ ông"), (b) chi theo **người trong nhà** (con, bố mẹ), (c) khoản không đều được chia đều theo tháng.
2. **Vòng này làm sai ở chỗ:** quá tập trung vào bộ hiểu câu và số liệu, chưa chăm phần *cảm giác đầu tiên* (tên, slogan, khởi tạo, màn Xong). Mà đó lại là thứ chủ sản phẩm thấy đầu tiên.
3. **Quy trình mới:** tên, slogan, logo và câu chữ ở các màn chính phải **qua chủ sản phẩm duyệt** trước khi phát hành. Không để AI tự quyết những thứ này.
4. **Chỉ số theo dõi:** tỉ lệ khởi tạo xong dưới 2 phút, số ngày có ghi trong tuần, số lần sửa hạng mục trên 100 khoản (càng ít càng tốt), tỉ lệ khoản rơi vào "Chi khác".
5. **Lộ trình:** R3 (tuần này) gồm tên, slogan, khởi tạo co gọn, danh mục thêm/bớt, ô tiền, chế độ tối. R4 gồm kỳ đầu, số dư đầu, quỹ dự phòng, cảnh báo hợp lý. R5 gồm cỡ chữ lớn và chế độ đơn giản, lịch âm, vay mượn theo người. 2B là sổ chung vợ chồng.

### 2.6 Thương hiệu

1. **"Jingle"**: nghĩa (tiếng đồng xu leng keng) tinh tế nhưng người Việt không tự hiểu ra. Âm "J" và cụm "-gle" không có trong tiếng Việt, nên người lớn tuổi đọc thành "Din-gồ" hoặc "Gin-gồ". Người ta liên tưởng ngay tới "Jingle Bells", tức Giáng sinh, mang tính mùa vụ. Không trùng app tài chính nào, nhưng không đạt tiêu chí "dễ gọi" của chị.
2. **Slogan cũ** "Nói là ghi, tiêu khéo mỗi ngày": vế hai mơ hồ ("tiêu khéo" là sao?) và không nói được lợi ích cụ thể. Màn chào lại dùng một câu khác. Phải thống nhất **một** câu.
3. **Giọng văn:** thân thiện nhưng tử tế, gọi tên người dùng, không suồng sã, không cảm thán rỗng.
4. **Logo trên nền tối (Q14):** icon nền rừng đêm rất nổi trên nền sáng nhưng gần như mất viền trên hình nền đen hoặc xanh đậm. Đề xuất làm đỉnh gradient sáng hơn (`#17775C → #0B3B2E`) và viền trong 1,5px `rgba(62,240,192,.35)`. Kiểm lại cùng lưới so sánh ở `/home/claude/qa/brand2/`. **Nếu đổi tên thì chữ "j" phải vẽ lại.** Đồng xu vàng và tông rừng đêm + neon thì giữ được với cả 3 tên top.

### 2.7 Thảo luận chéo (điểm đã thống nhất và điểm còn tranh luận)

- **Kế toán và UI/UX:** đồng ý thêm kiểm hợp lý chu kỳ ở khởi tạo, nhưng UI/UX yêu cầu **chỉ hỏi 1 lần, dạng chip 1 chạm** ("Mỗi tháng · Mỗi năm"), không chặn nút Tiếp tục.
- **CFP và Quản gia:** tranh luận có nên ép quỹ dự phòng làm mục tiêu số 1 hay không. Thống nhất: **gợi ý mặc định, cho đổi**, vì nhà có con sắp đi du học có thể ưu tiên khác.
- **Thương hiệu và Sản phẩm:** Sản phẩm muốn giữ "Jingle" để đỡ tốn công đổi icon. Thương hiệu và UI/UX phản đối vì tên không đạt tiêu chí chị Li đã đặt ra. Thống nhất: **đưa Jingle vào bảng so sánh công bằng, chị Li quyết**.
- **UI/UX và Thương hiệu về màu neon:** neon giữ cho *điểm nhấn nhỏ* (thanh tiến độ, icon mic, viền chip). Không dùng cho *mảng lớn* ở chế độ tối (chip chọn tô kín, nút chính có quầng sáng).
- **Kế toán và CFP:** "Chi hơn dự kiến" chỉ tính trên phần chi linh hoạt. Chi cố định theo kế hoạch hiện riêng.

---

## 3. Đặt tên lại

Tiêu chí chị Li đặt: dễ gọi, dễ nhớ, dễ thương, **không dùng tiếng Việt**. Hội đồng thêm: 2 âm tiết, không dấu, người Việt đọc tự nhiên, gọi được kiểu "X ơi, …" khi nói với app, không trùng app tài chính phổ biến.

Kiểm trùng bằng tìm nhanh trên web, App Store và Google Play, ngày 26/12/2026. Đây là kiểm sơ bộ, **chưa phải tra cứu nhãn hiệu**. Trước khi chốt cần tra thêm trên cổng nhãn hiệu của Cục Sở hữu trí tuệ và kiểm tên miền.

| # | Tên | Nghĩa | Vì sao hợp (giọng nói, tiền, gia đình, dễ thương) | Người Việt đọc | Rủi ro trùng (kết quả tìm) | Dễ nhớ |
|---|---|---|---|---|---|---|
| 1 | **Chipi** | "chi" (chi tiêu) + "chíp" (gà con chíp chíp) | Gọi "Chipi ơi, đi chợ 200 nghìn" rất tự nhiên. Gợi đúng việc theo dõi chi tiêu. Mascot gà con hình đồng xu dễ thương, hợp gia đình có con. | "Chi-pi" (100% âm Việt) | **Thấp.** Không thấy app chi tiêu nào tên Chipi. Gần âm có [Money Manager by Chipa Finance](https://apps.apple.com/us/app/-/id6753670839), [chipi pay](https://www.alchemy.com/dapps/chipi-pay) (ví crypto), [Chippi](https://apps.apple.com/mx/app/chippi/id6736926797) (Mexico). | 5/5 |
| 2 | **Sayvi** | "say" (nói) + "save" (để dành) | Gói đúng 2 lợi ích chính: nói là ghi, ghi để để dành. Đọc gần "xây vi", gợi "xây" quỹ. | "Sây-vi" / "Xây-vi" | **Thấp.** Không thấy app tài chính. Gần âm có [SayVU](https://apps.apple.com/il/app/sayvu/id1081148815) (an toàn cá nhân), [Sayva](https://apps.apple.com/us/app/-/id6758147005) (học tiếng Anh), [Sayver](https://apps.apple.com/pk/app/sayver/id6473125567). | 4/5 |
| 3 | **Kipi** | "keep" (giữ tiền) | Ngắn, tròn, dễ thương. "Kipi ơi" dễ gọi. Mascot có thể là hũ hoặc heo đất. | "Ki-pi" | **Thấp đến vừa.** Không trùng chính xác. Gần âm trong cùng ngành có [Kipo – Split finances](https://play.google.com/store/apps/details?id=com.kipo.app) và [Kipta: AI Expense Tracker](https://play.google.com/store/apps/details?id=com.kipta.app). | 4/5 |
| 4 | **Coini** | "coin" + đuôi dễ thương "-i" | Giữ được đồng xu của logo hiện tại. "Coi" trong tiếng Việt nghĩa là "trông, xem", ra "coi tiền". | "Coi-ni" | **Vừa.** Đã có [Coini – Coin Value Identifier](https://apps.apple.com/app/id6474673379) (khác ngành: nhận diện tiền xu sưu tầm). | 4/5 |
| 5 | **Jingle** (đang dùng) | tiếng leng keng của đồng xu | Có ý âm thanh và tiền, logo đồng xu đã làm sẵn. | "Din-gồ" / "Gin-gồ" (âm J và "-gle" lạ với người Việt) | **Thấp** về app tài chính: tìm không thấy app chi tiêu nào tên Jingle. Nhưng gắn chặt với "Jingle Bells" (Giáng sinh). | 3/5 |
| 6 | **Nesty** | "nest" (tổ ấm) + "nest egg" (tiền để dành) | Ý gia đình mạnh nhất trong danh sách. | "Nét-ti" | **Cao.** Đã có [Nesti · Budget Planner](https://apps.apple.com/app/id6761708708) và [Nestly – Simple Budget Tracker](https://appgoblin.info/apps/com.manuglezg.nestly), cùng ngành, gần như cùng âm. | 4/5 |
| 7 | **Ting Ting** | tiếng "ting ting" báo tiền về, ai ở Việt Nam cũng biết | Rất gần gũi, vui tai. | "Ting-ting" | **Cao ở Việt Nam.** Đã có [Ví Ting: Quản lý tiền hiệu quả](https://apps.apple.com/us/app/id1534262919), [Ting – Tiện ích cho mọi nhà](https://apps.apple.com/us/app/id1631644426), [Loa TingTing](https://apps.apple.com/mx/app/loa-tingting/id6475139294) (loa báo chuyển khoản). | 5/5 |
| 8 | **Penny** | đồng xu nhỏ, tên người dễ thương | Dễ thương, quốc tế. | "Pen-ni" | **Rất cao.** Nhiều app ngân sách tên Penny: [AI Money Manager App: Penny](https://apps.apple.com/us/app/-/id6761413928), [AI Budget Planner: Penny](https://apps.apple.com/us/app/id6740215854), và cả [PennyTalk – Voice Budget](https://apps.apple.com/app/id6749636799), tức cùng ý ghi bằng giọng nói. | 5/5 |

**Đã loại sớm vì trùng:** Kaching (đã có [Kaching – Money Manager](https://apps.apple.com/us/app/-/id1514744038)), Piggy (có [Piggy: Budget & Track Money](https://apps.apple.com/app/id6760369387), ở Việt Nam có [Money Pig](https://apps.apple.com/vn/app/id6737252796) và [Heo Đất](https://apps.apple.com/us/app/-/id1490740039)), Tally (nhiều app như [Tally AI: Expense Tracker](https://apps.apple.com/app/id6755501884)), Moni (có [Moni: Income Expense Tracker](https://apps.apple.com/us/app/id6740729952)), Tingo (trùng [TingoPay](https://apps.apple.com/ng/app/tingopay/id6450305637), một fintech châu Phi).

### Xếp hạng của hội đồng

| Hạng | Tên | Lý do chính | Phiếu (6 vai) |
|---|---|---|---|
| 🥇 1 | **Chipi** | Dễ đọc nhất với mọi lứa tuổi, gọi "Chipi ơi" tự nhiên khi nói với app, gợi "chi tiêu", dễ thương, gần như không trùng. Rủi ro: chữ "chi" có thể bị hiểu là khuyến khích tiêu. Khắc phục bằng slogan nói về "rõ tiền đi đâu". | 4 (Quản gia, UI/UX, Thương hiệu, Sản phẩm) |
| 🥈 2 | **Sayvi** | Nói đúng giá trị sản phẩm (nói + để dành), hợp CFP. Kém dễ thương hơn, người lớn tuổi có thể đọc lẫn "Xây-vi"/"Say-vi". | 2 (CFP, Kế toán) |
| 🥉 3 | **Kipi** | Dễ thương, dễ gọi, ý "giữ tiền". Rủi ro gần âm với Kipo / Kipta trong cùng ngành. | phương án dự phòng |
| 5 | Jingle | Không trùng nhưng khó đọc với người Việt và mang tính mùa Giáng sinh. | 0 |

**Không đổi tên trong code. Chị Li chọn.** Sau khi chị chốt, các chỗ phải đổi: `index.html` (title, meta), `manifest.webmanifest` (name, short_name), `js/views/onboarding.js:295-296, 307, 346, 462`, `js/views/settings.js:151`, `icons/logo-wordmark.svg`, glyph "j" trong `icons/icon.svg` và các PNG, `sw.js` (VERSION), tài liệu. Grep "Jingle" trong `js/` để rà câu chữ.

---

## 4. Slogan

Tiêu chí: tối đa 8 chữ, có nghĩa rõ, nói được một trong các ý: nói là xong / biết tiền đi đâu / giữ tiền cho điều quan trọng / gia đình. Không hứa điều app không bảo đảm được.

| # | Slogan (tiếng Việt) | Số chữ | Ý chính | Nhận xét |
|---|---|---|---|---|
| 1 | **Nói một câu, tiền rõ đường đi** | 7 | nói là xong + biết tiền đi đâu | Hai vế đối nhau, nhịp 3/4 dễ nhớ, đúng giá trị cốt lõi. |
| 2 | **Biết tiền đi đâu, giữ tiền cho nhà** | 8 | biết tiền đi đâu + gia đình | Ấm áp, hợp người có gia đình. |
| 3 | **Mỗi đồng đều có chỗ về** | 6 | mỗi đồng có việc của nó | Gần với triết lý "cho mỗi đồng một việc" của YNAB, nghe mềm và Việt. |
| 4 | Nói một câu, cả nhà yên tâm | 7 | nói là xong + gia đình | Ấm nhưng hơi chung chung. |
| 5 | Giữ tiền cho điều quan trọng | 6 | mục tiêu | Hay, nhưng thiếu ý giọng nói. |
| 6 | Chi tiêu rõ ràng, cả nhà an tâm | 8 | rõ ràng + gia đình | An toàn, ít cá tính. |
| 7 | Nói là xong, tiền đi đâu cũng rõ | 8 | nói là xong + biết tiền | Ý tốt nhưng dài hơi khi nói. |
| 8 | Nói là ghi, tháng nào cũng dư | 7 | hứa dư tiền | **CFP loại:** hứa điều app không bảo đảm được. |

**Top 3:** 1) "Nói một câu, tiền rõ đường đi" · 2) "Biết tiền đi đâu, giữ tiền cho nhà" · 3) "Mỗi đồng đều có chỗ về".

**Bản tiếng Anh** (dùng cho App Store hoặc khi tên là tiếng Anh):
- "Say it. See where it goes." (tương ứng phương án 1)
- "Know your money. Keep it for family." (tương ứng phương án 2)
- "Every coin finds its home." (tương ứng phương án 3)

Ghép thử: **Chipi · Nói một câu, tiền rõ đường đi.** / **Sayvi · Biết tiền đi đâu, giữ tiền cho nhà.**

Câu phụ ở màn chào (thay "2 phút để Jingle hiểu nhà mình"): "2 phút thiết lập, dùng cả năm."

---

## 5. Microcopy mới cho màn Xong khởi tạo

Vì sao câu cũ chưa ổn: "Xong rồi" là kết thúc hụt hẫng, không ăn mừng được điều gì cụ thể. "Thử nói khoản chi đầu tiên" thì không hợp lý vì lúc khởi tạo người dùng thường *chưa vừa chi gì*, và chữ "đầu tiên" nghe như bài tập. Câu mới nên (a) nói điều đã đạt được, (b) cho thấy app đã hiểu nhà mình, (c) mời một việc có thật, không bắt buộc.

Cả 3 phương án đều đi kèm **thẻ tổng hợp** ngay dưới tiêu đề (mỗi dòng có ✎ để sửa):
```
💼 Thu nhập         45.000.000đ · ngày 10
👛 Ví               Ngân hàng, Ví điện tử, Tiền mặt
🔁 Khoản cố định    6 khoản · tính đều ~11,7tr/tháng
🎯 Mục tiêu         Du học Uyên · cần ~X/tháng
✨ Còn để chi tiêu  ~25tr/tháng (~800k/ngày)
```

| PA | Tiêu đề | Dòng phụ | Nút |
|---|---|---|---|
| **A (đề xuất)** | **Sổ nhà Liên đã sẵn sàng! 🎉** | Chipi đã nhớ 6 khoản cố định và mục tiêu du học của Uyên. Hôm nay đã tiêu gì chưa? Nói thử một câu nhé. | Chính: **Vào trang chủ** · Phụ: 🎙 *Ghi khoản hôm nay* |
| B | **Tuyệt vời, mình bắt đầu thôi!** | Từ giờ chỉ cần nói một câu là ghi xong, ví dụ "cà phê 35k" hay "đi chợ 300 nghìn". | Chính: **Ghi thử một khoản** · Phụ: *Để sau, vào trang chủ* |
| C | **Chào mừng Liên đến với Chipi!** | Tháng này nhà mình có khoảng 25 triệu để chi tiêu linh hoạt, sau khi đã để riêng tiền cố định. Cùng giữ nhịp nhé! | Chính: **Xem trang chủ** · Phụ: 🎙 *Ghi khoản đầu ngày* |

Ghi chú: thay "Chipi" bằng tên chị chọn. Nếu chưa có tên người dùng thì bỏ tên ("Sổ nhà mình đã sẵn sàng!"). Câu ví dụ dưới mic đổi theo giờ: sáng "ăn sáng 30k", trưa "cơm trưa 45k", tối "đi chợ 300 nghìn, đổ xăng 80 nghìn".

---

## 6. Chế độ tối

### 6.1 Đánh giá có bằng chứng

Ảnh: mọi file trong `/home/claude/qa/council/pairs/` (trái Sáng, phải Tối), đặc biệt `03_household.png`, `08_fixed_top.png`, `17_home.png`, `21_home_after.png`, `25_reports.png`. Đo bằng `/home/claude/qa/tools/contrast.py` (WCAG 2.1: chữ ≥ 4,5:1, thành phần UI ≥ 3:1).

| Cặp (token hiện tại, chế độ tối) | Màu | Tỉ lệ | Kết luận |
|---|---|---|---|
| Chữ chính / nền | `#EAF0ED` / `#101614` | 15,86:1 | Tốt |
| ink-2 / thẻ | `#A9B5AF` / `#18201D` | 7,85:1 | Tốt |
| ink-3 / thẻ | `#8C9893` / `#18201D` | 5,56:1 | Đạt, nhưng mỏng với người 40+ ban đêm |
| ink-3 / surface-2 | `#8C9893` / `#1E2724` | 5,13:1 | Đạt sát |
| **Placeholder ink-4 / thẻ** | `#5E6A65` / `#18201D` | **2,95:1** | **Không đạt**: "~ số tiền", "Tên hoặc biệt danh" khó đọc |
| **Viền ô nhập, chip (line-strong) / thẻ** | `#33403A` / `#18201D` | **1,53:1** | **Không đạt 3:1**: ô nhập gần như không có khung |
| **Viền ô nhập / nền** | `#33403A` / `#101614` | **1,69:1** | **Không đạt** |
| **Thẻ / nền** | `#18201D` / `#101614` | **1,10:1** | Thẻ chìm vào nền |
| **Hero (điểm sáng nhất) / nền** | `#0F5240` / `#101614` | **2,01:1** | Hero xanh rừng lẫn vào nền gần đen. Góc tối `#072A20` chỉ 1,19:1 |
| Màu chính neon (chip chọn, FAB) / nền | `#1FE3B0` / `#101614` | 11,05:1 | **Quá chói** cho mảng lớn. Độ chói tương đối 0,58, gần bằng chữ trắng (0,86) |
| Chữ trên chip chọn neon | `#003D2E` / `#1FE3B0` | 7,42:1 | Đọc được |
| Link primary-ink / thẻ | `#5FF0C8` / `#18201D` | 11,70:1 | Tốt, hơi gắt |
| Vàng để dành / thẻ | `#FFD36B` / `#18201D` | 11,70:1 | Tốt |
| Chữ chi / thẻ | `#FF8E78` / `#18201D` | 7,44:1 | Tốt |

**Kết luận:** chữ và số **không khó đọc**, nỗi lo của chị về chữ là chưa đúng. Nhưng **hình khối thì khó nhìn**: ô nhập không thấy viền, thẻ và hero chìm vào nền, trong khi chip chọn và nút chính neon lại **quá chói** cạnh nền gần đen. Mắt phải liên tục điều chỉnh giữa vùng rất tối và vùng rất sáng, nên ban đêm dễ mỏi. Bạc hà neon **chữ nhỏ thì vẫn ổn**, **mảng lớn thì chói**.

### 6.2 Token đề xuất (chỉ sửa khối `@media (prefers-color-scheme: dark)` và `[data-theme=dark]` trong `css/tokens.css`)

| Token | Hiện tại | Đề xuất | Đo lại | Lý do |
|---|---|---|---|---|
| `--line-strong` | `#33403A` | **`#5E6D66`** | 3,05:1 trên thẻ · 3,36:1 trên nền | Viền ô nhập, chip chưa chọn đạt 3:1 |
| `--line` | `#26302C` | `#34413B` | 1,56:1 (đường kẻ trang trí) | Đường chia dòng nhìn thấy được mà không thô |
| `--ink-3` | `#8C9893` | **`#9AA6A1`** | 6,60:1 trên thẻ · 6,09:1 trên surface-2 | Chữ phụ rõ hơn cho người 40+ |
| `--ink-4` | `#5E6A65` | **`#808C87`** | 4,76:1 trên thẻ · 5,25:1 trên nền | Placeholder đọc được |
| `--sh-1` (tối) | `0 0 0 1px rgba(255,255,255,.04)` | `0 0 0 1px rgba(255,255,255,.08)` | | Mép thẻ tách khỏi nền |
| `--select-bg` | `var(--primary)` (neon kín) | **`#1E4A3D`** | | Chip chọn dạng *tông*, không tô kín neon |
| `--select-ink` | `#003D2E` | **`#7CF5D2`** | 7,54:1 trên `#1E4A3D` | |
| `--select-line` | `var(--primary)` | **`#3EF0C0`** (viền 1,5px) | 11,4:1 trên thẻ | Vẫn thấy rõ đang chọn nhờ viền neon |
| `--primary` (mảng: nút, FAB) | `#1FE3B0` | **`#2BD9AA`** | 10,12:1 trên nền · chữ `#00302A` trên nó 7,97:1 | Bớt chói (độ chói 0,58 xuống 0,53), vẫn tươi |
| `--on-primary` (tối) | `#003D2E` | `#00302A` | 7,97:1 | Giữ tương phản sau khi đổi primary |
| `--primary-grad` (tối) | `#5FF5CC → #1FE3B0 → #00CDB0` | `#4FE6BE → #2BD9AA → #14C29A` | | Gradient dịu hơn |
| `--primary-ink` (tối) | `#5FF0C8` | `#4FD8B2` | 9,34:1 trên thẻ | Link bớt gắt |
| `--sh-fab` (tối) | `0 8px 24px rgba(31,227,176,.30)` | `0 6px 16px rgba(0,0,0,.45), 0 0 0 1px rgba(62,240,192,.25)` | | Bỏ quầng neon ở chế độ tối |
| Quầng sáng `.btn--primary` (tối) | có | **bỏ** | | Đỡ chói |
| **Hero ở chế độ tối** (thêm `--hero-grad` riêng cho tối) | dùng chung `#0F5240 → #0B3B2E → #072A20` | **`150deg #17705A 0% → #12604B 50% → #0F5240 100%`** + viền 1px **`#2E8F72`** | Hero/nền 3,05:1 · viền 4,61:1 · số trắng 6,00:1 · nhãn `#DDF3EA` 5,16:1 · vàng 4,22:1 (chữ lớn ≥ 3:1) · neon 4,12:1 | Hero tách khỏi nền gần đen. Cần đổi `--hero-ink-2` (tối) sang `#DDF3EA` |

Kiểm lại sau khi sửa: chạy `walk.py dark` và `t9_contrast.py`, xem lại `03_household`, `08_fixed_top`, `17_home`.

### 6.3 Logo ở chế độ tối
Icon trên hình nền tối (`shots/icon_on_bg.png`): đồng xu và chữ j vẫn sáng, nhưng **mép icon mất hẳn**. Đề xuất: đỉnh gradient icon sáng hơn (`#17775C → #0B3B2E`) cộng viền trong 1,5px `rgba(62,240,192,.35)`. Làm luôn khi vẽ lại glyph theo tên mới.

---

## 7. Danh sách việc ưu tiên (hội đồng thống nhất)

Ký hiệu vai: KT = Kế toán, CFP, QG = Quản gia, UX = UI/UX, SP = Sản phẩm, TH = Thương hiệu.
⚠️ Các mục có dấu * đụng vào `onboarding.js` hoặc ô tiền, nơi team khác đang sửa song song. Cần phối hợp để tránh xung đột.

### P0 (làm ngay, trước khi chị Li dùng tiếp)

| # | Việc | File / màn | Vai đề xuất |
|---|---|---|---|
| P0-1 | **Chị Li chọn tên và slogan.** Sau đó đổi đồng bộ ở mọi nơi (danh sách mục 3). Một slogan duy nhất cho màn chào, Cài đặt, manifest. | `index.html`, `manifest.webmanifest`, `onboarding.js:295-296`, `settings.js:151`, `icons/*`, `sw.js` | TH, SP |
| P0-2* | **Khoản cố định co gọn:** mỗi lần chỉ mở 1 thẻ, xong thì co thành 1 dòng "icon · tên · số tiền · chu kỳ · ngày ✎", dòng tổng "N khoản · tính đều ~X/tháng (Y% thu nhập)" dính trên nút Tiếp tục. Làm tương tự cho bước Ví. | `onboarding.js` (`fixedRows`, `bindFixed`, `S.fixed`, `S.accounts`), CSS `.ob-fixed` | UX, QG |
| P0-3* | **"＋ Khoản khác"** ở bước Khoản cố định (tên tự đặt, icon, hạng mục). Bổ sung sẵn: Giúp việc, Học thêm, Biếu bố mẹ, Phí chung cư, Gas, Sữa bỉm, Quỹ Tết. | `js/data/presets.js` (`COMMON_FIXED`), `onboarding.js` | QG, UX |
| P0-4* | **Chu kỳ mặc định theo loại và kiểm hợp lý:** Học phí mặc định Mỗi kỳ, Bảo hiểm mặc định Hằng năm. Nếu 1 khoản hằng tháng ≥ 30% thu nhập hoặc tổng cố định > thu nhập thì hỏi lại bằng chip "Mỗi tháng / Mỗi năm" (không chặn). | `presets.js` (thêm `defaultFreq`), `onboarding.js` (`readFixed`, `next`) | KT, CFP |
| P0-5* | **Ô số tiền sửa được ở chữ số bất kỳ:** chạm vào là chọn cả số; bỏ ép con trỏ về cuối; xoá sau dấu chấm thì xoá chữ số trước; chip "000 / +100k / −100k"; kiểm trên iPhone thật. | `js/views/formulas.js:63-98` (`bindMoneyInput`), `js/views/capture.js:691-699` | UX |
| P0-6 | **Danh mục thêm/bớt:** nút Ẩn và Xoá (chuyển khoản cũ sang…) ở Cài đặt → Hạng mục (dùng `store.hideCategory`, `deleteCategory` đã có). "＋ Tạo hạng mục" ngay trong "Khác ›" của thẻ ghi khoản, tự gán hũ bằng 1 chạm. | `js/views/settings.js:200-260`, `js/views/capture.js:523, 719+` | QG, UX |
| P0-7* | **Màn Xong mới:** microcopy theo PA A (mục 5) cộng thẻ tổng hợp có ✎. Nút chính "Vào trang chủ", mic là lựa chọn phụ. | `onboarding.js:488-497` | UX, TH, SP |
| P0-8 | **Chế độ tối:** áp bảng token mục 6.2 (viền, ink-3/4, chip chọn dạng tông, primary dịu, hero tối riêng có viền, bỏ quầng neon). | `css/tokens.css` (khối dark), `css/base.css` (`.btn--primary` glow, `.card--hero` viền) | UX, TH |

### P1 (vòng kế tiếp)

| # | Việc | File / màn | Vai |
|---|---|---|---|
| P1-1 | **Kỳ đầu tính theo phần còn lại** (khởi tạo ngày 26 thì ngân sách linh hoạt theo tỉ lệ ngày) và tuỳ chọn **kỳ theo ngày nhận lương**. | `js/analysis.js`, `js/views/home.js`, Cài đặt | KT, CFP |
| P1-2 | **Số dư đầu kỳ:** không hiện số âm khi chưa có số dư, hiện "Chưa có số dư đầu" kèm nút nhập; nhắc "Khớp số dư" cuối tháng. | `js/views/accounts.js`, `settings.js` (dòng Ví) | KT |
| P1-3 | **Hero tách chi theo kế hoạch / chi linh hoạt.** "Chi hơn dự kiến" chỉ tính phần linh hoạt. Trang chủ mặc định "tính đều" khoản kỳ/năm. | `home.js`, `analysis.js` | KT, CFP |
| P1-4 | **Cảnh báo "có thể hụt"** chỉ hiện khi đã có số dư thật, kèm nguyên nhân và nút sửa chu kỳ. | `reports.js`, `analysis.js` | KT |
| P1-5 | **Mục tiêu mặc định thận trọng** theo thu nhập, giả định hiện ngay trên thẻ, kèm dòng "Số liệu tham khảo, không phải tư vấn đầu tư". | `js/goals.js` (`defaultInputs`), `goal-list.js`, `reports.js` | CFP |
| P1-6 | **Quỹ dự phòng** là mục tiêu gợi ý số 1 khi chưa có (cho đổi). | `onboarding.js` (bước goal), `goals.js` | CFP |
| P1-7* | **Thói quen hỏi tiền chợ** ("Mỗi tuần đi chợ khoảng bao nhiêu?"), gợi ý hạn mức Đi chợ theo số người trong nhà. | `presets.js` (`HABIT_QS`), `goals.js` (`suggestBudgets`) | QG |
| P1-8 | **Cỡ chữ Vừa / Lớn** trong Cài đặt → Giao diện. | `tokens.css` (`--fs-*`), `settings.js` | UX |
| P1-9 | **Lịch sử:** tên khoản xuống 2 dòng thay vì cắt. | `css/base.css` (`.row__title`), `history.js` | UX |
| P1-10 | **Logo trên nền tối:** gradient icon sáng hơn cộng viền trong. Vẽ lại glyph theo tên mới. | `icons/icon.svg`, PNG, `/home/claude/qa/brand2/work/glyph2.py` | TH |

### P2 (cải tiến sau)

| # | Việc | File / màn | Vai |
|---|---|---|---|
| P2-1 | Câu ví dụ dưới mic đổi theo giờ trong ngày và theo hồ sơ. | `home.js`, `onboarding.js` | UX, QG |
| P2-2 | Lịch âm: nhắc rằm, mùng một, giỗ; Quỹ Tết chia 12 tháng. | `recurring.js`, `presets.js` | QG |
| P2-3 | Báo cáo: nút gạt "Tiền thật / Tính đều theo tháng" cho biểu đồ (T-06). | `reports.js` | KT |
| P2-4 | "Đưa tiền chợ cho bà", "góp họ" là chuyển hoặc để dành, không phải chi. | `js/parser.js` | QG, KT |
| P2-5 | Màn chào: lợi ích thứ 3 đổi thành "Biết tiền đi đâu, để dành cho điều quan trọng". | `onboarding.js:300` | TH, CFP |
| P2-6 | Quy trình: tên, slogan, logo và câu chữ màn chính phải qua chủ sản phẩm duyệt (thêm vào checklist phát hành). | `docs/` | SP |

---

## 8. Việc cần chị Li quyết

1. Chọn **tên**: Chipi / Sayvi / Kipi / giữ Jingle / phương án khác.
2. Chọn **slogan**: 1, 2 hoặc 3 (mục 4).
3. Chọn **câu màn Xong**: A, B hoặc C (mục 5).
4. Đồng ý hướng **chế độ tối dịu** (chip tông thay vì tô kín neon, hero tối riêng có viền).

Khi chị chốt, team kỹ sư làm 8 việc P0. Hội đồng nghiệm thu lại bằng `walk.py light|dark` và kiểm trên iPhone thật (ô tiền, chế độ tối ban đêm, icon trên màn hình chính).
