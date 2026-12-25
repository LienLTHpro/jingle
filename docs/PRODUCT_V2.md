# Jingle bản 2 — Đặc tả sản phẩm & kỹ thuật

> Tài liệu của PM cho đợt phát triển tiếp theo. Đọc cùng `docs/PLAN.md` (bản 1). Mọi thứ trong PLAN.md vẫn đúng
> trừ khi tài liệu này ghi khác. Phạm vi làm ngay là **giai đoạn 2A (không backend)**; sổ chung và đồng bộ nhiều máy là **2B/2C**.

## 0. Tóm tắt cho chủ sản phẩm

1. **Vấn đề:** bản 1 ghi nhanh nhưng mỗi khoản chỉ có *số tiền + hạng mục + ngày*, nên báo cáo chỉ nói được "tiêu nhiều ở đâu", chưa nói được "tiêu cho ai, có cần không, có lặp lại không".
2. **Cách giải:** vẫn nói 1 câu là xong. Chi tiết thêm đến từ 3 nguồn: **tự suy** từ câu nói ("cho con", "ở Winmart", "hằng tháng"), **học từ lần trước** (ghi "cà phê Highlands" lần 3 là app tự điền hết), và **tối đa 1 câu hỏi tùy chọn** bằng nút 1 chạm. Câu hỏi đó không bao giờ chặn nút Lưu.
3. **Mỗi khoản có thêm 8 thông tin:** chi cho ai (theo thành viên gia đình), mức cần thiết (thiết yếu / nên có / mong muốn / bốc đồng), cố định hay phát sinh, lặp lại định kỳ, nơi chi, thẻ, cảm xúc (tùy chọn), có trong dự định không. Thêm chia tiền với người khác để chuẩn bị cho sổ chung.
4. **Hồ sơ tài chính** (khởi tạo ≤ 2 phút, câu nào cũng có "Để sau", hoàn thiện dần theo thanh %): thành viên gia đình, thu nhập nhiều nguồn, ví có số dư, khoản cố định có ngày đến hạn, nợ, tài sản, bảo hiểm, **nhiều mục tiêu có thứ tự ưu tiên**, thói quen chi tiêu.
5. **Công thức chi tiêu vẫn do chị tự đặt.** 6 hũ, 50/30/20 chỉ là mẫu. Bản 2 thêm hạn mức theo hạng mục và theo thành viên. Từ câu trả lời thói quen, app gợi ý hạn mức để chị sửa.
6. **Phân tích mới:** chi theo từng người (con bao nhiêu, bố mẹ bao nhiêu), tỉ lệ chi bốc đồng, cố định và linh hoạt, dòng tiền 30 ngày tới, tài sản ròng, quỹ dự phòng đủ mấy tháng, tiến độ từng mục tiêu, "bớt X thì mục tiêu Y xong sớm Z tháng", khoản định kỳ ít dùng, độ chi tiết của dữ liệu.
7. **Giao diện thoáng hơn:** mỗi màn chỉ có 1 việc chính, thông tin phụ thu gọn. Trang chủ chỉ còn: còn tiêu được bao nhiêu, nút mic, việc sắp đến hạn, 3 khoản gần nhất.
8. **Nhắc hạn không cần máy chủ:** nhắc trong app, kèm nút "Thêm vào Lịch điện thoại" (file .ics có lặp và báo trước) để điện thoại tự nhắc dù không mở app.
9. **Làm ngay (2A):** toàn bộ phần trên, nhập sao kê CSV, xuất Excel (CSV), sửa hàng loạt, chế độ tối. **Để sau (2B/2C, cần máy chủ):** sổ chung cả nhà, đồng bộ nhiều máy, thông báo đẩy, AI trên mây.
10. **Cách làm:** 3 nhóm chạy song song (Ghi nhận & Trang chủ, Hồ sơ & Cài đặt, Phân tích & Báo cáo) theo một "hợp đồng dữ liệu" chung ở mục 6.

---

## 1. Nghiên cứu nhanh đối thủ

### 1.1 Từng app (tóm lược)

| App | Thu gì khi khởi tạo / ghi | Được yêu thích | Hay bị chê |
|---|---|---|---|
| **Sổ Thu Chi MISA** | Ghi bằng giọng nói, chat, ảnh hóa đơn, AI tự phân loại. Có thể liên kết ngân hàng. Gom tiền mặt, ngân hàng, ví, vàng, ngoại tệ, sổ tiết kiệm, đầu tư vào một màn. | Hợp người Việt. Chia sẻ cho cả gia đình. Nhắc nợ, vay, thẻ tín dụng đến hạn. Thu chi định kỳ, chia tiền nhóm, tính lãi vay, tính thuế TNCN. Xuất Excel/PDF. | Đánh giá trên App Store VN ít (4,7★/46 lượt), chủ yếu khen. Có góp ý về cách tính "số ngày còn lại" của hạn mức. Lịch sử phiên bản có lỗi mất hạn mức khi sửa, quảng cáo hiện cho cả người dùng Premium. |
| **Money Lover** | Nhiều ví, nhiều tiền tệ. Mỗi giao dịch gắn vào một ví. Ghi tay là chính. | Ngân sách, kế hoạch tiết kiệm, theo dõi nợ, giao dịch định kỳ, ví chung cho nhóm. | Lỗi đăng nhập, lỗi đồng bộ, không thêm được giao dịch sau khi cập nhật. Nhiều tính năng (xuất file, đồng bộ) nằm sau gói trả phí. |
| **MoMo – Quản lý chi tiêu** | Tự ghi mọi giao dịch thanh toán qua MoMo. Khoản ngoài ví thì nhập tay, chat hoặc ảnh hóa đơn. Cho tự tạo danh mục. | Gần như không phải nhập. Hạn mức tổng hoặc theo danh mục, cảnh báo khi sắp vượt. Báo cáo tuần/tháng. Trợ lý AI phát hiện chi bất thường. Công cụ "Phân bổ lương" (50/30/20, 6 hũ) tách riêng. | Chi ngoài MoMo phải nhập tay. Chưa xuất file. Nhóm còn hạn chế. |
| **Copilot Money** | Liên kết ngân hàng (Mỹ). AI phân loại, học từ lần người dùng sửa. | Sau 2–3 tuần gần như hết phải sửa tay. Tự nhận ra khoản đăng ký định kỳ. Hạn mức theo danh mục có thanh tiến độ. So sánh theo tháng và theo năm. Theo dõi tài sản ròng. | Chỉ có trên iOS, không có bản miễn phí, không đăng nhập chung cho hai vợ chồng. |
| **YNAB** | Phương pháp xoay quanh câu hỏi *"Khoản tiền này để làm gì?"* mỗi lần có tiền về. | 5 mục đích của tiền: cho bây giờ, **cho sau này (chia nhỏ khoản không đều thành tiền để dành mỗi tháng)**, cho thong thả (đi trước 1 tháng), cho bản thân, cho thay đổi (sửa kế hoạch không áy náy). | Mất công học, phải tự lập kế hoạch kỹ. |
| **Monarch Money** | Bảng chung cả nhà, mỗi người tự thêm tài khoản. Mỗi giao dịch gắn **người sở hữu**. | Mục tiêu chung có số tiền và hạn, tách mục tiêu trả nợ với mục tiêu để dành. Ngân sách "linh hoạt": cố định / linh hoạt / không hằng tháng. Biểu đồ tài sản ròng. Ẩn giao dịch riêng tư. | Tạo danh mục riêng mất công. Mất đồng bộ với một số ngân hàng. Giá cao. |
| **Cleo** | Trò chuyện bằng lời thường, giọng hài hước. | Hỏi đáp tự nhiên về chi tiêu, so sánh, mẹo tiết kiệm, làm tròn để dành. | Giọng quá suồng sã khi cần lập kế hoạch nghiêm túc. Không dùng chung được. |
| **Rocket Money** | Liên kết ngân hàng. | Tìm và hủy khoản đăng ký, thương lượng giảm hóa đơn. | Bị trừ tiền bất ngờ, khó hủy gói, sót giao dịch, ngân sách đơn giản. |
| **Spendee** | Nhiều ví, ví chung. | Thiết kế đẹp. | Lỗi đồng bộ, mất hoặc trùng giao dịch, liên kết ngân hàng hay đứt, gói giá khó hiểu. |
| **App ghi bằng giọng nói (VoiceSpend…)** | Một lần nói ghi được **nhiều khoản**, xem lại và bật/tắt từng khoản rồi lưu một lần. Trường: số tiền, loại, hạng mục, tài khoản, ngày, thẻ. | Số dư từng tài khoản để đối chiếu với ngân hàng. | Hầu hết mới ra, ít đánh giá. |

### 1.2 Rút ra cho Jingle

1. **Giảm công nhập là yếu tố quyết định.** App Việt thắng nhờ tự ghi (MoMo) hoặc ghi bằng giọng nói (MISA). Jingle không liên kết được ngân hàng (không backend), nên phải thắng bằng **giọng nói hay nhất + tự học**. Cách của Copilot là học từ lần sửa, sau vài tuần gần như không phải sửa.
2. **Đi kèm phải có:** nhiều ví có số dư, khoản định kỳ kèm nhắc, nợ và trả góp, xuất file. Thiếu những thứ này thì người dùng không coi là app hoàn chỉnh.
3. **Khác biệt có thể chiếm:** (a) **chi theo thành viên gia đình**. Monarch gắn "người sở hữu", còn app Việt chưa phân tích được chi cho con, cho bố mẹ. (b) **mức cần thiết và bốc đồng**, giống Kakeibo. (c) **công thức tự đặt**: MoMo tách phân bổ lương ra công cụ riêng, Jingle gắn công thức vào từng khoản chi. (d) **khoản không đều được chia thành tiền để dành hằng tháng**, như "cho sau này" của YNAB (học phí theo kỳ, bảo hiểm năm, Tết).
4. **Tránh những gì bị chê:** lỗi đồng bộ và mất dữ liệu (dữ liệu của Jingle ở trên máy, nên phải **nhắc sao lưu** và cảnh báo khi bộ nhớ gần đầy), gói phí khó hiểu, giọng quá suồng sã (Jingle giữ giọng thân thiện nhưng tử tế), danh mục tùy chỉnh khó dùng.
5. **Mẫu insight đáng học:** so với tháng trước và cùng kỳ năm trước, cảnh báo dự báo vượt, phát hiện đăng ký định kỳ, tiến độ mục tiêu, tài sản ròng, "nếu bớt… thì…".

---

## 2. Nguyên tắc thiết kế "chi tiết hơn mà không chậm hơn"

1. **Một câu vẫn đủ.** Chỉ 3 trường *bắt buộc*: số tiền, chi/thu, hạng mục (như bản 1). Mọi trường mới đều **tùy chọn**, để trống thì phân tích coi là "chưa rõ".
2. **Thứ tự ưu tiên điền giá trị cho mỗi trường:** người dùng chạm hoặc sửa → parser nghe được rõ trong câu → luật học được (đã xác nhận ≥ 2 lần) → mặc định theo hạng mục → để trống.
3. **Tối đa 1 câu hỏi tùy chọn mỗi khoản** (chế độ "Cân bằng", mặc định). Câu hỏi nằm trên thẻ xác nhận dưới dạng chip 1 chạm, có nút "Bỏ qua", không chặn nút Lưu. Chế độ "Nhanh" không hỏi gì. Chế độ "Chi tiết" hỏi tối đa 3 câu.
4. **Hiện, không giấu:** giá trị tự điền hiện thành "viên" (pill) trên thẻ xác nhận, có dấu ✨ nếu do app đoán. Chạm vào viên để đổi.
5. **Bổ sung sau, không bắt bổ sung ngay.** Có "Dọn sổ cuối tuần": rà nhanh các khoản còn thiếu thông tin bằng thẻ lướt. Báo cáo chỉ rõ "gắn thêm N khoản để xem chính xác hơn".
6. **Hỏi đúng lúc, không hỏi trước.** Hồ sơ không bắt điền hết lúc đầu. App hỏi khi việc đó có ích, ví dụ vừa ghi "trả góp xe" thì gợi ý "Thêm khoản vay này để theo dõi dư nợ?".

---

## 3. Trường mới cho mỗi giao dịch

Ký hiệu: **Suy** = cách tự điền · **Hỏi** = cách hỏi trên UI · **Dùng cho** = phân tích sử dụng.

