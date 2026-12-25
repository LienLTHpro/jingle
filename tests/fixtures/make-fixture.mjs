// Sinh tests/fixtures/state-v2.json bằng chính store v2 (dữ liệu tất định).
// Chạy: node tests/fixtures/make-fixture.mjs
// ≈120 giao dịch / 3 tháng (10–12/2026), 4 thành viên, 4 ví, 6 khoản định kỳ, 1 nợ, 2 tài sản, 3 mục tiêu.
import { writeFileSync } from 'node:fs';
const mem = new Map();
globalThis.localStorage = { get length() { return mem.size; }, key: (i) => [...mem.keys()][i], getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { store } = await import('../../js/store.js');

let seed = 42; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length)];
// Thời điểm tạo cố định để file tất định
const ISO = '2026-12-26T00:00:00.000Z';

store.resetAll();
store.saveSettings({ name: 'Li', onboarded: true, activeFormulaId: 'preset-6-hu', captureMode: 'can-bang' });
store.saveAccount({ id: 'ngan-hang', name: 'Techcombank', kind: 'ngan-hang', openingBalance: 18000000, openingDate: '2026-10-01', order: 0 });
store.saveAccount({ id: 'tien-mat', name: 'Tiền mặt', kind: 'tien-mat', openingBalance: 2000000, openingDate: '2026-10-01', order: 1 });
store.saveAccount({ id: 'vi-dien-tu', name: 'MoMo', kind: 'vi-dien-tu', icon: '📱', openingBalance: 500000, openingDate: '2026-10-01', order: 2 });
store.saveAccount({ id: 'the-tin-dung', name: 'Thẻ VPBank', kind: 'the-tin-dung', openingBalance: -1500000, openingDate: '2026-10-01', creditLimit: 20000000, statementDay: 20, dueDay: 5, order: 3 });
store.saveAccount({ id: 'tiet-kiem', name: 'Sổ tiết kiệm', kind: 'tiet-kiem', openingBalance: 40000000, openingDate: '2026-10-01', emergency: true, order: 4 });
store.saveSettings({ defaultAccountId: 'ngan-hang' });
const na = store.saveMember({ id: 'c1', name: 'Bé Na', relation: 'con', birthYear: 2019, icon: '👧', color: 'b3', aliases: ['na', 'bé na'] });
const bin = store.saveMember({ id: 'c2', name: 'Bin', relation: 'con', birthYear: 2012, icon: '👦', color: 'b4', aliases: ['bin', 'cu bin'] });
store.saveMember({ id: 'm1', name: 'Mẹ', relation: 'bo-me', birthYear: 1958, icon: '👵', color: 'b5', aliases: ['mẹ', 'bà ngoại'] });
store.saveProfile({
  city: 'Hà Nội', area: 'ha-noi', housing: { status: 'so-huu', monthlyCost: 0, recurringId: null },
  incomes: [{ id: 'inc1', name: 'Lương', kind: 'luong', amount: 28000000, day: 5, variable: false, accountId: 'ngan-hang', recurringId: null },
    { id: 'inc2', name: 'Dạy thêm', kind: 'thu-them', amount: 4000000, day: 20, variable: true, accountId: 'vi-dien-tu', recurringId: null }],
  habits: { eatOutPerWeek: '3-5', onlineShopping: 'thang', coffeePerWeek: '4-7', transport: 'xe-may', eventsPerMonth: '1-2' },
  riskProfile: 'can-bang',
});
const debt = store.saveDebt({ id: 'd1', name: 'Trả góp xe máy', direction: 'no', kind: 'tra-gop', principal: 36000000, balance: 24000000, balanceDate: '2026-10-01', ratePct: 10, termMonths: 24, monthlyPayment: 1700000, dueDay: 25, counterpart: 'HD Saison' });
const R = [
  { id: 'r1', name: 'Học phí bé Na', type: 'chi', kind: 'bill', amount: 4500000, categoryId: 'con-cai', forWho: 'c1', necessity: 'thiet-yeu', freq: 'month', day: 10 },
  { id: 'r2', name: 'Tiền điện', type: 'chi', kind: 'bill', amount: 1100000, amountVaries: true, categoryId: 'hoa-don', forWho: 'ca-nha', necessity: 'thiet-yeu', freq: 'month', day: 15 },
  { id: 'r3', name: 'Internet', type: 'chi', kind: 'bill', amount: 220000, categoryId: 'hoa-don', forWho: 'ca-nha', necessity: 'thiet-yeu', freq: 'month', day: 12 },
  { id: 'r4', name: 'Netflix', type: 'chi', kind: 'subscription', amount: 260000, categoryId: 'giai-tri', forWho: 'ca-nha', necessity: 'mong-muon', freq: 'month', day: 3, accountId: 'the-tin-dung', usage: 'it-dung' },
  { id: 'r5', name: 'Trả góp xe máy', type: 'chi', kind: 'debt', amount: 1700000, categoryId: 'tra-no', forWho: 'me', necessity: 'thiet-yeu', freq: 'month', day: 25, debtId: 'd1' },
  { id: 'r6', name: 'Bảo hiểm nhân thọ', type: 'chi', kind: 'insurance', amount: 12000000, categoryId: 'bao-hiem', forWho: 'me', necessity: 'thiet-yeu', freq: 'year', day: 20, month: 3 },
];
R.forEach((r) => store.saveRecurring({ accountId: 'ngan-hang', startDate: '2026-01-01', autoLog: 'ask', ...r }));
store.saveDebt({ ...debt, recurringId: 'r5' });
store.saveAsset({ id: 's1', name: 'Vàng SJC 2 chỉ', kind: 'vang', value: 30000000, valueDate: '2026-12-01', liquid: true, emergency: true, note: '' });
store.saveAsset({ id: 's2', name: 'Chứng chỉ quỹ', kind: 'chung-chi-quy', value: 25000000, valueDate: '2026-12-01', liquid: true, emergency: false, note: '' });
store.saveGoal({ id: 'g1', type: 'quy-du-phong', title: 'Quỹ dự phòng 6 tháng', icon: '🛟', targetAmount: 120000000, targetDate: '2027-12-31', monthlyNeed: 3000000, startAmount: 0, linkedAccountIds: ['tiet-kiem'], linkedAssetIds: ['s1'], createdAt: ISO });
store.saveGoal({ id: 'g2', type: 'du-hoc', title: 'Quỹ du học cho Bin', icon: '🎓', targetAmount: 600000000, targetDate: '2030-09-01', monthlyNeed: 7100000, startAmount: 150000000, createdAt: ISO });
store.saveGoal({ id: 'g3', type: 'tu-tao', title: 'Du lịch Đà Nẵng hè 2027', icon: '🏖️', targetAmount: 20000000, targetDate: '2027-06-01', monthlyNeed: 3000000, startAmount: 2000000, createdAt: ISO });

