// @ts-check
/**
 * Logic for `metersearch.html`: find the tokens of the scanned lines of the *Iliad* whose syllables have a given sequence of quantities.
 * A pattern is written with `-` for a long syllable and `u` for a short one (`-u` is a token of two syllables, long and short).  The
 * quantities are those of the scansion of the line in that manuscript, not of the token taken out of context: a token that is
 * scanned as five syllables in its line has five, whatever it would have alone.  An anceps syllable (the last of a line) counts as long.
 * Pure functions; no DOM access.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */

/** Most syllables a line of a hexameter has. */
export const MAX_SYLLABLES = 17;

/**
 * Read a pattern.  `-` (also the en dash, the em dash, the minus sign, `_` and the macron `¯`) is a long syllable; `u` or `U` (also
 * `⏑` and the breve `˘`) is a short one.  White space is ignored.
 * @param {string} input
 * @returns {{pattern: string} | {error: string}}  The pattern in the canonical form, `-` and `u` only.
 */
export function parsePattern(input) {
  const text = String(input ?? '').replace(/\s+/g, '');
  if (!text) return { error: 'Enter a pattern of long (-) and short (u) syllables, such as -u.' };
  let out = '';
  for (const c of text) {
    if ('-\u2010\u2011\u2012\u2013\u2014\u2212_\u00af\u203e'.includes(c)) out += '-';
    else if ('uU\u23d1\u02d8\u222a'.includes(c)) out += 'u';
    else return { error: `“${c}” is not - (long) or u (short).` };
  }
  if (out.length > MAX_SYLLABLES) return { error: `A line has at most ${MAX_SYLLABLES} syllables.` };
  return { pattern: out };
}

/**
 * The quantities of the syllables of a token, in the canonical form (`-` for long and anceps, `u` for short; `?` for anything else).
 * @param {{quantities: string[]}} line
 * @param {{first: number, last: number}} token
 */
export function tokenPattern(line, token) {
  let out = '';
  for (let i = token.first; i <= token.last; i++) {
    const q = line.quantities[i];
    out += q === 'u' ? 'u' : (q === '-' || q === 'x') ? '-' : '?';
  }
  return out;
}

/**
 * The tokens of a line whose syllables have exactly the pattern.
 * @template {{first: number, last: number}} T
 * @param {{quantities: string[], tokens: T[]}} line
 * @param {string} pattern  From `parsePattern`.
 * @returns {T[]}
 */
export function tokensWithPattern(line, pattern) {
  return line.tokens.filter(t => t.last - t.first + 1 === pattern.length && tokenPattern(line, t) === pattern);
}
