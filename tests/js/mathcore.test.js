// Tester för räknekärnan i matteverktyget. Körs med: node tests/js/mathcore.test.js (och av tests/test_mathcore.py).
const assert = require('node:assert/strict');
const M = require('../../app/static/mathcore.js');

let n = 0;
function test(name, fn) {
  try { fn(); n++; }
  catch (err) { console.error('FEL i "' + name + '":\n' + (err.stack || err)); process.exitCode = 1; }
}
const ev = (src, o) => M.evaluate(src, o);
const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), a + ' != ' + b);
const fails = (src, re, o) => assert.throws(() => ev(src, o), (e) => e instanceof M.MathError && re.test(e.message), src);

test('grundläggande räkning och prioritet', () => {
  assert.equal(ev('2+3*4'), 14);
  assert.equal(ev('(2+3)*4'), 20);
  assert.equal(ev('10-2-3'), 5);
  assert.equal(ev('100/5/2'), 10);
  assert.equal(ev('2^3^2'), 512);
  assert.equal(ev('-2^2'), -4);
  assert.equal(ev('(-2)^2'), 4);
  assert.equal(ev('2^-1'), 0.5);
  assert.equal(ev('--3'), 3);
  assert.equal(ev('+5'), 5);
});

test('svenskt skrivsätt: decimalkomma, ×, ÷, :, mellanrum i stora tal, superskript', () => {
  assert.equal(ev('3,5*2'), 7);
  assert.equal(ev('0,1+0,2'), 0.1 + 0.2);
  assert.equal(ev('3 × 4'), 12);
  assert.equal(ev('12 ÷ 4'), 3);
  assert.equal(ev('12 : 4'), 3);
  assert.equal(ev('7 − 2'), 5);
  assert.equal(ev('1 000 000 + 1'), 1000001);
  assert.equal(ev('12 345'), 12345);
  assert.equal(ev('10²'), 100);
  assert.equal(ev('2³'), 8);
  assert.equal(ev('2¹⁰'), 1024);
  assert.equal(ev('2**3'), 8);
  assert.equal(ev('[1+2]*{3}'), 9);
});

test('implicit multiplikation', () => {
  assert.equal(ev('2(3+4)'), 14);
  assert.equal(ev('(1+2)(3+4)'), 21);
  assert.equal(ev('3x', { vars: { x: 5 } }), 15);
  assert.equal(ev('2x^2', { vars: { x: 3 } }), 18);
  assert.equal(ev('xy', { vars: { x: 2, y: 5 } }), 10);
  assert.equal(ev('2pi'), 2 * Math.PI);
  assert.equal(ev('2π'), 2 * Math.PI);
  assert.equal(ev('πr²', { vars: { r: 2 } }), 4 * Math.PI);
  assert.equal(ev('3 sin(30)'), 1.5);
  assert.equal(ev('2√9'), 6);
  assert.equal(ev('(x+1)(x-1)', { vars: { x: 5 } }), 24);
  assert.equal(ev('1/2x', { vars: { x: 4 } }), 2);
  fails('3 3', /räknesätt/);
  fails('2 -3 4', /räknesätt/);
  assert.equal(ev('2 -3'), -1);
});

test('funktioner', () => {
  assert.equal(ev('sqrt(16)'), 4);
  assert.equal(ev('√16'), 4);
  assert.equal(ev('√(9+16)'), 5);
  assert.equal(ev('sqrt 16'), 4);
  assert.equal(ev('abs(-3)'), 3);
  assert.equal(ev('max(3; 7; 5)'), 7);
  assert.equal(ev('min(3; 7)'), 3);
  assert.equal(ev('max(3, 7)'), 7);                          // komma + mellanrum skiljer argument
  assert.equal(ev('floor(3,7)'), 3);
  assert.equal(ev('ceil(3,2)'), 4);
  assert.equal(ev('round(3,14159; 2)'), 3.14);
  assert.equal(ev('round(2,5)'), 3);
  assert.equal(ev('log(1000)'), 3);
  close(ev('ln(e)'), 1);
  close(ev('exp(1)'), Math.E);
  assert.equal(ev('5!'), 120);
  assert.equal(ev('0!'), 1);
  assert.equal(ev('(-8)^(1/3)'), -2);
  assert.equal(ev('8^(1/3)'), 2);
  assert.equal(ev('50%'), 0.5);
  assert.equal(ev('200*15%'), 30);
});