### 3.1 `forWho` — Chi cho ai
- **Giá trị:** `memberId` (từ danh sách thành viên) | `'ca-nha'` | `'khac'` (người ngoài: biếu, mừng, cho mượn). Bản thân là thành viên `isSelf`, id cố định `'me'`.
- **Tại sao:** chị muốn biết chi cho con bao nhiêu, cho bố mẹ bao nhiêu. Đây cũng là nền cho sổ chung sau này.
- **Dùng cho:** chi theo thành viên, chi cho con theo độ tuổi, hạn mức theo thành viên, chi cho người ngoài (hiếu hỉ).
- **Suy:**
  - Parser bắt các cụm: "cho con", "cho bé X", "cho <tên/biệt danh thành viên>", "cho mẹ/bố/ba/má/ông/bà/chồng/vợ/anh/chị/em", "biếu bố mẹ", "cả nhà", "cho mình/cho tôi". Map sang thành viên theo `relation` và `aliases`. Khi có nhiều con mà câu chỉ nói "cho con" thì để trống và hỏi.
  - Không có cụm nào thì xét hạng mục: `di-cho`, `nha-cua`, `hoa-don` → `'ca-nha'`. `con-cai` → con duy nhất nếu chỉ có 1 con. `hieu-hi` → `'khac'`. Còn lại → `'me'` với độ tin thấp.
  - Luật học: cùng ghi chú hoặc cùng nơi chi thì lấy lại người lần trước.
- **Hỏi:** "Khoản này cho ai?" với chip [Mình] [Bé Na] [Bé Bin] [Cả nhà] [Khác]. Chỉ hỏi khi có ≥ 2 thành viên, độ tin < 0,6 và hạng mục thuộc `ASK_WHO_CATS` (mua-sắm, sức khỏe, học tập, giải trí, con cái khi có > 1 con).
- **Bắt buộc:** không. Chưa có thành viên nào ngoài bản thân thì ẩn hẳn trường này.

### 3.2 `necessity` — Mức cần thiết
- **Giá trị:** `'thiet-yeu'` | `'nen-co'` | `'mong-muon'` | `'boc-dong'` | `null`.
- **Tại sao:** gợi ý "nên giảm gì" chỉ đáng tin khi biết khoản nào cắt được. Hạng mục không đủ: "ăn trưa" là thiết yếu, "trà sữa" là mong muốn.
- **Dùng cho:** tỉ lệ chi bốc đồng, phần chi linh hoạt có thể cắt, gợi ý cắt giảm (chỉ gợi ý cắt nhóm mong muốn và bốc đồng), so sánh với 50/30/20 nhưng tính theo từng khoản thay vì theo hạng mục.
- **Suy:** `CATEGORY_DEFAULTS[cat].necessity` cộng với `NECESSITY_KEYWORDS` ghi đè theo từ khóa (mục 6.4), rồi đến luật học. **`boc-dong` không bao giờ tự suy.** Chỉ đặt khi người dùng chọn hoặc nói "lỡ tay", "bốc đồng", "mua ngẫu hứng".
- **Hỏi (2 kiểu):**
  - Khoản thuộc nhóm "mong muốn" và ≥ `settings.askPlannedFrom` (mặc định 200.000đ): hỏi "Mua theo dự định hay ngẫu hứng?" [Đã dự định] [Ngẫu hứng]. Chọn "Ngẫu hứng" thì đặt `planned=false, necessity='boc-dong'`.
  - Hạng mục mơ hồ (ăn uống, mua sắm, khác) và chưa có luật học: hỏi "Khoản này là…" [Thiết yếu] [Nên có] [Mong muốn].
- **Bắt buộc:** không.

### 3.3 `fixed` — Cố định hay phát sinh
- **Giá trị:** `true` (cố định, lặp và khó cắt ngắn hạn) | `false` (linh hoạt hoặc phát sinh) | `null`.
- **Dùng cho:** chi cố định và linh hoạt, dự báo cuối tháng (cố định không ngoại suy theo ngày), dòng tiền tới.
- **Suy:** có `recurringId` → `true`. Hạng mục thuộc `FIXED_CATS` (`nha-cua`, `hoa-don`, `bao-hiem`, `tra-no`) → `true`. Còn lại → `false`.
- **Hỏi:** không hỏi. Chỉ sửa được trong "Thêm chi tiết".

### 3.4 `recurringId` + câu "lặp lại" — Định kỳ
- **Giá trị:** id của `Recurring` (mục 6.1). Parser trả thêm `repeat: { freq: 'week'|'month'|'quarter'|'year', day?: number } | null`.
- **Tại sao:** khoản định kỳ là xương sống của dự báo dòng tiền, nhắc hạn và kiểm tra khoản đăng ký.
- **Suy:**
  - Parser nghe được "hằng tháng / hàng tháng / mỗi tháng / tháng nào cũng / định kỳ / hằng quý / mỗi năm / hằng năm / mỗi tuần", kèm "ngày 5 hằng tháng". Khi đó thẻ xác nhận hiện viên "🔁 Hằng tháng, ngày 5". Bấm Lưu thì tạo `Recurring` (autoLog `'ask'`) và gắn `recurringId`.
  - `store.matchRecurring(draft)` khớp với khoản định kỳ sẵn có (cùng hạng mục, số tiền lệch ≤ 10% hoặc ghi chú trùng tên, trong ±7 ngày quanh hạn) thì gắn luôn và đánh dấu kỳ đó đã trả.
- **Hỏi:** hạng mục thuộc `LIKELY_RECURRING_CATS` (hóa đơn, bảo hiểm, nhà cửa, trả nợ, `con-cai` khi ghi chú có "học phí") mà chưa khớp khoản nào: hỏi "Khoản này có lặp lại không?" [Hằng tháng] [Hằng quý] [Hằng năm] [Không].
- **Bắt buộc:** không.

### 3.5 `place` — Nơi chi / cửa hàng
- **Giá trị:** chuỗi đã chuẩn hóa tên ("Winmart", "Highlands", "Shopee"), `null` nếu không có.
- **Dùng cho:** nơi chi nhiều nhất, phát hiện thói quen ("Highlands 14 lần"), phát hiện đăng ký định kỳ, và là khóa cho luật học (cùng nơi thì cùng hạng mục).
- **Suy:** cụm "ở X", "tại X", "bên X", hoặc tên có trong `KNOWN_PLACES` (presets) hay trong danh sách nơi đã dùng (`store.places()`). Tin nhắn ngân hàng thì lấy tên đơn vị nhận tiền nếu OCR đọc được.
- **Hỏi:** không hỏi. Có viên "🏪 + Nơi chi" (ghost) để tự thêm, kèm gợi ý tự hoàn thành từ lịch sử.

### 3.6 `tags` — Thẻ
- **Giá trị:** `string[]`, viết thường, không dấu #. Ví dụ `['tet-2027', 'du-lich-da-nang']`.
- **Dùng cho:** gom chi phí một sự kiện hay chuyến đi (giống "sự kiện" của Money Lover), lọc lịch sử, xuất file.
- **Suy:** parser bắt `#tet`, "cho chuyến Đà Lạt" (khi trùng tên thẻ có sẵn). Có **thẻ đang bật**: bật "Chuyến Đà Nẵng" thì mọi khoản ghi trong thời gian đó tự gắn thẻ này cho đến khi tắt.
- **Hỏi:** không hỏi.

### 3.7 `mood` — Cảm xúc / lý do (tùy chọn)
- **Giá trị:** `'vui'` 😊 | `'binh-thuong'` 😐 | `'met'` 😮‍💨 (mệt, căng thẳng) | `'buon'` 😔 (buồn, chán) | `'tu-thuong'` 🎁 | `'khuyen-mai'` 🏷️ | `null`.
- **Tại sao:** phân tích hành vi, ví dụ "khi mệt bạn chi cho mua sắm gấp 2 lần".
- **Dùng cho:** insight cảm xúc (mục 5, I-12). Chỉ chạy khi có ≥ 15 khoản đã gắn cảm xúc.
- **Suy:** parser bắt "tự thưởng", "đang sale/giảm giá/khuyến mãi", "buồn quá", "stress".
- **Hỏi:** **tắt mặc định** (`settings.trackMood=false`). Khi bật thì chỉ hỏi với khoản `mong-muon` hoặc `boc-dong`, tối đa 1 lần mỗi ngày, ở chế độ Cân bằng hoặc Chi tiết.

### 3.8 `planned` — Có trong dự định không
- **Giá trị:** `true` | `false` | `null`.
- **Dùng cho:** tỉ lệ chi ngoài dự định, cùng `necessity` để tính bốc đồng.
- **Suy:** có `recurringId` → `true`. Thuộc `FIXED_CATS` → `true`. Parser nghe "theo kế hoạch / đã định" → `true`, nghe "lỡ tay / tự nhiên / ngẫu hứng" → `false`.
- **Hỏi:** gộp vào câu hỏi ở 3.2.

### 3.9 `split` — Chia tiền với người khác
- **Giá trị:** `{ total, mine, people: [{ name, memberId?, amount, settled: false }] }` hoặc `null`. Quy ước: **`amount` của giao dịch = số tiền ra khỏi ví** (= `split.total`). Phân tích chi tiêu dùng `store.effectiveAmount(tx)` = `split ? split.mine : amount`. Phần người khác nợ là **khoản phải thu** (`store.receivables()`).
- **Tại sao:** ăn chung, trả hộ, góp quỹ là chuyện thường ngày. Không tách ra thì chi ăn uống bị phóng đại. Đây cũng là bước đệm cho sổ chung.
- **Suy:** "chia đôi" → 2 người, mine = total/2. "chia 3", "chia với Lan và Hà". "trả hộ chị Lan" → mine = 0. "mình trả 200k phần mình" → mine = 200k.
- **Hỏi:** không hỏi. Có viên "➗ Chia tiền" trong "Thêm chi tiết".
- **Phạm vi:** 2A là **Should** (mục 7).

### 3.10 Thay đổi khác của giao dịch
- `accountId` thay `sourceId` (tham chiếu `Account` có số dư). Trong suốt giai đoạn 2A, store vẫn ghi `sourceId = accountId` để mã cũ không vỡ.
- `type` thêm `'chuyen'` (chuyển giữa 2 ví, có `toAccountId`) và `'dieu-chinh'` (khớp số dư). Hai loại này **không tính** vào thu hoặc chi.
- `goalId`: khoản để dành cho mục tiêu nào.
- `auto: string[]`: tên các trường do app đoán, để thẻ xác nhận hiện ✨ và để luật học biết người dùng có sửa hay không.

---

## 4. Hồ sơ tài chính & khởi tạo

### 4.1 Nội dung hồ sơ (Cài đặt → "Hồ sơ tài chính", route `#/profile`)

| Mục | Thông tin | Dùng cho | Trọng số % |
|---|---|---|---|
| Thành viên | tên gọi, quan hệ, năm sinh (con: để biết độ tuổi), biệt danh để nhận giọng nói ("bé Na", "cu Bin") | `forWho`, chi cho con theo tuổi, mốc sắp tới (vào lớp 1, cấp 3, đại học) | 10 |
| Nơi sống | thành phố, nhà ở: thuê / sở hữu / trả góp / ở cùng gia đình, kèm số tiền hằng tháng | chuẩn so sánh nhà ở, tự tạo khoản định kỳ tiền nhà | 5 |
| Thu nhập | nhiều nguồn: tên, loại (lương, kinh doanh, thu thêm, cho thuê, lương hưu), số tiền, **ngày nhận**, cố định hay dao động, ví nhận | hạn mức, dòng tiền tới, tỉ lệ tiết kiệm | 15 |
| Ví & số dư | tiền mặt, tài khoản, ví điện tử, thẻ tín dụng (hạn mức, ngày sao kê, ngày đến hạn), sổ tiết kiệm | số dư, dòng tiền, tài sản ròng | 15 |
| Khoản cố định | tiền nhà, điện, nước, internet, học phí, bảo hiểm, trả góp, gửi xe… kèm **ngày đến hạn** | nhắc hạn, tự ghi, dòng tiền, chi cố định | 15 |
| Nợ | dư nợ, lãi suất năm, kỳ hạn, tiền trả mỗi kỳ, ngày trả | tỉ lệ trả nợ / thu nhập, tài sản ròng, mục tiêu trả nợ | 10 |
| Tài sản | vàng, chứng khoán, chứng chỉ quỹ, bất động sản, xe, bảo hiểm tích lũy. **Đánh dấu "quỹ dự phòng"** | tài sản ròng, số tháng dự phòng | 10 |
| Bảo hiểm | loại, người được bảo hiểm, phí, kỳ đóng, ngày tái tục | nhắc tái tục, kiểm tra người chưa có bảo hiểm | 5 |
| Mục tiêu | nhiều mục tiêu, kéo thả để xếp ưu tiên | tiến độ, "bớt X thì sớm Z tháng" | 10 |
| Thói quen | 5 câu ngắn (4.3) | gợi ý hạn mức ban đầu | 3 |
| Khẩu vị rủi ro | thận trọng / cân bằng / mạo hiểm | giả định lợi nhuận trong `goals.js` | 2 |

`store.profileCompletion()` cộng trọng số các mục đã có (định nghĩa "đã có" ở 6.3) thành **% hoàn thiện**.

