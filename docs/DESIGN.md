# Kipi — Hệ thống thiết kế (bản 2.3)

> **Bản 2.3 (26/12/2026):** chủ sản phẩm chốt **tên mới "Kipi"** (từ *keep*, giữ tiền; đọc "Ki-pi") thay "Jingle" (Hội đồng R3 mục 2.6, 3). **Logo vẽ lại** với chữ **k** neon cầm đồng xu (mục 2.3). **Slogan chưa chốt**: tạm bỏ khỏi màn chào, Cài đặt, meta; chỉ điền ở `BRAND.slogan` trong `js/brand.js`. **Chế độ tối dịu hơn, viền rõ hơn** theo R3 mục 6 (mục 3 bên dưới). Khóa dữ liệu nội bộ `jingle:*` **giữ nguyên** để không mất sổ đang có.

> **Bản 2.1 (26/12/2026):** chủ sản phẩm yêu cầu nhận diện "nổi bật, trẻ trung, hiện đại"; người dùng thử thấy icon bạc hà dễ lẫn với Grab/Be. Đổi sang hướng **"Rừng đêm, bạc hà neon, vàng đồng xu"** (mục 2), hero tối (mục 6, 7.1), chip chọn nền đặc, vàng tối đa 2 chỗ/màn.

Phản hồi bản 1: chữ và khối **to**, có màn **nhiều thông tin quá**, màu xanh **tối/chìm**. Mục tiêu bản 2 là **nhẹ, thoáng, tươi, tự tin**.
Tinh thần tham khảo: Copilot Money (bình tĩnh, nhiều khoảng trắng), Wise/Revolut (màu tươi đi với chữ đậm),
Monzo/Duolingo (vui vẻ, thân thiện). Cảm giác Kipi phải giống tiếng đồng xu leng keng: nhẹ, vui, rõ ràng.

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

## 2. Thương hiệu: "Rừng đêm, bạc hà neon, vàng đồng xu"

### 2.3 Tên Kipi và logo chữ k (bản 2.3)

- **Tên:** `BRAND.name = 'Kipi'` trong `js/brand.js` là chỗ duy nhất cho tên hiển thị ở màn chào, màn hoàn tất, Cài đặt. Các câu chữ khác viết thẳng "Kipi". `manifest` name/short_name "Kipi", `<title>` "Kipi".
- **Slogan:** `BRAND.slogan = ''` (chưa chốt). Màn chào và chân Cài đặt **chỉ hiện dòng slogan khi chuỗi khác rỗng**. Meta description để trung tính: "Ghi chi tiêu bằng giọng nói, tự tổng hợp và gợi ý."
- **Khóa nội bộ giữ tên cũ:** localStorage `jingle:v2`, `jingle:demo…`, `jingle.lock-guard`, sự kiện `jingle:save-error`/`jingle:data-recovered`, UID lịch `@jingle`, trường `app: 'jingle'` trong file sao lưu, đường dẫn GitHub Pages `/jingle/`. Đổi các khóa này sẽ làm máy đang dùng mất sổ. Tên file tải về (CSV, JSON, .ics) đổi sang `kipi-…`. Cache SW đổi sang `kipi-…`, cache `jingle-…` cũ bị xóa khi kích hoạt.

**4 phương án logo** (cùng nền Rừng đêm mới, cùng đồng xu vàng leng keng):

| PA | Ý | Nhận xét trên lưới 60px | Kết luận |
|---|---|---|---|
| **A (chọn)** | Chữ **k** thường nét neon dày, **đầu nét chéo trên là đồng xu vàng**: chữ k "cầm" đồng xu, đúng ý *keep* | Bóng chữ k đọc ngay cả ở 60px và ảnh xám; đồng xu to nhất trong 4 PA nên nổi nhất cạnh Be/Grab; kế thừa trọn công thức "chữ cái neon + xu vàng" đã được khen ở Jingle | Chọn |
| B | Chữ K hoa, hai nét chéo mở ra "ôm" đồng xu nhỏ | Xu nhỏ, chồng lên nét chéo nên rối ở 60px; chữ K hoa cứng hơn | Loại |
| C | Gà con tròn màu neon ôm đồng xu ("Kipi ơi") | Dễ thương nhất, nhưng khối neon lớn sáng ngang Xanh SM, mặt và má nhỏ bị nhòe ở 60px | Để dành làm **mascot** (minh họa trống, màn hoàn tất) |
| D | Heo đất nét neon, xu rơi vào khe | Heo đất là hình rất phổ biến (Money Pig, Heo Đất), nét mảnh chìm ở 60px | Loại |

