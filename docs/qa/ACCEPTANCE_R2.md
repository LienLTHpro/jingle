# Jingle 2.1.1: biên bản nghiệm thu vòng cuối (R2)

- Ngày: 26/12/2026. Người lập: trưởng nhóm nghiệm thu vòng cuối.
- Bản kiểm: `kheo-chi` từ commit `c39e8db` (tích hợp đợt sửa 2.1) đến `a3bec55` (bản này, SW `jingle-v2.1.1`).
- Đối chiếu với: `docs/qa/ACCEPTANCE.md` (mục 2: tiêu chí NT-01…37, mục 5: hồi quy), `QA_REPORT.md`, `USER_FEEDBACK.md`, `DESIGN.md`.
- Công cụ: unit test bằng node, Playwright với Chrome thật (khổ 390×844 và 375×667, sáng/tối, vi-VN, giờ Asia/Ho_Chi_Minh), đồng hồ giả lập tháng 12/2026.
- Kịch bản vòng này nằm ở `/home/claude/qa/r2/`: `parser_nt.mjs`, `store_nt.mjs`, `batch.py` + `lan*.txt`, `minh.txt`, `hung.txt`, `ui.py`, `ui2.py`, `ui3.py`. Ảnh ở `/home/claude/qa/r2/shots/` và `/home/claude/qa/r2/ui/`.

---

## 1. Kết luận: **ĐẠT CÓ ĐIỀU KIỆN**

Chị Li dùng được từ sáng mai. Điều kiện là kiểm tay 7 việc ở mục 6 trên điện thoại thật (mic, Face ID, cài lên màn hình chính, ngoại tuyến), vì máy ảo không làm được các việc này.

- **P0: 18/18 đạt.** Vòng này phát hiện thêm 3 mục P0 chỉ đạt trong unit test, còn khi dùng thật vẫn sai: NT-05, NT-06, NT-15. Cả 3 đã sửa xong và có test (xem mục 3).
- **P1: 19/19 đạt.** Riêng NT-35 (mic 1 chạm) cần kiểm trên máy thật.
- **Unit test xanh: 375 bài** (analysis 59, goals 25, io 15, parser 207, store 69). Trước vòng này có 365 bài, vòng này thêm 10.
- Không còn lỗi P0 hay P1 nào đang mở. Có 1 lỗi P1 mới phát hiện vòng này (chọn chế độ Tối/Sáng trong Cài đặt không có tác dụng), đã sửa.
- Dữ liệu an toàn: file hỏng không xóa sổ, khôi phục có Hoàn tác, localStorage hỏng thì bản gốc được cất lại, bộ nhớ đầy thì báo lỗi.
- Giao diện: 12 màn × 2 khổ × 2 chế độ (48 ảnh) không bị tràn ngang, không có chữ tiếng Anh hay NaN, đạt tương phản (`t9_contrast.py`: 0 chỗ dưới chuẩn). Nhận diện "Rừng đêm" nổi bật và không lẫn với Grab hay Be.

---

## 2. Bảng NT

Viết tắt: UT = unit test, PW = Playwright, PS = persona.

### 2.1 P0