// Giao dịch
const ACC = ['ngan-hang', 'ngan-hang', 'tien-mat', 'vi-dien-tu', 'the-tin-dung'];
const S = [
  { c: 'an-uong', n: 'Cà phê', p: 'Highlands', a: [45000, 55000, 65000], nec: 'mong-muon', w: 'me', k: 14 },
  { c: 'an-uong', n: 'Ăn trưa', a: [40000, 50000, 60000], nec: 'thiet-yeu', w: 'me', k: 14 },
  { c: 'an-uong', n: 'Trà sữa', p: 'Phúc Long', a: [45000, 59000], nec: 'mong-muon', w: 'c2', k: 5 },
  { c: 'di-cho', n: 'Đi chợ', p: 'Winmart', a: [250000, 320000, 480000], nec: 'thiet-yeu', w: 'ca-nha', k: 18 },
  { c: 'di-lai', n: 'Đổ xăng', a: [70000, 80000], nec: 'thiet-yeu', w: 'me', k: 9 },
  { c: 'di-lai', n: 'Grab đi làm', p: 'Grab', a: [52000, 68000], nec: 'nen-co', w: 'me', k: 5 },
  { c: 'mua-sam', n: 'Mua váy', p: 'Aeon', a: [350000, 450000], nec: 'mong-muon', w: 'c1', k: 3 },
  { c: 'mua-sam', n: 'Mua son', p: 'Shopee', a: [250000, 350000], nec: 'boc-dong', w: 'me', k: 4, late: true },
  { c: 'con-cai', n: 'Mua sữa', a: [420000, 380000], nec: 'thiet-yeu', w: 'c1', k: 5 },
  { c: 'con-cai', n: 'Học thêm toán', a: [1200000], nec: 'nen-co', w: 'c2', k: 3 },
  { c: 'suc-khoe', n: 'Mua thuốc', p: 'Long Châu', a: [120000, 180000], nec: 'thiet-yeu', w: 'm1', k: 3 },
  { c: 'hieu-hi', n: 'Biếu mẹ', a: [2000000], nec: 'nen-co', w: 'm1', k: 3 },
  { c: 'hieu-hi', n: 'Mừng cưới', a: [500000], nec: 'nen-co', w: 'khac', k: 2 },
  { c: 'giai-tri', n: 'Xem phim', p: 'CGV', a: [180000, 240000], nec: 'mong-muon', w: 'ca-nha', k: 3 },
  { c: 'hoc-tap', n: 'Mua sách', p: 'Tiki', a: [150000, 220000], nec: 'nen-co', w: 'me', k: 2 },
];
const months = [10, 11, 12];
const txs = [];
for (const s of S) {
  for (let i = 0; i < s.k; i++) {
    const m = months[i % 3]; const maxD = m === 12 ? 25 : 28;
    const d = 1 + Math.floor(rnd() * maxD);
    const hh = s.late ? 22 + Math.floor(rnd() * 2) : 7 + Math.floor(rnd() * 13);
    txs.push({ type: 'chi', amount: pick(s.a), categoryId: s.c, note: s.n, place: s.p || null, forWho: s.w, necessity: s.nec,
      planned: s.nec === 'boc-dong' ? false : null, mood: s.nec === 'boc-dong' ? pick(['met', 'buon', 'khuyen-mai']) : null,
      date: `2026-${m}-${String(d).padStart(2, '0')}`, time: `${String(hh % 24).padStart(2, '0')}:${String(Math.floor(rnd() * 60)).padStart(2, '0')}`,
      accountId: s.p === 'Shopee' ? 'the-tin-dung' : pick(ACC), input: pick(['voice', 'voice', 'text']), raw: s.n, auto: [] });
  }
}
// chia tiền, gửi tiết kiệm cho mục tiêu, thu nhập
txs.push({ type: 'chi', amount: 600000, categoryId: 'an-uong', note: 'Ăn lẩu chia đôi với Lan', forWho: 'me', necessity: 'mong-muon', date: '2026-11-22', time: '19:30', accountId: 'ngan-hang',
  split: { total: 600000, mine: 300000, people: [{ name: 'Lan', amount: 300000, settled: false }] }, input: 'voice', raw: 'ăn lẩu chia đôi với Lan 600k', auto: [] });
