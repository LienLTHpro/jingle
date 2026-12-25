// Test store v2. Chạy: node tests/store.test.mjs
// Giả lập localStorage bằng Map trước khi import store (store đọc dữ liệu ngay lúc nạp module).
import assert from 'node:assert/strict';

class MemStorage {
  constructor() { this.m = new Map(); }
  get length() { return this.m.size; }
  key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); }
  clear() { this.m.clear(); }
}
globalThis.localStorage = new MemStorage();

let pass = 0, fail = 0;
function check(name, fn) {
  try { fn(); pass++; } catch (e) { fail++; console.log(`✗ ${name}\n   ${String(e.stack || e.message).split('\n').slice(0, 4).join('\n   ')}`); }
}

// ---------- Dữ liệu v1 mẫu (giống bản 1 lưu) ----------
const V1 = {
  version: 1,
  settings: {
    name: 'Li', monthlyIncome: 25000000, activeFormulaId: 'preset-50-30-20', onboarded: true,
    sources: [{ id: 'tien-mat', name: 'Tiền mặt', icon: '💵' }, { id: 'ngan-hang', name: 'Tài khoản ngân hàng', icon: '🏦' }],
    defaultSourceId: 'ngan-hang', defaultBookId: 'personal',
    goal: { type: 'du-hoc', title: 'Du học', icon: '🎓', targetAmount: 600000000, monthlySaving: 7100000, targetDate: '2030-09', inputs: { a: 1 } },
    lock: { type: 'none' }, reports: { daily: false, weekly: true, monthly: true, reviews: [3, 6, 9, 12] },
  },
  transactions: [],
};
const cats = ['an-uong', 'di-cho', 'hoa-don', 'mua-sam', 'con-cai', 'tra-no'];
for (let i = 0; i < 60; i++) {
  const m = 10 + (i % 3); const d = 1 + (i % 27);
  V1.transactions.push({ id: 't' + i, type: 'chi', amount: 10000 * (i + 1), categoryId: cats[i % cats.length], note: 'Khoản ' + i, purpose: null,
    date: `2026-${m}-${String(d).padStart(2, '0')}`, time: '10:00', sourceId: i % 2 ? 'tien-mat' : 'ngan-hang', bookId: 'personal', input: 'voice', raw: '', createdAt: '2026-10-01T00:00:00Z' });
}
V1.transactions.push({ id: 'l1', type: 'thu', amount: 25000000, categoryId: 'luong', note: 'Lương', date: '2026-12-05', time: '09:00', sourceId: 'ngan-hang', bookId: 'personal', input: 'voice', raw: '', createdAt: '2026-12-05T00:00:00Z' });

// Tổng chi theo tháng của v1 (tính tay)
const v1Month = (ym) => V1.transactions.filter((t) => t.date.startsWith(ym)).reduce((o, t) => { if (t.type === 'thu') o.income += t.amount; else o.expense += t.amount; return o; }, { income: 0, expense: 0 });

localStorage.setItem('kheochi:v1', JSON.stringify(V1));
const { store } = await import('../js/store.js');

