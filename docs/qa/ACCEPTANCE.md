# Jingle bản 2 — Biên bản nghiệm thu và kế hoạch đợt sửa 2.1

- Ngày: 26/12/2026 · Người lập: trưởng nhóm nghiệm thu (đại diện chủ sản phẩm)
- Đầu vào: `docs/qa/QA_REPORT.md` (QA-01…29), `docs/qa/USER_FEEDBACK.md` (UX-01…20, FR-01…14), `docs/PRODUCT_V2.md`, `docs/DESIGN.md`, yêu cầu gốc của chủ sản phẩm.
- Cách xác minh: đọc code và chạy thử `parseEntry`/`planStudyAbroad` bằng `node` (now = 26/12/2026, có thành viên Uyên, Bin, Anh Tuấn và mục tiêu Du học, Mua xe). Unit test hiện có đều đạt: analysis 44, goals 18, io 13, parser 127, store 38.

---

## 1. Kết luận nghiệm thu: **CHƯA ĐẠT**

Lý do ngắn:

1. **Việc chính là ghi chi tiêu bằng giọng nói, và việc này sai ngay ở câu phổ biến nhất.** "đi chợ 230k" bị hiểu thành khoản thu (đã chạy lại, đúng như QA báo). "thằng cả gửi cho 5 triệu" bị ghi thành khoản chi. 9 trên 9 câu đời thường thử lại ("cf 35k", "highland 65k", "cắt tóc 80k"…) đều bị khóa nút Lưu để hỏi "chi hay thu?". Như vậy là trái yêu cầu "càng đơn giản càng tốt".
2. **Phần "app tự tính, tổng hợp, gợi ý" cho ra số sai và gây hoảng.** Tiền để dành bị tính là đã chi. Khoản đóng theo kỳ hoặc năm bị dồn vào một tháng. Tiền người khác trả lại khi chia tiền bị cộng vào thu nhập. Thẻ "Hôm nay có thể tiêu" lấy 100% thu nhập chia cho số ngày còn lại. Mục tiêu du học hiện "cần ~600tr/tháng" (chạy lại `planStudyAbroad` ra 607.528.227đ/tháng).
3. **Dữ liệu có thể mất:** khôi phục từ file hỏng thì xóa sạch sổ, localStorage hỏng thì bị ghi đè, lưu thất bại mà không báo, bấm "Khớp" khi ô trống thì ví về 0.
4. **Chủ sản phẩm chưa duyệt nhận diện:** màu còn "an toàn", logo bạc hà dễ lẫn với Grab và Be.

Phần làm tốt cần giữ: hiểu số tiền kiểu Việt, tách nhiều khoản trong một câu, chia tiền, Dọn sổ, chia sẻ công thức, chế độ tối, không có XSS, hiệu năng tốt.

**Điều kiện để chuyển sang "ĐẠT CÓ ĐIỀU KIỆN" (giao cho chị Li dùng sáng mai):** sửa xong 18 mục P0 dưới đây, toàn bộ unit test xanh (kể cả test mới), chạy lại kịch bản hồi quy ở mục 5 không có lỗi P0 hay P1 mới. Các mục P1 chưa xong thì được phép tồn đọng nếu không làm sai số liệu. P2 và FR để giai đoạn sau.

**Tổng số mục gộp: 50.** P0: 18 · P1: 19 · P2: 13.

---

## 2. Danh sách mục gộp (NT)

Quy ước: **Gói** là gói chịu trách nhiệm (A, B, C, D, xem mục 3). Dấu "+" nghĩa là nhiều gói cùng làm theo hợp đồng ở mục 3.5. Mỗi tiêu chí chấp nhận (TC) đều kiểm được bằng unit test, `node -e` hoặc kịch bản Playwright.

Trong các TC về parser, `M` là danh sách thành viên `[{id:'me',isSelf:true}, {id:'c1',name:'Uyên',relation:'con',aliases:['uyên']}, {id:'c2',name:'Bin',relation:'con',aliases:['bin']}, {id:'h',name:'Anh Tuấn',relation:'vo-chong',aliases:['anh tuấn','chồng']}, {id:'m1',name:'Mẹ',relation:'bo-me',aliases:['mẹ']}]`, còn `G` là danh sách mục tiêu `[{id:'g1',title:'Du học Mỹ'}, {id:'g2',title:'Mua xe'}]`.

### 2.1 P0: phải sửa trước khi giao

