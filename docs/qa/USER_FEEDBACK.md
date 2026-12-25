# Jingle: dùng thử với 3 người dùng (UX research), tháng 12/2026

> Nhóm nghiên cứu người dùng. Bản đang chạy ở `kheo-chi/` (PWA v2.0), Chrome thật + Playwright, khổ 390×844 và 375×667, locale vi-VN, giờ Asia/Ho_Chi_Minh.
> Mỗi persona bắt đầu từ app trống. Chúng tôi đẩy đồng hồ từng ngày từ 01/12 đến 31/12 (dùng `clock.set_fixed_time`) và ghi **169 câu** qua ô **Gõ**, viết đúng kiểu người đó *nói* (giả lập mic vì Chrome headless không có nhận dạng giọng nói).
> Script: `/home/claude/qa/ux/live.py`, `ux.sh`, kịch bản `lan_*.txt`, `minh_m.txt`, `hung_m.txt`. Ảnh: `/home/claude/qa/ux/shots/`. Log từng câu (app hiểu thành gì): `/tmp/lan_w2.out`, `/tmp/minh_m.out`, `/tmp/hung_m.out`. Dữ liệu cuối tháng (localStorage): `/home/claude/qa/ux/{lan_d26,minh_d26,hung_d26}.json`.
> Chúng tôi không sửa code.

---

## Tóm tắt cho team dự án (10 dòng)

1. **Ấn tượng đầu tốt.** Cả 3 người khen màn chào và màn khởi tạo "thoáng, tươi, giống app quốc tế". Khởi tạo xong trong khoảng 2 phút. Hiểu số tiền kiểu Việt rất giỏi ("90 cành", "12 củ", "3tr5", "một triệu rưỡi", "sáu triệu năm trăm").
2. **Lỗi nặng nhất ở bộ hiểu câu:** "đi chợ 420k" luôn bị hiểu thành **khoản thu**. Bác Hùng sửa 6 lần trong tháng mà app vẫn không học.
3. **Tiền người khác đưa bị ghi thành khoản chi:** "thằng cả gửi cho 5 triệu", "con gái gửi 2 triệu", "anh Tuấn chuyển cho 10 triệu". Báo cáo của bác Hùng thành "vượt 10,6 triệu", trong khi thực tế bác còn dư.
4. **Câu đời thường không nhận ra được là khoản chi:** "cf 35k", "highland 65k", "cắt tóc", "mì cay", "đi spa", "sửa ti vi", "viếng đám ma", "tân gia". App hỏi "chi hay thu?" và khóa nút Lưu. Minh gặp câu hỏi này 7 lần trong tháng nên thấy chậm hơn ghi tay.
5. **Số liệu báo cáo mâu thuẫn và đáng sợ:** tiền để dành bị tính là "đã chi" (Lan có "tỉ lệ tiết kiệm −164%"). Học phí kỳ và bảo hiểm năm bị cộng hết vào một tháng ("hũ Thiết yếu vượt 86tr", "để dành thêm 90,5tr/tháng" trong khi thu nhập 45tr). Mục tiêu du học hiện "Cần 563,7tr/tháng" ở màn này và "Cần 0đ/tháng" ở màn khác.
6. **Thẻ "Hôm nay có thể tiêu" sai ngay từ ngày đầu:** "~7.500.000đ/ngày" vì lấy cả thu nhập chia cho số ngày còn lại, chưa trừ khoản cố định và mục tiêu. Đến cuối tháng thẻ thành "Tháng này đã vượt 98,6tr".
7. **Hũ tự đặt chưa dùng được cho người có nhiều quỹ:** mỗi hạng mục chỉ thuộc một hũ. Lan tạo "Quỹ nghỉ hưu" thì quỹ này chứa "Học tập", nên "mua sách cho Bin" lại trừ vào quỹ nghỉ hưu. Không có cách gắn khoản để dành vào đúng quỹ.
8. **Gia đình và văn hóa Việt chưa được hiểu:** mẹ đẻ bị gọi là "Người ngoài". "Giỗ bố mua đồ lễ" và "rằm mua hoa quả lễ" bị xếp "Mua sắm · Mong muốn". "Quà noel cho 2 đứa" bị ghi là chi cho "Mình". Mục tiêu "Mua xe" chỉ tính ô tô với thuế Hà Nội, trong khi Minh muốn mua xe máy ở TP.HCM.
9. **Điểm "wow":** ghi nhiều khoản trong một câu, tự hiểu "chia 4" thành phần mình 150k, tự gắn "bỏ heo mua xe" vào mục tiêu, màn **Dọn sổ** dạng thẻ, chia sẻ công thức bằng link (người nhận xem đẹp, lưu bằng 1 chạm), insight "Thứ 7 là ngày bạn tiêu nhiều nhất".
10. **Điểm sẵn sàng dùng tiếp:** Lan 6/10, Minh 5/10, bác Hùng 3/10. Nếu sửa 5 lỗi P0 dưới đây, cả 3 nói sẽ dùng tiếp. Lan sẵn sàng trả 49–79k/tháng, Minh 0–29k (thích mua theo năm), bác Hùng 0đ.

---

## Persona 1: chị Lan, 43 tuổi, PM ở Hà Nội, 2 con

**Bối cảnh:** chồng anh Tuấn, con Uyên (2009, sắp đi du học Mỹ) và Bin (2018). Thu nhập 45tr, nhận ngày 10. Có ví ngân hàng, ví điện tử, tiết kiệm 300tr. Khoản cố định: điện, internet, học phí, bảo hiểm. Mục tiêu: du học, sau đó thêm nghỉ hưu. Chọn **Tự tạo công thức**.