| ID | Trạng thái | Bằng chứng |
|---|---|---|
| NT-01 đi chợ là chi | ✅ Đạt | `parser_nt.mjs` đạt cả 5 câu "đi chợ…" và "di cho 230k". Đối chứng "dì cho", "mẹ cho" vẫn là thu. PS: Lan "đi chợ 420k", Hùng "đi chợ 150 nghìn", "di cho 180 nghin" đều ra Chi · Đi chợ |
| NT-02 tiền người khác đưa là thu | ✅ Đạt | "thằng cả gửi cho 5 triệu" và "con gái gửi 2 triệu" ra Thu · Được cho. "anh Tuấn chuyển cho 10 triệu tiền chợ" ra Thu · Thu khác, fromWho=h. Các câu đối chứng vẫn là chi. Ảnh `hung_14_concho.png` |
| NT-03 mặc định chi, không khóa Lưu | ✅ Đạt | Cả 9 câu (cf, highland, cắt tóc, mì cay, spa, bar, sửa ti vi, viếng, tân gia) ra chi, có hạng mục, không hỏi "chi hay thu". PS Minh: không gặp câu hỏi này lần nào (bản cũ: 7 lần) |
| NT-04 để dành không tính là chi | ✅ Đạt (có sửa thêm) | `store_nt.mjs`: consume 20tr, saved 25tr, rate 0,556. PS Lan: Báo cáo "giữ lại 59% (kể cả 25tr đã để dành)". **Sửa thêm `cc61bbf`**: trang chủ báo "1 vượt" cho hũ gộp "Tiết kiệm & trả nợ" khi để dành nhiều |
| NT-05 "Hôm nay có thể tiêu" | ✅ Đạt (sau sửa) | **Lỗi còn sót, sửa ở `c9d0813`**: với công thức mặc định 50/30/20, hũ "Tiết kiệm & trả nợ" gồm `tiet-kiem` và `tra-no` nên không được tính là hũ để dành. Vì vậy hạn mức vẫn bằng 100% thu nhập (bác Hùng ngày đầu thấy 25tr/6 ngày, đúng lỗi cũ). Sau sửa: thu 45tr thì hạn mức 36tr, Lan ngày 1/12 thấy ~856k/ngày (đã trừ trước 9,5tr sắp đến hạn). Có test `R2/NT-05` |
| NT-06 khoản theo kỳ/năm | ✅ Đạt (sau sửa) | **Lỗi còn sót, sửa ở `45fd833`**: gõ "48tr" vào ô tiền rồi chạm ngay chip "Mỗi kỳ (6 tháng)" thì chạm bị trượt. Lý do: khi rời ô, dòng "= 48.000.000đ" bị ẩn nên bố cục nhảy lên. Học phí bị lưu thành *hằng tháng 48tr*, trang chủ ngày 1/12 hiện "Tháng này đã chi hơn dự kiến 37,45tr" (đã chi 0đ). Sau sửa: Recurring `{freq:'month', interval:6}`, bảo hiểm `{freq:'year', month:3}`, Báo cáo ghi "48tr học phí kỳ 2, tính đều 8tr/tháng". `monthShare` 8tr/8tr/0 đạt |
| NT-07 tiền chia trả lại không là thu | ✅ Đạt | `store_nt.mjs`: thu nhập trước và sau `settleSplit` đều 45tr |
| NT-08 khôi phục an toàn | ✅ Đạt | UT. PW `ui2.py`: file hỏng thì toast "File sao lưu bị hỏng…", vẫn giữ 121/121 khoản. File hợp lệ hiện sheet xem trước ("File có 5 khoản, 5 ví… Thay toàn bộ dữ liệu hiện tại (121 khoản)?"). Sau khi thay còn 5 khoản, bấm Hoàn tác về lại 121. `addTransaction` từ chối 0, '45k', −50000 |
| NT-09 localStorage hỏng | ✅ Đạt | PW: có khóa `jingle:v2:corrupt-…` chứa đúng chuỗi gốc, màn chào hiện "Dữ liệu cũ bị lỗi, đã cất bản gốc để cứu…" |
| NT-10 bộ nhớ đầy | ✅ Đạt | PW `ui3.py`: giả `QuotaExceededError` thì toast hiện "Chưa lưu được vì bộ nhớ đầy · Sao lưu", không hiện "Đã ghi". UT `lastSaveError.reason==='quota'` |
| NT-11 Khớp số dư | ✅ Đạt | PW: ô điền sẵn 44.771.000, ô trống thì nút Khớp bị khóa. `t12_match.py`: số dư không đổi |
| NT-12 link hỏng | ✅ Đạt | `t11_badlink.py` và `ui2.py`: hiện "Link công thức bị hỏng", không có pageerror |
| NT-13 "Người khác" | ✅ Đạt | `grep "Người ngoài" js/` không ra kết quả. Chi cho mẹ có necessity=thiet-yeu |
| NT-14 ô tiền hiểu 45tr | ✅ Đạt | PS: Lan gõ "45tr" thì thu nhập 45tr, "1tr2", "48tr", "24tr" đều đúng. Hùng "6tr5", Minh "12tr", "3tr5", "1tr29" đều đúng |
| NT-15 du học, chuỗi lỗi | ✅ Đạt (sau sửa) | `planStudyAbroad`: 4 phases, cần 121tr/tháng (< 150tr), laterYearsMonthly 137,8tr. **Lỗi còn sót, sửa ở `6db33e8` và `f5d65fd`**: mục tiêu tạo ở bước khởi tạo lưu hạn dạng `2027-12`, nên `goalProgress` ra NaN. Màn Mục tiêu mất dòng "Cần …/tháng", Báo cáo không có thẻ mục tiêu, Nhận xét ghi "chưa đặt hạn". Sau sửa: Lan "Cần 120,3tr/tháng · Chậm 90 tháng · ⚠️ Bằng 267% thu nhập" kèm 2 nút Lùi hạn/Giảm mục tiêu. Minh "Cần 6,5tr/tháng", giống số ở Báo cáo |
| NT-16 nhận diện | ✅ Đạt | Màn chào nền rừng đêm, icon đồng xu vàng (ảnh `lan_00_welcome.png`). `t9_contrast.py` sáng/tối đều 0 chỗ dưới chuẩn |
| NT-17 SW | ✅ Đạt | `VERSION='jingle-v2.1.1'`, SHELL đủ file, không có `tests/`. Có `data/demo.json` tên "Bạn" |
| NT-18 tổng kết kỳ trước | ✅ Đạt | PW: `?period=week&offset=-1` mở "Tuần 14/12 – 20/12", `?period=month&offset=-1` mở "Tháng 11/2026". Trên trang chủ, link dùng `offset=-1` (home.js:73,79) |

