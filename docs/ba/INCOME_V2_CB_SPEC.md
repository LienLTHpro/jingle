# Kipi: Đặc tả thu nhập V2: thưởng đúng tháng nhận, thu nhập nền, thu đầu tư

> Nhóm phân tích (HR C&B · hoạch định tài chính cá nhân CFP · kế toán gia đình · BA sản phẩm), 26/12/2026.
> Đầu vào: phản hồi chị Li: "Thưởng nhận cuối quý, nửa năm hoặc cuối năm tùy nơi, không cố định. Chia 12 tháng là không đúng thực tế vì tiền về vào một thời điểm. Ngoài lương còn thưởng doanh thu, chứng khoán, lãi ngân hàng, lợi nhuận kinh doanh… Làm sao để dòng tiền đúng nhất, app dễ dùng mà vẫn đủ."
> Nối tiếp `INCOME_SCHEDULE_SPEC.md` (gọi tắt **S1**). Chỉ ghi phần **thay đổi**. Không đổi OCR, nhận diện giọng nói; parser chỉ thêm nhận diện loại thu.
> **Lưu ý:** mọi con số là ví dụ minh họa để kiểm thử, dựa trên thông lệ phổ biến tại doanh nghiệp Việt Nam. **Không phải tư vấn tài chính, thuế hay pháp lý.**

---

## 0. Hiện trạng đã xác minh (code ngày 26/12/2026)

| # | Vấn đề | Bằng chứng |
|---|---|---|
| H1 | Thẻ tổng ở khởi tạo ghi **"Thu nhập tháng (quy đều) ~48,8tr"**, dòng phụ "…45tr/năm, **đã chia đều 12 tháng**". | `onboarding.js:758-763` (`incSummaryHTML`, `t.avg`) |
| H2 | Hồ sơ → Thu nhập: số to là `monthlyIncome()` tính đều, ghi "Đã chia đều ra 12 tháng". Dòng Hồ sơ, màn Định kỳ cũng hiện "~48,8tr/tháng". | `profile.js:210, 224-225, 117`; `recurring.js:221, 276` |
| H3 | **"Hôm nay có thể tiêu"** lấy `base = max(monthlyIncome(), incomeLogged)`. `monthlyIncome()` mặc định `'avg'` = Σ `perMonth` nên **thưởng bị chia vào mọi tháng**. Tháng thưởng về thì `incomeLogged` (gồm cả thưởng) đẩy base lên **70tr**, tức cả khoản thưởng bị coi là tiền tiêu trong tháng. | `store.js:1774-1778`, `store.js:387-399` |
| H4 | `settings.monthlyIncome` (mirror = tính đều) là mặc định của `budgetFor` → hũ theo %, gợi ý hạn mức, mục tiêu, công thức đều dựa trên số đã chia đều. | `store.js:383, 1681`; `budgets.js:28, 98`; `goal-list.js:30`; `onboarding.js:304, 527, 1258` |
| H5 | `forecast12` **đã đặt khoản thu đúng tháng** (dùng `dueDates`), nhưng không có khái niệm *mức chắc chắn*: kịch bản thận trọng vẫn cộng thưởng (chỉ đổi sang `amountMin` nếu có). Chưa có kịch bản lạc quan. | `analysis.js:705-713` |
| H6 | Loại thu nhập chỉ có 1 loại "Thưởng (Tết, quý, dự án)" và 1 loại "Lãi, cổ tức". Không phân biệt thưởng quý, nửa năm, KPI, hoa hồng, lãi tiết kiệm, cổ tức, lãi chứng khoán đã chốt. | `presets.js:260-272` |
| H7 | Tài sản "Tiền gửi kỳ hạn" chỉ có `value`. Không có lãi suất, kỳ hạn, ngày đáo hạn, nên không dự báo được lãi. | `profile.js:13, 335-351`; `store.js:1514` |
| H8 | Parser nhận đúng loại *thu* và hạng mục, nhưng không trả loại thu (thưởng quý, cổ tức…). **"Sổ tiết kiệm đáo hạn 512 triệu" bị hiểu là để dành 512tr** (sai: gốc là tiền chuyển về ví, chỉ phần lãi là thu nhập). | Chạy `parseEntry` ngày 26/12/2026: `thưởng quý→luong`, `lãi tiết kiệm→dau-tu-thu`, `bán cổ phiếu lãi→dau-tu-thu`, `cổ tức FPT→dau-tu-thu`, `đáo hạn 512tr→de-danh` |
| H9 | Khi khoản thu thực nhận khác dự kiến, hoặc thưởng không về đúng tháng, app không hỏi lại và không chỉnh ước tính kỳ sau. | `store.js:1336` (khớp xong không làm gì thêm) |

Giữ nguyên từ S1: khuôn `Schedule`, `schedule.js`, khớp nguồn `matchIncomeDue`, lịch năm, cảnh báo sớm, gói khoản định kỳ.

---

## 1. Phân loại thu nhập (góc nhìn C&B + CFP)

### 1.1 Ba trục cho mỗi khoản thu
- **Tính chất** `nature` (suy ra từ loại, không lưu): **cố định** (số tiền và ngày gần như không đổi) · **biến động** (có đều đặn nhưng số tiền lên xuống) · **bất định** (không biết trước có hay không, bao nhiêu).
- **Mức chắc chắn** `certainty` (người dùng chọn, có mặc định theo loại): **Chắc chắn** (ghi trong hợp đồng lao động/quy chế lương, hợp đồng thuê, sổ tiết kiệm) · **Dự kiến** (thường có, nhưng phụ thuộc kết quả kinh doanh hoặc đánh giá) · **Chưa chắc** (có thể không có).
- **Vào ngân sách hằng tháng?** `inBase`: chỉ khoản **hằng tháng + chắc chắn + loại cho phép** mới vào **thu nhập nền**. Mọi khoản khác về đúng tháng nhận và được gợi ý phân bổ (§2.4).

> Căn cứ C&B: theo Bộ luật Lao động 2019 (Điều 104), thưởng do doanh nghiệp quyết định dựa trên kết quả kinh doanh và mức độ hoàn thành công việc. Vì vậy **mọi loại thưởng mặc định là "Dự kiến"**. Người dùng chọn "Chắc chắn" khi thưởng đã ghi trong hợp đồng hoặc quy chế lương.

### 1.2 Bảng loại thu nhập (`INCOME_KINDS` V2)

Cột **Nền**: ✓ = mặc định `inBase: true`; ◐ = chỉ phần *thấp nhất* (`amountMin`) vào nền khi người dùng bật; ✗ = không vào nền.

