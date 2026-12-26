# Kipi — Đặc tả: Nhiều nguồn thu, lịch đóng riêng từng khoản, dự báo 12 tháng

> Nhóm BA (BA sản phẩm · kế toán gia đình · CFP · quản gia), 26/12/2026. Đầu vào: phản hồi chị Li ("nhà 2 người phải có 2 nguồn thu; 5 hợp đồng bảo hiểm mỗi cái đóng một thời điểm thì nhập sao; nhập đủ mới tính được thu, chi tháng và dự báo").
> Phạm vi: dữ liệu, tính toán, màn hình. **Không** đổi giọng nói, OCR, nhận diện. Đọc kèm `PRODUCT_V2.md` §6, `DESIGN.md` §1, `council/REVIEW_R3.md` Q3, P0-2, P0-4.
> Ảnh hiện trạng (390×844, Chrome + Playwright, chạy local): `/home/claude/qa/ba-income/*.png`.

---

## 1. Hiện trạng và khoảng trống

| # | Khoảng trống | Bằng chứng |
|---|---|---|
| G1 | Khởi tạo chỉ hỏi **một con số** "Thu nhập mỗi tháng" và một ngày nhận. Thu nhập của vợ/chồng bị đẩy sang "Thêm sau trong Hồ sơ". | `onboarding.js:396-424` (lưu đúng 1 mục `name:'Lương'`, dòng 416), ảnh `01_income.png` |
| G2 | Nguồn thu (`profile.incomes`) **không có tần suất, người nhận, ngày bắt đầu/kết thúc, khoảng dao động**. Form Hồ sơ ghi "Số tiền mỗi tháng". Thưởng Tết, lương tháng 13 không nhập đúng được. | `PRODUCT_V2.md:407`, `profile.js:136-157`, `profile.js:8` (6 loại), ảnh `12_income_form.png` |
| G3 | `monthlyIncome()` **cộng thẳng** `amount` mọi nguồn, coi tất cả là hằng tháng. Nhập "Thưởng Tết 45tr" thì thu nhập tháng thành 90tr. | `store.js:1203-1206`, `analysis.js:232-235` |
| G4 | Dòng tiền chỉ coi thu nhập là **hằng tháng**, và chỉ **30 ngày**. Không có dự báo 12 tháng, không thấy tháng nào căng. | `analysis.js:595`, `analysis.js:607-608` (`{freq:'month', day}`), `reports.js:104-105` |
| G5 | Khởi tạo: mỗi loại khoản cố định chỉ có **một dòng** (`Map` khóa theo id gợi ý). Chạm "Bảo hiểm" lần nữa thì **bỏ chọn**, không thêm được hợp đồng thứ hai. Tên lưu luôn là "Bảo hiểm". | `onboarding.js:283`, `453-458`, `936` (`name: c.name`), ảnh `04_fixed_bh_again.png`, `05_fixed_list.png` |
| G6 | Quay lại khởi tạo: khoản cố định nạp lại theo **tên**. Hai khoản cùng tên "Bảo hiểm" (tạo ở màn Định kỳ) chỉ còn 1 dòng, khoản kia bị ẩn. | `onboarding.js:294-300` |
| G7 | Bảo hiểm nằm **hai nơi**: `profile.insurances` (Hồ sơ) và `Recurring` (Khởi tạo, Định kỳ). Hồ sơ chỉ tạo Recurring lúc thêm mới, **sửa phí sau đó không cập nhật** Recurring. Khởi tạo tạo Recurring nhưng Hồ sơ báo "chưa có bảo hiểm". | `profile.js:299` (`if (remind && !x.recurringId …)`), `store.js:1230`, `store.js:1253` |
| G8 | Tần suất thiếu: **2 lần/tháng, theo tháng cụ thể** (học phí T8 và T1, không cách đều 6 tháng), **mỗi N tháng, một lần**. | `pf-kit.js:51`, `pf-kit.js:54-59` (4 lựa chọn) |
| G9 | Ba bản tính lịch hạn trùng nhau, neo tháng khác nhau (store neo `startDate`, analysis neo `month` khi `interval>1`). | `store.js:970-996`, `analysis.js:540-575`, `pf-kit.js:101-135` (`nextDueLocal`, `upcomingLocal`) |
| G10 | Màn Định kỳ nhóm theo `kind` nhưng không gộp nhóm, không có lịch năm ("tháng nào đóng gì"). Khoản bảo hiểm nhập ở khởi tạo mặc định tháng hiện tại (12), lỡ ngày thì kỳ tới là **01/12 năm sau**, không ai hỏi lại. | `recurring.js:60-61`, `onboarding.js:457`, ảnh `13_recurring_all.png` |
| G11 | Trang chủ "Sắp đến hạn" dùng **một** số ngày báo trước chung, bỏ qua `remindDaysBefore` từng khoản (bảo hiểm đặt 7 ngày vẫn chỉ báo trước 2 ngày). Không có khoản thu. | `home.js:122-124`, `profile.js:302` |
| G12 | Khoản thu thực tế không khớp được với nguồn thu: không có `incomeId`, parser bỏ người nhận với khoản thu. | `parser.js:1213` (`forWho: type==='thu' ? null …`), `store.js:1057-1074` (chỉ khớp Recurring) |

Điểm đã tốt, giữ nguyên: form Định kỳ đã có bắt đầu/kết thúc, báo trước, "Khi đến hạn: Hỏi tôi/Tự ghi/Chỉ để dự báo" (`recurring.js` `edit`), danh sách co gọn 1 dòng ở khởi tạo, kiểm hợp lý > 80% thu nhập (`onboarding.js:763`), chia đều khoản theo kỳ (`presets.js:225`).

---

## 2. Nguồn thu: nhiều người, nhiều loại

### 2.1 Quyết định
- **Nguồn thu vẫn ở `profile.incomes`**, nâng mỗi mục thành lịch đầy đủ (cùng khuôn lịch với `Recurring`, mục 5). Không chuyển vào `recurrings`: giữ test fixture (`recurrings().length === 6`) và tách rõ "Nguồn thu" (Hồ sơ) với "Khoản định kỳ".
- `Recurring` có `type:'thu'` (tạo khi nói "nhận lương hằng tháng") được **chuyển sang `profile.incomes`** khi migrate (mục 5.4). Từ nay parser gặp `repeat` với khoản thu thì tạo nguồn thu.
- **Số tiền luôn là tiền thực nhận về ví.** Ô "Số trước thuế" chỉ để ghi chú (Could), không tính.

### 2.2 Trường của một nguồn thu

