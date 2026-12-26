// Test dữ liệu thị trường: validator (tools/validate-market.mjs), bộ đọc nguồn (tools/fetch-market.mjs)
// và logic thuần của màn hình (js/market-data.js). Chạy: node tests/market.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateMarket, validateWeekly, isHttpUrl, isIsoDateTime, sentenceCount, adviceHits } from '../tools/validate-market.mjs';
import * as FM from '../tools/fetch-market.mjs';
import {
  normalize, isStale, ageHours, statusLine, weeklyStatus, vnDate, dataUrl, safeUrl, formatValue, formatChange, unitLabel, rateRange,
  personalHints, teaserItems, shortDate, vnTime, fmtVnd, DISCLAIMER, INDICATOR_IDS, STALE_HOURS, WEEKLY_STALE_DAYS,
} from '../js/market-data.js';

let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ✓', name); } catch (e) { fail++; console.log('  ✗', name, '\n    ', e.message); }
}
// Dùng bản mẫu cố định: data/market/latest.json được tác vụ hằng ngày ghi đè bằng số thật.
const sample = JSON.parse(readFileSync(new URL('./fixtures/market/sample-latest.json', import.meta.url), 'utf8'));
const fx = (n) => readFileSync(new URL('./fixtures/market/' + n, import.meta.url), 'utf8');
const clone = (o) => JSON.parse(JSON.stringify(o));
const NOW = new Date('2026-12-26T02:30:00Z'); // 09:30 giờ VN, 2,5 giờ sau generatedAt mẫu (07:00)