### 4.2 Khởi tạo nhanh (≤ 2 phút, viết lại `onboarding.js`)

Mỗi màn một câu hỏi. Nút chính ở dưới, **"Để sau"** ở góc trên phải. Lưu ngay sau mỗi bước, thoát giữa chừng không mất gì.

1. **Chào** — "Nói là ghi. 2 phút để Jingle hiểu nhà mình." [Bắt đầu] · [Xem thử với dữ liệu mẫu] (Could).
2. **Tên gọi** (như bản 1).
3. **Bạn sống cùng ai?** Chip chọn nhiều: [Một mình] [Vợ/chồng] [Con] [Bố mẹ] [Khác]. Chọn "Con" thì hiện dòng thêm nhanh: tên gọi + năm sinh (bỏ trống được), [+ thêm con].
4. **Thu nhập** — một ô số tiền + chip "Nhận vào ngày…" (1–31, mặc định 5). Dòng nhỏ "Có nhiều nguồn? Thêm sau trong Hồ sơ."
5. **Tiền của bạn đang ở đâu?** Chip ví (như bản 1). Chạm vào ví đã chọn thì hiện ô "Số dư hiện tại (không bắt buộc)".
6. **Khoản cố định hằng tháng** — lưới chip: Tiền nhà · Điện · Nước · Internet · Điện thoại · Học phí · Bảo hiểm · Trả góp · Gửi xe · Khác. Chạm chip thì mở dòng nhập "số tiền ~" + "ngày", cả hai đều bỏ trống được.
7. **Thói quen** — 3 câu chip trên cùng một màn (4.3, câu 1–3).
8. **Mục tiêu quan trọng nhất** — chọn 1 loại (GOAL_TYPES). Câu hỏi chi tiết của mục tiêu dùng lại `goalFieldsHTML`, có nút "Để sau".
9. **Cách chia tiền** — 3 lựa chọn, **mặc định là lựa chọn đầu**:
   - "Để Jingle gợi ý hạn mức từ thói quen của tôi" (dùng `suggestBudgets`, xem và sửa được ngay);
   - "Tự tạo công thức của tôi" (mở trình sửa công thức);
   - "Dùng công thức mẫu" (danh sách mẫu như bản 1).
10. **Xong** — "Thử nói khoản chi đầu tiên" và nút mic.

**Tiêu chí:** đi hết bằng "Để sau" ở mọi bước mất ≤ 30 giây. Điền tối thiểu (tên, thu nhập, 2 ví, 3 khoản cố định không số tiền) mất ≤ 2 phút. Khởi tạo xong mà chưa điền gì vẫn ghi được ngay.

### 4.3 Câu hỏi thói quen (`profile.habits`)

| # | Câu | Chip | Dùng để |
|---|---|---|---|
| 1 | Một tuần nhà mình ăn ngoài / gọi đồ ăn mấy bữa? | 0 · 1–2 · 3–5 · 6–10 · >10 | hạn mức Ăn uống |
| 2 | Bạn mua sắm online thường xuyên cỡ nào? | Hiếm khi · Vài lần/tháng · Vài lần/tuần · Gần như ngày nào | hạn mức Mua sắm, cảnh báo đêm khuya |
| 3 | Cà phê, trà sữa một tuần mấy lần? | 0 · 1–3 · 4–7 · >7 | thói quen nhỏ |
| 4 | Đi lại chủ yếu bằng gì? | Xe máy · Ô tô · Xe công nghệ · Công cộng | hạn mức Đi lại |
| 5 | Một tháng thường có mấy đám hiếu hỉ? | 0 · 1–2 · 3+ | hạn mức Hiếu hỉ |

Câu 1–3 hỏi lúc khởi tạo. Câu 4–5 hỏi sau, trong Hồ sơ hoặc khi lần đầu ghi hạng mục đó.

**`suggestBudgets` (goals.js, Gói B):** lấy tần suất (điểm giữa khoảng × 4,33 tuần) × đơn giá giả định trong `HABIT_PRICES` (ăn ngoài 60.000đ/người/bữa × số người lớn, cà phê 35.000đ, gửi xe/xăng 300.000đ/tháng với xe máy, đám hiếu hỉ 500.000đ). Đơn giá là **giả định sửa được**, có ghi "giả định tham khảo". Sau ≥ 30 ngày dữ liệu, thay đơn giá bằng trung bình thực tế của người dùng và đề xuất cập nhật hạn mức.

### 4.4 Hoàn thiện hồ sơ dần

- Trang chủ hiện **tối đa 1** thẻ "Hoàn thiện hồ sơ · 45%" khi < 80%, gợi ý mục *có trọng số cao nhất còn thiếu* kèm lý do ("Thêm ngày nhận lương để Jingle báo trước tuần nào hụt tiền"). Bấm "Để sau" thì ẩn 7 ngày (`profile.snoozed[key] = ISO`).
- **Gợi ý theo ngữ cảnh**, hiện ở toast sau khi lưu, có nút hành động. Mỗi loại tối đa 1 lần/7 ngày:
  - ghi hạng mục `con-cai` mà chưa có thành viên con → "Thêm con vào thành viên?" → `#/members?new=1&relation=con`;
  - ghi `tra-no` mà chưa có Debt nào → "Theo dõi dư nợ khoản này?" → `#/profile?section=debts&new=1`;
  - ghi `bao-hiem` có số tiền lớn (≥ 2tr) → "Thêm vào bảo hiểm đang có để nhắc tái tục?";
  - 3 lần ghi chi từ một ví chưa nhập số dư → "Nhập số dư ví này để biết còn bao nhiêu?".

---

## 5. Phân tích & gợi ý bản 2

Mọi insight trả về đúng kiểu cũ `{kind:'warn'|'good'|'tip', icon, title, body, amount?}` và thêm `{ id, priority: 0..100, action?: { label, href } }`. Báo cáo sắp theo `priority` giảm dần, **hiện 3 cái đầu**, các cái còn lại nằm trong "Xem thêm". Tất cả số tiền chi tiêu dùng `effectiveAmount`.

Ký hiệu: `E` = tổng chi tiêu dùng trong kỳ (bỏ tiết kiệm, chuyển ví, điều chỉnh) · `I` = thu nhập kỳ (thực tế, nếu = 0 thì dùng `store.monthlyIncome()` × số tháng) · `cov(f)` = tỉ lệ khoản chi có trường f.

**I-1 Chi theo thành viên** (`byMember`)
- *Kích hoạt:* có ≥ 2 thành viên, `cov(forWho)` ≥ 50%, ≥ 10 khoản chi.
- *Công thức:* gom `effectiveAmount` theo `forWho`. `'ca-nha'` để riêng một nhóm, không chia đều.
- *Câu mẫu:* "Tháng này chi cho bé Na 3,2tr (24%), chủ yếu Học phí. Cho bố mẹ 2tr. Cho bản thân 1,8tr."

**I-2 Chi cho con theo độ tuổi**
- *Kích hoạt:* có thành viên `relation='con'` có `birthYear`, và ≥ 3 tháng dữ liệu.
- *Công thức:* trung bình tháng chi cho từng con, cơ cấu theo hạng mục, xu hướng 3 tháng. Tuổi = năm hiện tại − năm sinh. Mốc: 5 tuổi → "năm sau vào lớp 1", 14 → "sắp vào lớp 10", 17 → "sắp vào đại học" (theo tuổi đi học ở VN).
- *Câu mẫu:* "Bé Bin (14 tuổi) trung bình 4,1tr/tháng, tăng 18% so với quý trước. Năm sau bé vào lớp 10, chị có muốn tạo mục tiêu để dành cho giai đoạn này không?" → action tạo Goal.
- *Không* so với "chuẩn quốc gia" vì chưa có nguồn số liệu đáng tin. Chỉ so với chính lịch sử của nhà mình và với tỉ trọng trên thu nhập.

**I-3 Tỉ lệ chi bốc đồng**
- *Kích hoạt:* ≥ 5 khoản có `necessity`.
- *Công thức:* `impulse = Σ boc-dong / Σ(chi có necessity)`. So với `settings.impulseTarget` (mặc định 10%, người dùng tự đặt).
- *Câu mẫu (vượt):* "Chi ngẫu hứng chiếm 17% (1,4tr), vượt mức chị đặt 10%. 3 khoản lớn nhất đều mua sau 22h trên Shopee." *(tốt):* "Chỉ 6% chi tiêu là ngẫu hứng, giữ được kỷ luật rồi 👏".
- *Phụ:* khoản ngẫu hứng có `time` từ 22:00 đến 02:00 chiếm ≥ 40% thì thêm câu về giờ khuya.

**I-4 Cố định và linh hoạt**
- *Công thức:* `F = Σ fixed=true`, `V = E − F`. Thêm `F/I`.
- *Câu mẫu:* "Khoản cố định 9,5tr (58% thu nhập), chỉ còn 6,8tr cho chi linh hoạt. Muốn để dành thêm thì xem lại khoản cố định lớn nhất: Trả góp xe 4tr."
- *Cảnh báo* khi `F/I` > 60%.

**I-5 Dòng tiền 30 ngày tới** (`cashflow`)
- *Kích hoạt:* có ≥ 1 ví có số dư và (≥ 1 khoản định kỳ hoặc có thu nhập kèm ngày).
- *Công thức:* số dư khởi điểm = Σ số dư các ví `spendable`. Lần lượt từng ngày d trong 30 ngày tới: + thu nhập đến ngày (`profile.incomes[].day`) + khoản định kỳ thu, − khoản định kỳ chi đến hạn (chưa ghi), − chi linh hoạt trung bình/ngày (trung bình 60 ngày gần nhất của khoản `fixed=false`). Trả về chuỗi số dư theo ngày, điểm thấp nhất và các sự kiện.
- *Câu mẫu:* "Ngày 18/1 số dư có thể xuống ~1,2tr trước khi nhận lương ngày 20. Học phí 4,5tr đến hạn ngày 10/1, nhớ để riêng nhé." Điểm thấp nhất < 0: kind `warn`, "Có thể hụt ~800k vào ngày 18/1".

**I-6 Tài sản ròng**
- *Công thức:* `NW = Σ số dư ví (thẻ tín dụng là số âm) + Σ tài sản + Σ phải thu − Σ dư nợ`. So với lần chụp tháng trước (`store.snapshots` lưu số liệu ngày cuối tháng).
- *Câu mẫu:* "Tài sản ròng 412tr, tăng 6,5tr so với tháng trước, chủ yếu nhờ trả bớt nợ."

**I-7 Quỹ dự phòng đủ mấy tháng**
- *Công thức:* `months = Σ(ví/tài sản đánh dấu emergency) / chi thiết yếu trung bình tháng`. Chi thiết yếu trung bình lấy 3 tháng gần nhất của các khoản `necessity='thiet-yeu'` hoặc `fixed=true`. Chưa đủ dữ liệu thì dùng tổng khoản định kỳ chi + 70% hạn mức ăn uống, đi chợ.
- *Chuẩn:* 3–6 tháng. Nên 6 tháng nếu nhà chỉ có 1 nguồn thu hoặc có con nhỏ.
- *Câu mẫu:* "Quỹ dự phòng đủ 2,4 tháng chi thiết yếu. Mục tiêu 6 tháng còn thiếu 38tr, để dành 3tr/tháng thì khoảng 13 tháng."

**I-8 Tiến độ từng mục tiêu**
- *Công thức:* `saved = store.goalSaved(id)`, `pct = saved/target`. Cần mỗi tháng = `pmtToReach(rate, n còn lại, target, saved)`. Đúng nhịp nếu trung bình 3 tháng gần nhất để dành ≥ mức cần.
- *Câu mẫu:* "🎓 Du học cho con: 34% (204tr/600tr). Cần 7,1tr/tháng, 3 tháng qua trung bình 5,5tr, chậm khoảng 9 tháng so với hạn 9/2030."
- Có ≥ 2 mục tiêu và tiền để dành không đủ cho tất cả: nhắc theo thứ tự ưu tiên ("Ưu tiên 1 đủ nhịp, ưu tiên 3 đang chậm").

**I-9 "Nếu bớt X thì mục tiêu Y sớm Z tháng"**
- *Kích hoạt:* có mục tiêu đang chạy và có ứng viên cắt (từ `suggestCuts`, chỉ lấy nhóm `mong-muon`/`boc-dong` hoặc hạng mục linh hoạt).
- *Công thức:* `n0 = monthsToReach(rate, target, pmt, saved)`, `n1 = monthsToReach(rate, target, pmt + cut, saved)`, `Z = n0 − n1`. Chỉ hiện khi `Z ≥ 1`.
- *Câu mẫu:* "Bớt 1/3 khoản trà sữa và cà phê (~450k/tháng) thì Quỹ dự phòng đủ sớm 3 tháng (8/2027 thay vì 11/2027)."