| Nhóm | `incomeKind` | Tên hiện | Tính chất | Người dùng biết số tiền / thời điểm thế nào | Lịch mặc định (tầng nhanh) | Cách app dự báo | Chắc chắn (mặc định) | Nền |
|---|---|---|---|---|---|---|---|---|
| **Lương** | `luong` | Lương | cố định | Phiếu lương, ngày trả theo quy chế (thường ngày 5–10) | Hằng tháng, ngày 5 | Đúng số, đúng ngày | Chắc chắn | ✓ |
| | `luong` + lịch `twice` | Lương 2 kỳ (tạm ứng + quyết toán) | cố định | Tạm ứng giữa tháng, phần còn lại cuối tháng (hay gặp ở nhà máy, bán lẻ) | 2 lần/tháng · 15 và 30, **mỗi kỳ một số tiền** (`dayAmounts`) | Mỗi kỳ đúng số của kỳ đó | Chắc chắn | ✓ |
| | `phu-cap` | Phụ cấp | cố định | Ăn trưa, xăng xe, điện thoại; thường trả cùng lương | Hằng tháng, theo lương | Như lương | Chắc chắn | ✓ |
| **Thưởng** | `luong-13` | Lương tháng 13 | cố định về số, không bắt buộc về luật | Quy chế: thường bằng 1 tháng lương, trả cùng lương T12 hoặc trước Tết | Theo tháng: **tháng trước Tết** (2027: T1) · chip T12/T1/T2 | Đúng tháng nhận, số = N tháng lương | Dự kiến | ✗ |
| | `thuong-tet` | Thưởng Tết | biến động | Công bố gần Tết | Theo tháng: tháng trước Tết | Đúng tháng | Dự kiến | ✗ |
| | `thuong-quy` | Thưởng quý | biến động | Sau khi chốt kết quả quý | Theo tháng: **[3, 6, 9, 12]** (cuối quý) · chip "Tháng sau quý" [1, 4, 7, 10] | Đúng 4 tháng; số = ước tính, cập nhật theo lần nhận gần nhất | Dự kiến | ✗ |
| | `thuong-nua-nam` | Thưởng nửa năm | biến động | Sau đánh giá 6 tháng | Theo tháng: [6, 12] · chip [7, 1] | Như trên | Dự kiến | ✗ |
| | `thuong-kpi` | Thưởng KPI / hiệu suất năm | biến động | Sau đánh giá năm (thường quý 1 năm sau) | Hằng năm: **hỏi tháng**, gợi ý T3 | Đúng tháng; số = ước tính hoặc % lương năm | Dự kiến | ✗ |
| | `thuong-du-an` | Thưởng dự án | bất định | Khi dự án nghiệm thu | Một lần: hỏi tháng | Một lần | Chưa chắc | ✗ |
| | `hoa-hong` | Thưởng doanh số, hoa hồng | biến động | Theo doanh số; thường trả tháng sau | Hằng tháng, ngày 10 · dao động bật | **Trung bình 3–6 lần thực nhận gần nhất**; thận trọng = mức thấp nhất | Dự kiến | ◐ |
| | `thuong` (cũ) | Thưởng khác | biến động | | Theo tháng: hỏi tháng | Đúng tháng | Dự kiến | ✗ |
| **Đầu tư & tiết kiệm** | `lai-tiet-kiem` | Lãi tiết kiệm | cố định | Sổ: số gửi, lãi suất, kỳ hạn, ngày gửi | **Không nhập tay: sinh từ sổ tiết kiệm** (§3.4) | Lãi = gốc × lãi suất × kỳ hạn/12, về **tháng đáo hạn** (hoặc hằng tháng nếu lĩnh lãi hằng tháng) | Chắc chắn | ✗ (bật được) |
| | `co-tuc` | Cổ tức | bất định | Doanh nghiệp công bố sau đại hội cổ đông; tiền mặt thường 1–2 lần/năm | Hằng năm: **hỏi tháng**, gợi ý T5–T9 | Đúng tháng; số nhập sau thuế | Chưa chắc | ✗ |
| | `trai-phieu` | Lãi trái phiếu, chứng chỉ quỹ chia lãi | cố định | Lịch trả lãi (coupon) ghi trên trái phiếu | Mỗi kỳ (6 tháng) hoặc hằng năm: hỏi tháng | Đúng kỳ | Chắc chắn | ✗ |
| | `lai-dau-tu` | Lãi chứng khoán, coin đã chốt | bất định | Chỉ biết khi **bán xong** | **Không có lịch.** Chỉ ghi khi thực nhận | **Không dự báo.** Lãi chưa chốt không tính (§2.1 f) | Chưa chắc | ✗ |
| | `lai-co-tuc` (cũ) | Lãi, cổ tức | | | | Migrate sang `co-tuc` hoặc `lai-tiet-kiem` (§4.4) | | |
| **Kinh doanh & khác** | `kinh-doanh` | Lợi nhuận kinh doanh | biến động | Nhập **phần lợi nhuận rút về gia đình**, không phải doanh thu | Hằng tháng, cuối tháng · dao động bật | Trung bình 3–6 tháng thực nhận; thận trọng = thấp nhất | Dự kiến | ◐ |
| | `lam-them` | Làm thêm, freelance | biến động | Theo hợp đồng hoặc việc | Hằng tháng ngày 20, hoặc Một lần | Như kinh doanh | Dự kiến | ◐ |
| | `cho-thue` | Cho thuê nhà | cố định | Hợp đồng thuê; có nơi thu 3 tháng/lần. **Tiền cọc không phải thu nhập** | Hằng tháng ngày 1 · chip Hằng quý | Đúng số, đúng kỳ | Chắc chắn | ✓ |
| | `luong-huu` | Lương hưu | cố định | Bảo hiểm xã hội chi đầu tháng | Hằng tháng, ngày 5 | Đúng số | Chắc chắn | ✓ |
| | `duoc-cho` | Con, bố mẹ cho | cố định / bất định | Thỏa thuận trong nhà | Hằng tháng ngày 1, hoặc Một lần | Đúng kỳ | Chắc chắn nếu hằng tháng, Chưa chắc nếu một lần | ✓ nếu hằng tháng |
| | `khac` | Khác | | | Một lần | | Chưa chắc | ✗ |

Mỗi mục trong `presets.js` thêm: `group: 'luong'|'thuong'|'dau-tu'|'kinh-doanh'`, `nature`, `certainty`, `inBase: true|false|'floor'`, `basis` mặc định, `askMonth: boolean`, `hint` (1 câu). `thuong`, `lai-co-tuc` thêm `hidden: true` (dữ liệu cũ vẫn hiển thị nhưng không có trong lưới chọn).

**Gợi ý C&B hiện dưới ô số tiền của thưởng** (`hint`): "Tháng nhận thưởng thường bị khấu trừ thuế thu nhập cá nhân nhiều hơn nên thực nhận có thể thấp hơn đáng kể. Nhập số về tài khoản, gần đúng là được." Không tính thuế.

---

## 2. Nguyên tắc dòng tiền đúng nhất

### 2.1 Sáu nguyên tắc
- **(a) Đúng tháng nhận.** Mọi dự báo, lịch năm, "Tháng này", báo cáo đặt khoản thu vào **tháng có hạn nhận** (`dueDates`). **Không còn giao diện nào hiển thị thu nhập "quy đều" hoặc "chia đều 12 tháng".** `perMonth` vẫn dùng cho khoản *chi* cố định (tính đều chi phí là hợp lý) và cho tổng năm.
- **(b) Thu nhập nền và thu thêm tách nhau.** **Thu nhập nền** = cơ sở duy nhất cho ngân sách hằng tháng: "Hôm nay có thể tiêu", hũ theo %, gợi ý hạn mức, công thức, phần để dành mỗi tháng của mục tiêu. Thưởng và các khoản thu thêm **không vào ngân sách tháng**. Khi tiền về, Kipi gợi ý phân bổ (§2.4).
- **(c) Ba kịch bản.** Thận trọng / Thường / Lạc quan, số tiền theo bảng 2.3.
- **(d) Thu biến động** (hoa hồng, kinh doanh, làm thêm): kịch bản Thường dùng **trung bình 3–6 lần thực nhận gần nhất** (cần ≥ 3 lần, không đủ thì dùng số người dùng nhập). Kịch bản Thận trọng dùng **mức thấp nhất** (`amountMin`, chưa có thì 0).
- **(e) Thực nhận khác dự kiến → cập nhật kỳ sau.** Thu biến động: trung bình tự chạy lại. Thưởng theo kỳ: lệch > 10% thì hỏi một chạm (§3.3). Quá hạn chưa về thì hỏi "Lùi / Kỳ này không có / Đã nhận".
- **(f) Thu đầu tư chưa chốt không tính.** Lãi chứng khoán, coin, chứng chỉ quỹ chưa bán không vào thu nhập, dự báo hay ngân sách. Chỉ ghi khi **tiền đã về** (bán có lãi, nhận cổ tức). Lỗ đã chốt **không phải chi tiêu** (§3.3).