test('vinklar: grader som standard, exakta värden för de vanliga vinklarna', () => {
  assert.equal(ev('sin(30)'), 0.5);
  assert.equal(ev('sin(150)'), 0.5);
  assert.equal(ev('sin(210)'), -0.5);
  assert.equal(ev('cos(60)'), 0.5);
  assert.equal(ev('cos(120)'), -0.5);
  assert.equal(ev('sin(60)'), ev('cos(30)'));
  close(ev('sin(60)'), Math.sqrt(3) / 2);
  close(ev('sin(31)'), Math.sin(31 * Math.PI / 180));
  close(ev('sin(0,5)'), Math.sin(0.5 * Math.PI / 180));
  assert.equal(ev('sin(0)'), 0);
  assert.equal(ev('sin(90)'), 1);
  assert.equal(ev('sin(180)'), 0);
  assert.equal(ev('sin(270)'), -1);
  assert.equal(ev('sin(360)'), 0);
  assert.equal(ev('cos(90)'), 0);
  assert.equal(ev('cos(0)'), 1);
  assert.equal(ev('cos(180)'), -1);
  close(ev('tan(45)'), 1);
  close(ev('tan(60)'), Math.sqrt(3));
  assert.equal(ev('sin30'), ev('sin(30)'));
  assert.equal(ev('sin 2x', { vars: { x: 45 } }), 1);        // sin(2x), inte sin(2)·x
  close(ev('sin 2x cos 2x', { vars: { x: 15 } }), 0.5 * Math.cos(Math.PI / 6));
  close(ev('asin(0,5)'), 30);
  close(ev('acos(0,5)'), 60);
  close(ev('atan(1)'), 45);
  assert.equal(ev('sin(-90)'), -1);
  fails('tan(90)', /tan finns inte/);
});

test('vinklar i radianer', () => {
  const rad = { angle: 'rad' };
  assert.equal(ev('sin(pi)', rad), 0);
  assert.equal(ev('sin(pi/2)', rad), 1);
  assert.equal(ev('cos(pi/2)', rad), 0);
  assert.equal(ev('cos(pi)', rad), -1);
  close(ev('sin(1)', rad), Math.sin(1));
  close(ev('sin(30°)', rad), 0.5);
  close(ev('asin(1)', rad), Math.PI / 2);
  assert.ok(Math.abs(ev('sin(0,00000001)', rad) - 1e-8) < 1e-20);            // små vinklar nollas inte av misstag
  fails('tan(pi/2)', /tan finns inte/, rad);
});

test('talet e och pi, och att de inte går att ändra', () => {
  assert.equal(ev('pi'), Math.PI);
  assert.equal(ev('e'), Math.E);
  assert.equal(ev('e^0'), 1);
  const env = M.createEnv();
  assert.throws(() => M.run(env, 'e = 5'), /e är talet/);
  assert.throws(() => M.run(env, 'pi = 3'), /redan ett ord/);
  assert.throws(() => M.run(env, 'radie = 3'), /enda bokstav/);
  assert.throws(() => M.run(env, 'sin = 3'), /./);
});

test('felmeddelanden på svenska och begripliga', () => {
  fails('1/0', /dela med noll/);
  fails('5/(3-3)', /dela med noll/);
  fails('0^-1', /dela med noll/);
  fails('sqrt(-1)', /negativt tal/);
  fails('ln(0)', /större än 0/);
  fails('log(-5)', /större än 0/);
  fails('asin(2)', /mellan −1 och 1/);
  fails('(-8)^0,5', /bråk/);
  fails('(-1)!', /Fakultet/);
  fails('171!', /Fakultet/);
  fails('2+', /sluta för tidigt/);
  fails('2*', /sluta för tidigt/);
  fails('(2+3', /slutparentes/);
  fails('2+3)', /för mycket/);
  fails('()', /./);
  fails('sin()', /vill ha ett tal/);
  fails('sin', /måste följas av ett tal/);
  fails('2 $ 3', /tecknet "\$"/);
  fails('', /Skriv ett uttryck/);
  fails('   ', /Skriv ett uttryck/);
  fails('x', /x har inget värde/);
  fails('y+1', /y har inget värde/);
  fails('ans', /inget tidigare svar/);
  fails('3x = 6', /ekvationer/);
  fails('10^400', /för stort/);
  fails('round(1; 99)', /decimaler/);
  fails('max()', /fel antal|vill ha/);
});