| Trường | Bắt buộc | Mặc định | Ghi chú |
|---|---|---|---|
| Người nhận `memberId` | ✓ | `'me'` | Chip các thành viên. Thu chung (cho thuê nhà chung) chọn `'ca-nha'`. |
| Loại `incomeKind` | ✓ | `luong` | 11 loại, bảng 2.3 |
| Tên `name` | tự sinh | "Lương của tôi", "Lương của anh Tuấn", "Thưởng Tết – chị Li" | Sửa được |
| Số tiền `amount` | ✓ (0 = chưa rõ) | | Mỗi lần nhận, thực nhận |
| Dao động `amountVaries` + `amountMin`, `amountMax` | | tắt | Bật thì nhập "Thường khoảng" (= `amount`) và "Thấp nhất – Cao nhất" |
| Lịch | ✓ | theo loại | Bộ chọn lịch chung (mục 2.5) |
| Ví nhận `accountId` | | ví mặc định | |
| Bắt đầu / kết thúc | | hôm nay / trống | Hợp đồng làm thêm 6 tháng, lương hưu từ năm X |
| Khi đến ngày `autoLog` | | `ask` | Hỏi tôi / Tự ghi / Chỉ để dự báo |

### 2.3 Loại thu nhập và giá trị mặc định

| `incomeKind` | Tên hiện | Icon | Hạng mục giao dịch | Lịch mặc định | Dao động |
|---|---|---|---|---|---|
| `luong` | Lương | 💼 | `luong` | Hằng tháng, ngày 5 | tắt |
| `thuong` | Thưởng (Tết, quý, dự án) | 🎁 | `luong` | Theo tháng: [1] | bật |
| `luong-13` | Lương tháng 13 | 🧧 | `luong` | Theo tháng: [12] | tắt |
| `phu-cap` | Phụ cấp | 🍱 | `luong` | Hằng tháng, ngày 5 | tắt |
| `lam-them` | Làm thêm | ✨ | `thu-them` | Hằng tháng, ngày 20 | bật |
| `kinh-doanh` | Kinh doanh | 🏪 | `thu-them` | Hằng tháng, cuối tháng | bật |
| `cho-thue` | Cho thuê | 🏠 | `thu-them` | Hằng tháng, ngày 1 | tắt |
| `lai-co-tuc` | Lãi, cổ tức | 📈 | `dau-tu-thu` | Hằng năm | bật |
| `luong-huu` | Lương hưu | 👵 | `luong` | Hằng tháng, ngày 5 | tắt |
| `duoc-cho` | Con, bố mẹ cho | 💝 | `duoc-cho` | Hằng tháng, ngày 1 | tắt |
| `khac` | Khác | 🪙 | `khac-thu` | Hằng tháng | tắt |

`kind` cũ (`luong|kinh-doanh|thu-them|cho-thue|luong-huu|khac`) vẫn ghi kèm để mã cũ đọc được: `thuong, luong-13, phu-cap → luong`; `lam-them, lai-co-tuc, duoc-cho → thu-them`/`khac` theo bảng `INCOME_KIND_LEGACY` trong `presets.js`.

### 2.4 Nhập nhanh ở khởi tạo (≤ 1 phút cho nhà 2 người)
Bước `income` đổi thành **"Nhà mình có những khoản thu nào?"**, phụ đề "Số tiền về tài khoản, gần đúng là được."

1. Hàng chip: **[💼 Lương của tôi]** (chọn sẵn, mở sẵn) · **[💑 Lương của {tên vợ/chồng}]** (chỉ hiện khi bước Gia đình có vợ/chồng; không có thì hiện "Lương người khác") · **[🎁 Thưởng Tết]** · **[+ Nguồn khác]** (mở lưới 11 loại).
2. Danh sách **co gọn 1 dòng** như khoản cố định: `icon · tên · "Hằng tháng · ngày 5" · số tiền · ×`. Mỗi lúc mở 1 thẻ.
3. Thẻ mở chỉ có: **Số tiền** (tự focus) · **Nhận ngày** chip 1/5/10/15/20/25 + ô "Khác". Thưởng/lương 13 thay "Nhận ngày" bằng **"Nhận tháng"** chip T12/T1/T2 + **"Của ai"** chip (Tôi / vợ chồng / **Cả hai** → tạo 2 dòng). Link "Thêm chi tiết" (dao động, ví) mở form đầy đủ ở dạng sheet.
4. Dòng tổng dính trên nút Tiếp tục: `2 nguồn · ≈ 45tr/tháng · +45tr thưởng/năm`.
5. Kịch bản chuẩn (đo AC-I1): gõ 25tr → chạm Ngày 5 → chạm "Lương của anh Tuấn" → gõ 20tr → chạm Ngày 10 → Tiếp tục = **6 thao tác**.
6. Quay lại bước này: nạp lại mọi nguồn theo `id` (không theo tên).

### 2.5 Bộ chọn lịch dùng chung (`pf-kit.js` `schedulePicker`)
Dùng cho nguồn thu, khoản định kỳ, thẻ mở ở khởi tạo (bản gọn).

| Chip | Lưu thành | Ô phụ | Dòng xem trước |
|---|---|---|---|
| Hằng tháng | `freq:'month'` | Ngày | "Ngày 5 hằng tháng" |
| 2 lần/tháng | `freq:'month', days:[a,b]` | Ngày 1, Ngày 2 | "Ngày 5 và 20" |
| Hằng quý | `freq:'quarter', month` | Ngày, tháng đóng đầu tiên (T1/T2/T3) | "T1, T4, T7, T10" |
| Mỗi kỳ (6 tháng) | `freq:'month', interval:6, month` | Ngày, tháng | "T2 và T8" |
| Hằng năm | `freq:'year', month` | Ngày, tháng | "15/8 hằng năm" |
| Theo tháng | `freq:'months', months:[…]` | 12 chip tháng chọn nhiều, ngày | "10/8 và 10/1" |
| Mỗi N tháng | `freq:'month', interval:N, month` | N (2–24), tháng đóng gần nhất, ngày | "Mỗi 4 tháng: T3, T7, T11" |
| Một lần | `freq:'once', startDate` | Ngày (date) | "Một lần 20/01/2027" |
| Hằng tuần | `freq:'week'` | Thứ | chỉ ở màn Định kỳ |

Luôn có dòng **"Kỳ tới: 15/08/2027"**. Nếu kỳ tới cách hôm nay > 300 ngày (chọn tháng đã qua), hiện câu hỏi 1 chạm: "Kỳ tới là 01/12/2027, đúng không? [Đúng] [Đổi tháng]" (sửa G10).

### 2.6 Hồ sơ → Thu nhập (đầy đủ)
- Thẻ tổng trên cùng: **"Thu nhập nhà mình ~48,8tr/tháng"** (tính đều), dòng phụ "Hằng tháng 45tr · Thưởng, khoản theo năm 45tr/năm".
- Danh sách **nhóm theo người**: tiêu đề "Chị Li · 2 nguồn · ~27,1tr/tháng", dưới là dòng co gọn từng nguồn. Nguồn đã kết thúc hiện mờ ở cuối.
- Form sửa (sheet), thứ tự: Loại → Của ai → Tên → Số tiền (+ công tắc Dao động) → Lịch → Ví nhận → `<details>` Thêm chi tiết: Bắt đầu/Kết thúc, Khi đến ngày, Báo trước, Số trước thuế (Could).
- Gợi ý ở Hồ sơ: nhà có vợ/chồng mà chỉ 1 nguồn thu → dòng "Thêm thu nhập của anh Tuấn?" [Thêm] [Chỉ mình tôi có thu nhập] (lưu `profile.singleEarner = true`).