| ID | Gộp từ | Mô tả | Nguyên nhân gốc (đã xác minh) | Gói | Tiêu chí chấp nhận |
|---|---|---|---|---|---|
| **NT-01** | QA-01, UX-01 | "đi chợ X" bị hiểu thành khoản thu, không có hạng mục, mở sẵn bảng chọn hạng mục thu | `parser.js:572`: regex đuôi câu `^(?:duoc )?(?:…|di|…)(?: [a-z]+)? cho$` chạy trên chữ **đã bỏ dấu** nên "đi chợ" thành "di cho", trùng "dì cho". Tín hiệu thu 3 điểm thắng `['đi chợ', 2]` ở CHI_CUES. Dạng không dấu "di cho 230k" cũng sai | A | `parseEntry('đi chợ 230k').type==='chi'` và `.categoryId==='di-cho'`. Câu "di cho 230k", "đi chợ 150 nghìn", "đi chợ bảy trăm rưỡi", "đi chợ năm trăm" cho kết quả tương tự. Đối chứng: "dì cho 500k" và "mẹ cho 2 triệu" vẫn là `thu`. Cách sửa gợi ý: so regex trên chuỗi còn dấu `R` khi câu có dấu, và loại trường hợp từ cuối là "chợ" (R) hoặc toàn câu khớp từ khóa hạng mục `di-cho`. Thêm ≥ 6 case vào `tests/parser.test.mjs` |
| **NT-02** | UX-02 | Tiền người khác đưa bị ghi thành **chi** | Không có mẫu "<chủ ngữ> gửi/chuyển/ck (cho) <tiền>". `gửi` là tín hiệu chi 2 điểm. Chạy lại: "thằng cả gửi cho 5 triệu" ra chi, "con gái gửi 2 triệu" ra chi · con-cai, "anh Tuấn chuyển cho 10 triệu tiền chợ" ra chi · di-cho · forWho=h | A | Với `{members:M}`: "thằng cả gửi cho 5 triệu", "con gái gửi 2 triệu", "anh Tuấn chuyển cho 10 triệu tiền chợ" đều ra `type==='thu'`, `categoryId==='duoc-cho'` (riêng người gửi có relation `vo-chong` thì ra `khac-thu`), `forWho===null`, kèm `fromWho` = memberId nếu khớp. Đối chứng vẫn là `chi`: "gửi về cho mẹ 2tr", "chuyển cho chị Lan 500k", "gửi xe 5k", "ck tiền nhà 3tr5", "gửi tiết kiệm 5tr" (câu này thành `de-danh`, xem NT-04). Quy tắc: có chủ ngữ đứng trước động từ (gửi, chuyển, chuyển khoản, ck, cho, biếu), sau động từ chỉ còn "cho"/"về cho"/"cho mình|bố|mẹ|ông|bà|em|tớ" hoặc không còn gì, và câu không có động từ chi (mua, trả, đóng, nộp, thanh toán, tiền + danh từ hóa đơn) thì là thu |
| **NT-03** | UX-03 | Câu chi đời thường không có từ khóa thì bị hỏi "chi hay thu?" và **khóa nút Lưu** | `parser.js:1017-1023`: không có tín hiệu và không có hạng mục thì `type=null`, thêm `missing:['type']`. `capture.js:1084` `canSave()` cần `draft.type`. Từ điển hạng mục thiếu cf, highland, cắt tóc, spa, bar, đám ma, tân gia, giúp việc… | A | (1) Có số tiền, không có tín hiệu thu, không có dấu "+" thì mặc định `type==='chi'`, kèm `typeGuessed:true` và `missing` không chứa `'type'`. Với cả 9 câu "cf 35k", "highland 65k", "cắt tóc 80k", "mì cay 79k", "đi spa 800k", "đi bar 850k", "sửa ti vi 300k", "viếng đám ma 500k", "tân gia 500k": `type==='chi'` và `categoryId!==null`. (2) Bổ sung từ khóa: an-uong (cf, cafe, highland, highlands, phúc long, katinat, cộng cà phê, mì cay, pizza, gà rán, kfc, lotteria), giai-tri (bar, pub, bi-a, bida), hieu-hi (viếng, đám ma, đám tang, phúng, tân gia, thôi nôi, đầy tháng), nha-cua (giúp việc, osin, dọn nhà, giặt đồ, giặt là, sửa ti vi, sửa điều hòa, sửa máy giặt, thợ), hoa-don (4g, 5g, data, gói cước, nạp 4g), cùng hạng mục mới `lam-dep` (cắt tóc, gội đầu, làm tóc, spa, nail, làm móng). (3) Thẻ xác nhận: khi `typeGuessed` thì không hiện ô hỏi chi/thu và nút Lưu bấm được ngay. Segmented Chi/Thu/Để dành vẫn đổi được. Riêng "mượn/vay" vẫn hỏi (FR-04), nhưng chạm 1 lựa chọn là Lưu được. (4) `parseEntry('giặt đồ 60k').categoryId==='nha-cua'` |
| **NT-04** | UX-04, FR-01 | Để dành và chuyển vào quỹ bị tính là "đã chi", dẫn tới tỉ lệ tiết kiệm âm, cảnh báo "vượt thu" sai, và số liệu ở trang chủ, Nhận xét, thẻ đầu trang không khớp nhau | Mô hình chỉ có chi/thu/chuyen/dieu-chinh. "chuyển 10 triệu vào quỹ du học" ra `type:null` (chạy lại). Người dùng buộc phải chọn Chi, không có hạng mục `tiet-kiem`, nên `analysis.summarize` (analysis.js:199-201) tính là chi tiêu thật | A+B+C | Làm theo **Hợp đồng H1** (mục 3.5). Kiểm: `parseEntry('chuyển 10 triệu vào quỹ du học',{goals:G})` ra `{type:'de-danh', categoryId:'tiet-kiem', goalId:'g1'}`. "bỏ heo 2 triệu mua xe" ra `de-danh` với `goalId:'g2'`. "gửi tiết kiệm 5tr" ra `de-danh`. Với thu 45tr, chi 20tr, để dành 25tr trong tháng: `summarize().consume===20e6`, `saved===25e6`, `savingRate≈0.556`. `store.monthSummary(ym).expense` không gồm 25tr và `.saved===25e6`. Trang chủ không có thẻ "vượt". Báo cáo có dòng "Để dành 25tr" tách riêng, không có insight "chi vượt thu" |
| **NT-05** | UX-05, QA-12 | Thẻ "Hôm nay có thể tiêu" sai: ngày đầu ra 7,5tr/ngày, cuối tháng thành "Tháng này đã vượt 98,6tr" màu đỏ. Khi chưa khai thu nhập thì không dùng thu nhập đã ghi | `home.js:41-49` `budgetOf()` cộng **mọi** hũ, kể cả hũ tiết kiệm (bằng 100% thu nhập), không trừ phần để dành cho mục tiêu. `home.js:121-124` lấy `sum.expense` gồm cả để dành và khoản kỳ/năm. `home.js:206-212` khi `!limit` thì chỉ hiện link "Nhập thu nhập" | A | Làm theo **Hợp đồng H3** (`store.spendPlan`). Kiểm (unit store): thu nhập 45tr, công thức có hũ tiết kiệm 20%, chưa chi gì, ngày 26/12 (còn 6 ngày) thì `perDay === Math.round((45e6*0.8 - định kỳ chưa trả)/6)`, chứ không phải 7,5tr. Khi chưa khai thu nhập mà đã ghi "nhận lương 25 triệu" thì `spendPlan().base===25e6` và trang chủ hiện số/ngày kèm "Thu tháng này +25.000.000đ". Khi vượt: nhãn "Tháng này đã chi hơn dự kiến", số màu `--warn-ink` (không dùng nền đỏ), kèm 1 dòng lý do (hạng mục góp nhiều nhất vào phần vượt). Có ít hơn 3 khoản và không có thu nhập thì hiện "Đang tính, ghi thêm vài khoản nhé" |
| **NT-06** | UX-06, FR-02, một phần UX-13 | Khoản đóng theo kỳ, quý hoặc năm (học phí kỳ 48tr, bảo hiểm năm 24tr) bị dồn vào một tháng: hũ vượt 525%, "để dành thêm 90,5tr/tháng". Bước khởi tạo chỉ có chu kỳ hằng tháng | `onboarding.js:505` gán cứng `freq:'month'`. Ô ngày không có nhãn (`onboarding.js:484`). Phân tích và hũ cộng tiền mặt theo tháng phát sinh, không chia đều | A+B+C | Làm theo **Hợp đồng H2**. Kiểm: (1) khởi tạo chọn Học phí, chọn chip "Mỗi kỳ (6 tháng)", nhập 48tr ngày 10 thì tạo Recurring `{freq:'month', interval:6, amount:48e6}`. Chọn Bảo hiểm "Hằng năm" thì tạo `{freq:'year', month:<tháng nhập>}`. Ô ngày có nhãn "Ngày đóng". (2) `logRecurring` của khoản học phí tạo tx có `spreadMonths===6`. (3) `monthShare(tx48tr, thángĐóng)===8e6`, tháng thứ 6 cũng 8e6, tháng thứ 7 bằng 0. (4) `bucketUsage` và `store.monthSummary().byBucket` dùng số đã chia đều nên hũ Thiết yếu không vượt chỉ vì học phí kỳ. (5) `suggestCuts()` không bao giờ trả hạng mục mà mọi khoản trong kỳ đều là cố định, định kỳ, có `spreadMonths>1` hoặc là `de-danh` |
| **NT-07** | QA-04 | Tiền người khác trả lại khi chia tiền (`settlesTxId`) bị cộng vào thu nhập | Không nơi nào lọc: `analysis.js:177-178` (incomeOf), `:198-200` (summarize), `store.js:1056-1061` (monthSummary), `history.js` tổng "Đã thu", `home.js` "Thu tháng này" | A+C | Dùng `isRealIncome(t)` của **H1**. Kiểm: ghi chia 300k (phần mình 100k), rồi `settleSplit` 100k thì `monthSummary().income` không đổi, `summarize().income` không đổi, `savingRate` không đổi, tổng "Đã thu" ở Lịch sử không đổi. Khoản thu lại vẫn hiện trong Lịch sử với nhãn "Nhận lại tiền chia" và vẫn cộng vào số dư ví |
| **NT-08** | QA-02, QA-13, QA-15 | Khôi phục từ file hỏng xóa sạch sổ. Dữ liệu sai kiểu làm Báo cáo lỗi `startsWith`. `addTransaction` nhận số tiền 0, '45k' hoặc số âm | `store.js:1105-1112` `importJSON` chỉ kiểm `Array.isArray(s.transactions)`. `ensureShape` (store.js:157) không lọc giao dịch hỏng. `normalizeTx` (store.js:607-608) đổi số tiền âm thành dương và '45k' thành 0. `settings.js:306-312` thay dữ liệu ngay, không xác nhận | A+B | Làm theo **H4**. Kiểm: `importJSON('{"version":2,"transactions":[{"id":1},null,"x"],"accounts":5}')` ném `ImportError` và state không đổi (127 khoản vẫn còn). Nạp state có `date:null`, phần tử `null`, `accounts:"abc"` thì `ensureShape` bỏ giao dịch hỏng, `accounts` về mặc định, Báo cáo và Lịch sử không có `pageerror`. `addTransaction({type:'chi',amount:0})` ném lỗi, `'45k'` và `-50000` cũng vậy (trừ `dieu-chinh`). Trước khi thay dữ liệu, có bản `jingle:v2:before-restore`, và `store.undoRestore()` đưa về đúng 127 khoản. Cài đặt hiện sheet xem trước ("File có N khoản, M ví… Thay toàn bộ dữ liệu hiện tại?") và toast có nút "Hoàn tác" |
| **NT-09** | QA-03 | localStorage `jingle:v2` hỏng thì bị ghi đè ở lần lưu đầu, mất khả năng cứu | `store.js:197-199` nuốt lỗi rồi trả dữ liệu mặc định | A+D | Khi `JSON.parse` lỗi: chép chuỗi gốc sang `jingle:v2:corrupt-<timestamp>` trước, đặt `state.meta.recoveredFrom` bằng tên khóa đó, rồi phát sự kiện `jingle:data-recovered` (H4). Kiểm bằng store test có localStorage giả: sau `_reload()` với chuỗi cắt cụt, khóa `corrupt-*` chứa đúng chuỗi gốc. Gói D hiện thông báo 1 lần: "Dữ liệu cũ bị lỗi, đã cất bản gốc để cứu. Liên hệ hỗ trợ hoặc khôi phục từ file sao lưu" |
| **NT-10** | QA-06 | Bộ nhớ đầy thì lưu thất bại, chỉ ghi `console.warn`, người dùng vẫn thấy "Đã ghi" | `store.js:205` | A+D | `persist()` trả `false` khi lỗi, ghi `store.lastSaveError()` = `{reason:'quota'|'unknown', at}`, phát `jingle:save-error` (H4). Kiểm: giả `setItem` ném `QuotaExceededError`, thêm 1 khoản thì capture **không** hiện "Đã ghi" mà hiện toast lỗi (D) có nút "Sao lưu ngay" (mở `#/settings?backup=1`). Trang chủ hiện dải cảnh báo dung lượng khi `storageInfo().pct ≥ 60` |
| **NT-11** | QA-05 | "Khớp số dư" khi ô trống đưa ví về 0, không hỏi lại, không có Hoàn tác | `accounts.js` matchSheet đọc ô trống thành 0 rồi gọi `adjustBalance` | B | Ô số dư điền sẵn số dư hiện tại. Ô trống thì nút Khớp bị khóa. Khi chênh lệch > 20% hoặc > 5tr thì hỏi xác nhận. Toast có "Hoàn tác" (xóa giao dịch điều chỉnh vừa tạo). Kiểm lại kịch bản `match_empty`: ví Techcombank không đổi |
| **NT-12** | QA-07 | Link chia sẻ công thức bị cắt (`#/f=%E0%A4%A`) làm **trắng màn hình** | `app.js:76` gọi `decodeURIComponent` không có try | D | Bọc try/catch. Lỗi thì route sang màn "Link công thức bị hỏng" (đã có sẵn). Chạy `t11_badlink.py`: không có `pageerror`, thấy chữ "bị hỏng" |
| **NT-13** | UX-09 (phần nhãn) | Mẹ hoặc họ hàng bị gọi là "**Người ngoài**" | Nhãn gán cứng ở `store.js:1025`, `capture.js:541,769`, `home.js:283`, `history.js:74,252,378`, `analysis.js:259`, `io.js:61` | A+C | Không còn chuỗi "Người ngoài" trong `js/` (`grep -rn "Người ngoài" js/` trả rỗng). Nhãn mới là "**Người khác**". Chi cho thành viên có relation `bo-me`/`ong-ba` thì `inferDefaults` cho `necessity:'thiet-yeu'` |
| **NT-14** | UX-10 | Ô tiền ở màn khởi tạo không hiểu "45tr", "12tr" (ra 45 đ, 12 đ) | Các ô `data-income`, `data-famt`, `ob-bal`, `data-bamt` lọc `replace(/\D/g,'')` (`onboarding.js:491, 544`; `pf-kit.js:357`) | B | Mọi ô tiền ở khởi tạo và Hồ sơ dùng chung `parseAmount` của parser khi chuỗi có chữ (tr, triệu, k, nghìn, củ, tỷ). Bên dưới ô có xem trước "= 45.000.000đ". Kiểm: gõ "45tr" rồi bấm Tiếp thì `store.monthlyIncome()===45e6`. Gõ "3tr5" ở khoản cố định thì `amount===3.5e6` |
| **NT-15** | UX-08 (phần du học và chuỗi lỗi) | Du học "Cần 564tr/tháng" (gom đủ 4 năm trước lúc đi). Màn Mục tiêu ghi "Chậm  tháng" (thiếu số), có thể ra "Chậm Infinity tháng". Báo cáo ghi "Cần 0đ/tháng", "xong 6/2047" | `goals.js:255-266` `planStudyAbroad` lấy tổng 4 năm cộng dự phòng làm đích tại ngày đi. `goal-list.js:53` `p.delayMonths || ''`, trong khi `analysis.js:563-567` để `delayMonths=null` khi chưa góp và `Infinity` khi không bao giờ đạt | B+C | (1) `planStudyAbroad({annualCost:1.5e9, studyYears:4, yearsUntilStart:1, currentSavings:300e6})` trả `phases` có 4 phần tử, `targetCorpus` = năm 1 cộng dự phòng, `monthlySaving` < 150tr (không còn khoảng 600tr), thêm `laterYearsMonthly` (mỗi tháng cần trong lúc học cho năm 2 trở đi). Màn kết quả hiện cả hai số và nói rõ "năm 2 trở đi đóng dần". (2) Khi `monthlySaving > 50%` thu nhập thì cảnh báo hiện ngay (không giấu trong phần thu gọn), kèm 2 nút "Lùi hạn 1 năm" và "Giảm mục tiêu". (3) `goal-list` không bao giờ in "Chậm  tháng" hay "Infinity". `delayMonths==null` thì hiện "Chưa có khoản góp", `Infinity` thì hiện "Nhịp hiện tại không kịp". (4) Cùng một mục tiêu, số "Cần …/tháng" ở Mục tiêu, Báo cáo và `analysis.goalProgress().needMonthly` bằng nhau (goal-list dùng `goalProgress` của analysis, chỉ import, không sửa file C). (5) `whatIf` không tạo insight khi `avgMonthly===0` và `needMonthly` rỗng. Mốc "xong sớm" tính so với `targetDate` |
| **NT-16** | Chủ sản phẩm, FR-14, QA mục 6, UX (Lan) | Màu còn chìm và "an toàn", logo bạc hà dễ lẫn với Grab và Be. Chủ sản phẩm muốn nổi bật, trẻ trung, hiện đại, logo gây chú ý | Toàn bộ nền thương hiệu sáng (mint `#00D4A1` trên trắng ngà). Icon nền mint giống họ màu Grab | D | Làm theo **mục 3.6**. Kiểm: `t9_contrast.py` không có cặp chữ nào < 4,5:1 (chữ lớn từ 18px trở lên < 3:1). Ảnh icon 60px đặt cạnh ô màu Grab `#00B14F` và Be `#FFD400`: độ chói nền icon < 0,06 (Grab 0,32, Be 0,68), phân biệt được cả ở ảnh xám. `DESIGN.md` mục 2 và 3 cập nhật bảng màu và bảng tương phản mới |
| **NT-17** | QA-27 | SW cache cả file test `tests/fixtures/state-v2.json`. Không đổi VERSION thì máy chị Li giữ code cũ | `sw.js:3` (VERSION), `sw.js:56` | D (+B) | `VERSION='jingle-v2.1.0'`. SHELL bỏ `tests/…` và thêm `data/demo.json` (bản sao fixture, tên người dùng đổi "Li" thành "Bạn"). `onboarding.js` (B) đổi đường dẫn dữ liệu mẫu sang `data/demo.json`. **Giữ nguyên** `tests/fixtures/state-v2.json` vì kịch bản QA đang dùng |
| **NT-18** | UX-15 | "Tổng kết tuần trước" mở tuần hiện tại (trống). Link tổng kết tháng trước cũng mở tháng hiện tại | `home.js:73,79` link `#/reports?period=week|month`. `reports.js:27` luôn đặt `offset=0`, không đọc tham số `offset` | A+C | Home link `#/reports?period=week&offset=-1` và `#/reports?period=month&offset=-1`. `reports.js` đọc `P.offset` (số nguyên ≤ 0). Kiểm: mở link thì nhãn kỳ là tuần trước hoặc tháng trước và có dữ liệu |