test('variabler, ans och egna funktioner i räknaren', () => {
  const env = M.createEnv();
  assert.deepEqual(M.run(env, 'x = 3'), { kind: 'set', name: 'x', value: 3 });
  assert.equal(M.run(env, '2x+1').value, 7);
  assert.equal(M.run(env, 'ans*2').value, 14);                         // ans är senaste svaret
  assert.equal(M.run(env, 'x = x + 1').value, 4);                      // gamla värdet används
  assert.equal(M.run(env, 'x^2').value, 16);
  assert.equal(M.run(env, 'y = 2x').value, 8);
  assert.equal(M.run(env, 'x*y').value, 32);
  assert.equal(M.run(env, 'X = 10').name, 'x');                        // versaler är samma som gemener
  const def = M.run(env, 'f(x) = x^2 - 1');
  assert.equal(def.kind, 'def');
  assert.equal(M.run(env, 'f(3)').value, 8);
  assert.equal(M.run(env, 'f(x)').value, 99);                          // x är nu 10
  assert.equal(M.run(env, '2f(3)').value, 16);
  assert.equal(M.run(env, 'f(f(2))').value, 8);
  M.run(env, 'g(a; b) = a*b + 1');
  assert.equal(M.run(env, 'g(3; 4)').value, 13);
  assert.throws(() => M.run(env, 'g(3)'), /vill ha 2 tal/);
  M.run(env, 'h(t) = f(t) + x');
  assert.equal(M.run(env, 'h(2)').value, 3 + 10);
  M.run(env, 'f(x) = 100');                                            // h använder den nya f
  assert.equal(M.run(env, 'h(2)').value, 110);
  assert.throws(() => M.run(env, 'k(t) = q + t'), /q har inget värde/);
  M.run(env, 'f(x) = f(x) + 1');                                        // går att skriva, men kan inte räknas ut
  assert.throws(() => M.run(env, 'f(1)'), /ring/);                      // och hänger sig inte
  assert.throws(() => M.run(env, 'w ='), /Skriv ett tal efter/);
  assert.equal(M.run(env, 'x == 1'.replace('==', '-')).value, 9);      // x − 1 med x = 10
});

test('compile för grafer: inga fel, glapp som NaN, variabler hittas', () => {
  const c = M.compile('k*x+m', { strict: false, angle: 'rad' });
  assert.deepEqual(c.vars, ['k', 'x', 'm']);
  assert.equal(c.fn({ k: 3, x: 2, m: 1 }), 7);
  const inv = M.compile('1/x', { strict: false });
  assert.ok(!Number.isFinite(inv.fn({ x: 0 })));
  assert.equal(inv.fn({ x: 4 }), 0.25);
  const r = M.compile('sqrt(x)', { strict: false });
  assert.ok(Number.isNaN(r.fn({ x: -4 })));
  const t = M.compile('tan(x)', { strict: false, angle: 'rad' });
  assert.ok(Number.isNaN(t.fn({ x: Math.PI / 2 })));
  close(t.fn({ x: 1 }), Math.tan(1));
  assert.deepEqual(M.compile('sin(x)+pi+e', {}).vars, ['x']);
  assert.deepEqual(M.compile('3', {}).vars, []);
  assert.equal(M.compile('x^2', { strict: false }).fn({ x: -3 }), 9);
  assert.equal(M.compile('2^x', { strict: false }).fn({ x: 10 }), 1024);
  assert.equal(M.compile('abs(x)', { strict: false }).fn({ x: -2 }), 2);
  assert.equal(M.compile('sin(x)', { strict: false, angle: 'deg' }).fn({ x: 90 }), 1);
});

