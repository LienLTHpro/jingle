# Jingle — Hệ thống thiết kế (bản 2)

Phản hồi bản 1: chữ và khối **to**, có màn **nhiều thông tin quá**, màu xanh **tối/chìm**. Mục tiêu bản 2 là **nhẹ, thoáng, tươi, tự tin**.
Tinh thần tham khảo: Copilot Money (bình tĩnh, nhiều khoảng trắng), Wise/Revolut (màu tươi đi với chữ đậm),
Monzo/Duolingo (vui vẻ, thân thiện). Cảm giác Jingle phải giống tiếng đồng xu leng keng: nhẹ, vui, rõ ràng.

Token nằm ở `css/tokens.css`, thành phần dùng chung ở `css/base.css`. **Không viết màu cứng** trong file khác.

---

## 1. Nguyên tắc

1. **Mỗi màn làm một việc chính** và chỉ có **một hành động chính** (một nút `btn--primary` hoặc FAB mic).
2. **Màn đầu (không cuộn) chỉ có 3–4 khối nhìn thấy.** Phần còn lại để dưới, hoặc thu gọn (`.collapse`), hoặc chuyển vào màn chi tiết.
3. **Số quan trọng nhất to nhất (34px), mỗi màn chỉ một số như vậy.** Các số khác chỉ 15–18px, nhãn 12–13px màu nhạt.
4. **Dùng màu để báo trạng thái, không để trang trí.** Khoản chi để màu chữ thường. Chỉ khoản thu (xanh), cảnh báo (cam), vượt ngưỡng (đỏ) và khoảnh khắc đồng xu (vàng) mới có màu.
5. **Không dùng chữ IN HOA cho nhãn.** Tiêu đề mục viết thường như câu, 15px, đậm 600.
6. **Chữ đậm tối đa 600.** 700 chỉ để cho logo. Số tiền lớn cũng chỉ 600, giãn chữ −0.03em.
7. **Bố cục theo lưới 4/8.** Lề màn hình 20px, khoảng giữa các mục 28px, trong thẻ 16px, giữa hai thẻ 12px.
8. **Vùng chạm tối thiểu 44px.** Phần tử nhìn nhỏ hơn 44px (chip 32px, icon-btn 40px, công tắc) thì được nới vùng chạm bằng `::after`.

---

## 2. Thương hiệu: "Bạc hà điện + Vàng đồng xu" (bàn giao cho designer logo)

### Đã cân nhắc 3 phương án

| PA | Màu chính / nhấn | Ưu | Nhược | Kết luận |
|---|---|---|---|---|
| **A** | **Bạc hà điện `#00D4A1`** + **vàng đồng xu `#FFC83D`** | Rất tươi, trẻ, "tiền bạc" và "đồng xu leng keng" rõ ràng. Màu xanh lá gắn với tiền và tiết kiệm. Chữ xanh rừng đậm trên nền bạc hà đạt 6.4:1 (theo kiểu Wise). | Chữ trắng trên nền bạc hà không đọc được, nên phải dùng chữ đậm | **Chọn** |
| B | Teal điện `#12C9B7` + hồng san hô `#FF6B8B` | Vui, nữ tính, nổi bật | Hồng san hô dễ lẫn với màu chi/cảnh báo. Chữ trắng trên hồng chỉ đạt 3:1 | Loại |
| C | Tím điện `#6C4CF5` + bạc hà (kiểu Revolut/Cake) | Hiện đại, chữ trắng đạt 5.3:1 | Lạnh, giống app ngân hàng số. Mất chất xanh "tiền tiết kiệm" của bản 1. Ít "leng keng" | Loại |

**Lý do chọn A:** phương án này đổi màu chìm (`#0E7C66`) sang màu phát sáng mà vẫn giữ được gốc xanh. Vàng đồng xu chính là âm thanh "jingle" khi chuyển thành màu. Nhờ dùng chữ xanh rừng đậm trên nền bạc hà, nút chính vừa tươi vừa đọc rõ.

### Bảng màu thương hiệu

