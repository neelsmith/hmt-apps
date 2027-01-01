/**
 * Scansion of dactylic hexameter, for `hexametergrid-archive.html`.
 *
 * `Hexameter` is the rule-based analyzer of `scratch/hexameter-scansion.html` (a JavaScript port of the analyzer in
 * branker/hexameter: a weighted finite-state machine over vowel clusters, with correption and synizesis; syllable division
 * and the main caesura are additions), taken over unchanged except that each reading also carries `layout`: the pattern and
 * the syllables of each of the six feet, and the caesura as a code (`3.1`: after the first syllable of the third foot).
 * The rest of this file makes rows for the grid: one row per reading of a line, with the columns `HEXAMETER_COLUMNS`.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */
import { splitReference, endCandidates, bookBounds } from './iliad-scholia.js';

export const Hexameter = (function () {
'use strict';

var LONG = '+', SHORT = '-', INDET = '?', LCORR = 'C', ICORR = 'c', SSYN = ',', SKIPPED = '.', FOOT = '|';
var MARK = '\u2016';
var CONSONANT = 0, VOWEL = 1, DIACRITICAL = 2, OTHER = -1;
var BATCH_MAX_LINE = 400;

function cps(s) { return Array.from(s); }

var typeMap = Object.create(null);
(function () {
  function put(list, t) {
    list.forEach(function (c) { typeMap[c] = t; typeMap[c.toUpperCase()] = t; });
  }
  put(['\u03b2','\u03b3','\u03b4','\u03b6','\u03b8','\u03ba','\u03bb','\u03bc','\u03bd','\u03be','\u03c0',
       '\u03c1','\u03c2','\u03c3','\u03c4','\u03c6','\u03c7','\u03c8','\u03dd','\u03f2'], CONSONANT);
  put(['\u03b1','\u03b5','\u03b7','\u03b9','\u03bf','\u03c5','\u03c9'], VOWEL);
  ['\u0313','\u0314','\u0301','\u0342','\u0300','\u0308','\u0345','\u0323'].forEach(function (c) { typeMap[c] = DIACRITICAL; });
})();
var VLEN = { '\u03b5': SHORT, '\u03b7': LONG, '\u03bf': SHORT, '\u03c9': LONG };
var LONGC = { '\u03b6': 1, '\u03be': 1, '\u03c8': 1 };
var DIPH = { '\u03b1\u03b9': 1, '\u03b1\u03c5': 1, '\u03b5\u03b9': 1, '\u03b5\u03c5': 1,
             '\u03b7\u03c5': 1, '\u03bf\u03b9': 1, '\u03bf\u03c5': 1, '\u03c5\u03b9': 1 };
var SYNC = { '\u03b5': 1, '\u03b5\u0301': 1 };

function charType(c) { var t = typeMap[c]; return t === undefined ? OTHER : t; }
function clType(cluster) { return charType(cps(cluster)[0]); }
function stripDia(cluster) { return cps(cluster).filter(function (c) { return charType(c) !== DIACRITICAL; }).join(''); }

/* ---- clustering ---- */
function glyphs(chars) {
  var g = [];
  chars.forEach(function (c) {
    if (charType(c) === DIACRITICAL && g.length) g[g.length - 1] += c; else g.push(c);
  });
  return g;
}
function validDiph(g1, g2) { return DIPH[cps(g1)[0] + cps(g2)[0]] === 1; }
function cluster(gl) {
  var cl = [];
  gl.forEach(function (g) {
    if (!cl.length) { cl.push(g); return; }
    var last = clType(cl[cl.length - 1]), t = clType(g);
    if (t !== last) { cl.push(g); return; }
    if (t !== VOWEL) { cl[cl.length - 1] += g; return; }
    var cur = cl[cl.length - 1];
    if (cps(cur).length > 1) cl.push(g);
    else if (g.indexOf('\u0308') >= 0) cl.push(g);
    else if (validDiph(cur, g)) cl[cl.length - 1] += g;
    else cl.push(g);
  });
  return cl;
}

/* ---- syllable length ---- */
function followedByMultipleConsonants(cl, i) {
  var count = 0;
  i += 1;
  while (i < cl.length) {
    var t = clType(cl[i]);
    if (t === VOWEL) return false;
    if (t === CONSONANT) {
      var st = cps(stripDia(cl[i]));
      for (var k = 0; k < st.length; k++) {
        var c = st[k];
        if (LONGC[c]) count += 2;
        else if (count && c === '\u03c1') { /* rho clusters do not always lengthen */ }
        else count += 1;
      }
      if (count > 1) return true;
    }
    i += 1;
  }
  return false;
}
function followedByVowelNextWord(cl, i) {
  if (i + 2 >= cl.length) return false;
  return clType(cl[i + 1]) === OTHER && clType(cl[i + 2]) === VOWEL;
}
function followedByVowelSameWord(cl, i) {
  if (i + 1 >= cl.length) return false;
  return clType(cl[i + 1]) === VOWEL;
}
function metricalLength(cl, i) {
  var c = cl[i];
  if (clType(c) !== VOWEL) return [c, ''];
  var un = stripDia(c), length;
  if (cps(un).length > 1) length = LONG;
  else length = VLEN[un] !== undefined ? VLEN[un] : INDET;
  if (c.indexOf('\u0342') >= 0) length = LONG;
  if (followedByMultipleConsonants(cl, i)) length = LONG;
  if (followedByVowelNextWord(cl, i)) {
    if (length === LONG) length = LCORR; else if (length === INDET) length = ICORR;
  }
  if (SYNC[c] === 1 && followedByVowelSameWord(cl, i)) length = SSYN;
  return [c, length];
}

/* ---- the finite-state machine over syllable lengths ---- */
var tableCache = {};
function buildTable(allowCorr, allowSyn) {
  var key = (allowCorr ? 1 : 0) + '' + (allowSyn ? 1 : 0);
  if (tableCache[key]) return tableCache[key];
  var LONGS = [LONG, INDET, LCORR, ICORR], SHORTS = [SHORT, INDET, ICORR, SSYN];
  var CORR = [LCORR], CORRSYN = [LCORR, ICORR], SYN = [SSYN];
  var ALL = [LONG, SHORT, INDET, LCORR, ICORR, SSYN];
  var table = Object.create(null);
  function add(from, syls, to, cost, scanAs, kind) {
    if (kind === 'corr' && !allowCorr) return;
    if (kind === 'syn' && !allowSyn) return;
    syls.forEach(function (s) {
      var k = from + '|' + s;
      (table[k] || (table[k] = [])).push([to, cost, scanAs]);
    });
  }
  for (var f = 0; f < 5; f++) {
    var a = 7 * f, b = a + 1, c = a + 2, z1 = a + 3, z2 = a + 4, z3 = a + 5, z4 = a + 6, end = a + 7;
    var sp = (f === 4) ? 1 : 0;                       // the fifth foot prefers a dactyl
    add(a, LONGS, b, 0, LONG);                      add(a, SHORTS, b, 15, LONG);
    add(a, SYN, z1, 1, SKIPPED, 'syn');             add(z1, ALL, b, 0, LONG, 'syn');
    add(b, LONGS, end, sp, LONG + FOOT);            add(b, SHORTS, end, 15 + sp, LONG + FOOT);
    add(b, SYN, z2, 1, SKIPPED, 'syn');             add(z2, ALL, end, sp, LONG + FOOT, 'syn');
    add(b, SHORTS, c, 0, SHORT);                    add(b, CORR, c, 1, SHORT, 'corr');
    add(b, SYN, z3, 1, SKIPPED, 'syn');             add(z3, CORRSYN, c, 1, SHORT, 'corr');
    add(c, SHORTS, end, 0, SHORT + FOOT);           add(c, CORR, end, 1, SHORT + FOOT, 'corr');
    add(c, SYN, z4, 1, SKIPPED, 'syn');             add(z4, CORRSYN, end, 1, SHORT + FOOT, 'corr');
  }
  add(35, LONGS, 36, 0, LONG);                      add(35, SHORTS, 36, 15, LONG);
  add(35, SYN, 38, 1, SKIPPED, 'syn');              add(38, ALL, 36, 0, LONG, 'syn');
  add(36, ALL, 37, 0, LONG);
  add(36, SYN, 39, 1, SKIPPED, 'syn');              add(39, ALL, 37, 0, LONG, 'syn');
  tableCache[key] = table;
  return table;
}
function runFsm(lengths, table) {
  var states = new Map();
  states.set('0|0|', [0, 0, '']);
  for (var i = 0; i < lengths.length; i++) {
    var next = new Map();
    states.forEach(function (st) {
      var tr = table[st[0] + '|' + lengths[i]];
      if (!tr) return;
      for (var k = 0; k < tr.length; k++) {
        var ns = [tr[k][0], st[1] + tr[k][1], st[2] + tr[k][2]];
        next.set(ns[0] + '|' + ns[1] + '|' + ns[2], ns);
      }
    });
    states = next;
    if (!states.size) return [];
  }
  var res = [];
  states.forEach(function (st) { if (st[0] === 37) res.push([st[1], st[2]]); });
  res.sort(function (x, y) { return x[0] - y[0] || (x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0); });
  return res;
}
function bestScansions(lengths, table) {
  var res = runFsm(lengths, table);
  if (!res.length) return [];
  var best = res[0][0];
  return res.filter(function (r) { return r[0] === best; }).map(function (r) { return r[1]; });
}

/* ---- merging scansion back onto the text ---- */
function mergeScansion(ma, sc) {
  var res = [], i = 0, j = 0;
  while (i < ma.length && j < sc.length) {
    if (sc[j] === FOOT) { res.push(['', '', FOOT]); j++; continue; }
    var m = ma[i];
    if (m[1]) { res.push([m[0], m[1], sc[j]]); i++; j++; continue; }
    res.push([m[0], '', '']); i++;
  }
  while (j < sc.length) { res.push(['', '', sc[j]]); j++; }
  while (i < ma.length) { res.push([ma[i][0], ma[i][1], '']); i++; }
  return res;
}
function locateCaesura(merge) {
  var foot = 1, boundary = true;
  for (var i = 0; i < merge.length; i++) {
    var c = merge[i][0], s = merge[i][2];
    if (s === FOOT) { foot++; boundary = true; continue; }
    if (s) boundary = false;
    if (c.indexOf(' ') >= 0 && foot >= 3 && !boundary) return i;
  }
  return null;
}
function splitLine(merge, ci) {
  var pre = merge.slice(0, ci).map(function (p) { return p[0]; }).join('');
  var cz = merge[ci][0];
  var post = merge.slice(ci + 1).map(function (p) { return p[0]; }).join('');
  var sp = cz.indexOf(' ');
  if (sp >= 0) return [pre + cz.slice(0, sp + 1), cz.slice(sp + 1) + post];
  return [pre + cz, post];
}

/* ---- syllable division ---- */
var STOPS = '\u03c0\u03ba\u03c4\u03b2\u03b3\u03b4\u03c6\u03c7\u03b8', LIQ = '\u03bb\u03c1\u03bc\u03bd';
function bare(s) { return s.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase(); }
function isLetters(s) { return /^\p{L}+$/u.test(s); }
function onsetStart(cons) {
  var n = cons.length;
  if (n && '\u03be\u03c8'.indexOf(cons[n - 1]) >= 0) return n;      // double consonants close the syllable
  if (n <= 1) return 0;
  var p0 = cons[n - 2], p1 = cons[n - 1], pair = p0 + p1;
  if ((STOPS.indexOf(p0) >= 0 && LIQ.indexOf(p1) >= 0) ||
      (p0 === '\u03c3' && (STOPS.indexOf(p1) >= 0 || p1 === '\u03bc')) ||
      pair === '\u03b3\u03bd' || pair === '\u03bc\u03bd' || pair === '\u03b8\u03bd') return n - 2;
  return n - 1;
}
function syllables(merge) {
  var nuc = [];
  merge.forEach(function (m, i) { if (m[2] && m[2] !== FOOT) nuc.push(i); });
  var foot = {}, pending = false;
  merge.forEach(function (m, i) {
    if (m[2] === FOOT) pending = true; else if (m[2]) { foot[i] = pending; pending = false; }
  });
  var out = [], carry = merge.slice(0, nuc[0]).map(function (m) { return m[0]; }).join('');
  for (var k = 0; k < nuc.length; k++) {
    var i = nuc[k], c = merge[i][0], s = merge[i][2];
    var last = (k + 1 === nuc.length);
    var between = merge.slice(i + 1, last ? merge.length : nuc[k + 1]).map(function (m) { return m[0]; }).join('');
    var coda, onset;
    if (last) { coda = between; onset = ''; }
    else if (/^\S*\s+/.test(between)) {              // word break: the word's own consonants stay with its last syllable
      var wb = /^\S*\s+/.exec(between)[0].length;
      if (between.charAt(wb) === MARK) wb++;
      coda = between.slice(0, wb); onset = between.slice(wb);
    }
    else {
      var units = [];
      cps(between).forEach(function (ch) {
        if (/^\p{Mn}$/u.test(ch) && units.length) units[units.length - 1] += ch; else units.push(ch);
      });
      var cons = [];
      units.forEach(function (u, x) { if (isLetters(bare(u))) cons.push(x); });
      var cut = onsetStart(cons.map(function (x) { return bare(units[x]); }).join(''));
      var pos = (cons.length && cut < cons.length) ? units.slice(0, cons[cut]).join('').length : between.length;
      coda = between.slice(0, pos); onset = between.slice(pos);
    }
    out.push([carry + c + coda, s, foot[i]]);
    carry = onset;
  }
  var merged = [], hold = null;                      // '.' = vowel fused into the next one
  out.forEach(function (o) {
    var text = o[0], f = o[2];
    if (hold) { text = hold[0] + text; f = hold[1] || f; hold = null; }
    if (o[1] === SKIPPED) hold = [text, f]; else merged.push([text, o[1], f]);
  });
  return merged;
}

/* ---- the layout of a reading in feet (added for the grid) ---- */
// feet: the pattern of each foot ('-uu', '--', '-x'); syllables: the syllables of each foot, separated by spaces;
// caesuraCode: foot and syllable (within the foot) that the main caesura follows, like '3.1' ('' if none).
function layoutOf(metre, syl) {
  var feet = metre.split(FOOT), groups = [], code = '';
  syl.forEach(function (s, i) { if (i === 0 || s.foot) groups.push([]); groups[groups.length - 1].push(s); });
  groups.forEach(function (g, fi) {
    g.forEach(function (s, si) { if (!code && s.text.indexOf(MARK) >= 0) code = (fi + 1) + '.' + (si + 1); });
  });
  return {
    feet: feet,
    syllables: groups.map(function (g) { return g.map(function (s) { return s.text.split(MARK).join('').trim(); }).join(' '); }),
    caesuraCode: code,
  };
}

/* ---- public analysis ---- */
function tidy(s) {                                                // ano teleia and the middle dot become an ASCII colon
  return s.split('\u0387').join(':').split('\u00b7').join(':');
}
function toQ(sym) { return sym === LONG ? '-' : sym === SHORT ? 'u' : sym; }
function qMap(str) { return str.split('').map(function (ch) { return ch === '+' ? '-' : ch === '-' ? 'u' : ch; }).join(''); }

function analyse(line, opts) {
  opts = opts || {};
  var table = buildTable(opts.corr !== false, opts.syn !== false);
  if (!line.trim()) return { status: 'blank', readings: [] };
  if (line.length > BATCH_MAX_LINE) return { status: 'error: line too long', readings: [] };
  line = tidy(line);
  var nfd = line.normalize('NFD');
  var low = nfd.toLowerCase();
  if (cps(low).length !== cps(nfd).length) return { status: 'error: case folding changed the length', readings: [] };
  var cl = cluster(glyphs(cps(low)));
  var ma = cl.map(function (_, i) { return metricalLength(cl, i); });
  var orig = [], pos = 0, nc = cps(nfd);
  ma.forEach(function (m) { var n = cps(m[0]).length; orig.push(nc.slice(pos, pos + n).join('')); pos += n; });
  if (pos !== nc.length) return { status: 'error: cluster mismatch', readings: [] };
  // lengths known from elsewhere (`opts.hints`: cluster index to '+' long or '-' short) settle a vowel that the rules leave open
  if (opts.hints) Object.keys(opts.hints).forEach(function (k) {
    var i = Number(k), cur = ma[i] && ma[i][1], h = opts.hints[k];
    if (h === LONG) { if (cur === INDET) ma[i][1] = LONG; else if (cur === ICORR) ma[i][1] = LCORR; }
    else if (h === SHORT) { if (cur === INDET || cur === ICORR) ma[i][1] = SHORT; }
  });
  var lens = ma.map(function (m) { return m[1]; }).join('');
  var vowels = lens.length;
  if (vowels < 12 || vowels > 40) return { status: 'no scansion', readings: [] };
  var ma2 = orig.map(function (o, i) { return [o, ma[i][1]]; });
  var scans = bestScansions(lens, table);
  var readings = scans.map(function (sc) {
    var merge = mergeScansion(ma2, sc);
    var ci = locateCaesura(merge);
    var caesura = '';
    if (ci !== null) caesura = splitLine(merge, ci).map(function (p) { return tidy(p.trim().normalize('NFC')); }).join(' // ');
    var marked = merge;
    if (ci !== null) {
      marked = merge.slice();
      var cz = merge[ci][0], sp = cz.indexOf(' ');
      marked[ci] = [sp >= 0 ? cz.slice(0, sp + 1) + MARK + cz.slice(sp + 1) : cz + MARK, merge[ci][1], merge[ci][2]];
    }
    var syl = syllables(marked).map(function (s) {
      return { text: tidy(s[0].normalize('NFC')), q: toQ(s[1]), foot: !!s[2] };
    });
    var plain = syl.map(function (s, n) {
      var t = s.text.split(MARK).join('').trim();
      return (n === 0 ? '' : (s.foot ? ' | ' : ' ')) + t;
    }).join('');
    if (syl.length) syl[syl.length - 1].q = 'x';                       // final syllable: anceps
    var metre = qMap(sc.split(SKIPPED).join(''));
    metre = metre.slice(0, -1) + 'x';
    return { metre: metre, caesura: caesura, syllables: syl, plain: plain, layout: layoutOf(metre, syl) };
  });
  if (!readings.length) return { status: 'no scansion', readings: [] };
  return { status: readings.length === 1 ? 'ok' : 'multiple readings (' + readings.length + ')', readings: readings };
}

/* The vowels of a line whose length the rules leave open: a single α, ι or υ that is not long by position (so that it is long or short
   by nature).  For each: `cluster` (its index, the key of `opts.hints`), `word` (the letters of its word, lower case, no diacritics),
   `offset` (its place in `word`) and `vowel`.  Words are separated by anything that is not a letter (spaces, punctuation, an elision mark). */
function sites(line) {
  line = tidy(line);
  var nfd = line.normalize('NFD'), low = nfd.toLowerCase();
  if (cps(low).length !== cps(nfd).length) return [];
  var cl = cluster(glyphs(cps(low)));
  var out = [], open = [], letters = '';
  function close() { open.forEach(function (s) { s.word = letters; out.push(s); }); open = []; letters = ''; }
  cl.forEach(function (c, i) {
    if (clType(c) === OTHER) { close(); return; }
    var base = stripDia(c), m = metricalLength(cl, i)[1];
    if (clType(c) === VOWEL && cps(base).length === 1 && '\u03b1\u03b9\u03c5'.indexOf(base) >= 0 && (m === INDET || m === ICORR)) {
      open.push({ cluster: i, word: '', offset: letters.length, vowel: base });
    }
    letters += base;
  });
  close();
  return out;
}

/* rows in the same shape as the TSV files written by the Python runner */
function rowsFor(num, line, opts) {
  var txt = tidy(line.split('\t').join(' '));
  var a;
  try { a = analyse(line, opts); } catch (e) { return [[num, '', 'error: ' + e.message, txt, '', '', '']]; }
  if (a.status === 'blank') return [[num, '', 'blank', txt, '', '', '']];
  if (!a.readings.length) return [[num, '', a.status, txt, '', '', '']];
  return a.readings.map(function (r, k) {
    return [num, (k + 1) + '/' + a.readings.length, a.status, txt, r.metre, r.caesura, r.plain];
  });
}

return { analyse: analyse, rowsFor: rowsFor, sites: sites, clean: tidy, MARK: MARK };
})();