/* ---------- Di chuyển v1 → v2 ---------- */
check('migrate: tạo jingle:v2 và giữ kheochi:v1', () => {
  assert.ok(localStorage.getItem('jingle:v2'));
  assert.ok(localStorage.getItem('kheochi:v1'));
  assert.equal(JSON.parse(localStorage.getItem('jingle:v2')).version, 2);
});
check('migrate: không mất giao dịch, tổng chi mỗi tháng không đổi', () => {
  assert.equal(store.transactions().length, V1.transactions.length);
  for (const ym of ['2026-10', '2026-11', '2026-12']) {
    const s = store.monthSummary(ym), e = v1Month(ym);
    assert.equal(s.expense, e.expense, ym); assert.equal(s.income, e.income, ym);
  }
});
check('migrate: ví, accountId = sourceId, thành viên me, mục tiêu, thu nhập', () => {
  assert.deepEqual(store.accounts().map((a) => a.id), ['tien-mat', 'ngan-hang']);
  assert.equal(store.account('tien-mat').openingBalance, 0);
  assert.equal(store.account('tien-mat').openingDate, '2026-10-01');
  const t = store.transaction('t1');
  assert.equal(t.accountId, 'tien-mat'); assert.equal(t.sourceId, 'tien-mat');
  assert.equal(store.self().name, 'Li'); assert.ok(store.self().isSelf);
  assert.equal(store.goals().length, 1); assert.equal(store.goals()[0].priority, 1); assert.equal(store.goals()[0].targetAmount, 600000000);
  assert.equal(store.settings().goal.type, 'du-hoc');
  assert.equal(store.profile().incomes[0].amount, 25000000); assert.equal(store.monthlyIncome(), 25000000);
  assert.equal(store.settings().defaultAccountId, 'ngan-hang');
  assert.equal(JSON.parse(localStorage.getItem('jingle:v2')).meta.migratedFrom, 1);
});
check('migrate: inferDefaults cho giao dịch cũ (fixed, necessity, auto)', () => {
  const hd = store.transaction('t2'); // hoa-don
  assert.equal(hd.fixed, true); assert.equal(hd.necessity, 'thiet-yeu'); assert.ok(hd.auto.includes('fixed')); assert.ok(hd.auto.includes('necessity'));
  assert.deepEqual(hd.tags, []); assert.equal(hd.split, null);
  const ms = store.transaction('t3'); assert.equal(ms.necessity, 'mong-muon'); assert.equal(ms.fixed, false);
});
check('importJSON nhận file v1 (chạy migrate) và v2', () => {
  const v2 = store.exportJSON();
  store.importJSON(JSON.stringify(V1));
  assert.equal(store.transactions().length, V1.transactions.length);
  assert.equal(store.accounts().length, 2);
  store.importJSON(v2);
  assert.equal(store.transactions().length, V1.transactions.length);
});

/* ---------- Tương thích bản 1 ---------- */
check('saveSettings({sources}) bản 1 → accounts, defaultSourceId ↔ defaultAccountId', () => {
  const src = [...store.settings().sources, { id: 'momo', name: 'MoMo', icon: '📱' }];
  store.saveSettings({ sources: src, defaultSourceId: 'momo' });
  assert.ok(store.account('momo')); assert.equal(store.settings().defaultAccountId, 'momo');
  store.saveSettings({ sources: src.filter((x) => x.id !== 'momo'), defaultSourceId: 'ngan-hang' });
  assert.equal(store.accounts().some((a) => a.id === 'momo'), false);
  assert.equal(store.account('momo').archived, true);
  assert.equal(store.settings().sources.length, 2);
});
check('saveSettings({monthlyIncome}) bản 1 → incomes[0]', () => {
  store.saveSettings({ monthlyIncome: 30000000 });
  assert.equal(store.monthlyIncome(), 30000000); assert.equal(store.settings().monthlyIncome, 30000000);
});
check('transactions() mặc định không trả chuyen / dieu-chinh', () => {
  const n = store.transactions().length;
  store.transfer({ fromId: 'ngan-hang', toId: 'tien-mat', amount: 1000000 });
  store.adjustBalance('tien-mat', 0);
  assert.equal(store.transactions().length, n);
  assert.equal(store.transactions({ includeTransfers: true }).length, n + 2);
  assert.equal(store.transactions({ type: 'chuyen' }).length, 1);
});

/* ---------- Ví & số dư (AC13) ---------- */
check('AC13: ví mới 5tr, chi 200k → 4,8tr; chuyển 1tr không đổi tổng tiêu được', () => {
  const a = store.saveAccount({ name: 'Vietcombank', kind: 'ngan-hang', openingBalance: 5000000 });
  store.addTransaction({ type: 'chi', amount: 200000, categoryId: 'an-uong', note: 'Ăn trưa', accountId: a.id });
  assert.equal(store.balance(a.id), 4800000);
  const before = store.spendableTotal();
  store.transfer({ fromId: a.id, toId: 'tien-mat', amount: 1000000 });
  assert.equal(store.spendableTotal(), before);
  assert.equal(store.balance(a.id), 3800000);
  const adj = store.adjustBalance(a.id, 4000000);
  assert.equal(adj.amount, 200000); assert.equal(store.balance(a.id), 4000000);
  assert.equal(store.adjustBalance(a.id, 4000000), null);
});