txs.push({ type: 'chi', amount: 150000, categoryId: 'di-lai', note: 'Trả hộ chị Hà tiền taxi', forWho: 'khac', date: '2026-12-02', time: '18:00', accountId: 'tien-mat',
  split: { total: 150000, mine: 0, people: [{ name: 'chị Hà', amount: 150000, settled: false }] }, input: 'voice', raw: 'trả hộ chị Hà tiền taxi 150k', auto: [] });
for (const m of months) {
  txs.push({ type: 'thu', amount: 28000000, categoryId: 'luong', note: 'Nhận lương', date: `2026-${m}-05`, time: '09:00', accountId: 'ngan-hang', input: 'voice', raw: 'nhận lương', auto: [] });
  txs.push({ type: 'thu', amount: 3500000 + m * 50000, categoryId: 'thu-them', note: 'Tiền dạy thêm', date: `2026-${m}-20`, time: '20:00', accountId: 'vi-dien-tu', input: 'text', raw: '', auto: [] });
  txs.push({ type: 'chi', amount: 3000000, categoryId: 'tiet-kiem', note: 'Gửi quỹ dự phòng', goalId: 'g1', date: `2026-${m}-06`, time: '08:00', accountId: 'ngan-hang', input: 'text', raw: '', auto: [] });
  txs.push({ type: 'chi', amount: 5000000, categoryId: 'tiet-kiem', note: 'Gửi tiết kiệm quỹ du học', goalId: 'g2', date: `2026-${m}-06`, time: '08:05', accountId: 'ngan-hang', input: 'text', raw: '', auto: [] });
}
txs.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
let k = 0;
for (const t of txs) store.addTransaction({ ...t, createdAt: undefined }, { learn: true });
// Khoản định kỳ đã trả (tháng 10–12; tháng 12 chừa học phí, internet chưa trả để có "sắp đến hạn")
for (const m of months) {
  for (const r of R) {
    if (r.freq !== 'month') continue;
    if (m === 12 && ['r1', 'r3'].includes(r.id)) continue;
    const due = `2026-${m}-${String(r.day).padStart(2, '0')}`;
    store.logRecurring(r.id, { due, date: due, amount: r.amountVaries ? r.amount + Math.round(rnd() * 300) * 1000 : undefined });
  }
}
store.transfer({ fromId: 'ngan-hang', toId: 'tien-mat', amount: 2000000, date: '2026-11-01', note: 'Rút tiền mặt' });
store.saveBudget({ id: 'b1', scope: 'category', refId: 'an-uong', amount: 3500000, period: 'month' });
store.saveBudget({ id: 'b2', scope: 'member', refId: 'c1', amount: 6000000, period: 'month' });
store.saveBudget({ id: 'b3', scope: 'necessity', refId: 'boc-dong', amount: 500000, period: 'month' });
store.snapshotMonth('2026-10'); store.snapshotMonth('2026-11');