/** The columns of the grid and of the file made from it, in order. */
export const HEXAMETER_COLUMNS = [
  'accepted', 'texturn', 'result', 'status', 'text',
  'foot1', 'foot2', 'foot3', 'foot4', 'foot5', 'foot6',
  'syll1', 'syll2', 'syll3', 'syll4', 'syll5', 'syll6',
  'caesura', 'bucolic',
];

/**
 * Does the line have bucolic diaeresis: a word break before the fifth foot (between the fourth and the fifth)?  It is worked out from
 * the text of the line and the syllables of the first four feet, as a row of the grid has them: the break is there if the character
 * that follows the last syllable of the fourth foot in the text is white space.  (A syllable that holds the end of one word and the
 * beginning of the next, `δ' ἰφ`, begins its foot before its first letter, so it makes a break before it.)
 * @param {string} text  The text scanned (`Hexameter.clean(cleanScanText(...))`).
 * @param {string[]} syllables  `syll1`–`syll4`, or all six.
 * @returns {'true' | 'false' | ''}  `''` if there is no scansion (a syllable of the first four feet is missing) or the syllables are not the text.
 */
export function bucolicOfFields(text, syllables) {
  const four = syllables.slice(0, 4);
  if (four.length < 4 || four.some(s => !String(s ?? '').trim())) return '';
  /** @param {string} s */
  const chars = s => [...s.normalize('NFD')].filter(c => !/\s/u.test(c));
  const n = chars(four.join(' ')).length;
  const t = [...text.normalize('NFD')];
  let seen = 0, i = 0;
  while (i < t.length && seen < n) { if (!/\s/u.test(t[i])) seen++; i++; }
  if (seen < n) return '';
  return i >= t.length ? '' : /\s/u.test(t[i]) ? 'true' : 'false';
}