| Vai trò | Token | Hex |
|---|---|---|
| Màu chính, nền (nút, FAB, chip chọn, thanh tiến độ) | `--primary` | `#00D4A1` Bạc hà điện |
| Chữ / icon trên nền màu chính | `--on-primary` | `#003D2E` Xanh rừng |
| Chữ màu chính (link, tab đang chọn, số nhấn) | `--primary-ink` (= `--primary-600`) | `#007A5E` |
| Nền nhạt (nút mềm, ô chọn) | `--primary-50` | `#E3FBF3` |
| Viền focus, sóng mic | `--primary-300` | `#6FF0CC` |
| Gradient UI (FAB, nút mic) | `--primary-grad` | `#3EF0C0 → #00D4A1 → #00BFA6` (140°) |
| **Gradient logo / màn chào** | `--brand-grad` | `#3EF0C0 → #00D4A1 → #00BFA6 → #12B5C9` (135°) |
| Điểm nhấn: vàng đồng xu | `--accent` | `#FFC83D` (chữ trên nó dùng `--on-accent #3A2A00`) |
| Chữ vàng đậm | `--accent-ink` | `#7A4E00` |
| Nền vàng nhạt | `--accent-50` | `#FFF4D1` |
| Nền thẻ hero | `--hero-grad` | bạc hà rất nhạt `#D6FBEE → #FFFFFF` cùng ánh vàng 26% ở góc trên phải |

**Gợi ý cho logo:** nền vuông bo 28% phủ `--brand-grad`. Hình chính (mic hoặc chữ J) vẽ bằng `#003D2E` hoặc trắng nếu nét dày ≥ 3px. Thêm một đồng xu `#FFC83D` nhỏ ở góc trên phải, có thể kèm 2–3 vạch "leng keng". **Tránh** dùng chữ trắng mảnh trên bạc hà, vì độ tương phản chỉ 1.9:1. Icon maskable cần chừa vùng an toàn 10%.

**Cách dùng vàng:** chỉ cho khoảnh khắc đồng xu, gồm ánh trên hero, đồng xu ở màn chào, huy hiệu "Tổng kết", số tiền "tiết kiệm được" trong gợi ý và màn hoàn thành. **Tối đa 1 chỗ vàng mỗi màn.**

---

## 3. Màu nền và màu chữ

| Token | Sáng | Tối | Dùng cho |
|---|---|---|---|
| `--bg` | `#FAFAF7` trắng ngà | `#101614` | nền màn |
| `--surface` | `#FFFFFF` | `#18201D` | thẻ, sheet |
| `--surface-2` | `#F6F6F2` | `#1E2724` | ô bên trong thẻ, nền icon hàng |
| `--surface-tint` | `#F2FBF7` | `#16261F` | khối nhấn nhẹ (lời khuyên, đầu danh sách gợi ý) |
| `--bg-deep` | `#F1F1EC` | `#0B100E` | rãnh thanh tiến độ, segmented |
| `--line` / `--line-strong` | `#ECECE6` / `#DCDCD4` | `#26302C` / `#33403A` | đường kẻ / viền ô nhập, chip |
| `--ink` | `#1B2420` | `#EAF0ED` | chữ chính |
| `--ink-2` | `#4B5752` | `#A9B5AF` | chữ phụ |
| `--ink-3` | `#66716C` | `#8C9893` | nhãn nhỏ, ngày giờ (đạt AA ở 12px) |
| `--ink-4` | `#9BA49F` | `#5E6A65` | **chỉ** cho placeholder và trang trí |

Màu ngữ nghĩa có hai bản: **bản nền** (`--expense`, `--income`, `--warn`, `--danger`, `--ok`), dùng cho thanh, chấm, biểu đồ, và **bản chữ `-ink`**, đạt AA. **Chữ có màu luôn dùng bản `-ink`.**

### Độ tương phản (tính bằng script `/home/claude/qa/tools/contrast.py`, theo công thức WCAG 2.1)