### Hành trình
| Bước | Chị Lan nói | Nhận định của researcher | Ảnh |
|---|---|---|---|
| Màn chào (5 giây đầu) | "Ồ, sạch, xanh tươi, logo đồng xu dễ thương. Ba dòng giới thiệu đúng thứ mình cần." | Cảm nhận rất tích cực. Hai nút rõ ràng. | `p0_first.png` |
| Hộ gia đình | "Có chỗ đặt tên con, năm sinh, hay đấy." | Ổn. Nhưng **không có chỗ cho mẹ không sống cùng**, về sau mẹ bị gọi là "Người ngoài". | `lan_02_house_filled.png` |
| Thu nhập | "Mình gõ 45tr, nó hiện **45 đ**??" | Ô tiền ở màn khởi tạo không hiểu "tr/k", trong khi ô Gõ thì hiểu. Chỉ có 1 nguồn thu, không nhập được thu nhập của chồng. | `lan_03_income_45tr.png` |
| Ví | "'Chạm lần nữa để nhập số dư', mình sợ chạm lần nữa là bỏ chọn." | Hiện chỉ có 1 ô số dư cho ví vừa chạm. Nên hiện danh sách các ví đã chọn, mỗi ví một ô số dư. | `lan_04b_tap_again.png` |
| Khoản cố định | "Ô số 15, 10, 1 bên phải là gì? À, ngày. Học phí của Uyên đóng theo kỳ, bảo hiểm thì đóng theo năm." | Ô ngày không có nhãn. Chỉ có kỳ hằng tháng. Thiếu "giúp việc", "học thêm", "phụng dưỡng bố mẹ". | `lan_05_fixed_sel.png` |
| Mục tiêu du học | "**Mỗi tháng 564 triệu**?! Thu nhập mình có 45 triệu. App đang dọa mình à?" | App tính đủ 4 năm học phải gom xong trước lúc đi, trong khi thực tế đóng từng năm. Cảnh báo "khá cao so với thu nhập" lại nằm trong phần "Xem cách tính" thu gọn. Mỗi lần chỉ chọn được một mục tiêu. | `lan_08_goalq_result.png`, `lan_08b_cachtinh.png` |
| Gợi ý hạn mức | "Ăn uống cả nhà 4 người mà gợi ý 2,9 triệu à?" | Gợi ý chỉ tính ăn ngoài của 2 người lớn, quên tiền chợ và các con. | `lan_09_formula.png` |
| Tự tạo công thức | "Wow, nó điền sẵn Quỹ du học 40% theo mục tiêu của mình. Kéo thanh trượt đẹp." Sau đó: "Đổi tên hũ thành Quỹ nghỉ hưu mà icon vẫn là sách. Còn 'Tiết kiệm, đầu tư' thì chỉ cho vào được một hũ?" | Điểm wow đi kèm lỗi mô hình. Ô tên có placeholder "Công thức nhà Li", lộ tên riêng. | `lan_09b_custom.png`, `lan_09d_jar3.png` |
| Xong, chạm mic | "Chạm mic xong lại hiện một mic nữa?" | Phải chạm 2 lần mới bắt đầu nói. | `lan_10_done.png`, `lan_11_mic.png` |
| Trang chủ ngày đầu | "**Hôm nay có thể tiêu 7,5 triệu**, thế thì tiêu thoải mái à?" | Lấy cả thu nhập chia cho số ngày còn lại, chưa trừ khoản cố định và mục tiêu. | `lan_11_mic.png` |
| Ghi hằng ngày | "Đi chợ winmart" ra đúng. Đến "**đi chợ 420k**" thì thành **khoản thu**, rồi bật thêm một bảng "Chọn hạng mục" thu nhập chồng lên." | Lỗi P0 (xem UX-01). | `lan_13_confirm.png`, `lan_27_dicho_bug.png` |
| Câu có 2 khoản | "cafe highland 55k với grab về 85k": "Mất 55k, chỉ còn 85k ghi là Ăn uống." Còn "mua bút vở cho Bin 120k, sách tham khảo cho Uyên 350k" thì "Thích! Tách được 2 khoản." | Dấu phẩy thì tách được, chữ "với" thì không. | `lan_22_multi.png` |
| Chuyển vào quỹ | "chuyển 10 triệu vào quỹ du học": "Nó biết gắn mục tiêu Du học, hay. Nhưng lại hỏi chi hay thu, không có lựa chọn 'để dành'. Mình đành chọn chi." | Khoản để dành bị tính là chi, kéo theo báo cáo sai. | `lan_28_transfer.png` |
| Biếu mẹ | "**Mẹ mình là 'Người ngoài'**? Cái này mình không chịu được." Thêm nữa: "Vượt 750k hũ Cho đi", trong khi biếu mẹ là khoản thiết yếu. | Từ ngữ gây tổn thương. | `lan_25_bieu.png` |
| Tiền chồng đưa | "anh Tuấn chuyển cho 10 triệu tiền chợ" thành **chi 10tr, Đi chợ, cho Anh Tuấn**. | Báo cáo bị lệch theo: "chi cho Anh Tuấn 11,8tr". | log `/tmp/lan_w2.out` |
| Quỹ hưu | "chuyển 15tr vào quỹ hưu trí" ra "Chi cho: **Uyên, như lần trước**". | App học sai từ lần ghi quỹ du học. | log |
| 75 đô | "Phí apply trường Mỹ 75 đô" thì không nhận số tiền, nút Lưu bị khóa. | Chưa hỗ trợ ngoại tệ. | `lan_29_usd.png` |
| Tổng kết tuần | Bấm "Tổng kết tuần trước", ra **tuần hiện tại trống trơn**. | Link mở sai kỳ. | `lan_32_weekly.png`, `lan_33b_week_prev_full.png` |
| Báo cáo tháng | "**Đã chi 143,6tr, tỉ lệ tiết kiệm −164%**, trong khi tháng này mình để dành 25 triệu. 'Để dành thêm 90,5tr/tháng' nghĩa là sao? 'Du học xong sớm 9 tháng (6/2047)', con mình đi năm 2027 mà." | Mất niềm tin vào số liệu. Insight "Thứ 7 tiêu nhiều nhất" thì Lan thích. | `lan_51_report_month.png` |
| Mục tiêu | Có "Cần 563,7tr/tháng", sau khi thêm Nghỉ hưu thì cả hai thẻ hiện "**Chậm tháng**" (thiếu con số). | Lỗi chuỗi rỗng. Câu hỏi về nghỉ hưu thì tốt (tuổi, mức tiêu, lương hưu). | `lan_52_goals.png`, `lan_56_goals2.png` |
| Chia sẻ công thức | "Chia sẻ 1 chạm, có link luôn. Nhưng link dài 640 ký tự, gửi Zalo trông như virus." Người nhận thì thấy màn xem rất đẹp. | Wow, nhưng lộ luôn lỗi "Quỹ nghỉ hưu: Học tập, phát triển". | `lan_58_share.png`, `minh_43_sharedformula.png` |
| Cuối tháng | "Mua sách cho Bin mà lại 'Còn 4,7tr · hũ Quỹ nghỉ hưu'." | Hệ quả của UX-07. | `lan_62_confirm_375.png` |