### 2.2 P1: nên sửa trong đợt này

| ID | Gộp từ | Mô tả | Nguyên nhân gốc | Gói | Tiêu chí chấp nhận |
|---|---|---|---|---|---|
| **NT-19** | QA-08 | Sheet chồng sheet: backdrop của sheet thứ 2 nằm dưới sheet thứ 1 | `base.css:199,202` cố định z-index 50/51 | D | `ui.sheet` đặt z-index tăng dần theo thứ tự mở (backdrop = 50 + 2n, sheet = 51 + 2n). Chạm vào vùng thẻ bên dưới khi bảng chọn đang mở thì chỉ đóng bảng chọn |
| **NT-20** | QA-11 | Toast xếp chồng, che nút X của thẻ xác nhận | `ui.js:10` không giới hạn số toast | D | Tối đa 1 toast: toast mới thay toast cũ. Toast đặt ở cạnh dưới, phía trên tab bar (bottom = tab bar + 12px). Khi có sheet mở thì nằm trên chân sheet. "Lưu & ghi tiếp" 3 lần chỉ có 1 toast |
| **NT-21** | UX-18 (Esc/back), QA-18, QA-19 | Sheet không đóng được bằng Esc hay nút quay lại Android. Nhiều vùng chạm < 44px. ink-3 trên segmented chỉ 4,47:1 | `ui.js`, `base.css`, `tokens.css` | D | Esc và `popstate` đóng sheet trên cùng. Mọi chip, segmented, switch, icon-btn có vùng chạm ≥ 44×44 (nới bằng `::after`). `--ink-3` thành `#5A6560` (5,35:1 trên `#F1F1EC`). `t9_contrast.py` đạt |
| **NT-22** | QA-23 | Nút "Xóa dữ liệu" ở màn khóa gán cứng `#fff`, xóa mà không nhắc sao lưu | `lock.js` | D | Dùng token `--surface`. Trước khi xóa hiện "Dữ liệu sẽ mất, không khôi phục được" và nút phụ "Xuất file trước" |
| **NT-23** | QA-09 | Thanh "Đã chọn…" che 1–2 dòng cuối Lịch sử | `history.js` / `reports.css` | C | Khi bật chọn nhiều, danh sách có padding đáy bằng chiều cao thanh công cụ cộng 16px. Chọn được dòng cuối ở cả 3 khổ màn |
| **NT-24** | QA-10 | Sửa hàng loạt: khoản thu bị gán hạng mục chi | `history.js` hiện mọi hạng mục. `store.updateTransactions` (store.js:679) không kiểm | C+A | History chỉ hiện hạng mục cùng loại. Chọn lẫn thu và chi thì ẩn nút Hạng mục. `store.updateTransactions(ids,{categoryId})` bỏ qua tx khác loại và trả số khoản đã sửa (unit test) |
| **NT-25** | UX-11, QA-16, một phần UX-01 | Học sai và học dính: "quỹ hưu trí" thành chi cho Uyên, cà phê tự gắn Highlands. App không học khi người dùng sửa chi/thu | `store.js:361` `noteKey` giữ động từ chung ("chuyen vao quy") nên khóa trùng nhau. Viên "như lần trước" hiện ngay từ count=1 cho cả `place`. `LEARNABLE` (store.js:34) không có `type` | A | (1) Sau khi lưu "chuyển 10 triệu vào quỹ du học" với forWho=c1, `suggestFor({note:'Chuyển 15tr vào quỹ hưu trí', type:'de-danh'}).patch.forWho===undefined`. Không học `forWho` cho `de-danh`. Khóa luật của `de-danh` là `'g:'+goalId`. (2) Sau "cà phê Highlands 55k", `suggestFor({note:'Cà phê'}).patch.place===undefined` (chỉ gợi ý place khi count ≥ 2 và confidence ≥ 0,7). (3) Thêm `store.learnedType(note)`: sau 2 lần người dùng đổi "thằng cả gửi cho…" từ chi sang thu, câu "thằng cả gửi cho 3 triệu" được capture đặt sẵn `thu` (chỉ ghi đè khi parser không có dấu ± và tín hiệu yếu, tức strength < 3) |
| **NT-26** | UX-13 | Đã ghi trả góp mà vẫn báo "quá hạn". Đã đóng bảo hiểm năm mà vẫn nhắc bảo hiểm tháng | `store.js:795-807` `matchRecurring` chỉ xét ±7 ngày quanh hạn và lệch ≤ 10%. Minh ghi ngày 4, hạn ngày 25 | A | Khớp khi cùng hạng mục, số tiền lệch ≤ 20%, ngày nằm trong chu kỳ hiện tại (từ sau hạn trước tới hạn này, cộng thêm 7 ngày). Có khớp thì capture hỏi 1 chạm: "Đánh dấu đã trả [Trả góp] tháng 12?". Kiểm: Recurring trả góp ngày 25, 1,29tr. Ghi "trả góp điện thoại 1tr29" ngày 4/12, xác nhận, thì `upcoming({now:31/12})` không còn khoản quá hạn |
| **NT-27** | UX-14 | "cafe highland 55k với grab về 85k" mất khoản 55k | `parser.js:1065` chỉ tách theo "với cả", chưa tách theo "với" | A | `parseEntries('cafe highland 55k với grab về 85k')` trả 2 khoản (55000 an-uong, 85000 di-lai). Đối chứng: "ăn lẩu chia đôi với Lan 600k" vẫn là 1 khoản có split |
| **NT-28** | UX-09 (phần văn hóa), FR-07 (phần hạng mục) | Giỗ, rằm, đồ lễ bị xếp "Mua sắm · Mong muốn". "Quà noel cho 2 đứa" gắn cho "Mình". Biếu bố mẹ tính vào hũ Cho đi | Thiếu hạng mục, thiếu alias nhóm con | A+B | Theo **H5**: thêm hạng mục `tho-cung` (Thờ cúng, lễ, giỗ 🕯️, thiết yếu) và `phung-duong` (Phụng dưỡng bố mẹ 👵, thiết yếu), cùng `lam-dep` (NT-03). Kiểm: "giỗ bố mua đồ lễ 1tr" và "rằm mua hoa quả lễ 200k" ra `tho-cung`. "biếu mẹ 2 triệu" và "gửi về cho mẹ 2tr" ra `phung-duong` (test cũ "biếu mẹ … → hieu-hi" ở `parser.test.mjs` được đổi có chủ đích). "biếu sếp 500k" và "mừng cưới 1tr" vẫn ra `hieu-hi`. "quà noel cho 2 đứa", "cho các con" ra `forWho:'child?'` khi có ≥ 2 con. Bước Hộ gia đình (B) ghi "kể cả không sống cùng" ở chip Bố mẹ |
| **NT-29** | UX-07 | Hũ tự đặt: 2 quỹ tiết kiệm không chia được. Đổi tên hũ thì giữ icon và hạng mục cũ ("Quỹ nghỉ hưu" chứa "Học tập") | Hũ chỉ gom theo `categoryIds` | B+A+C | Theo **H1.5**: hũ có thêm `goalIds: string[]`. Giao dịch `de-danh` có `goalId` thì vào hũ chứa goalId đó, nếu không thì vào hũ chứa `tiet-kiem`. Trình sửa (B): đổi tên hũ thì hỏi "Đổi luôn icon và hạng mục?". Hũ có goalIds hoặc `tiet-kiem` mà chứa hạng mục chi tiêu thì cảnh báo. Placeholder đổi thành "VD: Công thức nhà mình". Kiểm: Lan có 2 hũ Quỹ du học (g1) và Quỹ nghỉ hưu (g3). "mua sách cho Bin" không trừ vào quỹ nghỉ hưu. Để dành 15tr với goalId g3 thì chỉ hũ nghỉ hưu tăng |
| **NT-30** | UX-08 (phần còn lại), UX-19 (gợi ý số) | Mua xe mặc định ô tô với trước bạ 12% Hà Nội. Nút chọn sẵn quỹ dự phòng cao hơn lương hưu | `goals.js:314-318, 375-379, 366-371` | B | Câu hỏi đầu "Xe máy hay ô tô?". Xe máy: chip 30/50/75/100tr, trước bạ 5% ở Hà Nội và TP.HCM (`profile.area`), 2% nơi khác, biển số 2–4tr. Ô tô: trước bạ 12% Hà Nội, 10% nơi khác. Chip quỹ dự phòng = {3, 6, 9, 12} × chi tiêu ước tính (70% thu nhập), làm tròn triệu. Kiểm: `planCar({vehicle:'xe-may', price:75e6, area:'tp-hcm'})` cho phí lăn bánh < 10tr |
| **NT-31** | UX-12, QA-22 | "Chi khác" chiếm 30% làm báo cáo vô nghĩa. Dọn sổ chỉ hỏi mức cần thiết. "Còn lại 13,6tr" mâu thuẫn "giữ lại 67%". Sheet kỳ lặp 3/6/12T. Quỹ dự phòng hiện 2 số khác nhau | `reports.js:143`, `history.js` (Dọn sổ), `analysis.js:1116-1121` | C | Khi Chi khác cộng chưa có hạng mục > 15% chi tiêu thì Báo cáo hiện thẻ "Gắn lại N khoản để báo cáo chính xác hơn", mở Dọn sổ ở chế độ hạng mục (4 hạng mục gợi ý theo `categoryCandidates`, lướt để chọn). Câu tóm tắt ghi "giữ lại X% (kể cả Y đã để dành)". Sheet "Chọn kỳ khác" chỉ hiện kỳ chưa có trên thanh. Quỹ dự phòng chỉ còn 1 cách tính (theo tài khoản `emergency` cộng tài sản `emergency`) |
| **NT-32** | FR-06 (phần lọc), UX-06 (gợi ý cắt), insight | Gợi ý cắt "Nhu cầu" (tiền nhà). "−26% so với tháng trước" khi tháng chưa hết | `analysis.js` suggestCuts / insights | C | `suggestCuts` chỉ xét chi linh hoạt: loại hạng mục cố định, khoản có `recurringId`, khoản có `spreadMonths>1`, `de-danh`, và hũ (không bao giờ đề xuất "cắt Nhu cầu"). So sánh với tháng trước khi kỳ chưa hết thì so cùng số ngày và ghi "tới ngày 26". Insight "để dành thêm X/tháng" không vượt (thu − chi thiết yếu đã chia đều) |
| **NT-33** | QA-28, UX-18 (nút che) | Thẻ xác nhận ở 360/375 phải cuộn, chân thẻ che ghi chú. Nút "Tiếp tục" ở bước Thói quen bị che nửa trên 375×667 | `capture.js` CSS (nằm trong `home.css`). `settings.css` `.ob-foot` | A+B | Ở chiều cao ≤ 700px: khoảng cách trong thẻ giảm một bậc, khối câu hỏi tùy chọn thu gọn, ô ghi chú không bị chân thẻ che. `.ob-foot` có `padding-bottom: max(16px, env(safe-area-inset-bottom))`, nội dung bước có padding đáy bằng chiều cao chân. Kiểm ảnh `cap375_card_00`, `hung_07_habits` |
| **NT-34** | UX-16 (một phần), UX-20 (một phần) | Câu ví dụ cố định "Mua váy cho bé Na 450k". Dữ liệu mẫu chào "Li", nút thoát nằm tận cuối Cài đặt | `home.js:153`, fixture `name:"Li"` | A (+D dữ liệu mẫu) | Câu ví dụ theo hồ sơ: có con thì "Mua sữa cho <tên con đầu> 300k", tuổi ≥ 55 thì "Đi chợ 200 nghìn", còn lại "Cà phê 35k". Khi `store.isDemo()` thì Trang chủ có dải "Đang xem dữ liệu mẫu · Thoát" ở trên cùng. `data/demo.json` (D) dùng tên "Bạn" |
| **NT-35** | UX-17 | Chạm mic ở màn "Xong rồi" mở thêm một màn mic, phải chạm 2 lần | `onboarding.js` (nút xong) mở capture ở chế độ chờ | B | Nút mic ở màn Xong mở capture với `{mode:'voice', autoStart:true}` (capture đã hỗ trợ `go('voice')`). 1 chạm là bắt đầu nghe. Trình duyệt không hỗ trợ giọng nói thì mở ô Gõ |
| **NT-36** | UX-18 (ví mặc định), QA-29 | Bác Hùng tiêu tiền mặt mà toàn ghi "Tài khoản ngân hàng". Ví ghi "Có thể tiêu" trùng chữ với Trang chủ | `onboarding.js` (bước Ví), `accounts.js` | B | Ví mặc định = ví đầu tiên người dùng chọn. Không chọn ví nào thì là Tiền mặt. Màn Ví đổi nhãn thành "Tiền đang có (ví tiêu được)". Danh sách ví đã chọn hiện mỗi ví một ô số dư, bỏ câu "Chạm lần nữa để nhập số dư" |
| **NT-37** | UX-19 (nhãn), FR-03 (một dòng) | Ô ngày ở khoản cố định không có nhãn. Không biết chỗ nhập thu nhập vợ/chồng | `onboarding.js:484` | B | Có nhãn "Ngày đóng" (đã gộp vào NT-06). Dưới ô thu nhập có dòng "Có thêm thu nhập của vợ/chồng, lương hưu…? Thêm sau trong Hồ sơ" (link `#/profile?section=incomes`). Hồ sơ đã hỗ trợ nhiều nguồn thu |