| Cặp | Màu | Tỉ lệ | Mức |
|---|---|---|---|
| Chữ nút chính trên Bạc hà điện | `#003D2E` / `#00D4A1` | **6.40:1** | AA |
| Chữ trên đầu sáng gradient | `#003D2E` / `#3EF0C0` | 8.45:1 | AA |
| Chữ trên đầu đậm gradient | `#003D2E` / `#00BFA6` | 5.27:1 | AA |
| (Loại) chữ trắng trên Bạc hà điện | `#FFFFFF` / `#00D4A1` | 1.92:1 | không đạt, nên không dùng |
| Chữ màu chính trên thẻ trắng | `#007A5E` / `#FFFFFF` | **5.32:1** | AA |
| Chữ màu chính trên nền | `#007A5E` / `#FAFAF7` | 5.09:1 | AA |
| Chữ màu chính trên nút mềm | `#007A5E` / `#E3FBF3` | 4.91:1 | AA |
| Chữ chính trên nền | `#1B2420` / `#FAFAF7` | 15.22:1 | AA |
| ink-2 trên trắng | `#4B5752` / `#FFFFFF` | 7.54:1 | AA |
| ink-3 trên trắng (12px) | `#66716C` / `#FFFFFF` | 5.07:1 | AA |
| ink-3 trên surface-2 | `#66716C` / `#F6F6F2` | 4.68:1 | AA |
| Chữ chính trên hero (điểm đậm nhất) | `#1B2420` / `#D6FBEE` | 14.31:1 | AA |
| ink-3 trên hero | `#66716C` / `#D6FBEE` | 4.56:1 | AA |
| Chữ thu | `#0A7A55` / `#FFFFFF` | 5.35:1 | AA |
| Chữ chi | `#C2412D` / `#FFFFFF` | 5.14:1 | AA |
| expense-ink trên expense-50 | `#C2412D` / `#FDEDE9` | 4.52:1 | AA |
| warn-ink trên warn-50 | `#9A5A06` / `#FDF3E0` | 4.97:1 | AA |
| danger-ink trên danger-50 | `#B83232` / `#FBE8E8` | 5.03:1 | AA |
| Chữ trên Vàng đồng xu | `#3A2A00` / `#FFC83D` | 8.99:1 | AA |
| accent-ink trên accent-50 | `#7A4E00` / `#FFF4D1` | 6.55:1 | AA |
| Tối: chữ chính trên nền | `#EAF0ED` / `#101614` | 15.86:1 | AA |
| Tối: ink-3 trên thẻ | `#8C9893` / `#18201D` | 5.56:1 | AA |
| Tối: chữ màu chính trên thẻ | `#5FF0C8` / `#18201D` | 11.70:1 | AA |
| Tối: chữ nút chính | `#003D2E` / `#1FE3B0` | 7.42:1 | AA |
| Tối: chữ chi / chữ thu | `#FF8E78` · `#5AD9A0` / `#18201D` | 7.44 · 9.39:1 | AA |

`--on-primary` bây giờ là màu **xanh rừng đậm**, không còn là trắng. Với chữ trên các nền màu đậm khác (tooltip, màu hũ), dùng `--on-color` (trắng).

---

## 4. Chữ (Be Vietnam Pro; số dùng `tabular-nums`)

| Token | Cỡ | Dùng cho |
|---|---|---|
| `--fs-hero` | **34px** / 600 | số tiền chính, **1 chỗ/màn** (hero, thẻ xác nhận, kết quả mục tiêu) |
| `--fs-3xl` | 28px | số lớn khi màn hẹp hoặc số dài |
| `--fs-2xl` | 22px / 600 | tiêu đề trang (`.page-head h1`), tiêu đề bước khởi tạo |
| `--fs-xl` | 18px | lời chào, số liệu phụ (`.kpi--lg`), tên phần lớn |
| `--fs-lg` | 16px / 600 | tiêu đề thẻ, tiêu đề sheet |
| `--fs-md` | **15px** | thân bài, tiêu đề hàng, số tiền trong hàng |
| `--fs-sm` | 13px | dòng phụ, chip, nhãn ô nhập, link |
| `--fs-xs` | 12px | ngày giờ, chú thích, nhãn KPI |

Đậm: 400 cho thân, 500 cho tiêu đề hàng và nhãn, 600 cho tiêu đề và số. `--fw-bold` = 600, `--fw-black` = 700 (đã hạ so với bản 1).

## 5. Khoảng cách, bo góc, bóng

- Khoảng cách: `--sp-1..10` = 4, 8, 12, 16, 20, 24, 32, 40. `--gutter` 20px (lề màn). `--sp-section` 28px (giữa các mục).
- Bo góc theo cấp: hero `--r-xl` 20 > thẻ `--r-lg` 16 > ô, nút vuông `--r-md` 12 > nhỏ `--r-sm` 8. Nút và chip bo tròn hẳn (pill).
- Bóng: `--sh-1` là viền tóc 1px cộng bóng 2px (mặc định cho thẻ). `--sh-2` dùng cho phần nổi (nút mic). `--sh-3` dùng cho sheet và toast. Không dùng bóng đậm cho thẻ thường.
- Kích thước: nút `--btn-h` 44, chip `--chip-h` 32, hàng `--row-h` 56, icon hàng 36, icon-btn 40, tab bar 60, FAB 56.

---

## 6. Thành phần (`base.css`)

