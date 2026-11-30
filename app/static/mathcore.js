/* Matteverktyget: räknekärnan.
 *
 * Tolkar uttryck som "3,5*2", "2x+1", "sin(30)", "√16" eller "f(x) = x^2 - 1" med en egen parser (ingen eval), räknar ut dem,
 * skriver ut tal med decimalkomma och innehåller formelkorten (Pythagoras, cirkel, procent ...). Ingen DOM här, så samma
 * fil körs både i webbläsaren (window.MathCore) och i Node (tests/js/mathcore.test.js). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MathCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  class MathError extends Error {}

  // ------------------------------------------------------------------ text -> tokens

  const SUPERSCRIPTS = { '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6, '⁷': 7, '⁸': 8, '⁹': 9 };
  const FUNCTIONS = {
    sin: [1, 1], cos: [1, 1], tan: [1, 1], asin: [1, 1], acos: [1, 1], atan: [1, 1],
    sqrt: [1, 1], abs: [1, 1], ln: [1, 1], log: [1, 1], exp: [1, 1],
    round: [1, 2], floor: [1, 1], ceil: [1, 1], min: [1, 99], max: [1, 99],
  };
  const WORDS = Object.keys(FUNCTIONS).concat(['ans', 'pi']).sort((a, b) => b.length - a.length);
  const CONSTANTS = { pi: Math.PI, e: Math.E };
  const RESERVED = new Set(Object.keys(FUNCTIONS).concat(['ans', 'pi', 'e']));

  /** Gör om det som barn skriver till det parsern förstår: decimalkomma, ×, ÷, :, π, √, ², tusentalsmellanrum. */
  function normalize(src) {
    let s = String(src).toLowerCase();
    s = s.replace(/[   ]/g, ' ');
    s = s.replace(/[−–—]/g, '-').replace(/[×·∙⋅]/g, '*').replace(/[÷:]/g, '/').replace(/\*\*/g, '^');
    s = s.replace(/π/g, ' pi ').replace(/√/g, ' sqrt ');
    s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]+/g, (m) => '^(' + Array.from(m).map((c) => SUPERSCRIPTS[c]).join('') + ')');
    s = s.replace(/[\[{]/g, '(').replace(/[\]}]/g, ')');
    s = s.replace(/(^|[^\d.])(\d{1,3}(?: \d{3})+)(?!\d)/g, (m, pre, digits) => pre + digits.replace(/ /g, ''));   // 1 000 000 -> 1000000
    s = s.replace(/(\d),(?=\d)/g, '$1.');                               // 3,5 är 3.5. "max(3, 5)" och ";" skiljer argument
    s = s.replace(/;/g, ',');
    return s.trim();
  }

  function tokenize(src) {
    const s = normalize(src);
    const out = [];
    let i = 0;
    while (i < s.length) {
      const c = s[i];
      if (c === ' ') { i++; continue; }
      if (/[0-9.]/.test(c)) {
        const m = /^(\d+(\.\d*)?|\.\d+)/.exec(s.slice(i));
        if (!m) throw new MathError('Jag förstår inte punkten "." här.');
        out.push({ k: 'num', v: parseFloat(m[0]), text: m[0] });
        i += m[0].length;
        continue;
      }
      if (/[a-z]/.test(c)) {
        const run = /^[a-z]+/.exec(s.slice(i))[0];
        let j = 0;
        while (j < run.length) {
          const w = WORDS.find((x) => run.startsWith(x, j));
          const id = w || run[j];
          out.push({ k: 'id', v: id, text: id });
          j += id.length;
        }
        i += run.length;
        continue;
      }
      if ('+-*/^%!(),=°'.includes(c)) { out.push({ k: c, v: c, text: c }); i++; continue; }
      throw new MathError('Jag förstår inte tecknet "' + c + '".');
    }
    return out;
  }

  // ------------------------------------------------------------------ tokens -> träd

  /** funcs: namn på egna funktioner (f, g ...) som får anropas med f(3). */
  function parse(src, opts) {
    const funcs = (opts && opts.funcs) || {};
    const toks = tokenize(src);
    if (!toks.length) throw new MathError('Skriv ett uttryck.');
    let p = 0;
    const peek = () => toks[p];
    const startsPrimary = (t) => t && (t.k === 'num' || t.k === 'id' || t.k === '(');
    const isFunc = (t) => t && t.k === 'id' && Object.prototype.hasOwnProperty.call(FUNCTIONS, t.v);

    function expr() {
      let a = term();
      while (peek() && (peek().k === '+' || peek().k === '-')) {
        const op = toks[p++].k;
        a = { t: 'bin', op, a, b: term() };
      }
      return a;
    }
    function term() {
      let a = unary();
      for (;;) {
        const t = peek();
        if (t && (t.k === '*' || t.k === '/')) { p++; a = { t: 'bin', op: t.k, a, b: unary() }; }
        else if (startsPrimary(t)) {
          const prev = toks[p - 1];
          if (prev.k === 'num' && t.k === 'num') throw new MathError('Det saknas ett räknesätt (+ − · ÷) mellan ' + prev.text + ' och ' + t.text + '.');
          a = { t: 'bin', op: '*', a, b: unary() };                                 // 2x, 3(x+1), (a+b)(a-b)
        }
        else return a;
      }
    }
    function unary() {
      const t = peek();
      if (t && t.k === '-') { p++; return { t: 'neg', a: unary() }; }
      if (t && t.k === '+') { p++; return unary(); }
      return power();
    }
    function power() {
      const base = postfix();
      if (peek() && peek().k === '^') { p++; return { t: 'bin', op: '^', a: base, b: unary() }; }   // 2^3^2 = 2^(3^2), 2^-1
      return base;
    }
    function postfix() {
      let a = primary();
      while (peek() && (peek().k === '%' || peek().k === '!' || peek().k === '°')) {
        const k = toks[p++].k;
        a = { t: k === '%' ? 'pct' : k === '!' ? 'fact' : 'deg', a };
      }
      return a;
    }
    function args() {
      const list = [];
      if (peek() && peek().k === ')') { p++; return list; }
      for (;;) {
        list.push(expr());
        const t = toks[p++];
        if (!t) throw new MathError('Det saknas en slutparentes ).');
        if (t.k === ')') return list;
        if (t.k !== ',') throw new MathError('Jag förstår inte "' + t.text + '" här. Skilj tal åt med ; (semikolon).');
      }
    }
    function funcArg() {          // sin 30, sinx, sin 2x: allt som sitter ihop utan räknesätt, men inte nästa funktion
      let a = power();
      while (startsPrimary(peek()) && !isFunc(peek())) a = { t: 'bin', op: '*', a, b: power() };
      return a;
    }
    function primary() {
      const t = toks[p++];
      if (!t) throw new MathError('Uttrycket verkar sluta för tidigt. Det saknas något i slutet.');
      if (t.k === 'num') return { t: 'num', v: t.v };
      if (t.k === '(') {
        const inner = expr();
        const close = toks[p++];
        if (!close) throw new MathError('Det saknas en slutparentes ).');
        if (close.k !== ')') throw new MathError('Jag förstår inte "' + close.text + '" här. Det borde vara en slutparentes ).');
        return inner;
      }
      if (t.k === 'id') {
        if (isFunc(t)) {
          if (peek() && peek().k === '(') { p++; return { t: 'call', n: t.v, args: args() }; }
          if (!startsPrimary(peek())) throw new MathError(t.v + ' måste följas av ett tal, till exempel ' + t.v + '(2).');
          return { t: 'call', n: t.v, args: [funcArg()] };
        }
        if (funcs[t.v] && peek() && peek().k === '(') { p++; return { t: 'call', n: t.v, args: args(), user: true }; }
        return { t: 'var', n: t.v };
      }
      if (t.k === ')') throw new MathError('Det finns en slutparentes ) för mycket.');
      if (t.k === '=') throw new MathError('Tecknet = kan bara användas så här: x = 5 eller f(x) = 2x + 1.');
      throw new MathError('Jag förstår inte "' + t.text + '" här. Det saknas ett tal före eller efter.');
    }

    const tree = expr();
    if (p < toks.length) {
      const t = toks[p];
      if (t.k === ')') throw new MathError('Det finns en slutparentes ) för mycket.');
      if (t.k === '=') throw new MathError('Jag kan inte lösa ekvationer. Skriv ett värde i taget, till exempel x = 2.');
      throw new MathError('Jag förstår inte "' + t.text + '" här.');
    }
    return tree;
  }

  /** Alla variabler som uttrycket använder (utom pi, e och ans), i den ordning de dyker upp. */
  function freeVars(tree) {
    const found = [];
    (function walk(n) {
      if (!n) return;
      if (n.t === 'var') { if (!(n.n in CONSTANTS) && n.n !== 'ans' && !found.includes(n.n)) found.push(n.n); }
      else if (n.t === 'call') n.args.forEach(walk);
      else { walk(n.a); walk(n.b); }
    })(tree);
    return found;
  }

  // ------------------------------------------------------------------ träd -> funktion

  const fail = (strict, msg) => { if (strict) throw new MathError(msg); return NaN; };

  const SIN30 = [0, 0.5, Math.sqrt(3) / 2, 1, Math.sqrt(3) / 2, 0.5, 0, -0.5, -Math.sqrt(3) / 2, -1, -Math.sqrt(3) / 2, -0.5];
  function sinD(d) {                                        // exakta värden för 0°, 30°, 60°, 90° ... så att sin(30) blir 0,5
    const r = ((d % 360) + 360) % 360;
    if (r % 30 === 0) return SIN30[r / 30];
    return Math.sin(d * Math.PI / 180);
  }
  function sinR(x) { const r = Math.sin(x); return Math.abs(r) < 1e-12 && Math.abs(x) > 1e-3 ? 0 : r; }

  function trig(angle) {
    const deg = angle === 'deg';
    const sin = deg ? sinD : sinR;
    const cos = deg ? (x) => sinD(x + 90) : (x) => { const r = Math.cos(x); return Math.abs(r) < 1e-12 ? 0 : r; };
    const toOut = deg ? (r) => r * 180 / Math.PI : (r) => r;
    return { sin, cos, toOut };
  }

  function fact(n, strict) {
    if (!Number.isInteger(n) || n < 0 || n > 170) return fail(strict, 'Fakultet (!) går bara att räkna ut för heltal från 0 till 170.');
    let r = 1;
    for (let i = 2; i <= n; i++) r *= i;
    return r;
  }

  function pow(a, b) {
    if (a < 0 && !Number.isInteger(b)) {
      const inv = 1 / b;                                   // (-8)^(1/3) = -2: udda rötter går bra
      if (Math.abs(inv - Math.round(inv)) < 1e-12 && Math.round(inv) % 2 !== 0) return -Math.pow(-a, b);
    }
    return Math.pow(a, b);
  }

  /** Bygger en funktion fn(vars) av ett träd. strict: kasta fel med förklaring (räknaren). Annars NaN (grafen ritar glapp). */
  function build(tree, o) {
    const strict = !!o.strict;
    const tr = trig(o.angle === 'rad' ? 'rad' : 'deg');
    const userFuncs = o.funcs || {};
    const getAns = o.ans || (() => null);

    function node(n) {
      switch (n.t) {
        case 'num': { const v = n.v; return () => v; }
        case 'var': {
          const name = n.n;
          if (name in CONSTANTS) { const v = CONSTANTS[name]; return () => v; }
          if (name === 'ans') return () => {
            const a = getAns();
            if (a === null || a === undefined) throw new MathError('Det finns inget tidigare svar än.');
            return a;
          };
          return (vars) => {
            const v = vars[name];
            if (v === undefined) throw new MathError(name + ' har inget värde än. Skriv till exempel ' + name + ' = 3 först.');
            return v;
          };
        }
        case 'neg': { const a = node(n.a); return (v) => -a(v); }
        case 'pct': { const a = node(n.a); return (v) => a(v) / 100; }
        case 'deg': { const a = node(n.a); return o.angle === 'rad' ? (v) => a(v) * Math.PI / 180 : a; }
        case 'fact': { const a = node(n.a); return (v) => fact(a(v), strict); }
        case 'bin': {
          const a = node(n.a), b = node(n.b);
          switch (n.op) {
            case '+': return (v) => a(v) + b(v);
            case '-': return (v) => a(v) - b(v);
            case '*': return (v) => a(v) * b(v);
            case '/': return (v) => { const d = b(v), x = a(v); return d === 0 ? fail(strict, 'Man kan inte dela med noll.') : x / d; };
            default: return (v) => {
              const x = a(v), y = b(v), r = pow(x, y);
              if (strict && Number.isNaN(r)) throw new MathError('Det går inte att räkna ut ett negativt tal upphöjt till ett bråk.');
              if (strict && x === 0 && y < 0) throw new MathError('Man kan inte dela med noll.');
              return r;
            };
          }
        }
        case 'call': return call(n);
        default: throw new MathError('Okänt uttryck.');
      }
    }

    function call(n) {
      const args = n.args.map(node);
      if (n.user) {
        return (v) => {
          const def = userFuncs[n.n];
          if (args.length !== def.params.length) {
            throw new MathError(n.n + '(' + def.params.join('; ') + ') vill ha ' + def.params.length + (def.params.length === 1 ? ' tal' : ' tal, skilda med ;') + '.');
          }
          const scope = Object.assign({}, v);
          def.params.forEach((pn, i) => { scope[pn] = args[i](v); });
          try { return def.fn(scope); }
          catch (err) { if (err instanceof RangeError) throw new MathError('Funktionerna hänvisar till varandra i en ring.'); throw err; }
        };
      }
      const [min, max] = FUNCTIONS[n.n];
      if (args.length < min || args.length > max) {
        throw new MathError(n.n + (max === 1 ? ' vill ha ett tal i parentes, till exempel ' + n.n + '(2).' : ' fick fel antal tal.'));
      }
      const a0 = args[0];
      switch (n.n) {
        case 'sin': return (v) => tr.sin(a0(v));
        case 'cos': return (v) => tr.cos(a0(v));
        case 'tan': return (v) => {
          const x = a0(v), c = tr.cos(x);
          return c === 0 ? fail(strict, 'tan finns inte för den vinkeln (det blir division med noll).') : tr.sin(x) / c;
        };
        case 'asin': return (v) => { const x = a0(v); return Math.abs(x) > 1 ? fail(strict, 'asin går bara att räkna ut för tal mellan −1 och 1.') : tr.toOut(Math.asin(x)); };
        case 'acos': return (v) => { const x = a0(v); return Math.abs(x) > 1 ? fail(strict, 'acos går bara att räkna ut för tal mellan −1 och 1.') : tr.toOut(Math.acos(x)); };
        case 'atan': return (v) => tr.toOut(Math.atan(a0(v)));
        case 'sqrt': return (v) => { const x = a0(v); return x < 0 ? fail(strict, 'Roten ur ett negativt tal finns inte bland vanliga tal.') : Math.sqrt(x); };
        case 'abs': return (v) => Math.abs(a0(v));
        case 'ln': return (v) => { const x = a0(v); return x <= 0 ? fail(strict, 'ln finns bara för tal större än 0.') : Math.log(x); };
        case 'log': return (v) => { const x = a0(v); return x <= 0 ? fail(strict, 'log finns bara för tal större än 0.') : Math.log10(x); };
        case 'exp': return (v) => Math.exp(a0(v));
        case 'floor': return (v) => Math.floor(a0(v));
        case 'ceil': return (v) => Math.ceil(a0(v));
        case 'round': return (v) => {
          const x = a0(v), d = args[1] ? Math.round(args[1](v)) : 0;
          if (d < 0 || d > 15) return fail(strict, 'round(tal; decimaler) vill ha mellan 0 och 15 decimaler.');
          return Number(Math.round(Number(x + 'e' + d)) + 'e-' + d);
        };
        case 'min': return (v) => Math.min(...args.map((f) => f(v)));
        default: return (v) => Math.max(...args.map((f) => f(v)));
      }
    }

    return node(tree);
  }

  /** Kompilerar ett uttryck. Returnerar { fn(vars), vars: [namn] } eller kastar MathError. */
  function compile(src, opts) {
    const o = opts || {};
    const tree = parse(src, { funcs: o.funcs });
    return { fn: build(tree, o), vars: freeVars(tree), tree };
  }

  /** Räknar ut ett uttryck och kontrollerar att svaret är ett riktigt tal. */
  function evaluate(src, opts) {
    const o = Object.assign({ strict: true, angle: 'deg' }, opts || {});
    const c = compile(src, o);
    let r;
    try { r = c.fn(o.vars || {}); }
    catch (err) { if (err instanceof RangeError) throw new MathError('Det gick inte att räkna ut. Uttrycket hänvisar till sig självt.'); throw err; }
    if (Number.isNaN(r)) throw new MathError('Det går inte att räkna ut.');
    if (!Number.isFinite(r)) throw new MathError('Talet blir för stort.');
    return r;
  }

  // ------------------------------------------------------------------ räknaren (variabler och egna funktioner)

  function createEnv(angle) { return { vars: {}, funcs: {}, ans: null, angle: angle || 'deg' }; }

  const DEF_FUNC = /^\s*([a-z])\s*\(\s*([a-z](?:\s*[,;]\s*[a-z])*)\s*\)\s*=(?!=)\s*(.*)$/i;
  const DEF_VAR = /^\s*([a-z]+)\s*=(?!=)\s*(.*)$/i;

  function checkName(name) {
    if (RESERVED.has(name)) throw new MathError(name === 'e' ? 'e är talet 2,718… och kan inte ändras. Välj en annan bokstav.' : name + ' är redan ett ord i räknaren.');
  }

  /** Kör en rad: "x = 3", "f(x) = 2x+1" eller ett uttryck. Returnerar { kind: 'set'|'def'|'value', ... } eller kastar MathError. */
  function run(env, line) {
    const text = normalize(line);
    if (!text) throw new MathError('Skriv ett uttryck.');
    const opts = { strict: true, angle: env.angle, vars: env.vars, funcs: env.funcs, ans: () => env.ans };
    let m = DEF_FUNC.exec(text);
    if (m) {
      const name = m[1], params = m[2].split(/[,;]/).map((x) => x.trim());
      checkName(name);
      if (!m[3].trim()) throw new MathError('Skriv vad ' + name + '(' + params.join('; ') + ') ska vara lika med.');
      if (new Set(params).size !== params.length) throw new MathError('Parametrarna måste heta olika.');
      params.forEach(checkName);
      const c = compile(m[3], { strict: true, angle: env.angle, funcs: env.funcs, ans: () => env.ans });
      const unknown = c.vars.filter((v) => !params.includes(v) && env.vars[v] === undefined);
      if (unknown.length) throw new MathError(unknown[0] + ' har inget värde än. Skriv till exempel ' + unknown[0] + ' = 3 först, eller använd ' + unknown[0] + ' som parameter.');
      env.funcs[name] = { params, fn: c.fn, src: m[3].trim() };
      return { kind: 'def', name, params, text: name + '(' + params.join('; ') + ') = ' + m[3].trim() };
    }
    m = DEF_VAR.exec(text);
    if (m) {
      if (m[1].length > 1 && !RESERVED.has(m[1])) throw new MathError('Variabler heter en enda bokstav, till exempel r = 5. Då kan du skriva 2r och πr².');
      checkName(m[1]);
      if (!m[2].trim()) throw new MathError('Skriv ett tal efter =, till exempel ' + m[1] + ' = 5.');
      const value = evaluate(m[2], opts);
      env.vars[m[1]] = value;
      return { kind: 'set', name: m[1], value };
    }
    const value = evaluate(text, opts);
    env.ans = value;
    return { kind: 'value', value };
  }

  // ------------------------------------------------------------------ siffror på svenska

  /** Tal som text med decimalkomma. dec = antal decimaler, annars max 10 gällande siffror utan onödiga nollor. */
  function fmt(x, dec) {
    if (x === null || x === undefined || x === '') return '';
    if (Number.isNaN(x)) return 'ej definierat';
    if (!Number.isFinite(x)) return x > 0 ? '∞' : '−∞';
    const sci = (v, digits) => {
      const [m, e] = v.toExponential(digits).split('e');
      return m.replace(/\.?0+$/, '').replace('.', ',').replace('-', '−') + '·10^' + parseInt(e, 10);
    };
    let s;
    const a = Math.abs(x);
    if (dec !== null && dec !== undefined && dec !== 'auto') {
      if (a >= 1e21) return sci(x, 9);
      s = x.toFixed(dec);
      if (Number(s) === 0) s = s.replace('-', '');
    } else {
      if (x === 0) return '0';
      if (a >= 1e15 || a < 1e-9) return sci(x, 9);
      if (Number.isInteger(x)) s = String(x);
      else {
        const r = Number(x.toPrecision(10));
        s = /e/.test(String(r)) ? r.toFixed(Math.min(20, 9 - Math.floor(Math.log10(a)))).replace(/\.?0+$/, '') : String(r);
      }
    }
    return s.replace('.', ',').replace('-', '−');
  }

  /** Kortare form för uträkningarna ("3,14159"). */
  function short(x) {
    if (!Number.isFinite(x)) return fmt(x);
    return fmt(Number.isInteger(x) ? x : Number(x.toPrecision(6)));
  }

  // ------------------------------------------------------------------ formelkort

  const sq = (x) => x * x;
  const near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
  const R = (label, value, suffix) => ({ label, value, suffix: suffix || '' });
  const T = (label, text) => ({ label, text });
  const s = short;
  const PLOT = (expr) => ({ expr });

  const lenInputs = (...ids) => ids.map(([id, label]) => ({ id, label, min: 'pos' }));

  const FORMULAS = [
    {
      id: 'pythagoras', group: 'Geometri', title: 'Pythagoras sats', figure: 'triangle',
      blurb: 'I en rätvinklig triangel är a² + b² = c², där c är hypotenusan (den längsta sidan, mitt emot den räta vinkeln).',
      modes: [
        { id: 'c', label: 'Hitta hypotenusan c', inputs: lenInputs(['a', 'Katet a'], ['b', 'Katet b']),
          compute: (v) => {
            const c = Math.sqrt(sq(v.a) + sq(v.b));
            return { results: [R('Hypotenusan c', c)], figure: { a: v.a, b: v.b, c, unknown: 'c' },
              steps: ['c² = a² + b²', 'c² = ' + s(v.a) + '² + ' + s(v.b) + '² = ' + s(sq(v.a)) + ' + ' + s(sq(v.b)) + ' = ' + s(sq(v.a) + sq(v.b)),
                'c = √' + s(sq(v.a) + sq(v.b)) + ' = ' + s(c)] };
          } },
        { id: 'a', label: 'Hitta en katet', inputs: lenInputs(['c', 'Hypotenusan c'], ['b', 'Den andra kateten b']),
          compute: (v) => {
            if (v.c <= v.b) return { error: 'Hypotenusan c är den längsta sidan, så den måste vara större än den andra kateten.' };
            const a = Math.sqrt(sq(v.c) - sq(v.b));
            return { results: [R('Katet a', a)], figure: { a, b: v.b, c: v.c, unknown: 'a' },
              steps: ['a² = c² − b²', 'a² = ' + s(v.c) + '² − ' + s(v.b) + '² = ' + s(sq(v.c)) + ' − ' + s(sq(v.b)) + ' = ' + s(sq(v.c) - sq(v.b)),
                'a = √' + s(sq(v.c) - sq(v.b)) + ' = ' + s(a)] };
          } },
        { id: 'check', label: 'Är triangeln rätvinklig?', inputs: lenInputs(['x', 'Sida 1'], ['y', 'Sida 2'], ['z', 'Sida 3']),
          compute: (v) => {
            const [a, b, c] = [v.x, v.y, v.z].sort((p, q) => p - q);
            if (a + b <= c) return { error: 'Det går inte att bilda en triangel av de här sidorna: de två korta sidorna ihop måste vara längre än den längsta.' };
            const left = sq(a) + sq(b), right = sq(c);
            const ok = near(left, right);
            return { results: [T('Rätvinklig?', ok ? 'Ja' : 'Nej')], figure: ok ? { a, b, c } : null,
              steps: ['Den längsta sidan är c = ' + s(c), s(a) + '² + ' + s(b) + '² = ' + s(sq(a)) + ' + ' + s(sq(b)) + ' = ' + s(left),
                s(c) + '² = ' + s(right),
                ok ? 'Det blev lika, så triangeln är rätvinklig.' : 'Det blev inte lika, så triangeln är inte rätvinklig.'] };
          } },
      ],
    },
    {
      id: 'rektangel', group: 'Geometri', title: 'Rektangel', blurb: 'Area = bredd · höjd. Omkrets = 2 · (bredd + höjd).',
      modes: [{ id: 'r', inputs: lenInputs(['b', 'Bredd'], ['h', 'Höjd']),
        compute: (v) => ({ results: [R('Area', v.b * v.h), R('Omkrets', 2 * (v.b + v.h)), R('Diagonal', Math.sqrt(sq(v.b) + sq(v.h)))],
          steps: ['Area = b · h = ' + s(v.b) + ' · ' + s(v.h) + ' = ' + s(v.b * v.h),
            'Omkrets = 2 · (b + h) = 2 · (' + s(v.b) + ' + ' + s(v.h) + ') = ' + s(2 * (v.b + v.h)),
            'Diagonal = √(b² + h²) = √(' + s(sq(v.b)) + ' + ' + s(sq(v.h)) + ') = ' + s(Math.sqrt(sq(v.b) + sq(v.h)))] }) }],
    },
    {
      id: 'triangel', group: 'Geometri', title: 'Triangel (area)', blurb: 'Area = bas · höjd ÷ 2. Höjden är vinkelrät mot basen.',
      modes: [{ id: 'r', inputs: lenInputs(['b', 'Bas'], ['h', 'Höjd']),
        compute: (v) => ({ results: [R('Area', v.b * v.h / 2)], steps: ['Area = b · h ÷ 2 = ' + s(v.b) + ' · ' + s(v.h) + ' ÷ 2 = ' + s(v.b * v.h / 2)] }) }],
    },
    {
      id: 'parallellogram', group: 'Geometri', title: 'Parallellogram och trapets',
      blurb: 'Parallellogram: area = bas · höjd. Trapets: area = (a + b) · höjd ÷ 2, där a och b är de parallella sidorna.',
      modes: [
        { id: 'p', label: 'Parallellogram', inputs: lenInputs(['b', 'Bas'], ['h', 'Höjd']),
          compute: (v) => ({ results: [R('Area', v.b * v.h)], steps: ['Area = b · h = ' + s(v.b) + ' · ' + s(v.h) + ' = ' + s(v.b * v.h)] }) },
        { id: 't', label: 'Trapets', inputs: lenInputs(['a', 'Parallell sida a'], ['b', 'Parallell sida b'], ['h', 'Höjd']),
          compute: (v) => ({ results: [R('Area', (v.a + v.b) * v.h / 2)],
            steps: ['Area = (a + b) · h ÷ 2 = (' + s(v.a) + ' + ' + s(v.b) + ') · ' + s(v.h) + ' ÷ 2 = ' + s((v.a + v.b) * v.h / 2)] }) },
      ],
    },
    {
      id: 'cirkel', group: 'Geometri', title: 'Cirkel', blurb: 'Omkrets = 2 · π · r. Area = π · r². Diametern d = 2 · r.',
      modes: ['r', 'd', 'O', 'A'].map((k) => ({
        id: k, label: { r: 'Jag har radien', d: 'Jag har diametern', O: 'Jag har omkretsen', A: 'Jag har arean' }[k],
        inputs: lenInputs([k, { r: 'Radie r', d: 'Diameter d', O: 'Omkrets', A: 'Area' }[k]]),
        compute: (v) => {
          const r = { r: v.r, d: v.d / 2, O: v.O / (2 * Math.PI), A: Math.sqrt(v.A / Math.PI) }[k];
          const first = { r: [], d: ['r = d ÷ 2 = ' + s(v.d) + ' ÷ 2 = ' + s(r)], O: ['r = O ÷ (2 · π) = ' + s(v.O) + ' ÷ ' + s(2 * Math.PI) + ' = ' + s(r)],
            A: ['r = √(A ÷ π) = √(' + s(v.A) + ' ÷ ' + s(Math.PI) + ') = ' + s(r)] }[k];
          return { results: [R('Radie r', r), R('Diameter d', 2 * r), R('Omkrets', 2 * Math.PI * r), R('Area', Math.PI * sq(r))],
            steps: first.concat(['Omkrets = 2 · π · r = 2 · ' + s(Math.PI) + ' · ' + s(r) + ' = ' + s(2 * Math.PI * r),
              'Area = π · r² = ' + s(Math.PI) + ' · ' + s(sq(r)) + ' = ' + s(Math.PI * sq(r))]) };
        } })),
    },
    {
      id: 'volym', group: 'Geometri', title: 'Volym och begränsningsarea', blurb: 'Volymen säger hur mycket en kropp rymmer. Begränsningsarean är ytan runt om.',
      modes: [
        { id: 'block', label: 'Rätblock', inputs: lenInputs(['l', 'Längd'], ['b', 'Bredd'], ['h', 'Höjd']),
          compute: (v) => ({ results: [R('Volym', v.l * v.b * v.h), R('Begränsningsarea', 2 * (v.l * v.b + v.l * v.h + v.b * v.h))],
            steps: ['Volym = l · b · h = ' + s(v.l) + ' · ' + s(v.b) + ' · ' + s(v.h) + ' = ' + s(v.l * v.b * v.h),
              'Area = 2 · (l·b + l·h + b·h) = ' + s(2 * (v.l * v.b + v.l * v.h + v.b * v.h))] }) },
        { id: 'kub', label: 'Kub', inputs: lenInputs(['s', 'Sida']),
          compute: (v) => ({ results: [R('Volym', v.s ** 3), R('Begränsningsarea', 6 * sq(v.s))],
            steps: ['Volym = s³ = ' + s(v.s) + '³ = ' + s(v.s ** 3), 'Area = 6 · s² = 6 · ' + s(sq(v.s)) + ' = ' + s(6 * sq(v.s))] }) },
        { id: 'cylinder', label: 'Cylinder', inputs: lenInputs(['r', 'Radie r'], ['h', 'Höjd']),
          compute: (v) => ({ results: [R('Volym', Math.PI * sq(v.r) * v.h), R('Begränsningsarea', 2 * Math.PI * sq(v.r) + 2 * Math.PI * v.r * v.h)],
            steps: ['Volym = π · r² · h = ' + s(Math.PI) + ' · ' + s(sq(v.r)) + ' · ' + s(v.h) + ' = ' + s(Math.PI * sq(v.r) * v.h),
              'Area = 2 · π · r² + 2 · π · r · h = ' + s(2 * Math.PI * sq(v.r)) + ' + ' + s(2 * Math.PI * v.r * v.h) + ' = ' + s(2 * Math.PI * sq(v.r) + 2 * Math.PI * v.r * v.h)] }) },
        { id: 'kon', label: 'Kon', inputs: lenInputs(['r', 'Radie r'], ['h', 'Höjd']),
          compute: (v) => {
            const side = Math.sqrt(sq(v.r) + sq(v.h));
            return { results: [R('Volym', Math.PI * sq(v.r) * v.h / 3), R('Sidolängd', side), R('Begränsningsarea', Math.PI * sq(v.r) + Math.PI * v.r * side)],
              steps: ['Volym = π · r² · h ÷ 3 = ' + s(Math.PI) + ' · ' + s(sq(v.r)) + ' · ' + s(v.h) + ' ÷ 3 = ' + s(Math.PI * sq(v.r) * v.h / 3),
                'Sidolängd s = √(r² + h²) = ' + s(side), 'Area = π · r² + π · r · s = ' + s(Math.PI * sq(v.r) + Math.PI * v.r * side)] };
          } },
        { id: 'klot', label: 'Klot', inputs: lenInputs(['r', 'Radie r']),
          compute: (v) => ({ results: [R('Volym', 4 * Math.PI * v.r ** 3 / 3), R('Begränsningsarea', 4 * Math.PI * sq(v.r))],
            steps: ['Volym = 4 · π · r³ ÷ 3 = 4 · ' + s(Math.PI) + ' · ' + s(v.r ** 3) + ' ÷ 3 = ' + s(4 * Math.PI * v.r ** 3 / 3),
              'Area = 4 · π · r² = 4 · ' + s(Math.PI) + ' · ' + s(sq(v.r)) + ' = ' + s(4 * Math.PI * sq(v.r))] }) },
        { id: 'pyramid', label: 'Pyramid (kvadratisk bas)', inputs: lenInputs(['s', 'Basens sida'], ['h', 'Höjd']),
          compute: (v) => ({ results: [R('Volym', sq(v.s) * v.h / 3)], steps: ['Volym = bas · h ÷ 3 = s² · h ÷ 3 = ' + s(sq(v.s)) + ' · ' + s(v.h) + ' ÷ 3 = ' + s(sq(v.s) * v.h / 3)] }) },
      ],
    },
    {
      id: 'avstand', group: 'Geometri', title: 'Avstånd mellan två punkter', blurb: 'Avståndet är d = √((x₂ − x₁)² + (y₂ − y₁)²). Det är Pythagoras sats i ett koordinatsystem.',
      modes: [{ id: 'r', inputs: [['x1', 'x₁'], ['y1', 'y₁'], ['x2', 'x₂'], ['y2', 'y₂']].map(([id, label]) => ({ id, label })),
        compute: (v) => {
          const dx = v.x2 - v.x1, dy = v.y2 - v.y1, d = Math.sqrt(sq(dx) + sq(dy));
          return { results: [R('Avstånd d', d), T('Mittpunkt', '(' + fmt((v.x1 + v.x2) / 2) + ' ; ' + fmt((v.y1 + v.y2) / 2) + ')')],
            steps: ['Δx = ' + s(v.x2) + ' − ' + s(v.x1) + ' = ' + s(dx) + ', Δy = ' + s(v.y2) + ' − ' + s(v.y1) + ' = ' + s(dy),
              'd = √(Δx² + Δy²) = √(' + s(sq(dx)) + ' + ' + s(sq(dy)) + ') = ' + s(d)] };
        } }],
    },
    {
      id: 'trigonometri', group: 'Geometri', title: 'Trigonometri (rätvinklig triangel)', figure: 'triangle',
      blurb: 'sin A = a ÷ c, cos A = b ÷ c och tan A = a ÷ b. A är vinkeln mitt emot katet a. Vinklarna är i grader.',
      modes: [
        { id: 'sidor', label: 'Jag har två kateter', inputs: lenInputs(['a', 'Katet a (mitt emot A)'], ['b', 'Katet b (vid A)']),
          compute: (v) => {
            const A = Math.atan(v.a / v.b) * 180 / Math.PI, c = Math.sqrt(sq(v.a) + sq(v.b));
            return { results: [R('Vinkel A', A, '°'), R('Vinkel B', 90 - A, '°'), R('Hypotenusa c', c)], figure: { a: v.a, b: v.b, c, A, B: 90 - A },
              steps: ['tan A = a ÷ b = ' + s(v.a) + ' ÷ ' + s(v.b) + ' = ' + s(v.a / v.b), 'A = tan⁻¹(' + s(v.a / v.b) + ') = ' + s(A) + '°',
                'B = 90° − A = ' + s(90 - A) + '°', 'c = √(a² + b²) = ' + s(c)] };
          } },
        { id: 'a', label: 'Jag har vinkeln A och katet a', inputs: [{ id: 'A', label: 'Vinkel A (grader)', min: 'pos', max: 90 }, { id: 'a', label: 'Katet a', min: 'pos' }],
          compute: (v) => tri(v.A, 'a', v.a) },
        { id: 'b', label: 'Jag har vinkeln A och katet b', inputs: [{ id: 'A', label: 'Vinkel A (grader)', min: 'pos', max: 90 }, { id: 'b', label: 'Katet b', min: 'pos' }],
          compute: (v) => tri(v.A, 'b', v.b) },
        { id: 'c', label: 'Jag har vinkeln A och hypotenusan c', inputs: [{ id: 'A', label: 'Vinkel A (grader)', min: 'pos', max: 90 }, { id: 'c', label: 'Hypotenusa c', min: 'pos' }],
          compute: (v) => tri(v.A, 'c', v.c) },
      ],
    },
    {
      id: 'procent', group: 'Tal och statistik', title: 'Procent', blurb: 'Procent betyder hundradel. 25 % är 25 ÷ 100 = 0,25.',
      modes: [
        { id: 'del', label: 'Hur mycket är p % av ett tal?', inputs: [{ id: 'p', label: 'Procent (%)' }, { id: 'y', label: 'Talet' }],
          compute: (v) => ({ results: [R('Svar', v.p / 100 * v.y)], steps: [s(v.p) + ' % = ' + s(v.p) + ' ÷ 100 = ' + s(v.p / 100), s(v.p / 100) + ' · ' + s(v.y) + ' = ' + s(v.p / 100 * v.y)] }) },
        { id: 'andel', label: 'Hur många procent är x av y?', inputs: [{ id: 'x', label: 'Delen x' }, { id: 'y', label: 'Det hela y', min: 'nonzero' }],
          compute: (v) => ({ results: [R('Andel', v.x / v.y * 100, ' %')], steps: ['Andel = x ÷ y = ' + s(v.x) + ' ÷ ' + s(v.y) + ' = ' + s(v.x / v.y), s(v.x / v.y) + ' · 100 = ' + s(v.x / v.y * 100) + ' %'] }) },
        { id: 'andring', label: 'Förändring i procent', inputs: [{ id: 'a', label: 'Från (gammalt värde)', min: 'nonzero' }, { id: 'b', label: 'Till (nytt värde)' }],
          compute: (v) => {
            const ch = (v.b - v.a) / v.a * 100;
            return { results: [R(ch >= 0 ? 'Ökning' : 'Minskning', Math.abs(ch), ' %'), R('Förändringsfaktor', v.b / v.a)],
              steps: ['Förändring = (nytt − gammalt) ÷ gammalt = (' + s(v.b) + ' − ' + s(v.a) + ') ÷ ' + s(v.a) + ' = ' + s((v.b - v.a) / v.a),
                s((v.b - v.a) / v.a) + ' · 100 = ' + s(ch) + ' %'] };
          } },
        { id: 'ny', label: 'Öka eller minska med p %', inputs: [{ id: 'v', label: 'Värdet' }, { id: 'p', label: 'Procent (minus för att minska)' }],
          compute: (v) => {
            const f = 1 + v.p / 100;
            return { results: [R('Nytt värde', v.v * f), R('Förändringsfaktor', f)],
              steps: ['Förändringsfaktor = 1 + ' + s(v.p) + ' ÷ 100 = ' + s(f), s(v.v) + ' · ' + s(f) + ' = ' + s(v.v * f)] };
          } },
        { id: 'ursprung', label: 'Vad var det ursprungliga värdet?', inputs: [{ id: 'n', label: 'Nytt värde' }, { id: 'p', label: 'Förändring i procent (minus om det minskade)' }],
          compute: (v) => {
            const f = 1 + v.p / 100;
            if (f === 0) return { error: 'Det går inte att gå tillbaka från en minskning på 100 %.' };
            return { results: [R('Ursprungligt värde', v.n / f)], steps: ['Förändringsfaktor = 1 + ' + s(v.p) + ' ÷ 100 = ' + s(f), 'Ursprungligt = nytt ÷ faktor = ' + s(v.n) + ' ÷ ' + s(f) + ' = ' + s(v.n / f)] };
          } },
      ],
    },
    {
      id: 'statistik', group: 'Tal och statistik', title: 'Medelvärde, median och typvärde',
      blurb: 'Skriv talen med mellanrum eller semikolon mellan, till exempel 3 5 5 8 12 eller 2,5; 4; 4.',
      modes: [{ id: 'r', inputs: [{ id: 'list', label: 'Talen', type: 'list' }],
        compute: (v) => {
          const xs = v.list, n = xs.length, sorted = xs.slice().sort((p, q) => p - q), sum = xs.reduce((p, q) => p + q, 0);
          const median = n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
          const counts = new Map();
          xs.forEach((x) => counts.set(x, (counts.get(x) || 0) + 1));
          const top = Math.max(...counts.values());
          const modes = top > 1 ? Array.from(counts).filter(([, c]) => c === top).map(([x]) => x).sort((p, q) => p - q) : [];
          return { results: [R('Antal tal', n), R('Summa', sum), R('Medelvärde', sum / n), R('Median', median),
            modes.length ? T('Typvärde', modes.map((x) => fmt(x)).join(' och ')) : T('Typvärde', 'saknas (alla tal är olika)'),
            R('Minsta', sorted[0]), R('Största', sorted[n - 1]), R('Variationsbredd', sorted[n - 1] - sorted[0])],
            steps: ['Medelvärde = summan ÷ antalet = ' + s(sum) + ' ÷ ' + n + ' = ' + s(sum / n),
              'Talen i storleksordning: ' + sorted.map((x) => fmt(x)).join('  '),
              'Median = ' + (n % 2 ? 'talet i mitten = ' : 'medelvärdet av de två i mitten = ') + s(median),
              'Variationsbredd = största − minsta = ' + s(sorted[n - 1]) + ' − ' + s(sorted[0]) + ' = ' + s(sorted[n - 1] - sorted[0])] };
        } }],
    },
    {
      id: 'hastighet', group: 'Samband', title: 'Hastighet, sträcka och tid', blurb: 'Sträcka = hastighet · tid. Använd samma enheter, till exempel km, km/h och timmar.',
      modes: [
        { id: 's', label: 'Hitta sträckan', inputs: [{ id: 'v', label: 'Hastighet v', min: 'nonneg' }, { id: 't', label: 'Tid t', min: 'nonneg' }],
          compute: (v) => ({ results: [R('Sträcka s', v.v * v.t)], steps: ['s = v · t = ' + s(v.v) + ' · ' + s(v.t) + ' = ' + s(v.v * v.t)] }) },
        { id: 'v', label: 'Hitta hastigheten', inputs: [{ id: 's', label: 'Sträcka s', min: 'nonneg' }, { id: 't', label: 'Tid t', min: 'pos' }],
          compute: (v) => ({ results: [R('Hastighet v', v.s / v.t)], steps: ['v = s ÷ t = ' + s(v.s) + ' ÷ ' + s(v.t) + ' = ' + s(v.s / v.t)] }) },
        { id: 't', label: 'Hitta tiden', inputs: [{ id: 's', label: 'Sträcka s', min: 'nonneg' }, { id: 'v', label: 'Hastighet v', min: 'pos' }],
          compute: (v) => ({ results: [R('Tid t', v.s / v.v)], steps: ['t = s ÷ v = ' + s(v.s) + ' ÷ ' + s(v.v) + ' = ' + s(v.s / v.v)] }) },
        { id: 'kmh', label: 'km/h till m/s', inputs: [{ id: 'k', label: 'Hastighet i km/h' }],
          compute: (v) => ({ results: [R('Hastighet', v.k / 3.6, ' m/s')], steps: ['m/s = km/h ÷ 3,6 = ' + s(v.k) + ' ÷ 3,6 = ' + s(v.k / 3.6)] }) },
        { id: 'ms', label: 'm/s till km/h', inputs: [{ id: 'm', label: 'Hastighet i m/s' }],
          compute: (v) => ({ results: [R('Hastighet', v.m * 3.6, ' km/h')], steps: ['km/h = m/s · 3,6 = ' + s(v.m) + ' · 3,6 = ' + s(v.m * 3.6)] }) },
      ],
    },
    {
      id: 'linje', group: 'Samband', title: 'Räta linjen y = kx + m', blurb: 'k är lutningen (hur mycket y ändras när x ökar med 1). m är där linjen skär y-axeln.',
      modes: [
        { id: 'punkter', label: 'Linjen genom två punkter', inputs: [['x1', 'x₁'], ['y1', 'y₁'], ['x2', 'x₂'], ['y2', 'y₂']].map(([id, label]) => ({ id, label })),
          compute: (v) => {
            if (v.x1 === v.x2) return { error: v.y1 === v.y2 ? 'Det är samma punkt två gånger. Då finns många linjer.' : 'Punkterna ligger lodrätt över varandra. Linjen är x = ' + fmt(v.x1) + ' och kan inte skrivas som y = kx + m.' };
            const k = (v.y2 - v.y1) / (v.x2 - v.x1), m = v.y1 - k * v.x1;
            return { results: [R('Lutning k', k), R('m (skärning med y-axeln)', m), T('Linjens ekvation', 'y = ' + eq(k, m))],
              steps: ['k = (y₂ − y₁) ÷ (x₂ − x₁) = (' + s(v.y2) + ' − ' + s(v.y1) + ') ÷ (' + s(v.x2) + ' − ' + s(v.x1) + ') = ' + s(k),
                'm = y₁ − k · x₁ = ' + s(v.y1) + ' − ' + s(k) + ' · ' + s(v.x1) + ' = ' + s(m)],
              plot: PLOT(eq(k, m)) };
          } },
        { id: 'varde', label: 'Räkna ut y när jag har k, m och x', inputs: [{ id: 'k', label: 'k' }, { id: 'm', label: 'm' }, { id: 'x', label: 'x' }],
          compute: (v) => ({ results: [R('y', v.k * v.x + v.m)].concat(v.k !== 0 ? [R('Nollställe (y = 0)', -v.m / v.k)] : []),
            steps: ['y = k · x + m = ' + s(v.k) + ' · ' + s(v.x) + ' + ' + s(v.m) + ' = ' + s(v.k * v.x + v.m)], plot: PLOT(eq(v.k, v.m)) }) },
      ],
    },
    {
      id: 'andragrad', group: 'Samband', title: 'Andragradsekvation', blurb: 'Lös x² + px + q = 0 med pq-formeln: x = −p/2 ± √((p/2)² − q). Har ekvationen ax² + bx + c = 0 delar du först allt med a.',
      modes: [
        { id: 'pq', label: 'x² + px + q = 0', inputs: [{ id: 'p', label: 'p' }, { id: 'q', label: 'q' }], compute: (v) => quad(1, v.p, v.q) },
        { id: 'abc', label: 'ax² + bx + c = 0', inputs: [{ id: 'a', label: 'a', min: 'nonzero' }, { id: 'b', label: 'b' }, { id: 'c', label: 'c' }], compute: (v) => quad(v.a, v.b, v.c) },
      ],
    },
  ];

  /** Texten k·x + m utan onödiga 1:or och nollor: "3x", "2x − 4", "−x + 1". */
  function eq(k, m) {
    const kx = k === 0 ? '' : (k === 1 ? 'x' : k === -1 ? '−x' : fmt(k) + 'x');
    if (!kx) return fmt(m);
    if (m === 0) return kx;
    return kx + (m < 0 ? ' − ' + fmt(-m) : ' + ' + fmt(m));
  }

  /** ax² + bx + c som text för grafen: "x^2 − 3x + 2". */
  function poly2(a, b, c) {
    const coef = (v, tail) => (Math.abs(v) === 1 && tail ? '' : fmt(Math.abs(v))) + tail;
    let out = '';
    [[a, 'x^2'], [b, 'x'], [c, '']].forEach(([v, tail]) => {
      if (v === 0) return;
      out += out ? (v < 0 ? ' − ' : ' + ') + coef(v, tail) : (v < 0 ? '−' : '') + coef(v, tail);
    });
    return out || '0';
  }

  function tri(A, known, value) {
    if (A >= 90) return { error: 'Vinkel A måste vara mindre än 90° i en rätvinklig triangel.' };
    const r = A * Math.PI / 180, sn = Math.sin(r), cs = Math.cos(r), tn = sn / cs;
    const t = { a: { a: value, b: value / tn, c: value / sn }, b: { a: value * tn, b: value, c: value / cs }, c: { a: value * sn, b: value * cs, c: value } }[known];
    const how = {
      a: ['b = a ÷ tan A = ' + s(value) + ' ÷ ' + s(tn) + ' = ' + s(t.b), 'c = a ÷ sin A = ' + s(value) + ' ÷ ' + s(sn) + ' = ' + s(t.c)],
      b: ['a = b · tan A = ' + s(value) + ' · ' + s(tn) + ' = ' + s(t.a), 'c = b ÷ cos A = ' + s(value) + ' ÷ ' + s(cs) + ' = ' + s(t.c)],
      c: ['a = c · sin A = ' + s(value) + ' · ' + s(sn) + ' = ' + s(t.a), 'b = c · cos A = ' + s(value) + ' · ' + s(cs) + ' = ' + s(t.b)],
    }[known];
    return { results: [R('Vinkel B', 90 - A, '°'), R('Katet a', t.a), R('Katet b', t.b), R('Hypotenusa c', t.c)], figure: { a: t.a, b: t.b, c: t.c, A, B: 90 - A },
      steps: ['B = 90° − A = ' + s(90 - A) + '°'].concat(how) };
  }

  function quad(a, b, c) {
    const p = b / a, q = c / a, h = p / 2, disc = sq(h) - q;
    const steps = [];
    if (a !== 1) steps.push('Dela med a: p = b ÷ a = ' + s(p) + ' och q = c ÷ a = ' + s(q));
    steps.push('x = −p/2 ± √((p/2)² − q) = ' + s(-h) + ' ± √(' + s(sq(h)) + ' − ' + s(q) + ') = ' + s(-h) + ' ± √' + s(disc));
    const plot = PLOT(poly2(a, b, c));
    const vertex = T('Parabelns extrempunkt', '(' + fmt(-b / (2 * a)) + ' ; ' + fmt(c - sq(b) / (4 * a)) + ')');
    if (disc < -1e-12) return { results: [T('Lösning', 'Inga reella lösningar'), vertex], steps: steps.concat(['Talet under rottecknet är negativt, så parabeln skär aldrig x-axeln.']), plot };
    if (Math.abs(disc) <= 1e-12) return { results: [R('Lösning', -h), vertex], steps: steps.concat(['Roten ur 0 är 0, så det finns en lösning: x = ' + s(-h)]), plot };
    const r = Math.sqrt(disc);
    return { results: [R('x₁', -h - r), R('x₂', -h + r), vertex], steps: steps.concat(['x₁ = ' + s(-h) + ' − ' + s(r) + ' = ' + s(-h - r), 'x₂ = ' + s(-h) + ' + ' + s(r) + ' = ' + s(-h + r)]), plot };
  }

  /** Läser en lista med tal ("3 5,5; 8"). */
  function parseList(text) {
    const parts = normalize(text).split(/[\s,]+/).filter(Boolean);
    if (!parts.length) return [];
    return parts.map((p) => evaluate(p, { angle: 'deg' }));
  }

  /** Kör ett formelkort. raw: {inputId: text}. Svarar { status: 'empty' } | { status: 'error', error } | { status: 'ok', results, steps, plot, figure }. */
  function runFormula(formula, modeId, raw) {
    const mode = formula.modes.find((m) => m.id === modeId) || formula.modes[0];
    const v = {};
    for (const inp of mode.inputs) {
      const text = String((raw && raw[inp.id]) || '').trim();
      if (!text) return { status: 'empty' };
      try { v[inp.id] = inp.type === 'list' ? parseList(text) : evaluate(text, { angle: 'deg' }); }
      catch (err) { if (err instanceof MathError) return { status: 'error', error: inp.label + ': ' + err.message, field: inp.id }; throw err; }
      if (inp.type === 'list') {
        if (!v[inp.id].length) return { status: 'empty' };
        continue;
      }
      const x = v[inp.id];
      if (inp.min === 'pos' && !(x > 0)) return { status: 'error', error: inp.label + ' måste vara större än 0.', field: inp.id };
      if (inp.min === 'nonneg' && x < 0) return { status: 'error', error: inp.label + ' kan inte vara negativ.', field: inp.id };
      if (inp.min === 'nonzero' && x === 0) return { status: 'error', error: inp.label + ' kan inte vara 0.', field: inp.id };
      if (inp.max !== undefined && x >= inp.max) return { status: 'error', error: inp.label + ' måste vara mindre än ' + inp.max + '.', field: inp.id };
    }
    const out = mode.compute(v);
    if (out.error) return { status: 'error', error: out.error };
    return Object.assign({ status: 'ok' }, out);
  }

  return { MathError, normalize, tokenize, parse, freeVars, compile, evaluate, createEnv, run, fmt, short, FORMULAS, runFormula, parseList, RESERVED, FUNCTIONS };
});
