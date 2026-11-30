const test = require('node:test');
const assert = require('node:assert');
const BK = require('../src/parser.js');

const customers = [
  { id: 'c1', name: 'Soni', aliases: [] },
  { id: 'c2', name: 'Sharmaji', aliases: ['Sharma'] },
  { id: 'c3', name: 'Mehta', aliases: [] },
  { id: 'c4', name: 'Verma', aliases: [] },
];

test('add credit, Hinglish with digits', () => {
  const p = BK.parse('Sharmaji ke naam 240 rupaye likh do');
  assert.deepStrictEqual([p.intent, p.amount, p.name], ['add', 240, 'Sharmaji']);
});

test('add credit, spoken number words ("do" in "likh do" is not 2)', () => {
  const p = BK.parse('Soni ke naam do sau chalis rupaye likh do');
  assert.deepStrictEqual([p.intent, p.amount, p.name], ['add', 240, 'Soni']);
});

test('add credit, Devanagari with Devanagari digits', () => {
  const p = BK.parse('सोनी के नाम ४०० रुपये लिख दो');
  assert.deepStrictEqual([p.intent, p.amount, p.name], ['add', 400, 'Soni']);
});

test('add credit, English', () => {
  const p = BK.parse('add 400 rupees to Soni');
  assert.deepStrictEqual([p.intent, p.amount, p.name], ['add', 400, 'Soni']);
});

test('number words: hazaar / thousand / dedh sau', () => {
  assert.strictEqual(BK.amountOf('ek hazaar ka udhaar'), 1000);
  assert.strictEqual(BK.amountOf('teen hazaar paanch sau'), 3500);
  assert.strictEqual(BK.amountOf('dedh sau rupaye'), 150);
  assert.strictEqual(BK.amountOf('3,400 rupees'), 3400);
  assert.strictEqual(BK.amountOf('5 hazaar'), 5000);
});

test('balance query', () => {
  for (const s of ['Soni ka kitna baaki hai?', 'सोनी का कितना बाकी है', 'how much does Soni owe']) {
    const p = BK.parse(s);
    assert.deepStrictEqual([p.intent, p.name], ['balance', 'Soni'], s);
  }
});

test('payment', () => {
  const p = BK.parse('Sharmaji ne 500 diye');
  assert.deepStrictEqual([p.intent, p.amount, p.name], ['payment', 500, 'Sharmaji']);
  const q = BK.parse('received 500 from Soni');
  assert.deepStrictEqual([q.intent, q.amount, q.name], ['payment', 500, 'Soni']);
});

test('reminder and undo', () => {
  const r = BK.parse('Sharmaji ko yaad dilao');
  assert.deepStrictEqual([r.intent, r.name], ['reminder', 'Sharmaji']);
  assert.strictEqual(BK.parse('pichla hata do').intent, 'undo');
  assert.strictEqual(BK.parse('पिछला हटा दो').intent, 'undo');
});

test('missing details come back null so the app can ask', () => {
  assert.strictEqual(BK.parse('Soni ke naam likh do').amount, null);
  assert.strictEqual(BK.parse('240 rupaye likh do').name, null);
  assert.strictEqual(BK.parse('mausam kaisa hai').intent, 'unknown');
});

test('yes / no, including "sahi nahi"', () => {
  for (const s of ['haan', 'हाँ', 'ji', 'sahi hai', 'theek hai', 'ok']) assert.strictEqual(BK.parseYesNo(s), 'yes', s);
  for (const s of ['nahi', 'नहीं', 'galat', 'sahi nahi hai']) assert.strictEqual(BK.parseYesNo(s), 'no', s);
  assert.strictEqual(BK.parseYesNo('mujhe pata nahi kya'), 'no');
  assert.strictEqual(BK.parseYesNo('kuch aur'), null);
});

test('customer matching: exact, Devanagari, honorific, fuzzy, new', () => {
  const r = (n) => BK.resolveCustomer(n, customers);
  assert.strictEqual(r('Soni').customer.id, 'c1');
  assert.strictEqual(r('सोनी').customer.id, 'c1');
  assert.strictEqual(r('Sharma ji').customer.id, 'c2');
  assert.strictEqual(r('शर्मा जी').customer.id, 'c2');
  assert.strictEqual(r('Sonie').customer.id, 'c1');     // mishearing
  assert.strictEqual(r('Mehata').customer.id, 'c3');
  assert.strictEqual(r('Ramesh').status, 'new');
});

test('ambiguous names are flagged for a spoken choice', () => {
  const two = [{ id: 'a', name: 'Sonu', aliases: [] }, { id: 'b', name: 'Sona', aliases: [] }];
  const res = BK.resolveCustomer('Soni', two);
  assert.strictEqual(res.status, 'ambiguous');
  assert.strictEqual(res.candidates.length, 2);
});
