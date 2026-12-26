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


/* ======================================================================
 * Đợt sửa 2.1 (docs/qa/ACCEPTANCE.md) — hợp đồng H1–H5, NT-04…10, 13, 24–26
 * ====================================================================== */
const P = await import('../js/data/presets.js');
const { ImportError, _reload } = await import('../js/store.js');
const bus = new EventTarget();
globalThis.dispatchEvent = bus.dispatchEvent.bind(bus);
globalThis.addEventListener = bus.addEventListener.bind(bus);
const MIN = (extra = {}) => JSON.stringify({ version: 2, settings: { activeFormulaId: 'preset-70-20-10', onboarded: true, name: 'Test' }, transactions: [], ...extra });

check('H1.1 helper: isSaving / isRealIncome / isConsume / TX_TYPES', () => {
  assert.deepEqual(P.TX_TYPES, ['chi', 'thu', 'de-danh', 'chuyen', 'dieu-chinh']);
  assert.equal(P.TX_TYPE_LABEL['de-danh'], 'Để dành');
  assert.ok(P.isSaving({ type: 'de-danh' })); assert.ok(P.isSaving({ type: 'chi', categoryId: 'tiet-kiem' }));
  assert.ok(!P.isSaving({ type: 'chi', categoryId: 'an-uong' })); assert.ok(!P.isSaving(null));
  assert.ok(P.isRealIncome({ type: 'thu' })); assert.ok(!P.isRealIncome({ type: 'thu', settlesTxId: 'x' }));
  assert.ok(P.isConsume({ type: 'chi', categoryId: 'an-uong' })); assert.ok(!P.isConsume({ type: 'chi', categoryId: 'tiet-kiem' })); assert.ok(!P.isConsume({ type: 'de-danh' }));
});
check('H2 helper: spreadMonthsOf + monthShare (48tr học phí kỳ → 8tr/tháng × 6)', () => {
  const tx = { amount: 48e6, date: '2026-09-10', spreadMonths: 6 };
  assert.equal(P.monthShare(tx, '2026-09'), 8e6); assert.equal(P.monthShare(tx, '2027-02'), 8e6);
  assert.equal(P.monthShare(tx, '2027-03'), 0); assert.equal(P.monthShare(tx, '2026-08'), 0);
  const recs = [{ id: 'r1', freq: 'year', interval: 1 }, { id: 'r2', freq: 'month', interval: 6 }, { id: 'r3', freq: 'quarter' }];
  assert.equal(P.spreadMonthsOf({ recurringId: 'r1' }, recs), 12); assert.equal(P.spreadMonthsOf({ recurringId: 'r2' }, recs), 6);
  assert.equal(P.spreadMonthsOf({ recurringId: 'r3' }, recs), 3); assert.equal(P.spreadMonthsOf({}, recs), 1);
  assert.equal(P.spreadMonthsOf({ spreadMonths: 30 }), 1);
  assert.deepEqual(P.SPREAD_HINT_CATS, ['bao-hiem', 'con-cai', 'hoc-tap', 'nha-cua', 'giai-tri']);
});
check('H5: 3 hạng mục mới có trong presets, mặc định và công thức mẫu', () => {
  for (const id of ['tho-cung', 'phung-duong', 'lam-dep']) {
    assert.ok(P.DEFAULT_CATEGORIES.find((c) => c.id === id && c.kind === 'chi'), id);
    assert.ok(P.CATEGORY_DEFAULTS[id], id);
    for (const f of P.PRESET_FORMULAS) assert.equal(f.buckets.filter((b) => b.categoryIds.includes(id)).length, 1, f.id + ' ' + id);
  }
  assert.ok(!P.DEFAULT_CATEGORIES.find((c) => c.id === 'mua-sam').keywords.includes('mỹ phẩm'));
});
check('H5: ensureShape thêm hạng mục thiếu + công thức tự tạo (1 lần, catsV21)', () => {
  const old = P.DEFAULT_CATEGORIES.filter((c) => !['tho-cung', 'phung-duong', 'lam-dep'].includes(c.id));
  store.importJSON(MIN({ categories: old, formulas: [{ id: 'f1', name: 'Của tôi', buckets: [{ id: 'a', name: 'A', mode: 'percent', value: 60, categoryIds: ['hoa-don', 'an-uong'] }, { id: 'b', name: 'B', mode: 'percent', value: 40, categoryIds: ['mua-sam'] }] }] }));
  assert.ok(store.category('tho-cung') && store.category('phung-duong') && store.category('lam-dep'));
  const f = store.formula('f1');
  assert.ok(f.buckets[0].categoryIds.includes('tho-cung') && f.buckets[0].categoryIds.includes('phung-duong'));
  assert.ok(f.buckets[1].categoryIds.includes('lam-dep'));
  assert.equal(store.meta().catsV21, true);
});