/* ---------- Thành viên, suy forWho ---------- */
let NA, BIN;
check('thành viên: saveMember, alias, tuổi, không lưu trữ được "me"', () => {
  NA = store.saveMember({ name: 'Bé Na', relation: 'con', birthYear: 2019, aliases: ['Na', 'bé na'] });
  assert.deepEqual(NA.aliases, ['na', 'bé na']);
  assert.equal(store.memberAge(NA.id, new Date(2026, 0, 1)), 7);
  store.archiveMember('me'); assert.equal(store.self().archived, false);
});
check('inferDefaults: con-cai → con duy nhất; di-cho → ca-nha; hieu-hi → khac', () => {
  const t = store.addTransaction({ type: 'chi', amount: 300000, categoryId: 'con-cai', note: 'Mua bỉm' });
  assert.equal(t.forWho, NA.id); assert.ok(t.auto.includes('forWho')); assert.equal(t.necessity, 'thiet-yeu');
  BIN = store.saveMember({ name: 'Bin', relation: 'con' });
  const t2 = store.addTransaction({ type: 'chi', amount: 300000, categoryId: 'con-cai', note: 'Quỹ lớp' });
  assert.equal(t2.forWho, null);
  assert.equal(store.addTransaction({ type: 'chi', amount: 1, categoryId: 'di-cho', note: 'Đi chợ' }).forWho, 'ca-nha');
  assert.equal(store.addTransaction({ type: 'chi', amount: 1, categoryId: 'hieu-hi', note: 'Mừng cưới' }).forWho, 'khac');
  assert.equal(store.addTransaction({ type: 'chi', amount: 1, categoryId: 'an-uong', note: 'Trà sữa' }).necessity, 'mong-muon');
});
check('inferDefaults: boc-dong không bao giờ tự suy', () => {
  const t = store.addTransaction({ type: 'chi', amount: 1, categoryId: 'mua-sam', note: 'Mua son lỡ tay' });
  assert.notEqual(t.necessity, 'boc-dong');
});