### 2.2 Thu nhập nền: định nghĩa chính xác
```
inBaseOf(x) = x.active && chưa kết thúc && isMonthly(x)        // freq month interval 1 (kể cả twice) hoặc week
              && x.certainty === 'chac-chan'
              && (x.inBase ?? kindDefault(x.incomeKind).inBase) !== false
baseAmount(x) = (x.variable || kind.inBase === 'floor') ? (x.amountMin ?? 0) : perMonth(x)
incomeBase()  = Σ baseAmount(x) với inBaseOf(x)
```
- Loại ◐ (`hoa-hong`, `kinh-doanh`, `lam-them`): `inBase` mặc định `false`. Khi người dùng nhập `amountMin > 0`, form gợi ý một dòng: "Mỗi tháng ít nhất 2tr? **Tính 2tr này vào thu nhập nền**" [Có] → `inBase: true`, `certainty: 'chac-chan'` cho phần sàn. Phần trên sàn vẫn là thu thêm.
- `lai-tiet-kiem` lĩnh **hằng tháng**: `inBase` mặc định `false`. Có công tắc "Dùng lãi này để chi tiêu hằng tháng" (người nghỉ hưu sống bằng lãi thì bật).
- Dữ liệu cũ chỉ có 1 lương hằng tháng: `incomeBase() === monthlyIncome()` (test cũ giữ nguyên).

### 2.3 Số tiền theo kịch bản: `expectedAmount(x, due, scenario)` (nguồn duy nhất)

| `certainty` | Thận trọng `than-trong` | Thường `thuong` (mặc định) | Lạc quan `lac-quan` |
|---|---|---|---|
| Chắc chắn | `variable ? (amountMin ?? est) : est` | `est` | `amountMax ?? est` |
| Dự kiến | `amountMin ?? 0` | `est` | `amountMax ?? est` |
| Chưa chắc | 0 | 0 | `amountMax ?? est` |

- `est` = ước tính của kỳ: (1) thu biến động hằng tháng có ≥ 3 giao dịch khớp `incomeId` trong 6 tháng gần nhất → trung bình tối đa 6 lần gần nhất (`avgWindow` 3 hoặc 6, mặc định 6); (2) `basis: 'salary-months'` → `salaryMonths × amount của nguồn lương salaryRefId`; (3) lịch `twice` có `dayAmounts` → số của ngày đó; (4) còn lại `x.amount`.
- Thận trọng: chi dao động lấy `amountMax`, chi linh hoạt × 1,1 (giữ S1).
- Kịch bản chỉ ảnh hưởng **dự báo** (`forecast12`, `cashflow`, `calendar`, `monthPlan`). **Ngân sách hằng tháng luôn dùng thu nhập nền**, không phụ thuộc kịch bản.

### 2.4 Khi thu thêm về: gợi ý phân bổ
**Khoản thu thêm** (`isExtraIncomeTx(t)`): giao dịch thu thật, và một trong các điều kiện: khớp nguồn không thuộc nền · có `incomeKindHint` thuộc nhóm thưởng hoặc đầu tư · hạng mục `dau-tu-thu` · `t.extra === true` (người dùng đánh dấu). Lương khớp nguồn nền, hoặc thu `luong` không khớp và không có gợi ý thưởng, vẫn tính là thu nền (giữ test "chưa khai thu nhập nhưng đã ghi lương 25tr → base 25tr").

**Ngưỡng hiện thẻ phân bổ:** loại thưởng, lãi đáo hạn, cổ tức, lãi đầu tư: luôn hiện. Thu biến động hằng tháng (kinh doanh, hoa hồng): chỉ hiện khi phần vượt sàn trong tháng ≥ max(2tr, 10% thu nhập nền). Dưới ngưỡng thì cộng vào dòng "Thu thêm tháng này" và không hỏi.

**Thứ tự gợi ý** `suggestAllocation(amount, { now })` (CFP, thứ tự ưu tiên phổ biến):
1. **Khoản lớn sắp tới chưa đủ tiền**: tháng `tight` trong 3 tháng tới theo kịch bản **Thận trọng**, phần `unfunded` → "Quỹ khoản lớn" (`min(S, amount)`).
2. Phần còn lại R: **Để tiêu cho vui** = `round(20% × R)` (làm tròn 100.000đ, sửa được, tối đa 50%).
3. 80% còn lại theo thứ tự: **Quỹ dự phòng** (mục tiêu `quy-du-phong` đang chạy: phần còn thiếu) → **Nợ lãi cao** (`debts` có `ratePct ≥ 15`: dư nợ) → **Mục tiêu ưu tiên 1, 2…** (phần còn thiếu) → còn dư: "Để dành chung" (ví tiết kiệm mặc định).
- Mỗi dòng có lý do 1 câu, ví dụ: "Quỹ dự phòng còn thiếu 30tr để đủ 3 tháng chi thiết yếu."
- `allocateWindfall(txId, parts)`: mỗi phần tạo giao dịch `de-danh` (có `goalId`) hoặc `chuyen` sang ví tiết kiệm, gắn `fromTxId`. Phần "Để tiêu" ghi `state.spendBoost[ym] += x` và được cộng vào `spendPlan.limit` của tháng đó. Ghi `tx.allocation = { parts, at }`.
- "Để sau" → `tx.allocation = { deferred: true }`. Nhắc lại 1 lần sau 7 ngày. Không phân bổ thì tiền vẫn nằm trong ví, **không** cộng vào "có thể tiêu".

### 2.5 Định nghĩa lại các con số hiển thị

| Con số | Định nghĩa mới | Ở đâu |
|---|---|---|
| **Thu nhập nền** | `incomeBase()` (§2.2) | Khởi tạo, Hồ sơ → Thu nhập (số to), dòng Hồ sơ, Cài đặt, màn Định kỳ ("55% thu nhập nền") |
| **Thu nhập tháng (tháng ym)** | `monthIncome(ym).expected` = nền + thu thêm có hạn trong tháng (kịch bản Thường). Hiện dạng "Thu tháng 1 dự kiến **94tr** (nền 45tr + thêm 49tr)" | Thẻ "Tháng này", Báo cáo 12 tháng |
| **Thưởng & thu khác dự kiến/năm** | `incomeSummary().extrasYear` = Σ `expectedAmount(·,'thuong')` của nguồn không nền trong 12 tháng tới, kèm danh sách tháng có thu thêm không hằng tháng, và "~X/tháng" cho thu biến động | Khởi tạo, Hồ sơ |
| **Hôm nay có thể tiêu** | `spendPlan`: `base = max(incomeBase(), incomeLoggedBase)`. `incomeLoggedBase` = thu thật trong tháng **trừ** khoản thu thêm. `limit` (hũ hoặc thu nhập − mục tiêu) tính trên `base`, **cộng** `spendBoost[ym]` | Trang chủ |
| **Hũ theo %**, gợi ý hạn mức, công thức, "mỗi tháng cần để dành" | Tính trên `incomeBase()`. `settings.monthlyIncome` mirror = `incomeBase()` | Hũ, Ngân sách, Mục tiêu, Khởi tạo |
| Thu nhập bình quân năm | `monthlyIncome({mode:'avg'})` **chỉ còn nội bộ** (khả năng đạt mục tiêu dài hạn). Nếu cần hiện thì ghi "Cả năm dự kiến ~698tr", không ghi "/tháng" | `goals.js` (giữ), không hiện ở màn nào |

**Thẻ tổng ở khởi tạo và Hồ sơ** (thay "Thu nhập tháng (quy đều)"):
```
Thu nhập nền                                  ← nhãn 13px
~45tr/tháng                                   ← số to duy nhất
Thưởng & thu khác dự kiến 45tr/năm (T1, T2)   ← 13px ink-2
Không tính vào tiền chi hằng tháng. Khi về, Kipi gợi ý chia.   ← 12px ink-3
```
Chuỗi do một hàm tạo (`pf-kit.incomeSummaryText(sum)`): `Thu nhập nền ~{base}/tháng · Thưởng & thu khác dự kiến {extrasYear}/năm ({T…}{; kinh doanh ~X/tháng})`. Không có thu thêm thì bỏ vế sau. Có khoản "Chưa chắc" thì thêm "· chưa tính {Y} chưa chắc".

---