console.log('Validator');
test('file mẫu hợp lệ (chế độ thường)', () => {
  const r = validateMarket(sample, { now: NOW });
  assert.equal(r.ok, true, r.errors.join('\n'));
});
test('--strict từ chối dữ liệu mẫu', () => {
  const r = validateMarket(sample, { strict: true, now: NOW });
  assert.ok(r.errors.some((e) => /mẫu/.test(e)));
});
test('--strict nhận dữ liệu thật còn mới', () => {
  const d = clone(sample); d.sample = false;
  const r = validateMarket(d, { strict: true, now: NOW });
  assert.equal(r.ok, true, r.errors.join('\n'));
});
test('--strict từ chối bản cũ hơn 36 giờ', () => {
  const d = clone(sample); d.sample = false;
  assert.ok(validateMarket(d, { strict: true, now: new Date('2026-12-28T00:00:00Z') }).errors.some((e) => /36 giờ/.test(e)));
});
test('schemaVersion phải là 2', () => {
  const d = clone(sample); d.schemaVersion = 1;
  assert.equal(validateMarket(d, { now: NOW }).ok, false);
});
test('generatedAt sai định dạng / thiếu múi giờ', () => {
  for (const g of ['26/12/2026', '2026-12-26 07:30', '2026-12-26T07:30:00', 'abc', null]) {
    const d = clone(sample); d.generatedAt = g;
    assert.equal(validateMarket(d, { now: NOW }).ok, false, String(g));
  }
});
test('date phải khớp ngày VN của generatedAt', () => {
  const d = clone(sample); d.date = '2026-12-25';
  assert.ok(validateMarket(d, { now: NOW }).errors.some((e) => /trùng ngày/.test(e)));
});
test('số phải là number hoặc null (không nhận chuỗi)', () => {
  const d = clone(sample); d.indicators[1].value = '1312,45';
  assert.ok(validateMarket(d, { now: NOW }).errors.some((e) => /value phải là number/.test(e)));
  const d2 = clone(sample); d2.indicators[1].changePct = NaN;
  assert.equal(validateMarket(d2, { now: NOW }).ok, false);
});
test('có số thì phải có asOf và nguồn http(s)', () => {
  const d = clone(sample); d.indicators[1].asOf = null;
  assert.ok(validateMarket(d, { now: NOW }).errors.some((e) => /asOf/.test(e)));
  const d2 = clone(sample); d2.indicators[1].source.url = 'javascript:alert(1)';
  assert.ok(validateMarket(d2, { now: NOW }).errors.some((e) => /source\.url/.test(e)));
});
test('không có số thì phải có note (không bịa số)', () => {
  const d = clone(sample); const i = d.indicators.find((x) => x.id === 'btc');
  i.value = null; i.change = null; i.changePct = null; i.note = null;
  assert.ok(validateMarket(d, { now: NOW }).errors.some((e) => /note/.test(e)));
  i.note = 'Chưa lấy được giá từ CoinGecko lúc 07:00';
  assert.equal(validateMarket(d, { now: NOW }).ok, true);
});
test('thiếu chỉ số bắt buộc → lỗi', () => {
  const d = clone(sample); d.indicators = d.indicators.filter((x) => x.id !== 'usd-vnd');
  assert.ok(validateMarket(d, { now: NOW }).errors.some((e) => /usd-vnd/.test(e)));
});
test('số ngoài khoảng hợp lý: thường là lưu ý, --strict là lỗi', () => {
  const d = clone(sample); d.sample = false; const g = d.indicators.find((x) => x.id === 'vang-sjc'); g.value = 86500; g.buy = 84500; g.sell = 86500;
  const r = validateMarket(d, { now: NOW });
  assert.equal(r.ok, true); assert.ok(r.warnings.some((w) => /khoảng hợp lý/.test(w)));
  assert.equal(validateMarket(d, { strict: true, now: NOW }).ok, false);
});
test('tin: category sai, tóm tắt quá 2 câu, link không phải http(s)', () => {
  const d = clone(sample); d.news[0].category = 'the-thao';
  assert.ok(validateMarket(d, { now: NOW }).errors.some((e) => /category/.test(e)));
  const d2 = clone(sample); d2.news[0].summary = 'Câu một. Câu hai. Câu ba.';
  assert.ok(validateMarket(d2, { now: NOW }).errors.some((e) => /2 câu/.test(e)));
  const d3 = clone(sample); d3.news[0].source.url = 'ftp://x.vn/a';
  assert.equal(validateMarket(d3, { now: NOW }).ok, false);
});
test('tin: 0–10 tin hợp lệ (RSS lỗi vẫn ghi được), dưới 5 là lưu ý, quá 10 là lỗi, summary null được', () => {
  const d = clone(sample); d.news = [];
  const r = validateMarket(d, { now: NOW }); assert.equal(r.ok, true); assert.ok(r.warnings.some((w) => /5–8/.test(w)));
  const d2 = clone(sample); d2.news = Array.from({ length: 11 }, () => sample.news[0]);
  assert.equal(validateMarket(d2, { now: NOW }).ok, false);
  const d3 = clone(sample); d3.news[0].summary = null;
  assert.equal(validateMarket(d3, { now: NOW }).ok, true);
});
test('disclaimer phải đúng câu cố định', () => {
  const d = clone(sample); d.disclaimer = 'Tham khảo';
  assert.ok(validateMarket(d, { now: NOW }).errors.some((e) => /disclaimer/.test(e)));
});
test('chặn câu khuyến nghị mua/bán trong tóm tắt tuần (không quét tiêu đề báo)', () => {
  const d = clone(sample); d.weekly.summary = 'Tuần qua vàng tăng. Nhà đầu tư nên mua thêm vàng. Chứng khoán đi ngang.';
  assert.ok(validateMarket(d, { now: NOW }).errors.some((e) => /khuyến nghị/.test(e)));
  const d2 = clone(sample); d2.news[0].title = 'Có nên mua vàng lúc này?';
  assert.equal(validateMarket(d2, { now: NOW }).ok, true);
  assert.deepEqual(adviceHits(['Bạn nên bán bớt', 'phía bên mua tăng', 'không liên quan']), ['Bạn nên bán bớt']);
});
test('weekly null hợp lệ (chưa có tóm tắt tuần) nhưng có lưu ý', () => {
  const d = clone(sample); d.weekly = null;
  const r = validateMarket(d, { now: NOW }); assert.equal(r.ok, true); assert.ok(r.warnings.some((w) => /tóm tắt tuần/.test(w)));
});
test('weekly: thiếu summary, weekOf sai, outlook thiếu nguồn, quá 6 ý, channels sai mức → lỗi', () => {
  const muts = [
    (w) => { w.summary = ''; }, (w) => { w.weekOf = '21/12/2026'; }, (w) => { w.outlook[0].source = { name: 'X' }; },
    (w) => { w.highlights = Array(7).fill('ý'); }, (w) => { w.channels[0].risk = 'an-toan'; },
  ];
  for (const m of muts) { const d = clone(sample); m(d.weekly); assert.equal(validateMarket(d, { now: NOW }).ok, false, m.toString()); }
});
test('validateWeekly: weekly.json mẫu hợp lệ, rates sai thì lỗi', () => {
  const w = JSON.parse(fx('weekly.json'));
  assert.equal(validateWeekly(w, { now: NOW }).ok, true);
  const w2 = clone(w); w2.rates.banks[0].term12 = '4,6';
  assert.equal(validateWeekly(w2, { now: NOW }).ok, false);
  const w3 = clone(w); w3.rates.banks[0].url = null;
  assert.equal(validateWeekly(w3, { now: NOW }).ok, false);
  const w4 = clone(w); delete w4.rates;
  const r = validateWeekly(w4, { now: NOW }); assert.equal(r.ok, true); assert.ok(r.warnings.length);
});
test('tiện ích: isHttpUrl, isIsoDateTime, sentenceCount', () => {
  assert.equal(isHttpUrl('https://sjc.com.vn/'), true);
  assert.equal(isHttpUrl('javascript:alert(1)'), false);
  assert.equal(isHttpUrl('//x.vn'), false);
  assert.equal(isIsoDateTime('2026-12-26T07:30:00+07:00'), true);
  assert.equal(isIsoDateTime('2026-12-26T07:30:00Z'), true);
  assert.equal(isIsoDateTime('2026-12-26'), false);
  assert.equal(sentenceCount('Một. Hai! Ba?'), 3);
  assert.equal(sentenceCount('Lãi 4,6%/năm. Tăng 0.5 điểm.'), 2);
});
test('gốc JSON không phải object', () => {
  assert.equal(validateMarket(null).ok, false);
  assert.equal(validateMarket([]).ok, false);
});