Ảnh so sánh (lưới 4×5 icon 60px trên nền sáng, nền đen, nền xanh đậm, bản xám, cạnh Grab/Be/MoMo/ZaloPay/Shopee/VCB… và Jingle cũ): `/home/claude/qa/kipi/homescreen-compare.png` (bản 1x `homescreen-compare-1x.png`), phóng to trên nền đen/xanh đậm: `/home/claude/qa/kipi/zoom-dark.png`, 4 PA cỡ lớn: `/home/claude/qa/kipi/candidates-ABCD.png`, wordmark/maskable: `/home/claude/qa/kipi/wordmark-check.png`. Mã: `/home/claude/qa/kipi/work/kglyph.py` (4 PA), `export.py` (xuất `icons/`), `board.py` (bảng so sánh).

**Sửa theo Hội đồng (Q14, icon mất mép trên hình nền tối):** đỉnh gradient sáng hơn **`#17775C → #0E4A3A → #0A3528`** (trước `#0F5240 → #0B3B2E → #072A20`), vệt sáng trắng 14% góc trên trái, ánh vàng 14%, và **viền trong neon `#3EF0C0` 40%, 8/512** (≈ 1px ở 60px) thay viền tóc trắng 10%.

### 2.1 (lịch sử) "Rừng đêm" cho Jingle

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

### Icon và logo (`icons/`, bản 2.3)

- `icon.svg`, `icon-192/512.png`: nền Rừng đêm mới (đỉnh `#17775C`) bo 22,5%, vệt sáng trắng 14% góc trên trái, ánh vàng 14% góc trên phải, **viền trong neon 40%** (tách khỏi hình nền đen/xanh đậm).
- Chữ **k nét dày neon** (gradient `#8CFFE0 → #3EF0C0 → #14D9A6`, nét ≈ 64/512, đầu tròn), quầng sáng blur 10px, opacity 0,42.
- **Đồng xu vàng** bán kính ≈ 14,5% cạnh icon đặt ở đầu nét chéo trên, 2 vạch "leng keng" vàng `#FFC83D` phía trên phải.
- `icon-maskable-*`: hình thu về 80% (nằm trọn trong vòng tròn an toàn 80%). `apple-touch-icon.png` 180: nền vuông phủ kín, không alpha.
- `logo-mark.svg`: chỉ chữ k + xu, nền trong suốt, **chỉ đặt trên nền tối**. Trên nền sáng dùng `icon.svg`.
- `logo-wordmark.svg`: icon + "Kipi" (Be Vietnam Pro 800, đã chuyển sang path). Chữ `#0B3B2E` trên nền sáng, `#FFFFFF` trên nền tối (tự đổi theo `prefers-color-scheme`). **Chấm của hai chữ i là hai đồng xu.**
- Tên file icon giữ nguyên như bản 2.1 (manifest, SW, README không phải đổi).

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
| `--surface` | `#FFFFFF` | `#19221E` (2.3) | thẻ, sheet |
| `--surface-2` | `#F6F6F2` | `#1F2925` (2.3) | ô bên trong thẻ, nền icon hàng |
| `--surface-tint` | `#F2FBF7` | `#16261F` | khối nhấn nhẹ (lời khuyên, đầu danh sách gợi ý) |
| `--bg-deep` | `#F1F1EC` | `#0B100E` | rãnh thanh tiến độ, segmented |
| `--line` / `--line-strong` | `#ECECE6` / `#DCDCD4` | `#34413B` / `#66756E` (2.3) | đường kẻ / viền ô nhập, chip |
| `--ink` | `#1B2420` | `#EAF0ED` | chữ chính |
| `--ink-2` | `#4B5752` | `#A9B5AF` | chữ phụ |
| `--ink-3` | `#5A6560` (2.1) | `#9AA6A1` (2.3) | nhãn nhỏ, ngày giờ, chữ segmented chưa chọn |
| `--ink-4` | `#9BA49F` | `#84908B` (2.3) | **chỉ** cho placeholder và trang trí |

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

### Chế độ tối bản 2.3: "dịu hơn, viền rõ hơn" (chủ sản phẩm chọn, Hội đồng R3 mục 6)