## 3. Nhập liệu: dễ dùng mà đủ ("2 tầng")

### 3.1 Tầng nhanh (khởi tạo và "+ Thêm nguồn thu")
Chỉ 3 thứ: **loại (chip) → số tiền → tháng/ngày nhận**. Mọi thứ khác lấy mặc định thông minh theo loại.

**Khởi tạo · bước Thu nhập**
- Hàng chip: **[💼 Lương của tôi]** · **[💑 Lương của {vợ/chồng}]** · **[🎁 Thưởng]** (thay "Thưởng Tết") · **[+ Nguồn khác]**.
- "Nguồn khác" mở lưới **chia 4 nhóm** có tiêu đề 13px: *Lương* (Phụ cấp, Lương 2 kỳ) · *Thưởng* · *Đầu tư & tiết kiệm* (Lãi tiết kiệm, Cổ tức, Trái phiếu) · *Kinh doanh & khác* (Kinh doanh, Làm thêm, Cho thuê, Lương hưu, Con/bố mẹ cho, Khác). `lai-dau-tu` không có trong lưới khởi tạo (ghi khi thực nhận).
- **Thẻ mở của Thưởng**:
  1. Chip loại thưởng (1 hàng cuộn ngang): **Lương 13 / Tết** · Quý · Nửa năm · KPI năm · Dự án · Hoa hồng. Mặc định Lương 13 / Tết.
  2. **Số tiền**: nếu người nhận đã có lương thì hiện chip **[½ tháng lương] [1 tháng lương] [1,5] [2] [Số khác]**. Chọn chip thì `basis:'salary-months'`, `salaryRefId`, `salaryMonths`, ô tiền tự điền (sửa được, sửa tay thì chuyển `basis:'fixed'`). Hoa hồng thì ô "Thường khoảng" + "Thấp nhất".
  3. **Tháng nhận** chip, chọn sẵn theo loại: Lương 13/Tết = tháng chứa (mùng 1 Tết − 10 ngày) theo `TET_DATES` (2027 → T1); Quý = T3·6·9·12 (chip phụ "Tháng sau quý" T1·4·7·10); Nửa năm = T6·12; KPI năm, Dự án = **chưa chọn, bắt buộc chạm**; Hoa hồng = "Hằng tháng · ngày 10".
  4. **Của ai** (khi có vợ/chồng): Tôi / {tên} / **Cả hai** (tạo 2 dòng; nếu chọn "N tháng lương" thì mỗi dòng tự tính theo lương của từng người).
  5. **Mức chắc chắn**: 1 hàng chip nhỏ **Chắc chắn · Dự kiến · Chưa chắc**, chọn sẵn theo loại, kèm 1 dòng gợi ý: "Ghi trong hợp đồng/quy chế lương thì chọn Chắc chắn".
- **Chip Lãi tiết kiệm** mở mini-form sổ tiết kiệm (4 ô: Số tiền gửi · Lãi suất %/năm · Kỳ hạn chip 1/3/6/12 tháng · Ngày gửi), tạo Tài sản + nguồn lãi (§3.4). Dòng xem trước: "Lãi ~12,5tr về 15/06/2027".
- **Cổ tức**: ô Mã/Tên (VD "FPT"), số tiền ước/năm, **tháng nhận bắt buộc chạm** (gợi ý T5–T9), mặc định Chưa chắc.
- Thẻ tổng và dòng dính đáy theo §2.5: `3 nguồn · nền 45tr/tháng · +45tr thưởng/năm`.
- **Kịch bản đo (AC-V11):** từ khi vào bước, có lương 2 người, thêm lương 13 cho cả hai = 1 tháng lương, T1, Chắc chắn: chạm [Thưởng] → [1 tháng lương] → [Cả hai] → [Chắc chắn] → [Xong] = **5 thao tác** (T1 đã chọn sẵn).

### 3.2 Tầng chi tiết (form đầy đủ `openIncomeForm`, sau "Thêm chi tiết")
Thứ tự: Loại (lưới 4 nhóm) → Của ai → Tên → **Số tiền** (chip cách tính: *Số tiền* / *Theo tháng lương* (N tháng, chọn nguồn lương) / *Trung bình thực nhận* (chỉ thu biến động, hiện "TB 6 lần gần nhất: 5,2tr")) → **Dao động** (Thấp nhất – Cao nhất) → **Lịch** (bộ chọn S1; lịch 2 lần/tháng thêm ô số tiền từng kỳ) → **Mức chắc chắn** → **Tính vào thu nhập nền** (công tắc; chỉ hiện với nguồn hằng tháng; tắt và khóa khi không đủ điều kiện §2.2, kèm lý do 1 dòng) → Ví nhận → `<details>` Bắt đầu/Kết thúc · Khi đến ngày · Báo trước · Số trước thuế (ghi chú) · Gắn tài sản (`linkedAssetId`, cho cổ tức/trái phiếu).
- Nguồn `lai-tiet-kiem` sinh từ sổ: form chỉ đọc số tiền và lịch, có nút "Sửa sổ tiết kiệm" mở form Tài sản.

### 3.3 Ghi khi thực nhận (giọng nói, gõ)
Parser thêm `incomeKindHint`, `ticker`, `principal` cho khoản thu. Không đổi phần nhận diện loại *thu/chi* đang đạt.

| Câu nói | Kết quả parser | Khớp / xử lý |
|---|---|---|
| "nhận thưởng quý 15 triệu" | thu 15tr · `luong` · hint `thuong-quy` | Khớp nguồn `thuong-quy` (± 30 ngày quanh hạn). Lệch dự kiến > 10% → hỏi (dưới bảng) |
| "lương tháng 13 của chồng 20 triệu" | thu 20tr · hint `luong-13` · forWho chồng | Khớp `luong-13` của chồng |
| "thưởng Tết 25 triệu" | hint `thuong-tet` | |
| "hoa hồng tháng này 7 triệu" | hint `hoa-hong` | Khớp `hoa-hong`; trung bình chạy lại |
| "tiền lời bán hàng online 4 triệu", "lợi nhuận shop 4tr" | hint `kinh-doanh` | Khớp `kinh-doanh` |
| "lãi tiết kiệm 2tr3" | thu 2,3tr · `dau-tu-thu` · hint `lai-tiet-kiem` | Khớp nguồn lãi của sổ nếu trong ± 10 ngày quanh đáo hạn; không thì là thu thêm ngoài kế hoạch |
| "cổ tức FPT 1tr2" | hint `co-tuc` · `ticker:'FPT'` | Khớp nguồn `co-tuc` có tên/tài sản chứa "FPT" (+3 điểm) |
| "bán cổ phiếu lãi 5 triệu", "chốt lời coin 3 triệu" | thu 5tr · hint `lai-dau-tu` | Không cần nguồn. Là thu thêm, hiện thẻ phân bổ. Không vào dự báo |
| "bán cổ phiếu được 50 triệu" (không có "lãi") | hint `lai-dau-tu` · `needsSplit:true` | Thẻ xác nhận hỏi: "50tr này có bao nhiêu là lãi?" [Lãi …] [Toàn bộ là lãi] [Chỉ rút vốn] → phần vốn ghi `chuyen` từ ví Đầu tư |
| "bán cổ phiếu lỗ 2 triệu" | `type:null` · `loss:true` | Không tạo giao dịch thu/chi. Toast: "Lỗ đầu tư không tính là chi tiêu. Cập nhật giá trị tài sản Chứng khoán?" [Cập nhật] |
| "sổ tiết kiệm đáo hạn 512 triệu", "tất toán sổ 512tr" | **`type:'chuyen'`** (sửa H8) · hint `lai-tiet-kiem` · `principal:null` | Có sổ 500tr đáo hạn gần ngày → tách: **gốc 500tr = chuyển** từ sổ về ví, **lãi 12tr = thu** (khớp nguồn lãi). Không có sổ → hỏi "Gốc bao nhiêu?" |