console.log('market-data.js');
test('vnDate theo giờ Việt Nam (qua nửa đêm UTC+7)', () => {
  assert.equal(vnDate(new Date('2026-12-25T17:30:00Z')), '2026-12-26');
  assert.equal(vnDate(new Date('2026-12-25T16:59:00Z')), '2026-12-25');
});
test('dataUrl có tham số ngày để tránh cache', () => {
  assert.equal(dataUrl(NOW), './data/market/latest.json?d=2026-12-26');
});
test('safeUrl chỉ cho http(s)', () => {
  assert.equal(safeUrl('https://vnexpress.net/a'), 'https://vnexpress.net/a');
  assert.equal(safeUrl('http://x.vn'), 'http://x.vn/');
  for (const u of ['javascript:alert(1)', 'data:text/html,<b>x', '/relative', '', null, 42, ' JAVASCRIPT:alert(1)']) assert.equal(safeUrl(u), null, String(u));
});
test('normalize lọc link xấu, ép kiểu, giữ disclaimer cố định', () => {
  const d = clone(sample);
  d.news[0].source.url = 'javascript:alert(1)';
  d.news[1].category = 'xxx';
  d.indicators[1].value = '1000';
  d.disclaimer = 'khác';
  const n = normalize(d);
  assert.equal(n.news[0].source.url, null);
  assert.equal(n.news[1].category, 'kinh-te');
  assert.equal(n.indicators.find((i) => i.id === 'vnindex').value, null);
  assert.equal(n.disclaimer, DISCLAIMER);
  assert.deepEqual(n.indicators.map((i) => i.id), INDICATOR_IDS);
  assert.equal(normalize(null), null);
  assert.equal(normalize('x'), null);
});
test('normalize giữ nguyên chuỗi có thẻ HTML (escape ở lúc vẽ)', () => {
  const d = clone(sample); d.news[0].title = '<img src=x onerror=alert(1)>';
  assert.equal(normalize(d).news[0].title, '<img src=x onerror=alert(1)>');
});
test('normalize weekly: lọc link xấu, cắt highlights, summary rỗng → null', () => {
  const d = clone(sample); d.weekly.outlook[0].source.url = 'javascript:1'; d.weekly.highlights = Array(9).fill('ý');
  const n = normalize(d);
  assert.equal(n.weekly.outlook[0].source.url, null); assert.equal(n.weekly.highlights.length, 6);
  d.weekly = { summary: '' }; assert.equal(normalize(d).weekly, null);
});
test('isStale: quá 36 giờ hoặc không có giờ → chưa cập nhật', () => {
  const d = { generatedAt: '2026-12-26T07:00:00+07:00' };
  assert.equal(STALE_HOURS, 36);
  assert.equal(isStale(d, new Date('2026-12-27T18:30:00+07:00')), false); // 35,5 giờ
  assert.equal(isStale(d, new Date('2026-12-27T19:30:00+07:00')), true);  // 36,5 giờ
  assert.equal(isStale({}, NOW), true);
  assert.equal(isStale(null, NOW), true);
  assert.equal(ageHours(d, NOW), 2.5);
});
test('statusLine: mới · cũ · ngoại tuyến · không có dữ liệu', () => {
  const d = normalize(sample);
  assert.equal(statusLine(d, NOW).text, 'Số liệu cập nhật hằng ngày, bản 07:00 ngày 26/12');
  const old = statusLine(d, new Date('2026-12-28T12:00:00+07:00'));
  assert.equal(old.stale, true); assert.equal(old.text, 'Số liệu chưa cập nhật hôm nay, đang hiện bản ngày 26/12');
  assert.equal(statusLine(d, NOW, { fromCache: true }).text, 'Bản lưu ngày 26/12 lúc 07:00 (đang ngoại tuyến)');
  assert.equal(statusLine(null, NOW).text, 'Chưa có dữ liệu thị trường');
  assert.equal(statusLine(d, NOW).sample, true);
});
test('weeklyStatus: mới · quá 9 ngày · chưa có', () => {
  const d = normalize(sample);
  assert.equal(WEEKLY_STALE_DAYS, 9);
  assert.deepEqual(weeklyStatus(d, NOW), { stale: false, missing: false, text: 'Tuần 21/12 · cập nhật mỗi sáng thứ Hai' });
  const late = weeklyStatus(d, new Date('2026-12-30T10:00:00+07:00')); // 9 ngày + gần 1 giờ sau 09:05 thứ Hai
  assert.equal(late.stale, true); assert.equal(late.text, 'Chưa có bản tuần mới, đang hiện tuần 21/12');
  assert.equal(weeklyStatus(d, new Date('2026-12-30T08:00:00+07:00')).stale, false);
  const none = weeklyStatus({ weekly: null }, NOW); assert.equal(none.missing, true); assert.match(none.text, /thứ Hai/);
});
test('shortDate / vnTime', () => {
  assert.equal(shortDate('2026-12-25', NOW), '25/12');
  assert.equal(shortDate('2025-12-25', NOW), '25/12/2025');
  assert.equal(shortDate('2026-12-25T18:00:00Z', NOW), '26/12');
  assert.equal(shortDate('', NOW), '');
  assert.equal(vnTime('2026-12-26T00:30:00Z'), '07:30');
  assert.equal(vnTime('x'), '');
});
test('formatValue theo đơn vị', () => {
  const d = normalize(sample); const g = (id) => d.indicators.find((i) => i.id === id);
  assert.equal(formatValue(g('lai-suat-12t')), '4,6–6,0%');
  assert.equal(formatValue(g('vnindex')), '1.312,45');
  assert.equal(formatValue(g('vang-sjc')), '86,5 tr');
  assert.equal(formatValue(g('usd-vnd')), '25.480');
  assert.equal(formatValue(g('btc')), '$97.250');
  assert.equal(formatValue({ id: 'x', unit: 'điểm', value: null }), '—');
  assert.equal(formatValue(null), '—');
  assert.equal(fmtVnd(85_250_000), '85,25 tr');
  assert.equal(unitLabel(g('vang-sjc')), 'bán ra, đồng/lượng');
});
test('formatChange: hướng và chữ', () => {
  const d = normalize(sample); const g = (id) => d.indicators.find((i) => i.id === id);
  assert.deepEqual(formatChange(g('vnindex')), { text: '+8,32 (+0,64%)', dir: 'up' });
  assert.deepEqual(formatChange(g('btc')), { text: '−$1.430 (−1,45%)', dir: 'down' });
  assert.deepEqual(formatChange(g('vang-nhan')), { text: '−200.000 (−0,23%)', dir: 'down' });
  assert.deepEqual(formatChange(g('usd-vnd')), { text: 'Đứng giá', dir: 'flat' });
  assert.deepEqual(formatChange(g('lai-suat-12t')), { text: '', dir: null });
});
test('rateRange lấy từ bảng ngân hàng, rơi về range', () => {
  const d = normalize(sample);
  assert.deepEqual(rateRange(d), { min: 4.6, max: 6.0, asOf: '2026-12-25' });
  const d2 = clone(sample); d2.indicators[0].banks = []; d2.indicators[0].range = { min: 4.5, max: null };
  const r = rateRange(normalize(d2)); assert.equal(r.min, 4.5); assert.equal(r.max, 4.5);
  assert.equal(rateRange(null), null);
});
test('personalHints: chỉ hiện khi có sổ tiết kiệm / vàng, giọng trung tính', () => {
  const d = normalize(sample);
  assert.deepEqual(personalHints(d, {}), []);
  const h = personalHints(d, { assets: [{ kind: 'tien-gui-co-ky-han', value: 100e6 }] });
  assert.equal(h.length, 1);
  assert.match(h[0], /4,6–6,0%\/năm \(tham khảo\)/);
  assert.equal(adviceHits(h).length, 0);
  const h2 = personalHints(d, { accounts: [{ kind: 'tiet-kiem', archived: false }], assets: [{ kind: 'vang', value: 50e6 }] });
  assert.equal(h2.length, 2);
  assert.match(h2[1], /mua vào 84,5 tr, bán ra 86,5 tr/);
  assert.deepEqual(personalHints(d, { accounts: [{ kind: 'tiet-kiem', archived: true }] }), []);
});
test('teaserItems: 3 chỉ số có số, bỏ chỉ số trống', () => {
  const d = normalize(sample);
  assert.deepEqual(teaserItems(d).map((i) => i.id), ['vnindex', 'vang-sjc', 'usd-vnd']);
  const d2 = clone(sample); d2.indicators.find((i) => i.id === 'vnindex').value = null;
  assert.deepEqual(teaserItems(normalize(d2)).map((i) => i.id), ['vang-sjc', 'usd-vnd', 'lai-suat-12t']);
  assert.deepEqual(teaserItems(null), []);
});