### 2.7 Khớp nguồn thu với giao dịch "thu" thực tế
`store.matchIncomeDue(draft) → { income, due } | null`, gọi trong `buildTx` khi `type==='thu'` (cạnh `store.js:841`) và trong `capture.js` để hiện chip "✓ Lương anh Tuấn · kỳ 10/1 · Bỏ khớp".

- Ứng viên: nguồn đang hoạt động, có hạn `due` chưa xử lý trong cửa sổ **[due − 10, due + 10] ngày** (thưởng, lương 13, một lần: **± 30 ngày**).
- Chấm điểm: số tiền lệch ≤ 20% hoặc nằm trong [`amountMin`, `amountMax`] **+3** · trùng tên (`noteKey`) **+3** · cùng hạng mục **+2** · cùng ví **+2** · `draft.forWho === memberId` **+2**. Lấy điểm cao nhất, **≥ 4** mới khớp; hòa thì lấy hạn gần nhất.
- Khớp thì gắn `tx.incomeId`, `tx.incomeDue`, cập nhật `income.lastLoggedDue`. Xóa giao dịch thì hoàn lại (như `revertTxSideEffects`).
- Parser: với khoản thu, giữ người nhận ("lương **anh Tuấn** về 20tr", "**chồng** nhận thưởng") vào `forWho` thay vì `null` (`parser.js:1213`).
- Nhà 2 người cùng lương 20tr, cùng ngày: phân biệt bằng ví, rồi người nhận; vẫn hòa thì không tự khớp, hỏi "Khoản này là lương của ai?" [Tôi] [Anh Tuấn].

---

## 3. Khoản định kỳ: nhiều hợp đồng, lịch đóng riêng

### 3.1 Quyết định
- **Mỗi hợp đồng là một `Recurring` riêng.** Gom nhóm bằng `templateId` (id gợi ý trong `COMMON_FIXED`: `bao-hiem`, `hoc-phi`, `tra-gop`… hoặc `custom:<slug>`). Không có thực thể "nhóm" riêng.
- **Bảo hiểm chỉ còn một nơi: `Recurring` `kind:'insurance'`.** `profile.insurances` được chuyển hết vào đó khi migrate rồi để rỗng. Hồ sơ → Bảo hiểm là một **góc nhìn** lên các Recurring này.

### 3.2 Trường của một khoản (thêm vào `Recurring`)

| Trường | Nhãn | Ghi chú |
|---|---|---|
| `name` | Tên / ghi chú | Placeholder theo nhóm: "VD: Nhân thọ Prudential – anh Tuấn", "Học phí Uyên – kỳ 1", "Góp nhà VCB" |
| `templateId` | (ẩn) | Nhóm hiển thị |
| `categoryId` | Hạng mục | Lấy theo gợi ý |
| `forWho` | Cho ai / người hưởng | Thành viên, "Cả nhà". Bảo hiểm dùng thêm `insuredIds[]` (gói gia đình) |
| `amount`, `amountVaries`, `amountMin`, `amountMax` | Số tiền mỗi kỳ | |
| lịch | Đóng | Bộ chọn lịch 2.5 |
| `startDate`, `endDate` | Bắt đầu, Kết thúc | Thêm ô **"Còn mấy kỳ"** (trả góp) → tính ra `endDate`. Bảo hiểm: "Hết hạn hợp đồng" |
| `accountId` | Trả từ ví | |
| `remindDaysBefore` | Báo trước | Mặc định: bảo hiểm 7, học phí 7, còn lại theo Cài đặt |
| `autoLog` | Khi đến hạn | Hỏi tôi / Tự ghi / Chỉ để dự báo |
| `provider`, `coverage` | Công ty, Số tiền bảo hiểm | Chỉ hiện với bảo hiểm, nằm trong "Thêm chi tiết" |

### 3.3 Nhập nhanh ở khởi tạo
- `st.fixed` đổi từ `Map<templateId, …>` thành **mảng dòng** `{ key, templateId, recId, name, forWho, amount, freq…}`. Nạp lại theo `recId`.
- Chạm chip lần đầu: thêm dòng và mở thẻ (như cũ). **Chạm chip đã chọn: không bỏ chọn nữa, mà mở nhóm.** Bỏ một khoản bằng nút × trên dòng.
- Chip đã chọn có số đếm: `🛡️ Bảo hiểm · 3`.
- Với nhóm nhiều bản (`multi: true` trong `COMMON_FIXED`: `bao-hiem`, `hoc-phi`, `tra-gop`, `dien-thoai`, `gui-xe` và khoản tự thêm), thẻ mở có thêm:
  - Hàng **"Nhà mình có mấy hợp đồng?" [1] [2] [3] [4] [5+]**, chỉ hiện khi nhóm mới có 1 dòng chưa nhập số tiền. Chọn N thì tạo N dòng, mở dòng 1.
  - Ô **Tên/ghi chú** (1 dòng) và chip **Của ai** (thành viên đã khai ở bước Gia đình).
  - Nút **"+ Thêm hợp đồng nữa"**: nhân bản dòng đang mở (giữ chu kỳ, ngày, tháng, hạng mục; xóa số tiền và tên) rồi mở dòng mới.
- Khi nhóm có ≥ 2 dòng, danh sách hiện **một dòng nhóm co gọn**: `🛡️ Bảo hiểm · 5 hợp đồng · ~4,9tr/tháng ›`. Chạm thì mở ra các dòng con, mỗi dòng: tên · lịch · số tiền.
- Dòng tổng và kiểm hợp lý (`suspectFixed`) tính trên từng dòng như hiện nay.
- `saveFixed`: mỗi dòng → 1 Recurring, `name` = tên nhập hoặc "{Tên nhóm} {i}" (VD "Bảo hiểm 2"), `templateId` = id nhóm.

### 3.4 Hồ sơ → Bảo hiểm, màn Định kỳ
- Hồ sơ → Bảo hiểm: danh sách = `recurrings({kind:'insurance'})`. Form = form Định kỳ với các ô bảo hiểm mở sẵn. Sửa phí là sửa Recurring (sửa G7).
- Màn Định kỳ, tab **Tất cả**: nhóm theo `templateId`. Nhóm 1 khoản thì hiện như dòng thường. Nhóm ≥ 2 khoản hiện dòng nhóm co gọn. Mở ra thấy:
  - các dòng con: "Nhân thọ Prudential – anh Tuấn · Hằng năm 15/8 · 18tr";
  - **dải lịch 12 ô** T1…T12, ô có khoản ghi số tiền: `T1 3tr · T4 3tr · T7 3tr · T8 39tr · T10 3tr · T11 8tr`;
  - nút "+ Thêm hợp đồng".
- Form sửa Định kỳ có nút **"Nhân bản"** ("Thêm khoản giống thế này").
- Chọn "Khoản thu" trong form Định kỳ thì chuyển sang form nguồn thu (2.6).