/* ---------- Học từ lần trước (AC3) ---------- */
check('noteKey', () => {
  assert.equal(store.noteKey('Mua trà sữa cho bé Na 45k'), 'tra sua');
  assert.equal(store.noteKey('Cà phê Highlands'), 'ca phe');
  assert.equal(store.noteKey('Đi chợ'), 'cho');
  assert.equal(store.noteKey('Trả tiền điện tháng 12'), 'dien thang');
});
check('AC3: 2 lần chọn Mong muốn + Mình → lần 3 tự điền (history, auto)', () => {
  const base = { type: 'chi', amount: 55000, categoryId: 'an-uong', note: 'Cà phê Highlands', place: 'Highlands' };
  // lần 1: người dùng chọn (không nằm trong auto)
  store.addTransaction({ ...base, necessity: 'mong-muon', forWho: 'me', auto: [] });
  let s = store.suggestFor({ ...base });
  assert.equal(s.patch.forWho, 'me'); assert.equal(s.source.forWho, 'history'); assert.equal(s.confidence.forWho, 0.5);
  // lần 2: thẻ điền "như lần trước", người dùng lưu luôn
  store.addTransaction({ ...base, necessity: s.patch.necessity, forWho: s.patch.forWho, auto: ['necessity', 'forWho'] });
  s = store.suggestFor({ ...base });
  assert.equal(s.patch.necessity, 'mong-muon'); assert.equal(s.source.necessity, 'history');
  assert.ok(s.confidence.necessity >= 0.7); assert.ok(s.confidence.forWho >= 0.7);
  // không truyền gì → addTransaction tự điền và đánh dấu auto
  const t3 = store.addTransaction({ type: 'chi', amount: 55000, categoryId: 'an-uong', note: 'Cà phê Highlands', place: 'Highlands' });
  assert.equal(t3.forWho, 'me'); assert.ok(t3.auto.includes('forWho')); assert.ok(t3.auto.includes('necessity'));
});
check('suggestFor: học hạng mục theo nơi chi', () => {
  store.addTransaction({ type: 'chi', amount: 99000, categoryId: 'giai-tri', note: 'Vé phim', place: 'CGV' });
  store.addTransaction({ type: 'chi', amount: 99000, categoryId: 'giai-tri', note: 'Bắp nước', place: 'CGV' });
  const s = store.suggestFor({ type: 'chi', note: 'Gì đó', place: 'CGV' });
  assert.equal(s.patch.categoryId, 'giai-tri');
  assert.equal(store.places({ q: 'cg' })[0].name, 'CGV');
});
check('updateTransaction: trường trong patch bị xóa khỏi auto; sửa → +2', () => {
  const t = store.addTransaction({ type: 'chi', amount: 40000, categoryId: 'an-uong', note: 'Bánh mì pate' });
  assert.ok(t.auto.includes('necessity'));
  store.updateTransaction(t.id, { necessity: 'thiet-yeu' });
  assert.equal(t.auto.includes('necessity'), false);
  const s = store.suggestFor({ type: 'chi', categoryId: 'an-uong', note: 'Bánh mì pate' });
  assert.equal(s.patch.necessity, 'thiet-yeu'); assert.equal(s.source.necessity, 'history');
});
check('skipQuestion / questionSkipped 30 ngày', () => {
  const d = { note: 'Mua áo khoác' };
  assert.equal(store.questionSkipped(d, 'forWho'), false);
  store.skipQuestion(d, 'forWho');
  assert.equal(store.questionSkipped(d, 'forWho'), true);
  assert.equal(store.questionSkipped(d, 'forWho', new Date(Date.now() + 31 * 86400000)), false);
});