**Chị Lan muốn nhập thêm mà app chưa có chỗ:** thu nhập của chồng, khoản đóng theo kỳ/năm (học phí kỳ, bảo hiểm năm, phí SAT), ngoại tệ (USD), "tiền chung vợ chồng", nhiều mục tiêu ngay lúc khởi tạo, hạng mục "Giúp việc" và "Phụng dưỡng bố mẹ".
**Phân tích có ích:** chi theo người (Uyên 56tr, giúp nhìn rõ chi phí du học), "Thứ 7 tiêu nhiều nhất", dự báo 30 ngày (nhắc học phí 10/1).
**Phân tích vô nghĩa:** tỉ lệ tiết kiệm âm, "để dành thêm 90,5tr", "Cần 0đ/tháng", hũ vượt 525%.
**Giao diện:** "Thoáng, chữ vừa, màu tươi, đẹp hơn Money Lover nhiều. Nhưng trang chủ có 2 nút mic (thẻ to và nút giữa thanh tab), cộng thêm Gõ/Ảnh/Dán là 5 cách ghi, hơi thừa. Thẻ đỏ 'vượt 98 triệu' to đùng làm mình hoảng." Logo: "Dễ thương, nhưng bạc hà dễ lẫn với Grab/Be trên màn hình điện thoại. Đồng xu vàng thì nên to hơn."
**Mong muốn:** báo cáo "cuối tháng nên cắt gì" bỏ qua khoản để dành và khoản định kỳ năm; quỹ con du học tách riêng; sổ chung với chồng.
**Điểm:** dùng tiếp 6/10, giới thiệu 5/10. **Trả tiền:** "Nếu số liệu đúng thì 49–79k/tháng hoặc 499k/năm."

---

## Persona 2: Minh, 24 tuổi, nhân viên mới, ở trọ TP.HCM

**Hành trình:** bấm "Xem thử với dữ liệu mẫu" trước, thấy chào "**Li**" ("Li là ai?"), rồi phải vào Cài đặt kéo tận cuối mới thấy nút thoát dữ liệu mẫu. Khởi tạo: một mình, lương 12tr ngày 5, ví ngân hàng và ví điện tử, tiền nhà 3,5tr, trả góp 1,29tr, mục tiêu mua xe máy 75tr trong 1 năm.

