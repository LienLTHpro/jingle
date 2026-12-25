# Jingle — Hệ thống thiết kế (bản 2.1)

> **Bản 2.1 (26/12/2026):** chủ sản phẩm yêu cầu nhận diện "nổi bật, trẻ trung, hiện đại"; người dùng thử thấy icon bạc hà dễ lẫn với Grab/Be. Đổi sang hướng **"Rừng đêm, bạc hà neon, vàng đồng xu"** (mục 2), hero tối (mục 6, 7.1), chip chọn nền đặc, vàng tối đa 2 chỗ/màn.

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

## 2. Thương hiệu: "Rừng đêm, bạc hà neon, vàng đồng xu" (bản 2.1)

### Vì sao đổi

- Bản 2 dùng bạc hà `#00D4A1` trên nền trắng ngà: tươi nhưng "an toàn", màu chính chỉ xuất hiện ở nút mic. Icon nền bạc hà có độ chói **0,50**, cùng họ với Grab (`#00B14F`, 0,32).
- Trên màn hình điện thoại Việt, gần như mọi app tài chính/gọi xe có nền icon **sáng hoặc rực**: Grab xanh lá, Be vàng (0,68), MoMo hồng, ZaloPay xanh dương, Shopee cam. Nền vàng (gợi ý FR-14) sẽ lẫn với Be nên loại.
- **Một icon nền tối, sâu, có điểm sáng neon** là cách nổi bật chắc chắn nhất (kiểu Revolut, Cash App, Threads), mà vẫn giữ gốc xanh "tiền tiết kiệm" và đồng xu "leng keng" đã được khen dễ thương.

| PA | Nền icon | Độ chói nền | Kết luận |
|---|---|---|---|
| Bản 2 | Bạc hà `#00D4A1` → `#12B5C9` | 0,50 | Loại: cùng họ Grab, chìm giữa các icon sáng |
| Vàng | `#FFC83D` | ~0,62 | Loại: lẫn với Be (0,68) và Ghi chú |
| Dự phòng | Bạc hà neon `#00E0A8`, j `#0B3B2E`, xu viền rừng 6px | ~0,55 | Chỉ dùng khi chủ sản phẩm muốn sáng hơn |
| **2.1 (chọn)** | **Rừng đêm `#0F5240 → #0B3B2E → #072A20`**, j neon `#3EF0C0` có quầng sáng, xu vàng to | **0,043** | Chọn: tối nhất trong lưới, neon + vàng phát sáng, phân biệt được cả ở ảnh xám |

Ảnh so sánh (lưới 4×5 icon 60px, nền sáng/tối, bản màu/bản xám, cạnh ô màu đặc Grab/Be/MoMo/ZaloPay/Shopee/VCB… và icon cũ): `/home/claude/qa/brand2/homescreen-compare.png` (bản 1x: `homescreen-compare-1x.png`). Mã tạo icon: `/home/claude/qa/brand2/work/glyph2.py`, xuất PNG: `export2.py`, bảng so sánh: `board2.py`.

### Icon và logo (`icons/`)

- `icon.svg`, `icon-192/512.png`: nền Rừng đêm bo 22,5%, vệt sáng trắng 10% góc trên trái, ánh vàng 10% góc trên phải, viền tóc trắng 10% (tách khỏi hình nền tối).
- Chữ **j nét dày neon** (gradient `#7DFFDC → #3EF0C0 → #14D9A6`), quầng sáng blur 11px, opacity 0,4.
- Dấu chấm là **đồng xu vàng** bán kính ≈ 18% cạnh icon (bản cũ ≈ 14%), 2 vạch "leng keng" **vàng** `#FFC83D`.
- `icon-maskable-*`: hình thu về 80% (vùng an toàn 10%). `apple-touch-icon.png`: nền vuông phủ kín, không alpha.
- `logo-mark.svg`: chỉ hình j + xu, nền trong suốt, **chỉ đặt trên nền tối**. Trên nền sáng dùng `icon.svg`.
- `logo-wordmark.svg`: icon + "Jingle" (Be Vietnam Pro 800, đã chuyển sang path). Chữ `#0B3B2E` trên nền sáng, `#FFFFFF` trên nền tối (tự đổi theo `prefers-color-scheme`). Chấm chữ i là đồng xu.

### Bảng màu thương hiệu