check('H1/NT-04: chi + tiet-kiem → de-danh; số dư; goalSaved; transactions()', () => {
  store.importJSON(MIN({ accounts: [{ id: 'tm', name: 'Tiền mặt', kind: 'tien-mat', openingBalance: 50e6, openingDate: '2020-01-01', spendable: true }, { id: 'stk', name: 'Sổ tiết kiệm', kind: 'tiet-kiem', openingBalance: 0, openingDate: '2020-01-01', spendable: false }], goals: [{ id: 'g1', title: 'Du học Mỹ', priority: 1, status: 'active', targetAmount: 1e9, startAmount: 0 }] }));
  const a = store.addTransaction({ type: 'chi', categoryId: 'tiet-kiem', amount: 5e6, accountId: 'tm', date: '2031-03-02', note: 'Gửi tiết kiệm' });
  assert.equal(a.type, 'de-danh');
  const b = store.addTransaction({ type: 'de-danh', amount: 10e6, accountId: 'tm', toAccountId: 'stk', goalId: 'g1', date: '2031-03-03', note: 'Chuyển vào quỹ du học' });
  assert.equal(b.categoryId, 'tiet-kiem'); assert.equal(b.forWho, null);
  assert.equal(store.balance('tm'), 35e6); assert.equal(store.balance('stk'), 10e6);
  assert.equal(store.goalSaved('g1'), 10e6);
  assert.equal(store.transactions({ from: '2031-03-01' }).length, 2);
  assert.equal(store.transactions({ from: '2031-03-01', type: 'chi' }).length, 0);
  assert.equal(store.transactions({ from: '2031-03-01', type: 'de-danh' }).length, 2);
});
check('H1/NT-04: dữ liệu cũ chi + tiet-kiem chuyển sang de-danh khi nạp (idempotent)', () => {
  store.importJSON(MIN({ transactions: [{ id: 'x1', type: 'chi', categoryId: 'tiet-kiem', amount: 1e6, date: '2026-12-01' }] }));
  assert.equal(store.transaction('x1').type, 'de-danh');
  _reload(); assert.equal(store.transaction('x1').type, 'de-danh');
});
check('NT-04: thu 45tr, chi 20tr, để dành 25tr → expense 20tr, saved 25tr, income 45tr', () => {
  store.importJSON(MIN());
  store.addTransaction({ type: 'thu', categoryId: 'luong', amount: 45e6, date: '2031-05-05', note: 'Lương' });
  store.addTransaction({ type: 'chi', categoryId: 'an-uong', amount: 20e6, date: '2031-05-06', note: 'Ăn' });
  store.addTransaction({ type: 'de-danh', amount: 25e6, date: '2031-05-07', note: 'Để dành' });
  const s = store.monthSummary('2031-05');
  assert.equal(s.expense, 20e6); assert.equal(s.consume, 20e6); assert.equal(s.saved, 25e6);
  assert.equal(s.income, 45e6); assert.equal(s.incomeReal, 45e6);
  assert.equal(s.byBucket.grow.spent, 25e6); // hũ Tiết kiệm & đầu tư nhận khoản để dành
  assert.equal(s.byBucket.live.spent, 20e6);
});
check('NT-07: nhận lại tiền chia không cộng vào thu nhập, vẫn cộng số dư', () => {
  store.importJSON(MIN());
  const t = store.addTransaction({ type: 'chi', categoryId: 'an-uong', amount: 300000, date: store.todayStr(), note: 'Ăn lẩu', split: { mine: 100000, people: [{ name: 'Lan', amount: 100000 }, { name: 'Hà', amount: 100000 }] } });
  const ym = store.todayStr().slice(0, 7);
  const inc0 = store.monthSummary(ym).income; const bal0 = store.balance(t.accountId);
  const r = store.settleSplit(t.id, 0);
  assert.ok(r.settlesTxId);
  assert.equal(store.monthSummary(ym).income, inc0);
  assert.equal(store.monthSummary(ym).settled, 100000);
  assert.equal(store.balance(t.accountId), bal0 + 100000);
  assert.equal(store.spendPlan(ym).incomeLogged, 0);
});
check('H2/NT-06: logRecurring học phí mỗi kỳ 6 tháng → spreadMonths 6; hũ không vượt vì học phí', () => {
  store.importJSON(MIN({ settings: { activeFormulaId: 'preset-50-30-20', onboarded: true }, profile: { incomes: [{ id: 'i', name: 'Lương', amount: 30e6 }] } }));
  const r = store.saveRecurring({ name: 'Học phí', amount: 48e6, categoryId: 'con-cai', freq: 'month', interval: 6, day: 10, startDate: '2031-09-10' });
  const tx = store.logRecurring(r.id, { due: '2031-09-10', date: '2031-09-10' });
  assert.equal(tx.spreadMonths, 6);
  const y = store.saveRecurring({ name: 'Bảo hiểm', amount: 24e6, categoryId: 'bao-hiem', freq: 'year', month: 9, day: 1, startDate: '2031-09-01' });
  assert.equal(store.logRecurring(y.id, { due: '2031-09-01', date: '2031-09-01' }).spreadMonths, 12);
  const s9 = store.monthSummary('2031-09');
  assert.equal(s9.byBucket.needs.spent, 8e6 + 2e6);
  assert.equal(s9.expense, 72e6); // tiền mặt thật không chia
  assert.equal(store.monthSummary('2032-02').byBucket.needs.spent, 8e6 + 2e6);
  assert.equal(store.monthSummary('2032-03').byBucket.needs.spent, 2e6);
  assert.ok(s9.byBucket.needs.spent < s9.byBucket.needs.limit);
});