test('tal skrivs med decimalkomma och utan flyttalsbrus', () => {
  const f = M.fmt;
  assert.equal(f(0), '0');
  assert.equal(f(7), '7');
  assert.equal(f(0.5), '0,5');
  assert.equal(f(0.1 + 0.2), '0,3');
  assert.equal(f(-2.5), '−2,5');
  assert.equal(f(1 / 3), '0,3333333333');
  assert.equal(f(Math.PI), '3,141592654');
  assert.equal(f(2 ** 40), '1099511627776');                           // heltal avrundas aldrig
  assert.equal(f(123456789.123456), '123456789,1');
  assert.equal(f(0.000001234), '0,000001234');
  assert.equal(f(1.5e-12), '1,5·10^-12');
  assert.equal(f(1.5e20), '1,5·10^20');
  assert.equal(f(NaN), 'ej definierat');
  assert.equal(f(Infinity), '∞');
  assert.equal(f(-Infinity), '−∞');
  assert.equal(f(3.14159, 2), '3,14');
  assert.equal(f(2.5, 0), '3');
  assert.equal(f(2, 2), '2,00');
  assert.equal(f(-0.001, 2), '0,00');                                  // inget "−0,00"
  assert.equal(f(1234.5, 1), '1234,5');
  assert.equal(f(0.5, 'auto'), '0,5');
  // det som skrivs ut går att skriva in igen
  for (const x of [0.5, -2.5, 1.5e-12, 1.5e20, 1234.5678]) close(ev(f(x)), x, 1e-9);
  assert.equal(M.short(Math.PI), '3,14159');
  assert.equal(M.short(12), '12');
});

const F = (id) => M.FORMULAS.find((f) => f.id === id);
const run = (id, mode, raw) => M.runFormula(F(id), mode, raw);
const val = (r, label) => { const x = r.results.find((y) => y.label === label); assert.ok(x, 'saknar ' + label + ' i ' + JSON.stringify(r.results)); return x.value !== undefined ? x.value : x.text; };

test('alla formelkort är korrekt uppbyggda', () => {
  const ids = new Set();
  for (const f of M.FORMULAS) {
    assert.ok(!ids.has(f.id), 'dubblett ' + f.id); ids.add(f.id);
    assert.ok(f.title && f.group && f.blurb, f.id);
    const modeIds = new Set();
    for (const m of f.modes) {
      assert.ok(!modeIds.has(m.id), f.id + ' dubblett ' + m.id); modeIds.add(m.id);
      assert.ok(f.modes.length === 1 || m.label, f.id + ': lägen med flera val behöver etikett');
      assert.ok(m.inputs.length && m.inputs.every((i) => i.id && i.label), f.id);
      assert.equal(new Set(m.inputs.map((i) => i.id)).size, m.inputs.length, f.id + ' dubbla fält');
      assert.equal(M.runFormula(f, m.id, {}).status, 'empty');
    }
  }
  assert.ok(M.FORMULAS.length >= 12);
});

test('Pythagoras sats', () => {
  let r = run('pythagoras', 'c', { a: '3', b: '4' });
  assert.equal(r.status, 'ok');
  assert.equal(val(r, 'Hypotenusan c'), 5);
  assert.equal(r.figure.unknown, 'c');
  assert.ok(r.steps.some((s) => s.includes('= 25')) && r.steps.some((s) => s.includes('√25 = 5')));
  r = run('pythagoras', 'c', { a: '1', b: '1' });
  close(val(r, 'Hypotenusan c'), Math.SQRT2);
  r = run('pythagoras', 'c', { a: '1,5', b: '2' });
  assert.equal(val(r, 'Hypotenusan c'), 2.5);                         // decimalkomma i fälten
  r = run('pythagoras', 'a', { c: '5', b: '3' });
  assert.equal(val(r, 'Katet a'), 4);
  assert.match(run('pythagoras', 'a', { c: '3', b: '5' }).error, /längsta sidan/);
  assert.match(run('pythagoras', 'a', { c: '5', b: '5' }).error, /längsta sidan/);
  assert.equal(val(run('pythagoras', 'check', { x: '5', y: '3', z: '4' }), 'Rätvinklig?'), 'Ja');
  assert.equal(val(run('pythagoras', 'check', { x: '6', y: '8', z: '10' }), 'Rätvinklig?'), 'Ja');
  assert.equal(val(run('pythagoras', 'check', { x: '2', y: '3', z: '4' }), 'Rätvinklig?'), 'Nej');
  assert.match(run('pythagoras', 'check', { x: '1', y: '2', z: '10' }).error, /bilda en triangel/);
  assert.equal(run('pythagoras', 'c', { a: '0', b: '4' }).status, 'error');
  assert.equal(run('pythagoras', 'c', { a: '-3', b: '4' }).status, 'error');
  assert.equal(run('pythagoras', 'c', { a: 'abc$', b: '4' }).status, 'error');
  assert.equal(run('pythagoras', 'c', { a: '3', b: '' }).status, 'empty');
  assert.equal(val(run('pythagoras', 'c', { a: '3', b: '2+2' }), 'Hypotenusan c'), 5);   // uttryck går bra i fälten
});