/* ---------- Định kỳ ---------- */
check('AC5: repeat {month, day 10} → tạo Recurring, gắn recurringId', () => {
  const n = store.recurrings().length;
  const t = store.addTransaction({ type: 'chi', amount: 220000, categoryId: 'hoa-don', note: 'Tiền internet', repeat: { freq: 'month', day: 10 }, date: '2026-12-08' });
  assert.equal(store.recurrings().length, n + 1);
  const r = store.recurring(t.recurringId);
  assert.equal(r.name, 'Tiền internet'); assert.equal(r.amount, 220000); assert.equal(r.day, 10); assert.equal(r.freq, 'month');
  assert.equal(r.lastLoggedDue, '2026-12-10'); assert.equal(t.fixed, true); assert.equal(t.repeat, undefined);
  assert.equal(store.nextDue(r, '2026-12-08'), '2027-01-10');
});
check('dueDates: ngày 31 → cuối tháng; quý; năm; tuần', () => {
  const r = { freq: 'month', day: 31, startDate: '2026-01-01', interval: 1 };
  assert.deepEqual(store.dueDates(r, '2027-02-01', '2027-04-30'), ['2027-02-28', '2027-03-31', '2027-04-30']);
  assert.deepEqual(store.dueDates({ freq: 'quarter', day: 5, month: 1, startDate: '2026-01-01' }, '2026-01-01', '2026-12-31'), ['2026-01-05', '2026-04-05', '2026-07-05', '2026-10-05']);
  assert.deepEqual(store.dueDates({ freq: 'year', day: 29, month: 2, startDate: '2024-01-01' }, '2027-01-01', '2028-12-31'), ['2027-02-28', '2028-02-29']);
  assert.deepEqual(store.dueDates({ freq: 'week', day: 1, startDate: '2026-12-01' }, '2026-12-01', '2026-12-20'), ['2026-12-07', '2026-12-14']);
});
check('AC8: upcoming có hạn ngày mai; logRecurring → biến mất; skip', () => {
  const now = new Date(); const tom = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const r = store.saveRecurring({ name: 'Học phí bé Na', amount: 4500000, categoryId: 'con-cai', forWho: NA.id, freq: 'month', day: tom.getDate(), startDate: store.todayStr(new Date(now.getFullYear(), now.getMonth() - 2, 1)) });
  const up = store.upcoming({ days: 2 }).filter((u) => u.recurring.id === r.id);
  assert.ok(up.length >= 1);
  const last = up[up.length - 1];
  assert.equal(last.daysLeft, 1); assert.equal(last.status, 'sap-den');
  up.forEach((u) => { const tx = store.logRecurring(r.id, { due: u.due }); assert.equal(tx.recurringId, r.id); assert.equal(tx.input, 'recurring'); assert.equal(tx.forWho, NA.id); });
  assert.equal(store.upcoming({ days: 2 }).filter((u) => u.recurring.id === r.id).length, 0);
  const nd = store.nextDue(r); store.skipRecurring(r.id, nd);
  assert.notEqual(store.nextDue(r), nd);
});
check('matchRecurring: khớp khoản sẵn có ±7 ngày, ±10% → gắn & đánh dấu đã trả', () => {
  const r = store.saveRecurring({ name: 'Tiền điện', amount: 1000000, categoryId: 'hoa-don', freq: 'month', day: 15, startDate: '2026-01-01' });
  const t = store.addTransaction({ type: 'chi', amount: 1080000, categoryId: 'hoa-don', note: 'Điện tháng 11', date: '2026-11-13' });
  assert.equal(t.recurringId, r.id); assert.equal(store.recurring(r.id).lastLoggedDue, '2026-11-15');
  const t2 = store.addTransaction({ type: 'chi', amount: 2000000, categoryId: 'hoa-don', note: 'Sửa điện', date: '2026-11-13' });
  assert.equal(t2.recurringId, null);
});
check('AC11: runAutoLog không tạo trùng khi gọi nhiều lần', () => {
  const now = new Date();
  const r = store.saveRecurring({ name: 'Netflix', amount: 260000, categoryId: 'giai-tri', kind: 'subscription', freq: 'month', day: 1, autoLog: 'auto', startDate: store.todayStr(new Date(now.getFullYear(), now.getMonth() - 1, 1)) });
  const a = store.runAutoLog(now); const b = store.runAutoLog(now);
  assert.ok(a.length >= 1); assert.equal(b.length, 0);
  assert.equal(store.transactions({ recurringId: r.id }).length, a.length);
});
check('AC14: icsFor có RRULE + VALARM', () => {
  const r = store.saveRecurring({ name: 'Học phí', amount: 4500000, categoryId: 'con-cai', freq: 'month', day: 10 });
  const ics = store.icsFor([r.id]);
  assert.ok(ics.includes('RRULE:FREQ=MONTHLY;BYMONTHDAY=10'));
  assert.ok(ics.includes('TRIGGER:-P2D'));
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
});

