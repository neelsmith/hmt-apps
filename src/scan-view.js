// A scanned line of Homeric verse for display: each syllable in a column with its metrical value above its text.  Used by
// hexametergrid.html and scansion.html (with src/scan-view.css).  Needs QUANTITY_MARKS from src/hexameter.js.

/**
 * @typedef {{text: string, q: string, foot: boolean, wordEnd: boolean, qText?: string}} ViewSyllable
 *   `q` is `-` (long), `u` (short) or `x` (anceps); `qText`, if there is one, is shown instead of the mark of `q`.
 */

/**
 * @param {{syllables: ViewSyllable[], caesuraAfter: number}} reading  `caesuraAfter` is the index of the syllable the main caesura follows (-1 for none).
 * @param {{showCaesura?: boolean}} [opts]  The caesura is marked only if `showCaesura` is true.
 * @returns {HTMLElement}
 */
export function renderScannedLine(reading, opts = {}) {
  const box = document.createElement('span');
  box.className = 'sc-line';
  reading.syllables.forEach((s, i) => {
    const c = document.createElement('span');
    c.className = 'sc-syl' + (s.foot ? ' sc-foot' : '') + (s.wordEnd && i < reading.syllables.length - 1 ? ' sc-gap' : '');
    const q = document.createElement('span');
    q.className = 'sc-q'; q.textContent = s.qText ?? QUANTITY_MARKS[s.q] ?? '?';
    const t = document.createElement('span');
    t.className = 'sc-t'; t.lang = 'grc'; t.textContent = s.text;
    c.append(q, t);
    box.appendChild(c);
    if (opts.showCaesura && i === reading.caesuraAfter) {
      const m = document.createElement('span');
      m.className = 'sc-caes'; m.textContent = '\u2016'; m.title = 'main caesura';
      box.appendChild(m);
    }
  });
  return box;
}