console.log('fetch-market.mjs (bộ đọc nguồn, dùng tests/fixtures/market/)');
test('parseVnNumber các kiểu viết số', () => {
  assert.equal(FM.parseVnNumber('25,480.00'), 25480);
  assert.equal(FM.parseVnNumber('25.480,50'), 25480.5);
  assert.equal(FM.parseVnNumber('84.500', { goldThousand: true }), 84500000);
  assert.equal(FM.parseVnNumber('84,500', { goldThousand: true }), 84500000);
  assert.equal(FM.parseVnNumber(84500000), 84500000);
  assert.equal(FM.parseVnNumber('158.05'), 158.05);
  assert.equal(FM.parseVnNumber('-'), null);
  assert.equal(FM.parseVnNumber('abc'), null);
});
test('parseVcbXml: lấy USD và giờ', () => {
  assert.deepEqual(FM.parseVcbXml(fx('vcb.xml')), { buy: 25120, transfer: 25150, sell: 25480, asOf: '2026-12-26T07:30:15+07:00' });
  assert.equal(FM.parseVcbXml('<ExrateList></ExrateList>'), null);
  assert.equal(FM.parseVcbXml(''), null);
});
test('parseCoinGecko: BTC/ETH, % 24h làm tròn 2 số', () => {
  const c = FM.parseCoinGecko(fx('coingecko.json'));
  assert.equal(c.btc.usd, 97250); assert.equal(c.btc.changePct, -1.45); assert.equal(c.eth.changePct, 1.21);
  assert.equal(c.btc.asOf, '2026-12-26T07:00:00+07:00');
  assert.deepEqual(FM.parseCoinGecko({}), { btc: null, eth: null });
});
test('parseSjcJson: ưu tiên TP.HCM, tách vàng miếng / nhẫn', () => {
  const g = FM.parseSjcJson(fx('sjc.json'));
  assert.deepEqual(g.sjc, { buy: 84500000, sell: 86500000 });
  assert.deepEqual(g.ring, { buy: 83900000, sell: 85200000 });
  assert.equal(g.asOf, '2026-12-26T07:30:00+07:00');
  assert.equal(FM.parseSjcJson({ success: false }), null);
});
test('parseSjcXml: đơn vị nghìn đồng → đồng', () => {
  const g = FM.parseSjcXml(fx('sjc.xml'));
  assert.deepEqual(g.sjc, { buy: 84500000, sell: 86500000 });
  assert.deepEqual(g.ring, { buy: 83900000, sell: 85200000 });
  assert.equal(g.asOf, '2026-12-26T07:30:12+07:00');
  assert.equal(FM.parseSjcXml('<html>lỗi</html>'), null);
});
test('parseRss: chỉ tiêu đề + link + giờ, bỏ link không phải http(s), giải mã &amp;', () => {
  const r = FM.parseRss(fx('vnexpress.rss'));
  assert.equal(r.length, 5);
  assert.deepEqual(Object.keys(r[0]).sort(), ['link', 'publishedAt', 'title']);
  assert.equal(r[0].title, 'Lãi suất tiết kiệm cuối năm đi ngang');
  assert.equal(r[0].publishedAt, '2026-12-26T06:45:00+07:00');
  assert.equal(r[2].title, 'Bitcoin giảm hơn 1% & thị trường tiền số chao đảo');
  assert.equal(r[2].publishedAt, '2026-12-26T05:10:00+07:00');
  assert.equal(FM.parseRss('không phải xml').length, 0);
});
test('classify theo từ khoá', () => {
  assert.equal(FM.classify('Bitcoin giảm hơn 1%'), 'crypto');
  assert.equal(FM.classify('Giá vàng miếng giữ ở vùng cao'), 'vang');
  assert.equal(FM.classify('Lãi suất tiết kiệm cuối năm'), 'lai-suat');
  assert.equal(FM.classify('Tỷ giá USD hôm nay đi ngang'), 'ty-gia');
  assert.equal(FM.classify('VN-Index tăng nhẹ, khối ngoại bán ròng'), 'chung-khoan');
  assert.equal(FM.classify('Giá căn hộ chung cư Hà Nội tiếp tục tăng'), 'bat-dong-san');
  assert.equal(FM.classify('Doanh nghiệp xuất khẩu chuẩn bị đơn hàng Tết'), 'kinh-te');
});
test('pickNews: mới nhất trước, trong 48 giờ, ≤ 3 tin/nguồn, bỏ trùng tiêu đề', () => {
  const lists = [{ source: FM.FEEDS[0], items: FM.parseRss(fx('vnexpress.rss')) }, { source: FM.FEEDS[2], items: FM.parseRss(fx('cafef.rss')) }];
  const n = FM.pickNews(lists, { now: NOW });
  assert.ok(n.length <= 8);
  assert.equal(n.filter((x) => x.source.name === 'VnExpress').length, 3);
  assert.equal(n.filter((x) => /vùng cao/.test(x.title)).length, 1);
  assert.ok(!n.some((x) => /Tin cũ/.test(x.title)));
  assert.equal(n[0].title, 'Tỷ giá USD hôm nay đi ngang');
  assert.ok(n.every((x) => x.summary === null && /^https:/.test(x.source.url)));
});
test('buildDaily: đủ chỉ số, nguồn thiếu → null + note + link, thay đổi so với bản hôm trước, hợp lệ --strict', () => {
  const weekly = JSON.parse(fx('weekly.json'));
  const prev = { indicators: [{ id: 'usd-vnd', value: 25500 }, { id: 'vang-sjc', value: 86000000 }] };
  const news = FM.pickNews([{ source: FM.FEEDS[0], items: FM.parseRss(fx('vnexpress.rss')) }], { now: NOW });
  const d = FM.buildDaily({ vcb: FM.parseVcbXml(fx('vcb.xml')), coin: FM.parseCoinGecko(fx('coingecko.json')), gold: FM.parseSjcJson(fx('sjc.json')), news, prev, weekly, now: NOW });
  assert.deepEqual(d.indicators.map((i) => i.id), INDICATOR_IDS);
  const g = (id) => d.indicators.find((i) => i.id === id);
  assert.equal(g('usd-vnd').change, -20); assert.equal(g('usd-vnd').changePct, -0.08);
  assert.equal(g('vang-sjc').change, 500000);
  assert.equal(g('vnindex').value, null); assert.ok(g('vnindex').note); assert.ok(/^https:/.test(g('vnindex').source.url));
  assert.deepEqual(g('lai-suat-12t').range, { min: 4.6, max: 6.0 });
  assert.equal(d.weekly.weekOf, '2026-12-21'); assert.equal(d.weekly.rates, undefined);
  assert.equal(d.generatedAt, '2026-12-26T09:30:00+07:00'); assert.equal(d.date, '2026-12-26');
  const v = validateMarket(d, { strict: true, now: NOW });
  assert.equal(v.ok, true, v.errors.join('\n'));
  assert.equal(FM.hasAnyData(d), true);
});
test('buildDaily khi mất mạng: mọi chỉ số null + note, hasAnyData = false (không ghi đè)', () => {
  const d = FM.buildDaily({ now: NOW });
  assert.equal(FM.hasAnyData(d), false);
  assert.ok(d.indicators.every((i) => i.value == null && i.note));
  assert.equal(d.weekly, null);
  assert.equal(validateMarket(d, { strict: true, now: NOW }).ok, true);
});
test('filesToPrune: xoá bản ngày từ 30 ngày trở lên, giữ latest/weekly', () => {
  const names = ['latest.json', 'weekly.json', '2026-11-25.json', '2026-11-26.json', '2026-11-27.json', '2026-12-25.json', 'ghi-chu.txt'];
  assert.deepEqual(FM.filesToPrune(names, '2026-12-26'), ['2026-11-25.json', '2026-11-26.json']);
});

console.log(`\n${pass} đạt, ${fail} lỗi`);
if (fail) process.exit(1);