### 2.3 P2: để sau (không làm đợt này)

| ID | Gộp từ | Mô tả ngắn | Gói dự kiến |
|---|---|---|---|
| NT-38 | QA-14 | Xóa khoản chia gốc để lại khoản "nhận lại" mồ côi; Hoàn tác tạo id mới | A |
| NT-39 | QA-17 | Tìm kiếm có chữ số khớp mọi số tiền chứa chữ số đó | C |
| NT-40 | QA-20 | Tải lại trang giữa khởi tạo thì quay về màn Chào | B |
| NT-41 | QA-21 | Thiếu chip "Khác" ở bước khoản cố định | B |
| NT-42 | QA-24 | Thẻ tín dụng đến hạn ngày 30/31 hiện thành 28 | B |
| NT-43 | QA-25, UX-20 | Ngày không hợp lệ (30/2) lặng lẽ thành hôm nay, ngày tương lai, "0k" thành 1.000đ, "4g" hiểu là 4 giờ | A |
| NT-44 | QA-26 | "Đã trả" ở màn Khoản định kỳ không có Hoàn tác | B |
| NT-45 | UX-16 (bố cục) | Bỏ thẻ mic to, gộp Gõ/Ảnh/Dán vào sheet mic | A+D |
| NT-46 | UX-18, FR-05 | Cài đặt cỡ chữ Vừa/Lớn/Rất lớn, chế độ đơn giản cho người lớn tuổi, đọc to kết quả | B+D |
| NT-47 | UX-19 | Chọn nhiều mục tiêu ở khởi tạo, câu hỏi thói quen theo độ tuổi, gợi ý hạn mức theo số người | B |
| NT-48 | UX-20 | Ngoại tệ "75 đô" (FR-10), link chia sẻ ngắn | A+B |
| NT-49 | UX-11 | Màn "Quên quy tắc đã học" trong Cài đặt | B |
| NT-50 | QA mục 6 | Lịch sử có 3 hàng bộ lọc chiếm 1/4 màn | C |