**I-10 Khoản định kỳ ít dùng & đăng ký nghi vấn**
- *(a) Đã khai báo:* `Recurring.kind='subscription'` có `usage='it-dung'`, hoặc chưa hỏi mức dùng trong 90 ngày (khi đó hỏi ngay trong báo cáo: "Tháng qua chị dùng Netflix thế nào?" [Thường xuyên] [Thỉnh thoảng] [Gần như không]).
- *(b) Phát hiện từ lịch sử* (`detectRecurring`): cùng nơi chi hoặc cùng `noteKey`, số tiền lệch ≤ 5%, khoảng cách 26–35 ngày (tháng) hoặc 85–95 ngày (quý), ≥ 2 lần, chưa gắn `recurringId`.
- *Câu mẫu:* "Netflix 260k/tháng, chị nói gần như không xem, cả năm là 3,1tr." / "Có vẻ 'Google One 45k' lặp lại mỗi tháng. Thêm vào khoản định kỳ?" → `#/recurring?new=1&fromTx=<id>`.

**I-11 Nơi chi & thói quen nhỏ** (mở rộng `smallHabits` có sẵn)
- Gom theo `place` khi có, nếu không thì theo `noteKey`.
- *Câu mẫu:* "Highlands 12 lần, 660k. Bớt 4 lần là để dành được ~220k/tháng."

**I-12 Cảm xúc khi chi** (chỉ khi `trackMood`)
- *Kích hoạt:* ≥ 15 khoản có `mood`.
- *Công thức:* trung bình mỗi khoản theo mood, so với `binh-thuong`. Chênh ≥ 1,5 lần thì báo.
- *Câu mẫu:* "Những lúc mệt, khoản mua sắm trung bình 520k, gấp 2,1 lần bình thường. Lần tới thử chờ 24 giờ trước khi đặt hàng?"

**I-13 So sánh với chuẩn tham khảo** (mở rộng `benchmarks`)
- Tiết kiệm ≥ 20% thu nhập · Nhà ở và hóa đơn ≤ 30% · **Tổng tiền trả nợ mỗi tháng ≤ 35% thu nhập** (mới, từ Debt) · Mong muốn + bốc đồng ≤ 30% (tính theo `necessity` khi `cov ≥ 60%`, nếu thấp hơn thì tính theo hạng mục như bản 1) · Quỹ dự phòng 3–6 tháng (dùng I-7 thay cho cách ước cũ).
- Luôn kèm dòng `BENCH_NOTE`. Không đưa chuẩn nào không có nguồn rõ.

**I-14 Độ chi tiết dữ liệu** (vòng lặp cải thiện đầu vào)
- *Kích hoạt:* ≥ 10 khoản chi trong kỳ và `cov(f)` < 60% với f ∈ {`necessity`, `forWho` (khi có ≥ 2 thành viên)}.
- *Câu mẫu:* "Mới 35% khoản chi có 'mức cần thiết'. Gắn thêm 14 khoản (khoảng 1 phút) để gợi ý cắt giảm chính xác hơn." → action `#/history?review=1&missing=necessity`.
- Báo cáo cũng hiện một chỉ số nhỏ "Độ chi tiết: 72%" (trung bình các `cov`).

**I-15 Hạn mức theo hạng mục / thành viên** — cùng cách với cảnh báo hũ của bản 1, nhưng áp cho `Budget`: vượt, sắp chạm (≥ 85%), hoặc dự báo vượt theo nhịp.

**Mức ưu tiên gợi ý:** dòng tiền âm 90 · vượt hạn mức 80 · chi > thu 80 · mục tiêu ưu tiên 1 chậm 70 · bốc đồng vượt 60 · đăng ký ít dùng 55 · what-if 50 · độ chi tiết 45 · theo thành viên 40 · khen 30 · thói quen 25.

---

## 6. Hợp đồng kỹ thuật chung (cả 3 gói tuân theo)

> **Gói A sở hữu và cài đặt mục 6.** Gói B và C code theo đúng tên và kiểu ở đây ngay từ ngày đầu.
> Ngày 1, Gói A đẩy **khung store v2**: mọi hàm có mặt, trả giá trị đúng kiểu (có thể là dữ liệu rỗng),
> kèm `tests/fixtures/state-v2.json` (≈ 120 giao dịch / 3 tháng, 4 thành viên, 4 ví, 6 khoản định kỳ, 1 nợ, 2 tài sản, 3 mục tiêu).
> B và C nạp fixture bằng `store.importJSON()` để làm giao diện. Muốn đổi hợp đồng thì ghi đề xuất vào báo cáo, **không tự đổi**.

### 6.1 Mô hình dữ liệu v2

```js
/** Trạng thái lưu trên máy — khóa localStorage 'jingle:v2'. */
State {
  version: 2,
  settings: Settings, profile: Profile,
  categories: Category[], formulas: Formula[], books: Book[],
  members: Member[], accounts: Account[], transactions: Transaction[],
  recurrings: Recurring[], debts: Debt[], assets: Asset[], goals: Goal[], budgets: Budget[],
  rules: { [key: string]: Rule },          // bộ nhớ học, xem 6.5
  snapshots: { [ym: string]: { netWorth, assets, liabilities, emergency } }, // chụp cuối tháng
  meta: { migratedFrom?: 1, lastBackupAt?: ISO, lastOpenAt?: ISO, nudges: { [key]: ISO } }
}

Transaction {
  id, type: 'chi'|'thu'|'chuyen'|'dieu-chinh',
  amount: number,                 // VND nguyên dương; = tiền ra/vào ví. 'dieu-chinh' có thể âm.
  categoryId: string|null,        // null với 'chuyen'
  note, purpose, date: 'YYYY-MM-DD', time: 'HH:MM'|null,
  accountId: string,              // ví nguồn (chi/chuyển) hoặc ví nhận (thu)
  toAccountId?: string,           // chỉ khi type='chuyen'
  sourceId: string,               // = accountId (giữ cho mã cũ, bỏ ở 2B)
  bookId, input: 'voice'|'text'|'paste'|'photo'|'import'|'recurring', raw, createdAt, updatedAt?,
  // --- mới ở v2, tất cả tùy chọn ---
  forWho: string|null,            // memberId | 'ca-nha' | 'khac'
  necessity: 'thiet-yeu'|'nen-co'|'mong-muon'|'boc-dong'|null,
  fixed: boolean|null,
  planned: boolean|null,
  recurringId: string|null,
  place: string|null,
  tags: string[],                 // mặc định []
  mood: 'vui'|'binh-thuong'|'met'|'buon'|'tu-thuong'|'khuyen-mai'|null,
  split: { total: number, mine: number, people: { name: string, memberId?: string, amount: number, settled: boolean }[] } | null,
  goalId: string|null,
  auto: string[],                 // các trường app tự đoán và người dùng chưa chạm vào
  importRef?: string              // mã chống trùng khi nhập sao kê
}

Member {
  id,                             // 'me' cho bản thân
  name,                           // "Bé Na"
  relation: 'ban-than'|'vo-chong'|'con'|'bo-me'|'ong-ba'|'anh-chi-em'|'khac',
  birthYear: number|null, icon: string /* emoji */, color: 'b1'..'b8',
  aliases: string[],              // ["na", "con gái", "bé na"] — parser dùng
  isSelf: boolean, archived: boolean, order: number
}

Account {
  id, name, icon,
  kind: 'tien-mat'|'ngan-hang'|'vi-dien-tu'|'the-tin-dung'|'tiet-kiem'|'dau-tu'|'khac',
  openingBalance: number,         // số dư tại openingDate (thẻ tín dụng: số âm = đang nợ)
  openingDate: 'YYYY-MM-DD',
  spendable: boolean,             // tính vào "tiền có thể tiêu" và dòng tiền (mặc định true trừ tiet-kiem/dau-tu)
  emergency: boolean,             // tính vào quỹ dự phòng
  creditLimit?: number, statementDay?: number, dueDay?: number,   // thẻ tín dụng
  archived: boolean, order: number
}
// Quy tắc: tiền ra vào bằng giao dịch → Account. Chỉ cập nhật giá trị bằng tay → Asset. Không khai báo cả hai cho một khoản.

Recurring {
  id, type: 'chi'|'thu', name,    // "Học phí bé Na"
  kind: 'bill'|'subscription'|'income'|'debt'|'insurance'|'saving'|'other',
  amount: number, amountVaries: boolean,   // điện nước: dao động → hỏi số tiền khi ghi
  categoryId, accountId, forWho: string|null, necessity: string|null,
  freq: 'week'|'month'|'quarter'|'year', interval: 1,
  day: number,                    // ngày trong tháng (1–31; 31 = ngày cuối tháng) hoặc thứ trong tuần (0–6) khi freq='week'
  month?: number,                 // 1–12, khi freq='year' (và tháng bắt đầu khi 'quarter')
  startDate, endDate: string|null,
  remindDaysBefore: number,       // mặc định settings.reminders.daysBefore (2)
  autoLog: 'ask'|'auto'|'off',    // ask: hiện "Đã trả?" · auto: tự ghi khi đến hạn · off: chỉ dùng cho dự báo
  lastLoggedDue: string|null,     // hạn gần nhất đã ghi/bỏ qua
  skipped: string[],              // các hạn đã bỏ qua
  usage: 'thuong-xuyen'|'thinh-thoang'|'it-dung'|null, usageAskedAt: string|null,  // cho subscription
  debtId?: string, goalId?: string, active: boolean
}

Debt {
  id, name, direction: 'no'|'cho-vay',
  kind: 'vay-ngan-hang'|'tra-gop'|'vay-the-chap'|'vay-nguoi-than'|'khac',   // thẻ tín dụng là Account, không phải Debt
  principal: number, balance: number, balanceDate: 'YYYY-MM-DD',
  ratePct: number,                // lãi năm %
  termMonths: number|null, monthlyPayment: number|null, dueDay: number|null,
  counterpart: string|null, recurringId: string|null, note: string, closed: boolean
}
// Giao dịch chi có recurringId trỏ tới Recurring.debtId → store giảm balance theo phần gốc ước tính
// (gốc = tiền trả − balance × ratePct/12/100). Người dùng sửa balance bằng tay được bất kỳ lúc nào.

Asset {
  id, name,
  kind: 'vang'|'chung-khoan'|'chung-chi-quy'|'bat-dong-san'|'xe'|'bao-hiem-tich-luy'|'tien-gui-co-ky-han'|'khac',
  value: number, valueDate: 'YYYY-MM-DD', liquid: boolean, emergency: boolean, note
}

Goal {
  id, type: GOAL_TYPES id | 'tra-no' | 'tu-tao', title, icon,
  priority: number,               // 1 = cao nhất, duy nhất, liền nhau
  targetAmount: number, targetDate: 'YYYY-MM-DD'|null, monthlyNeed: number,
  startAmount: number,            // đã có khi tạo mục tiêu
  linkedAccountIds: string[], linkedAssetIds: string[],   // số dư/giá trị tính vào tiến độ
  inputs: object, assumptions: object, plan: object|null, // như settings.goal bản 1
  debtId?: string,                // type='tra-no'
  status: 'active'|'paused'|'done', createdAt
}

Budget {
  id, scope: 'total'|'category'|'member'|'necessity'|'tag',
  refId: string|null,             // categoryId | memberId | necessity | tag; null với 'total'
  amount: number, period: 'month'|'event',   // 'event' cho thẻ (chuyến đi): tính trên mọi khoản có tag
  rollover: boolean               // dư tháng trước cộng sang (Could)
}

Profile {
  city: string|null, area: 'ha-noi'|'tp-hcm'|'do-thi-khac'|'nong-thon'|null,
  housing: { status: 'thue'|'so-huu'|'tra-gop'|'o-cung-gia-dinh'|null, monthlyCost: number, recurringId: string|null },
  incomes: [{ id, name, kind: 'luong'|'kinh-doanh'|'thu-them'|'cho-thue'|'luong-huu'|'khac',
              amount: number, day: number|null, variable: boolean, accountId: string|null, recurringId: string|null }],
  insurances: [{ id, name, kind: 'bhyt'|'bhxh'|'nhan-tho'|'suc-khoe'|'xe'|'nha'|'khac',
                 memberIds: string[], premium: number, freq: 'month'|'quarter'|'year', renewDate: string|null,
                 coverage: number|null, recurringId: string|null }],
  habits: { eatOutPerWeek: '0'|'1-2'|'3-5'|'6-10'|'10+'|null, onlineShopping: 'hiem'|'thang'|'tuan'|'ngay'|null,
            coffeePerWeek: '0'|'1-3'|'4-7'|'7+'|null, transport: 'xe-may'|'o-to'|'xe-cong-nghe'|'cong-cong'|null,
            eventsPerMonth: '0'|'1-2'|'3+'|null },
  riskProfile: 'than-trong'|'can-bang'|'mao-hiem'|null,
  snoozed: { [itemKey: string]: ISO }
}

Settings (thêm vào bản 1) {
  captureMode: 'nhanh'|'can-bang'|'chi-tiet',   // mặc định 'can-bang'
  trackMood: false, askPlannedFrom: 200000, impulseTarget: 0.10,
  activeTag: string|null,                       // thẻ đang bật (chuyến đi)
  theme: 'auto'|'light'|'dark',
  reminders: { daysBefore: 2, weeklyReviewDay: 0 /* CN */, backupEveryDays: 30 },
  defaultAccountId: string                      // thay defaultSourceId (giữ cả hai đồng bộ trong 2A)
  // monthlyIncome vẫn còn: store luôn đặt = store.monthlyIncome() mỗi khi profile.incomes đổi
  // goal (bản 1) → chuyển sang goals[0]; giữ settings.goal = goals ưu tiên 1 (chỉ đọc) cho mã cũ
}
```