test('rektangel, triangel, parallellogram, trapets', () => {
  const r = run('rektangel', 'r', { b: '3', h: '4' });
  assert.equal(val(r, 'Area'), 12); assert.equal(val(r, 'Omkrets'), 14); assert.equal(val(r, 'Diagonal'), 5);
  assert.equal(val(run('triangel', 'r', { b: '6', h: '4' }), 'Area'), 12);
  assert.equal(val(run('parallellogram', 'p', { b: '6', h: '4' }), 'Area'), 24);
  assert.equal(val(run('parallellogram', 't', { a: '3', b: '5', h: '2' }), 'Area'), 8);
});

test('cirkel från radie, diameter, omkrets och area ger samma svar', () => {
  for (const [mode, raw] of [['r', { r: '1' }], ['d', { d: '2' }], ['O', { O: '2*pi' }], ['A', { A: 'pi' }]]) {
    const r = run('cirkel', mode, raw);
    close(val(r, 'Radie r'), 1); close(val(r, 'Diameter d'), 2); close(val(r, 'Omkrets'), 2 * Math.PI); close(val(r, 'Area'), Math.PI);
  }
  assert.equal(run('cirkel', 'r', { r: '0' }).status, 'error');
});

test('volymer', () => {
  let r = run('volym', 'block', { l: '2', b: '3', h: '4' });
  assert.equal(val(r, 'Volym'), 24); assert.equal(val(r, 'Begränsningsarea'), 52);
  r = run('volym', 'kub', { s: '3' }); assert.equal(val(r, 'Volym'), 27); assert.equal(val(r, 'Begränsningsarea'), 54);
  r = run('volym', 'cylinder', { r: '1', h: '1' }); close(val(r, 'Volym'), Math.PI); close(val(r, 'Begränsningsarea'), 4 * Math.PI);
  r = run('volym', 'kon', { r: '3', h: '4' }); close(val(r, 'Volym'), 12 * Math.PI); assert.equal(val(r, 'Sidolängd'), 5); close(val(r, 'Begränsningsarea'), 24 * Math.PI);
  r = run('volym', 'klot', { r: '3' }); close(val(r, 'Volym'), 36 * Math.PI); close(val(r, 'Begränsningsarea'), 36 * Math.PI);
  assert.equal(val(run('volym', 'pyramid', { s: '3', h: '4' }), 'Volym'), 12);
});

test('avstånd och trigonometri', () => {
  let r = run('avstand', 'r', { x1: '0', y1: '0', x2: '3', y2: '4' });
  assert.equal(val(r, 'Avstånd d'), 5); assert.equal(val(r, 'Mittpunkt'), '(1,5 ; 2)');
  r = run('avstand', 'r', { x1: '-1', y1: '-1', x2: '2', y2: '3' }); assert.equal(val(r, 'Avstånd d'), 5);
  r = run('trigonometri', 'sidor', { a: '3', b: '4' });
  close(val(r, 'Vinkel A'), 36.86989765); close(val(r, 'Vinkel B'), 53.13010235); assert.equal(val(r, 'Hypotenusa c'), 5);
  r = run('trigonometri', 'c', { A: '30', c: '10' });
  close(val(r, 'Katet a'), 5); close(val(r, 'Katet b'), 8.660254038); assert.equal(val(r, 'Vinkel B'), 60);
  r = run('trigonometri', 'a', { A: '45', a: '1' });
  close(val(r, 'Katet b'), 1); close(val(r, 'Hypotenusa c'), Math.SQRT2);
  r = run('trigonometri', 'b', { A: '60', b: '2' });
  close(val(r, 'Katet a'), 2 * Math.sqrt(3)); close(val(r, 'Hypotenusa c'), 4);
  assert.match(run('trigonometri', 'c', { A: '90', c: '10' }).error, /mindre än 90/);
  assert.equal(run('trigonometri', 'c', { A: '0', c: '10' }).status, 'error');
});