- Từ khóa parser (thêm vào bảng gợi ý thu, không đổi trọng số thu/chi): `thưởng quý|quý \d`, `nửa năm|6 tháng`, `tháng 13|lương 13`, `thưởng tết`, `kpi|hiệu suất|thưởng năm`, `thưởng dự án`, `hoa hồng|thưởng doanh số|doanh thu`, `lợi nhuận|tiền lời|lãi bán hàng`, `lãi tiết kiệm|lãi sổ|tiền lãi ngân hàng`, `cổ tức` (+ mã 3 chữ in hoa ngay sau → `ticker`), `bán cổ phiếu|chốt lời|bán coin|lãi chứng khoán`, `đáo hạn|tất toán|rút sổ`.
- `matchIncomeDue` thêm điểm: `incomeKindHint === income.incomeKind` **+3**, cùng nhóm **+1**, `ticker` có trong tên nguồn hoặc tên tài sản gắn **+3**. Ngưỡng ≥ 4 giữ nguyên. Cửa sổ ± 30 ngày áp cho mọi loại thuộc nhóm Thưởng, `co-tuc`, `trai-phieu`.
- **Lệch dự kiến (e):** khớp nguồn thưởng theo kỳ mà |thực nhận − est| > 10% → capture hiện 1 dòng sau khi lưu: "Thưởng quý lần này 15tr, dự kiến 10tr. **Các quý sau cũng khoảng 15tr?**" [Cập nhật] [Giữ 10tr]. Cập nhật thì `amount = 15tr`, `estimate = { source:'last', value, at }`. Thu biến động hằng tháng không hỏi, trung bình tự cập nhật.
- **Quá hạn chưa về:** hạn của nguồn Thưởng/cổ tức qua 30 ngày (lương: 10 ngày) mà chưa khớp → Trang chủ "Sắp đến hạn" hiện: "Thưởng quý anh Tuấn (T3) chưa về?" [Lùi 1 tháng] [Kỳ này không có] [Đã nhận]. Lùi → `shifted[due] = newDue` (cuối tháng sau), dự báo dời tiền sang tháng đó. Không có → `skipIncome`.

### 3.4 Gắn thu đầu tư với Tài sản (sổ tiết kiệm)
- Form Tài sản, loại **Tiền gửi kỳ hạn** (đổi nhãn: "Sổ tiết kiệm, tiền gửi kỳ hạn") thêm: Ngân hàng (tên) · **Số tiền gửi** (= `value`) · **Lãi suất %/năm** · **Kỳ hạn** chip 1/3/6/12/… tháng · **Ngày gửi** · **Lĩnh lãi**: Cuối kỳ (mặc định) / Hằng tháng · **Đến hạn thì**: *Rút lãi, gửi tiếp gốc* (mặc định) / *Gửi tiếp cả gốc lẫn lãi* / *Rút hết* · Ví nhận lãi. Dòng xem trước: "Đáo hạn 15/06/2027 · lãi ~12,5tr".
- **Công thức ước tính:** `interest = round(principal × ratePct/100 × termMonths/12, -3)`. Lĩnh hằng tháng: `round(principal × ratePct/100 / 12, -3)`. Gợi ý nhỏ: "Ngân hàng tính theo số ngày thực tế nên tiền lãi có thể lệch một chút." Lãi tiền gửi tiết kiệm của cá nhân hiện được miễn thuế thu nhập cá nhân nên không trừ thuế (chỉ ghi chú, không tính).
- `store.syncAssetIncome(asset)` (gọi trong `saveAsset`): tạo hoặc cập nhật **một** Income `incomeKind:'lai-tiet-kiem'`, `linkedAssetId`, `autoFromAsset:true`, `certainty:'chac-chan'`, tên "Lãi sổ {ngân hàng/tên}", `accountId` = ví nhận lãi.
  - Cuối kỳ: `freq:'month', interval: termMonths, month: tháng đáo hạn, day: ngày gửi, startDate: maturityDate`, `amount = interest`. Kỳ 12 tháng thì `freq:'year'`.
  - Hằng tháng: `freq:'month', interval:1, day: ngày gửi`.
  - *Rút hết*: `freq:'once', startDate: maturityDate`, kèm sự kiện **gốc về** (`xfer`, §4.3).
  - *Gửi tiếp cả gốc lẫn lãi*: `cashflow:false`. Lãi **không** vào `In(m)` (tiền không về ví). Dự báo ghi sự kiện `grow` (tài sản tăng) để hiện trong lịch năm, không cộng vào số dư ví.
- Xóa sổ: nguồn lãi có giao dịch khớp → `active:false`, chưa có → xóa.
- **Đến hạn:** Trang chủ "Sắp đến hạn" từ 7 ngày trước: "Sổ VCB đáo hạn 15/6 · lãi ~12,5tr" [Đã nhận] → sheet "Đến hạn rồi, mình làm gì?" (3 chip như trên, chọn sẵn theo sổ) + ô "Lãi thực nhận". Lưu thì `store.logMaturity(assetId, {action, interest, date})`: ghi thu lãi (khớp `incomeId`), *Rút hết* thì thêm `chuyen` gốc từ sổ về ví và đóng sổ, *Gửi tiếp cả gốc lẫn lãi* thì `value += interest`. Kỳ mới: `openDate = maturityDate`, tính lại `maturityDate`, sync nguồn lãi.
- Trái phiếu (Could): cùng cách, với `couponPct`, `couponMonths[]`.

---

## 4. Mô hình dữ liệu, API, migrate, test

### 4.1 Thực thể (mọi trường mới đều tùy chọn)
```js
Income += {
  certainty: 'chac-chan'|'du-kien'|'chua-chac',   // mặc định theo loại (§1.2)
  inBase: boolean|null,                           // null = theo loại; chỉ có hiệu lực khi đủ điều kiện §2.2
  basis: 'fixed'|'salary-months'|'avg',           // mặc định 'fixed'; 'avg' cho thu biến động
  salaryRefId: string|null, salaryMonths: number|null,   // basis 'salary-months'
  avgWindow: 3|6,                                 // mặc định 6
  dayAmounts: number[]|null,                      // lịch twice: số tiền từng ngày, song song days[]
  estimate: { source: 'user'|'avg'|'last', value: number, at: string }|null,
  shifted: { [due: string]: string },             // hạn bị lùi → hạn mới
  linkedAssetId: string|null, autoFromAsset: boolean, cashflow: boolean /* mặc định true */,
  ticker: string|null,                            // cổ tức
}
IncomeKind += 'thuong-tet'|'thuong-quy'|'thuong-nua-nam'|'thuong-kpi'|'thuong-du-an'|'hoa-hong'
            |'lai-tiet-kiem'|'co-tuc'|'trai-phieu'|'lai-dau-tu'

Asset += {   // kind 'tien-gui-co-ky-han'
  bank: string|null, ratePct: number|null, termMonths: number|null, openDate: string|null,
  maturityDate: string|null /* suy ra, lưu để hiển thị */, payout: 'cuoi-ky'|'hang-thang',
  onMaturity: 'rut-lai'|'tai-tuc-goc-lai'|'rut-het', payoutAccountId: string|null, incomeId: string|null,
  closed: boolean,
}

Transaction += { incomeKindHint: string|null, extra: boolean|null, fromTxId: string|null,
                 allocation: { parts: [{ to: 'goal'|'account'|'spend'|'big-fund', id, amount }], at }|{ deferred: true, at }|null }
State       += { spendBoost: { [ym]: number } }
Schedule (schedule.js) += amountAt(s, due) → số tiền của hạn (dayAmounts nếu có, không thì amount)
```