/* ---------- Nợ, chia tiền, tài sản ròng ---------- */
check('nợ: trả qua khoản định kỳ giảm dư nợ theo phần gốc; xóa giao dịch thì hoàn lại', () => {
  const d = store.saveDebt({ name: 'Vay mua xe', kind: 'tra-gop', principal: 100000000, balance: 60000000, ratePct: 12 });
  const r = store.saveRecurring({ name: 'Trả góp xe', amount: 4000000, categoryId: 'tra-no', kind: 'debt', debtId: d.id, freq: 'month', day: 25, startDate: '2026-01-01' });
  const tx = store.logRecurring(r.id, { due: '2026-12-25', date: '2026-12-25' });
  assert.equal(store.debt(d.id).balance, 60000000 - (4000000 - 600000));
  store.updateTransaction(tx.id, { necessity: 'thiet-yeu' });
  assert.equal(store.debt(d.id).balance, 60000000 - (4000000 - 600000));
  store.deleteTransaction(tx.id);
  assert.equal(store.debt(d.id).balance, 60000000);
});
check('split: effectiveAmount, receivables, settleSplit, AC29 monthSummary chỉ tính mine', () => {
  const before = store.monthSummary('2026-09').byCategory['an-uong'] || 0;
  const t = store.addTransaction({ type: 'chi', amount: 600000, categoryId: 'an-uong', note: 'Ăn lẩu', date: '2026-09-10', split: { total: 600000, mine: 300000, people: [{ name: 'Lan', amount: 300000, settled: false }] } });
  assert.equal(store.effectiveAmount(t), 300000);
  assert.equal(store.monthSummary('2026-09').byCategory['an-uong'] - before, 300000);
  assert.ok(store.receivables().some((r) => r.txId === t.id && r.amount === 300000));
  const back = store.settleSplit(t.id, 0, {});
  assert.equal(back.type, 'thu'); assert.equal(back.settlesTxId, t.id);
  assert.equal(store.receivables().some((r) => r.txId === t.id), false);
});
check('netWorth & snapshotMonth', () => {
  store.saveAsset({ name: 'Vàng', kind: 'vang', value: 50000000, emergency: true, liquid: true });
  const nw = store.netWorth();
  assert.equal(typeof nw.net, 'number'); assert.ok(nw.emergency >= 50000000);
  const snap = store.snapshotMonth('2026-11'); assert.equal(snap.netWorth, nw.net);
});

/* ---------- Mục tiêu ---------- */
check('goals: thêm, ưu tiên liền nhau, reorder, settings.goal = ưu tiên 1, goalSaved', () => {
  const g1 = store.goals()[0];
  const g2 = store.saveGoal({ title: 'Quỹ dự phòng', type: 'quy-du-phong', targetAmount: 60000000, startAmount: 5000000 });
  assert.deepEqual(store.goals().map((g) => g.priority), [1, 2]);
  store.reorderGoals([g2.id, g1.id]);
  assert.equal(store.goals()[0].id, g2.id); assert.equal(store.settings().goal.title, 'Quỹ dự phòng');
  store.addTransaction({ type: 'chi', amount: 2000000, categoryId: 'tiet-kiem', note: 'Gửi quỹ', goalId: g2.id });
  assert.equal(store.goalSaved(g2.id), 7000000);
  store.reorderGoals([g1.id, g2.id]);
});

/* ---------- Hồ sơ ---------- */
check('profileCompletion: trọng số 100, tăng ngay khi thêm', () => {
  const c0 = store.profileCompletion();
  assert.equal(c0.items.reduce((s, i) => s + i.weight, 0), 100);
  const p0 = c0.pct;
  store.saveProfile({ riskProfile: 'can-bang' });
  assert.equal(store.profileCompletion().pct, p0 + 2);
  store.snooze('incomes'); assert.ok(store.isSnoozed('incomes'));
});
check('saveProfile incomes → settings.monthlyIncome', () => {
  store.saveProfile({ incomes: [{ id: 'i1', name: 'Lương', kind: 'luong', amount: 20000000, day: 5 }, { id: 'i2', name: 'Dạy thêm', kind: 'thu-them', amount: 4000000, day: null }] });
  assert.equal(store.monthlyIncome(), 24000000); assert.equal(store.settings().monthlyIncome, 24000000);
});