test('procent', () => {
  assert.equal(val(run('procent', 'del', { p: '20', y: '150' }), 'Svar'), 30);
  assert.equal(val(run('procent', 'andel', { x: '30', y: '150' }), 'Andel'), 20);
  assert.equal(run('procent', 'andel', { x: '30', y: '0' }).status, 'error');
  let r = run('procent', 'andring', { a: '80', b: '100' });
  assert.equal(val(r, 'Ökning'), 25); assert.equal(val(r, 'Förändringsfaktor'), 1.25);
  r = run('procent', 'andring', { a: '100', b: '80' }); assert.equal(val(r, 'Minskning'), 20);
  close(val(run('procent', 'ny', { v: '200', p: '15' }), 'Nytt värde'), 230);
  close(val(run('procent', 'ny', { v: '200', p: '-10' }), 'Nytt värde'), 180);
  close(val(run('procent', 'ursprung', { n: '230', p: '15' }), 'Ursprungligt värde'), 200);
  assert.match(run('procent', 'ursprung', { n: '5', p: '-100' }).error, /100 %/);
});

test('medelvärde, median och typvärde', () => {
  let r = run('statistik', 'r', { list: '3 5 5 8 12' });
  assert.equal(val(r, 'Medelvärde'), 6.6); assert.equal(val(r, 'Median'), 5); assert.equal(val(r, 'Typvärde'), '5');
  assert.equal(val(r, 'Variationsbredd'), 9); assert.equal(val(r, 'Antal tal'), 5); assert.equal(val(r, 'Summa'), 33);
  r = run('statistik', 'r', { list: '1 2 3 4' });
  assert.equal(val(r, 'Median'), 2.5); assert.match(val(r, 'Typvärde'), /saknas/);
  r = run('statistik', 'r', { list: '2,5; 4; 4' });
  assert.equal(val(r, 'Medelvärde'), 3.5); assert.equal(val(r, 'Typvärde'), '4');
  r = run('statistik', 'r', { list: '1 1 2 2 3' }); assert.equal(val(r, 'Typvärde'), '1 och 2');
  r = run('statistik', 'r', { list: '10\n20\n30' }); assert.equal(val(r, 'Medelvärde'), 20);
  r = run('statistik', 'r', { list: '5' }); assert.equal(val(r, 'Median'), 5);
  r = run('statistik', 'r', { list: '-3 3' }); assert.equal(val(r, 'Medelvärde'), 0);
  assert.equal(run('statistik', 'r', { list: '1 2 hej' }).status, 'error');
  assert.equal(run('statistik', 'r', { list: '  ' }).status, 'empty');
});

test('hastighet och lutning', () => {
  assert.equal(val(run('hastighet', 's', { v: '60', t: '2,5' }), 'Sträcka s'), 150);
  assert.equal(val(run('hastighet', 'v', { s: '150', t: '2,5' }), 'Hastighet v'), 60);
  assert.equal(val(run('hastighet', 't', { s: '150', v: '60' }), 'Tid t'), 2.5);
  assert.equal(run('hastighet', 'v', { s: '10', t: '0' }).status, 'error');
  close(val(run('hastighet', 'kmh', { k: '36' }), 'Hastighet'), 10);
  close(val(run('hastighet', 'ms', { m: '10' }), 'Hastighet'), 36);
});