/**
 * A row of the grid: the values of `HEXAMETER_COLUMNS` (`accepted` is a boolean, the others strings) and `ref`, the
 * reference of the passage in its text, which the filter uses and the file does not have.
 * @typedef {{ref: string, accepted: boolean, [column: string]: string | boolean}} HexameterRow
 */

/**
 * The URN of the scanned passage: that of the normalized (or diplomatic) text, with `scanned` for the name of the exemplar.
 * @param {string} urn  e.g. `urn:cts:greekLit:tlg0012.tlg001.msA.normalized:1.1`
 */
export function scannedUrn(urn) { return urn.replace(/\.(?:normalized|diplomatic):/, '.scanned:'); }

/**
 * The text that is scanned: the quantity marks of the texts (`_`, `^` and `+`) left out, since they are not
 * letters or word breaks, and runs of white space made one space.
 * @param {string} text
 */
export function cleanScanText(text) { return text.replace(/[_^+]/g, '').replace(/\s+/g, ' ').trim(); }

/**
 * Is the line accepted, until someone decides otherwise?  Only a line with one reading and no complaint.
 * @param {string} status @param {string} result
 */
export function defaultAccepted(status, result) { return status === 'ok' && result === '1/1'; }

/**
 * References of a text that are lines to scan: all but the titles of books (`1.title`).
 * @param {string[]} refs
 */
