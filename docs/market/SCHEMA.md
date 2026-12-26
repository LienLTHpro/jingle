# Dữ liệu "Thị trường hôm nay" (schemaVersion 2)

App Kipi là trang tĩnh, không có máy chủ, trình duyệt không đọc trực tiếp được các trang báo (CORS). Vì vậy dữ liệu được
chuẩn bị sẵn thành file JSON trong repo, app chỉ đọc file.

| Phần | Ai cập nhật | Khi nào | File |
|---|---|---|---|
| Số liệu (tỷ giá, vàng, BTC/ETH) + tiêu đề tin | GitHub Actions `market-daily.yml` chạy `node tools/fetch-market.mjs` (miễn phí, **không dùng Claude**) | Hằng ngày ~07:07 giờ VN | `data/market/latest.json`, `data/market/YYYY-MM-DD.json` (giữ 30 ngày) |
| Tóm tắt tuần, điểm nhấn, xu hướng/dự báo của các tổ chức, so sánh kênh, bảng lãi suất tiết kiệm | Tác vụ Claude theo lịch (`docs/market/WEEKLY_SUMMARY_PROMPT.md`) | Sáng thứ Hai ~09:00 | `data/market/weekly.json`, rồi ghép vào `latest.json` (`node tools/fetch-market.mjs --merge-only`) |

App đọc **một file** `./data/market/latest.json?d=YYYY-MM-DD` (tham số ngày để tránh bộ nhớ đệm HTTP). Service worker dùng
"mạng trước": mất mạng thì trả bản đã lưu kèm header `X-Kipi-Cache: offline`, app hiện "Bản lưu ngày …".

Kiểm file: `node tools/validate-market.mjs [file] [--strict]`. File tên `weekly.json` được kiểm theo luật tóm tắt tuần.
`--strict` (dùng khi ghi dữ liệu thật): cấm `sample: true`, `generatedAt` phải trong 36 giờ, số ngoài khoảng hợp lý là lỗi.

---

## 1. `latest.json` (và các bản theo ngày, cùng cấu trúc)

```jsonc
{
  "schemaVersion": 2,
  "sample": false,                              // true chỉ dành cho dữ liệu mẫu dựng giao diện
  "generatedAt": "2026-12-26T07:07:12+07:00",   // ISO 8601 có múi giờ, giờ Việt Nam
  "date": "2026-12-26",                         // ngày (giờ VN) của generatedAt
  "indicators": [ /* Indicator × 7, đủ các id bên dưới */ ],
  "news": [ /* News, 0–10 (nên 5–8) */ ],
  "weekly": { /* WeeklyBlock */ } ,             // hoặc null khi chưa có tóm tắt tuần
  "disclaimer": "Thông tin tổng hợp từ nguồn công khai, không phải khuyến nghị đầu tư."   // cố định, đúng từng chữ
}
```

### Indicator

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `id` | string | Một trong `lai-suat-12t`, `vnindex`, `vang-sjc`, `vang-nhan`, `usd-vnd`, `btc`, `eth` (bắt buộc đủ 7) |
| `name` | string | Tên hiển thị đầy đủ |
| `value` | number \| null | Giá trị chính. Vàng: giá bán ra. USD: Vietcombank bán ra. Lãi suất: `null` (dùng `range`) |
| `unit` | string | `%/năm`, `điểm`, `VND/lượng`, `VND/USD`, `USD` |
| `change`, `changePct` | number \| null | Thay đổi tuyệt đối và % so với bản trước (USD, vàng: so với bản ngày hôm trước; coin: 24 giờ) |
| `buy`, `sell` | number \| null | Tùy chọn: giá mua vào / bán ra (vàng, USD) |
| `range` | `{min, max}` \| null | Chỉ lãi suất: khoảng lãi suất 12 tháng |
| `banks` | `[{bank, term6, term12, asOf, url}]` | Chỉ lãi suất: bảng con theo ngân hàng (lấy từ `weekly.json` → `rates`) |
| `asOf` | string \| null | Thời điểm của số liệu (`YYYY-MM-DD` hoặc ISO). **Bắt buộc khi có số** |
| `source` | `{name, url}` | URL http(s). **Bắt buộc khi có số.** Khi không có số: link trang gốc để người dùng tự xem |
| `note` | string \| null | **Bắt buộc khi không có số** (giải thích, không bịa số) |

Khoảng hợp lý (bắt lỗi đơn vị): lãi suất 0–20, VN-Index 300–5000, vàng 10–500 triệu/lượng, USD/VND 15.000–40.000,
BTC 1.000–10.000.000 USD, ETH 10–1.000.000 USD.

Nguồn hiện dùng của `fetch-market.mjs`: Vietcombank pXML (USD), CoinGecko simple/price (BTC, ETH), SJC PriceService/
tygiavang.xml (vàng miếng, nhẫn). **VN-Index chưa có nguồn API công khai ổn định** → luôn `null` + note + link HOSE cho tới
khi Lead chọn được nguồn. **Lãi suất** không có API → lấy từ bảng tuần.