Vấn đề (R3 6.1): chữ đọc tốt nhưng **hình khối chìm** (viền ô 1,53:1, thẻ/nền 1,10:1, hero/nền 2,01:1, placeholder 2,95:1) trong khi chip chọn và nút chính neon **quá chói**. Cách sửa: tăng viền và chữ phụ, thẻ có viền tóc trắng 9%, neon chỉ còn cho **điểm nhấn nhỏ**, mảng lớn dùng bạc hà dịu, bỏ mọi quầng sáng.

| Token (tối) | Trước (2.2) | Sau (2.3) |
|---|---|---|
| `--surface` / `--surface-2` | `#18201D` / `#1E2724` | `#19221E` / `#1F2925` |
| `--line` / `--line-strong` | `#26302C` / `#33403A` | `#34413B` / **`#66756E`** |
| `--ink-3` / `--ink-4` | `#8C9893` / `#5E6A65` | **`#9AA6A1`** / **`#84908B`** |
| `--sh-1` | viền trắng 4% | viền trắng **9%** (mép thẻ tách nền) |
| `--primary` (nút, FAB) | `#1FE3B0` | **`#2BD9AA`** |
| `--primary-grad` | `#5FF5CC → #1FE3B0 → #00CDB0` | `#4FE6BE → #2BD9AA → #14C29A` |
| `--on-primary` | `#003D2E` | `#00302A` |
| `--primary-ink` | `#5FF0C8` | `#4FD8B2` |
| `--select-bg` / `--select-ink` / `--select-line` | neon kín / `#003D2E` / neon | **`#1E4A3D`** / **`#7CF5D2`** / **`#3EF0C0`** (chip dạng tông, viền neon) |
| `--sh-fab`, `--glow-neon`, bóng `.btn--primary` | quầng neon | bóng đen mềm + viền neon 25% cho FAB; không quầng |
| `--hero-grad` | dùng chung Rừng đêm `#0F5240 → #072A20` + ánh vàng | **`150deg #156A55 → #12604B → #0F5240`**, không ánh vàng, viền 1px **`--hero-border: #2E8F72`** |
| Chữ màu trong hero (tối) | dùng chung bản sáng | nhãn `#DDF3EA`, ink-3 `#CFEDE2`, neon `#7CF7D6`, vàng `#FFD873`, thu `#A0F5D0`, chi `#FFCDC2`, cảnh báo `#FFE1A3` |

Hero lấy `#156A55` (không phải `#17705A` như R3 đề xuất) để **mọi chữ màu trong hero ≥ 4,5:1**. Ở `#17705A` chữ chi chỉ đạt 4,22:1 và vàng 4,38:1. Hero vẫn tách nền nhờ viền `#2E8F72` (4,61:1).

Cách viết: token tối nằm trong khối `@media (prefers-color-scheme: dark) { :root {…} }` của `tokens.css`. `app.js` (`bridgeTheme`) chép khối này sang `:root[data-theme="dark"]` khi người dùng ép "Tối" trong Cài đặt. Luật thành phần và token riêng của hero tối viết 2 lần: `@media (dark) { :root:not([data-theme="light"]) … }` và `:root[data-theme="dark"] …` (cuối `tokens.css`, `base.css`, `home.css`). Đã kiểm: hệ thống sáng + ép Tối ra đúng token tối, hệ thống tối + ép Sáng ra đúng token sáng.

**Đo lại (contrast.py, WCAG 2.1; chữ ≥ 4,5:1, thành phần UI ≥ 3:1):**