export function hexameterRefs(refs) { return refs.filter(r => !/\.title$/.test(r)); }

/**
 * Scan one line: a row for each reading, or one row saying why there is none.
 * @param {string} textUrn  The text scanned, ending in `:`.
 * @param {string} ref
 * @param {string} text
 * @param {{corr?: boolean, syn?: boolean}} [opts]  Correption and synizesis, both allowed by default.
 * @returns {HexameterRow[]}
 */
export function scanPassage(textUrn, ref, text, opts = {}) {
  const texturn = scannedUrn(textUrn + ref);
  const shown = Hexameter.clean(cleanScanText(text));
  /** @param {string} status @param {string} [result] */
  const failed = (status, result = '0/0') => {
    /** @type {HexameterRow} */
    const row = { ref, accepted: false, texturn, result, status, text: shown, caesura: '', bucolic: '' };
    for (let i = 1; i <= 6; i++) { row['foot' + i] = ''; row['syll' + i] = ''; }
    return row;
  };
  if (!shown) return [failed('blank')];
  let a;
  try { a = Hexameter.analyse(shown, opts); } catch (e) { return [failed('error: ' + (/** @type {Error} */ (e).message || e))]; }
  const readings = a.readings.filter((/** @type {any} */ r) => r.layout.feet.length === 6 && r.layout.syllables.length === 6);
  if (!readings.length) return [failed(a.readings.length ? 'error: the feet do not come out to six' : a.status)];
  const status = readings.length === 1 ? 'ok' : `multiple readings (${readings.length})`;
  return readings.map((/** @type {any} */ r, /** @type {number} */ k) => {
    const result = `${k + 1}/${readings.length}`;
    /** @type {HexameterRow} */
    const row = { ref, accepted: defaultAccepted(status, result), texturn, result, status, text: shown, caesura: r.layout.caesuraCode, bucolic: '' };
    for (let i = 0; i < 6; i++) { row['foot' + (i + 1)] = r.layout.feet[i]; row['syll' + (i + 1)] = r.layout.syllables[i]; }
    row.bucolic = bucolicOfFields(shown, [1, 2, 3, 4].map(i => String(row['syll' + i])));
    return row;
  });
}