| Vai trò | Token | Giá trị |
|---|---|---|
| Rừng đêm (nền tối thương hiệu, chữ wordmark) | `--brand-ink` / `--brand-ink-2` | `#0B3B2E` / `#0F5240` |
| Gradient tối (icon, màn chào, màn khóa, hero) | `--brand-deep-grad` (`--brand-grad` trỏ về đây) | `150deg #0F5240 → #0B3B2E → #072A20` |
| Chữ trên nền tối | `--on-brand` / `--on-brand-2` | `#FFFFFF` / `#C9E9DD` |
| Neon trên nền tối | `--primary-neon`, quầng `--glow-neon` | `#3EF0C0` |
| Màu chính (nút, FAB, thanh tiến độ) | `--primary` | `#00E0A8` (sáng hơn `#00D4A1`) |
| Gradient nút chính, FAB | `--primary-grad` | `140deg #4DF5C8 → #00E0A8 → #00C9A0` |
| Chữ trên nền màu chính | `--on-primary` | `#003D2E` |
| Chữ màu chính trên nền sáng | `--primary-ink` | `#007A5E` (tối: `#5FF0C8`) |
| Lựa chọn đang bật (chip) | `--select-bg` / `--select-ink` / `--select-line` | `#B8F5E1` / `#003D2E` / `--primary` (tối và trong hero: nền neon) |
| Hero | `--hero-grad`, `--hero-ink`, `--hero-ink-2`, `--hero-track`, `--hero-fill`, `--hero-line` | Rừng đêm + ánh vàng 14% góc trên phải; trắng; `#C9E9DD`; trắng 16%; neon; trắng 14% |
| Vàng đồng xu | `--accent` / `--on-accent` / `--accent-ink` | `#FFC83D` / `#3A2A00` / `#7A4E00` |
| Viền FAB | `--fab-ring` | `--brand-ink` (tối: `--bg`) |

**Cách dùng vàng:** tối đa **2 chỗ mỗi màn**: số "Để dành", badge "Tổng kết", huy hiệu hoàn thành, trạng thái "chi hơn dự kiến" (`.badge--gold`). Chữ vàng trên nền sáng luôn dùng `--accent-ink`.

**Khối tối:** mỗi màn tối đa **một** khối nền Rừng đêm (hero, hoặc cả màn với màn chào/màn khóa). Phần còn lại giữ nền sáng thoáng.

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
| `--ink-3` | `#5A6560` (2.1) | `#8C9893` | nhãn nhỏ, ngày giờ, chữ segmented chưa chọn |
| `--ink-4` | `#9BA49F` | `#5E6A65` | **chỉ** cho placeholder và trang trí |

Màu ngữ nghĩa có hai bản: **bản nền** (`--expense`, `--income`, `--warn`, `--danger`, `--ok`), dùng cho thanh, chấm, biểu đồ, và **bản chữ `-ink`**, đạt AA. **Chữ có màu luôn dùng bản `-ink`.**

### Độ tương phản bản 2.1 (tính bằng `/home/claude/qa/tools/contrast.py`, WCAG 2.1)

Trong hero, đo trên **điểm sáng nhất** của nền (`#0F5240`) và tại đỉnh ánh vàng (`#2E623F`). Badge trong hero có nền `rgba(0,0,0,.22)` → `#0C4334`.