---

## 3. Chia việc đợt sửa 2.1 (4 gói chạy song song)

### 3.0 Nguyên tắc chung

- Mỗi gói **chỉ sửa file của mình**. Cần thứ ở gói khác thì code theo hợp đồng 3.5 và giả định gói kia làm đúng. Có thể import để đọc, nhưng không sửa file của gói khác.
- File không có tên trong danh sách gói nào (`js/format.js`, `js/voice.js`, `js/ocr.js`) thì **không sửa** trong đợt này.
- Không đổi kết quả của các test hiện có, trừ 2 test đổi có chủ đích, ghi rõ trong commit hoặc báo cáo: `parser.test.mjs:42` "gửi tiết kiệm 5tr" chuyển từ `chi` sang `de-danh`, và `parser.test.mjs:129` "biếu mẹ 2 triệu" chuyển từ `hieu-hi` sang `phung-duong`.
- Mọi chữ hiện ra giao diện viết bằng tiếng Việt có dấu, không có `undefined`, `NaN` hay `Infinity`.
- Gói A làm **H1.1 (helper trong presets.js) đầu tiên**, trong khoảng 15 phút đầu, vì C và B import các helper này.
- Kết thúc mỗi gói: chạy toàn bộ `tests/*.test.mjs` và viết 5–10 dòng báo cáo (đã làm gì, NT nào xong, còn gì).

### 3.1 Gói A: dữ liệu, hiểu câu, ghi nhanh, trang chủ (khoảng 2 giờ)

File: `js/store.js`, `js/parser.js`, `js/data/presets.js`, `js/views/capture.js`, `js/views/home.js`, `css/home.css`, `tests/parser.test.mjs`, `tests/store.test.mjs`.

Thứ tự làm:
1. **H1.1**: helper thuần trong `presets.js`, cùng 3 hạng mục mới (H5) và từ khóa mới (NT-03, NT-28).
2. **Parser**: NT-01, NT-02, NT-03 (mặc định chi), NT-04 (nhận diện `de-danh`), NT-27 (tách theo "với"), NT-28, và `spreadHint` (H2). Thêm ≥ 40 case test mới, gồm mọi câu trong cột TC và toàn bộ phụ lục "những gì app hiểu đúng" của USER_FEEDBACK.
3. **Store**: H1 (type `de-danh`, chuyển đổi dữ liệu cũ, số dư, goalSaved, monthSummary), H2 (`spreadMonths`), H3 (`spendPlan`), H4 (import an toàn, corrupt, persist), NT-07, NT-24 (từ chối hạng mục khác loại), NT-25, NT-26, NT-13 (nhãn).
4. **Capture**: segmented Chi | Thu | Để dành, không khóa Lưu (NT-03), chip "Đóng cho: 1 · 3 · 6 · 12 tháng" (H2), hỏi "Đánh dấu đã trả?" (NT-26), áp `learnedType` (NT-25), kiểm `lastSaveError` trước khi báo "Đã ghi" (NT-10), CSS màn thấp (NT-33).
5. **Home**: thẻ chính dùng `spendPlan` (NT-05), lọc thu nhập (NT-07), link kỳ trước (NT-18), cảnh báo dung lượng ≥ 60% (NT-10), câu ví dụ theo hồ sơ và dải dữ liệu mẫu (NT-34). Áp kiểu hero mới theo token của D (mục 3.6): chỉ đổi class/CSS trong `home.css`, dùng token, không viết màu cứng.

### 3.2 Gói B: khởi tạo, hồ sơ, mục tiêu, công thức, ví (khoảng 2 giờ)

File: `js/views/onboarding.js`, `settings.js`, `formulas.js`, `profile.js`, `members.js`, `accounts.js`, `recurring.js`, `goal-list.js`, `budgets.js`, `pf-kit.js`, `js/goals.js`, `css/settings.css`, `tests/goals.test.mjs`.

1. NT-14: ô tiền hiểu "45tr" (thêm `parseMoneyInput` trong `pf-kit.js`, gọi `parseAmount` của parser; sửa `fmtMoneyInput`/`bindMoneyInput` ở `formulas.js` cho thống nhất).
2. NT-06 (phần B): chip chu kỳ cho từng khoản cố định ở khởi tạo (Hằng tháng · Mỗi kỳ 6 tháng · Hằng quý · Hằng năm), ô "Tháng đóng" khi chọn năm/kỳ/quý, nhãn "Ngày đóng". `recurring.js` thêm chip "Mỗi kỳ (6 tháng)" ánh xạ sang `{freq:'month', interval:6}`. `freqLabel` (pf-kit) hiện "Mỗi kỳ (6 tháng)", và với interval khác 1 thì hiện "Mỗi N tháng".
3. NT-08 (phần B): `settings.js importData` gọi `store.importJSON(text, {dryRun:true})`, hiện sheet xem trước, xác nhận mới import thật, toast "Hoàn tác" gọi `store.undoRestore()`. Bắt `ImportError` và hiện `err.message` (tiếng Việt).
4. NT-11: `accounts.js` khớp số dư an toàn. NT-36: nhãn ví.
5. NT-15 (phần B): `planStudyAbroad` theo giai đoạn (H6). Cảnh báo > 50% thu nhập ở kết quả khởi tạo và ở `goal-list`. Chuỗi "Chậm…". `goal-list` lấy số cần/tháng từ `analysis.goalProgress`.
6. NT-30: mua xe máy/ô tô theo tỉnh, chip quỹ dự phòng theo thu nhập. Thêm test vào `tests/goals.test.mjs` (≥ 6 case: du học theo giai đoạn, xe máy HCM, ô tô HN, chip quỹ dự phòng).
7. NT-29 (phần B): trình sửa công thức với `goalIds`, hỏi khi đổi tên, cảnh báo, placeholder.
8. NT-17 (phần B): dữ liệu mẫu đọc `data/demo.json`. NT-28 (phần B): chip "Bố mẹ (kể cả không sống cùng)". NT-35: mic 1 chạm. NT-36: ví mặc định. NT-37: dòng thu nhập khác. NT-33 (phần B): `.ob-foot`.

### 3.3 Gói C: phân tích, báo cáo, lịch sử, xuất nhập (khoảng 1,5–2 giờ)

File: `js/analysis.js`, `js/charts.js`, `js/views/reports.js`, `js/views/history.js`, `js/views/data.js`, `js/io.js`, `css/reports.css`, `tests/analysis.test.mjs`, `tests/io.test.mjs`.

1. H1 (phần C): `summarize`, `incomeOf`, `goalSavedOf`, `goalProgress` dùng `isSaving`/`isRealIncome`/`isConsume` từ `presets.js`. `de-danh` không bao giờ vào `expense`/`consume`. Báo cáo có KPI "Để dành". Lịch sử có chip lọc "Để dành", số tiền hiện màu `--accent-ink` với tiền tố "→".
2. H2 (phần C): `bucketUsage`, "chi linh hoạt", `avgPerDay`, benchmark, insights và `suggestCuts` dùng `monthShare`. Hero "Đã chi" vẫn là tiền mặt thật, kèm dòng phụ "Gồm 48tr học phí kỳ, tính đều 8tr/tháng" khi có.
3. NT-07 (phần C), NT-13 (phần C, `analysis.js:259` và `io.js:61`), NT-15 (phần C: whatIf), NT-18 (đọc `offset`), NT-23, NT-24 (phần C), NT-31, NT-32.
4. `io.js`: CSV xuất có loại "Để dành" và cột "Chia đều (tháng)". Nhập CSV không tạo `de-danh` (giữ chi/thu).
5. Test: thêm ≥ 10 case vào `analysis.test.mjs` (để dành, settlesTxId, chia đều 6 và 12 tháng, suggestCuts loại khoản cố định, offset kỳ trước, goalProgress khi delayMonths null hoặc Infinity) và 2 case vào `io.test.mjs` (xuất `de-danh`).

### 3.4 Gói D: trưởng nhóm và thiết kế (khoảng 1,5–2 giờ)

File: `js/app.js`, `js/ui.js`, `js/lock.js`, `css/base.css`, `css/tokens.css`, `sw.js`, `index.html`, `manifest.webmanifest`, `icons/*`, `docs/DESIGN.md`, cùng file mới `data/demo.json`.

1. **NT-16**: nhận diện mới theo mục 3.6 (token, icon SVG, xuất lại PNG 192/512/maskable/apple-touch bằng Chrome headless `/usr/bin/google-chrome --headless --screenshot`, cập nhật DESIGN.md).
2. NT-12 (parseHash), NT-19 (z-index sheet), NT-20 (toast), NT-21 (Esc/back, vùng chạm, ink-3), NT-22 (màn khóa).
3. NT-09 và NT-10 (phần D): `app.js` nghe `jingle:save-error` và `jingle:data-recovered`, hiện toast hoặc sheet tương ứng (H4).
4. NT-17: `sw.js` VERSION `jingle-v2.1.0`, SHELL bỏ fixture, thêm `data/demo.json` và icon mới. `index.html` thêm `<meta name="theme-color">` cho chế độ sáng và tối.
5. Cuối đợt: tích hợp. Chạy đủ mục 5 và cập nhật QA_REPORT phần "vòng 3".

### 3.5 Hợp đồng chung (bắt buộc khớp tên)