### 3.5 Dữ liệu cũ gộp → gợi ý tách
- `store.suggestSplits()` trả các Recurring thỏa: `templateId ∈ {bao-hiem, hoc-phi, tra-gop}`, là **khoản duy nhất** của nhóm, tên trùng tên gợi ý (chưa đặt tên riêng), và (nhà có ≥ 2 thành viên, hoặc `bao-hiem` có số tiền ≥ 10tr), chưa bị từ chối (`splitDismissed`).
- Hiện trong nhóm ở màn Định kỳ và Hồ sơ → Bảo hiểm: "Nhà mình có mấy hợp đồng bảo hiểm? Tách ra để Kipi nhắc đúng ngày từng hợp đồng." **[Tách]** **[Chỉ 1 hợp đồng]**.
- Tách: chọn N (2–9) → `store.splitRecurring(id, n)`: **bản gốc thành hợp đồng 1** (giữ `id`, lịch sử giao dịch, `lastLoggedDue`), tạo N − 1 bản trống cùng lịch. Sau đó mở trình sửa nhanh N dòng, dòng cuối hiện "Tổng các hợp đồng: 39tr · trước đây ghi 12tr".

---

## 4. Tính toán

Ký hiệu: `S` = một khoản có lịch (nguồn thu hoặc Recurring). `dues(S, a, b)` = các hạn của S trong [a, b] (mục 5.2). `n(S, ym)` = số hạn trong tháng ym.

### 4.1 Quy đều một khoản: `perMonth(S)`
| Lịch | perMonth |
|---|---|
| month | `amount × len(days‖[day]) / interval` |
| quarter | `amount / 3` |
| year | `amount / 12` |
| months | `amount × len(months) / 12` |
| week | `amount × 52 / 12 / interval` |
| once | `0` (chỉ vào dự báo theo ngày) |

Khoản dao động dùng `amount` (mức thường). Khoản đã kết thúc hoặc `active=false` = 0. Hàm này **thay** `monthlyOf` (`pf-kit.js:52`), `perMonth` (`analysis.js:583`), `FREQ_DIV` (`onboarding.js:54`).

`spreadMonthsOf` (chia đều giao dịch): thêm `months` = số tháng từ hạn này tới hạn kế (T8→T1 = 5, T1→T8 = 7); `once` = 1.

### 4.2 Thu nhập tháng
- **Dự kiến theo lịch** `Ein(ym) = Σ amount × n(S, ym)` trên các nguồn thu.
- **Thực tế** `Ain(ym) = Σ` giao dịch thu thật (`isRealIncome`) trong tháng. Tách: **đã khớp** (có `incomeId`) và **ngoài kế hoạch**.
- **Tính đều** `monthlyIncome()` = `Σ perMonth(S)`. Đây là số dùng cho hũ, % thu nhập, khả năng đạt mục tiêu (giữ nghĩa hiện nay khi mọi nguồn là hằng tháng, nên test cũ không đổi).
- **Thường xuyên** `monthlyIncome({ mode:'regular' })` = chỉ nguồn `freq:'month'`, dao động thì lấy `amountMin ?? amount`. Dùng cho kịch bản thận trọng.

### 4.3 Chi cố định tháng
- **Tính đều** `Favg = Σ perMonth(r)`, r là Recurring chi đang hoạt động, trừ khoản để dành (`categoryId==='tiet-kiem'` hoặc `kind==='saving'`).
- **Theo lịch** `Fcal(ym) = Σ amount × n(r, ym)` (khoản dao động dùng `amount`; thận trọng dùng `amountMax ?? amount`).
- **Đã trả** `Fpaid(ym)` = giao dịch có `recurringId` và `recurringDue` trong tháng.
- `spendPlan` giữ cách tính đều như hiện nay (base = `monthlyIncome()` tính đều, khoản kỳ chia đều). Dự báo 12 tháng (4.4) cho thấy dòng tiền thật theo lịch, và kế hoạch để dành (4.5) biến "tính đều" thành thật.

### 4.4 Dự báo dòng tiền 12 tháng: `analysis.forecast12({ store, now, months = 12, scenario = 'thuong' })`
Tháng 0 = phần còn lại của tháng hiện tại; tháng 1…12 là các tháng tiếp theo.

```
B0        = spendableTotal() hôm nay
In(m)     = Σ amount × hạn của nguồn thu trong tháng m chưa xử lý
            (hạn đã qua ≤ 10 ngày mà chưa khớp: coi là "sắp nhận" hôm nay; quá 10 ngày: bỏ khỏi dự báo, báo "Lương T1 chưa ghi nhận")
Fix(m)    = Σ amount × hạn Recurring chi trong tháng m chưa xử lý (gồm khoản để dành định kỳ)
Flex(m)   = flexMonthly × hệ số tháng      (tháng 0: × số ngày còn lại / số ngày của tháng)
Goal(m)   = Σ monthlyNeed mục tiêu đang chạy, trừ mục tiêu đã có Recurring để dành gắn goalId (tránh tính 2 lần)
            (tháng 0: phần còn thiếu của tháng này)
Net(m)    = In(m) − Fix(m) − Flex(m) − Goal(m)
B(m)      = B(m−1) + Net(m)                (số dư cuối tháng)
```

**Chi linh hoạt `flexMonthly`**, lấy nguồn đầu tiên có được, ghi lại `flexSource`:
1. `avg3`: trung bình 3 tháng đủ gần nhất của chi tiêu thật không cố định (`!fixed && !recurringId && spreadMonths ≤ 1`). Có 1–2 tháng thì lấy trung bình số tháng đó. Cần ≥ 30 ngày dữ liệu.
2. `budget`: hạn mức tổng − `Favg`.
3. `jars`: tổng hũ chi tiêu (bỏ hũ để dành) − `Favg`.
4. `none`: 0, giao diện ghi "Chưa tính chi linh hoạt, ghi thêm vài tuần để dự báo sát hơn".

Hệ số tháng Tết (Should): tháng chứa mùng 1 Tết (bảng `TET_DATES` trong `presets.js`) nhân `1,5`, trừ khi có dữ liệu tháng đó năm trước. Ví dụ bên dưới **không** bật hệ số này.

**Kịch bản thận trọng** (`scenario:'than-trong'`): thu dao động lấy `amountMin`, chi dao động lấy `amountMax`, Flex × 1,1. Trả thêm `lowCons` để giao diện ghi "Nếu thu nhập thấp: …".

**Gắn cờ từng tháng**
- `tight`: `Net(m) < 0` (tháng đó tự nó không đủ).
- `short`: `B(m) < buffer` (`settings.forecastBuffer`, mặc định 0).
- `heavy`: `Fix(m) > In(m)` (khoản cố định của tháng nhiều hơn thu nhập tháng).