check('H3/NT-05: spendPlan thu 45tr, hũ tiết kiệm 20%, 26/12 → perDay = 45tr×80%/6', () => {
  store.importJSON(MIN({ profile: { incomes: [{ id: 'i', name: 'Lương', amount: 45e6 }] } }));
  const p = store.spendPlan('2026-12', new Date(2026, 11, 26));
  assert.equal(p.base, 45e6); assert.equal(p.source, 'jars'); assert.equal(p.limit, 36e6);
  assert.equal(p.daysLeft, 6); assert.equal(p.unpaid, 0);
  assert.equal(p.perDay, Math.round((45e6 * 0.8 - p.unpaid) / 6));
  assert.notEqual(p.perDay, 7.5e6); assert.equal(p.over, false); assert.equal(p.enoughData, true);
});
check('R2/NT-05: công thức 50/30/20 (hũ "Tiết kiệm & trả nợ" gộp) → có thể tiêu = 80% thu nhập', () => {
  store.importJSON(MIN({ settings: { activeFormulaId: 'preset-50-30-20', onboarded: true }, profile: { incomes: [{ id: 'i', name: 'Lương', amount: 45e6 }] } }));
  const p = store.spendPlan('2026-12', new Date(2026, 11, 26));
  assert.equal(p.limit, 36e6); assert.equal(p.perDay, 6e6); assert.notEqual(p.perDay, 7.5e6);
});
check('R2/NT-15: saveSettings({goal}) với hạn YYYY-MM (bản 1) → goals lưu YYYY-MM-01', () => {
  store.importJSON(MIN());
  store.saveSettings({ goal: { type: 'quy-du-phong', title: 'Quỹ dự phòng', targetAmount: 30e6, monthlySaving: 2.5e6, targetDate: '2027-12' } });
  assert.equal(store.goals()[0].targetDate, '2027-12-01');
});
check('H3: spendPlan trừ định kỳ chưa trả; khoản kỳ 6 tháng chỉ tính 1 tháng', () => {
  store.importJSON(MIN({ profile: { incomes: [{ id: 'i', name: 'Lương', amount: 45e6 }] } }));
  store.saveRecurring({ name: 'Internet', amount: 300000, categoryId: 'hoa-don', freq: 'month', day: 28, startDate: '2026-01-28' });
  store.saveRecurring({ name: 'Học phí', amount: 48e6, categoryId: 'con-cai', freq: 'month', interval: 6, day: 30, startDate: '2026-06-30' });
  const p = store.spendPlan('2026-12', new Date(2026, 11, 26));
  assert.equal(p.unpaid, 300000 + 8e6);
  assert.equal(p.perDay, Math.round((36e6 - 8.3e6) / 6 / 1000) * 1000);
});
check('H3: chưa khai thu nhập nhưng đã ghi lương 25tr → base 25tr', () => {
  store.importJSON(MIN());
  store.addTransaction({ type: 'thu', categoryId: 'luong', amount: 25e6, date: '2026-12-05', note: 'Nhận lương' });
  const p = store.spendPlan('2026-12', new Date(2026, 11, 26));
  assert.equal(p.base, 25e6); assert.equal(p.incomeLogged, 25e6); assert.equal(p.limit, 20e6); assert.ok(p.perDay > 0);
});
check('H3: vượt → over + overReason hạng mục lớn nhất; ít dữ liệu → enoughData false', () => {
  store.importJSON(MIN({ profile: { incomes: [{ id: 'i', name: 'Lương', amount: 10e6 }] } }));
  store.addTransaction({ type: 'chi', categoryId: 'mua-sam', amount: 7e6, date: '2026-12-10', note: 'Tivi' });
  store.addTransaction({ type: 'chi', categoryId: 'an-uong', amount: 2e6, date: '2026-12-11', note: 'Ăn' });
  const p = store.spendPlan('2026-12', new Date(2026, 11, 26));
  assert.equal(p.over, true); assert.equal(p.perDay, 0); assert.deepEqual(p.overReason, { categoryId: 'mua-sam', amount: 7e6 });
  store.importJSON(MIN());
  store.addTransaction({ type: 'chi', categoryId: 'an-uong', amount: 50000, date: '2026-12-11', note: 'Phở' });
  const q = store.spendPlan('2026-12', new Date(2026, 11, 26));
  assert.equal(q.enoughData, false); assert.equal(q.source, 'none'); assert.equal(q.over, false);
});
check('H3: để dành không làm giảm "có thể tiêu"; khoản kỳ chỉ tính phần tháng này', () => {
  store.importJSON(MIN({ profile: { incomes: [{ id: 'i', name: 'Lương', amount: 45e6 }] } }));
  store.addTransaction({ type: 'de-danh', amount: 9e6, date: '2026-12-05', note: 'Bỏ heo' });
  store.addTransaction({ type: 'chi', categoryId: 'con-cai', amount: 12e6, date: '2026-12-05', note: 'Học phí kỳ', spreadMonths: 6 });
  const p = store.spendPlan('2026-12', new Date(2026, 11, 26));
  assert.equal(p.spent, 2e6);
});