### 4.2 API store (mới hoặc đổi)
```js
store.incomeBase({ now }) → number                                  // §2.2
store.isBaseIncome(x) → boolean
store.expectedAmount(x, due, { scenario = 'thuong' }) → number      // §2.3, dùng chung cho mọi nơi
store.incomeEstimate(x) → { value, source, n }                      // TB thực nhận / theo lương / số nhập
store.incomeSummary({ now, months = 12 }) → { base, extrasYear, extrasCertain, extrasUnsure,
    extraMonths: [1, 2], variableMonthly: [{ id, name, avg }], text }  // text = §2.5
store.monthIncome(ym, { scenario }) → { base, extra, expected, received, receivedBase, receivedExtra, items }
store.monthlyIncome({ mode = 'avg'|'base'|'regular' })             // 'avg' giữ (nội bộ); 'regular' = alias 'base'
store.isExtraIncomeTx(t) → boolean                                  // §2.4
store.windfalls({ ym, status = 'pending' }) → [{ tx, income, amount, suggested }]
store.suggestAllocation(amount, { now }) → [{ key, label, amount, targetId, reason }]
store.allocateWindfall(txId, parts) → Transaction[];  store.deferWindfall(txId)
store.reviewEstimate(incomeId, amount, { apply: true|false })      // "Các quý sau cũng khoảng…"
store.shiftIncomeDue(incomeId, due, newDue);  store.overdueIncomes({ now }) → [{ income, due, days }]
store.savingsInterest(asset) → number;  store.maturityOf(asset) → 'YYYY-MM-DD'|null
store.syncAssetIncome(asset) → Income|null                          // gọi trong saveAsset/deleteAsset
store.logMaturity(assetId, { action, interest, date, accountId }) → { incomeTx, transferTx }
spendPlan(ym, now)  // base = max(incomeBase, incomeLoggedBase); limit += spendBoost[ym]; trả thêm { incomeBase, extraLogged, boost }
saveSettings/withMirrors  // settings.monthlyIncome = incomeBase()
monthPlan, calendar, upcoming, recurringGroups('thu')  // số tiền qua expectedAmount; bỏ nguồn cashflow:false khỏi tổng thu; nguồn 'chua-chac' gắn cờ unsure
```
`analysis`:
```js
forecast12({ store, now, months, scenario: 'than-trong'|'thuong'|'lac-quan' })
  // In(m) dùng expectedAmount; months[] thêm inBase, inExtra, xfer (gốc đáo hạn, cộng số dư, không cộng In), grow
  // trả thêm cautious: { months:[{ym,in,net,balance,tight}], warnings }  (chạy trong, thay lowCons; lowCons giữ để tương thích)
  // cảnh báo trên Trang chủ và trong suggestAllocation lấy từ cautious.warnings
cashflow(...)            // 30 ngày: kịch bản Thường, bỏ 'chua-chac', dùng shifted
monthlyIncomeOf(D)       // ưu tiên D.api.incomeBase
```
`parser.parseEntry` trả thêm `incomeKindHint`, `ticker`, `needsSplit`, `loss`, và `type:'chuyen'` cho đáo hạn/tất toán.

### 4.3 Sự kiện dự báo
`events[]` thêm `kind: 'xfer'` (gốc sổ về ví: cộng `balance`, không cộng `in`) và `kind: 'grow'` (tái tục gốc lẫn lãi: không cộng gì vào số dư ví). Mỗi sự kiện thu có `certainty`, `extra: boolean`.

### 4.4 Migrate `income-v2-cb` (trong `ensureShape`, chạy 1 lần, ghi `meta.migrations`; `importJSON` cũng chạy)
1. `incomeKind:'thuong'`: `months` là [1] hoặc [2] (hoặc tên có "Tết") → `thuong-tet`; 4 tháng → `thuong-quy`; 2 tháng cách 6 → `thuong-nua-nam`; còn lại giữ `thuong`.
2. `lai-co-tuc`: tên có "tiết kiệm|lãi sổ|gửi" → `lai-tiet-kiem` (không gắn sổ, `autoFromAsset:false`); còn lại → `co-tuc`.
3. `certainty` thiếu: loại Thưởng → `variable ? 'du-kien' : 'chac-chan'` (người dùng cũ tự nhập số cố định thì coi là chắc); `luong, phu-cap, luong-huu, cho-thue` → `chac-chan`; `kinh-doanh, lam-them, hoa-hong` → `du-kien`; `duoc-cho, khac` → hằng tháng thì `chac-chan`, không thì `chua-chac`; `co-tuc` → `chua-chac`.
4. `inBase: null`, `basis: variable && monthly ? 'avg' : 'fixed'`, `cashflow: true`, `shifted: {}`.
5. Tài sản `tien-gui-co-ky-han` thiếu `ratePct`: giữ nguyên. Hồ sơ → Tài sản hiện 1 dòng gợi ý "Thêm lãi suất, kỳ hạn để Kipi báo lãi về tháng nào".
6. `state.spendBoost = {}`. Chạy lần 2 không đổi gì.

### 4.5 Test
- Test cũ giữ nguyên, **trừ một assertion được phép đổi** (ghi rõ trong PR): `store.test.mjs:744`. `settings().monthlyIncome` với fixture có thưởng đổi từ `48750000` thành **`45000000`** (mirror = thu nhập nền, đúng yêu cầu chủ sản phẩm). `monthlyIncome()` (avg) vẫn `48750000` và `monthlyIncome({mode:'regular'})` vẫn `45000000`, nên các dòng 743, 751 giữ nguyên. AC-I4, AC-I12, AC-I13 giữ nguyên số (thưởng Tết sau migrate là "Dự kiến", nên vẫn có ở kịch bản Thường).
- Fixture mới `tests/fixtures/state-income-v2.json` = ví dụ §6.1. Test mới: `tests/income-v2.test.mjs` (store + analysis), thêm ca vào `parser.test.mjs`, `schedule.test.mjs` (`amountAt`).

---

## 5. Màn hình và luồng (tuân DESIGN.md §1: 1 số to/màn, ≤ 4 khối màn đầu, màu chỉ báo trạng thái)

| Màn | Thay đổi |
|---|---|
| **Khởi tạo · Thu nhập** | Chip [🎁 Thưởng] thay [Thưởng Tết]; thẻ mở Thưởng (§3.1); lưới "Nguồn khác" 4 nhóm; mini-form sổ tiết kiệm; thẻ tổng §2.5 (bỏ "quy đều", "đã chia đều 12 tháng"); dòng dính đáy `N nguồn · nền 45tr/tháng · +45tr thưởng/năm`. `st.income` (dùng cho gợi ý hạn mức, mục tiêu, công thức) = **thu nhập nền** |
| **Khởi tạo · Xong** | Dòng Thu nhập: `incomeSummary().text`. Câu "Tháng này nhà mình có khoảng {X} để chi tiêu linh hoạt" tính X trên **thu nhập nền** (sửa DESIGN §7.6) |
| **Hồ sơ (danh sách)** | Dòng "Thu nhập & ngày nhận": "2 người · 6 nguồn · nền ~45tr/tháng" |
| **Hồ sơ → Thu nhập** | Thẻ tổng §2.5 + **dải 12 ô** (`monthStripHTML`) chỉ cho thu thêm: `T1 45 · T3 10 · T6 22,5 · T9 10 · T12 22,5`, dưới ghi "Kinh doanh ~4tr/tháng". Danh sách **nhóm theo tính chất**: *Thu nhập nền* · *Thưởng* · *Đầu tư & tiết kiệm* · *Kinh doanh & khác*. Mỗi dòng: tên (có người nhận) · lịch · mức chắc chắn bằng **chữ** 12px `ink-3` ("dự kiến", "chưa chắc"; không tô màu) · số tiền. Gợi ý 1 lần cho dữ liệu migrate: "Thưởng Tết 25tr: chắc chắn có không?" [Chắc chắn] [Dự kiến] [Chưa chắc] |
| **Hồ sơ → Tài sản** | Form sổ tiết kiệm (§3.4); dòng: "Sổ VCB · 500tr · 5%/năm · đáo hạn 15/06/2027 · lãi ~12,5tr" |
| **Trang chủ · Hero** | Số "Hôm nay có thể tiêu" theo §2.5. Chân thẻ giữ "Thu tháng này +X" (thực thu). Có thu thêm chưa phân bổ thì thêm vào chân thẻ: "· gồm thưởng 45tr chưa chia" |
| **Trang chủ · Thẻ phân bổ** (mới) | Chỉ hiện khi `windfalls()` khác rỗng, **chiếm chỗ thẻ "Tháng này"** (giữ ≤ 4 khối). Dòng 1 (15px): "🎁 Lương tháng 13 về **+45tr**. Chia thế nào?" Dòng 2 (13px): "Để tiêu 9tr · Dự phòng 30tr · Du học 6tr". Nút [Chia như gợi ý] (`btn--soft`) · [Sửa] (mở sheet: mỗi phần 1 dòng có ô tiền, tổng phải bằng khoản thu) · [Để sau]. Vàng (khoảnh khắc đồng xu) chỉ cho icon 🎁. Chia xong: toast "Đã chia. Tháng này có thêm 9tr để tiêu" |
| **Trang chủ · Sắp đến hạn** | Thêm: đáo hạn sổ (7 ngày trước), thưởng quá hạn "chưa về?" (§3.3) |
| **Trang chủ · Tháng này** | Dòng 1: "Thu dự kiến 94tr (nền 45tr + thêm 49tr) · đã nhận 25tr" |
| **Báo cáo · 12 tháng tới** | Segmented 3 nút **Thận trọng · Thường · Lạc quan** (mặc định Thường) ngay dưới tiêu đề fold. Biểu đồ số dư cuối tháng theo kịch bản chọn. "Tháng cần lưu ý" **luôn tính theo Thận trọng**, có ghi "(kể cả khi thưởng không về)". `<details>` "Từng tháng" thêm cột **Nền · Thêm**. `<details>` "Giả định" liệt kê nguồn "Dự kiến"/"Chưa chắc" và số đang dùng ở từng kịch bản |
| **Ghi nhanh (capture)** | Chip khớp nguồn như S1, thêm dòng "Các quý sau cũng khoảng…?" và câu hỏi tách gốc/lãi (§3.3) |
| **Màn Định kỳ, Ngân sách, Mục tiêu, Cài đặt** | Mọi "~X/tháng" của thu nhập đổi thành **thu nhập nền** (`recurring.js:221, 276, 313`, `budgets.js:28, 98`, `goal-list.js:30`, `home.js:51, 118`, `reports.js:464`, `profile.js:117, 210`) |