### 4.5 Cảnh báo sớm và kế hoạch để dành (`warnings`)
Duyệt các tháng `tight` theo thứ tự thời gian:
1. Thiếu hụt `D = −Net(m)`.
2. Trừ phần tiền đang có dư: `avail = max(0, B0 − buffer − phần đã dùng cho tháng thiếu trước)`. `D' = D − min(D, avail)`.
3. Các tháng nguồn = tháng không `tight` nằm giữa bây giờ và m. Mỗi tháng nguồn k có dư `Net(k)` (trừ phần đã dành cho tháng thiếu trước).
4. **Rải đều có trần:** chia `D'` đều cho các tháng nguồn. Tháng nào dư ít hơn phần chia thì lấy hết phần dư của tháng đó, phần còn lại chia tiếp cho các tháng kia. Lặp tới khi hết `D'` hoặc hết dư.
5. Kết quả `{ ym, shortfall: D, fromBalance, plan:[{ym, amount}], perMonth: D'/số tháng nguồn, unfunded, causes:[3 khoản lớn nhất của Fix(m)] }`. `unfunded > 0` thì câu cảnh báo đổi sang "Dù để dành hết phần dư vẫn thiếu X: cân nhắc lùi khoản linh hoạt, dùng quỹ dự phòng hoặc hỏi đóng chia kỳ."

Mẫu câu (≤ 2 dòng):
> **Tháng 8 cần ~101tr**: học phí kỳ 1 (48tr) và 3 hợp đồng bảo hiểm (39tr) cùng đến hạn, thu nhập tháng 8 chỉ 45tr. Nên để dành **~12,7tr/tháng từ tháng 2 đến tháng 7**.

Hành động (Should): **"Tạo quỹ khoản lớn"** → tạo Goal `tu-tao` "Quỹ học phí & bảo hiểm", `monthlyNeed = Σ perMonth` của các khoản chi không hằng tháng, gắn ví tiết kiệm.

### 4.6 Lịch năm "tháng nào đóng gì": `store.calendar({ from, months = 12, type })`
→ `[{ ym, items:[{ source, due, amount, kind:'in'|'out' }], totalIn, totalOut, heavy }]`. Dùng cho tab "Lịch năm" (màn Định kỳ) và dải 12 ô của nhóm.

### 4.7 Ví dụ có số liệu (nhà chị Li, dự báo từ 1/1/2027, số dư ví tiêu được 10tr)
**Đầu vào**
- Thu: lương chị Li 25tr ngày 5 · lương anh Tuấn 20tr ngày 10 · thưởng Tết = 1 tháng lương: chị 25tr tháng 1 (20/1), anh 20tr tháng 2 (1/2).
- Bảo hiểm (5 hợp đồng): Nhân thọ Prudential – anh Tuấn 18tr/năm 15/8 · Nhân thọ Manulife – chị Li 15tr/năm 20/8 · Sức khỏe Bảo Việt – Uyên 6tr/năm 5/8 · Sức khỏe PVI gia đình 3tr/quý từ T1 (T1, T4, T7, T10) · Bảo hiểm ô tô 8tr/năm 10/11.
- Học phí Uyên 48tr/kỳ, theo tháng [8, 1], ngày 10 · Trả góp nhà 12tr/tháng ngày 25 · Hóa đơn khác 2tr/tháng.
- Chi linh hoạt (avg3) 15tr/tháng · Để dành mục tiêu du học 5tr/tháng.

**Tính đều**
- Thu nhập tính đều = (45 × 12 + 45) / 12 = 585 / 12 = **48,75tr/tháng** (thường xuyên 45tr).
- Bảo hiểm = (18 + 15 + 6 + 3 × 4 + 8) / 12 = 59 / 12 = **4,92tr/tháng** → dòng nhóm "Bảo hiểm · 5 hợp đồng · ~4,9tr/tháng".
- Chi cố định tính đều = 12 + 2 + 48 × 2 / 12 + 4,92 = 12 + 2 + 8 + 4,92 = **26,92tr/tháng = 55% thu nhập**.
- Còn cho linh hoạt + mục tiêu = 48,75 − 26,92 = 21,83 > 15 + 5 → dư ~1,83tr/tháng ≈ 22tr/năm.

**Theo tháng** (triệu đồng; Fix = trả góp + hóa đơn 14 + khoản theo kỳ; Flex + Goal = 20)

| Tháng | In | Fix (khoản kỳ) | Net | B cuối tháng | Cờ |
|---|---|---|---|---|---|
| T1 | 70 (45 + thưởng chị 25) | 65 (học phí 48, PVI 3) | −15 | −5 | tight, short |
| T2 | 65 (+ thưởng anh 20) | 14 | +31 | 26 | |
| T3 | 45 | 14 | +11 | 37 | |
| T4 | 45 | 17 (PVI 3) | +8 | 45 | |
| T5 | 45 | 14 | +11 | 56 | |
| T6 | 45 | 14 | +11 | 67 | |
| T7 | 45 | 17 (PVI 3) | +8 | 75 | |
| T8 | 45 | 101 (học phí 48, BH 18 + 15 + 6) | −76 | −1 | tight, short, heavy |
| T9 | 45 | 14 | +11 | 10 | |
| T10 | 45 | 17 (PVI 3) | +8 | 18 | |
| T11 | 45 | 22 (BH xe 8) | +3 | 21 | |
| T12 | 45 | 14 | +11 | 32 | |
| **Cả năm** | **585** | **323** | **+22** | | |

**Cảnh báo sinh ra**
1. T1: D = 15. Dùng số dư 10 → còn 5, không còn tháng nguồn (T1 là tháng kế tiếp). Câu: "Tháng 1 thiếu ~5tr: học phí kỳ 2 (48tr) đến hạn 10/1, trước khi thưởng Tết về (20/1). Giữ lại 5tr từ bây giờ hoặc dùng quỹ dự phòng."
2. T8: D = 76, số dư đã dùng hết cho T1. Tháng nguồn T2–T7, dư 31/11/8/11/11/8 = 80 ≥ 76. Rải đều 76 / 6 = 12,67, có trần: T4 = 8, T7 = 8, T3 = T5 = T6 = 11, T2 = 27 (tổng 76). Câu như mẫu 4.5, "~12,7tr/tháng từ tháng 2 đến tháng 7 (tháng 2 có thưởng thì để 27tr)". Chỉ còn 4tr dư, giao diện thêm "khá sát".
3. Gợi ý quỹ khoản lớn: (96 + 59) / 12 = **12,9tr/tháng**.

**Lịch năm (chi theo kỳ)**: T1 học phí 48 + PVI 3 · T4 PVI 3 · T7 PVI 3 · T8 học phí 48 + Pru 18 + Manulife 15 + Bảo Việt 6 · T10 PVI 3 · T11 BH xe 8.

Bộ số này là fixture test `tests/fixtures/state-income.json` (AC-I12 đến AC-I14).

---

## 5. Mô hình dữ liệu và API store

### 5.1 Khuôn lịch chung
```js
/**
 * @typedef {Object} Schedule  — dùng chung cho Income và Recurring
 * @property {'week'|'month'|'quarter'|'year'|'months'|'once'} freq
 * @property {number} interval          1; 'month' + 6 = mỗi kỳ; 'month' + N = mỗi N tháng
 * @property {number|null} day          1–31 (31 = cuối tháng) | 0–6 khi 'week' | null = chưa rõ ngày
 * @property {number[]=} days           nhiều ngày trong tháng (2 lần/tháng); có thì day = days[0]
 * @property {number|null=} month       1–12: tháng neo cho 'year' | 'quarter' | 'month' interval > 1
 * @property {number[]=} months         1–12, khi freq = 'months'
 * @property {string} startDate         'YYYY-MM-DD'; 'once' = ngày duy nhất
 * @property {string|null} endDate
 */
```
**Quy tắc neo duy nhất:** `month` có thì neo theo `month`, không thì theo tháng của `startDate` (sửa G9). `day: null`: thu tính vào **cuối tháng**, chi tính vào **ngày 1** (thận trọng), không nhắc, không tính "đã có ngày nhận".