#### H1. Loại giao dịch "Để dành" (`de-danh`): NT-04, NT-07, NT-29

**H1.0 Mô hình.** `Transaction.type` thêm giá trị `'de-danh'`.
- `categoryId` luôn là `'tiet-kiem'`. `amount > 0`. `accountId` là ví nguồn. `toAccountId?` là ví nhận (sổ tiết kiệm, ví đầu tư), có thể không có. `goalId?` là mục tiêu, có thể null.
- Số dư (`store.balance`): ví `accountId` trừ `amount`, ví `toAccountId` (nếu có) cộng `amount`.
- **Không** tính vào chi, chi tiêu thật hay thu. **Có** tính vào `saved`, `goalSaved` (khi có goalId) và hũ (H1.5).
- `store.transactions()` mặc định **có trả** `de-danh` (không thêm vào `NON_FLOW`). Filter `{type:'chi'}` thì không trả.
- Chuyển đổi dữ liệu cũ (A, trong `normalizeTx`, idempotent): `type==='chi' && categoryId==='tiet-kiem'` thì chuyển thành `type:'de-danh'`. Phân tích vẫn coi cả hai dạng là để dành (an toàn khi phân tích nhận dữ liệu thô như fixture test).
- `addTransaction` nhận chi với hạng mục `tiet-kiem` thì cũng chuyển thành `de-danh`.

**H1.1 Helper thuần ở `js/data/presets.js`** (Gói A viết đúng như dưới, C và B import):

```js
export const TX_TYPES = ['chi', 'thu', 'de-danh', 'chuyen', 'dieu-chinh'];
export const TX_TYPE_LABEL = { chi: 'Khoản chi', thu: 'Khoản thu', 'de-danh': 'Để dành', chuyen: 'Chuyển ví', 'dieu-chinh': 'Điều chỉnh' };
/** Để dành: loại mới, hoặc dữ liệu cũ chi + tiet-kiem. */
export const isSaving = (t) => !!t && (t.type === 'de-danh' || (t.type === 'chi' && t.categoryId === 'tiet-kiem'));
/** Thu nhập thật: bỏ tiền người khác trả lại khi chia tiền. */
export const isRealIncome = (t) => !!t && t.type === 'thu' && !t.settlesTxId;
/** Chi tiêu thật (tiêu xài). */
export const isConsume = (t) => !!t && t.type === 'chi' && t.categoryId !== 'tiet-kiem';
/** Số tháng chia đều của một giao dịch (H2). recurrings: mảng Recurring để tra theo recurringId. */
export function spreadMonthsOf(t, recurrings = []) {
  const n = Number(t?.spreadMonths);
  if (Number.isInteger(n) && n >= 2 && n <= 24) return n;
  const r = t?.recurringId ? recurrings.find((x) => x.id === t.recurringId) : null;
  if (!r) return 1;
  const iv = Math.max(1, Number(r.interval) || 1);
  const m = r.freq === 'year' ? 12 * iv : r.freq === 'quarter' ? 3 * iv : r.freq === 'month' ? iv : 1;
  return Math.min(24, Math.max(1, m));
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
```

**H1.2 Parser (A).** `parseEntry` trả `type:'de-danh'` (và `categoryId:'tiet-kiem'`) khi có cụm: để dành, bỏ heo, bỏ ống, nuôi heo, gửi tiết kiệm, gửi tk, tiết kiệm, góp quỹ, nạp quỹ, chuyển … vào quỹ/sổ/mục tiêu, mua vàng tích lũy, mua chứng chỉ quỹ. Riêng "lãi tiết kiệm" vẫn là `thu`. `goalId` khớp như hiện có.

**H1.3 Store (A).**
- `monthSummary(ym)` thêm `saved` (Σ để dành), `consume` (Σ chi tiêu thật), `incomeReal` (Σ `isRealIncome`). `income` = `incomeReal`. `expense` bỏ để dành.
- `goalSaved` (store.js:926) tính thêm `de-danh`.
- `budgetSpent` không tính để dành, trừ hũ quỹ (H1.5).
- `memberLabel('khac')` trả "Người khác".
- Học: không học `forWho` cho `de-danh`.

**H1.4 Giao diện.**
- Capture (A): segmented 3 nút "Chi · Thu · Để dành". Khi chọn Để dành: ẩn lưới hạng mục, hiện chọn mục tiêu (danh sách `store.goals()`, có "Không gắn") và chọn "Vào ví" (tùy chọn, các ví `spendable:false`).
- Home (A): "Gần đây" hiện để dành với tiền tố "→" màu `--accent-ink`.
- Lịch sử, Báo cáo (C): chip lọc "Để dành". KPI hàng 3 của Báo cáo là "Đã thu · Để dành · Tỉ lệ tiết kiệm".
- Mục tiêu (B): tiến độ đọc `store.goalSaved`, không tự cộng.

**H1.5 Hũ quỹ (NT-29).** `Formula.buckets[].goalIds?: string[]`. Hàm chung trong `store.js` (A): `bucketOfTx(tx, formula = activeFormula())`. Giao dịch `isSaving` có `goalId` nằm trong `goalIds` của một hũ thì vào hũ đó. Không có thì vào hũ chứa `'tiet-kiem'`. Loại khác thì dùng `bucketOf(categoryId)` như cũ. `monthSummary.byBucket` dùng `bucketOfTx` và `monthShare`. C (`bucketUsage`) áp cùng quy tắc (viết lại theo đúng mô tả trên, không import store). B (formulas.js) chỉnh `goalIds` trong trình sửa.

#### H2. Khoản theo kỳ, quý, năm và chia đều: NT-06

- **Recurring**: dùng trường sẵn có. Kỳ học là `{freq:'month', interval:6}`. Quý là `{freq:'quarter'}`. Năm là `{freq:'year', month}`. `startDate` là ngày đóng đầu tiên. `store.dueDates` đã hỗ trợ interval, **không đổi**.
- **Transaction** thêm `spreadMonths: number|null` (2–24).
  - Store (A) tự đặt trong `addTransaction`/`logRecurring` khi tx có `recurringId` mà `spreadMonthsOf ≥ 2` và người dùng chưa đặt.
  - Capture (A) hiện chip "Đóng cho: 1 tháng · 3 · 6 · 12 tháng" trong phần Chi tiết khi `amount ≥ 2.000.000` và hạng mục thuộc `SPREAD_HINT_CATS = ['bao-hiem','con-cai','hoc-tap','nha-cua','giai-tri']` (A khai báo ở presets), hoặc khi parser trả `spreadHint`.
  - Parser (A): "kỳ", "học kỳ" cho `spreadHint:6`. "năm", "cả năm", "hằng năm" đi kèm số tiền (không phải "năm trăm") cho `12`. "quý" cho `3`.
- **Quy tắc tính** (A và C đều theo):
  - Tiền mặt thật (Đã chi ở Lịch sử, hero Báo cáo, số dư) **không chia**.
  - Số đã chia đều (`monthShare`) dùng cho: hũ, `spendPlan` (trang chủ), chi linh hoạt, trung bình/ngày, so với chuẩn, gợi ý cắt, insight "để dành thêm".
  - `suggestCuts` loại hẳn khoản có `spreadMonths>1`, `recurringId`, `fixed===true`, `isSaving`.

#### H3. `store.spendPlan`: NT-05 (Gói A sở hữu, C có thể gọi để đối chiếu)

```
store.spendPlan(ym = tháng này, now = new Date()) → {
  base,        // max(store.monthlyIncome(), Σ isRealIncome trong tháng)
  limit,       // ưu tiên: budget scope 'total' → Σ budgetFor(hũ KHÔNG phải để dành/quỹ, base)
               //          → base − Σ goals(active).monthlyNeed
  spent,       // Σ monthShare(tx, ym) của isConsume trong tháng (gồm cả phần chia đều của khoản kỳ trước)
  unpaid,      // định kỳ 'chi' còn hạn tới cuối tháng chưa trả; khoản có kỳ ≥ 2 tháng chỉ tính phần 1 tháng
  room,        // limit − spent − unpaid
  daysLeft, perDay,              // perDay = max(0, room / daysLeft), làm tròn nghìn
  over,        // room < 0
  overReason,  // { categoryId, amount } hạng mục góp nhiều nhất vào phần vượt, hoặc null
  source,      // 'budget'|'jars'|'income'|'none'
  enoughData   // false khi base == 0 và < 3 giao dịch
}
```
Hũ "để dành/quỹ" là hũ có `goalIds` khác rỗng, hoặc chứa `'tiet-kiem'` mà không chứa hạng mục chi tiêu nào khác.

#### H4. An toàn dữ liệu: NT-08, NT-09, NT-10

- `store.importJSON(str, { dryRun = false } = {})` trả `{ counts: { transactions, accounts, members, goals, recurrings }, dropped: number, warnings: string[] }`. Ném `ImportError` (class export từ store.js, có `message` tiếng Việt) khi:
  - không phải JSON, `transactions` không phải mảng, hoặc một trường mảng (accounts, members, goals, recurrings, categories) có mặt mà không phải mảng;
  - số giao dịch hỏng > 5% hoặc không còn giao dịch hợp lệ nào khi file có giao dịch.
  
  Giao dịch hợp lệ: object, có `id` (string hoặc number), `type ∈ TX_TYPES`, `amount` hữu hạn (> 0 trừ `dieu-chinh`), `date` dạng `YYYY-MM-DD`. Khi không phải dryRun: ghi `jingle:v2:before-restore` = chuỗi state hiện tại rồi mới thay.
