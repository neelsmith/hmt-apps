// @ts-check
/**
 * Three characters that the diplomatic texts use for what Unicode cannot encode: `_` and `^` (vowel quantity: long and
 * short) and `+` (a floating diaeresis).  The reader can have them shown (the default) or left out wherever a diplomatic
 * text is displayed; the normalized texts do not have them.  The choice is made with the switch "Quantity marks" in the
 * header of an app (`initMarksSwitch`), is remembered in the browser when it lets the page keep it, and is shared by the
 * apps and tabs that can read it.  The text index (`text-index.js`) applies it to the diplomatic texts it holds, and calls
 * the functions given to `onMarksChange` when it changes, so that an app can draw what it shows again.
 *
 * Convention for inlining (see scripts/build.js): imports are single-line.
 */

/** The characters. */
export const MARK_CHARS = '_^+';
const MARKS_RE = /[_^+]/g;

/** A text without the marks.  @param {string} text */
export function stripMarks(text) { return text.replace(MARKS_RE, ''); }

/**
 * A text as it is displayed: without the marks if it is a diplomatic text and the reader chose that.  For texts that an app
 * holds as the release has them (the text index does this itself).
 * @param {string} text
 * @param {string} kind  `diplomatic`, `normalized`, or the name of an exemplar.
 */
export function forDisplay(text, kind) { return kind === 'diplomatic' && !mkShown ? stripMarks(text) : text; }

/** Is this the URN of a diplomatic text (an exemplar `….diplomatic:`)?  @param {string} workUrn */
export function isDiplomaticUrn(workUrn) { return /\.diplomatic:/.test(workUrn); }

const MK_KEY = 'hmt-apps.quantity-marks';
let mkShown = true;
/** @type {Set<(shown: boolean) => void>} */
const mkListeners = new Set();

/** The stored choice (true: shown), or null if there is none or the browser will not say. */
function mkStored() {
  try { const v = localStorage.getItem(MK_KEY); return v === null ? null : v === '1'; } catch { return null; }
}

if (typeof localStorage !== 'undefined') { const v = mkStored(); if (v !== null) mkShown = v; }

/** Are the marks shown in diplomatic texts? */
export function marksShown() { return mkShown; }

/** Call a function when the choice changes (with the new choice).  @param {(shown: boolean) => void} fn */
export function onMarksChange(fn) { mkListeners.add(fn); }

/**
 * Make the choice.
 * @param {boolean} shown
 * @param {boolean} [remember]  Keep it in the browser (default).
 */
export function setMarksShown(shown, remember = true) {
  if (shown === mkShown) return;
  mkShown = shown;
  if (remember) { try { localStorage.setItem(MK_KEY, shown ? '1' : '0'); } catch { /* not kept */ } }
  for (const fn of [...mkListeners]) fn(shown);
}

/** Put the switch "Quantity marks" in the header of the app (`.appmeta`), before the version. */
export function initMarksSwitch() {
  const meta = typeof document !== 'undefined' ? document.querySelector('.appmeta') : null;
  if (!meta || meta.querySelector('.marksswitch')) return;
  const st = document.createElement('style');
  st.textContent = '.marksswitch { display: inline-flex; gap: .3rem; align-items: center; cursor: pointer; } .marksswitch input { margin: 0; }';
  document.head.appendChild(st);
  const label = document.createElement('label');
  label.className = 'marksswitch';
  label.title = 'In diplomatic texts: show the characters _ and ^ (vowel quantity) and + (floating diaeresis), or leave them out.';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = mkShown;
  box.addEventListener('change', () => setMarksShown(box.checked));
  label.append(box, 'Quantity marks');
  meta.insertBefore(label, meta.querySelector('.version'));
  onMarksChange(shown => { box.checked = shown; });
  window.addEventListener('storage', e => {
    if (e.key === MK_KEY && e.newValue !== null) setMarksShown(e.newValue === '1', false);
  });
}