**Câu chữ chuẩn:** "Thu nhập nền" · "Thưởng & thu khác dự kiến" · "Không tính vào tiền chi hằng tháng. Khi về, Kipi gợi ý chia." · "Chắc chắn / Dự kiến / Chưa chắc" · "Chia thế nào?" · "Các quý sau cũng khoảng 15tr?" · "Đến hạn rồi, mình làm gì?" · "Lỗ đầu tư không tính là chi tiêu." · "(kể cả khi thưởng không về)". Cấm dùng cho thu nhập: "quy đều", "tính đều", "chia đều 12 tháng".

---

## 6. Tiêu chí chấp nhận

### 6.1 Ví dụ chuẩn (fixture `state-income-v2.json`, dự báo từ 1/1/2027, T1…T12/2027)
- Lương chị Li 25tr ngày 5 · lương anh Tuấn 20tr ngày 10 (Chắc chắn, nền).
- Lương tháng 13: chị Li và anh Tuấn mỗi người 1 tháng lương (`salary-months` 1), T1 ngày 20, **Chắc chắn**.
- Thưởng quý KPI anh Tuấn ~10tr, Dự kiến, T3·6·9·12, không có min/max.
- Sổ tiết kiệm 500tr, 6 tháng, 5%/năm, gửi 15/12/2026, Rút lãi gửi tiếp gốc → lãi 12,5tr ngày 15/6 và 15/12/2027, Chắc chắn.
- Cổ tức FPT ~3tr T7, Chưa chắc.
- Lợi nhuận kinh doanh online TB 4tr/tháng, dao động 0–8tr, cuối tháng, Dự kiến.

**Thu nhập theo tháng (triệu đồng)**

| Kịch bản | T1 | T2 | T3 | T4 | T5 | T6 | T7 | T8 | T9 | T10 | T11 | T12 | Cả năm |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Thận trọng | 90 | 45 | 45 | 45 | 45 | 57,5 | 45 | 45 | 45 | 45 | 45 | 57,5 | **610** |
| Thường | 94 | 49 | 59 | 49 | 49 | 71,5 | 49 | 49 | 59 | 49 | 49 | 71,5 | **698** |
| Lạc quan | 98 | 53 | 63 | 53 | 53 | 75,5 | 56 | 53 | 63 | 53 | 53 | 75,5 | **749** |

Thu nhập nền = **45tr**. Cách cũ (tính đều) = 45 + 3,75 + 3,33 + 2,08 + 0,25 + 4 ≈ **58,4tr/tháng**: nếu chi theo số này thì mỗi tháng tiêu lố khoảng 13,4tr so với tiền nền thực có. Thưởng & thu khác dự kiến (Thường) = 45 + 40 + 25 + 48 = **158tr/năm**, trong đó chắc chắn 70tr, chưa tính 3tr chưa chắc.

### 6.2 AC