- `store.undoRestore() → boolean` (đọc `before-restore`, nạp lại, persist). `store.hasRestoreBackup() → boolean`.
- `ensureShape`: bỏ giao dịch không hợp lệ (cùng quy tắc trên), các trường mảng sai kiểu thì về mặc định, thêm hạng mục mặc định còn thiếu theo id (H5).
- `load()` khi parse lỗi: `localStorage.setItem('jingle:v2:corrupt-' + Date.now(), raw)`, rồi `state.meta.recoveredFrom = key` và `queueMicrotask(() => globalThis.dispatchEvent?.(new CustomEvent('jingle:data-recovered', { detail: { key } })))`.
- `persist()` trả `true` hoặc `false`. Lỗi thì `lastSaveError = { reason: e.name === 'QuotaExceededError' ? 'quota' : 'unknown', at: ISO }` và phát `jingle:save-error` với `detail` như trên. Lưu được thì `lastSaveError = null`. Export `store.lastSaveError()`.
- D (`app.js`): `jingle:save-error` hiện toast lỗi dài (`duration: 8000`, kiểu `danger`) "Chưa lưu được vì bộ nhớ đầy" kèm nút "Sao lưu" (`#/settings?backup=1`). `jingle:data-recovered` hiện sheet 1 lần (đánh dấu bằng `store.markNudge`).
- Kiểm thử Node: `tests/store.test.mjs` đã có localStorage giả, A thêm case cho cả 3 tình huống.

#### H5. Hạng mục mới: NT-03, NT-28

Thêm vào `CATEGORIES` (presets, A):
- `{ id:'tho-cung', name:'Thờ cúng, lễ, giỗ', icon:'🕯️', kind:'chi', keywords:['giỗ','đồ lễ','rằm','mùng một','mồng một','thắp hương','hương hoa','vàng mã','cúng','lễ chùa','ông công ông táo'] }`
- `{ id:'phung-duong', name:'Phụng dưỡng bố mẹ', icon:'👵', kind:'chi', keywords:['phụng dưỡng','biếu bố','biếu mẹ','biếu bố mẹ','gửi về cho mẹ','gửi về cho bố','gửi bố mẹ','tiền cho bố mẹ','biếu ông bà'] }`
- `{ id:'lam-dep', name:'Làm đẹp, cá nhân', icon:'💇', kind:'chi', keywords:['cắt tóc','gội đầu','làm tóc','spa','nail','làm móng','mỹ phẩm'] }` (bỏ 'mỹ phẩm' khỏi mua-sam nếu bị trùng)

`CATEGORY_DEFAULTS`: tho-cung `{nec:'thiet-yeu', fixed:false, forWho:'ca-nha'}`, phung-duong `{'thiet-yeu', false, null}` (forWho do parser gắn theo thành viên bố mẹ), lam-dep `{'mong-muon', false, 'me'}`.

Công thức mẫu: tho-cung và phung-duong vào hũ Thiết yếu/Nhu cầu/Sinh hoạt/survival. lam-dep vào hũ Hưởng thụ/Mong muốn/Sinh hoạt/Tùy chọn.

`ensureShape` (A): thêm hạng mục mặc định còn thiếu vào `state.categories`. Với công thức người dùng tự tạo (`state.formulas`), thêm tho-cung và phung-duong vào hũ đang chứa `hoa-don`, thêm lam-dep vào hũ đang chứa `mua-sam`. Chỉ làm 1 lần, đánh dấu `meta.catsV21 = true`.

#### H6. Du học theo giai đoạn: NT-15 (Gói B sở hữu `goals.js`)

`planStudyAbroad` trả thêm:
- `phases: [{ year: k+1, date: 'YYYY-MM-01', amount }]`
- `upfront` = phases[0].amount + buffer
- `targetCorpus = upfront`
- `monthlySaving` = pmt để đủ `upfront` vào ngày đi
- `laterYearsMonthly` = phases[1].amount / 12 (0 nếu chỉ học 1 năm)
- `totalCost` giữ nguyên ý nghĩa.

Goal lưu `targetAmount = upfront` và `plan.phases`. Nhờ vậy `analysis.goalProgress` (C) tự ra số đúng mà không phải đổi công thức. C chỉ cần hiển thị `plan.phases` nếu có.

### 3.6 Hướng màu và logo cho Gói D: "Rừng đêm, bạc hà neon, vàng đồng xu"

**Chẩn đoán.**
- Toàn app đang là nền sáng, màu chính bạc hà `#00D4A1` chỉ xuất hiện ở nút mic. Thẻ hero gần như trắng xanh, nên nhìn "an toàn".
- Icon nền bạc hà có độ chói 0,50, cùng họ với Grab (`#00B14F`, 0,32). Còn Be là nền vàng (0,68), nên **không** chọn nền vàng như phương án FR-14 gợi ý.
- Trên màn hình điện thoại Việt, các app tài chính và gọi xe hầu hết có nền icon sáng hoặc rực (Grab xanh lá, Be vàng, MoMo hồng, ZaloPay xanh dương, Shopee cam). **Một icon nền tối, sâu, có điểm sáng neon** là cách nổi bật chắc chắn nhất, kiểu Revolut, Cash App hay Threads, mà vẫn giữ được gốc xanh "tiền tiết kiệm" của Jingle.

**Đề xuất.** Giữ nguyên tên mọi token hiện có, chỉ thêm token mới và đổi giá trị.

| Vai trò | Token | Giá trị đề xuất | Tương phản đã đo |
|---|---|---|---|
| Màu thương hiệu tối (mới) | `--brand-ink` | `#0B3B2E` Rừng đêm | Trắng trên nền này 12,5:1 |
| | `--brand-ink-2` | `#0F5240` | Trắng 9,1:1 |
| Gradient tối (mới) | `--brand-deep-grad` | `linear-gradient(150deg, #0F5240 0%, #0B3B2E 55%, #072A20 100%)` | |
| Chữ phụ trên nền tối (mới) | `--on-brand-2` | `#C9E9DD` | 7,0:1 trên `#0F5240` |
| Màu chính, sáng hơn | `--primary` | `#00E0A8` (từ `#00D4A1`) | `--on-primary #003D2E` trên nền này 7,2:1 |
| Gradient UI | `--primary-grad` | `#4DF5C8 → #00E0A8 → #00C9A0` (140°) | D đo lại đầu đậm, phải ≥ 4,5:1 với `--on-primary` |
| Neon trên nền tối (mới) | `--primary-neon` | `#3EF0C0` | 8,6:1 trên `#0B3B2E`, 6,3:1 trên `#0F5240` |
| Vàng đồng xu | `--accent` | giữ `#FFC83D` | 8,1:1 trên `#0B3B2E`, 5,9:1 trên `#0F5240` |
| Chữ nhãn nhỏ | `--ink-3` | `#5A6560` (từ `#66716C`) | 6,1 trắng · 5,35 trên `#F1F1EC` · 5,45 trên `#D6FBEE` (sửa QA-19) |
| Chip đang chọn | dùng `--primary-100` làm nền đặc, chữ `--on-primary` | | Chữ đậm trên nền mint nhạt, ≥ 10:1 |

**Áp dụng.**
1. **Icon app** (`icons/icon.svg`, `logo-mark.svg`, PNG):
   - Nền `--brand-deep-grad`, bo góc 22,5%, thêm vệt sáng mờ góc trên trái (trắng 10%).
   - Chữ **j nét dày màu `#3EF0C0`** (neon), có quầng sáng nhẹ (blur 8–12px, opacity 0,35).
   - Dấu chấm của j là **đồng xu vàng to hơn** (bán kính khoảng 20% cạnh icon, hiện là khoảng 16%), giữ 2 vạch "leng keng" nhưng đổi sang màu vàng `#FFC83D`.
   - Icon maskable chừa vùng an toàn 10%.
   - Wordmark "Jingle" màu `--brand-ink` trên nền sáng, `#FFFFFF` trên nền tối. Chấm chữ i là đồng xu vàng.
2. **Màn chào và splash**: nền `--brand-deep-grad` kèm quầng neon mờ sau logo 120px. Chữ "Jingle" trắng 34px. Tagline `--on-brand-2`. Nút "Bắt đầu" là `btn--primary` mint neon. `manifest.webmanifest` đặt `background_color: "#0B3B2E"`, `theme_color` giữ `#FAFAF7`. `index.html` thêm `<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#101614">`.
3. **Thẻ hero ở Trang chủ và Báo cáo**: chuyển sang **hero tối** (`.card--hero` dùng `--brand-deep-grad`).
   - Số chính màu trắng, nhãn màu `--on-brand-2`. Thanh tiến độ: rãnh `rgba(255,255,255,.16)`, phần đầy `--primary-neon`. Ánh vàng 30% ở góc trên phải.
   - Trạng thái "chi hơn dự kiến": badge nền `--accent`, chữ `--on-accent`. **Không dùng thẻ đỏ.**
   - Chế độ tối giữ nguyên hero này (đã đủ tương phản). Đây là thay đổi lớn nhất tạo cảm giác "nổi bật, hiện đại", và mỗi màn chỉ có một khối tối như vậy, nên vẫn giữ nguyên tắc "thoáng, gọn".
   - A và C chỉ cần dùng class `.card--hero` và token, D định nghĩa trong `base.css`. Các biến chữ bên trong hero gồm `--hero-ink: #fff`, `--hero-ink-2: var(--on-brand-2)` và `--hero-track`, để `home.css` và `reports.css` dùng.