/**
 * The version id in the text URN of a passage (`msA` for `urn:cts:greekLit:tlg0012.tlg001.msA.scanned:1.1`), or '' if it has none.
 * @param {string} texturn
 */
export function scanMsId(texturn) { return (String(texturn).split(':')[3] || '').split('.')[2] || ''; }

/** The default CITE2 collection URN of the scansions of a manuscript: `urn:cite2:hmt:msA-scansion.v1:`. @param {string} msId */
export function defaultCollectionUrn(msId) { return `urn:cite2:hmt:${msId}-scansion.v1:`; }

/** Is this a collection-level CITE2 URN (`urn:cite2:<namespace>:<collection>:`, nothing after the last colon)? @param {string} s */
export function isScanCollectionUrn(s) { return /^urn:cite2:[^:\s]+:[^:\s]+:$/.test(s); }

/**
 * The identifier of each row in its collection: a number for each distinct `texturn`, counting from 1 in the order of the
 * rows, and, if a passage has more than one row (more than one scansion), a lower-case letter sequence after it: `3a`, `3b`, …
 * (`z` is followed by `aa`).  Nothing is assumed about the text URNs themselves.
 * @param {HexameterRow[]} rows
 * @returns {Map<HexameterRow, string>}
 */
export function citeIdentifiers(rows) {
  /** @type {Map<string, HexameterRow[]>} */ const by = new Map();
  for (const r of rows) { const k = String(r.texturn); if (!by.has(k)) by.set(k, []); /** @type {HexameterRow[]} */ (by.get(k)).push(r); }
  const letters = (/** @type {number} */ i) => { let s = ''; for (i += 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(97 + ((i - 1) % 26)) + s; return s; };
  /** @type {Map<HexameterRow, string>} */ const ids = new Map();
  let k = 0;
  for (const list of by.values()) {
    k++;
    list.forEach((r, i) => ids.set(r, list.length > 1 ? `${k}${letters(i)}` : String(k)));
  }
  return ids;
}

/**
 * The rows as delimited text: a header line, then a line for each row.  The first column, `urn`, is the CITE2 URN of the
 * row: the collection URN and the identifier from `citeIdentifiers`, which is worked out over `allRows` (by default the
 * rows themselves) so that a part of the table keeps the identifiers it has in the whole.  A `|`, tab or line break
 * inside a value becomes a space.
 * @param {HexameterRow[]} rows
 * @param {string} collection  A collection-level CITE2 URN.
 * @param {HexameterRow[]} [allRows]
 */
export function hexameterCex(rows, collection, allRows = rows) {
  if (!isScanCollectionUrn(collection)) throw new Error(`"${collection}" is not a collection-level CITE2 URN`);
  const ids = citeIdentifiers(allRows);
  const value = (/** @type {HexameterRow} */ r, /** @type {string} */ c) =>
    (c === 'urn' ? collection + ids.get(r) : c === 'accepted' ? (r.accepted ? 'true' : 'false') : String(r[c] ?? '')).replace(/[|\t\r\n]+/g, ' ');
  const cols = ['urn', ...HEXAMETER_COLUMNS];
  return cols.join('|') + '\n' + rows.map(r => cols.map(c => value(r, c)).join('|')).join('\n') + (rows.length ? '\n' : '');
}

/**
 * The rows for a passage reference: a book (`1`), a line (`1.1`) or a range (`1.1-1.10`, `1.1-10`, `1-3`).  An empty
 * reference gives all the rows.  References are arbitrary strings: nothing is assumed about which comes first except
 * the order of the text itself.  A range is the stretch of the text between its two ends, whichever of them the
 * manuscript has first (a manuscript can have 1.2 before 1.1), and it includes every row in that stretch.
 * A single book is the rows whose reference begins with that book and a dot, wherever they are.
 * @param {HexameterRow[]} rows  In the order of the text.
 * @param {string} input
 * @returns {{rows: HexameterRow[]} | {error: string}}
 */
export function filterScanRows(rows, input) {
  if (!input.trim()) return { rows };
  /** @type {string[]} */ const refs = [];
  /** @type {Map<string, number>} */ const pos = new Map();
  for (const r of rows) if (!pos.has(r.ref)) { pos.set(r.ref, refs.length); refs.push(r.ref); }
  const [a, b] = splitReference(input);
  if (!a) return { error: 'Enter a passage reference, for example 1.1-1.10.' };
  const isBook = (/** @type {string} */ x) => /^\d+$/.test(x);
  const between = (/** @type {number[]} */ ends) => {
    const lo = Math.min(...ends), hi = Math.max(...ends);
    return { rows: rows.filter(r => { const p = /** @type {number} */ (pos.get(r.ref)); return p >= lo && p <= hi; }) };
  };
  const text = { refs, pos };
  if (isBook(a)) {
    const first = bookBounds(text, a);
    if (!first) return { error: `Book ${a} is not in this text.` };
    if (b === undefined) return { rows: rows.filter(r => r.ref.startsWith(a + '.')) };
    if (!isBook(b)) return { error: `A range of books needs a book number at both ends ("${a}-${b}").` };
    const last = bookBounds(text, b);
    if (!last) return { error: `Book ${b} is not in this text.` };
    return between([first.first, first.last, last.first, last.last]);
  }
  const start = pos.get(a);
  if (start === undefined) return { error: `Passage ${a} is not in this text.` };
  if (b === undefined) return between([start]);
  const cands = endCandidates(a, b);
  const end = cands.map(c => pos.get(c)).find(p => p !== undefined);
  if (end === undefined) return { error: `Passage ${cands[0]} is not in this text.` };
  return between([start, end]);
}

/** Rows ordered by one column, as the table header sorts them. `dir` is 1 (ascending) or -1 (descending); any other value, or no
 *  column, gives the rows in their original order (`order` maps a row to its position in the scan). Runs of digits inside values
 *  compare as numbers (so `1.2` sorts before `1.10`) -- a convenience for reading a column, not passage order: a passage reference
 *  is an arbitrary string, and only the order of the text (`order`) says which passage follows which; empty values come last whichever way the sort runs. The sort is stable. */
const SORT_COLLATOR = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
export function sortScanRows(rows, col, dir, order) {
  const rank = r => (order && order.has(r) ? order.get(r) : 0);
  const list = rows.slice();
  if (!col || (dir !== 1 && dir !== -1)) return order ? list.sort((a, b) => rank(a) - rank(b)) : list;
  const key = r => col === 'accepted' ? (r.accepted ? 'true' : 'false') : String(r[col] ?? '');
  return list.sort((a, b) => {
    const x = key(a), y = key(b);
    if (x === '' && y !== '') return 1;
    if (y === '' && x !== '') return -1;
    return (SORT_COLLATOR.compare(x, y) * dir) || (rank(a) - rank(b));
  });
}

/** The marks of the display: long, short and anceps (the last syllable of a line, and a few others). */
export const QUANTITY_MARKS = { '-': '\u2013', u: '\u23d1', x: '\u00d7' };

/**
 * One reading of the analyzer as syllables for display (see `scanLineDisplay`).
 * @param {any} r  A reading from `Hexameter.analyse`.
 * @returns {{syllables: {text: string, q: string, foot: boolean, wordEnd: boolean}[], feet: string[], caesuraAfter: number}}
 */
export function readingDisplay(r) {
  const mark = Hexameter.MARK;
  let caesuraAfter = -1;
  const syllables = r.syllables.map((/** @type {any} */ s, /** @type {number} */ i) => {
    if (caesuraAfter < 0 && s.text.indexOf(mark) >= 0) caesuraAfter = i;
    const t = s.text.split(mark).join('');
    return { text: t.trim(), q: s.q, foot: !!s.foot, wordEnd: /\s$/.test(t) };
  });
  return { syllables, feet: r.layout.feet, caesuraAfter };
}

/**
 * The scansion of one line of text, syllable by syllable, for display.  Marks `_ ^ +` are removed first, as in the grid.
 * `readings` has one entry for each way of scanning the line into six feet; each has its `syllables`
 * (`text`; `q`, the quantity: `-` long, `u` short, `x` anceps; `foot`, true for the first syllable of a foot after the
 * first; `wordEnd`, true when a word ends with the syllable), the `feet` patterns and `caesuraAfter`, the index of
 * the syllable that the main caesura follows (-1 if none).  `status` is as in the grid: `ok`, `multiple readings (2)`,
 * `no scansion`, `blank` or `error: …`.
 * @param {string} line
 * @param {object} [opts]
 * @returns {{text: string, status: string, readings: {syllables: {text: string, q: string, foot: boolean, wordEnd: boolean}[], feet: string[], caesuraAfter: number}[]}}
 */
export function scanLineDisplay(line, opts = {}) {
  const text = Hexameter.clean(cleanScanText(line));
  if (!text) return { text, status: 'blank', readings: [] };
  let a;
  try { a = Hexameter.analyse(text, opts); } catch (e) { return { text, status: 'error: ' + (/** @type {Error} */ (e).message || e), readings: [] }; }
  const good = a.readings.filter((/** @type {any} */ r) => r.layout.feet.length === 6 && r.layout.syllables.length === 6);
  if (!good.length) return { text, status: a.readings.length ? 'error: the feet do not come out to six' : a.status, readings: [] };
  const readings = good.map(readingDisplay);
  return { text, status: readings.length === 1 ? 'ok' : `multiple readings (${readings.length})`, readings };
}
