// Test thương hiệu + câu chữ màn hoàn tất khởi tạo (2.3). Chạy: node tests/brand.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

class MemStorage { constructor() { this.m = new Map(); } get length() { return this.m.size; } key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } clear() { this.m.clear(); } }
globalThis.localStorage = new MemStorage();

const { BRAND } = await import('../js/brand.js');
const { doneCopy, flexMonthly, fillCopy, DONE_COPY } = await import('../js/views/onboarding.js');

let pass = 0, fail = 0;
function check(name, fn) { try { fn(); pass++; } catch (e) { fail++; console.log(`✗ ${name}\n   ${String(e.stack || e.message).split('\n').slice(0, 3).join('\n   ')}`); } }
const root = new URL('..', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

check('BRAND: tên Kipi, slogan đã chốt', () => {
  assert.equal(BRAND.name, 'Kipi');
  assert.equal(BRAND.slogan, 'Tiêu hợp lý, cả nhà an tâm');
  assert.ok(Object.isFrozen(BRAND));
});
check('flexMonthly = thu nhập − cố định/tháng − để dành mục tiêu, không âm, null khi chưa có thu nhập', () => {
  assert.equal(flexMonthly({ income: 45e6, fixedMonthly: 11.7e6, goalMonthly: 8e6 }), 25.3e6);
  assert.equal(flexMonthly({ income: 45e6 }), 45e6);
  assert.equal(flexMonthly({ income: 10e6, fixedMonthly: 12e6 }), 0);
  assert.equal(flexMonthly({ income: 0, fixedMonthly: 1e6 }), null);
  assert.equal(flexMonthly({}), null);
});
check('doneCopy: phương án C có tên', () => {
  const c = doneCopy({ name: 'Liên', appName: 'Kipi', income: 45e6, fixedMonthly: 11_712_500, goalMonthly: 8e6 });
  assert.equal(c.title, 'Chào mừng Liên đến với Kipi!');
  assert.equal(c.flex, 25_287_500);
  assert.match(c.sub, /^Tháng này nhà mình có khoảng 25\.287\.500đ để chi tiêu linh hoạt, sau khi đã để riêng tiền cố định\. Cùng giữ nhịp nhé!$/);
});
check('doneCopy: không có tên → "bạn"; chưa có thu nhập → câu mời nhập thu nhập', () => {
  const c = doneCopy({ name: '  ', appName: 'Kipi' });
  assert.equal(c.title, 'Chào mừng bạn đến với Kipi!');
  assert.equal(c.sub, 'Nhập thu nhập để Kipi tính giúp mỗi tháng còn bao nhiêu để tiêu nhé.');
  assert.equal(c.flex, null);
});
check('doneCopy: số trong câu khớp đúng số ở thẻ tổng hợp (25tr − 12,75tr − 9tr)', () => {
  assert.match(doneCopy({ appName: 'Kipi', income: 25e6, fixedMonthly: 12_750_000, goalMonthly: 9e6 }).sub, /khoảng 3\.250\.000đ/);
});
check('fillCopy giữ nguyên biến không có giá trị', () => {
  assert.equal(fillCopy('{a} và {b}', { a: 'X' }), 'X và {b}');
  assert.ok(DONE_COPY.title.includes('{name}') && DONE_COPY.title.includes('{app}'));
});
check('Không còn chữ "Jingle" hiển thị trong index/manifest/js (trừ khóa nội bộ jingle:*, comment)', () => {
  assert.ok(!/Jingle/.test(read('index.html')));
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.name, 'Kipi'); assert.equal(m.short_name, 'Kipi');
  assert.ok(!/Jingle/.test(read('js/views/onboarding.js')));
  assert.ok(!/Jingle/.test(read('js/views/settings.js')));
  assert.ok(!/Jingle/.test(read('js/lock.js')));
});
check('SW: VERSION kipi-v2.x và SHELL có js/brand.js', () => {
  const sw = read('sw.js');
  assert.match(sw, /const VERSION = 'kipi-v2\.\d+\.\d+'/);
  assert.ok(sw.includes("'./js/brand.js'"));
});
check('Khóa lưu trữ giữ nguyên jingle:v2 (không mất dữ liệu cũ)', () => {
  assert.match(read('js/store.js'), /const KEY = 'jingle:v2';/);
});

console.log(`brand: ${pass} đạt, ${fail} lỗi`);
if (fail) process.exit(1);