### 2.2 P1

| ID | Trạng thái | Bằng chứng |
|---|---|---|
| NT-19 sheet chồng | ✅ Đạt | z-index lần lượt 50/51/52/53 |
| NT-20 toast | ✅ Đạt | "Lưu & ghi tiếp" 3 lần chỉ có 1 toast. Toast nằm trên chân sheet. Xem ghi chú T-01 ở mục 4 |
| NT-21 Esc/back, vùng chạm, ink-3 | ✅ Đạt | Esc đóng sheet trên cùng, nút back đóng sheet còn lại. chip/icon-btn/btn--sm có `::after` vùng chạm ≥ 44px. `--ink-3 #5A6560` |
| NT-22 xóa ở màn khóa | ✅ Đạt | `--surface`, có cảnh báo "không khôi phục được" và nút "Xuất file trước" |
| NT-23 thanh chọn nhiều | ✅ Đạt | `t4_hist_rep.py`: chọn được dòng cuối khi bật chọn nhiều |
| NT-24 sửa hàng loạt cùng loại | ✅ Đạt | PW: khoản thu chỉ hiện hạng mục thu. `updateTransactions` trả 1, khoản thu giữ nguyên hạng mục |
| NT-25 học sai | ✅ Đạt | `store_nt.mjs`: quỹ hưu trí không gợi forWho, cà phê không gợi place |
| NT-26 khớp trả góp | ✅ Đạt | PS Minh: ghi "tra gop dt thang 12" ngày 4/12 thì app hỏi "Đánh dấu đã trả". Cuối tháng, Khoản định kỳ hiện Trả góp ở 25/01, không còn quá hạn |
| NT-27 tách theo "với" | ✅ Đạt | "cafe highland 55k với grab về 85k" thành 2 khoản (Lan, Minh). "chia đôi với chị Hà" vẫn là 1 khoản, phần mình 300k |
| NT-28 thờ cúng, phụng dưỡng, nhóm con | ✅ Đạt (có sửa thêm) | Giỗ và rằm ra Thờ cúng. Biếu mẹ và gửi về cho mẹ ra Phụng dưỡng. **Sửa thêm `0084431`**: "quà noel cho 2 đứa" bị luật đoán điền "Người khác" nên không hỏi con nào. Giờ app hỏi "Khoản này cho ai? Uyên / Bin" (ảnh `lan_19b_noel.png`). **`9d3d54e`**: "cho 2 đứa" không có số tiền bị hiểu thành 2.000đ |
| NT-29 hũ theo goalIds | ✅ Đạt (UT) | Test H1.5 và NT-29 trong analysis/store. Persona vòng này dùng công thức mẫu nên chưa kiểm lại trình tạo hũ trên giao diện |
| NT-30 xe máy/ô tô | ✅ Đạt | Xe máy 75tr ở HCM: phí lăn bánh 7,85tr, đích 82,9tr. Chip quỹ dự phòng theo thu nhập (bác Hùng: 3/4/5tr, "6 tháng · 30tr") |
| NT-31 Chi khác, quỹ dự phòng | ✅ Đạt (UT) | Test NT-31. PS Minh không còn "Chi khác 31%" |
| NT-32 gợi ý cắt, so cùng kỳ | ✅ Đạt | UT. Báo cáo "38% so với tháng trước, tới ngày 26" (`d390_reports.png`) |
| NT-33 màn thấp | ✅ Đạt | 375×667: nút "Tiếp tục" ở bước Thói quen không bị che (`hung_04_habits.png`). Thẻ xác nhận không phải cuộn |
| NT-34 câu ví dụ, dữ liệu mẫu | ✅ Đạt (có sửa thêm) | Dải "Đang xem dữ liệu mẫu · Thoát" hiện ở trên cùng, bấm Thoát về màn chào, tên hiện "Bạn". **Sửa thêm `57a3801`**: bác Hùng có con chưa đặt tên thì thấy "Mua sữa cho Con 300k", giờ thấy "Đi chợ 200 nghìn". Lan vẫn thấy "Mua sữa cho Bin 300k" |
| NT-35 mic 1 chạm | ⚠️ Đạt, cần kiểm máy thật | 1 chạm mở capture ở chế độ giọng nói và tự gọi `start()`. Máy ảo không có mic nên về trạng thái "Chạm mic để bắt đầu nói" (đúng thiết kế khi bị từ chối quyền) |
| NT-36 ví mặc định, nhãn | ✅ Đạt | Bác Hùng chọn Tiền mặt nên mọi khoản ghi "Ví: Tiền mặt". Màn Ví có nhãn "Tiền đang có (ví tiêu được)", mỗi ví một ô số dư |
| NT-37 Ngày đóng, thu nhập khác | ✅ Đạt | Có nhãn "Ngày đóng" và "Tháng đóng", có link "Thêm sau trong Hồ sơ" |

