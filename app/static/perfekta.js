/* Matteverktyget: räknekärnan för fliken Perfekta tal.
 *
 * Ett tal är perfekt när summan av dess äkta delare (alla delare utom talet självt) är lika med talet: 6 = 1 + 2 + 3.
 * Euklides visade att 2^(p−1) · (2^p − 1) är perfekt när 2^p − 1 är ett primtal (ett Mersenneprimtal), och Euler att alla
 * jämna perfekta tal ser ut så. Om det finns något udda perfekt tal vet ingen.
 *
 * Här finns delare och delarsumma för vanliga tal, Lucas–Lehmer-testet som avgör om 2^p − 1 är ett primtal, och listan över
 * alla kända Mersenneprimtal. Stora tal räknas med BigInt. Ingen DOM här, så samma fil körs både i webbläsaren
 * (window.Perfekta) och i Node (tests/js/perfekta.test.js). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Perfekta = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Största tal som delarna räknas ut för (provdivision upp till roten, alltså högst en miljon steg).
  const MAX_DIVISOR_N = 1e12;
  // Största p som byggs i webbläsaren. M23209 tar ungefär en sekund på en dator (längre på en telefon), och det perfekta
  // talet har 13 973 siffror. Sidan visar "Räknar …" medan det pågår.
  const MAX_P = 23209;

  // Alla kända Mersenneprimtal 2^p − 1, med upptäcktsår (0 = känt sedan antiken) och vem som hittade dem.
  const KNOWN = [
    [2, 0, 'Euklides'], [3, 0, 'Euklides'], [5, 0, 'Euklides'], [7, 0, 'Euklides'],
    [13, 1456, 'okänd'], [17, 1588, 'Cataldi'], [19, 1588, 'Cataldi'], [31, 1772, 'Euler'],
    [61, 1883, 'Pervusjin'], [89, 1911, 'Powers'], [107, 1914, 'Powers'], [127, 1876, 'Lucas'],
    [521, 1952, 'Robinson'], [607, 1952, 'Robinson'], [1279, 1952, 'Robinson'], [2203, 1952, 'Robinson'], [2281, 1952, 'Robinson'],
    [3217, 1957, 'Riesel'], [4253, 1961, 'Hurwitz'], [4423, 1961, 'Hurwitz'],
    [9689, 1963, 'Gillies'], [9941, 1963, 'Gillies'], [11213, 1963, 'Gillies'],
    [19937, 1971, 'Tuckerman'], [21701, 1978, 'Noll och Nickel'], [23209, 1979, 'Noll'],
    [44497, 1979, 'Nelson och Slowinski'], [86243, 1982, 'Slowinski'], [110503, 1988, 'Colquitt och Welsh'],
    [132049, 1983, 'Slowinski'], [216091, 1985, 'Slowinski'], [756839, 1992, 'Slowinski och Gage'],
    [859433, 1994, 'Slowinski och Gage'], [1257787, 1996, 'Slowinski och Gage'],
    [1398269, 1996, 'GIMPS'], [2976221, 1997, 'GIMPS'], [3021377, 1998, 'GIMPS'], [6972593, 1999, 'GIMPS'],
    [13466917, 2001, 'GIMPS'], [20996011, 2003, 'GIMPS'], [24036583, 2004, 'GIMPS'], [25964951, 2005, 'GIMPS'],
    [30402457, 2005, 'GIMPS'], [32582657, 2006, 'GIMPS'], [37156667, 2008, 'GIMPS'], [42643801, 2009, 'GIMPS'],
    [43112609, 2008, 'GIMPS'], [57885161, 2013, 'GIMPS'], [74207281, 2016, 'GIMPS'], [77232917, 2017, 'GIMPS'],
    [82589933, 2018, 'GIMPS'], [136279841, 2024, 'GIMPS'],
  ].map(([p, year, by], i) => ({ n: i + 1, p, year, by }));

  const LOG10_2 = Math.log10(2);

  /** Antal siffror i 2^(p−1) · (2^p − 1). Exakt även för enorma p (talet är aldrig nära en tiopotens). */
  function perfectDigits(p) {
    if (p <= 64) return perfectNumber(p).toString().length;
    // 2^(p−1) · (2^p − 1) = 2^(2p−1) − 2^(p−1), och det andra ledet är för litet för att ändra antalet siffror
    return Math.floor((2 * p - 1) * LOG10_2) + 1;
  }

  /** Antal siffror i 2^p − 1. */
  function mersenneDigits(p) {
    if (p <= 64) return mersenne(p).toString().length;
    return Math.floor(p * LOG10_2) + 1;
  }

  const mersenne = (p) => (1n << BigInt(p)) - 1n;
  const perfectNumber = (p) => (1n << BigInt(p - 1)) * mersenne(p);

  function isSmallPrime(n) {
    if (!Number.isInteger(n) || n < 2) return false;
    if (n < 4) return true;
    if (n % 2 === 0 || n % 3 === 0) return false;
    for (let d = 5; d * d <= n; d += 6) if (n % d === 0 || n % (d + 2) === 0) return false;
    return true;
  }

  function smallestFactor(n) {
    for (let d = 2; d * d <= n; d++) if (n % d === 0) return d;
    return n;
  }

  /** Lucas–Lehmer: för ett udda primtal p är 2^p − 1 ett primtal precis när s blir 0 efter p − 2 steg med s → s² − 2 (mod 2^p − 1), s = 4. */
  function lucasLehmer(p) {
    if (p === 2) return true;
    if (!isSmallPrime(p)) return false;
    const P = BigInt(p), M = mersenne(p);
    let s = 4n;
    for (let i = 0; i < p - 2; i++) {
      s = s * s - 2n;
      if (s < 0n) s += M;                   // bara när s var 0 eller 1
      // snabb rest vid division med 2^p − 1: lägg ihop de låga p bitarna och resten
      while (s > M) s = (s & M) + (s >> P);
      if (s === M) s = 0n;
    }
    return s === 0n;
  }

  /** En liten faktor i 2^p − 1 om det finns någon bland de första kandidaterna. Faktorerna har alltid formen 2kp + 1. */
  function mersenneFactor(p, maxK) {
    const M = mersenne(p);
    const limit = maxK || 20000;
    for (let k = 1; k <= limit; k++) {
      const q = BigInt(2 * k * p + 1);
      if (q * q > M) return null;
      if (M % q === 0n) return q;
    }
    return null;
  }

  /**
   * Bygg ett perfekt tal från p. Svarar med
   *   { status: 'perfect', p, mersenne, perfect, digits, known }          2^p − 1 är ett primtal
   *   { status: 'p-not-prime', p, factor }                                   p är inte ett primtal, så 2^p − 1 kan inte vara det
   *   { status: 'not-prime', p, mersenne, factor }                           p är ett primtal men 2^p − 1 är det inte (factor kan vara null)
   *   { status: 'error', error }
   */
  function build(p) {
    if (!Number.isInteger(p) || p < 2) return { status: 'error', error: 'Skriv ett heltal som är 2 eller större.' };
    if (p > MAX_P) return { status: 'error', error: 'Så stora tal tar för lång tid att räkna i webbläsaren. Välj ett p som är högst ' + MAX_P + '.' };
    if (!isSmallPrime(p)) {
      const a = smallestFactor(p);
      return { status: 'p-not-prime', p, factor: a, divisor: mersenne(a), mersenne: mersenne(p) };
    }
    if (lucasLehmer(p)) {
      return { status: 'perfect', p, mersenne: mersenne(p), perfect: perfectNumber(p), digits: perfectDigits(p),
               known: KNOWN.find((k) => k.p === p) || null };
    }
    return { status: 'not-prime', p, mersenne: mersenne(p), factor: mersenneFactor(p) };
  }

  /** Alla delare till n (1 ≤ n ≤ MAX_DIVISOR_N), i storleksordning. */
  function divisors(n) {
    const low = [], high = [];
    for (let d = 1; d * d <= n; d++) {
      if (n % d === 0) {
        low.push(d);
        if (d * d !== n) high.push(n / d);
      }
    }
    return low.concat(high.reverse());
  }

  /**
   * Kolla ett tal. Svarar med
   *   { status: 'ok', n, divisors (äkta delare), sum, kind: 'perfect' | 'abundant' | 'deficient' }
   *   { status: 'error', error }
   */
  function check(text) {
    const clean = String(text === undefined || text === null ? '' : text).replace(/[\s\u00a0\u202f._']/g, '');
    if (clean === '') return { status: 'empty' };
    if (!/^\d+$/.test(clean)) return { status: 'error', error: 'Skriv ett heltal, till exempel 28.' };
    const n = Number(clean);
    if (n < 1) return { status: 'error', error: 'Skriv ett heltal som är 1 eller större.' };
    if (n > MAX_DIVISOR_N) {
      return { status: 'error', error: 'Talet är för stort för att räkna ut alla delare här (högst 1 000 000 000 000). Prova att bygga ett perfekt tal nedanför i stället.' };
    }
    const all = divisors(n);
    const proper = all.slice(0, -1);
    const sum = proper.reduce((a, b) => a + b, 0);
    const kind = sum === n ? 'perfect' : sum > n ? 'abundant' : 'deficient';
    return { status: 'ok', n, divisors: proper, sum, kind };
  }

  /** Talet med mellanrum mellan varje grupp om tre siffror, som man skriver stora tal på svenska. Mellanrummet bryts inte,
   *  utom när sep anges (till exempel ' ' för ett långt tal som får radbrytas mellan grupperna). */
  function groupDigits(value, sep) {
    const s = String(value), gap = sep || '\u202f';
    let out = '';
    for (let i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 === 0) out += gap;
      out += s[i];
    }
    return out;
  }

  /** Ett tal (Number eller BigInt) med grupperade siffror. */
  const fmt = (n) => groupDigits(typeof n === 'bigint' ? n.toString() : String(n));

  return { KNOWN, MAX_P, MAX_DIVISOR_N, mersenne, perfectNumber, perfectDigits, mersenneDigits, isSmallPrime, lucasLehmer,
           mersenneFactor, build, divisors, check, groupDigits, fmt };
});
