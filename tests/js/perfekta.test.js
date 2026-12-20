// Tester för perfekta tal i matteverktyget. Körs med: node tests/js/perfekta.test.js (och av tests/test_mathtool.py).
const assert = require('node:assert/strict');
const P = require('../../app/static/perfekta.js');

let n = 0;
function test(name, fn) {
  try { fn(); n++; }
  catch (err) { console.error('FEL i "' + name + '":\n' + (err.stack || err)); process.exitCode = 1; }
}

// Perfekta tal räknade den långsamma vägen: summan av alla delare utom talet självt
function slowPerfect(x) {
  let s = 0;
  for (let d = 1; d < x; d++) if (x % d === 0) s += d;
  return s === x;
}

test('de perfekta talen under 10 000 är 6, 28, 496 och 8128', () => {
  const found = [];
  for (let x = 1; x < 10000; x++) if (P.check(String(x)).kind === 'perfect') found.push(x);
  assert.deepEqual(found, [6, 28, 496, 8128]);
  for (const x of [6, 28, 496, 8128]) assert.ok(slowPerfect(x));
});

test('delare, summa och sort', () => {
  assert.deepEqual(P.check('28'), { status: 'ok', n: 28, divisors: [1, 2, 4, 7, 14], sum: 28, kind: 'perfect' });
  assert.equal(P.check('12').kind, 'abundant');
  assert.equal(P.check('12').sum, 16);
  assert.equal(P.check('8').kind, 'deficient');
  assert.equal(P.check('8').sum, 7);
  assert.deepEqual(P.check('17').divisors, [1]);
  assert.deepEqual(P.check('36').divisors, [1, 2, 3, 4, 6, 9, 12, 18]);      // kvadrattal: 6 räknas en gång
  assert.equal(P.check('1').sum, 0);
  for (let x = 1; x <= 2000; x++) {
    const r = P.check(String(x));
    assert.equal(r.kind === 'perfect', slowPerfect(x), String(x));
  }
});

test('femte och sjätte perfekta talet känns igen (stora tal men under gränsen)', () => {
  assert.equal(P.check('33 550 336').kind, 'perfect');
  assert.equal(P.check('8589869056').kind, 'perfect');
  assert.equal(P.check('137438691328').kind, 'perfect');
});

test('inmatning som inte går', () => {
  assert.equal(P.check('').status, 'empty');
  assert.equal(P.check('   ').status, 'empty');
  for (const bad of ['abc', '-6', '2,5', '1e3', '0']) assert.equal(P.check(bad).status, 'error', bad);
  assert.equal(P.check(String(P.MAX_DIVISOR_N + 1)).status, 'error');
  assert.match(P.check('99999999999999').error, /för stort/);
});

test('Lucas–Lehmer hittar exakt Mersenneprimtalen upp till 1300', () => {
  const ps = [];
  for (let p = 2; p <= 1300; p++) if (P.lucasLehmer(p)) ps.push(p);
  assert.deepEqual(ps, [2, 3, 5, 7, 13, 17, 19, 31, 61, 89, 107, 127, 521, 607, 1279]);
  assert.deepEqual(ps, P.KNOWN.filter((k) => k.p <= 1300).map((k) => k.p));
});

test('alla kända Mersenneprimtal upp till gränsen klarar testet', () => {
  for (const k of P.KNOWN.filter((k) => k.p <= 4500)) assert.ok(P.lucasLehmer(k.p), String(k.p));
});

test('listan över kända Mersenneprimtal', () => {
  assert.equal(P.KNOWN.length, 52);
  P.KNOWN.forEach((k, i) => {
    assert.equal(k.n, i + 1);
    assert.ok(P.isSmallPrime(k.p), String(k.p));
    if (i) assert.ok(k.p > P.KNOWN[i - 1].p);
  });
  assert.equal(P.KNOWN[12].p, 521);
  assert.equal(P.KNOWN[12].year, 1952);
  assert.equal(P.KNOWN[51].p, 136279841);
});

test('perfekta talet för p = 521 är exakt rätt', () => {
  const r = P.build(521);
  assert.equal(r.status, 'perfect');
  assert.equal(r.digits, 314);
  assert.equal(r.known.n, 13);
  const s = r.perfect.toString();
  assert.equal(s.length, 314);
  assert.ok(s.startsWith('23562723457267347065789548996709904988477547858392600710143027597506337283178622239730365539602600561360255566'));
  assert.ok(s.endsWith('7419375649057918549492160555646976'));
  assert.equal(r.perfect, (1n << 520n) * ((1n << 521n) - 1n));
});

test('små perfekta tal blir rätt och stämmer med delarsumman', () => {
  for (const [p, value] of [[2, 6], [3, 28], [5, 496], [7, 8128], [13, 33550336]]) {
    const r = P.build(p);
    assert.equal(r.status, 'perfect');
    assert.equal(r.perfect, BigInt(value));
    assert.equal(P.check(String(value)).kind, 'perfect');
  }
});

test('antal siffror stämmer, även för de enorma talen', () => {
  for (const k of P.KNOWN.filter((k) => k.p <= 4500)) assert.equal(P.perfectDigits(k.p), P.perfectNumber(k.p).toString().length, String(k.p));
  assert.equal(P.mersenneDigits(136279841), 41024320);           // största kända primtalet
  assert.equal(P.mersenneDigits(82589933), 24862048);
  assert.equal(P.perfectDigits(136279841), 82048640);
});

test('p som inte är ett primtal', () => {
  const r = P.build(4);
  assert.equal(r.status, 'p-not-prime');
  assert.equal(r.factor, 2);
  assert.equal(r.mersenne, 15n);
  assert.equal(r.divisor, 3n);
  assert.equal(P.build(9).divisor, 7n);                             // 2⁹ − 1 = 511 = 7 · 73
  assert.equal(511n % P.build(9).divisor, 0n);
});

test('primtal p där 2ᵖ − 1 inte är ett primtal', () => {
  const r = P.build(11);
  assert.equal(r.status, 'not-prime');
  assert.equal(r.mersenne, 2047n);
  assert.equal(r.factor, 23n);
  assert.equal(P.build(23).factor, 47n);                              // 8 388 607 = 47 · 178 481
  assert.equal(P.build(29).factor, 233n);
  for (const p of [11, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71, 73, 79, 83, 97, 101, 103, 109, 113]) {
    const x = P.build(p);
    assert.equal(x.status, 'not-prime', String(p));
    if (x.factor) assert.equal(x.mersenne % x.factor, 0n, String(p));
  }
});

test('fel p', () => {
  for (const bad of [0, 1, -3, 2.5, NaN]) assert.equal(P.build(bad).status, 'error', String(bad));
  assert.equal(P.build(P.MAX_P + 2).status, 'error');
  assert.equal(P.build(P.MAX_P).status, 'perfect');
});

test('siffrorna grupperas tre och tre', () => {
  assert.equal(P.fmt(8128), '8\u202f128');
  assert.equal(P.fmt(33550336n), '33\u202f550\u202f336');
  assert.equal(P.fmt(496), '496');
  assert.equal(P.groupDigits('1000000'), '1\u202f000\u202f000');
  assert.equal(P.groupDigits('1000000', ' '), '1 000 000');       // rutan med alla siffror får radbrytas mellan grupperna
});

console.log(n + ' tester körda' + (process.exitCode ? ', med fel' : ', alla gröna'));