### 6.2 Di chuyển dữ liệu v1 → v2 (Gói A)
- Lúc tải: chưa có `jingle:v2` mà có `kheochi:v1` thì chạy `migrateV1(state)`, ghi sang `jingle:v2`, **giữ nguyên `kheochi:v1`** (làm bản dự phòng, xóa ở 2B).
- `settings.sources` → `accounts` (`openingBalance: 0`, `openingDate` = ngày của giao dịch cũ nhất, `kind` theo id cũ). `tx.accountId = tx.sourceId`.
- `settings.goal` → `goals[0]` (`priority: 1`, `startAmount: 0`). `settings.monthlyIncome` > 0 → `profile.incomes[0]` ("Lương", `day: null`).
- Tạo `members = [{ id: 'me', name: settings.name || 'Mình', relation: 'ban-than', isSelf: true }]`.
- Giao dịch cũ: các trường mới = `null`/`[]`, chạy `inferDefaults(tx)` (6.4) để có `fixed` và `necessity` theo hạng mục, ghi vào `auto`.
- `importJSON` nhận cả file v1 và v2 (v1 thì cũng chạy migrate).
- **Test:** nạp fixture v1 của bản 1 thì không mất giao dịch nào, tổng chi từng tháng không đổi, `monthSummary` cũ cho cùng kết quả.

### 6.3 API store v2

Tất cả **đồng bộ**, ghi xong gọi `persist()` và báo `subscribe`. Mọi hàm bản 1 giữ nguyên chữ ký. Chữ in đậm là thay đổi hành vi.

```
// ---- Giao dịch
store.transactions(filter?)  filter = { from, to, type, categoryId, bookId,
     accountId, forWho, necessity, place, tag, recurringId, goalId, q /* tìm không dấu trong note/place/raw */,
     missing /* 'forWho'|'necessity'|'place'|'category' */, includeTransfers = false }
     **Mặc định KHÔNG trả 'chuyen' và 'dieu-chinh'** (để mã bản 1 không tính nhầm).
store.addTransaction(partial, { learn = true } = {}) → tx       // tự inferDefaults + suggestFor nếu thiếu, cập nhật Recurring/Debt
store.addTransactions(list, { source = 'import' } = {}) → tx[]  // 1 lần persist, bỏ qua bản có importRef đã có
store.updateTransaction(id, patch, { learn = true } = {}) → tx  // trường nào có trong patch thì xóa khỏi tx.auto
store.updateTransactions(ids, patch) → number                   // sửa hàng loạt; tags: { add:[], remove:[] } được phép
store.deleteTransaction(id)  store.deleteTransactions(ids)
store.effectiveAmount(tx) → number
store.transfer({ fromId, toId, amount, date?, note? }) → tx
// ---- Thành viên
store.members({ includeArchived = false } = {}) → Member[]   store.member(id)   store.self()
store.saveMember(m) → Member   store.archiveMember(id)        // không xóa cứng (giao dịch còn tham chiếu)
store.memberAge(id, now?) → number|null
// ---- Ví
store.accounts({ includeArchived = false, kind } = {}) → Account[]   store.account(id)
store.saveAccount(a) → Account   store.archiveAccount(id)
store.balance(id, { asOf } = {}) → number   // opening + thu − chi ± chuyển + điều chỉnh, từ openingDate
store.balances() → { [id]: number }         store.spendableTotal() → number
store.adjustBalance(id, actual, note?) → tx|null   // tạo 'dieu-chinh' = actual − balance hiện tại (null nếu bằng)
// ---- Định kỳ
store.recurrings({ active, kind } = {}) → Recurring[]   store.recurring(id)
store.saveRecurring(r) → Recurring   store.deleteRecurring(id)
store.nextDue(r, after?) → 'YYYY-MM-DD'|null
store.upcoming({ days = 7, now } = {}) → [{ recurring, due, daysLeft, status: 'qua-han'|'hom-nay'|'sap-den' }]
     // gồm hạn trong [now − 10 ngày, now + days] chưa ghi/bỏ qua; sắp theo due
store.logRecurring(id, { due, amount?, date?, accountId? }) → tx   // input='recurring', gắn recurringId, cập nhật lastLoggedDue
store.skipRecurring(id, due)
store.matchRecurring(draft) → Recurring|null
store.runAutoLog(now?) → tx[]              // app.js gọi lúc khởi động; ghi các khoản autoLog='auto' đã đến hạn
store.icsFor(recurringIds|'all') → string  // nội dung file .ics (RRULE + VALARM trước remindDaysBefore ngày)
// ---- Nợ, tài sản, phải thu
store.debts({ includeClosed = false } = {})  store.debt(id)  store.saveDebt(d)  store.deleteDebt(id)
store.assets()  store.asset(id)  store.saveAsset(a)  store.deleteAsset(id)
store.receivables() → [{ txId, name, amount, date }]   store.settleSplit(txId, personIndex, { accountId }) → tx  // tạo 'thu'
store.netWorth() → { assets, liabilities, receivables, net, liquid, emergency }
// ---- Mục tiêu
store.goals({ status } = {}) → Goal[] (theo priority)   store.goal(id)
store.saveGoal(g) → Goal   store.deleteGoal(id)   store.reorderGoals(ids)
store.goalSaved(id) → number   // startAmount + Σ tx.goalId (chi tiết-kiệm hoặc chuyển vào) + số dư ví/tài sản liên kết
// ---- Hồ sơ
store.profile() → Profile    store.saveProfile(patch) → Profile    // patch nông; incomes/insurances thay cả mảng
store.monthlyIncome() → number   // Σ incomes[].amount; rỗng thì settings.monthlyIncome
store.profileCompletion() → { pct, items: [{ key, label, done, weight, route, why }] }
     // key ∈ members(≥1 ngoài 'me' HOẶC đã trả lời "một mình") | home | incomes(≥1 có day) | accounts(≥1 có openingBalance≠0 hoặc đã xác nhận)
     //       | recurring(≥1) | debts(≥1 hoặc noDebt=true) | assets(≥1 hoặc noAssets=true) | insurance | goals(≥1) | habits(≥3 câu) | risk
store.snooze(key, days = 7)
// ---- Ngân sách & hạn mức
store.budgets() store.saveBudget(b) store.deleteBudget(id)
store.budgetStatus(ym?) → [{ budget, name, spent, limit, ratio }]
store.checkLimit(tx) → giữ shape bản 1 (theo hũ) + **limits: [{ scope, refId, name, limit, spentAfter, remaining, over }]**
store.monthSummary(ym) → shape bản 1 (chỉ tính effectiveAmount) + **{ byMember, byNecessity, fixed, flexible, impulse }**
// ---- Học & gợi ý
store.suggestFor(draft) → { patch, source: { [field]: 'history'|'default' }, confidence: { [field]: 0..1 } }
store.learn(tx, before?) → void           // tự gọi trong add/update khi learn=true
store.places({ q, limit = 8 } = {}) → [{ name, count, categoryId }]
store.tags() → [{ name, count }]
store.noteKey(note) → string              // khóa chuẩn hóa dùng chung cho C (smallHabits, detectRecurring)
// ---- Hệ thống
store.storageInfo() → { bytes, pct }      // pct so với 5MB; ≥ 70% thì Cài đặt cảnh báo
store.snapshotMonth(ym)                   // chụp netWorth; app.js gọi lúc khởi động nếu tháng trước chưa có
store.enterDemo() / store.exitDemo() / store.isDemo()   // (Could) dữ liệu mẫu tách khóa 'jingle:demo'
```

### 6.4 Hằng số mới trong `js/data/presets.js` (Gói A thêm, B và C chỉ import)

```js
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
export const MOODS = [ /* id, name, icon — theo 3.7 */ ];
export const CATEGORY_DEFAULTS = {   // necessity, fixed, forWho mặc định ('ca-nha'|'me'|'child'|'khac'|null)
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
  'khac-chi': { necessity: null, fixed: false, forWho: null },
};
export const NECESSITY_KEYWORDS = {   // ghi đè mặc định theo từ khóa trong note (so bỏ dấu)
  'mong-muon': ['trà sữa', 'cà phê', 'cafe', 'nhậu', 'bia', 'lẩu', 'nướng', 'ăn vặt', 'đồ chơi', 'netflix', 'spotify', 'game'],
  'thiet-yeu': ['cơm trưa', 'ăn sáng', 'thuốc', 'học phí', 'sữa', 'bỉm', 'xăng', 'gạo'],
  'nen-co': ['grab', 'taxi', 'gym', 'yoga', 'khóa học', 'sách'],
};
export const FIXED_CATS = ['nha-cua', 'hoa-don', 'bao-hiem', 'tra-no'];
export const ASK_WHO_CATS = ['mua-sam', 'suc-khoe', 'hoc-tap', 'giai-tri', 'con-cai'];
export const LIKELY_RECURRING_CATS = ['hoa-don', 'bao-hiem', 'nha-cua', 'tra-no'];
export const KNOWN_PLACES = ['Winmart', 'WinMart+', 'Bách Hóa Xanh', 'Co.op Mart', 'Aeon', 'Lotte Mart', 'Big C', 'GO!', 'Circle K',
  'Highlands', 'Phúc Long', 'Starbucks', 'The Coffee House', 'Katinat', 'Shopee', 'Lazada', 'Tiki', 'TikTok Shop',
  'Grab', 'Be', 'Xanh SM', 'Long Châu', 'Pharmacity', 'An Khang', 'Điện Máy Xanh', 'Thế Giới Di Động', 'FPT Shop',
  'Vinmec', 'Netflix', 'Spotify', 'YouTube', 'Google One', 'iCloud', 'CGV', 'Lotte Cinema', 'MoMo', 'ZaloPay'];
export const SUBSCRIPTION_HINTS = ['netflix', 'spotify', 'youtube premium', 'google one', 'icloud', 'apple music', 'chatgpt', 'claude', 'fpt play', 'vieon', 'k+'];
export const COMMON_FIXED = [ // chip ở bước khởi tạo 6: { id, name, icon, categoryId, kind, defaultDay }
  { id: 'tien-nha', name: 'Tiền nhà', icon: '🏠', categoryId: 'nha-cua', kind: 'bill', defaultDay: 5 },
  { id: 'dien', name: 'Điện', icon: '💡', categoryId: 'hoa-don', kind: 'bill', defaultDay: 15, amountVaries: true },
  { id: 'nuoc', name: 'Nước', icon: '🚰', categoryId: 'hoa-don', kind: 'bill', defaultDay: 15, amountVaries: true },
  { id: 'internet', name: 'Internet', icon: '🌐', categoryId: 'hoa-don', kind: 'bill', defaultDay: 10 },
  { id: 'dien-thoai', name: 'Điện thoại', icon: '📱', categoryId: 'hoa-don', kind: 'bill', defaultDay: 10 },
  { id: 'hoc-phi', name: 'Học phí', icon: '🎒', categoryId: 'con-cai', kind: 'bill', defaultDay: 10 },
  { id: 'bao-hiem', name: 'Bảo hiểm', icon: '🛡️', categoryId: 'bao-hiem', kind: 'insurance', defaultDay: 1 },
  { id: 'tra-gop', name: 'Trả góp', icon: '💳', categoryId: 'tra-no', kind: 'debt', defaultDay: 25 },
  { id: 'gui-xe', name: 'Gửi xe', icon: '🅿️', categoryId: 'di-lai', kind: 'bill', defaultDay: 1 },
];
export const HABIT_PRICES = { meal: 60000, coffee: 35000, motorbikeMonth: 300000, eventGift: 500000 }; // giả định sửa được
```

### 6.5 Học từ lần trước (store, Gói A)