| Cặp | Màu | Tỉ lệ | Mức |
|---|---|---|---|
| Chữ chính / nền | `#EAF0ED` trên `#101614` | 15.86:1 | AA |
| ink-2 / thẻ | `#A9B5AF` trên `#19221E` | 7.69:1 | AA |
| ink-3 / thẻ | `#9AA6A1` trên `#19221E` | 6.47:1 | AA |
| ink-3 / surface-2 | `#9AA6A1` trên `#1F2925` | 5.95:1 | AA |
| ink-3 / segmented | `#9AA6A1` trên `#0B100E` | 7.62:1 | AA |
| Placeholder ink-4 / thẻ | `#84908B` trên `#19221E` | 4.92:1 | AA |
| Placeholder ink-4 / surface-2 | `#84908B` trên `#1F2925` | 4.52:1 | AA |
| Placeholder ink-4 / nền | `#84908B` trên `#101614` | 5.53:1 | AA |
| Viền ô nhập, chip (line-strong) / thẻ | `#66756E` trên `#19221E` | 3.36:1 | AA lớn/UI |
| Viền ô nhập / surface-2 | `#66756E` trên `#1F2925` | 3.09:1 | AA lớn/UI |
| Viền ô nhập / nền | `#66756E` trên `#101614` | 3.78:1 | AA lớn/UI |
| Thẻ / nền (mép thẻ thêm viền tóc trắng 9%) | `#19221E` trên `#101614` | 1.12:1 | KHÔNG |
| Hero (điểm sáng nhất) / nền | `#156A55` trên `#101614` | 2.81:1 | KHÔNG |
| Viền hero / nền | `#2E8F72` trên `#101614` | 4.61:1 | AA |
| Số trắng trong hero | `#FFFFFF` trên `#156A55` | 6.51:1 | AA |
| Nhãn hero (--hero-ink-2) | `#DDF3EA` trên `#156A55` | 5.61:1 | AA |
| ink-3 trong hero | `#CFEDE2` trên `#156A55` | 5.23:1 | AA |
| Neon/link trong hero | `#7CF7D6` trên `#156A55` | 5.00:1 | AA |
| Vàng để dành trong hero | `#FFD873` trên `#156A55` | 4.75:1 | AA |
| Chữ thu trong hero | `#A0F5D0` trên `#156A55` | 5.11:1 | AA |
| Chữ chi trong hero | `#FFCDC2` trên `#156A55` | 4.58:1 | AA |
| Cảnh báo trong hero | `#FFE1A3` trên `#156A55` | 5.13:1 | AA |
| Màu chính (nút, FAB) / nền | `#2BD9AA` trên `#101614` | 10.12:1 | AA |
| Chữ nút chính | `#00302A` trên `#2BD9AA` | 7.97:1 | AA |
| Chữ nút, đầu sáng gradient | `#00302A` trên `#4FE6BE` | 9.20:1 | AA |
| Chữ nút, đầu đậm gradient | `#00302A` trên `#14C29A` | 6.33:1 | AA |
| Chữ chip chọn / nền chip chọn | `#7CF5D2` trên `#1E4A3D` | 7.54:1 | AA |
| Viền chip chọn (neon) / thẻ | `#3EF0C0` trên `#19221E` | 11.20:1 | AA |
| Link primary-ink / thẻ | `#4FD8B2` trên `#19221E` | 9.15:1 | AA |
| Link trên nút mềm (primary-50) | `#4FD8B2` trên `#17302A` | 7.90:1 | AA |
| Vàng để dành / thẻ | `#FFD36B` trên `#19221E` | 11.47:1 | AA |
| Chữ chi / thẻ | `#FF8E78` trên `#19221E` | 7.29:1 | AA |
| Chữ thu / thẻ | `#5AD9A0` trên `#19221E` | 9.21:1 | AA |
| Chữ nguy hiểm / thẻ | `#FF8484` trên `#19221E` | 6.89:1 | AA |

Trước → sau, những cặp R3 đánh "không đạt" hoặc "chói": viền ô/thẻ **1,53 → 3,36**, viền ô/nền **1,69 → 3,78**, placeholder **2,95 → 4,92**, ink-3/thẻ **5,56 → 6,47**, hero/nền **2,01 → 2,81 + viền 4,61**, độ chói nút chính **0,58 → 0,53**, chip chọn từ neon kín (độ chói 0,58) sang nền `#1E4A3D` chữ 7,54:1. Hai dòng "KHÔNG" trong bảng là **mặt nền**, không phải chữ hay viền: mép thẻ do viền tóc trắng 9% đảm nhận, mép hero do viền `#2E8F72` đảm nhận. Quét tự động `t9_contrast.py` (11 màn + thẻ xác nhận, sáng và tối): **0 chỗ** dưới ngưỡng.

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
| `.card`, `.card--flush`, `.card--tint`, `.card--hero` | hero **tối** (2.1; chế độ tối 2.3: nền `#156A55 → #0F5240` sáng hơn nền, viền `--hero-border`): nền `--hero-grad`, chữ trắng. **Bên trong hero các token được đặt lại** (`--ink` trắng, `--ink-2/3` bạc hà nhạt, `--primary-ink` neon, `-ink` ngữ nghĩa sáng, nền badge tối, `.progress` neon) nên màn chỉ cần dùng token như bình thường, không viết màu riêng. Dùng `.hero-label` / `.hero-value` nếu cần. |
| `.btn--primary` | nền `--primary-grad`, chữ xanh rừng. **1 nút/màn.** Trong hero có quầng neon (chế độ sáng). **Tối (2.3): không quầng**, bóng đen mềm. |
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
4. **Nhận xét của Kipi:** **2 thẻ đầu**, còn lại trong `<details class="collapse">` "Xem N nhận xét khác".