check('H4/NT-08: importJSON file hỏng → ImportError, state không đổi', () => {
  store.importJSON(MIN());
  for (let i = 0; i < 5; i++) store.addTransaction({ type: 'chi', categoryId: 'an-uong', amount: 10000 * (i + 1), date: '2026-12-01', note: 'x' + i });
  const n = store.transactions().length;
  for (const bad of ['{"version":2,"transactions":[{"id":1},null,"x"],"accounts":5}', 'không phải json', '{"version":2}', '{"version":2,"transactions":[{"id":1},null,"x"]}']) {
    assert.throws(() => store.importJSON(bad), (e) => e instanceof ImportError && /[à-ỹ]/.test(e.message), bad);
    assert.equal(store.transactions().length, n);
  }
});
check('H4/NT-08: dryRun đếm, không thay; import thật cất before-restore; undoRestore về đúng số khoản', () => {
  const n = store.transactions().length;
  const file = MIN({ transactions: [{ id: 'a', type: 'chi', categoryId: 'an-uong', amount: 1000, date: '2026-01-01' }] });
  const dr = store.importJSON(file, { dryRun: true });
  assert.equal(dr.counts.transactions, 1); assert.equal(store.transactions().length, n);
  const res = store.importJSON(file);
  assert.equal(res.counts.transactions, 1); assert.equal(store.transactions().length, 1);
  assert.ok(store.hasRestoreBackup());
  assert.equal(store.undoRestore(), true); assert.equal(store.transactions().length, n);
  assert.equal(store.undoRestore(), false);
});
check('H4/NT-08: ensureShape bỏ giao dịch hỏng (≤ 5%), mảng sai kiểu về mặc định', () => {
  const txs = Array.from({ length: 40 }, (_, i) => ({ id: 'k' + i, type: 'chi', categoryId: 'an-uong', amount: 1000, date: '2026-12-01' }));
  txs.push({ id: 'bad', type: 'chi', amount: 1000, date: null });
  localStorage.setItem('jingle:v2', JSON.stringify({ version: 2, transactions: [...txs, null], accounts: 'abc', members: [null] }));
  _reload();
  assert.equal(store.transactions().length, 40);
  assert.ok(store.accounts().length >= 1); assert.ok(store.self());
  assert.equal(typeof store.monthSummary('2026-12').expense, 'number');
});
check('H4/NT-08: addTransaction từ chối số tiền 0, "45k", âm (trừ dieu-chinh)', () => {
  assert.throws(() => store.addTransaction({ type: 'chi', amount: 0 }));
  assert.throws(() => store.addTransaction({ type: 'chi', amount: '45k' }));
  assert.throws(() => store.addTransaction({ type: 'chi', amount: -50000 }));
  assert.throws(() => store.addTransaction({ type: 'chi', amount: NaN }));
  assert.equal(store.addTransaction({ type: 'chi', amount: '45000', categoryId: 'an-uong', note: 'ok' }).amount, 45000);
  assert.equal(store.addTransaction({ type: 'dieu-chinh', amount: -50000, accountId: 'ngan-hang', categoryId: null }).amount, -50000);
});
{
  const raw = '{"version":2,"transactions":[{"id":"a","type":"chi","amou';
  localStorage.setItem('jingle:v2', raw);
  let ev = null; globalThis.addEventListener('jingle:data-recovered', (e) => { ev = e.detail; });
  _reload();
  await new Promise((r) => setTimeout(r, 0));
  check('H4/NT-09: chuỗi hỏng được cất nguyên vẹn, không bị ghi đè', () => {
    const key = store.meta().recoveredFrom;
    assert.ok(key && key.startsWith('jingle:v2:corrupt-'));
    assert.equal(localStorage.getItem(key), raw);
    assert.equal(ev?.key, key);
    store.addTransaction({ type: 'chi', amount: 1000, categoryId: 'an-uong', note: 'sau khi hỏng' });
    assert.equal(localStorage.getItem(key), raw);
  });
}
check('H4/NT-10: bộ nhớ đầy → persist false, lastSaveError quota, phát jingle:save-error', () => {
  let ev = null; globalThis.addEventListener('jingle:save-error', (e) => { ev = e.detail; });
  const orig = localStorage.setItem;
  localStorage.setItem = () => { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; };
  try {
    store.addTransaction({ type: 'chi', amount: 1000, categoryId: 'an-uong', note: 'đầy' });
    assert.equal(store.lastSaveError()?.reason, 'quota'); assert.ok(store.lastSaveError().at);
    assert.equal(ev?.reason, 'quota');
  } finally { localStorage.setItem = orig; }
  store.addTransaction({ type: 'chi', amount: 1000, categoryId: 'an-uong', note: 'ổn' });
  assert.equal(store.lastSaveError(), null);
});