| Bước | Minh nói | Nhận định | Ảnh |
|---|---|---|---|
| 5 giây đầu | "Nhìn xịn, kiểu Revolut. Ví dụ 'mua váy cho bé Na' không hợp với mình." | Câu ví dụ nên đổi theo hồ sơ. | `minh_01_demo_home.png`, `minh_08_home.png` |
| Thu nhập | "Gõ 12tr ra 12 đ." | Giống lỗi của Lan. | `minh_03_income_12tr.png` |
| Mục tiêu mua xe | "Mình mua xe máy, mà chỉ có nút 500tr đến 1,5 tỷ. Gõ 75tr thì **lăn bánh 105,5tr vì trước bạ 12% Hà Nội**, mình ở Sài Gòn mà." | Mục tiêu này đang mặc định là ô tô và Hà Nội. | `minh_06_goalq.png`, `minh_06b_goal_moto.png` |
| Ghi hằng ngày | "'90 cành' với '12 củ' nó hiểu, đỉnh! 'sopi', 'be', 'ck tiền nhà' đều ok." | Wow. | `minh_12_trasua.png`, `minh_13_cknha.png`, `minh_17_luong.png` |
| "cf 35k" | "**cf** mà nó hỏi chi hay thu? Ai lại thu cf." Về sau "cf" bị ghi là **Chi khác** suốt tháng. | Từ viết tắt hay dùng nhất của người trẻ lại không nhận ra. App còn học luôn cái sai. | `minh_10_cf.png` |
| "highland 65k", "cắt tóc 80k", "mì cay 79k", "đi bar 850k" | "Lại hỏi chi hay thu. Bấm 3 lần cho 1 khoản thì mình bỏ app." | Câu nào có số tiền mà không có từ chỉ khoản thu thì nên mặc định là chi. | log `/tmp/minh_m.out` |
| "nhậu vs tụi bạn 600k chia 4" | "Ủa nó tự tính **phần mình 150k**! Wow." | Wow. | `minh_15_split.png` |
| "pizza 480k mình trả trước, tụi nó ck lại sau" / "thằng Tú trả lại tiền pizza 120k" | "Không hiểu là mình trả hộ. Tú trả lại thì nó ghi là thu, không trừ vào khoản nợ." | Chưa có khoản phải thu gắn với người. | `minh_23_hanoi.png` |
| "bỏ heo 2 triệu mua xe" | "Nó gắn vào mục tiêu Mua xe, xịn. Mà lại hỏi hạng mục." | Wow, nhưng thừa một bước. | `minh_18_save.png` |
| "nạp 4g 90k" | Ghi chú thành "Nạp", giờ thành **04:00**. | "4g" bị hiểu là 4 giờ. | log |
| "mượn thằng Long 1tr" | Hỏi chi hay thu, không có chỗ ghi khoản nợ. | Thiếu luồng vay mượn. | log |
| "gửi về cho mẹ 2tr" | Không có hạng mục. | Thiếu hạng mục "Gia đình/Bố mẹ". | log |
| "giặt đồ 60k" | Ra "Mua sắm · Mong muốn". | Nên là Sinh hoạt, Thiết yếu. | log |
| Trả góp | "Mình đã ghi 'tra gop dt thang 12' ngày 4/12, cuối tháng vẫn báo **quá hạn 6 ngày**." | App không khớp khoản ghi với khoản định kỳ. | `minh_40_home_eom.png` |
| Báo cáo tháng | "**Chi khác 31%** là to nhất, vậy báo cáo nói được gì? Nó bảo cắt 'Nhu cầu' (tiền nhà) để dành 5,5tr. Cắt tiền nhà kiểu gì?" | Rác "Chi khác" làm hỏng phân tích. Gợi ý cắt khoản không cắt được. | `minh_41_report.png` |
| Dọn sổ | "Kiểu Tinder, lướt nhanh, vui. Nhưng nó chỉ hỏi mức cần thiết, không cho sửa 'cf' thành Ăn uống." | Wow, nên mở rộng sang sửa hạng mục. | `minh_42_donso.png` |
| Mục tiêu | "Cần 7,5tr/tháng, lương mình 12 triệu, nhà 3,5 triệu. Không gợi ý lùi hạn hay mua xe cũ." | Thiếu gợi ý điều chỉnh mục tiêu. | `minh_44_goals.png` |

**Minh muốn nhập thêm:** khoản vay/cho mượn theo tên bạn, trả hộ rồi được trả lại, khoản trả góp tự trừ khi đã ghi, voucher hoặc hoàn tiền Shopee, ví MoMo/ZaloPay riêng.
**Có ích:** chia tiền, mục tiêu mua xe có tiến độ, Dọn sổ. **Vô nghĩa:** "Chi khác 31%", "cắt Nhu cầu".
**Giao diện:** "Đẹp, nhưng màn nào cũng phải cuộn khá nhiều. Báo cáo dài, muốn có bản tóm 3 dòng. Muốn có widget hoặc phím tắt mở thẳng mic."
**Mong muốn:** đọc thông báo chuyển khoản/MoMo tự ghi, streak ghi chép, thử thách tiết kiệm 52 tuần, so sánh với "người cùng lương".
**Điểm:** dùng tiếp 5/10, giới thiệu 6/10 ("vì '90 cành' nó hiểu, kể bạn nghe vui"). **Trả tiền:** "Free thôi. Nếu tự đọc thông báo ngân hàng thì 29k/tháng hoặc 199k/năm."

---

## Persona 3: bác Hùng, 62 tuổi, nghỉ hưu (máy 375×667)

**Hành trình:** khởi tạo với vợ ("Bà nhà"), lương hưu 6,5tr ngày 5, không chọn ví nào (app tự để sẵn Tiền mặt và Ngân hàng), cố định điện, nước, điện thoại, mục tiêu quỹ dự phòng.

| Bước | Bác Hùng nói | Nhận định | Ảnh |
|---|---|---|---|
| 5 giây đầu | "Chữ rõ, màu dịu mắt. Bác bấm 'Bắt đầu'." | Màn chào ổn trên 375×667. | `hung_01_welcome.png` |
| Câu hỏi thói quen | "Trà sữa, mua online? Bác chỉ có thuốc men, đám hiếu hỉ, lên chùa." Nút **Tiếp tục bị che một nửa** ở mép dưới. | Câu hỏi đang thiết kế cho người trẻ. Lỗi bố cục ở máy nhỏ. | `hung_07_habits.png` |
| Quỹ dự phòng | "Các nút 8tr, 10tr, 15tr, 20tr, cái nào cũng hơn lương hưu của bác." | Các mức chọn sẵn nên dựa trên thu nhập đã khai. | `hung_08_goalq.png` |
| Trang chủ | "Mua váy cho bé Na? Bác không có bé Na." "Ảnh với Dán là gì?" | Câu ví dụ và nút chưa hợp với người lớn tuổi. | `hung_11_home.png` |
| Nói số bằng chữ | "'bốn mươi lăm nghìn', 'một triệu rưỡi', 'sáu triệu năm trăm' đều đúng hết. Giỏi!" | Wow. | `hung_20_pho.png`, `hung_24_ruoi.png`, `hung_27_luonghuu.png` |
| "đi chợ 150 nghìn" | "Nó ghi là **tiền thu**, lại bật thêm cái bảng. Bác sửa rồi mà lần sau vẫn thế, cả tháng 6 lần." | Lỗi P0, và app không học từ lần sửa. | log `/tmp/hung_m.out` |
| "thằng cả gửi cho 5 triệu" | "Con gửi tiền cho bác mà app trừ đi 5 triệu!" | Lỗi P0. | `hung_28_concho.png` |
| Sửa lại | "Vào Lịch sử, bấm khoản đó, đổi sang 'Khoản thu' và 'Được cho, tặng' thì được. Nhưng lần sau nói 'thằng cả gửi cho 3 triệu' vẫn thành chi." | App không học loại khoản (chi/thu). | `hung_43_edit.png`, `hung_44_edit_thu.png`, `hung_45_relearn.png` |
| Hiếu hỉ, chùa | "Công đức chùa thì đúng. Viếng đám ma bà Năm, tân gia ông bạn thì nó hỏi chi hay thu. **Giỗ bố mà ghi là 'Mua sắm, Mong muốn'**, nghe không phải." | Văn hóa thờ cúng và giỗ chạp chưa có chỗ. | log |
| Ví | "Bác tiêu tiền mặt, sao toàn ghi 'Tài khoản ngân hàng'?" | Ví mặc định sai với người dùng tiền mặt. | log |
| "mua chai dầu gió" (không nói tiền) | "Nó hỏi bao nhiêu tiền, bác không biết bấm đâu cho đúng nên tắt." | Có sẵn các nút 20k/50k nhưng chữ nhỏ. | log |
| Cuối tháng | "**Tháng này đã vượt 10.635.000đ**, thanh đỏ. Bác có tiêu thế đâu, hoảng quá." Báo cáo: "Chi khác 30%" (là 5tr con gửi), "Có thể hụt 17,9tr". | Dữ liệu sai làm người lớn tuổi lo lắng thật sự. | `hung_40_home_eom.png`, `hung_42_report.png` |