- `noteKey(note)`: bỏ dấu, viết thường, bỏ số và đơn vị tiền, bỏ cụm `forWho` và nơi chi, bỏ từ dừng (`cho, mua, tiền, trả, hết, ngày, lúc, ở, tại`). Lấy tối đa 3 từ đầu còn lại, nối bằng dấu cách. Ví dụ "Mua trà sữa cho bé Na 45k" → `"tra sua"`.
- `Rule = { n, fields: { [field]: { [value]: count } }, updatedAt }`. Khóa là `'n:' + noteKey` và (nếu có) `'p:' + place`.
- `learn(tx)`: sau mỗi lần lưu, với từng trường trong `LEARNABLE = ['categoryId','forWho','necessity','place','accountId','fixed','planned','tags']` mà **không nằm trong `tx.auto`** (người dùng đã thấy và chấp nhận, hoặc đã sửa), tăng `count`. Người dùng **sửa** một giá trị app đoán thì cộng 2 cho giá trị mới (học nhanh hơn từ lần sửa).
- `suggestFor(draft)`: với từng trường draft còn trống, lấy giá trị có count cao nhất theo khóa `n:` trước rồi `p:`. `confidence = count / tổng`. Áp tự động (đưa vào `auto`) khi `count ≥ 2 && confidence ≥ 0.7`. Khi `count = 1` thì vẫn điền nhưng `confidence = 0.5` (viên hiện "như lần trước").
- Giới hạn 2.000 luật. Quá thì xóa luật có `updatedAt` cũ nhất.

### 6.6 Parser v2 (Gói A) — thay đổi hợp đồng

```js
parseEntry(text, { now, categories, members = [], places = [], tags = [], goals = [] }) → {
  ...bản 1,                                   // type, amount, date, time, categoryId, note, purpose, missing, confidence
  forWho: string|null, forWhoPhrase: string|null,   // memberId | 'ca-nha' | 'khac' | 'child?' (có "con" mà nhiều con)
  place: string|null,
  repeat: { freq, day? } | null,
  tags: string[],
  necessityHint: 'boc-dong'|null, planned: boolean|null, mood: string|null,
  split: { people: number|null, names: string[], mine: number|null, onBehalf: boolean } | null,
  accountHint: 'tien-mat'|'ngan-hang'|'vi-dien-tu'|'the-tin-dung'|null, // "tiền mặt", "chuyển khoản", "quẹt thẻ", "momo"
  goalId: string|null                          // "cho quỹ du học" khớp title mục tiêu
}
parseEntries(text, opts) → Entry[]           // (Should) tách "phở 45k, gửi xe 5k và cà phê 30k" thành 3 khoản
```

**Quy tắc bắt buộc:**
- "X cho" (X là người, đứng trước "cho") là **thu được cho** ("mẹ cho 2 triệu" → thu, `forWho=null`). "cho X" là chi cho X.
- Cụm `forWho` và nơi chi **vẫn giữ trong `note`** (ghi chú đọc tự nhiên) nhưng **bị che khi chấm điểm hạng mục**, trừ từ "con": từ này vẫn là tín hiệu cho hạng mục `con-cai` khi không có hạng mục nào khác mạnh hơn.
- Alias thành viên khớp theo cụm dài nhất trước ("bé Na" thắng "bé").
- Không đổi kết quả của mọi test bản 1 (`tests/parser.test.mjs` phải xanh nguyên vẹn).

**Test mới (bắt buộc đúng).** Giả sử thành viên: me, `c1` "Bé Na" (con, alias "na"), `c2` "Bin" (con), `m1` "Mẹ" (bo-me).

| Câu | Kỳ vọng thêm |
|---|---|
| "mua váy cho bé Na ở Aeon 450k" | chi 450000, `mua-sam`, forWho `c1`, place "Aeon" |
| "đóng học phí cho con 4tr5" | `con-cai`, forWho `'child?'` (có 2 con), amount 4500000 |
| "biếu mẹ 2 triệu" | chi, forWho `m1`, hạng mục `hieu-hi` |
| "mẹ cho 2 triệu" | **thu** `duoc-cho`, forWho null |
| "đi chợ Winmart 320k" | `di-cho`, place "Winmart", forWho null (store điền 'ca-nha' theo mặc định) |
| "tiền internet 220k hằng tháng ngày 10" | `hoa-don`, repeat {freq:'month', day:10} |
| "đóng bảo hiểm nhân thọ mỗi năm 12 triệu" | `bao-hiem`, repeat {freq:'year'} |
| "ăn lẩu chia đôi với Lan 600k" | `an-uong`, split {people:2, names:['Lan'], mine:null} |
| "trả hộ chị Hà tiền taxi 150k" | `di-lai`, split {onBehalf:true} |
| "lỡ tay mua son 350k trên Shopee" | `mua-sam`, place "Shopee", necessityHint 'boc-dong', planned false |
| "cà phê Highlands 55k bằng tiền mặt" | place "Highlands", accountHint 'tien-mat' |
| "gửi tiết kiệm quỹ du học 5 triệu" | `tiet-kiem`, goalId của mục tiêu có title chứa "du học" |
| "#tet mua bánh chưng 300k" | tags ['tet'] |
| "tự thưởng đi spa 800k" | mood 'tu-thuong' |
| "phở 45k, gửi xe 5k" (parseEntries) | 2 khoản: 45000 `an-uong`, 5000 `di-lai` |

---

## 7. Danh sách tính năng (MoSCoW) & công sức

S ≈ ≤ 1 ngày · M ≈ 2–3 ngày · L ≈ 4–6 ngày (một kỹ sư). Cột "PWA không backend?" cho biết làm được ở 2A hay không.

| # | Tính năng | Mức | Công | PWA không backend? | Gói |
|---|---|---|---|---|---|
| 1 | Mô hình dữ liệu v2 + di chuyển v1 + API store | Must | L | Có | A |
| 2 | Parser v2 (forWho, place, repeat, tags, split, accountHint) | Must | L | Có | A |
| 3 | Thẻ xác nhận v2: viên chi tiết, 1 câu hỏi tùy chọn, 3 chế độ ghi | Must | M | Có | A |
| 4 | Học từ lần trước (rules) | Must | M | Có | A |
| 5 | Thành viên gia đình | Must | S | Có | B |
| 6 | Nhiều ví có số dư, chuyển ví, khớp số dư | Must | M | Có | A (store) + B (màn) |
| 7 | Khoản định kỳ + nhắc trong app + "Đã trả" 1 chạm | Must | M | Có | A (store, trang chủ) + B (màn) |
| 8 | Xuất nhắc hạn ra Lịch điện thoại (.ics) | Must | S | Có. Lịch của máy tự nhắc khi không mở app | B |
| 9 | Hồ sơ tài chính + % hoàn thiện + gợi ý theo ngữ cảnh | Must | M | Có | B (+A toast) |
| 10 | Khởi tạo nhanh mới | Must | M | Có | B |
| 11 | Nhiều mục tiêu có ưu tiên | Must | M | Có | B |
| 12 | Nợ, tài sản, bảo hiểm (nhập tay) | Must | M | Có | B |
| 13 | Phân tích I-1…I-15 + báo cáo v2 | Must | L | Có | C |
| 14 | Lịch sử: lọc theo trường mới, tìm kiếm mở rộng | Must | S | Có | C |
| 15 | Ngân sách theo hạng mục / thành viên / thẻ | Should | M | Có | B (màn) + A (checkLimit) + C (báo cáo) |
| 16 | Sửa hàng loạt + "Dọn sổ cuối tuần" | Should | M | Có | C |
| 17 | Chia tiền + khoản phải thu | Should | M | Có | A (+C hiển thị) |
| 18 | Ghi nhiều khoản trong 1 câu | Should | M | Có | A |
| 19 | Xuất CSV (mở bằng Excel, UTF-8 BOM) | Should | S | Có | C |
| 20 | Nhập sao kê CSV/Excel (.csv; .xlsx đọc bằng SheetJS tải lười từ CDN) | Should | L | Có | C |
| 21 | Chế độ tối | Should | S | Có | B |
| 22 | Nhắc sao lưu định kỳ + cảnh báo bộ nhớ | Should | S | Có | B |
| 23 | Thẻ đang bật (chuyến đi / sự kiện) | Could | S | Có | A |
| 24 | Dữ liệu mẫu khi khởi tạo | Could | S | Có | A (store) + B (nút) |
| 25 | Huy hiệu số trên biểu tượng app (`navigator.setAppBadge`) cho khoản quá hạn | Could | S | Có, chỉ khi đã cài app (iOS 16.4+, Chrome) | A |
| 26 | Lối tắt: thêm "Ghi bằng chữ" vào manifest; hướng dẫn Phím tắt iOS / Chạm mặt lưng mở `?action=voice` | Could | S | Có. **Widget màn hình chính thì PWA không làm được** | Lead |
| 27 | Thông báo tổng kết theo tần suất | Could | S | Một phần: thẻ "Tổng kết tuần đã sẵn sàng" khi mở app, kèm lịch nhắc .ics. **Thông báo đẩy thật cần máy chủ (2B)** | C (+B cài đặt) |
| 28 | Cuộn ngân sách dư sang tháng sau | Could | S | Có | A + C |
| 29 | Chuyển lưu trữ sang IndexedDB (localStorage giới hạn ~5MB ≈ 10 nghìn giao dịch) | Won't 2A → 2B | M | Có | — |
| 30 | **Sổ chung cả nhà** (mời thành viên, quyền xem/ghi, ghi đồng thời) | Won't 2A → 2B | L+ | **Không, cần backend (Supabase: auth, Postgres + RLS, realtime)** | — |
| 31 | Đồng bộ nhiều máy, sao lưu đám mây | Won't 2A → 2B | L | Không | — |
| 32 | Thông báo đẩy (Web Push) | Won't 2A → 2B | M | Không, cần máy chủ gửi | — |
| 33 | Hiểu giọng nói/câu dài bằng AI trên mây, trợ lý hỏi đáp | Won't 2A → 2C | L | Không | — |
| 34 | Liên kết ngân hàng tự động | Won't | — | Không (pháp lý, đối tác) | — |

**Chuẩn bị cho sổ chung ngay từ 2A:** `forWho`, `split`, `Member`, `bookId` và quy ước "mọi đọc ghi qua store" đã đủ để 2B chỉ thay lớp lưu trữ. Thêm `Member.userId` (null) và `Transaction.createdBy` (null) **ngay ở 2A** để không phải di chuyển dữ liệu lần nữa.

---

## 8. Màn hình & luồng (giai đoạn 2A)

**Nguyên tắc chung về độ thoáng** (theo phản hồi "nhiều thông tin quá, cần thoáng"):
- Mỗi màn **1 việc chính**, nằm ở 1/3 trên màn hình. Thông tin phụ dùng `<details>` hoặc "Xem thêm".
- Mỗi màn tối đa **1 biểu đồ** hiện sẵn. Mỗi thẻ tối đa **1 con số to**.
- Danh sách mặc định 3–5 dòng, kèm "Xem tất cả".
- Không hiện số 0 hay khối rỗng: thiếu dữ liệu thì ẩn khối, hoặc thay bằng 1 dòng gợi ý.
- Viên (pill) và chip dùng lại `.chip` của `base.css`. Kiểu mới đặt trong CSS của gói mình, tiền tố theo gói (`cap-`, `home-`, `pf-`, `rp-`).

### 8.1 Gói A — Thẻ xác nhận (`capture.js`)

Thứ tự từ trên xuống:
1. **Dải câu hỏi** (chỉ khi có): câu hỏi bắt buộc của bản 1, *hoặc* 1 câu tùy chọn (xem "Bộ chọn câu hỏi" ngay dưới) với chip và nút "Bỏ qua". Chọn xong thì dải tự biến mất, viên tương ứng sáng lên.
2. **Số tiền to** + nút gạt nhỏ Chi/Thu/Chuyển ở bên trái số tiền (chọn "Chuyển" thì hiện "Từ ví → Đến ví").
3. **Hạng mục:** 1 chip đang chọn + 3 hạng mục khả dĩ tiếp theo (theo điểm parser) + "Khác…" mở sheet lưới đầy đủ. *Bỏ lưới luôn hiện của bản 1.*
4. **Hàng viên chi tiết**, cuộn ngang được:
   `👧 Bé Na` · `🟢 Thiết yếu` · `🏪 Aeon` · `💳 Techcombank` · `🕒 Hôm nay 9:19` · `🔁 Hằng tháng` · `# tet`
   Viên có giá trị thì tô đậm, có ✨ nếu thuộc `auto`. Viên chưa có giá trị chỉ hiện tối đa 2 viên mờ dạng "+ Cho ai" (theo mức liên quan), còn lại nằm trong viên cuối "＋ Chi tiết" mở sheet đủ các trường: chi cho ai, mức cần thiết, cố định, dự định, nơi chi, thẻ, cảm xúc, chia tiền, mục tiêu.
   Chạm một viên thì mở picker nhỏ (sheet thấp) đúng cho trường đó.