4. **Vàng đồng xu**: nới quy tắc thành tối đa **2 chỗ mỗi màn**. Dùng cho số "Để dành", badge "Tổng kết", huy hiệu hoàn thành. Chữ vàng trên nền sáng luôn dùng `--accent-ink`.
5. **FAB mic**: nền `--primary-grad`, viền 3px `--brand-ink` (ở chế độ sáng), bóng `--sh-2` pha màu mint (`0 8px 24px rgba(0,224,168,.35)`) cho nổi trên tab bar.
6. **DESIGN.md**: cập nhật mục 2 (thương hiệu: lý do chọn, so sánh với Grab/Be/MoMo/ZaloPay), mục 3 (bảng tương phản mới, đo bằng `/home/claude/qa/tools/contrast.py`), mục 6 (hero tối, chip đặc), mục 7.1 (sơ đồ hero mới).
7. **Kiểm**:
   - Ảnh 390×844 các màn Chào, Trang chủ, Báo cáo, Thẻ xác nhận ở chế độ sáng và tối.
   - Ảnh "màn hình chính giả lập": lưới 4×5 icon 60px gồm Jingle, Grab, Be, MoMo, ZaloPay, Shopee (dùng ô màu đặc thay logo thật), cả bản màu và bản xám.
   - `t9_contrast.py` đạt.

**Phương án dự phòng** (chỉ dùng khi chủ sản phẩm muốn sáng hơn): icon nền `--primary` mint neon, chữ j `--brand-ink`, đồng xu vàng to cùng viền `--brand-ink` 6px. Phương án này nổi hơn bản hiện tại nhưng vẫn cùng họ màu Grab, nên chỉ là dự phòng.

---

## 4. FR để giai đoạn sau (không làm đợt này)

| FR | Nội dung | Lý do để sau |
|---|---|---|
| FR-03 (phần còn lại) | Nhiều nguồn thu ngay trong khởi tạo, hạng mục "Con cháu gửi" gắn người gửi | Hồ sơ đã nhập được nhiều nguồn thu. Đợt này chỉ thêm đường dẫn (NT-37) để khởi tạo vẫn dưới 2 phút. NT-02 đã ghi đúng tiền con gửi là thu `duoc-cho` kèm `fromWho` |
| FR-04 | Sổ vay, cho mượn, trả hộ theo người, tự trừ khi được trả lại | Cần mô hình "phải thu/phải trả theo người" mới (mở rộng Debt và split). Đây là thay đổi lớn ở cả store, parser và báo cáo, dễ sai số liệu nếu làm vội |
| FR-05 | Chế độ đơn giản cho người lớn tuổi, cỡ chữ, đọc to kết quả | Cần thiết kế riêng và thử với người dùng lớn tuổi. Đợt này chỉ sửa phần chặn (nút bị che, vùng chạm 44px, tương phản) |
| FR-06 (phần còn lại) | Bản tóm 3 dòng "Cuối tháng nên cắt gì" | Phải chờ NT-04, NT-06, NT-32 làm sạch số liệu rồi mới thiết kế được bản tóm đáng tin |
| FR-07 (lịch âm) | Nhắc rằm, mùng một, ngày giỗ theo lịch âm | Cần thư viện đổi âm/dương lịch và luồng nhắc. Đợt này chỉ thêm hạng mục (NT-28) |
| FR-08 | Tự đọc thông báo chuyển khoản, Share Target của PWA | Cần Share Target (phải sửa manifest và SW), bộ mẫu tin nhắn của nhiều ngân hàng và thử trên Android thật |
| FR-09 (phần còn lại) | Mục tiêu xe cũ/mới, học bổng, "Tổng các mục tiêu so với thu nhập" | Đợt này chỉ sửa phần sai (NT-15, NT-30) |
| FR-10 | Ngoại tệ có tỷ giá tự nhập | Phải thêm trường số tiền gốc và tỷ giá vào mô hình, ảnh hưởng xuất nhập và báo cáo |
| FR-11 | Sổ chung vợ chồng, cả nhà | Cần backend, đăng nhập và đồng bộ (giai đoạn 2B như yêu cầu gốc) |
| FR-12 | Widget, phím tắt mở thẳng mic, streak, thử thách 52 tuần | Phím tắt `?voice=1` nhỏ nhưng cần thử trên máy thật. Streak và thử thách là tính năng giữ chân, làm sau khi số liệu đúng |
| FR-13 | Con cái xem giúp báo cáo của bố mẹ | Cần link chỉ đọc hoặc xuất ảnh báo cáo, liên quan backend hoặc chia sẻ |
| FR-14 (phần thử nghiệm A/B) | Thử nhiều biến thể logo với người dùng | Đợt này D chốt 1 hướng (3.6). Sau khi chị Li duyệt thì mới làm khảo sát |
| Face ID (yêu cầu gốc) | Mở khóa bằng sinh trắc học | `lock.js` đã có PIN. WebAuthn trên PWA iOS còn hạn chế, cần thử trên iPhone thật trước khi hứa với người dùng |

---

## 5. Kiểm thử hồi quy sau khi sửa

### 5.1 Unit test (mỗi gói chạy trước khi bàn giao, D chạy lại khi tích hợp)

```bash
cd /home/claude/kheo-chi && for f in tests/*.test.mjs; do echo "== $f"; node "$f" || exit 1; done
```
Yêu cầu: 0 lỗi. Số case tăng tối thiểu: parser +40, store +15, analysis +10, goals +6, io +2.

### 5.2 Parser theo câu thật

```bash
node /home/claude/qa/qa2/parser_cases.mjs   # 70 câu: ≥ 69/70 đạt, riêng "đi chợ …" phải đạt
node /home/claude/qa/qa2/p2.mjs             # ca biên
node /home/claude/qa/qa2/p3.mjs             # ngày tháng (QA-25 là P2, chấp nhận như cũ)
```
Thêm kiểm nhanh: chạy lại 38 câu ở bảng xác minh (các câu trong cột TC của NT-01…04, 27, 28). Mọi câu có số tiền phải ra `type` khác null, trừ "mượn/vay".

### 5.3 Kịch bản giao diện QA2 (Playwright)

Chạy server: `cd /home/claude/kheo-chi && python3 -m http.server 8790`, rồi trong `/home/claude/qa/qa2/`:

| Script | Kiểm NT |
|---|---|
| `t1_onboarding.py`, `t1b_full.py` (390, 360, 375) | NT-06, NT-14, NT-16 (màn chào), NT-33, NT-35, NT-36, NT-37. AC16 vẫn ≤ 10 chạm |
| `t2_capture.py 390` / `360` / `375` | NT-01, NT-02, NT-03, NT-04, NT-10, NT-20, NT-25, NT-33. AC1–AC7 |
| `t3_screens.py` | NT-05, NT-16 (hero tối), NT-18, NT-34. AC8–AC10 |
| `t4_hist_rep.py` | NT-04, NT-07, NT-23, NT-24, NT-31, NT-32. AC27–AC29 |
| `t5_store_ac.py` | NT-07, NT-08, NT-26. AC11–AC15, AC20–AC21 |
| `t6_settings.py`, `t6b.py` | NT-08 (khôi phục và hoàn tác), NT-11, NT-29 |
| `t7_edge.py`, `t7b.py` | NT-08 (dữ liệu sai kiểu, không có `pageerror`), NT-09, NT-10 |
| `t8_ac_capture.py` | AC2–AC4 sau khi đổi segmented 3 nút |
| `t9_contrast.py` | NT-16, NT-21: không có cặp < 4,5:1 |
| `t10_reload.py` | NT-09 (chuỗi hỏng được cất vào `corrupt-*`) |
| `t11_badlink.py` | NT-12 |
| `t12_match.py` | NT-11 |

Tiêu chí chung: không có `pageerror` hay console error ở mọi script, không có chữ `undefined`/`NaN`/`Infinity` trên giao diện, không tràn ngang ở 360px, phép thử XSS vẫn sạch.

### 5.4 Dùng thử lại với 3 persona (nhóm UX)

Server cổng 8791 (`python3 -m http.server 8791`), chạy `python3 /home/claude/qa/ux/live.py <profile> <w> <h> fresh` rồi đẩy kịch bản bằng `ux.sh`:
- Lan: `lan_w1.txt`, `lan_w1b.txt`, `lan_w1c.txt`, `lan_w1d.txt`, `lan_w2.txt` (390×844)
- Minh: `minh_m.txt` (390×844)
- Hùng: `hung_m.txt` (375×667)

So với log cũ (`/tmp/lan_w2.out`, `/tmp/minh_m.out`, `/tmp/hung_m.out`). Tiêu chí:
- 0 câu "đi chợ" bị ghi thành thu, 0 câu tiền được cho bị ghi thành chi.
- Số lần bị hỏi "chi hay thu?" trong cả tháng: Minh ≤ 1 (trước là 7), Lan ≤ 1, Hùng ≤ 1.
- Cuối tháng Lan: tỉ lệ tiết kiệm ≥ 0, không có "để dành thêm" lớn hơn thu nhập, hũ không vượt chỉ vì học phí kỳ hay bảo hiểm năm, du học "cần/tháng" < 50% thu nhập hoặc có cảnh báo kèm nút điều chỉnh.
- Cuối tháng Hùng: không có thẻ "vượt" khi thực tế còn dư. Tiền con gửi nằm ở "Được cho, tặng".
- Minh: trả góp đã ghi không còn "quá hạn". "Chi khác" < 15% hoặc có thẻ "Gắn lại".
- Hỏi lại điểm "sẵn sàng dùng tiếp". Mục tiêu: Lan ≥ 8, Minh ≥ 7, Hùng ≥ 6.

### 5.5 Kiểm tay trên điện thoại thật (trước khi báo chị Li)

1. Cài PWA từ bản https (GitHub Pages). Xác nhận SW lên `jingle-v2.1.0` và icon mới hiện trên màn hình chính.
2. Nói thật bằng mic (Chrome Android hoặc Safari iOS): "đi chợ hai trăm ba mươi nghìn", "cà phê ba mươi lăm nghìn", "chuyển mười triệu vào quỹ du học", "con gửi cho hai triệu". Cả 4 câu đều đúng loại và Lưu bấm được ngay.
3. Ngoại tuyến: Trang chủ và Báo cáo vẫn mở được.
4. Sao lưu ra file, khôi phục lại, bấm Hoàn tác khôi phục, rồi kiểm số khoản không đổi.