check('NT-13: memberLabel("khac") = "Người khác"; chi cho bố mẹ → thiết yếu', () => {
  store.importJSON(MIN({ members: [{ id: 'me', name: 'Mình', relation: 'ban-than', isSelf: true }, { id: 'm1', name: 'Mẹ', relation: 'bo-me', aliases: ['mẹ'] }] }));
  assert.equal(store.memberLabel('khac'), 'Người khác');
  assert.equal(store.inferDefaults({ type: 'chi', categoryId: 'mua-sam', forWho: 'm1', note: 'mua áo' }).patch.necessity, 'thiet-yeu');
  assert.equal(store.addTransaction({ type: 'chi', categoryId: 'phung-duong', amount: 2e6, forWho: 'm1', note: 'biếu mẹ' }).necessity, 'thiet-yeu');
});
check('NT-24: updateTransactions bỏ qua giao dịch khác loại, trả số khoản đã sửa', () => {
  store.importJSON(MIN());
  const a = store.addTransaction({ type: 'chi', categoryId: 'an-uong', amount: 1000, note: 'a' });
  const b = store.addTransaction({ type: 'thu', categoryId: 'luong', amount: 1000, note: 'b' });
  const c = store.addTransaction({ type: 'de-danh', amount: 1000, note: 'c' });
  assert.equal(store.updateTransactions([a.id, b.id, c.id], { categoryId: 'mua-sam' }), 1);
  assert.equal(store.transaction(b.id).categoryId, 'luong'); assert.equal(store.transaction(c.id).categoryId, 'tiet-kiem');
  assert.equal(store.updateTransactions([a.id, b.id], { categoryId: 'thu-them' }), 1);
  assert.equal(store.transaction(b.id).categoryId, 'thu-them');
});
check('NT-25: để dành không học forWho; khóa luật theo mục tiêu', () => {
  store.importJSON(MIN({ members: [{ id: 'me', isSelf: true, relation: 'ban-than' }, { id: 'c1', name: 'Uyên', relation: 'con' }], goals: [{ id: 'g1', title: 'Du học Mỹ', priority: 1, status: 'active' }] }));
  store.addTransaction({ type: 'de-danh', amount: 10e6, goalId: 'g1', forWho: 'c1', note: 'Chuyển 10 triệu vào quỹ du học' });
  assert.equal(store.suggestFor({ note: 'Chuyển 15tr vào quỹ hưu trí', type: 'de-danh' }).patch.forWho, undefined);
  assert.equal(store.suggestFor({ note: 'Chuyển 15tr vào quỹ hưu trí', type: 'chi' }).patch.forWho, undefined);
  assert.notEqual(store.noteKey('Chuyển 10 triệu vào quỹ du học'), store.noteKey('Chuyển 15tr vào quỹ hưu trí'));
});
check('NT-25: nơi mua chỉ gợi ý khi ≥ 2 lần', () => {
  store.addTransaction({ type: 'chi', categoryId: 'an-uong', amount: 55000, note: 'Cà phê', place: 'Highlands' });
  assert.equal(store.suggestFor({ note: 'Cà phê' }).patch.place, undefined);
  store.addTransaction({ type: 'chi', categoryId: 'an-uong', amount: 55000, note: 'Cà phê', place: 'Highlands' });
  assert.equal(store.suggestFor({ note: 'Cà phê' }).patch.place, 'Highlands');
});
check('NT-25: learnedType sau 2 lần sửa chi → thu', () => {
  assert.equal(store.learnedType('thằng cả gửi cho 3 triệu'), null);
  store.addTransaction({ type: 'thu', categoryId: 'duoc-cho', amount: 5e6, note: 'thằng cả gửi cho 5 triệu' }, { guessed: { type: 'chi' } });
  assert.equal(store.learnedType('thằng cả gửi cho 3 triệu'), null);
  store.addTransaction({ type: 'thu', categoryId: 'duoc-cho', amount: 2e6, note: 'thằng cả gửi cho 2 triệu' }, { guessed: { type: 'chi' } });
  assert.equal(store.learnedType('thằng cả gửi cho 3 triệu'), 'thu');
});
check('NT-26: trả góp ngày 25, ghi ngày 4/12 → khớp kỳ 25/12, 31/12 không còn quá hạn', () => {
  store.importJSON(MIN());
  const r = store.saveRecurring({ name: 'Trả góp điện thoại', amount: 1290000, categoryId: 'tra-no', kind: 'debt', freq: 'month', day: 25, startDate: '2026-12-01' });
  const m = store.matchRecurringDue({ type: 'chi', categoryId: 'tra-no', amount: 1290000, note: 'trả góp điện thoại', date: '2026-12-04' });
  assert.equal(m?.recurring.id, r.id); assert.equal(m.due, '2026-12-25');
  const t = store.addTransaction({ type: 'chi', categoryId: 'tra-no', amount: 1290000, note: 'trả góp điện thoại', date: '2026-12-04' });
  assert.equal(t.recurringId, r.id); assert.equal(store.recurring(r.id).lastLoggedDue, '2026-12-25');
  assert.equal(store.upcoming({ now: new Date(2026, 11, 31) }).filter((u) => u.status === 'qua-han').length, 0);
  // lệch > 20% thì không khớp
  assert.equal(store.matchRecurring({ type: 'chi', categoryId: 'tra-no', amount: 2e6, note: 'trả nợ Lan', date: '2027-01-04' }), null);
});
check('H1.5/NT-29: bucketOfTx theo goalIds, không thì hũ chứa tiet-kiem', () => {
  const f = { buckets: [{ id: 'nec', categoryIds: ['an-uong', 'hoc-tap'] }, { id: 'duhoc', goalIds: ['g1'], categoryIds: [] }, { id: 'huu', goalIds: ['g3'], categoryIds: ['tiet-kiem'] }] };
  assert.equal(store.bucketOfTx({ type: 'de-danh', goalId: 'g1' }, f).id, 'duhoc');
  assert.equal(store.bucketOfTx({ type: 'de-danh', goalId: 'g3' }, f).id, 'huu');
  assert.equal(store.bucketOfTx({ type: 'de-danh', goalId: null }, f).id, 'huu');
  assert.equal(store.bucketOfTx({ type: 'chi', categoryId: 'hoc-tap' }, f).id, 'nec');
  assert.ok(store.isSavingBucket(f.buckets[1])); assert.ok(!store.isSavingBucket(f.buckets[0]));
  assert.ok(!store.isSavingBucket({ categoryIds: ['tiet-kiem', 'tra-no'] }));
});