| Cặp | Màu | Tỉ lệ | Mức |
|---|---|---|---|
| Chữ nút chính trên bạc hà neon (--on-primary / --primary) | `#003D2E` trên `#00E0A8` | 7.16:1 | AA |
| Chữ nút trên đầu sáng gradient | `#003D2E` trên `#4DF5C8` | 8.91:1 | AA |
| Chữ nút trên đầu đậm gradient | `#003D2E` trên `#00C9A0` | 5.78:1 | AA |
| Chữ trắng trên Rừng đêm (--on-brand / --brand-ink) | `#FFFFFF` trên `#0B3B2E` | 12.51:1 | AA |
| Chữ trắng trên điểm sáng nhất hero (--brand-ink-2) | `#FFFFFF` trên `#0F5240` | 9.13:1 | AA |
| Chữ trắng trên ánh vàng góc hero (đỉnh 14%) | `#FFFFFF` trên `#2E623F` | 7.15:1 | AA |
| Nhãn hero (--on-brand-2 / --hero-ink-2) | `#C9E9DD` trên `#0F5240` | 7.03:1 | AA |
| ink-3 trong hero | `#B5DDCE` trên `#0F5240` | 6.17:1 | AA |
| ink-3 trong hero, tại ánh vàng góc | `#B5DDCE` trên `#2E623F` | 4.84:1 | AA |
| Neon trên Rừng đêm (--primary-neon) | `#3EF0C0` trên `#0B3B2E` | 8.59:1 | AA |
| Neon trên #0F5240 (link/số nhấn trong hero) | `#3EF0C0` trên `#0F5240` | 6.27:1 | AA |
| Vàng đồng xu trên hero | `#FFC83D` trên `#0F5240` | 5.90:1 | AA |
| Chữ thu trong hero | `#7CF0BE` trên `#0F5240` | 6.55:1 | AA |
| Chữ chi trong hero | `#FFB4A3` trên `#0F5240` | 5.35:1 | AA |
| Chữ cảnh báo trên badge trong hero | `#FFD27A` trên `#0C4334` | 7.90:1 | AA |
| Chữ trên badge vàng (.badge--gold) | `#3A2A00` trên `#FFC83D` | 8.99:1 | AA |
| Chip chọn trong hero | `#003D2E` trên `#3EF0C0` | 8.45:1 | AA |
| Chip chọn (--select-ink / --select-bg) | `#003D2E` trên `#B8F5E1` | 10.07:1 | AA |
| Chữ chính trên nền | `#1B2420` trên `#FAFAF7` | 15.22:1 | AA |
| ink-2 trên trắng | `#4B5752` trên `#FFFFFF` | 7.54:1 | AA |
| ink-3 trên trắng | `#5A6560` trên `#FFFFFF` | 6.06:1 | AA |
| ink-3 trên segmented (--bg-deep) | `#5A6560` trên `#F1F1EC` | 5.35:1 | AA |
| ink-3 trên surface-2 | `#5A6560` trên `#F6F6F2` | 5.59:1 | AA |
| Chữ màu chính trên thẻ | `#007A5E` trên `#FFFFFF` | 5.32:1 | AA |
| Chữ màu chính trên --bg-deep | `#007A5E` trên `#F1F1EC` | 4.70:1 | AA |
| Chữ màu chính trên nút mềm | `#007A5E` trên `#E3FBF3` | 4.91:1 | AA |
| Wordmark trên nền sáng | `#0B3B2E` trên `#FAFAF7` | 11.96:1 | AA |
| accent-ink trên trắng | `#7A4E00` trên `#FFFFFF` | 7.20:1 | AA |
| warn-ink trên trắng | `#9A5A06` trên `#FFFFFF` | 5.47:1 | AA |
| Chữ chi | `#C2412D` trên `#FFFFFF` | 5.14:1 | AA |
| Chữ thu | `#0A7A55` trên `#FFFFFF` | 5.35:1 | AA |
| Tối: chữ nút chính | `#003D2E` trên `#1FE3B0` | 7.42:1 | AA |
| Tối: chữ chính trên nền | `#EAF0ED` trên `#101614` | 15.86:1 | AA |
| Tối: ink-3 trên thẻ | `#8C9893` trên `#18201D` | 5.56:1 | AA |
| Tối: ink-3 trên segmented | `#8C9893` trên `#0B100E` | 6.42:1 | AA |
| Tối: chữ màu chính trên thẻ | `#5FF0C8` trên `#18201D` | 11.70:1 | AA |