### 5.2 Mô-đun mới `js/schedule.js` (thuần, không đụng state)
```js
export function dueDates(s, from, to) → string[]            // thay store.dueDates, analysis.duesBetween, pf-kit.nextDueLocal
export function nextDue(s, after, handled = () => false) → string|null
export function perMonth(s) → number                       // 4.1
export function gapMonths(s, due) → number                 // cho spreadMonthsOf
export function scheduleLabel(s) → string                  // "Hằng năm · 15/8", "Theo tháng · 10/8, 10/1", "2 lần/tháng · 5, 20"
export function toRRule(s) → string                        // .ics: 'months' → FREQ=YEARLY;BYMONTH=8,1 ; days → BYMONTHDAY=5,20 ; 'once' → không RRULE
export const FREQ_OPTIONS = [...]                          // bảng 2.5 (id, name, toSchedule(fields), fromSchedule(s))
```
`store.dueDates` và `analysis.duesBetween` giữ tên, chỉ gọi lại `schedule.dueDates`.

### 5.3 Thực thể
```js
/** Nguồn thu — profile.incomes[] (mở rộng, mọi trường mới đều tùy chọn) */
Income = Schedule & {
  id, type: 'thu',                       // luôn 'thu' để bộ vẽ chung dùng được
  name, incomeKind: IncomeKind, kind: 'luong'|'kinh-doanh'|'thu-them'|'cho-thue'|'luong-huu'|'khac', // kind = bản cũ, suy ra
  memberId: string,                      // 'me' | memberId | 'ca-nha'
  amount, variable: boolean,             // variable = amountVaries (giữ tên cũ)
  amountMin: number|null, amountMax: number|null,
  categoryId: string,                    // theo bảng 2.3
  accountId: string|null, autoLog: 'ask'|'auto'|'off', remindDaysBefore: number,
  lastLoggedDue: string|null, skipped: string[], active: boolean,
  gross: number|null,                    // Could, chỉ ghi chú
  recurringId: null                      // trường cũ, luôn null sau migrate
}
/** @typedef {'luong'|'thuong'|'luong-13'|'phu-cap'|'lam-them'|'kinh-doanh'|'cho-thue'|'lai-co-tuc'|'luong-huu'|'duoc-cho'|'khac'} IncomeKind */

/** Recurring — thêm trường, tất cả tùy chọn */
Recurring += Schedule & {
  templateId: string|null,               // 'bao-hiem' | 'hoc-phi' | 'tra-gop' | … | 'custom:<slug>'
  amountMin, amountMax: number|null,
  insuredIds: string[]|null, provider: string|null, coverage: number|null, insKind: string|null, // bảo hiểm
  splitDismissed: boolean
}

Transaction += { incomeId: string|null, incomeDue: string|null }   // khoản thu khớp nguồn
Profile     += { singleEarner: boolean }                            // insurances: [] (đã chuyển hết)
Settings    += { forecastBuffer: 0 }
```

### 5.4 Migrate (trong `ensureShape`, chạy một lần, đánh dấu `meta.migrations` có `'income-schedule-1'`)
1. `profile.incomes[]` thiếu trường: `type:'thu'`, `freq:'month'`, `interval:1`, `incomeKind` = ánh xạ ngược từ `kind`, `memberId:'me'`, `amountMin/Max:null`, `categoryId` theo loại, `autoLog:'ask'`, `active:true`, `startDate` = ngày giao dịch cũ nhất hoặc hôm nay, `lastLoggedDue:null`, `skipped:[]`. `day` giữ nguyên, kể cả `null`.
2. `Recurring` có `type:'thu'` → chuyển thành Income (giữ `id`, lịch, `lastLoggedDue`, `skipped`). Giao dịch có `recurringId` trỏ tới nó: đặt `incomeId = id`, `incomeDue = recurringDue`, giữ `recurringId` (mã cũ đọc không vỡ).
3. `profile.insurances[]`: có `recurringId` → chép `memberIds → insuredIds`, `coverage`, `kind → insKind` vào Recurring đó. Không có → tạo Recurring `kind:'insurance'`, `templateId:'bao-hiem'`, lịch lấy từ `freq` + `renewDate` (không có `renewDate` thì `day:null`, `autoLog:'off'`). Xong đặt `profile.insurances = []`; `noInsurance` giữ.
4. `Recurring` thiếu `templateId`: trùng tên gợi ý → id gợi ý; `kind:'insurance'` → `bao-hiem`; `kind:'debt'` → `tra-gop`; còn lại `null`.
5. `importJSON` file cũ cũng chạy đủ bước 1–4.

Không đổi: khóa `jingle:v2`, `state.version = 2`, `settings.monthlyIncome` (vẫn mirror = `monthlyIncome()`), `saveProfile({incomes})` thay cả mảng (test `store.test.mjs:293-295`), `saveSettings({monthlyIncome})` sửa nguồn duy nhất (test `:98-100`), số Recurring của fixture (`:361`).

### 5.5 API store mới hoặc đổi
```js
store.incomes({ memberId, active = true } = {}) → Income[]
store.income(id) → Income|null
store.saveIncome(partial) → Income            // điền mặc định theo incomeKind, kind cũ, categoryId; commit + mirror monthlyIncome
store.deleteIncome(id)                        // có giao dịch khớp → active:false; không có → xóa
store.logIncome(id, { due, amount, date, accountId }) → tx     // input:'recurring', gắn incomeId/incomeDue
store.skipIncome(id, due)
store.matchIncomeDue(draft) → { income, due } | null            // 2.7
store.monthlyIncome({ mode = 'avg' } = {}) → number             // 'avg' | 'regular' (4.2)
store.monthPlan(ym) → {                                         // thẻ "Tháng này"
  incomeExpected, incomeReceived, incomeUnplanned, fixedExpected, fixedPaid,
  items: [{ source, kind:'in'|'out', due, amount, status: 'da-nhan'|'da-tra'|'cho'|'tre'|'bo-qua', txId }] }
store.upcoming({ days, now, includeIncome = false })            // mỗi khoản báo trước max(days, remindDaysBefore); kết quả thêm kind:'in'|'out'
store.calendar({ from, months = 12, type }) → (4.6)
store.recurringGroups({ type = 'chi' } = {}) → [{ key, name, icon, items, count, monthly, nextDue }]
store.splitRecurring(id, n) → Recurring[]                        // 3.5
store.suggestSplits() → [{ recurringId, templateId, reason }]
store.duplicateRecurring(id, patch = {}) → Recurring             // "+ Thêm hợp đồng nữa", "Nhân bản"
store.profileCompletion()                                        // incomes: ≥1 nguồn có ngày, và (không có vợ/chồng hoặc ≥2 nguồn hoặc singleEarner)
                                                                 // insurance: có Recurring kind 'insurance' hoặc noInsurance
analysis.forecast12({ store, now, months = 12, scenario }) → {
  start, flexMonthly, flexSource, months: [{ ym, in, fix, flex, goal, net, balance, events, tight, short, heavy }],
  warnings: [(4.5)], lowCons }
analysis.cashflow(...)                                           // đọc nguồn thu qua schedule.dueDates (mọi tần suất)
```
`addTransaction` với `repeat` và `type:'thu'` → `saveIncome` thay `saveRecurring`. Mọi hàm mới bọc `typeof store.x === 'function'` ở view (cách làm Gói B/C bản 2).