**Bác muốn nhập thêm:** tiền con cháu gửi (theo từng con), lương hưu là nguồn riêng, sổ tiết kiệm ngân hàng có ngày đáo hạn, lịch âm (rằm, mùng một, giỗ), mục "Thờ cúng, giỗ chạp", nhắc ngày lĩnh lương hưu và tái khám.
**Có ích:** danh sách Lịch sử đọc rõ, dễ sửa từng khoản. **Vô nghĩa:** "Tỉ lệ tiết kiệm −123%", "hũ Nhu cầu", các từ "3T/6T/12T", "Tài sản ròng".
**Giao diện:** "Chữ phụ màu xám hơi nhỏ, bác phải nheo mắt. Muốn có nút chữ to. Sợ bấm nhầm 'Xoá' cạnh 'Lưu thay đổi'." Không có chỗ chỉnh cỡ chữ trong Cài đặt.
**Mong muốn:** chế độ đơn giản (chỉ có nút nói, danh sách hôm nay, tổng tháng), đọc to kết quả ("Đã ghi 45 nghìn ăn phở"), con cái xem giúp được.
**Điểm:** dùng tiếp 3/10, giới thiệu 2/10 ("cho bà nhà dùng thì không"). **Trả tiền:** 0đ. "Con bác trả thì được."

---

## Tổng hợp vấn đề, xếp theo tần suất × mức ảnh hưởng

Thang điểm: tần suất (số persona gặp × độ thường gặp) × ảnh hưởng (1 là phiền, 3 là sai số liệu hoặc bỏ app). **P0** phải sửa trước khi dùng thật, **P1** sửa trong vòng lặp tới, **P2** cải tiến sau.