| AC | Kiểm |
|---|---|
| AC-V1 | Fixture S1 (`state-income.json`): thẻ tổng khởi tạo và Hồ sơ → Thu nhập hiện đúng "Thu nhập nền ~45tr/tháng" và "Thưởng & thu khác dự kiến 45tr/năm (T1, T2)". `grep -rn "quy đều\|chia đều 12 tháng\|tính đều" js/views` không còn chuỗi nào gắn với thu nhập. |
| AC-V2 | Fixture S1: `incomeBase() = 45.000.000`; `settings().monthlyIncome = 45.000.000`; `monthlyIncome() = 48.750.000` (avg giữ); `monthlyIncome({mode:'regular'}) = 45.000.000`. |
| AC-V3 | Fixture S1, công thức 50/30/20, ngày 25/1/2027, đã ghi "thưởng Tết 25 triệu" (khớp `i-tet-li`) và lương 25tr: `spendPlan('2027-01').base = 45e6` (không phải 70e6), `limit = 36e6`; `windfalls()` có đúng khoản 25tr. |
| AC-V4 | Fixture V2: `incomeBase() = 45e6`; `incomeSummary()` → `extrasYear = 158e6`, `extrasCertain = 70e6`, `extrasUnsure = 3e6`, `extraMonths = [1,3,6,9,12]`, `variableMonthly[0].avg = 4e6`; text = "Thu nhập nền ~45tr/tháng · Thưởng & thu khác dự kiến 158tr/năm (T1, T3, T6, T9, T12; kinh doanh ~4tr/tháng) · chưa tính 3tr chưa chắc". |
| AC-V5 | Fixture V2: `forecast12` cho `months[k].in` đúng bảng 6.1 ở cả 3 kịch bản (± 1.000đ); tổng 610 / 698 / 749tr. |
| AC-V6 | Fixture V2, 26/1/2027: `spendPlan().base = 45e6` (không phải ~58,4tr). |
| AC-V7 | Fixture V2 + mục tiêu "Quỹ dự phòng" (cần 90tr, đã có 60tr) + mục tiêu "Du học" (ưu tiên 2), không có tháng `tight` Thận trọng trong 3 tháng tới. Ghi lương 13 hai người (45tr) ngày 20/1 → `suggestAllocation(45e6)` = Để tiêu **9tr**, Quỹ dự phòng **30tr**, Du học **6tr**. `allocateWindfall` tạo 2 giao dịch `de-danh` (có `goalId`, `fromTxId`); `spendPlan('2027-01').limit` tăng đúng 9tr. |
| AC-V8 | Như AC-V7 nhưng tháng 2 Thận trọng thiếu 12tr chưa có nguồn bù → dòng đầu "Quỹ khoản lớn 12tr", phần còn lại 33tr: Để tiêu 6,6tr, Dự phòng 26,4tr. |
| AC-V9 | `saveAsset({kind:'tien-gui-co-ky-han', value:500e6, ratePct:5, termMonths:6, openDate:'2026-12-15', onMaturity:'rut-lai'})` → `maturityDate '2027-06-15'`, `savingsInterest = 12.500.000`, có đúng 1 Income `lai-tiet-kiem` (`linkedAssetId`), hạn 2027-06-15 và 2027-12-15. Đổi lãi suất thành 6% → nguồn lãi = 15e6. `payout:'hang-thang'` → 2.083.000/tháng, không vào nền khi chưa bật. `tai-tuc-goc-lai` → `forecast12` T6 `in` không có lãi, có sự kiện `grow`. `rut-het` → T6 có `xfer` 500e6: `balance` tăng, `in` chỉ tăng 12,5e6. |
| AC-V10 | Parser: 11 câu ở bảng §3.3 cho đúng `type`, `amount`, `incomeKindHint`, `ticker`; "sổ tiết kiệm đáo hạn 512 triệu" ra `type:'chuyen'`; 225 ca cũ vẫn đạt. |
| AC-V11 | Khởi tạo có lương 25tr và 20tr: thêm lương 13 "1 tháng lương", "Cả hai", Chắc chắn trong **≤ 5 thao tác**; tạo 2 Income `luong-13` với amount 25e6 và 20e6, `months:[1]` (Tết 2027 ngày 6/2). |
| AC-V12 | Thưởng quý mặc định `months [3,6,9,12]`; chạm "Tháng sau quý" → `[1,4,7,10]`. Thưởng nửa năm `[6,12]`. KPI năm và Dự án: không chọn tháng thì nút Xong báo "Chọn tháng nhận". |
| AC-V13 | Fixture V2, ghi "nhận thưởng quý 15 triệu" ngày 31/3/2027 → khớp nguồn KPI anh Tuấn kỳ 2027-03-31; hiện câu hỏi "Các quý sau cũng khoảng 15tr?". [Cập nhật] → `forecast12` (Thường) T6, T9 dùng 15tr. |
| AC-V14 | Kinh doanh nhận thật 3tr, 5tr, 7tr (T2–T4, khớp `incomeId`) → tháng 5 kịch bản Thường dùng **5tr** (trung bình), Thận trọng 0. |
| AC-V15 | Nguồn KPI hạn 31/3 chưa khớp tới 1/5 → `overdueIncomes()` có mục này; [Lùi 1 tháng] → `shifted['2027-03-31'] = '2027-04-30'`, dự báo dời 10tr sang T4; [Kỳ này không có] → `skipped`. |
| AC-V16 | "bán cổ phiếu lãi 5 triệu": giao dịch thu `extra:true`, không có `incomeId`, không làm đổi `forecast12` các tháng sau, có trong `windfalls()`. "bán cổ phiếu lỗ 2 triệu" không tạo giao dịch thu/chi. |
| AC-V17 | Migrate fixture S1: thưởng `months:[1]` → `thuong-tet`, `certainty:'du-kien'`; lương `chac-chan`; `meta.migrations` có `'income-v2-cb'`; chạy lần 2 không đổi gì. AC-I12, AC-I13, AC-I4 (S1) đạt nguyên số. |
| AC-V18 | Mọi test hiện có đạt, chỉ đổi đúng 1 assertion `store.test.mjs:744` (§4.5). |
| AC-V19 | Trang chủ khi có thẻ phân bổ: màn đầu vẫn ≤ 4 khối; số trong thẻ 15–18px; không màu cứng ở chế độ tối; mức chắc chắn hiển thị bằng chữ, không bằng màu. |
| AC-V20 | Báo cáo 12 tháng: đổi kịch bản thì biểu đồ và bảng đổi theo, nhưng "Tháng cần lưu ý" giữ nguyên (luôn Thận trọng) và có chú thích "(kể cả khi thưởng không về)". |

---

## 7. Chia gói (ít đụng file nhau)

| Gói | Việc | File (chỉ gói này sửa) | Phụ thuộc |
|---|---|---|---|
| **A · Lõi dữ liệu & tính toán** | `INCOME_KINDS` V2 (nhóm, certainty, inBase, hint), `TET_DATES` dùng cho tháng mặc định; `schedule.amountAt`; trường mới Income/Asset/Tx; migrate §4.4; API §4.2 (`incomeBase`, `expectedAmount`, `incomeSummary`, `monthIncome`, windfall, savings sync, `logMaturity`, `overdueIncomes`, `shiftIncomeDue`, `reviewEstimate`); `spendPlan` + mirror; `matchIncomeDue` thêm điểm hint/ticker; `forecast12` 3 kịch bản + `cautious` + `xfer/grow`; `cashflow`; fixture V2; test | `js/store.js`, `js/analysis.js`, `js/schedule.js`, `js/data/presets.js`, `tests/store.test.mjs` (chỉ dòng 744), `tests/schedule.test.mjs`, `tests/income-v2.test.mjs` (mới), `tests/fixtures/state-income-v2.json` (mới) | Không |
| **B · Nhập liệu** | Khởi tạo bước Thu nhập (chip Thưởng, thẻ mở, lưới 4 nhóm, mini sổ tiết kiệm, thẻ tổng, `st.income` = nền) và màn Xong; Hồ sơ → Thu nhập (thẻ tổng, dải 12 ô, nhóm theo tính chất, form 2 tầng), Tài sản (form sổ tiết kiệm); `pf-kit.incomeSummaryText`; thay số thu nhập ở Định kỳ/Ngân sách/Mục tiêu; cập nhật `DESIGN.md` §7.6 (X tính trên thu nhập nền) và câu chữ chuẩn | `js/views/onboarding.js`, `js/views/profile.js`, `js/views/pf-kit.js`, `js/views/recurring.js`, `js/views/budgets.js`, `js/views/goal-list.js`, `css/settings.css`, `docs/DESIGN.md` | Chữ ký API của A |
| **C · Hiển thị, ghi nhanh, giọng nói** | Parser: `incomeKindHint`, `ticker`, `needsSplit`, `loss`, đáo hạn → `chuyen`; capture: tách gốc/lãi, "Các quý sau…", toast lỗ; Trang chủ: hero (base + chân thẻ), thẻ phân bổ + sheet sửa, Sắp đến hạn (đáo hạn, thưởng quá hạn), Tháng này; Báo cáo 12 tháng: 3 kịch bản, cột Nền/Thêm, cảnh báo Thận trọng | `js/parser.js`, `tests/parser.test.mjs`, `js/views/capture.js`, `js/views/home.js`, `js/views/reports.js`, `js/charts.js`, `css/home.css`, `css/reports.css` | Chữ ký API của A (parser không phụ thuộc) |

**Phối hợp:** Ngày 1, A đẩy `presets.js` + khung các hàm §4.2 trả đúng kiểu + fixture V2. B và C nạp fixture qua `importJSON`, bọc hàm mới bằng `typeof store.x === 'function' ? … : dự phòng` (như S1). C làm parser song song từ đầu. Đổi hợp đồng API thì ghi vào báo cáo gói, A quyết.
**Ưu tiên:** **Must**: §2.2 nền + `spendPlan` + mirror (H3, H4), bỏ "quy đều" ở khởi tạo/Hồ sơ (H1, H2), loại thưởng + tháng mặc định + certainty, 3 kịch bản dự báo, sổ tiết kiệm → lãi đáo hạn, parser hint + sửa đáo hạn (H8). **Should**: thẻ phân bổ, lệch dự kiến/quá hạn, trung bình thu biến động, lương 2 kỳ khác số. **Could**: trái phiếu coupon, tách gốc/lãi khi bán cổ phiếu, toast lỗ cập nhật tài sản.
**Kết thúc:** chạy toàn bộ `tests/*.test.mjs`; đi lại ví dụ 6.1 trên Chrome 390×844, Sáng và Tối; chụp Khởi tạo · Thu nhập, Hồ sơ → Thu nhập, Tài sản, Trang chủ (có thẻ phân bổ), Báo cáo 12 tháng (3 kịch bản).