5. **Ghi chú** 1 dòng.
6. **Dải hạn mức** 1 dòng: hũ hoặc ngân sách nặng nhất trong `checkLimit().limits`. Chạm để xem tất cả.
7. **Nút:** [Lưu] (chính) · [Lưu & ghi tiếp]. Câu gốc ("Bạn nói: …") chuyển xuống chữ nhỏ dưới cùng.

**Bộ chọn câu hỏi tùy chọn** — `pickQuestion(draft, ctx)` trả về câu đầu tiên thỏa điều kiện theo thứ tự sau, trong giới hạn của `captureMode` (nhanh 0 · cân bằng 1 · chi tiết 3, hỏi lần lượt):
1. `forWho` (điều kiện ở 3.1) · 2. dự định/ngẫu hứng (3.2) · 3. mức cần thiết khi hạng mục mơ hồ (3.2) · 4. lặp lại (3.4) · 5. cảm xúc (3.7).
Bỏ qua câu nào thì câu đó không hỏi lại cho cùng `noteKey` trong 30 ngày (`rules[key].skipped`).

**Sau khi lưu:** toast "Đã ghi 450.000đ · Mua sắm · Bé Na" + [Hoàn tác]. Nếu có gợi ý theo ngữ cảnh (4.4) thì toast thứ hai sau 3,5 giây, có nút hành động.

**Tiêu chí chấp nhận (A-capture):**
- AC1: câu "ăn phở 45k" với dữ liệu mới thì nói xong bấm Lưu ngay được: 2 chạm (mic + Lưu), không có câu hỏi bắt buộc.
- AC2: ở chế độ Cân bằng, không bao giờ có quá 1 câu hỏi tùy chọn. Ở chế độ Nhanh thì không có câu nào. Nút Lưu luôn bấm được khi đủ 3 trường bắt buộc.
- AC3: ghi "cà phê Highlands 55k" 2 lần, lần đầu chọn Mong muốn + Mình. Lần thứ 3 thẻ hiện sẵn `🟡 Mong muốn ✨` và `🙂 Mình ✨`, không hỏi gì.
- AC4: ở 390×844, chế độ Cân bằng, thẻ xác nhận hiển thị trọn (từ số tiền đến nút Lưu) không phải cuộn khi bàn phím đóng.
- AC5: câu có "hằng tháng ngày 10" thì sau khi Lưu, `store.recurrings()` có thêm 1 khoản đúng tên, số tiền, `day=10`, và giao dịch có `recurringId`.
- AC6: sửa giao dịch cũ (openEditor) hiện đủ viên theo dữ liệu đang có. Đổi viên thì trường đó bị xóa khỏi `auto`.
- AC7: VoiceOver/TalkBack đọc được từng viên dạng "Chi cho: Bé Na, nút".

### 8.2 Gói A — Trang chủ (`home.js`)

Thứ tự:
1. Lời chào 1 dòng nhỏ + ngày.
2. **Thẻ chính:** "Hôm nay có thể tiêu ~**320k**" (to) = (hạn mức hoặc thu nhập còn lại trong tháng − định kỳ chưa trả trong tháng) / số ngày còn lại. Dòng phụ: "Đã chi 8,4tr / 15tr tháng này" + thanh tiến độ. Chạm vào thì sang Báo cáo. Chưa có thu nhập lẫn hạn mức thì giữ lời mời nhập thu nhập của bản 1.
3. **Nút mic** (như bản 1) + hàng Gõ / Ảnh / Dán.
4. **Sắp đến hạn** (chỉ khi `store.upcoming({days: settings.reminders.daysBefore})` khác rỗng). Tối đa 2 dòng: "🎒 Học phí bé Na · 4,5tr · còn 2 ngày" [Đã trả] [⋯]. "Đã trả" gọi `logRecurring` (khoản `amountVaries` thì mở thẻ xác nhận điền sẵn). Menu ⋯ gồm "Bỏ qua kỳ này" và "Sửa". Từ 3 khoản trở lên thì có "Xem tất cả (5)" → `#/recurring`.
5. **1 thẻ gợi ý duy nhất**, chọn theo thứ tự: tổng kết tuần/tháng đã sẵn sàng → "Dọn sổ: 6 khoản chưa có mức cần thiết" (khi ≥ 5) → hoàn thiện hồ sơ (4.4) → nhắc sao lưu (quá `backupEveryDays`). Có nút ✕ để ẩn.
6. **Gần đây:** 3 giao dịch + "Xem tất cả". Mỗi dòng hiện icon hạng mục, ghi chú, avatar nhỏ của `forWho` khi khác "Mình".
7. **Các hũ** chuyển thành 1 dòng thu gọn "Công thức Của tôi · 4/5 hũ ổn · 1 sắp chạm ›", chạm vào thì mở rộng (giữ code hũ bản 1 bên trong `<details>`).

**AC (A-home):** AC8 khoản định kỳ có hạn ngày mai hiện trong "Sắp đến hạn", bấm "Đã trả" thì tạo giao dịch và dòng biến mất ngay · AC9 không bao giờ có hơn 1 thẻ gợi ý · AC10 người dùng mới (chưa có dữ liệu) chỉ thấy lời chào, mic và một dòng hướng dẫn, không có khối rỗng · AC11 `store.runAutoLog()` chạy lúc khởi động không tạo trùng khi mở app nhiều lần trong ngày.

### 8.3 Gói B — Hồ sơ & Cài đặt

**Route mới** (Gói B thêm vào `ROUTES` trong `app.js`, chỉ đụng khối ROUTES và hàm áp theme):
`#/profile` → `views/profile.js` · `#/members` → `views/members.js` · `#/accounts` → `views/accounts.js` ·
`#/recurring` → `views/recurring.js` · `#/goals` → `views/goal-list.js` · `#/budgets` → `views/budgets.js`.
Tham số: `?new=1`, `?id=<id>`, `?relation=con`, `?fromTx=<txId>` (điền sẵn khoản định kỳ từ một giao dịch), `?section=debts|assets|insurance|incomes|habits|home`.

**Cài đặt (`settings.js`), sắp lại cho gọn:**
1. Thẻ đầu: **Hồ sơ tài chính**, vòng % hoàn thiện + "Còn thiếu: Ngày nhận lương" → `#/profile`.
2. Nhóm *Tiền của tôi:* Ví & tài khoản (tổng số dư) · Khoản định kỳ (số khoản, tổng/tháng) · Mục tiêu (số mục tiêu, ưu tiên 1).
3. Nhóm *Chi tiêu:* Công thức đang dùng · Hạn mức (số ngân sách) · Hạng mục · Thành viên.
4. Nhóm *Ghi chép:* Chế độ ghi (Nhanh / Cân bằng / Chi tiết, mỗi lựa chọn có 1 dòng mô tả) · Theo dõi cảm xúc (công tắc) · Hỏi "dự định hay ngẫu hứng" từ (số tiền) · Mức chi ngẫu hứng mong muốn (%).
5. Nhóm *Nhắc nhở & báo cáo:* báo trước mấy ngày · tổng kết ngày/tuần/tháng (như bản 1) · "Thêm tất cả nhắc vào Lịch" (.ics) · nhắc sao lưu.
6. Nhóm *Giao diện:* Chế độ tối (Tự động / Sáng / Tối).
7. *Bảo mật* (như bản 1) · *Dữ liệu:* Sao lưu · Khôi phục · **Nhập & xuất file** → `#/data` (màn của Gói C) · dung lượng đã dùng (`storageInfo`) · Xóa toàn bộ.
Mục *Nguồn tiền* của bản 1 bỏ đi (đã thay bằng Ví & tài khoản).

**Hồ sơ tài chính (`profile.js`):** thanh % ở đầu. Danh sách các mục ở 4.1, mỗi dòng: icon · tên · tóm tắt 1 dòng ("2 nguồn · 32tr/tháng") hoặc "Chưa có, thêm để …" · dấu ✓. Chạm thì mở màn con hoặc sheet. Nợ, tài sản, bảo hiểm, thu nhập, nhà ở, thói quen, khẩu vị rủi ro là các **sheet trong profile.js**. Thành viên, ví, định kỳ, mục tiêu có màn riêng. Mục nợ/tài sản có lựa chọn "Tôi không có khoản nợ nào" để tính là đã hoàn thiện.

**Thành viên (`members.js`):** danh sách avatar emoji + tên + quan hệ + tuổi. Sheet sửa: tên gọi, quan hệ (chip), năm sinh, biệt danh (chip nhập, gợi ý sẵn "bé + tên"), emoji, màu. "Mình" không xóa được. Thành viên đã có giao dịch thì chỉ "Ẩn" (archive).
**AC12:** thêm "Bé Na" với biệt danh "na" thì câu "mua sữa cho na 300k" ra forWho đúng.

**Ví & tài khoản (`accounts.js`):** đầu màn là **tổng tiền có thể tiêu**. Danh sách nhóm theo loại, mỗi dòng có số dư (`store.balance`). Thẻ tín dụng hiện "Đã dùng 3,2tr / hạn mức 20tr · đến hạn 25/1". Sheet sửa: tên, loại, số dư hiện tại (lưu thành `openingBalance` + `openingDate` = hôm nay khi tạo mới), tính vào tiền tiêu được, quỹ dự phòng, các trường thẻ tín dụng. Nút **"Khớp số dư"**: nhập số dư thật → `adjustBalance`. Nút **"Chuyển tiền"** → sheet `transfer`. Kéo để sắp xếp.
**AC13:** ví mới số dư 5tr, ghi chi 200k từ ví đó thì danh sách hiện 4,8tr. Chuyển 1tr sang ví khác thì tổng tiền tiêu được không đổi.

**Khoản định kỳ (`recurring.js`):** đầu màn là "Mỗi tháng cố định chi ~**12,4tr**, thu ~32tr" (quy đổi tháng: quý/3, năm/12). Hai tab nhỏ [Sắp tới] (theo `upcoming({days: 31})`) và [Tất cả] (nhóm Hóa đơn / Đăng ký / Bảo hiểm / Trả nợ / Thu nhập). Sheet sửa: tên, chi/thu, số tiền (+ "số tiền thay đổi mỗi kỳ"), hạng mục, ví, chi cho ai, chu kỳ, ngày, bắt đầu/kết thúc, báo trước, cách ghi (Hỏi tôi / Tự ghi / Chỉ để dự báo). Riêng khoản đăng ký có thêm "Mức dùng". Nút "Thêm vào Lịch điện thoại" tải `store.icsFor([id])` dưới tên `jingle-nhac-han.ics`.
**AC14:** tạo "Học phí" 4,5tr ngày 10 hằng tháng thì file .ics có `RRULE:FREQ=MONTHLY;BYMONTHDAY=10` và `VALARM` `TRIGGER:-P2D`, mở được trong Lịch iOS và Google Calendar.
**AC15:** `?fromTx=<id>` điền sẵn tên, số tiền, hạng mục, ngày từ giao dịch đó.

**Mục tiêu (`goal-list.js` + `goals.js`):** danh sách thẻ theo ưu tiên, mỗi thẻ: icon, tên, vòng %, "Cần 7,1tr/tháng · đúng nhịp ✓ / chậm 9 tháng". Kéo thả hoặc nút ↑↓ đổi ưu tiên (`reorderGoals`). Thêm mục tiêu dùng lại `goalFieldsHTML` và `planGoal` của bản 1, thêm loại "Trả nợ" (chọn Debt) và "Tự tạo" (tên, số tiền, hạn). Chi tiết mục tiêu: con số cần mỗi tháng, đã có, liên kết ví/tài sản (chip chọn), lịch sử đóng góp (giao dịch có goalId). Mục "Xem phân tích" dẫn tới `#/reports?dim=goals`.
**`goals.js` thêm (hợp đồng cho Gói C):**
```js
export function monthsToReach(rate, target, pmt, pv = 0) → number|Infinity   // số tháng nhỏ nhất để fv ≥ target
export function suggestBudgets({ habits, members, monthlyIncome, actuals? }) → [{ scope:'category', refId, amount, why }]
export const RISK_RETURN = { 'than-trong': 5, 'can-bang': 7, 'mao-hiem': 9 } // % năm, giả định tham khảo
```
Giữ nguyên chữ ký mọi hàm đang export.

**Hạn mức (`budgets.js`):** đầu màn là tổng hạn mức / thu nhập. Danh sách: hạng mục, thành viên, thẻ, mỗi dòng có thanh tiến độ tháng này (`store.budgetStatus`). Nút "Gợi ý từ thói quen" chạy `suggestBudgets`, hiện danh sách tick chọn rồi lưu. Công thức (hũ) vẫn nằm ở `formulas.js`. Màn này ghi rõ: "Hũ chia theo %, hạn mức đặt trần cho từng mục, dùng cùng lúc được."