---

## 6. Màn hình và luồng

Nguyên tắc chung (DESIGN §1): mỗi màn 1 số to; danh sách co 1 dòng; nhóm ≥ 2 khoản thì co thành 1 dòng nhóm; chi tiết để sau `<details>` hoặc sheet; màu chỉ báo trạng thái (thu xanh, cảnh báo cam, thiếu đỏ).

| Màn | Thay đổi | Thứ tự thông tin |
|---|---|---|
| **Khởi tạo · Thu nhập** | Thay bước 1 ô bằng danh sách nguồn (2.4) | Tiêu đề → chip nguồn → danh sách co gọn (1 thẻ mở) → dòng tổng dính đáy |
| **Khởi tạo · Khoản cố định** | Nhiều dòng mỗi nhóm, "Có mấy hợp đồng?", "+ Thêm hợp đồng nữa", dòng nhóm co gọn, hỏi lại khi kỳ tới > 300 ngày (3.3, 2.5) | Chip (có số đếm) → danh sách nhóm/dòng → thẻ tổng → dòng tổng |
| **Khởi tạo · Xong** | Dòng Thu nhập: "2 nguồn · ≈ 45tr/tháng · +45tr thưởng/năm". Dòng Khoản cố định: "8 khoản · tính đều ~26,9tr/tháng" | |
| **Hồ sơ (danh sách)** | Dòng "Thu nhập & ngày nhận": "2 người · 3 nguồn · ~48,8tr/tháng". Dòng "Bảo hiểm": "5 hợp đồng · ~4,9tr/tháng" | |
| **Hồ sơ → Thu nhập** | Thẻ tổng, nhóm theo người, form đầy đủ (2.6) | Số tính đều → nhóm người → nguồn → "+ Thêm nguồn thu" |
| **Hồ sơ → Bảo hiểm** | Đọc/ghi Recurring `insurance`, gợi ý tách (3.4, 3.5) | Tổng "/tháng" → hợp đồng theo người được bảo hiểm → dải 12 ô |
| **Khoản định kỳ** | Tab: **Sắp tới · Tất cả · Lịch năm**. Tất cả nhóm theo `templateId`. Sắp tới có cả khoản thu (nút "Đã nhận"). Lịch năm: 12 dòng tháng co gọn "Tháng 8 · 4 khoản · 87tr ⚠", mở ra thấy từng khoản; chip lọc Chi / Thu / Cả hai | Thẻ hero giữ nguyên số "Mỗi tháng cố định chi khoảng", dòng phụ thêm "· 55% thu nhập" |
| **Form Định kỳ** | Bộ chọn lịch chung, "Còn mấy kỳ", ô bảo hiểm, "Nhân bản"; Khoản thu → form nguồn thu | Tên → Số tiền → Lịch (+ kỳ tới) → Thêm chi tiết |
| **Trang chủ · Sắp đến hạn** | Báo trước theo từng khoản; có khoản thu "+25tr · Lương của tôi · hôm nay [Đã nhận]"; tối đa 2 dòng | |
| **Trang chủ · Tháng này** (mới) | Thẻ gọn dưới "Sắp đến hạn", trên "Gần đây". Chỉ hiện khi có ≥ 1 nguồn thu và ≥ 1 khoản cố định. Số 15px, không có số to | Dòng 1 "Thu dự kiến 70tr · đã nhận 25tr" + thanh mảnh. Dòng 2 "Cố định 65tr · đã trả 3tr" + thanh. Dòng 3 (chỉ khi có cảnh báo trong 3 tháng tới, màu cam): câu 4.5 rút gọn → `#/reports?dim=forecast` |
| **Báo cáo · 12 tháng tới** (mới, fold dưới "30 ngày tới") | Meta trên tiêu đề fold: badge "Tháng 8 căng" hoặc "Ổn cả năm" | Biểu đồ cột số dư cuối tháng (cột âm đỏ, đường 0) → "Tháng cần lưu ý" (cảnh báo + kế hoạch, nút "Tạo quỹ khoản lớn") → `<details>` "Từng tháng" (In · Cố định · Linh hoạt · Để dành · Còn) → `<details>` "Giả định" (số dư đầu, nguồn chi linh hoạt, kịch bản thận trọng) |
| **Ghi nhanh (capture)** | Khoản thu khớp nguồn: chip "✓ Lương anh Tuấn · kỳ 10/1 · Bỏ khớp"; hòa điểm thì hỏi "Lương của ai?" | |

Câu chữ chuẩn (giọng Kipi, không viết tắt khó hiểu): "Nhà mình có những khoản thu nào?" · "Số tiền về tài khoản, gần đúng là được." · "Nhà mình có mấy hợp đồng?" · "+ Thêm hợp đồng nữa" · "Kỳ tới: 15/08/2027" · "Tách ra để Kipi nhắc đúng ngày từng hợp đồng." · "Chưa tính chi linh hoạt, ghi thêm vài tuần để dự báo sát hơn."

---

## 7. Tiêu chí chấp nhận