### News (chỉ tiêu đề + link + giờ, không chép nội dung)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `title` | string ≤ 140 | Tiêu đề như nguồn đăng (RSS) |
| `summary` | string \| null | ≤ 2 câu, ≤ 320 ký tự. Bản hằng ngày để `null` |
| `category` | string | `lai-suat` \| `chung-khoan` \| `vang` \| `ty-gia` \| `crypto` \| `kinh-te` \| `bat-dong-san` (phân loại bằng từ khoá) |
| `source` | `{name, url}` | `url` là link bài gốc, mở ở tab mới |
| `publishedAt` | string \| null | ISO 8601 |

Nguồn RSS: VnExpress Kinh doanh, Tuổi Trẻ Kinh doanh, CafeF Thị trường chứng khoán, Vietstock Cổ phiếu. Chọn tin trong
48 giờ, mới nhất trước, tối đa 8 tin, mỗi nguồn ≤ 3, bỏ trùng tiêu đề.

### WeeklyBlock (`latest.weekly`, ghép nguyên từ `weekly.json`, bỏ `rates`)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `weekOf` | `YYYY-MM-DD` | Thứ Hai đầu tuần |
| `generatedAt` | ISO 8601 | Lúc tác vụ tuần viết xong |
| `summary` | string ≤ 1200 | Tổng quan tuần 3–6 câu, **lời mình**, không chép báo |
| `highlights` | string[] ≤ 6 | Mỗi ý ≤ 200 ký tự |
| `outlook` | `[{topic, text ≤ 500, source{name,url}, date}]` | Xu hướng/dự báo **do tổ chức đã công bố**, tóm tắt bằng lời mình, có nguồn |
| `channels` | `[{id, name, risk, liquidity, note}]` | `risk`, `liquidity` ∈ `thap` \| `trung-binh` \| `cao` \| `rat-cao`. Ghi chú trung tính |

Validator chặn các cụm khuyến nghị ("nên mua", "nên bán", "hãy mua", "mua ngay", "all-in"…) trong phần chữ do mình viết
(weekly). Không quét tiêu đề báo.

---

## 2. `weekly.json`

Như WeeklyBlock, thêm `rates`:

```jsonc
{
  "weekOf": "2026-12-28",
  "generatedAt": "2026-12-28T09:12:00+07:00",
  "summary": "…",
  "highlights": ["…"],
  "outlook": [{ "topic": "Lãi suất", "text": "…", "source": { "name": "…", "url": "https://…" }, "date": "2026-12-24" }],
  "channels": [{ "id": "tiet-kiem", "name": "Gửi tiết kiệm", "risk": "thap", "liquidity": "trung-binh", "note": "…" }],
  "rates": {
    "asOf": "2026-12-28",
    "source": { "name": "Website các ngân hàng", "url": "https://…" },
    "note": "Gửi tại quầy, khách hàng cá nhân, lĩnh lãi cuối kỳ.",
    "banks": [{ "bank": "Vietcombank", "term6": 2.9, "term12": 4.6, "asOf": "2026-12-28", "url": "https://…" }]
  }
}
```

Ví dụ đầy đủ: `tests/fixtures/market/weekly.json`.

---

## 3. Quy tắc "cũ" trên app

| Phần | Ngưỡng | App hiện |
|---|---|---|
| Số liệu hằng ngày | `generatedAt` quá **36 giờ** (`STALE_HOURS`) | "Số liệu chưa cập nhật hôm nay, đang hiện bản ngày dd/mm" (màu cảnh báo nhẹ) |
| Tóm tắt tuần | `weekly.generatedAt` quá **9 ngày** (`WEEKLY_STALE_DAYS`) | "Chưa có bản tuần mới, đang hiện tuần dd/mm" |
| Chưa có tóm tắt tuần | `weekly: null` | "Tóm tắt tuần sẽ có vào sáng thứ Hai" |
| Ngoại tuyến | SW trả bản lưu | "Bản lưu ngày dd/mm lúc hh:mm (đang ngoại tuyến)" |
| Không tải được, không có bản lưu | | Màn trống "Chưa tải được tin thị trường" + nút Thử lại; Trang chủ không hiện thẻ |

Logic nằm ở `js/market-data.js` (thuần, test bằng `node tests/market.test.mjs`).

## 4. An toàn hiển thị

- Mọi chuỗi từ JSON được `escapeHTML` khi vẽ. Link chỉ nhận `http:`/`https:` (`safeUrl`), mở `target="_blank" rel="noopener noreferrer"`.
- `normalize()` bỏ trường lạ, ép kiểu số, cắt độ dài, nên file hỏng một phần không làm vỡ giao diện.