/* ---------- Ngân sách ---------- */
check('budgets: budgetStatus và checkLimit.limits', () => {
  store.saveBudget({ scope: 'category', refId: 'mua-sam', amount: 1000000 });
  store.saveBudget({ scope: 'member', refId: NA.id, amount: 2000000 });
  const ym = store.todayStr().slice(0, 7);
  const cl = store.checkLimit({ type: 'chi', amount: 1200000, categoryId: 'mua-sam', forWho: NA.id, date: ym + '-15' });
  assert.equal(cl.limits.length, 2);
  assert.ok(cl.limits.find((l) => l.scope === 'category').over);
  assert.ok('bucketId' in cl && 'remaining' in cl);
  assert.equal(store.budgetStatus(ym).length, 2);
});
check('updateTransactions: tags add/remove, 1 lần persist', () => {
  const ids = store.transactions({ from: '2026-10-01', to: '2026-10-31' }).slice(0, 5).map((t) => t.id);
  const r0 = store.rev();
  assert.equal(store.updateTransactions(ids, { tags: { add: ['tet'] } }), 5);
  assert.equal(store.rev(), r0 + 1);
  assert.ok(store.transaction(ids[0]).tags.includes('tet'));
  assert.equal(store.tags()[0].name, 'tet');
  store.updateTransactions(ids, { tags: { remove: ['tet'] } });
  assert.equal(store.transaction(ids[0]).tags.includes('tet'), false);
});
check('addTransactions: bỏ qua importRef trùng (AC21)', () => {
  const list = [{ type: 'chi', amount: 50000, note: 'GRAB', importRef: 'x1', date: '2026-12-01' }, { type: 'chi', amount: 70000, note: 'SHOPEE', importRef: 'x2', date: '2026-12-01' }];
  assert.equal(store.addTransactions(list).length, 2);
  assert.equal(store.addTransactions(list).length, 0);
});
check('thẻ đang bật tự gắn tag', () => {
  store.saveSettings({ activeTag: 'da-nang' });
  const t = store.addTransaction({ type: 'chi', amount: 1, categoryId: 'an-uong', note: 'Mì Quảng' });
  assert.ok(t.tags.includes('da-nang'));
  store.saveSettings({ activeTag: null });
});
check('filter q không dấu, missing', () => {
  assert.ok(store.transactions({ q: 'mi quang' }).length >= 1);
  assert.ok(store.transactions({ missing: 'place' }).length > 0);
});
check('nudgeFor: tra-no chưa có Debt → gợi ý (khi có Debt thì thôi)', () => {
  const n = store.nudgeFor({ type: 'chi', categoryId: 'bao-hiem', amount: 3000000, accountId: 'ngan-hang' });
  assert.equal(n.key, 'insurance');
  store.markNudge('insurance');
  assert.notEqual(store.nudgeFor({ type: 'chi', categoryId: 'bao-hiem', amount: 3000000, accountId: 'ngan-hang' })?.key, 'insurance');
});
check('storageInfo, persist sống sót khi nạp lại', () => {
  const info = store.storageInfo(); assert.ok(info.bytes > 0);
  const n = store.transactions().length;
  const { _reload } = store; // không có trong object store
  assert.equal(_reload, undefined);
  assert.equal(JSON.parse(localStorage.getItem('jingle:v2')).transactions.filter((t) => !['chuyen', 'dieu-chinh'].includes(t.type)).length, n);
});
check('demo: tách khóa, thoát thì về dữ liệu thật', () => {
  const n = store.transactions().length;
  store.enterDemo({ version: 2, transactions: [], settings: { name: 'Demo' } });
  assert.equal(store.isDemo(), true); assert.equal(store.transactions().length, 0);
  store.exitDemo();
  assert.equal(store.isDemo(), false); assert.equal(store.transactions().length, n);
});

/* ---------- Fixture v2 ---------- */
const { readFileSync } = await import('node:fs');
check('fixture state-v2.json nạp được bằng importJSON', () => {
  store.importJSON(readFileSync(new URL('./fixtures/state-v2.json', import.meta.url), 'utf8'));
  assert.ok(store.transactions().length >= 110);
  assert.equal(store.members().length, 4); assert.ok(store.accounts().length >= 4);
  assert.equal(store.recurrings().length, 6); assert.equal(store.debts().length, 1); assert.equal(store.assets().length, 2); assert.equal(store.goals().length, 3);
  const s = store.monthSummary('2026-11');
  const byMember = Object.values(s.byMember).reduce((a, b) => a + b, 0);
  assert.equal(byMember, s.expense);
  assert.ok(store.receivables().length >= 1);
  assert.ok(store.upcoming({ days: 31, now: new Date(2026, 11, 26) }).length >= 1);
});

console.log(`\nstore: ${pass} đạt, ${fail} lỗi`);
if (fail) process.exit(1);