Kiểm tự động trên giao diện: `t9_contrast.py` (11 màn + thẻ xác nhận, sáng và tối) không còn cặp < 4,5:1 nào do token (xem báo cáo Gói D về 1 chỗ ở `reports.css`).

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
| `.card`, `.card--flush`, `.card--tint`, `.card--hero` | hero **tối** (2.1): nền `--hero-grad`, chữ trắng. **Bên trong hero các token được đặt lại** (`--ink` trắng, `--ink-2/3` bạc hà nhạt, `--primary-ink` neon, `-ink` ngữ nghĩa sáng, nền badge tối, `.progress` neon) nên màn chỉ cần dùng token như bình thường, không viết màu riêng. Dùng `.hero-label` / `.hero-value` nếu cần. |
| `.btn--primary` | nền `--primary-grad`, chữ xanh rừng. **1 nút/màn.** Trong hero có quầng neon. |
| `.btn--soft` / `.btn--outline` / `.btn--ghost` / `.btn--danger` | hành động phụ |
| `.icon-btn` | 40px, vùng chạm ≥ 44×44 (`::after`) |
| `.chip` (`aria-pressed`/`.is-active`) | 32px, vùng chạm ≥ 44×44. Khi chọn (2.1): **nền đặc** `--select-bg`, viền `--select-line`, chữ `--select-ink` (≥ 10:1). **Không** ghi đè nền chip đang chọn ở CSS màn. |
| `.segmented` | 34px (vùng chạm 44), nút đang chọn có nền trắng; chữ chưa chọn `ink-3` 5,35:1 |
| `.row` / `.row__icon` / `.row__title` / `.row__sub` / `.row__end` | 56px, icon 36px. Tiêu đề 15/500, dòng phụ 12 `ink-3`. |
| `.amt-chi` / `.amt-thu` | chi dùng màu chữ thường, thu dùng `income-ink` |
| `.progress` | 6px (hũ nhỏ: 4px) |
| `.badge--ok/warn/over/neutral/accent` | 12px/500 |
| **2.1:** `.badge--gold` | nền `--accent` đặc, chữ `--on-accent`: "chi hơn dự kiến" (thay thẻ đỏ), "Tổng kết", huy hiệu |
| **2.1:** `.banner` (`--warn/--danger/--info/--brand`) + `__msg`, `__action` | dải 44px trên đầu màn: cảnh báo dung lượng, "Đang xem dữ liệu mẫu · Thoát" |
| **2.1:** `.brand-splash` (+ `__logo`, `__title`, `__tagline`) | nền Rừng đêm cả màn + quầng neon sau logo 120px + ánh vàng: màn chào, splash. Token bên trong tự đổi như hero |
| **2.1:** `.on-brand` | đặt lại token cho bất kỳ khối nền tối thương hiệu nào (màn khóa dùng) |
| `.page-head`, `.section-title` | tiêu đề trang 22px. Tiêu đề mục 15/600, không viết hoa. |
| `.empty` | biểu tượng 36px, tiêu đề 16px, 1 câu, 1 nút `btn--soft` |
| `.sheet`, `.toast` | sheet chồng sheet: z-index tăng dần (JS). Esc/nút Quay lại đóng sheet trên cùng. Toast **tối đa 1**, ở cạnh dưới trên tab bar 12px (có sheet: trên chân sheet), loại `ok`/`err`/`danger` (8 giây) |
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
2. **Hero (tối, 2.1):** nền Rừng đêm, nhãn "Hôm nay có thể tiêu" 13px `--hero-ink-2`, **số 34px trắng**, thanh 6px (rãnh `--hero-track`, phần đầy neon), **một dòng** "Đã chi 10,5tr / 32tr · còn 21,5tr" 13px. Chân thẻ: "Thu tháng này +32,1tr" (`--income-ink` sáng). Khi chi hơn dự kiến: `.badge--gold` "Tháng này đã chi hơn dự kiến", **không** dùng nền đỏ.
3. **Ghi nhanh:** nút mic dạng viên thuốc cao 64px (mic tròn 48px), kèm 3 nút phụ Gõ, Ảnh, Dán là viên viền mảnh cao 44px.
4. **Các hũ:** dải trượt ngang. Mỗi thẻ 148px chỉ có icon 28px, %, tên, "5,5tr / 12,5tr" và thanh 4px. Dòng "Còn …" chỉ hiện khi vượt ngưỡng.
5. **Gần đây:** tối đa **4 hàng** (CSS đã giới hạn), kèm link "Xem tất cả".

Thu gọn hoặc chuyển đi: % hạn mức ("trên hạn mức 25tr · 34%") nên gộp vào dòng meta. Phần "6 ngày nữa hết tháng" nên bỏ vì đã có ~/ngày.

```
┌──────────────────────────────────┐
│ Chào buổi sáng, Li          (⚙) │  18px
│ Thứ 7, 26/12                     │  13px nhạt
│ ╭██████████████████████████████╮ │  HERO TỐI: --hero-grad (Rừng đêm)
│ │ Hôm nay có thể tiêu      ✦vàng│ │  13px --hero-ink-2 · ánh vàng 14% góc
│ │ ~3.581.000đ                  │ │  34px/600 trắng
│ │ ▓▓▓▓▓▓░░░░░░░░░░░░ (neon)    │ │  6px, rãnh trắng 16%
│ │ Đã chi 10,5tr / 32tr · còn…  │ │  13px --ink-2 (đã đặt lại)
│ │ • Thu tháng này  +32.100.000 │ │  --income-ink sáng
│ ╰██████████████████████████████╯ │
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

- Màn chào (2.1): bọc trong `.brand-splash` (nền Rừng đêm, quầng neon mờ sau logo 120px `.brand-splash__logo` chứa `icons/icon.svg`), "Jingle" 34px trắng `.brand-splash__title`, tagline `--on-brand-2`, **3 lợi ích**, nút "Bắt đầu" `btn--primary` (mint neon) 48px dính đáy.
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

- Bản 2.1: ảnh màn hình `/home/claude/qa/brand2/screens/` (390/360, sáng/tối), so sánh icon `/home/claude/qa/brand2/homescreen-compare.png`, script `/home/claude/qa/brand2/qa2/dshots.py`, `dui.py` (toast/sheet/back/Esc), `dlock.py`.
- Ảnh trước: `/home/claude/qa/design-before/`. Ảnh sau: `/home/claude/qa/design-after/` (390×844), `/home/claude/qa/design-after/360/` (360×780), `/home/claude/qa/design-after/dark/` (chế độ tối).
- Script tương phản: `/home/claude/qa/tools/contrast.py`. Chụp 360: `/home/claude/qa/tools/shots360.py`. Chụp tối: `/home/claude/qa/tools/shots_dark.py`.