---

## 3. Lỗi đã sửa trong vòng này (13 commit)

| Commit | Mức | Lỗi | Test |
|---|---|---|---|
| `c9d0813` | **P0** (NT-05) | Công thức 50/30/20 làm "Hôm nay có thể tiêu" lấy 100% thu nhập | store `R2/NT-05` |
| `45fd833` | **P0** (NT-06/14) | Bố cục nhảy khi rời ô tiền nên chạm chip chu kỳ bị trượt, học phí kỳ thành hằng tháng | PW `/tmp/fx3.py` |
| `6db33e8` | **P0** (NT-15) | Hạn `YYYY-MM` làm mất "Cần …/tháng" ở Mục tiêu và Báo cáo | analysis `R2/NT-15` |
| `f5d65fd` | **P0** (NT-15) | Lưu mục tiêu bản 1 để hạn `YYYY-MM`, Nhận xét ghi "chưa đặt hạn" | store `R2/NT-15` |
| `ded8ca9` | **P1** (mới) | Chọn Tối/Sáng trong Cài đặt không đổi giao diện: cầu nối theme bị tắt nhầm vì luật `.card--hero` có `data-theme` | PW `/tmp/th.py` |
| `cc61bbf` | P1 (NT-04) | Trang chủ báo "vượt" cho hũ Tiết kiệm & trả nợ khi để dành nhiều | PS |
| `0084431` | P1 (NT-28) | "cho 2 đứa" không hỏi con nào | PS |
| `bd79bc3` | P1 (H2) | "viếng đám ma bà Năm" bị chia đều 12 tháng vì "Năm" bị hiểu là chu kỳ năm | parser +2 |
| `9d3d54e` | P2 | "cho 2 đứa" (không nói số tiền) bị hiểu thành 2.000đ | parser +1 |
| `cf372fb` | P2 | "sopi 239k" mở bảng chọn hạng mục | parser +1 |
| `959b684` | P2 | "xôi 20k", cháo, hủ tiếu… không có hạng mục | parser +3 |
| `57a3801` | P2 (NT-34) | Câu ví dụ "Mua sữa cho Con" cho người lớn tuổi | PS |
| `a3bec55` | — | SW `jingle-v2.1.1` | — |