| ID | Vấn đề | Gặp ở | Ưu tiên | Đề xuất cụ thể (màn, đổi gì) |
|---|---|---|---|---|
| **UX-01** | "đi chợ X" luôn bị hiểu thành **khoản thu** (gõ có dấu hay không dấu đều vậy), rồi bật thêm bảng "Chọn hạng mục" thu nhập. App không học dù người dùng sửa nhiều lần. | Lan 3, Hùng 6 | **P0** | `parser.js`: sau khi bỏ dấu, "chợ" thành "cho", trùng từ khóa khoản thu ("được cho"). Nên kiểm tra từ khóa trên chuỗi **còn dấu** trước. "đi chợ", "chợ", "siêu thị" phải là chi và Đi chợ. Thêm test `parseEntry('đi chợ 420k').type==='chi'`. Store: khi người dùng đổi chi/thu thì phải học luôn trường `type` (hiện `LEARNABLE` không có `type`). |
| **UX-02** | Tiền người khác đưa bị ghi thành **chi** ("con gửi cho", "anh Tuấn chuyển cho", "con gái gửi"). | Hùng 3, Lan 1 | **P0** | Parser: mẫu `<người> (gửi/chuyển/cho) (mình/bố/mẹ/)…` chưa có "mua/trả/đóng" thì là **thu**, hạng mục "Được cho, tặng", gắn người đưa. Khi người đó là thành viên trong nhà (chồng) thì gợi ý "Chuyển ví/Tiền chung". |
| **UX-03** | Câu chi đời thường không có từ khóa thì bị hỏi "chi hay thu?" và **khóa nút Lưu** (cf, highland, cắt tóc, mì cay, spa, bar, sửa ti vi, đám ma, tân gia, giúp việc, mượn). | Minh 7, Lan 3, Hùng 3 | **P0** | Mặc định **chi** khi không có từ chỉ thu (lương, nhận, được, gửi cho mình, trả lại, lãi…). Câu hỏi chi/thu chỉ hiện khi thật sự mơ hồ, và không khóa nút Lưu. Bổ sung từ điển: cf, cafe, highland(s), phúc long, cộng, katinat, cắt tóc, gội đầu, spa, nail, bar, mì cay, giặt đồ, sửa…, viếng, phúng, tân gia, giúp việc, osin. |
| **UX-04** | **Để dành và chuyển quỹ bị tính là "đã chi"**, nên tỉ lệ tiết kiệm âm, "vượt thu" sai, có thêm cảnh báo "chi vượt thu". | Lan, Minh | **P0** | Màn xác nhận: câu "chuyển/bỏ heo/gửi tiết kiệm/vào quỹ…" thì mặc định **Chuyển ví vào quỹ hoặc mục tiêu**, hiện chip "Để dành". Báo cáo: tách dòng "Để dành 25tr". Tỉ lệ tiết kiệm = (thu − chi tiêu thật) / thu. Thống nhất một công thức cho thẻ đầu trang, "Nhận xét" và trang chủ (hiện đang ra 98,6tr và 73,6tr cho cùng một chỉ số). |
| **UX-05** | Thẻ "**Hôm nay có thể tiêu**" sai: ngày đầu ra 7,5tr/ngày, chưa trừ khoản cố định và mục tiêu. Cuối tháng thành "**Tháng này đã vượt 98,6tr**" đỏ, to, gây hoảng. | Cả 3 | **P0** | Trang chủ: công thức = (thu tháng − khoản cố định chưa trả − phần để dành cho mục tiêu − đã chi linh hoạt) / số ngày còn lại. Khi chưa đủ dữ liệu thì ghi "Đang tính, ghi thêm vài khoản". Khi vượt thì nói nhẹ ("Tháng này đã chi hơn dự kiến 4,9tr") kèm lý do chính ("chủ yếu do học phí kỳ 2"). Lấy thu thực tế của tháng làm mẫu số, không lấy thu nhập khai lúc khởi tạo. |
| **UX-06** | Khoản **đóng theo kỳ hoặc năm** (học phí kỳ 48tr, bảo hiểm năm 24tr, phí SAT) bị dồn vào một tháng. Kết quả: hũ vượt 525%, "để dành thêm 90,5tr/tháng", "chi linh hoạt 3tr/ngày". | Lan | **P0** | Màn khởi tạo "Khoản cố định" và màn xác nhận: thêm chu kỳ (tháng/quý/kỳ/năm). Báo cáo: khoản không đều thì chia đều theo tháng (như "cho sau này" của YNAB) và loại khỏi "chi linh hoạt". Gợi ý cắt giảm không bao giờ đề xuất cắt khoản cố định hoặc khoản định kỳ. |
| **UX-07** | **Hũ tự đặt:** mỗi hạng mục chỉ thuộc một hũ, nên 2 quỹ tiết kiệm không chia được. Đổi tên hũ thì giữ nguyên icon và hạng mục cũ ("Quỹ nghỉ hưu" chứa "Học tập"). Hệ quả: "mua sách cho Bin, còn 4,7tr hũ Quỹ nghỉ hưu". | Lan | **P1** | Trình tạo công thức: thêm loại hũ **"Quỹ/Mục tiêu"**, nhận tiền qua Chuyển ví hoặc gắn mục tiêu thay vì qua hạng mục. Khi đổi tên hũ thì hỏi "Đổi luôn icon và hạng mục?". Cảnh báo khi hũ để dành chứa hạng mục chi tiêu. |
| **UX-08** | **Mục tiêu tính không thực tế và mâu thuẫn:** du học "Cần 564tr/tháng" (gom đủ 4 năm trước lúc đi). Báo cáo ghi "Cần 0đ/tháng" và "xong 6/2047". Màn mục tiêu ghi "Chậm tháng" (thiếu số). Mua xe mặc định ô tô với trước bạ Hà Nội 12%. | Lan, Minh, Hùng | **P1** | `goals.js`: du học có dòng tiền theo từng năm học (năm 1 cần trước khi đi, các năm sau đóng dần). Mua xe hỏi **xe máy hay ô tô** và **tỉnh/thành** (lấy từ hồ sơ). Khi số tiền cần để dành mỗi tháng > 50% thu nhập, hiện cảnh báo ngay (không giấu trong phần thu gọn) kèm 2 nút "Lùi hạn" và "Giảm mục tiêu". Sửa chuỗi "Chậm … tháng" và thống nhất cách tính giữa Báo cáo và Mục tiêu. Các mức chọn sẵn của quỹ dự phòng tính theo thu nhập. |
| **UX-09** | **Gia đình và văn hóa Việt:** mẹ hoặc họ hàng bị gọi là "**Người ngoài**". Giỗ, rằm, đồ lễ bị xếp "Mua sắm · Mong muốn". "Quà cho 2 đứa" và "cho cháu nội" bị ghi chi cho "Mình". Biếu bố mẹ bị tính là vượt hũ Cho đi. | Lan, Hùng, Minh | **P1** | Đổi nhãn "Người ngoài" thành "**Người khác**", thêm nhóm "**Bố mẹ/Họ hàng**" (không cần sống cùng) và hỏi ở bước Hộ gia đình: "Bạn có hỗ trợ bố mẹ, ông bà không?". Thêm hạng mục "**Thờ cúng, lễ, giỗ**" (Thiết yếu) và "**Phụng dưỡng bố mẹ**". Nhận ra "2 đứa", "các con", "cháu" thì gắn đúng người. |
| **UX-10** | Ô tiền ở màn khởi tạo không hiểu "45tr" hay "12tr" (ra 45 đ, 12 đ). | Lan, Minh | **P1** | `onboarding.js`: dùng chung `parseAmount` cho mọi ô tiền. Hiện bản xem trước "= 45.000.000đ". |
| **UX-11** | Học sai và học dính: "cf" thành Chi khác cả tháng, "quỹ hưu trí" thành chi cho Uyên, "đi chợ" giữ nơi chi "Winmart, như lần trước". | Minh, Lan | **P1** | Chỉ học khi người dùng **chủ động xác nhận hoặc sửa** (không học từ giá trị app tự điền). Không học `forWho` qua các khoản tiết kiệm khác mục tiêu. Có chỗ "Quên quy tắc này" trong Cài đặt, mục Hạng mục. |
| **UX-12** | "Chi khác" thành nhóm lớn nhất (Minh 31%, Hùng 30%), làm báo cáo và gợi ý mất ý nghĩa. Màn Dọn sổ chỉ hỏi mức cần thiết. | Minh, Hùng | **P1** | Dọn sổ: ưu tiên rà các khoản **Chi khác hoặc chưa có hạng mục** trước, thẻ có 4 hạng mục gợi ý. Báo cáo: khi Chi khác > 15% thì hiện "Gắn lại N khoản để báo cáo chính xác hơn". |
| **UX-13** | Khoản định kỳ không khớp với khoản đã ghi: Minh đã ghi trả góp nhưng vẫn "quá hạn 6 ngày". Lan đã đóng bảo hiểm năm 24tr mà vẫn nhắc "Bảo hiểm 2tr còn 1 ngày". | Minh, Lan | **P1** | Khi lưu một khoản cùng hạng mục và số tiền gần đúng (±20%) trong khoảng ±7 ngày quanh hạn, hỏi "Đánh dấu đã trả [Trả góp] tháng 12?" (1 chạm). |
| **UX-14** | Câu có 2 khoản nối bằng "với", "và", "rồi" thì mất một khoản ("cafe 55k với grab 85k" chỉ còn 85k). | Lan | **P1** | Parser: câu có ≥ 2 số tiền thì tách theo từ nối, không chỉ theo dấu phẩy. |
| **UX-15** | Link "Tổng kết tuần trước" mở **tuần hiện tại** (trống). | Lan | **P1** | `home.js`: link sang `#/reports?period=week&offset=-1`. Link tổng kết tháng cũng kiểm tra tương tự. |
| **UX-16** | Trang chủ thừa: 2 nút mic (thẻ to và nút giữa thanh tab) cùng Gõ/Ảnh/Dán, tổng 5 cách ghi. Câu ví dụ cố định "Mua váy cho bé Na 450k" và lời chào "Li" ở dữ liệu mẫu. | Cả 3 | **P2** | Bỏ thẻ mic to, chỉ giữ nút mic ở thanh tab, đưa Gõ/Ảnh/Dán vào trong sheet mic. Câu ví dụ lấy theo hồ sơ (người trẻ "cf 35k", người lớn tuổi "đi chợ 200 nghìn"). Dữ liệu mẫu dùng tên trung tính và có nút "Thoát dữ liệu mẫu" ngay trên dải báo. |
| **UX-17** | Chạm mic ở màn "Xong rồi" thì mở thêm một màn mic nữa (phải chạm 2 lần). | Lan | **P2** | Màn "Xong rồi": mở sheet mic ở trạng thái **đang nghe** luôn. |
| **UX-18** | Người lớn tuổi và máy nhỏ: nút "Tiếp tục" ở bước Thói quen bị che trên 375×667. Chữ phụ xám nhỏ. Không có tùy chọn cỡ chữ. Ví mặc định Ngân hàng dù bác tiêu tiền mặt. Sheet không đóng được bằng phím Esc. | Hùng | **P2** | Thêm Cài đặt, mục Giao diện, "**Cỡ chữ: Vừa / Lớn / Rất lớn**" (đổi `--fs-*`). Thêm padding đáy cho `.ob-foot` ở màn thấp. Ví mặc định là ví đầu tiên người dùng chọn, hoặc Tiền mặt nếu không chọn. Đóng sheet bằng Esc và nút quay lại của Android. Nút "Xoá" ở sheet sửa nên tách xa "Lưu thay đổi" và có hoàn tác. |
| **UX-19** | Khởi tạo: ô ngày đến hạn không có nhãn, mỗi lần chỉ chọn được 1 mục tiêu, chỉ có 1 nguồn thu nhập, "Chạm lần nữa để nhập số dư" khó hiểu. Câu hỏi thói quen chỉ hợp với người trẻ. Gợi ý hạn mức ăn uống quên tiền chợ và con. | Lan, Hùng | **P2** | Thêm nhãn "ngày" và "hạn". Cho chọn nhiều mục tiêu rồi xếp ưu tiên. Thêm "＋ Nguồn thu khác" (chồng, lương hưu, con gửi). Danh sách ví đã chọn, mỗi ví một ô số dư. Bộ câu hỏi thói quen thay đổi theo độ tuổi (người lớn tuổi: thuốc, hiếu hỉ, lễ chùa). Gợi ý hạn mức tính theo số người trong nhà. |
| **UX-20** | Ngoại tệ ("75 đô") không nhận ra. "4g" bị hiểu là 4 giờ. Ghi chú còn sót "quên ghi". Link chia sẻ dài 640 ký tự. Placeholder lộ tên riêng "Công thức nhà Li". | Lan, Minh | **P2** | Parser: nhận USD và đô (quy đổi theo tỷ giá người dùng nhập, lưu cả số gốc). Không coi "4g/5g" là giờ. Bỏ các cụm "quên ghi", "hơi lố", "hơi hoang" khỏi ghi chú (đưa vào cảm xúc). Link chia sẻ: nén mạnh hơn hoặc dùng mã ngắn, kèm ảnh preview. Đổi placeholder thành "VD: Công thức nhà mình". |