Thu gọn (dưới "Xem phân tích đầy đủ"): Chi theo ngày, Hạn mức theo hũ, Khoản chi lớn nhất, Nên giảm khoản nào (chỉ hiện **top 3**), So với chuẩn chung (cả phần 2).
Số thứ tự "1"/"2" trước tên phần đã ẩn bằng CSS. Nên bỏ hẳn trong markup vì hai phần này không phải các bước nối tiếp nhau.

### 7.5 Cài đặt: "Chỉnh một thứ rồi thoát"

1. `page-head` "Cài đặt".
2. Thẻ hồ sơ gọn: avatar 44px, tên 15/600, thu nhập 13px.
3. Thẻ mục tiêu: icon 44px nền vàng nhạt, số tiền 18px. Khi trống: viền nét đứt.
4. Các nhóm hàng (56px, icon 32px), mỗi nhóm có tiêu đề mục 15/600: Chi tiêu (Công thức · Hạng mục) · Nguồn tiền · Báo cáo · Bảo mật · Dữ liệu.
   **Đề xuất:** nhóm "Nguồn tiền" chỉ giữ **1 hàng** "Nguồn tiền · 4 nguồn ›" mở sheet. "Tổng kết dài hạn" đưa vào sheet của hàng "Báo cáo định kỳ". Như vậy màn ngắn còn khoảng 1,5 chiều cao màn hình.
5. Chân trang: `BRAND.name`, slogan (chỉ khi `BRAND.slogan` khác rỗng), phiên bản, "Dữ liệu chỉ lưu trên máy" (12px).

### 7.6 Khởi tạo: "Bắt đầu trong 1 phút"