**Khởi tạo (`onboarding.js`):** theo 4.2.
**Chế độ tối:** `tokens.css` thêm khối `:root[data-theme="dark"]` và `@media (prefers-color-scheme: dark) { :root[data-theme="auto"] … }` (Gói B được sửa `tokens.css` đúng phần này). `app.js` đặt `document.documentElement.dataset.theme` lúc khởi động và khi `settings.theme` đổi.

**AC (B) bổ sung:** AC16 khởi tạo bấm "Để sau" mọi bước ≤ 30 giây, xong vẫn ghi được · AC17 điền bước 6 với 3 khoản cố định thì tạo đúng 3 `Recurring` · AC18 % hoàn thiện tăng ngay khi thêm mục, khớp bảng trọng số 4.1 · AC19 chế độ tối không còn màu cứng nào lộ nền trắng (rà mọi màn) · AC20 người dùng v1 nâng cấp vẫn thấy mục tiêu cũ trong "Mục tiêu" ở ưu tiên 1.

### 8.4 Gói C — Phân tích & Báo cáo

**`analysis.js`, API mới** (hàm cũ giữ nguyên chữ ký, chỉ nâng cấp bên trong để dùng `effectiveAmount` và bỏ qua chuyển ví):
```js
byMember({ store, from, to }) → [{ id, name, icon, amount, pct, topCategoryId }]
byNecessity({ store, from, to }) → { 'thiet-yeu', 'nen-co', 'mong-muon', 'boc-dong', unknown, coverage }
fixedFlex({ store, from, to }) → { fixed, flexible, fixedPctIncome }
byPlace({ store, from, to, limit = 5 }) → [{ place, amount, count }]
cashflow({ store, now, days = 30 }) → { start, series: [{ date, balance }], low: { date, balance }, events: [{ date, label, amount }] }
emergencyMonths({ store, now }) → { months, fund, monthlyEssential, target: 3|6 }
goalProgress({ store, now }) → [{ goal, saved, pct, needMonthly, avgMonthly, onTrack, delayMonths }]
whatIf({ store, now, cutMonthly, goalId }) → { months0, months1, saved: months0 - months1, date0, date1 }
detectRecurring({ store, now }) → [{ key, label, amount, freq, txIds }]
moodStats({ store, from, to }) → [{ mood, avg, count, ratioVsNormal }]
coverage({ store, from, to }) → { necessity, forWho, place, overall }
childCosts({ store, now, months = 6 }) → [{ member, age, monthlyAvg, trendPct, topCategories, milestone? }]
insights({ store, now, period })  // trả thêm I-1…I-15, mỗi cái có id + priority + action
```

**Báo cáo (`reports.js`), một việc chính là "hiểu tiền đi đâu và nên làm gì":**
1. Thanh chọn kỳ (như bản 1).
2. **Câu kết luận** 1–2 dòng, lấy từ insight có priority cao nhất. Ví dụ: "Tháng này chi 14,2tr, giữ lại 18%. Điều nên chú ý nhất: khoản ngẫu hứng tăng."
3. **Một biểu đồ donut** + dải chọn chiều: [Hạng mục] [Người] [Mức cần thiết] [Nơi chi]. Chiều không đủ dữ liệu (cov < 30%) thì vẫn hiện nhưng có câu "Gắn thêm để xem" kèm nút. Chạm lát donut → `#/history?...` lọc đúng.
4. **3 gợi ý hàng đầu** (insight + suggestCuts gộp lại, sắp theo priority). "Xem thêm N gợi ý" mở danh sách đầy đủ.
5. `<details>` **30 ngày tới** (chỉ khi kỳ là tháng hiện tại): đường số dư (`trendLine` 1 đường) + danh sách sự kiện tối đa 5.
6. `<details>` **Tài sản & mục tiêu:** tài sản ròng (con số + so tháng trước), quỹ dự phòng N tháng, danh sách tiến độ mục tiêu, what-if.
7. `<details>` **So với chuẩn tham khảo** (như bản 1 + chỉ tiêu trả nợ).
8. Chân trang: "Độ chi tiết dữ liệu 72%" (chạm vào → `#/history?review=1`), nút Chia sẻ (như bản 1).
Tham số mới: `?dim=cat|member|necessity|place|goals`.

**`charts.js`:** thêm `ring(pct, { size, label })` (vòng tiến độ cho mục tiêu và % hồ sơ, Gói B import dùng), `stackBar(parts)` (thanh ngang chia mức cần thiết), `trendLine` nhận một đường với vùng tô dưới 0 màu cảnh báo. Chữ ký các hàm cũ giữ nguyên.

**Lịch sử (`history.js`):**
- Bộ lọc mới ở hàng chip thu gọn "Lọc ▾": ví, chi cho ai, mức cần thiết, nơi chi, thẻ, "thiếu thông tin". Nhận params `member, necessity, place, tag, account, missing, review`.
- Mỗi dòng hiện avatar `forWho` (khi khác Mình) và chấm màu mức cần thiết.
- **Chọn nhiều** (nhấn giữ một dòng) → thanh dưới: [Cho ai] [Mức cần thiết] [Hạng mục] [Thẻ] [Xóa] → `store.updateTransactions`.
- **Dọn sổ** (`?review=1`): từng thẻ một, mỗi thẻ là 1 giao dịch thiếu thông tin, chip 1 chạm cho trường thiếu, chọn xong tự sang thẻ kế. Có [Bỏ qua] và tiến độ "3/14". Xong hết thì "Sổ đã gọn 🎉 Độ chi tiết 72% → 91%".

**Nhập & xuất (`views/data.js` + `js/io.js`, route `#/data`, Gói B thêm route):**
- **Xuất CSV:** chọn khoảng ngày → file `jingle-YYYYMMDD.csv`, UTF-8 có BOM, dấu phẩy, cột: Ngày, Giờ, Loại, Số tiền, Phần của tôi, Hạng mục, Ghi chú, Ví, Chi cho, Mức cần thiết, Cố định, Nơi chi, Thẻ, Định kỳ.
- **Nhập sao kê:** chọn file .csv (hoặc .xlsx, khi đó tải SheetJS từ CDN). Bước 1 xem 5 dòng đầu. Bước 2 ghép cột (Ngày, Mô tả, Ghi nợ/Chi, Ghi có/Thu, hoặc một cột Số tiền có dấu), app đoán sẵn theo tên cột tiếng Việt và tiếng Anh. Bước 3 chọn ví đích. Bước 4 xem trước, mỗi dòng chạy `parseEntry(mô tả)` + `suggestFor`, bỏ tick được dòng không muốn. Lưu bằng `addTransactions` với `importRef = hash(ngày|số tiền|mô tả)` để chống trùng. Ghép cột lưu theo "mẫu ngân hàng" để lần sau tự áp.
- **AC21:** nhập cùng một file 2 lần không tạo trùng · **AC22:** file CSV xuất ra mở bằng Excel thấy đúng dấu tiếng Việt · **AC23:** `io.parseCSV` xử lý được trường có dấu phẩy trong ngoặc kép và dòng trống (có unit test).

**AC (C) bổ sung:** AC24 với fixture v2, `byMember` cộng lại bằng tổng chi (cộng nhóm 'ca-nha' và nhóm chưa rõ) · AC25 `whatIf` khớp tính tay ±1 tháng ở 3 ca test · AC26 `cashflow` không tính hai lần một khoản định kỳ đã ghi trong tháng · AC27 báo cáo kỳ tháng hiện sẵn đúng 1 biểu đồ và ≤ 3 gợi ý trước khi bấm "Xem thêm" · AC28 sửa hàng loạt 20 khoản chỉ gọi `persist` 1 lần · AC29 khoản `split` chỉ tính `mine` vào chi ăn uống.

---

## 9. Phân gói, sở hữu file & phối hợp

| Gói | Sở hữu file (chỉ gói này sửa) | Phụ thuộc vào |
|---|---|---|
| **A — Ghi nhận & Trang chủ** | `js/store.js`, `js/parser.js`, `js/voice.js`, `js/views/capture.js`, `js/views/home.js`, `js/data/presets.js`, `css/home.css`, `tests/parser.test.mjs`, `tests/store.test.mjs` (mới), `tests/fixtures/*` | — |
| **B — Hồ sơ & Cài đặt** | `js/views/onboarding.js`, `settings.js`, `formulas.js`, `js/goals.js`, các view mới `profile.js`, `members.js`, `accounts.js`, `recurring.js`, `goal-list.js`, `budgets.js`, `css/settings.css`, phần dark mode trong `css/tokens.css`, khối ROUTES + theme trong `js/app.js`, `tests/goals.test.mjs` | store v2 (A), `charts.ring` (C) |
| **C — Phân tích & Báo cáo** | `js/analysis.js`, `js/charts.js`, `js/io.js` (mới), `js/views/reports.js`, `history.js`, `data.js` (mới), `css/reports.css`, `tests/analysis.test.mjs`, `tests/io.test.mjs` (mới) | store v2 (A), `goals.monthsToReach` (B) |
| **Lead (tích hợp cuối)** | `index.html`, `sw.js` (thêm file mới vào `SHELL`, đổi `VERSION` → `jingle-v2.0.0`), `manifest.webmanifest`, `css/base.css`, `js/ui.js`, `README.md`, `docs/PLAN.md` | cả 3 |

**Lịch phối hợp:**
- **Ngày 1:** A đẩy khung store v2 (đủ hàm, đúng kiểu, dữ liệu thật cho members/accounts/recurrings/goals, các hàm tính toán có thể còn đơn giản), `presets.js` mới và `fixtures/state-v2.json`. B đẩy chữ ký `monthsToReach`. C đẩy chữ ký `ring`. Bên nào chưa có hàm của bên kia thì viết **dự phòng tại chỗ** (`typeof store.upcoming === 'function' ? … : []`), giống cách `capture.js` bản 1 dự phòng parser.
- **Giữa đợt:** mỗi gói chạy test của mình cộng `node tests/parser.test.mjs` (giữ xanh).
- **Cuối đợt:** Lead gộp, chạy toàn bộ test, rà AC1–AC29 trên iPhone (Safari, PWA đã cài) và Android Chrome, cập nhật `sw.js` và README.
- **Không gói nào sửa file của gói khác.** Cần thứ gì thì ghi đề xuất trong báo cáo cuối gói.

**Ghi chú kỹ thuật chung:**
- Mọi chữ hiển thị là tiếng Việt có dấu. Tiền dùng `format.money / moneyShort`. Không `alert/confirm`.
- Ngày tháng tính theo giờ máy, chuỗi `'YYYY-MM-DD'`. Ngày 31 với tháng ngắn thì lấy ngày cuối tháng. 29/2 với năm thường thì lấy 28/2.
- `effectiveAmount` là nguồn sự thật duy nhất cho số tiền chi tiêu trong mọi phân tích.
- Hiệu năng: với 5.000 giao dịch, mở trang chủ < 150ms và báo cáo tháng < 300ms trên iPhone 12. C cache theo `(from, to, state version counter)`; A tăng `state.rev` mỗi lần persist.

---

## 10. Nguồn tham khảo

- Sổ Thu Chi MISA trên App Store VN: https://apps.apple.com/vn/app/s%E1%BB%95-thu-chi-misa-qu%E1%BA%A3n-l%C3%BD-ti%E1%BB%81n/id865818973?l=vi
- MoMo – Quản lý chi tiêu: https://www.momo.vn/tai-chinh/quan-ly-chi-tieu
- MoMo – so sánh app quản lý chi tiêu 2026 (bài của MoMo, có thể thiên vị): https://www.momo.vn/tai-chinh/blog/app-quan-ly-chi-tieu-5166
- Money Lover – mô tả và tính năng: https://justuseapp.com/en/app/486312413/money-lover-expense-manager/reviews
- Money Lover – tổng hợp phản hồi Google Play (mẫu nhỏ): https://kimola.com/reports/unlock-insights-with-our-money-lover-feedback-analysis-report-google-play-en-144753
- Copilot Money – đánh giá (The Penny Hoarder): https://www.thepennyhoarder.com/budgeting/budgeting-copilot-money-review/
- YNAB – phương pháp: https://ynab.com/method
- Monarch Money – đánh giá (NerdWallet): https://www.nerdwallet.com/finance/learn/monarch-money-app-review
- Cleo – đánh giá (The Penny Hoarder): https://www.thepennyhoarder.com/budgeting/cleo-app-review/
- Rocket Money – tổng hợp đánh giá: https://usa.inquirer.net/166883/rocket-money-reviews-and-ratings
- Spendee – các vấn đề người dùng gặp (blog đối thủ, chưa kiểm chứng): https://pocketclear.app/blog/spendee-problems.html
- VoiceSpend AI Expense Tracker (app ghi bằng giọng nói): https://apps.apple.com/app/id6761558119