check('NT-03: dữ liệu cũ được gộp từ khóa mới (cf, highland…), bỏ "mỹ phẩm" khỏi mua-sam', () => {
  const old = P.DEFAULT_CATEGORIES.map((c) => ({ ...c, keywords: c.id === 'an-uong' ? ['ăn'] : c.id === 'mua-sam' ? ['mua', 'mỹ phẩm'] : c.keywords }));
  store.importJSON(MIN({ categories: old }));
  assert.ok(store.category('an-uong').keywords.includes('cf')); assert.ok(store.category('an-uong').keywords.includes('ăn'));
  assert.ok(!store.category('mua-sam').keywords.includes('mỹ phẩm'));
});
check('checkLimit dùng phần chia đều khi có spreadMonths', () => {
  store.importJSON(MIN({ settings: { activeFormulaId: 'preset-50-30-20', onboarded: true, monthlyIncome: 30e6 } }));
  const r = store.checkLimit({ type: 'chi', categoryId: 'con-cai', amount: 48e6, spreadMonths: 6, date: store.todayStr() });
  assert.equal(r.spentAfter, 8e6);
});

// ---------- 2.2: hạng mục thêm/sửa/ẩn/xoá/sắp xếp ----------
check('2.2: saveCategory tạo id từ tên, không trùng; sửa giữ id', () => {
  store.importJSON(MIN());
  const a = store.saveCategory({ name: 'Thú cưng', icon: '🐶', kind: 'chi', keywords: ['pate'] });
  assert.equal(a.id, 'thu-cung');
  const b = store.saveCategory({ name: 'Thú cưng', icon: '🐱', kind: 'chi' });
  assert.equal(b.id, 'thu-cung-2');
  store.saveCategory({ ...a, name: 'Mèo chó' });
  assert.equal(store.category('thu-cung').name, 'Mèo chó');
  assert.ok(store.categories('chi').some((c) => c.id === 'thu-cung-2'));
});
check('2.2: hideCategory ẩn khỏi danh sách hiện, không ẩn hạng mục hệ thống', () => {
  store.importJSON(MIN());
  assert.ok(store.hideCategory('lam-dep'));
  assert.ok(!store.categories('chi', { visible: true }).some((c) => c.id === 'lam-dep'));
  assert.ok(store.categories('chi').some((c) => c.id === 'lam-dep')); // vẫn tra được tên
  assert.equal(store.hideCategory('khac-chi'), null);
  assert.equal(store.hideCategory('tiet-kiem'), null);
  store.hideCategory('lam-dep', false);
  assert.ok(store.categories('chi', { visible: true }).some((c) => c.id === 'lam-dep'));
});
check('2.2: deleteCategory chưa dùng thì xoá luôn; hạng mục mặc định không bị thêm lại khi nạp', () => {
  store.importJSON(MIN());
  const r = store.deleteCategory('tho-cung');
  assert.equal(r.ok, true);
  assert.equal(store.category('tho-cung'), null);
  const dump = store.exportJSON();
  store.importJSON(dump);
  assert.equal(store.category('tho-cung'), null, 'không được thêm lại');
  // tạo lại cùng id thì bỏ khỏi danh sách đã xoá
  store.saveCategory({ id: 'tho-cung', name: 'Thờ cúng', icon: '🕯️', kind: 'chi' });
  store.importJSON(store.exportJSON());
  assert.ok(store.category('tho-cung'));
});
check('2.2: deleteCategory đang có giao dịch → cần moveTo; chuyển giao dịch, định kỳ, hạn mức, luật học', () => {
  store.importJSON(MIN());
  store.saveCategory({ name: 'Thú cưng', icon: '🐶', kind: 'chi', keywords: ['pate'] });
  const t1 = store.addTransaction({ type: 'chi', amount: 50000, categoryId: 'thu-cung', note: 'pate cho mèo' });
  store.addTransaction({ type: 'chi', amount: 70000, categoryId: 'thu-cung', note: 'pate cho mèo' });
  const r0 = store.saveRecurring({ type: 'chi', name: 'Cát mèo', amount: 100000, categoryId: 'thu-cung', freq: 'month', day: 3 });
  store.saveBudget({ scope: 'category', refId: 'thu-cung', amount: 300000, period: 'month' });
  store.saveBudget({ scope: 'category', refId: 'mua-sam', amount: 1000000, period: 'month' });
  const no = store.deleteCategory('thu-cung');
  assert.equal(no.ok, false); assert.equal(no.reason, 'in-use'); assert.equal(no.usage.transactions, 2);
  assert.ok(store.category('thu-cung'), 'chưa xoá');
  assert.equal(store.deleteCategory('thu-cung', { moveTo: 'luong' }).reason, 'bad-target'); // khác loại
  const ok = store.deleteCategory('thu-cung', { moveTo: 'mua-sam' });
  assert.equal(ok.ok, true); assert.equal(ok.moved, 2);
  assert.equal(store.transaction(t1.id).categoryId, 'mua-sam');
  assert.equal(store.recurring(r0.id).categoryId, 'mua-sam');
  const bs = store.budgets().filter((b) => b.scope === 'category' && b.refId === 'mua-sam');
  assert.equal(bs.length, 1); assert.equal(bs[0].amount, 1300000);
  assert.ok(!store.budgets().some((b) => b.refId === 'thu-cung'));
  assert.equal(store.suggestFor({ type: 'chi', note: 'pate cho mèo' }).patch.categoryId, 'mua-sam');
});
check('2.2: không xoá hạng mục hệ thống', () => {
  store.importJSON(MIN());
  assert.equal(store.deleteCategory('khac-chi').reason, 'system');
  assert.equal(store.deleteCategory('khong-co').reason, 'not-found');
});
check('2.2: suggestFor không gợi ý hạng mục đã ẩn', () => {
  store.importJSON(MIN());
  store.addTransaction({ type: 'chi', amount: 200000, categoryId: 'lam-dep', note: 'gội đầu tiệm quen' });
  store.addTransaction({ type: 'chi', amount: 200000, categoryId: 'lam-dep', note: 'gội đầu tiệm quen' });
  assert.equal(store.suggestFor({ type: 'chi', note: 'gội đầu tiệm quen' }).patch.categoryId, 'lam-dep');
  store.hideCategory('lam-dep');
  assert.notEqual(store.suggestFor({ type: 'chi', note: 'gội đầu tiệm quen' }).patch.categoryId, 'lam-dep');
});
check('2.2: reorderCategories đổi thứ tự trong một loại, loại khác giữ nguyên', () => {
  store.importJSON(MIN());
  const thuBefore = store.categories('thu').map((c) => c.id);
  store.reorderCategories(['mua-sam', 'an-uong']);
  const chi = store.categories('chi').map((c) => c.id);
  assert.equal(chi[0], 'mua-sam'); assert.equal(chi[1], 'an-uong');
  assert.equal(chi.length, P.DEFAULT_CATEGORIES.filter((c) => c.kind === 'chi').length);
  assert.deepEqual(store.categories('thu').map((c) => c.id), thuBefore);
  store.importJSON(store.exportJSON());
  assert.equal(store.categories('chi')[0].id, 'mua-sam', 'giữ thứ tự sau khi nạp lại');
});
console.log(`\nstore: ${pass} đạt, ${fail} lỗi`);
if (fail) process.exit(1);