- Màn chào (2.3): bọc trong `.brand-splash` (nền Rừng đêm, quầng neon mờ sau logo 120px `.brand-splash__logo` chứa `icons/icon.svg`), `BRAND.name` "Kipi" 34px trắng `.brand-splash__title`, **dòng slogan `.brand-splash__tagline` chỉ hiện khi `BRAND.slogan` khác rỗng** (hiện đang trống), **3 lợi ích**, nút "Bắt đầu" `btn--primary` 48px dính đáy.
- Màn hoàn tất (2.3, phương án C đã chốt; chuỗi ở `DONE_COPY` trong `js/views/onboarding.js`): tiêu đề **"Chào mừng {tên} đến với Kipi!"** (không có tên: "Chào mừng bạn đến với Kipi!"), dòng phụ **"Tháng này nhà mình có khoảng {X} để chi tiêu linh hoạt, sau khi đã để riêng tiền cố định. Cùng giữ nhịp nhé!"** với X = **thu nhập nền** − khoản cố định bình quân tháng − để dành/tháng của mục tiêu (`flexMonthly()`, không âm, đúng bằng dòng "Còn lại cho chi linh hoạt" của thẻ tổng hợp). Thưởng và thu khác **không** cộng vào X (INCOME_V2_CB_SPEC §2.1 b). Dòng Thu nhập ở thẻ tổng hợp = `incomeSummary().text`. Chưa có thu nhập: "Nhập thu nhập để Kipi tính giúp mỗi tháng còn bao nhiêu để tiêu nhé." Dưới là thẻ tổng hợp, mỗi dòng có nút ✎ quay lại bước đó.
- **Bước Thu nhập (bản 2.4, INCOME_V2_CB_SPEC §3.1, "2 tầng"):** hàng chip **[💼 Lương của tôi] [💑 Lương của {vợ/chồng}] [🎁 Thưởng] [+ Nguồn khác]**. "Nguồn khác" mở lưới **4 nhóm** (tiêu đề 13px `ink-3`): Lương · Thưởng · Đầu tư & tiết kiệm · Kinh doanh & khác. Mỗi lúc chỉ **1 nguồn mở**, nhập xong co thành **1 dòng** (tên có người nhận · lịch · mức chắc chắn bằng chữ nếu khác "chắc chắn" · số tiền). Thẻ mở của Thưởng theo thứ tự: chip loại cuộn ngang (Lương 13 / Tết · Quý · Nửa năm · KPI năm · Dự án · Hoa hồng) → số tiền (chip **½ · 1 · 1,5 · 2 tháng lương · Số khác**, ô tiền dùng `js/money-input.js`) → tháng nhận (chọn sẵn theo loại; KPI, Dự án, Cổ tức bắt buộc chạm, "Xong" báo "Chọn tháng nhận") → Của ai (Tôi / {tên} / Cả hai: 2 dòng, mỗi dòng tính theo lương người đó) → Mức chắc chắn (Chắc chắn · Dự kiến · Chưa chắc, kèm 1 dòng gợi ý). Lãi tiết kiệm mở mini-form sổ (Số tiền gửi · Lãi suất · Kỳ hạn · Ngày gửi) với dòng xem trước 15px màu thu "Lãi ~12,5tr về 15/06/2027". "Thêm chi tiết" mở form tầng chi tiết (cách tính, dao động, lịch, mức chắc chắn, công tắc "Tính vào thu nhập nền", ví, bắt đầu/kết thúc).
- **Thẻ tổng thu nhập** (khởi tạo và Hồ sơ → Thu nhập, `pf-kit.incomeCardHTML`): nhãn "Thu nhập nền" 13px → **số to duy nhất** "~45tr/tháng" → "Thưởng & thu khác dự kiến 45tr/năm (T1, T2)" 13px `ink-2` → "Không tính vào tiền chi hằng tháng. Khi về, Kipi gợi ý chia." 12px `ink-3`. Ở Hồ sơ có thêm dải 12 ô chỉ cho thu thêm (màu thu). Dòng dính đáy: "N nguồn · nền 45tr/tháng · +45tr thưởng/năm". **Cấm** "quy đều", "tính đều", "chia đều 12 tháng" cho thu nhập. Mức chắc chắn chỉ hiển thị bằng chữ, không tô màu.
- **Hồ sơ → Thu nhập:** danh sách nhóm theo tính chất: Thu nhập nền · Thưởng · Đầu tư & tiết kiệm · Kinh doanh & khác. **Hồ sơ → Tài sản:** loại "Sổ tiết kiệm, tiền gửi kỳ hạn" có lãi suất, kỳ hạn (chip 1/3/6/12 + Khác), ngày gửi, lĩnh lãi, đến hạn thì; dòng "5%/năm · lãi ~12,5tr · đáo hạn 15/06/2027". Nguồn lãi sinh từ sổ chỉ đọc trong form thu nhập (nút "Sửa sổ tiết kiệm").
- Hũ, gợi ý hạn mức, công thức, mục tiêu, "% thu nhập" ở Định kỳ/Hạn mức/Mục tiêu đều tính trên **thu nhập nền** (`incomeBase()`).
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

- Bản 2.3: ảnh `/home/claude/qa/kipi/shots/` (390×844, sáng/tối: khởi tạo từ trống tới màn hoàn tất `L390-*`/`D390-*`, `s-home/capture/reports/settings/lock-{light,dark}.png`, ghép đôi `pair-*.png`, ép Tối/Sáng `s-home-forced-*.png`). Script `/home/claude/qa/kipi/qa/t_onboard.py`, `t_screens.py`, `t9_contrast.py`. Test thương hiệu + câu màn hoàn tất: `node tests/brand.test.mjs`.

- Bản 2.1: ảnh màn hình `/home/claude/qa/brand2/screens/` (390/360, sáng/tối), so sánh icon `/home/claude/qa/brand2/homescreen-compare.png`, script `/home/claude/qa/brand2/qa2/dshots.py`, `dui.py` (toast/sheet/back/Esc), `dlock.py`.
- Ảnh trước: `/home/claude/qa/design-before/`. Ảnh sau: `/home/claude/qa/design-after/` (390×844), `/home/claude/qa/design-after/360/` (360×780), `/home/claude/qa/design-after/dark/` (chế độ tối).
- Script tương phản: `/home/claude/qa/tools/contrast.py`. Chụp 360: `/home/claude/qa/tools/shots360.py`. Chụp tối: `/home/claude/qa/tools/shots_dark.py`.