---

## Yêu cầu phát triển mới (FR), xếp ưu tiên

| ID | Yêu cầu | Ai cần | Ưu tiên | Ghi chú |
|---|---|---|---|---|
| **FR-01** | Loại giao dịch **"Để dành"**: chuyển vào quỹ hoặc mục tiêu, không tính là chi. Hiện chip ngay trên màn xác nhận. | Lan, Minh | P0 | Nền tảng để sửa UX-04 và UX-07. |
| **FR-02** | **Khoản theo kỳ, quý, năm** và chia đều theo tháng ("Quỹ cho sau này": học phí, bảo hiểm, Tết, giỗ). | Lan, Hùng | P0 | Sửa UX-06. |
| **FR-03** | **Nhiều nguồn thu ngay lúc khởi tạo** (lương mình, lương chồng/vợ, lương hưu, con gửi, freelance). Hạng mục thu "Con cháu gửi" có gắn người. | Lan, Hùng, Minh | P0 | |
| **FR-04** | **Vay, cho mượn, trả hộ theo người** ("mượn thằng Long 1tr", "trả trước tụi nó ck lại"), có số dư phải thu/phải trả, tự trừ khi "Tú trả lại 120k". | Minh | P1 | Đã có `split`, cần thêm sổ nợ theo người. |
| **FR-05** | **Chế độ đơn giản cho người lớn tuổi:** chữ to, chỉ có nút nói, danh sách hôm nay, tổng tháng. Đọc to kết quả sau khi ghi. | Hùng | P1 | Gộp chung với cài đặt cỡ chữ ở UX-18. |
| **FR-06** | **Báo cáo "Cuối tháng nên cắt gì" kiểu 3 dòng**: chỉ xét chi linh hoạt, bỏ khoản cố định, định kỳ và để dành. Kèm "nếu cắt thì mục tiêu nào xong sớm bao lâu" (đúng mốc thời gian). | Lan, Minh | P1 | |
| **FR-07** | **Hạng mục văn hóa Việt:** Thờ cúng/giỗ/rằm, Phụng dưỡng bố mẹ, Giúp việc, Học thêm. Thêm **lịch âm** để nhắc rằm, mùng một và ngày giỗ. | Hùng, Lan | P1 | |
| **FR-08** | **Tự đọc thông báo chuyển khoản và ví điện tử** (dán hoặc chia sẻ từ ứng dụng ngân hàng vào Jingle), tự ghi mà không cần nói. | Minh, Lan | P1 | Đã có nút "Dán". Cần thêm Share Target của PWA và mẫu tin nhắn của các ngân hàng phổ biến. |
| **FR-09** | **Mục tiêu có kịch bản:** xe máy hay ô tô, mới hay cũ, theo tỉnh. Du học đóng theo năm, có học bổng. Gợi ý "lùi hạn" hoặc "giảm mục tiêu" khi vượt sức. Thêm bước "Tổng các mục tiêu so với thu nhập". | Lan, Minh | P1 | |
| **FR-10** | **Ngoại tệ** (USD, AUD…) với tỷ giá tự nhập, giữ cả số tiền gốc. | Lan | P2 | Chi phí du học. |
| **FR-11** | **Sổ chung vợ chồng** (gói 2B), có mục "Tiền chung" và "Anh Tuấn chuyển vào quỹ chung". | Lan | P2 | Đã có trong lộ trình. |
| **FR-12** | Widget hoặc phím tắt **mở thẳng mic** (tham số `?voice=1` trong manifest shortcuts). Thêm streak ghi chép và thử thách tiết kiệm. | Minh | P2 | |
| **FR-13** | **Con cái xem giúp hoặc nhận báo cáo tháng của bố mẹ** (xuất ảnh hoặc link chỉ đọc). | Hùng | P2 | |
| **FR-14** | Logo và nhận diện: tăng độ nổi khi nằm cạnh Grab/Be (cũng xanh lá) trên màn hình điện thoại. Đồng xu vàng to hơn hoặc nền đậm hơn. Thử biến thể nền vàng với chữ J xanh rừng để kiểm tra độ nổi bật. | Lan | P2 | Ý kiến người dùng: "dễ thương nhưng dễ lẫn". Chuyển cho team thiết kế. |