test('räta linjen', () => {
  let r = run('linje', 'punkter', { x1: '1', y1: '2', x2: '3', y2: '6' });
  assert.equal(val(r, 'Lutning k'), 2); assert.equal(val(r, 'm (skärning med y-axeln)'), 0); assert.equal(val(r, 'Linjens ekvation'), 'y = 2x');
  assert.equal(r.plot.expr, '2x');
  assert.equal(M.compile(r.plot.expr, {}).fn({ x: 5 }), 10);
  r = run('linje', 'punkter', { x1: '0', y1: '1', x2: '2', y2: '0' });
  assert.equal(val(r, 'Linjens ekvation'), 'y = −0,5x + 1');
  r = run('linje', 'punkter', { x1: '0', y1: '-4', x2: '1', y2: '-2' });
  assert.equal(val(r, 'Linjens ekvation'), 'y = 2x − 4');
  assert.match(run('linje', 'punkter', { x1: '2', y1: '1', x2: '2', y2: '5' }).error, /lodrätt/);
  assert.match(run('linje', 'punkter', { x1: '2', y1: '1', x2: '2', y2: '1' }).error, /samma punkt/);
  r = run('linje', 'varde', { k: '2', m: '-4', x: '5' });
  assert.equal(val(r, 'y'), 6); assert.equal(val(r, 'Nollställe (y = 0)'), 2);
  assert.equal(r.plot.expr, '2x − 4');
  assert.equal(M.compile(r.plot.expr, {}).fn({ x: 0 }), -4);
});

test('andragradsekvation', () => {
  let r = run('andragrad', 'pq', { p: '-3', q: '2' });
  assert.equal(val(r, 'x₁'), 1); assert.equal(val(r, 'x₂'), 2);
  r = run('andragrad', 'pq', { p: '0', q: '-9' });
  assert.equal(val(r, 'x₁'), -3); assert.equal(val(r, 'x₂'), 3);
  assert.equal(val(run('andragrad', 'pq', { p: '-2', q: '1' }), 'Lösning'), 1);
  assert.match(val(run('andragrad', 'pq', { p: '0', q: '4' }), 'Lösning'), /Inga reella/);
  r = run('andragrad', 'abc', { a: '2', b: '-4', c: '-6' });
  assert.equal(val(r, 'x₁'), -1); assert.equal(val(r, 'x₂'), 3);
  assert.equal(val(r, 'Parabelns extrempunkt'), '(1 ; −8)');
  assert.equal(run('andragrad', 'abc', { a: '0', b: '1', c: '1' }).status, 'error');
  assert.equal(r.plot.expr, '2x^2 − 4x − 6');
  const f = M.compile(r.plot.expr, {}).fn;
  assert.equal(f({ x: 3 }), 0); assert.equal(f({ x: 0 }), -6);
  assert.equal(run('andragrad', 'pq', { p: '-3', q: '2' }).plot.expr, 'x^2 − 3x + 2');
  assert.equal(run('andragrad', 'abc', { a: '-1', b: '0', c: '4' }).plot.expr, '−x^2 + 4');
});

test('formelkort ger aldrig NaN eller undefined i svaren', () => {
  const samples = { a: '3', b: '4', c: '5', h: '2', l: '2', r: '2', s: '3', d: '4', O: '10', A: '12', x: '3', y: '4', z: '5', p: '10', q: '2', v: '5', t: '2', k: '2', m: '1', n: '7', x1: '0', y1: '1', x2: '2', y2: '5', list: '1 2 3' };
  for (const f of M.FORMULAS) {
    for (const m of f.modes) {
      const raw = {};
      m.inputs.forEach((i) => { raw[i.id] = i.max ? '30' : samples[i.id]; });
      const r = M.runFormula(f, m.id, raw);
      assert.ok(r.status === 'ok' || r.status === 'error', f.id + '/' + m.id + ' gav ' + r.status);
      if (r.status === 'ok') {
        assert.ok(r.results.length && r.steps.length, f.id + '/' + m.id);
        r.results.forEach((x) => assert.ok(x.text !== undefined || Number.isFinite(x.value), f.id + '/' + m.id + ' ' + x.label));
        r.steps.forEach((s) => assert.ok(!/NaN|undefined|Infinity/.test(s), f.id + '/' + m.id + ': ' + s));
      }
    }
  }
});

console.log(n + ' tester körda' + (process.exitCode ? ', med fel' : ', alla gröna'));