| Class | Ghi chú |
|---|---|
| `.card`, `.card--flush`, `.card--tint`, `.card--hero` | hero **sáng** (`--hero-grad`, chữ `--ink`). Đừng dùng chữ trắng hay lớp phủ trắng bên trong. |
| `.btn--primary` | nền bạc hà, chữ xanh rừng. **1 nút/màn.** |
| `.btn--soft` / `.btn--outline` / `.btn--ghost` / `.btn--danger` | hành động phụ |
| `.icon-btn` | 40px, vùng chạm 44 |
| `.chip` (`aria-pressed`) | 32px. Khi chọn: nền `primary-50`, viền `primary`, chữ `primary-ink` (không tô đặc). |
| `.segmented` | 34px, nút đang chọn có nền trắng |
| `.row` / `.row__icon` / `.row__title` / `.row__sub` / `.row__end` | 56px, icon 36px. Tiêu đề 15/500, dòng phụ 12 `ink-3`. |
| `.amt-chi` / `.amt-thu` | chi dùng màu chữ thường, thu dùng `income-ink` |
| `.progress` | 6px (hũ nhỏ: 4px) |
| `.badge--ok/warn/over/neutral/accent` | 12px/500 |
| `.page-head`, `.section-title` | tiêu đề trang 22px. Tiêu đề mục 15/600, không viết hoa. |
| `.empty` | biểu tượng 36px, tiêu đề 16px, 1 câu, 1 nút `btn--soft` |
| `.sheet`, `.toast` | toast **sáng** (nền trắng) với chấm trạng thái, nút hoàn tác dạng viên thuốc |
| **Mới:** `.stack` (`--sm`/`--lg`) | xếp dọc với khoảng cách đều, đặt bằng `--stack-gap` |
| **Mới:** `.cluster` (`--between`) | hàng ngang tự xuống dòng |
| **Mới:** `.section` + `.section__head` + `.section__link` | mỗi mục cách nhau 28px. Đầu mục gồm tiêu đề bên trái, link "Xem tất cả" bên phải. |
| **Mới:** `.kpi` (`__label`, `__value`, `--lg`), `.kpi-row` | số liệu gọn: nhãn 12 nhạt, số 15 (hoặc 18) |
| **Mới:** `.collapse` | xem mẫu bên dưới |
| **Mới:** `.muted`, `.small`, `.tiny`, `.divider` | tiện ích chữ |

```html
<!-- Thu gọn: JS chỉ cần đổi aria-expanded và chữ trên nút -->
<div class="collapse" style="--collapse-h: 160px">
  <div class="collapse__body">…</div>
  <button class="collapse__toggle" aria-expanded="false">Xem thêm</button>
</div>
<!-- Không cần JS -->
<details class="collapse"><summary>Xem 4 nhận xét khác</summary> … </details>
```

---

## 7. Bố cục từng màn

### 7.1 Trang chủ: "Tháng này mình đang thế nào, và ghi nhanh"

Thứ tự khối:
1. **Đầu trang:** lời chào 18px/500, ngày 13px `ink-3`. Bên phải là icon-btn cài đặt.
2. **Hero (sáng):** nhãn "Tháng 12 · đã chi" 13px, **số đã chi 34px**, thanh 6px, **một dòng** "Còn 16,6tr · ~2,8tr/ngày" 13px. Chân thẻ: "Thu tháng này +25tr" 13px/15px.
3. **Ghi nhanh:** nút mic dạng viên thuốc cao 64px (mic tròn 48px), kèm 3 nút phụ Gõ, Ảnh, Dán là viên viền mảnh cao 44px.
4. **Các hũ:** dải trượt ngang. Mỗi thẻ 148px chỉ có icon 28px, %, tên, "5,5tr / 12,5tr" và thanh 4px. Dòng "Còn …" chỉ hiện khi vượt ngưỡng.
5. **Gần đây:** tối đa **4 hàng** (CSS đã giới hạn), kèm link "Xem tất cả".

Thu gọn hoặc chuyển đi: % hạn mức ("trên hạn mức 25tr · 34%") nên gộp vào dòng meta. Phần "6 ngày nữa hết tháng" nên bỏ vì đã có ~/ngày.