Kịch bản hồi quy đã sửa theo thay đổi có chủ đích, không phải lỗi app:
- `qa2/common.py`: cổng 8810.
- `parser_cases.mjs` và `t2_capture.py`: "biếu mẹ" thành `phung-duong`.
- "2 lít" bằng 200k: kỳ vọng cũ ghi nhầm 2tr.
- `t1_onboarding.py`: chờ hiệu ứng chuyển bước, chọn ô `[data-name]`.

---

## 4. Lỗi còn tồn (không chặn giao)

| # | Mức | Mô tả | Đề xuất |
|---|---|---|---|
| T-01 | P2 | Ở 375×667, toast "Đã ghi … · Hoàn tác" che mép dưới ô ghi chú của thẻ xác nhận trong khoảng 3 giây | Khi có sheet mở, đặt toast lên đầu sheet hoặc thu nhỏ |
| T-02 | P2 | Người sống một mình (Minh) vẫn được đoán "Chi cho: Cả nhà" với tiền nhà, 4G, giặt đồ | Hộ một người thì đoán "Mình" |
| T-03 | P2 | Câu hỏi "cho 2 đứa" chỉ cho chọn 1 con, chưa có "Cả 2". Viên đoán vẫn hiện "Người khác" trong lúc hỏi | Thêm lựa chọn "Các con" (chia đều), ẩn viên đoán |
| T-04 | P2 | Thu không có hạng mục ("thằng Tú trả lại tiền pizza 120k") mở bảng chọn hạng mục | Mặc định Thu khác, hoặc gợi ý "Nhận lại tiền chia" |
| T-05 | P2 | Ngày đầu tháng thẻ chính ghi "còn 36tr · đã trừ trước 9,5tr", hơi khó hiểu | Ghi "còn 26,5tr sau khi để riêng 9,5tr sắp đến hạn" |
| T-06 | P2 | Báo cáo "Đã chi" và biểu đồ hạng mục dùng tiền mặt thật (học phí 48tr = 77%), còn hũ và "có thể tiêu" dùng số chia đều. Đã có dòng giải thích nhưng vẫn dễ hiểu lầm | Thêm nút gạt "Tính đều theo tháng" cho biểu đồ |
| T-07 | P2 | Tải lại trang giữa lúc khởi tạo thì quay về màn chào (dữ liệu các bước vẫn giữ) | Lưu bước hiện tại vào `meta` |
| T-08 | P2 | "tháng trước tiền điện 1tr" vẫn ghi ngày hôm nay | Lùi về cuối tháng trước |
| T-09 | FR | Chưa hỗ trợ ngoại tệ ("75 đô"), vay/cho mượn ("mượn thằng Long 1tr" vẫn hỏi chi/thu), trả hộ rồi được trả lại theo người | Giai đoạn sau (FR-04, FR-05) |
| T-10 | Kịch bản | `t4_hist_rep`, `t5_store_ac` (gọi `addTransaction` với số tiền 0, nay bị từ chối đúng như NT-08), `t6_settings`, `t7_edge` có vài bước dùng bộ chọn cũ. Đây không phải lỗi app, đã kiểm lại các phần đó bằng `ui2.py`/`ui3.py` | Nhóm QA cập nhật bộ chọn |

---

## 5. Persona: điểm sẵn sàng dùng tiếp

Mỗi người dùng lại một tháng rút gọn, khoảng 25 câu tiêu biểu, gồm chính các câu từng lỗi. Log: `/home/claude/qa/r2/lan2.out`, `minh.out`, `hung.out`.