---

## Phụ lục: những gì app hiểu đúng (nên giữ, không làm hỏng khi sửa)

- Số tiền: `90 cành`, `12 củ`, `3tr5`, `1tr29`, `1,25 triệu`, `2tr7`, `bốn mươi lăm nghìn`, `một triệu rưỡi`, `sáu triệu năm trăm`, `1 triệu 2`.
- Tách nhiều khoản theo dấu phẩy. Hiểu "chia 4" thành phần mình. "hôm qua" thành đúng ngày. "trả momo" thành Ví điện tử. "hằng tháng" thành khoản lặp lại.
- Nơi chi: Shopee/"sopi", Lazada, Grab/"be", CGV, Aeon, Bibomart, Netflix, Spotify, Bách hoá xanh.
- Gắn người: "cho Bin", "cho uyên", "bà nhà", "cả nhà". Gắn mục tiêu: "quỹ du học", "bỏ heo… mua xe".
- Insight "Thứ 7 tiêu nhiều nhất". Dự báo 30 ngày nhắc học phí. Màn chia sẻ công thức. Màn Dọn sổ dạng thẻ. Câu hỏi mục tiêu Nghỉ hưu.

**Giới hạn của buổi thử:** giọng nói được giả lập bằng ô Gõ (không thử được nhận dạng giọng nói thật hay tiếng ồn). Không thử OCR ảnh hóa đơn. Font Be Vietnam Pro bị chặn mạng nên ảnh chụp dùng font dự phòng. Lời chào "buổi sáng/tối" và ngày trên trang chủ có lúc không đổi theo đồng hồ giả lập (do màn không render lại), nên không tính là lỗi.