```
┌──────────────────────────────────┐
│ Chào buổi sáng, Li          (⚙) │  18px
│ Thứ 7, 26/12                     │  13px nhạt
│ ╭──────────────────────────────╮ │
│ │ Tháng 12 · đã chi        ✦vàng│ │  hero sáng
│ │ 8.435.000đ                   │ │  34px/600
│ │ ▓▓▓▓▓▓░░░░░░░░░░░░           │ │  6px
│ │ Còn 16,6tr · ~2,8tr/ngày     │ │  13px
│ │ • Thu tháng này   +25.000.000│ │
│ ╰──────────────────────────────╯ │
│ (🎙) Nhấn để nói khoản chi       │  viên 64px
│ [⌨ Gõ]   [🖼 Ảnh]   [📋 Dán]     │  viên viền 44px
│                                  │  28px
│ Các hũ tháng này      50/30/20 › │  15/600
│ ┌──────┐┌──────┐┌───            │  dải trượt
│ │🏠 44%││🎈 39%││🐷              │
│ │5,5tr ││2,9tr ││               │
│ └──────┘└──────┘└───            │
│ Gần đây              Xem tất cả ›│
│ ┌──────────────────────────────┐ │  4 hàng × 56px
│ │🛒 Đi chợ            −350.000đ│ │
│ └──────────────────────────────┘ │
└────────── [tab 60 · FAB 56] ─────┘
```

### 7.2 Thẻ xác nhận ghi nhận (sheet): "Đúng chưa? Lưu."

Thứ tự khối:
1. Tiêu đề 16px kèm nút ×.
2. (Chỉ khi thiếu thông tin) **ô hỏi 1 câu** nền `warn-50`, có chip trả lời.
3. Segmented Chi/Thu 232px × 34. Mục đang chọn có nền trắng, chữ `expense-ink`/`income-ink`.
4. **Số tiền 34px/600**, ký hiệu − và đ 18px nhạt. Khoản chi để màu chữ thường, khoản thu dùng `income-ink`.
5. Dải hạn mức: badge 12px kèm thanh 4px. Dòng "Đã dùng/Hạn mức" 11px.
6. Hạng mục: lưới 4 cột, icon 36px, **chỉ 7 ô cộng "Thêm"** (2 hàng).
7. Ghi chú (ô nhập 44px).
8. Thời gian: chip 32px. **Nguồn tiền và câu gốc nên thu gọn** vào một dòng "Chi tiết: Hôm nay 09:19 · Tài khoản ›" (đề xuất markup).
9. Thanh dính đáy: **[Lưu & ghi tiếp] [Lưu]** nằm trên một hàng 48px, nút chính ở bên phải.

```
┌──────────────────────────────────┐
│ Kiểm tra lại giúp mình        ✕ │ 16px
│      ( Khoản chi | Khoản thu )   │ segmented 34
│                                  │
│        − 700.000 đ               │ 34px/600
│   ✓ Trong ngưỡng · còn 6,3tr     │ badge 12px
│   ▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔▔ 4px        │
│ Hạng mục                         │ 13px nhạt
│ [🛡][🍜][🛒][🏠]                  │ ô 68px
│ [💡][🛵][🧒][ + ]                 │
│ Ghi chú                          │
│ [ Nộp tiền BHYT cho con       ]  │ 44px
│ Thời gian  (Hôm nay)(Hôm qua)(📅)│ chip 32
│ ─────────────────────────────    │
│ [🎙 Lưu & ghi tiếp] [✓  Lưu   ]  │ 48px, dính đáy
└──────────────────────────────────┘
```

### 7.3 Lịch sử: "Tìm một khoản"

1. `page-head` "Lịch sử".
2. Ô tìm kiếm dạng viên 44px.
3. Một hàng bộ lọc: chip Tất cả/Chi/Thu, nút Hạng mục bên phải.
4. Chip tháng cuộn ngang (không viền, tháng đang chọn có nền `primary-50`).
5. Tổng tháng: 3 KPI không khung (nhãn 12, số 13–15). **Đề xuất:** đổi sang `.kpi-row`, bỏ ô thứ 3 ("23 khoản +16,5tr") hoặc chỉ giữ chênh lệch.
6. Nhóm theo ngày: đầu nhóm 13px `ink-3`, mỗi nhóm một thẻ có hàng 56px. Dòng phụ **chỉ ghi hạng mục · giờ**, bỏ "Tài khoản ngân hàng", để thông tin đó trong chi tiết.
7. Nút "Xem thêm" (`btn--soft`) sau 30 khoản.

### 7.4 Báo cáo: "Tháng này tiêu vào đâu"