| Persona | Trước (v2.0) | Sau (2.1.1) | Nhận xét mới |
|---|---|---|---|
| **Chị Lan**, 43, PM Hà Nội, 2 con | 6/10 | **8/10** | "Đi chợ, biếu mẹ, giỗ bố, rằm giờ ghi đúng hết. Mẹ không còn là người ngoài. Để dành 25 triệu thì báo cáo ghi giữ lại 59%, đúng như mình nghĩ. Học phí kỳ được chia 8 triệu/tháng, hết hoảng." Còn muốn: nhập phí apply bằng đô, chọn "cả 2 đứa" cho quà Noel. Mục tiêu du học cần 120tr/tháng (267% thu nhập), app nói thẳng và có nút Lùi hạn: "Thà biết sớm." |
| **Minh**, 24, nhân viên mới TP.HCM | 5/10 | **7,5/10** | "cf, highland, mì cay, cắt tóc, đi bar giờ ghi 1 chạm, không bị hỏi chi hay thu nữa. Mua xe máy tính đúng trước bạ Sài Gòn, lăn bánh 82,9 triệu. Trả góp ghi rồi thì app tự đánh dấu đã trả." Còn chê: "mượn thằng Long" vẫn phải chọn, "thằng Tú trả lại tiền" phải chọn hạng mục, app gọi mình là "Cả nhà" dù ở một mình. Vẫn muốn app tự đọc thông báo ngân hàng. |
| **Bác Hùng**, 62, nghỉ hưu (375×667) | 3/10 | **6,5/10** | "Con gửi tiền giờ thành tiền vào. Đi chợ không còn ghi là tiền thu. Giỗ, rằm có mục riêng. Toàn ghi tiền mặt đúng như bác dùng. Nút Tiếp tục không bị che." Còn khó: "mua chai dầu gió" không nói tiền thì phải tự gõ số. Chữ phụ vẫn hơi nhỏ, muốn có nút chữ to. Thông báo "Đã ghi" che mất dòng ghi chú một lúc. |

---

## 6. Việc cần kiểm tay trên điện thoại thật trước khi dùng hằng ngày

1. **Mic (iPhone Safari và Android Chrome):** cho phép micro, ở màn "Xong rồi" chạm mic 1 lần là nghe ngay (NT-35). Nói "đi chợ 230 nghìn", "thằng cả gửi cho 5 triệu", "chuyển 10 triệu vào quỹ du học" rồi xem thẻ xác nhận. Từ chối quyền mic thì app phải về "Chạm mic để bắt đầu nói" hoặc ô Gõ, không bị kẹt.
2. **Face ID / vân tay:** bật Khóa ứng dụng bằng sinh trắc học, khóa màn hình rồi mở lại. Thử sai 5 lần, kiểm tra nút "Xuất file trước" và "Xóa dữ liệu" ở màn khóa.
3. **Cài lên màn hình chính:** Safari dùng Chia sẻ → Thêm vào MH chính, Chrome dùng Cài ứng dụng. Kiểm tra icon đồng xu nền rừng đêm sắc nét, màn khởi động, thanh trạng thái đổi màu theo chế độ Sáng/Tối.
4. **Ngoại tuyến:** mở app một lần khi có mạng, bật chế độ máy bay, mở lại, ghi 1 khoản, xem Báo cáo. Bật mạng lại thì dữ liệu vẫn còn.
5. **Cập nhật bản:** máy đã cài 2.1.0 phải nhận 2.1.1 (SW mới), không bị kẹt code cũ. Đóng app hoàn toàn rồi mở lại 2 lần.
6. **Sao lưu/khôi phục bằng file thật:** tải file .json, khôi phục, rồi bấm Hoàn tác (thử với app Tệp của iOS).
7. **Chế độ Tối ép tay:** khi điện thoại đang ở chế độ Sáng, chọn Cài đặt → Tối, đóng rồi mở lại app (lỗi vừa sửa ở `ded8ca9`).

---

## 7. Đề xuất cho bản tiếp theo (2.2)

1. **Tiền qua lại theo người (FR-04, FR-05):** vay/cho mượn, trả hộ rồi được trả lại gắn với khoản gốc, sổ "ai nợ ai". Đây là yêu cầu số 1 của Minh.
2. **Ngoại tệ:** "75 đô", "200 USD" quy ra VND theo tỉ giá nhập tay, phục vụ chi phí du học của Lan.
3. **Chế độ đơn giản cho người lớn tuổi:** chữ to, chỉ có nút nói, danh sách hôm nay và tổng tháng. Đọc to kết quả ("Đã ghi 45 nghìn ăn phở").
4. **Hộ một người:** bỏ "Cả nhà" khỏi gợi ý. Thêm lựa chọn "Các con" cho câu nói chung về con.
5. **Biểu đồ Báo cáo:** nút gạt "tiền thật / tính đều theo tháng" (T-06).
6. **Bảo trì kịch bản QA:** cập nhật bộ chọn ở `t4`–`t7`, đưa `qa/r2/*.mjs` vào CI cùng unit test.
7. **Đọc thông báo ngân hàng/MoMo** (Android) và widget mở thẳng mic.