const st = JSON.parse(store.exportJSON());
delete st.app; delete st.exportedAt;
// làm tất định: id/createdAt
const idMap = new Map();
st.transactions.forEach((t) => { if (t.type === 'chuyen' || t.type === 'dieu-chinh') t.time = '10:00'; });
st.transactions.forEach((t, i) => { const nid = 'tx' + String(i + 1).padStart(3, '0'); idMap.set(t.id, nid); t.id = nid; t.createdAt = `${t.date}T${t.time || '12:00'}:00.000Z`; delete t.updatedAt; });
st.transactions.forEach((t) => { if (t.settlesTxId) t.settlesTxId = idMap.get(t.settlesTxId); });
Object.values(st.snapshots).forEach((s) => { s.at = ISO; });
Object.values(st.rules).forEach((r) => { r.updatedAt = ISO; });
st.profile.incomes.forEach((x) => { x.id = x.id || 'inc'; });
st.meta = { nudges: {}, lastOpenAt: ISO };
st.rev = 1;
writeFileSync(new URL('./state-v2.json', import.meta.url), JSON.stringify(st, null, 1));
console.log(`state-v2.json: ${st.transactions.length} giao dịch, ${st.members.length} thành viên, ${st.accounts.length} ví, ${st.recurrings.length} định kỳ, ${st.debts.length} nợ, ${st.assets.length} tài sản, ${st.goals.length} mục tiêu`);