Mặc định chỉ hiện **4 khối**:
1. Segmented kỳ (Ngày, Tuần, Tháng, 3T, 6T, 12T, …) và điều hướng kỳ.
2. **Hero sáng:** "Đã chi" kèm **số 34px**, delta (badge), `.kpi-row` 3 số (Đã thu · Còn lại · Tỉ lệ tiết kiệm) 15px.
3. **Chi tiêu đi đâu** (donut ≤ 200px cùng chú giải). Chú giải **chỉ 5 dòng**, phần còn lại vào `.collapse`.
4. **Nhận xét của Jingle:** **2 thẻ đầu**, còn lại trong `<details class="collapse">` "Xem N nhận xét khác".

Thu gọn (dưới "Xem phân tích đầy đủ"): Chi theo ngày, Hạn mức theo hũ, Khoản chi lớn nhất, Nên giảm khoản nào (chỉ hiện **top 3**), So với chuẩn chung (cả phần 2).
Số thứ tự "1"/"2" trước tên phần đã ẩn bằng CSS. Nên bỏ hẳn trong markup vì hai phần này không phải các bước nối tiếp nhau.

### 7.5 Cài đặt: "Chỉnh một thứ rồi thoát"

1. `page-head` "Cài đặt".
2. Thẻ hồ sơ gọn: avatar 44px, tên 15/600, thu nhập 13px.
3. Thẻ mục tiêu: icon 44px nền vàng nhạt, số tiền 18px. Khi trống: viền nét đứt.
4. Các nhóm hàng (56px, icon 32px), mỗi nhóm có tiêu đề mục 15/600: Chi tiêu (Công thức · Hạng mục) · Nguồn tiền · Báo cáo · Bảo mật · Dữ liệu.
   **Đề xuất:** nhóm "Nguồn tiền" chỉ giữ **1 hàng** "Nguồn tiền · 4 nguồn ›" mở sheet. "Tổng kết dài hạn" đưa vào sheet của hàng "Báo cáo định kỳ". Như vậy màn ngắn còn khoảng 1,5 chiều cao màn hình.
5. Chân trang: Jingle, phiên bản, "Dữ liệu chỉ lưu trên máy" (12px).

### 7.6 Khởi tạo: "Bắt đầu trong 1 phút"

- Màn chào: logo 104px (`--brand-grad` kèm đồng xu vàng), "Jingle" 34px/600, câu tagline 15px nhạt, **3 lợi ích** (icon 36px + 1 dòng), nút "Bắt đầu" 48px dính đáy.
- Mỗi bước: thanh tiến độ 4px ở trên. Biểu tượng 56px, **tiêu đề 22px**, phụ đề 15px `ink-3`, rồi **một** điều khiển chính (ô tiền 28px, lưới thẻ 2 cột cao ≥ 88px). Nút "Tiếp" 48px dính đáy.
- Kết quả mục tiêu: hero sáng với số 34px, ô "mỗi tháng cần" (số 18px `primary-ink`). Giả định và quỹ dự phòng để trong `.collapse`.
- Chọn công thức: thẻ gợi ý (hero sáng) mở sẵn, các công thức khác ở dạng gọn (chỉ thanh và tên).

### 7.7 Công thức: "Chọn hoặc chỉnh cách chia hũ"

1. `page-head` có nút quay lại, tiêu đề và nút ＋.
2. Câu giới thiệu 13px `ink-3` (1–2 dòng).
3. **Đang dùng:** thẻ viền `primary` 1.5px, tên 16/600, tác giả 12px, mô tả **tối đa 2 dòng**, thanh 8px, chú giải 12px, hành động là nút mềm và nút ghost.
4. **Của tôi:** thẻ "Tự tạo" viền nét đứt.
5. **Mẫu nổi tiếng:** thẻ gọn. **Đề xuất markup:** ẩn chú giải và hành động, chạm vào thẻ thì mở chi tiết.
6. Trình sửa: mỗi hũ có viền trái 3px theo màu hũ. Thanh tổng dính đáy (bóng `--sh-2`).

---

## 8. Kiểm tra

- Ảnh trước: `/home/claude/qa/design-before/`. Ảnh sau: `/home/claude/qa/design-after/` (390×844), `/home/claude/qa/design-after/360/` (360×780), `/home/claude/qa/design-after/dark/` (chế độ tối).
- Script tương phản: `/home/claude/qa/tools/contrast.py`. Chụp 360: `/home/claude/qa/tools/shots360.py`. Chụp tối: `/home/claude/qa/tools/shots_dark.py`.