| AC | Kiểm |
|---|---|
| AC-I1 | Khởi tạo nhà 2 người: nhập lương 25tr ngày 5 và lương vợ/chồng 20tr ngày 10 trong **≤ 6 thao tác** từ khi vào bước, tạo đúng 2 Income với `memberId` khác nhau; dòng tổng ghi "2 nguồn · ≈ 45tr/tháng". |
| AC-I2 | Chip "Lương của {tên}" chỉ hiện khi bước Gia đình có vợ/chồng; "Thưởng Tết" + "Cả hai" tạo 2 Income `freq:'months'`. |
| AC-I3 | `monthlyIncome()` với 25tr/tháng + 20tr/tháng + thưởng 45tr theo tháng [1] = **48.750.000**; `mode:'regular'` = 45.000.000. |
| AC-I4 | Nguồn dao động 3tr (2–6tr): kịch bản thận trọng dùng 2tr; kịch bản thường dùng 3tr. |
| AC-I5 | Ghi "nhận lương 20 triệu" ngày 9/1 vào ví của anh Tuấn → khớp Income anh Tuấn kỳ 10/1 (`incomeId`, `incomeDue`), không khớp lương chị Li; xóa giao dịch thì `lastLoggedDue` trở về như cũ. |
| AC-I6 | Hai nguồn cùng 20tr, cùng ngày, cùng ví → không tự khớp, capture hỏi "Lương của ai?". |
| AC-I7 | Khởi tạo: chạm Bảo hiểm → chọn "5" → tạo 5 dòng; chạm lại chip Bảo hiểm **không** bỏ dòng nào; lưu ra **5 Recurring** `templateId:'bao-hiem'` với lịch riêng từng cái. |
| AC-I8 | "+ Thêm hợp đồng nữa" tạo dòng mới giữ chu kỳ/ngày/tháng, số tiền và tên trống. |
| AC-I9 | Quay lại bước Khoản cố định sau khi lưu 5 hợp đồng: thấy đủ 5 dòng (nạp theo `recId`), lưu lại không tạo trùng. |
| AC-I10 | Màn Định kỳ: nhóm hiện "Bảo hiểm · 5 hợp đồng · ~4,9tr/tháng" với dữ liệu 4.7; mở ra có dải 12 ô đúng các tháng T1, T4, T7, T8, T10, T11. |
| AC-I11 | `dueDates` các lịch: học phí `months:[8,1]` ngày 10 trong năm 2027 → `2027-01-10, 2027-08-10`; `days:[5,20]` → 24 hạn/năm; `month` interval 4 neo T3 → T3, T7, T11; `once` → 1 hạn; ngày 31 tháng 2 → ngày cuối tháng. `store.dueDates` và `analysis.duesBetween` cho **cùng kết quả** trên mọi lịch test. |
| AC-I12 | `forecast12` trên fixture 4.7 cho đúng bảng In/Fix/Net/B từng tháng (±1.000đ) và tổng năm +22tr. |
| AC-I13 | Cảnh báo T1 (thiếu 5tr sau khi dùng số dư) và T8 (76tr, kế hoạch T2 27 · T3 11 · T4 8 · T5 11 · T6 11 · T7 8, `perMonth ≈ 12,67tr`); không có cảnh báo tháng khác. |
| AC-I14 | `calendar` 12 tháng trả đúng lịch năm 4.7; tháng 8 có `heavy:true`. |
| AC-I15 | Khoản thu đã khớp trong tháng không bị cộng lại vào dự báo (không tính 2 lần, như AC26). |
| AC-I16 | Migrate: dữ liệu cũ `incomes:[{amount:25e6, day:5}]` → Income `freq:'month'`, `memberId:'me'`; `Recurring` `type:'thu'` chuyển thành Income, giao dịch cũ có `incomeId`; `profile.insurances` có 2 mục (1 có, 1 không `recurringId`) → còn đúng 2 Recurring bảo hiểm, `insurances` rỗng. Chạy migrate lần 2 không đổi gì. |
| AC-I17 | Toàn bộ test hiện có đạt nguyên (store 76, analysis 59, parser 208, các file khác) mà không sửa assertion cũ. |
| AC-I18 | Recurring "Bảo hiểm" 12tr duy nhất, nhà 3 người → hiện gợi ý tách; Tách 3 → bản gốc giữ `id` và giao dịch cũ, có thêm 2 bản trống; "Chỉ 1 hợp đồng" → không hiện lại. |
| AC-I19 | Sửa phí trong Hồ sơ → Bảo hiểm thì Recurring đổi theo (không còn 2 nơi lưu). |
| AC-I20 | Trang chủ: khoản bảo hiểm `remindDaysBefore:7` hiện ở "Sắp đến hạn" từ 7 ngày trước; lương hôm nay có nút "Đã nhận" tạo giao dịch thu khớp nguồn. |
| AC-I21 | Thẻ "Tháng này" chỉ có số 15–18px; màn đầu Trang chủ vẫn ≤ 4 khối (DESIGN §1.2); không lộ màu cứng ở chế độ tối. |
| AC-I22 | Chọn tháng đã qua cho khoản năm (kỳ tới > 300 ngày) → hiện câu hỏi xác nhận 1 chạm. |
| AC-I23 | File .ics: khoản `months:[8,1]` ra `RRULE:FREQ=YEARLY;BYMONTH=8,1;BYMONTHDAY=10`; `once` không có RRULE. |

---

## 8. Chia gói làm song song

| Gói | Việc | File (chỉ gói này sửa) | Phụ thuộc |
|---|---|---|---|
| **A · Lõi dữ liệu & tính toán** | `schedule.js`; mở rộng Income/Recurring; migrate 5.4; API 5.5; `matchIncomeDue`; `forecast12`, `calendar`, `monthPlan`; `cashflow` đọc mọi tần suất; parser giữ người nhận khoản thu; `spreadMonthsOf`; `INCOME_KINDS`, `INCOME_KIND_LEGACY`, `COMMON_FIXED.multi`, `TET_DATES`; fixture 4.7 | `js/schedule.js` (mới), `js/store.js`, `js/analysis.js`, `js/data/presets.js`, `js/parser.js`, `tests/schedule.test.mjs` (mới), `tests/store.test.mjs`, `tests/analysis.test.mjs`, `tests/parser.test.mjs`, `tests/fixtures/state-income.json` (mới) | — |
| **B · Nhập liệu** | Khởi tạo bước Thu nhập và Khoản cố định; Hồ sơ → Thu nhập, Bảo hiểm; màn Định kỳ (nhóm, Lịch năm, tách, nhân bản); bộ chọn lịch chung; `pf-kit` bỏ `nextDueLocal`/`monthlyOf`/`FIXED_FREQS` riêng, dùng `schedule.js` | `js/views/onboarding.js`, `js/views/profile.js`, `js/views/recurring.js`, `js/views/pf-kit.js`, `css/settings.css` | Chữ ký API của A |
| **C · Hiển thị & phân tích** | Trang chủ (Sắp đến hạn theo từng khoản + khoản thu, thẻ "Tháng này"); Báo cáo fold "12 tháng tới"; `bars` hỗ trợ giá trị âm/màu theo cột; capture chip khớp nguồn thu | `js/views/home.js`, `js/views/reports.js`, `js/views/capture.js`, `js/charts.js`, `css/home.css`, `css/reports.css` | Chữ ký API của A |

**Cách phối hợp**
- **Ngày 1:** A đẩy `schedule.js` hoàn chỉnh (thuần, có test) và **khung** các hàm 5.5 trả dữ liệu đúng kiểu, cùng fixture `state-income.json`. B và C nạp fixture bằng `store.importJSON()` để dựng giao diện, bọc mọi hàm mới bằng `typeof store.x === 'function' ? … : dựphòng`.
- B và C không sửa file của A. Cần đổi hợp đồng API thì ghi vào báo cáo gói, A quyết.
- Thứ tự ưu tiên trong mỗi gói: **Must** = G1, G2, G3, G5, G7, G9, dự báo 12 tháng + cảnh báo (A, B, C) · **Should** = gợi ý tách, Lịch năm, thẻ Tháng này, quỹ khoản lớn, hệ số Tết · **Could** = ô số trước thuế, kịch bản thận trọng hiển thị riêng.
- Kết thúc: chạy toàn bộ `tests/*.test.mjs`, đi lại kịch bản 4.7 trên Chrome 390×844 cả Sáng và Tối, chụp các màn ở mục 6.
